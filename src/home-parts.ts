import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import { counterParts } from './washing'
import type { Solid } from './house'

import { primitives, type Components, type Primitive } from './part-shapes'
const up = new T.Vector3(0, 1, 0)
const v = () => new T.Vector3()
export type HomePart = {
  name: string
  id: number
  shape: R.Shape
  p: T.Vector3
  q: T.Quaternion
  half: T.Vector3
  box: T.Box3
  mark: number
  cells: number[]
  enabledBy?: T.Object3D
  furniture?: T.Object3D
}
const cell = (x: number) => Math.floor(x * 3)
const code = (x: number, y: number, z: number) => x * 1048576 + y * 1024 + z
const direction = v()
function extent(shape: R.Shape, q: T.Quaternion, h: T.Vector3) {
  if (shape instanceof R.Capsule) {
    direction.copy(up).applyQuaternion(q)
    const { halfHeight: l, radius: r } = shape
    return h.set(Math.abs(direction.x) * l + r, Math.abs(direction.y) * l + r, Math.abs(direction.z) * l + r)
  }
  if (shape instanceof R.Cylinder) {
    direction.copy(up).applyQuaternion(q)
    const { halfHeight: l, radius: r } = shape
    const span = (a: number) => Math.abs(a) * l + Math.sqrt(Math.max(0, 1 - a * a)) * r
    return h.set(span(direction.x), span(direction.y), span(direction.z))
  }
  if (shape instanceof R.Ball) return h.setScalar(shape.radius)
  const { x, y, z, w } = q,
    a = (shape as R.Cuboid).halfExtents
  return h.set(
    Math.abs(1 - 2 * (y * y + z * z)) * a.x +
      2 * Math.abs(x * y - z * w) * a.y +
      2 * Math.abs(x * z + y * w) * a.z,
    2 * Math.abs(x * y + z * w) * a.x +
      Math.abs(1 - 2 * (x * x + z * z)) * a.y +
      2 * Math.abs(y * z - x * w) * a.z,
    2 * Math.abs(x * z - y * w) * a.x +
      2 * Math.abs(y * z + x * w) * a.y +
      Math.abs(1 - 2 * (x * x + y * y)) * a.z,
  )
}
export class HomeParts {
  readonly parts: HomePart[] = []
  // The lower rim clears rugs and thresholds. Above the wheels the column is
  // narrower, allowing the base to nose under a worktop.
  private readonly profile = [
    { shape: new R.Cylinder(0.102, 0.307), y: 0.154 },
    { shape: new R.Cylinder(0.244, 0.117), y: 0.5 },
    { shape: new R.Cylinder(0.257, 0.193), y: 0.974 },
    { shape: new R.Cylinder(0.144, 0.152), y: 1.372 },
  ]
  private readonly center = v()
  private readonly upright = new T.Quaternion()
  body(x: number, y: number, z: number) {
    for (const band of this.profile) {
      const hit = this.hit(band.shape, this.center.set(x, y + band.y, z), this.upright, -0.001)
      if (hit) return hit
    }
  }
  private grid = new Map<number, Set<HomePart>>()
  private owners: { node: T.Object3D; last: T.Matrix4; local: Components; parts: HomePart[] }[] = []
  private serial = 0
  private span = v()
  private temp = new T.Matrix4()
  revision = 0
  constructor(scene: T.Scene, blocks: Solid[]) {
    scene.updateMatrixWorld(true)
    const nearest = (pos: T.Vector3) => {
      let distance = 0.44,
        name = '室内设施'
      for (const b of blocks) {
        const dx = Math.max(0, Math.abs(pos.x - b.x) - b.w / 2),
          dz = Math.max(0, Math.abs(pos.z - b.z) - b.d / 2)
        const d = dx + dz + Math.max(0, pos.y - b.h) * 0.24
        if (d < distance) {
          distance = d
          name = b.name
        }
      }
      return name
    }
    const byNode = new Map<T.Object3D, (typeof this.owners)[number]>()
    const visit = (node: T.Object3D, anchor?: T.Object3D, label?: string) => {
      const data = node.userData
      if (data.visualOnly || data.facades || data.dispenser) return
      const owner =
        data.furniture ||
        data.leaf !== undefined ||
        data.coldDrawer !== undefined ||
        data.toilet !== undefined ||
        data.frontDoor ||
        data.articulated ||
        data.switchable
          ? node
          : anchor
      const title = data.component || data.furniture?.name || data.circuit || label
      if (node instanceof T.Mesh && !(node instanceof T.InstancedMesh)) {
        const specs = primitives(node)
        const local: Components = [],
          parts: HomePart[] = []
        const root = owner ?? node
        const offset = owner ? owner.matrixWorld.clone().invert().multiply(node.matrixWorld) : new T.Matrix4()
        for (const spec of specs) {
          const t = { ...spec, frame: new T.Matrix4().multiplyMatrices(offset, spec.frame) }
          const p: HomePart = {
            name: '',
            id: this.parts.length,
            shape: new R.Ball(0),
            p: v(),
            q: new T.Quaternion(),
            half: v(),
            box: new T.Box3(),
            mark: 0,
            cells: [],
          }
          this.place(p, t, root.matrixWorld)
          p.name = spec.name || title || nearest(p.p)
          if (owner?.userData.switchable) p.enabledBy = owner
          if (owner?.userData.furniture) p.furniture = owner
          this.parts.push(p)
          if (owner) {
            local.push(t)
            parts.push(p)
          }
        }
        if (owner && parts.length) {
          const group = byNode.get(owner)
          if (group) {
            group.local.push(...local)
            group.parts.push(...parts)
          } else byNode.set(owner, { node: owner, last: owner.matrixWorld.clone(), local, parts })
        }
      }
      for (const child of node.children) visit(child, owner, title)
    }
    for (const root of scene.children) visit(root)
    this.owners = [...byNode.values()]
    // Replace the two hollow surfaces of the sink with the same open sections as Rapier.
    counterParts((x, y, z, w, h, d) => {
      const p: HomePart = {
        id: this.parts.length,
        name: '厨房水槽',
        shape: new R.Ball(0),
        p: v(),
        q: new T.Quaternion(),
        half: v(),
        box: new T.Box3(),
        mark: 0,
        cells: [],
      }
      this.place(
        p,
        { kind: 'box', frame: new T.Matrix4().makeScale(w / 2, h / 2, d / 2).setPosition(x, y, z) },
        new T.Matrix4(),
      )
      this.parts.push(p)
    })
  }
  private place(part: HomePart, desc: Primitive, world: T.Matrix4) {
    for (const key of part.cells) this.grid.get(key)?.delete(part)
    part.cells.length = 0
    const { p, q, half: h, box } = part
    this.temp.multiplyMatrices(world, desc.frame).decompose(p, q, h)
    q.normalize()
    h.set(Math.abs(h.x), Math.abs(h.y), Math.abs(h.z))
    if (!Number.isFinite(q.w) || Math.min(h.x, h.y, h.z) < 0.00001) {
      box.makeEmpty()
      return
    }
    const r = Math.max(h.x, h.z)
    part.shape =
      desc.kind === 'tube'
        ? new R.Capsule(h.y, r)
        : desc.kind === 'round' && Math.abs(h.x - h.z) < 0.001
          ? new R.Cylinder(h.y, r)
          : desc.kind === 'ball' && Math.max(r, h.y) - Math.min(h.x, h.y, h.z) < 0.001
            ? new R.Ball(Math.max(r, h.y))
            : new R.Cuboid(h.x, h.y, h.z)
    const span = extent(part.shape, q, this.span)
    box.min.copy(p).sub(span)
    box.max.copy(p).add(span)
    // Clip only index membership, never the shape. Outdoor scenery can be kilometres wide.
    for (let x = Math.max(-96, cell(box.min.x)); x <= Math.min(96, cell(box.max.x)); x++)
      for (let y = Math.max(-24, cell(box.min.y)); y <= Math.min(48, cell(box.max.y)); y++)
        for (let z = Math.max(-96, cell(box.min.z)); z <= Math.min(96, cell(box.max.z)); z++) {
          const key = code(x, y, z)
          let bin = this.grid.get(key)
          if (!bin) this.grid.set(key, (bin = new Set()))
          bin.add(part)
          part.cells.push(key)
        }
  }
  sync() {
    for (const { node, last, local, parts } of this.owners) {
      node.updateWorldMatrix(true, false)
      if (last.equals(node.matrixWorld)) continue
      last.copy(node.matrixWorld)
      for (let i = 0; i < local.length; i++) this.place(parts[i], local[i], last)
      this.revision++
    }
  }
  // Sweep component shapes before committing a mouse drag. Feet may rest
  // on the flooring, but a protruding rail must clear an open drawer.
  canSlide(node: T.Object3D, delta: T.Vector3) {
    const assembly = this.owners.find((a) => a.node === node)
    if (!assembly) return false
    const steps = Math.max(1, Math.ceil(delta.length() / 0.035))
    const point = v()
    for (let i = 1; i <= steps; i++)
      for (const part of assembly.parts) {
        point.copy(part.p).addScaledVector(delta, i / steps)
        if (this.hit(part.shape, point, part.q, -0.001, undefined, undefined, node)) return false
      }
    return true
  }
  hit(
    shape: R.Shape,
    p: T.Vector3,
    q: T.Quaternion,
    margin = 0,
    allowed?: string,
    only?: HomePart,
    moving?: T.Object3D,
  ) {
    const h = extent(shape, q, this.span).addScalar(Math.max(margin, 0))
    const lx = p.x - h.x,
      hx = p.x + h.x,
      ly = p.y - h.y,
      hy = p.y + h.y,
      lz = p.z - h.z,
      hz = p.z + h.z
    const serial = ++this.serial
    for (let x = cell(lx); x <= cell(hx); x++)
      for (let y = cell(ly); y <= cell(hy); y++)
        for (let z = cell(lz); z <= cell(hz); z++) {
          const bin = this.grid.get(code(x, y, z))
          if (!bin) continue
          for (const part of bin) {
            if (
              (part.enabledBy && !part.enabledBy.visible) ||
              part.mark === serial ||
              part.name === allowed ||
              (only && part !== only)
            )
              continue
            part.mark = serial
            if (moving && (part.furniture === moving || part.box.max.y < 0.04)) continue
            const { min, max } = part.box
            if (max.x < lx || min.x > hx || max.y < ly || min.y > hy || max.z < lz || min.z > hz) continue
            const contact = shape.contactShape(p, q, part.shape, part.p, part.q, Math.max(0, margin))
            if (contact && contact.distance < margin)
              return { part, distance: contact.distance, point: contact.point2 }
          }
        }
  }
}
