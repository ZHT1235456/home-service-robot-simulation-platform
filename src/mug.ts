import * as T from 'three'
import { V, mesh, type Mat } from './form'

// Handle profile relative to the rigid-body centre, in metres. The same curve
// drives the rendered ceramic loop and the contact test in cup coordinates.
export const handleRadius = 0.009
export const barX = 0.101
const spine = new T.CatmullRomCurve3([
  V(0.05, 0.044, 0),
  V(0.078, 0.045, 0),
  V(0.096, 0.037, 0),
  V(barX, 0.021, 0),
  V(barX, -0.018, 0),
  V(0.095, -0.034, 0),
  V(0.075, -0.041, 0),
  V(0.047, -0.038, 0),
])
const samples = spine.getPoints(64)
export function handleModel(cup: T.Group, finish: Mat) {
  mesh(cup, finish, new T.TubeGeometry(spine, 64, handleRadius, 16, false), 0, 0.062, 0)
}
export function cupGrip(
  center: T.Vector3,
  yaw: number,
  origin: T.Vector3,
  face: T.Vector3,
  fingers: T.Vector3[],
  thumb: T.Vector3,
) {
  const undo = new T.Quaternion().setFromAxisAngle(V(0, 1, 0), -yaw)
  const local = (p: T.Vector3) => p.clone().sub(center).applyQuaternion(undo)
  const onRing = (p: T.Vector3) => {
    let d = Infinity
    for (const v of samples) d = Math.min(d, p.distanceToSquared(v))
    return d >= (handleRadius + 0.004) ** 2 && d <= (handleRadius + 0.014) ** 2
  }
  const t = local(thumb),
    tips = fingers.map(local)
  if (
    local(origin).x < barX + 0.019 ||
    face.clone().applyQuaternion(undo).x > -0.96 ||
    !onRing(t) ||
    t.y < 0.024
  )
    return false
  const hooked = tips.filter(
    (p) =>
      onRing(p) && Math.abs(p.y) < 0.023 && Math.abs(p.z) < 0.011 && p.x > 0.067 && p.x < barX - handleRadius,
  )
  return hooked.length >= 2 && tips.some((p) => onRing(p) && p.z * t.z < -0.00018)
}
