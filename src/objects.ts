import type { HomeParts } from './home-parts'
import { dispenserBoxes, spout } from './dispenser-parts'
import { cupHome, fountain } from './drinks'
import { CupLiquid } from './cup-liquid'
import { handleModel, cupGrip, barX, handleRadius } from './mug'
import { bookcase, bookBay, bookReturn, caseParts } from './bookcase'
import type { Place } from './delivery'
import type { Robot } from './robot'
import { paired } from './grasp'
import { bars, counterParts, cutsSink, inBowl, overRack, sink, dishReturn, cupReturn } from './washing'
import { cold, coldDeck, villa, home, diningRoom, officeDX, northEdge, studio } from './residence'
import * as T from 'three'
import RAPIER from '@dimforge/rapier3d-compat'
import {
  V,
  group,
  box,
  ball,
  lathe,
  rod,
  ring,
  ao,
  unlit,
  paint,
  PI,
  steel,
  night,
  gold,
  batch,
  clamp,
  oak,
  stone,
} from './form'
import { Point, Solid } from './house'

export const itemSpec = {
  water: { name: '瓶装水', color: 0x089ba9, w: 0.093, h: 0.255, d: 0.093, round: true },
  remote: { name: '遥控器', color: 0x5149aa, w: 0.075, h: 0.036, d: 0.201, round: false },
  book: { name: '精装书', color: 0xe99516, w: 0.19, h: 0.049, d: 0.244, round: false },
  toy: { name: '小熊玩具', color: 0xe94d62, w: 0.143, h: 0.168, d: 0.109, round: false },
  plate: { name: '空餐盘', color: 0x2269c6, w: 0.252, h: 0.037, d: 0.252, round: true },
  coffee: { name: '半杯咖啡', color: 0x80244a, w: 0.113, h: 0.124, d: 0.113, round: true },
  file: { name: '私人文件', color: 0x248856, w: 0.21, h: 0.017, d: 0.277, round: false },
  mug: { name: '随行杯', color: 0x9957cb, w: 0.113, h: 0.124, d: 0.113, round: true },
}
export type Kind = keyof typeof itemSpec
export const kinds = Object.keys(itemSpec) as Kind[]
export const spawn: Record<Kind, number[]> = {
  water: cold(-0.166, coldDeck.y, 0.283),
  remote: [2.112, 0.47, -2.316],
  book: [3.099, 0.47, -2.591],
  toy: [2.66, 0.47, -2.422],
  plate: [-1.485, 0.78, -2.251],
  coffee: [-2.006, 0.78, -2.31],
  file: [-0.765, 0.78, -2.424],
  mug: cupHome,
}
export const destinations: Record<Kind, number[]> = {
  water: [-4.722, 0.79, 4.261],
  remote: [4.194, 0.555, 0.673],
  book: bookReturn,
  toy: [5.352, 0.555, 0.683],
  plate: dishReturn,
  coffee: cupReturn,
  file: [-4.99, 0.79, 4.298],
  mug: cupHome,
}
for (const key of ['remote', 'book', 'toy'] as const) {
  spawn[key][0] += home.lounge
  if (key !== 'book') destinations[key][0] += home.media
}
for (const key of ['plate', 'file', 'coffee'] as const) {
  spawn[key][0] += home.dining
  spawn[key][2] *= diningRoom.side
}
destinations.water[0] += officeDX
destinations.file[0] += officeDX
const white = 0xfcfaf1
export function makeObject(scene: T.Scene, k: Kind) {
  const g = group(scene),
    c = unlit(itemSpec[k].color)
  // A soft illustration finish on the coloured surfaces. The light falloff
  // gives the curved objects volume even under the RGB camera's auto exposure.
  c.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 nObj;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n nObj = normalize(normalMatrix * normal);',
      )
    shader.fragmentShader =
      'varying vec3 nObj;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        '#include <color_fragment>\n diffuseColor.rgb *= (0.80 + 0.24 * max(0.0,dot(normalize(nObj),normalize(vec3(0.5,0.9,0.65)))));',
      )
  }
  g.userData.kind = k
  if (k === 'water') {
    lathe(g, paint(0xc5eeec, 0.25), 0, 0, 0, [
      [0, 0],
      [0.037, 0],
      [0.046, 0.012],
      [0.046, 0.188],
      [0.04, 0.202],
      [0.023, 0.224],
      [0.021, 0.242],
      [0, 0.242],
    ])
    for (let j = 0; j < 4; j++) ring(g, white, 0, 0.016 + j * 0.011, 0, 0.0457, 0.0015)
    rod(g, c, 0, 0.117, 0, 0.0466, 0.094)
    rod(g, c, 0, 0.243, 0, 0.024, 0.024)
    for (let y of [0.074, 0.151]) ring(g, white, 0, y, 0, 0.0468, 0.0014)
    for (let j = 0; j < 4; j++) {
      const p = group(g, 0, 0.114, 0, (PI / 2) * j)
      ball(p, white, 0, 0, 0.046, 0.009, 0.016, 0.002)
    }
  } else if (k === 'remote') {
    box(g, night, 0, 0.016, 0, 0.075, 0.032, 0.201, 0.014)
    box(g, c, 0, 0.028, 0, 0.069, 0.012, 0.191, 0.0059)
    for (const x of [-1, 0, 1])
      for (let j = 0; j < 4; j++)
        rod(g, j === 0 ? white : steel, x * 0.019, 0.035, 0.022 + j * 0.018, 0.005, 0.004)
    rod(g, night, 0, 0.035, -0.032, 0.023, 0.004)
    ring(g, white, 0, 0.037, -0.032, 0.016, 0.002)
    rod(g, 0xe25344, 0, 0.036, -0.074, 0.006, 0.003)
  } else if (k === 'book') {
    box(g, white, 0, 0.024, 0, 0.184, 0.039, 0.233, 0.005)
    for (let y of [0.003, 0.046]) box(g, c, 0, y, 0, 0.19, 0.006, 0.244, 0.002)
    box(g, c, -0.09, 0.024, 0, 0.011, 0.047, 0.241, 0.004)
    for (let i = 0; i < 3; i++)
      box(g, gold, 0.012, 0.0495, -0.076 + i * 0.012, 0.111 - i * 0.024, 0.001, 0.004)
    ring(g, white, 0.006, 0.049, 0.032, 0.037, 0.002)
  } else if (k === 'toy') {
    ball(g, c, 0, 0.056, 0, 0.052, 0.053, 0.044)
    ball(g, c, 0, 0.116, 0, 0.058, 0.051, 0.052)
    for (const s of [-1, 1]) {
      ball(g, c, s * 0.043, 0.149, 0, 0.021)
      ball(g, c, s * 0.047, 0.039, 0.01, 0.024, 0.032, 0.023)
      ball(g, night, s * 0.023, 0.126, 0.05, 0.0065)
      ball(g, white, s * 0.027, 0.019, 0.032, 0.019)
    }
    ball(g, white, 0, 0.106, 0.045, 0.023, 0.015, 0.016)
    ball(g, night, 0, 0.112, 0.059, 0.007)
  } else if (k === 'plate') {
    lathe(g, c, 0, 0, 0, [
      [0, 0],
      [0.073, 0],
      [0.125, 0.031],
      [0.126, 0.037],
      [0.102, 0.035],
      [0.072, 0.011],
      [0, 0.011],
    ])
    rod(g, white, 0, 0.014, 0, 0.081, 0.005)
    ring(g, white, 0, 0.036, 0, 0.111, 0.002)
  } else if (k === 'coffee' || k === 'mug') {
    lathe(g, c, 0, 0, 0, [
      [0, 0],
      [0.043, 0],
      [0.055, 0.055],
      [0.055, 0.124],
      [0.048, 0.123],
      [0.045, 0.035],
      [0, 0.035],
    ])
    if (k === 'coffee') rod(g, 0x563120, 0, 0.078, 0, 0.049, 0.006)
    else {
      const glaze = paint(0xfff5e1, 0.19)
      lathe(g, glaze, 0, 0, 0, [
        [0.052, 0.123],
        [0.047, 0.124],
        [0.044, 0.037],
        [0, 0.037],
      ])
      ring(g, gold, 0, 0.116, 0, 0.055, 0.0014)
      ring(g, glaze, 0, 0.005, 0, 0.043, 0.003)
      for (let j = 0; j < 4; j++) {
        const badge = group(g, 0, 0.072, 0, (j * PI) / 2)
        ball(badge, glaze, 0, 0, 0.054, 0.006, 0.009, 0.002)
        ball(badge, gold, 0.006, 0.009, 0.054, 0.002, 0.002, 0.0015)
      }
    }
    ring(g, white, 0, 0.123, 0, 0.052, 0.002)
    handleModel(g, c)
  } else {
    box(g, c, 0, 0.008, 0, 0.21, 0.016, 0.277, 0.004)
    box(g, white, 0.015, 0.017, 0.009, 0.158, 0.003, 0.223)
    for (let j = 0; j < 8; j++)
      box(
        g,
        steel,
        0.008,
        0.019,
        -0.071 + j * 0.012,
        0.121 - (j % 3) * 0.017,
        0.0009,
        j === 0 ? 0.006 : 0.0018,
      )
    box(g, gold, -0.058, 0.019, -0.119, 0.04, 0.006, 0.019)
  }
  const def = itemSpec[k]
  batch(g)
  const shadow = ao(g, 0, -0.0016, 0, def.w * 1.6, def.d * 1.45)
  shadow.name = 'supportShadow'
  return g
}
const [coldX, , coldZ] = cold(0, 0, coldDeck.z)
export const coldShelf: Solid = {
  name: '冰箱冷藏层',
  x: coldX,
  z: coldZ,
  w: villa ? coldDeck.width : coldDeck.depth,
  d: villa ? coldDeck.depth : coldDeck.width,
  h: coldDeck.y,
  fixed: true,
  top: true,
}
export type Item = { key: Kind; mesh: T.Group; body: RAPIER.RigidBody }
export const inside = (x: number, z: number, b: Solid, pad = 0) =>
  Math.abs(x - b.x) < b.w / 2 + pad && Math.abs(z - b.z) < b.d / 2 + pad
