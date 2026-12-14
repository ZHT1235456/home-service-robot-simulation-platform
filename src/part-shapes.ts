import * as T from 'three'
// Retain the primitive transforms when immutable pieces are merged for drawing.
// The map is external so cloning a render mesh never serialises a physics world.
export type Primitive = { frame: T.Matrix4; kind: 'box' | 'round' | 'ball' | 'tube'; name?: string }
const baked = new WeakMap<T.BufferGeometry, Primitive[]>()
const up = new T.Vector3(0, 1, 0)
const unit = new T.Quaternion()
export function primitives(mesh: T.Mesh): Primitive[] {
  const g = mesh.geometry,
    known = baked.get(g)
  if (known) return known
  if (
    mesh.userData.visualOnly ||
    g instanceof T.PlaneGeometry ||
    g instanceof T.RingGeometry ||
    g instanceof T.CircleGeometry ||
    g instanceof T.ShapeGeometry
  )
    return []
  const name = mesh.userData.component || mesh.userData.circuit || mesh.name || undefined
  if (g.userData.sections)
    return g.userData.sections.map((box: T.Box3) => ({
      name: '绿植叶片',
      kind: 'box',
      frame: new T.Matrix4().compose(
        box.getCenter(new T.Vector3()),
        unit,
        box.getSize(new T.Vector3()).multiplyScalar(0.5),
      ),
    }))
  if (g instanceof T.TubeGeometry || g instanceof T.TorusGeometry) {
    const a = g.parameters,
      torus = 'arc' in a
    // Bound chord error separately from the tube radius. A fixed segment
    // count turns thin stitching on large circular rugs into a wheel stop.
    const segments = torus
      ? Math.max(16, Math.ceil(a.arc / Math.max(0.01, 2 * Math.acos(Math.max(0, 1 - 0.003 / a.radius)))))
      : Math.min(32, a.tubularSegments)
    const points = torus
      ? Array.from(
          { length: segments + 1 },
          (_, i) =>
            new T.Vector3(
              Math.cos((i * a.arc) / segments) * a.radius,
              Math.sin((i * a.arc) / segments) * a.radius,
              0,
            ),
        )
      : a.path.getSpacedPoints(segments)
    const r = torus ? a.tube + a.radius * (1 - Math.cos((0.5 * a.arc) / segments)) : a.radius
    return points.slice(1).map((end: T.Vector3, i: number) => {
      const start = points[i],
        axis = end.clone().sub(start)
      const size = new T.Vector3(r, axis.length() / 2, r)
      const frame = new T.Matrix4().compose(
        start.clone().lerp(end, 0.5),
        new T.Quaternion().setFromUnitVectors(up, axis.normalize()),
        size,
      )
      return { frame, kind: 'tube', name }
    })
  }
  if (!g.boundingBox) g.computeBoundingBox()
  const size = g.boundingBox!.getSize(new T.Vector3()).multiplyScalar(0.5)
  if (Math.min(size.x, size.y, size.z) < 0.00005 || !Number.isFinite(size.lengthSq())) return []
  const frame = new T.Matrix4().compose(g.boundingBox!.getCenter(new T.Vector3()), unit, size)
  return [
    {
      frame,
      name,
      kind:
        g instanceof T.CylinderGeometry || g instanceof T.LatheGeometry
          ? 'round'
          : g instanceof T.SphereGeometry
            ? 'ball'
            : 'box',
    },
  ]
}
export function retain(mesh: T.Mesh, transform: T.Matrix4, group: Primitive[]) {
  if (mesh.userData.visualOnly) return
  for (const p of primitives(mesh))
    group.push({ ...p, frame: new T.Matrix4().multiplyMatrices(transform, p.frame) })
}
export function remember(g: T.BufferGeometry, parts: Primitive[]) {
  baked.set(g, parts)
}
export type Components = Primitive[]