export class Physics {
  world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
  items: Item[] = []
  readonly cup: CupLiquid
  readonly dispenserParts: RAPIER.Collider[] = []
  colliders = new Map<Solid, RAPIER.Collider>()
  surfaces: Solid[]
  private kitchenSupports = new Map<number, Place>()
  held: Item | undefined
  pickPosition = V()
  graspYaw = 0
  private pickYaw = 0
  private rotation = new T.Quaternion()
  private vertical = V(0, 1, 0)
  constructor(
    scene: T.Scene,
    public blocks: Solid[],
    readonly parts: HomeParts,
  ) {
    this.surfaces = [...blocks.filter((b) => b.top), bookBay, coldShelf]
    // Submillimetre contact tolerance for thin covers and the dish support rods.
    this.world.integrationParameters.normalizedAllowedLinearError = 0.00014
    const slab = (x: number, y: number, z: number, w: number, h: number, d: number) =>
      this.world.createCollider(
        RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2)
          .setTranslation(x, y, z)
          .setFriction(0.84),
      )
    // Kinematic grasps must also sweep against these same fixed shapes (ArmGuard).
    const f = fountain
    for (const [x, y, z, w, h, d] of dispenserBoxes)
      this.dispenserParts.push(slab(f.x + x, f.y + y, f.z + z, w, h, d))
    for (const [x, y, z, r, h, rt] of spout)
      this.dispenserParts.push(
        this.world.createCollider(
          RAPIER.ColliderDesc.cylinder(h / 2, Math.max(r, rt)).setTranslation(f.x + x, f.y + y, f.z + z),
        ),
      )
    slab((home.right - 7) / 2, -0.071, (5 + northEdge) / 2, home.right + 7, 0.142, 5 - northEdge)
    for (const b of blocks) {
      if (b.name === '书柜') {
        caseParts(b.d, (x, y, z, w, h, d, level) => {
          const col = slab(b.x + z, y, b.z - x, d, h, w)
          if (level === bookcase.level) this.colliders.set(bookBay, col)
        })
        continue
      }
      if (b.name === '冰箱') {
        this.colliders.set(
          coldShelf,
          slab(
            coldX,
            coldDeck.y - coldDeck.thickness / 2,
            coldZ,
            coldShelf.w,
            coldDeck.thickness,
            coldShelf.d,
          ),
        )
        continue
      }
      if (b.name === '厨房台面') {
        counterParts((x, y, z, w, h, d) => {
          const col = slab(x, y, z, w, h, d)
          if (Math.abs(y + h / 2 - sink.rim) < 0.0001) this.kitchenSupports.set(col.handle, '厨房台面')
        })
        for (const x of bars) {
          const bar = this.world.createCollider(
            RAPIER.ColliderDesc.cylinder(sink.halfLength, sink.radius)
              .setTranslation(sink.x + x, sink.rackY - sink.radius, sink.z + sink.rackZ)
              .setRotation({ x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 })
              .setFriction(0.9),
          )
          this.kitchenSupports.set(bar.handle, '沥水架')
        }
        continue
      }
      const h = b.top ? 0.064 : b.h
      this.colliders.set(b, slab(b.x, b.h - h / 2, b.z, b.w, h, b.d))
    }
    for (const k of kinds) {
      const mesh = makeObject(scene, k),
        s = itemSpec[k]
      const body = this.world.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic().lockRotations().setLinearDamping(4).setCcdEnabled(true),
      )
      const shape = s.round
        ? RAPIER.ColliderDesc.cylinder(s.h / 2, s.w / 2)
        : RAPIER.ColliderDesc.cuboid(s.w / 2, s.h / 2, s.d / 2)
      this.world.createCollider(shape.setFriction(0.8).setMass(k === 'water' ? 0.5 : 0.26), body)
      const item = { key: k, body, mesh }
      this.items.push(item)
      this.move(item, V(...spawn[k]))
    }
    this.cup = new CupLiquid(this.items.find((o) => o.key === 'mug')!.mesh)
  }
  move(ob: Item, p: T.Vector3, yaw = 0) {
    const a = p.clone()
    a.y += itemSpec[ob.key].h / 2 + 0.002
    ob.body.setTranslation(a, true)
    ob.body.setRotation(this.rotation.setFromAxisAngle(this.vertical, yaw), true)
    ob.mesh.rotation.set(0, yaw, 0)
    ob.body.setLinvel(V(), true)
    ob.body.setAngvel(V(), true)
    ob.mesh.position.copy(p)
  }
  // Query the whole footprint. Moving a centre point over a ledge is insufficient.
  landing(b: Solid, x: number, z: number, key: Kind) {
    const { w, d } = itemSpec[key]
    if (Math.abs(x - b.x) + w / 2 > b.w / 2 - 0.01 || Math.abs(z - b.z) + d / 2 > b.d / 2 - 0.01) return
    if (
      studio &&
      b.name === '茶几' &&
      Math.hypot(Math.max(0, Math.abs(x - b.x) + w / 2 - 0.39), Math.abs(z - b.z) + d / 2) > 0.421
    )
      return
    if (b === coldShelf && Math.abs(villa ? x - b.x : z - b.z) + (villa ? w : d) / 2 > 0.47) return
    if (b.name === '书桌') {
      if (x - officeDX - w / 2 < -5.143 || z + d / 2 > 4.61) return
    }
    if (b.name === '厨房台面') {
      if (fountain.overlaps(x, z, w, d)) return
      if (cutsSink(x, z, w, d)) {
        if (inBowl(x, z, w, d) && overRack(x, z, w, d)) return sink.rackY
        return
      }
      if (x - w / 2 < -5.405 || z - d / 2 < -4.807 || (x + w / 2 > -3.84 && z - d / 2 < -4.46)) return
    }
    return b.h
  }
  clearSlot(key: Kind, x: number, y: number, z: number) {
    const spec = itemSpec[key]
    const obj = this.items.find((o) => o.key === key)
    const center = V(x, y + spec.h / 2, z)
    if (obj && this.parts.hit(obj.body.collider(0).shape, center, new T.Quaternion(), -0.00065)) return false
    return !this.items.some(
      ({ mesh, key: other }) =>
        other !== key &&
        mesh.position.y + itemSpec[other].h > y - 0.01 &&
        mesh.position.y < y + spec.h + 0.01 &&
        Math.abs(x - mesh.position.x) < (spec.w + itemSpec[other].w) / 2 + 0.008 &&
        Math.abs(z - mesh.position.z) < (spec.d + itemSpec[other].d) / 2 + 0.008,
    )
  }
  // A sink rack is below the worktop. A single XZ rectangle must never make
  // these two destinations interchangeable.
  surfaceFor(place: Place) {
    return this.surfaces.find((b) => b.name === (place === '沥水架' ? '厨房台面' : place))
  }
  placeAt(x: number, z: number): Place | undefined {
    const b = this.support(x, z)
    if (!b) return
    if (b.name === '厨房台面' && overRack(x, z)) return '沥水架'
    return b.name as Place
  }
  fits(key: Kind, place: Place, x: number, y: number, z: number) {
    const b = this.surfaceFor(place)
    if (!b || this.placeAt(x, z) !== place) return false
    const height = this.landing(b, x, z, key)
    return height !== undefined && Math.abs(height - y) < 0.002 && this.clearSlot(key, x, height, z)
  }
  // Candidate positions belong only to the requested support. For movable
  // furniture, resolve their coordinates when the task actually starts.
  destination(key: Kind, place?: Place, skip: T.Vector3[] = []) {
    const [dx, dy, dz] = destinations[key]
    const target = place ?? this.placeAt(dx, dz)
    if (!target) return
    const b = this.surfaceFor(target)
    if (!b) return
    const candidates: number[][] = []
    if (!place) candidates.push([dx, dy, dz])
    const add = (x: number, z: number) => candidates.push([b.x + x, b.h, b.z + z])
    switch (target) {
      case '书架': {
        const front = Math.min(0.027, (b.w - itemSpec[key].w) / 2 - 0.014)
        add(front, 0)
        break
      }
      case '冰箱冷藏层':
        for (const x of [0.135, -0.165, 0.332, -0.34, 0.222, 0.274, -0.265])
          candidates.push(cold(x, b.h, 0.219))
        break
      case '沥水架':
        candidates.push(dishReturn)
        break
      case '厨房台面':
        candidates.push(
          cupReturn,
          cupHome,
          [sink.x + sink.halfX + itemSpec[key].w / 2 + 0.021, b.h, -4.375],
          [-5.183, b.h, -4.273],
          [-3.991, b.h, -4.613],
        )
        break
      case '书桌':
        for (const x of [0.84, 0.36, 0.601, 0.993, 0.473, 0.727]) add(x, -0.221)
        break
      case '电视柜':
        for (const x of [-0.063, 0.302, -0.405, 0.623, -0.692, 0.093, -0.236, 0.452]) add(x, -0.045)
        break
      case '茶几':
        for (const [x, z] of [
          [0.25, 0.141],
          [-0.263, 0.141],
          [0.528, 0.136],
          [-0.337, -0.173],
          [0.451, -0.132],
          [-0.588, -0.152],
          [0, 0.179],
        ])
          add(x, z)
        break
      case '餐桌':
        for (const x of [0.228, -0.376, 0.708, -0.811, 0.474, -0.152, 0.04]) add(x, 0.282 * diningRoom.side)
        for (const x of [0.185, -0.19, 0.526, -0.547]) add(x, -0.111 * diningRoom.side)
        break
    }
    for (const [x, y, z] of candidates)
      if (!skip.some((pos) => Math.hypot(pos.x - x, pos.z - z) < 0.006) && this.fits(key, target, x, y, z))
        return V(x, y + itemSpec[key].h / 2, z)
  }
  placeOn(ob: Item, b: Solid, x: number, z: number) {
    const y = this.landing(b, x, z, ob.key)
    if (y === undefined || this.held === ob || !this.clearSlot(ob.key, x, y, z)) return false
    // Manual placements reset the yaw, so the handle faces +X.
    if (
      (ob.key === 'mug' || ob.key === 'coffee') &&
      this.parts.hit(
        new RAPIER.Cuboid((barX - 0.05) * 0.5 + handleRadius, 0.055, handleRadius),
        V(x + (barX + 0.05) * 0.5, y + itemSpec[ob.key].h / 2, z),
        new T.Quaternion(),
        -0.00065,
      )
    )
      return false
    this.move(ob, V(x, y, z))
    return true
  }
  support(x: number, z: number) {
    return this.surfaces.find((b) => inside(x, z, b))
  }
  furniture(b: Solid, x: number, z: number) {
    if (!b.move) return
    const carried = this.items.filter(
      (o) =>
        o !== this.held &&
        inside(o.mesh.position.x, o.mesh.position.z, b) &&
        Math.abs(o.mesh.position.y - b.h) < 0.036,
    )
    const delta = V(x - b.x, 0, z - b.z)
    b.x = x
    b.z = z
    b.move.position.set(x, 0, z)
    this.parts.sync()
    const col = this.colliders.get(b)!
    col.setTranslation(V(x, col.translation().y, z))
    for (const ob of carried) this.move(ob, ob.mesh.position.clone().add(delta), ob.mesh.rotation.y)
  }
  sideways(key: Kind) {
    const ob = this.items.find((o) => o.key === key)
    return !!ob && Math.abs(Math.sin(ob.mesh.rotation.y)) > 0.999
  }
  get cupYaw() {
    return this.items.find((o) => o.key === 'coffee')!.mesh.rotation.y
  }
  // A close RGB-D detection permits local fitting to the measured collision hull.
  // Reject a moved prop or a distant body, and never pull it onto the palm.
  register(k: Kind, seen: T.Vector3) {
    const ob = this.items.find((i) => i.key === k)
    if (!ob || this.held) return
    const center = V().copy(ob.body.translation())
    if (seen.distanceTo(center) > 0.064) return
    return center
  }
  contact(robot: Robot, k: Kind) {
    const ob = this.items.find((o) => o.key === k)
    if (!ob || this.held || robot.grip < 0.96 || robot.tool !== k) return false
    const center = V().copy(ob.body.translation())
    const near = (p: T.Vector3) => {
      const projection = ob.body.collider(0).projectPoint(p, true)
      return projection && V().copy(projection.point).distanceTo(p) < 0.016
    }
    const contacts = robot.contacts
    if (contacts.length !== (paired(k) ? 2 : 1)) return false
    if (contacts.length === 2 && contacts[0].face.dot(contacts[1].face) > -0.94) return false
    const opposed = contacts.every(({ origin, face, fingers, thumb }) => {
      if (k === 'coffee' || k === 'mug')
        return cupGrip(center, ob.mesh.rotation.y, origin, face, fingers, thumb)
      if (center.clone().sub(origin).dot(face) < 0.012) return false
      const touch = fingers.filter(near)
      if (touch.length < 2) return false
      if (k === 'plate') {
        // The cylinder is only a broad phase. Four fingers belong under the sloped
        // rim, the thumb above it, and no fingertip may pass through the table.
        return (
          near(thumb) &&
          thumb.y > center.y + 0.018 &&
          fingers.every((v) => v.y > center.y - 0.011) &&
          touch.filter((v) => {
            const radial = Math.hypot(v.x - center.x, v.z - center.z)
            const underside = center.y - 0.0185 + ((radial - 0.073) * 0.031) / 0.052
            return (
              radial > 0.103 &&
              radial < 0.127 &&
              v.y < center.y + 0.011 &&
              v.y > center.y - 0.011 &&
              Math.abs(underside - v.y - 0.009) < 0.009
            )
          }).length >= 2
        )
      }
      if (contacts.length === 2) return near(thumb)
      return near(thumb) && touch.some((v) => v.clone().sub(thumb).length() > itemSpec[k].w * 0.78)
    })
    if (!opposed || robot.palm.distanceTo(center) > 0.004) return false
    this.pickPosition.copy(ob.mesh.position)
    this.pickYaw = ob.mesh.rotation.y
    this.graspYaw = robot.root.rotation.y + robot.twist
    ob.mesh.getObjectByName('supportShadow')!.visible = false
    ob.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased, true)
    this.held = ob
    return true
  }
  cancelHold() {
    const ob = this.held
    if (!ob) return
    this.release()
    this.move(ob, this.pickPosition, this.pickYaw)
  }
  supported(key: Kind, requested?: Place) {
    const ob = this.items.find((i) => i.key === key)
    if (!ob || this.held === ob || Math.abs(ob.body.linvel().y) > 0.01) return false
    const { x, y, z } = ob.mesh.position,
      b = this.support(x, z)
    const expected = b && this.landing(b, x, z, key)
    if (!b || expected === undefined || Math.abs(y - expected) > 0.003) return false
    const place = this.placeAt(x, z)
    if (!place || (requested && requested !== place)) return false
    let found = false
    this.world.contactPairsWith(ob.body.collider(0), (other) => {
      if (other.handle === this.colliders.get(b)?.handle || this.kitchenSupports.get(other.handle) === place)
        found = true
    })
    return found
  }
  release() {
    const ob = this.held
    if (!ob) return
    ob.mesh.getObjectByName('supportShadow')!.visible = true
    ob.body.setBodyType(RAPIER.RigidBodyType.Dynamic, true)
    // A cancelled tilt can leave a kinematic angular velocity on a locked
    // cylinder. Do not transfer it to the resting object or a restored save.
    ob.body.setAngvel(V(), true)
    ob.body.setLinvel(V(), true)
    this.held = undefined
  }
  heldAngle(yaw: number) {
    return this.pickYaw + yaw - this.graspYaw
  }
  tick(palm: T.Vector3, yaw = 0, tip = 0) {
    if (this.held) {
      const angle = this.heldAngle(yaw)
      this.rotation.setFromAxisAngle(this.vertical, angle)
      if (tip) this.rotation.premultiply(new T.Quaternion().setFromAxisAngle(V(-1, 0, 0), tip))
      if (tip) this.held.mesh.quaternion.copy(this.rotation)
      else this.held.mesh.rotation.set(0, angle, 0)
      this.held.body.setNextKinematicRotation(this.rotation)
      this.held.body.setNextKinematicTranslation(palm)
    }
    this.world.step()
    for (const o of this.items) {
      const p = o.body.translation()
      o.mesh.position.set(p.x, p.y - itemSpec[o.key].h / 2, p.z)
      if (o === this.held && tip)
        o.mesh.position.copy(p).sub(V(0, itemSpec[o.key].h / 2, 0).applyQuaternion(this.rotation))
    }
    this.cup.step(this.world.timestep)
  }
}
