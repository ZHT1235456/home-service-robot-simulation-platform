import { barX } from './mug'
import * as T from 'three'
import { PI, V, clamp } from './form'
import type { Kind } from './objects'

export type Tool = Kind | 'handle' | 'cloth' | 'linen'
const up = V(0, 1, 0)
export const paired = (k?: Tool) => k === 'plate' || k === 'book' || k === 'file' || k === 'toy'
export const aligned = (k?: Tool) => k === 'remote' || k === 'book' || k === 'file' || k === 'toy'
const q = (a: T.Vector3, rad: number) => new T.Quaternion().setFromAxisAngle(a, rad)
type Pose = {
  rotation: T.Quaternion
  offset: T.Vector3
  fingers: number[][]
  thumb: T.Vector3
  knuckle: number
  pole: T.Vector3
  levelFingertips?: number
  thumbDepth?: number
}
const sizes = [0.96, 1, 0.94, 0.8]
export { sizes }

// Solve proximal + middle links for a pad centre with a specified distal tangent.
// Angles are absolute around the knuckle's X axis, measured from -Y towards +Z.
function digit(size: number, down: number, inside: number, angle: number) {
  const a = 0.034 * size,
    b = 0.027 * size,
    c = 0.016 * size
  const y = down - c * Math.cos(angle),
    z = inside - c * Math.sin(angle)
  const bend = Math.acos(clamp((y * y + z * z - a * a - b * b) / (2 * a * b), -1, 1))
  const first = Math.atan2(z, y) - Math.atan2(b * Math.sin(bend), a + b * Math.cos(bend))
  return [first, first + bend, angle]
}

// The origin is the centre of the carried body. +Z in the hand points out of its
// soft palm pad, -Y along the fingers. Offsets and joints describe the same grasp.
export function graspPose(k: Tool, side: number, t: number, yaw: number, across = false): Pose {
  const frame = q(up, yaw),
    open = 1 - t
  if (k === 'linen') {
    const rotation = new T.Quaternion().setFromRotationMatrix(
      new T.Matrix4().makeBasis(V(-1, 0, 0), V(0, 0, -1), V(0, -1, 0)),
    )
    return {
      rotation,
      offset: V(0, 0.028, 0.023),
      fingers: sizes.map(() => [0.07, 0.2, 0.47 + t * 0.19]),
      thumb: V(side * 0.055, 0.018, 0.013),
      knuckle: 0.053,
      pole: V(side, -0.15, 0.25),
    }
  }
  if (paired(k)) {
    const plate = k === 'plate',
      bear = k === 'toy'
    const half = plate
      ? 0.126
      : bear
        ? 0.062
        : k === 'book'
          ? across
            ? 0.122
            : 0.095
          : across
            ? 0.1385
            : 0.105
    const h = plate ? 0.037 : bear ? 0.168 : k === 'book' ? 0.049 : 0.017
    const lift = plate ? 0.062 : bear ? 0.13 : k === 'book' ? 0.08 : 0.07
    const clearance = plate ? 0.032 : bear ? 0.036 : 0.033
    const rotation = frame.clone().multiply(q(up, (-side * PI) / 2))
    const offset = V(
      side * (half + clearance + open * (plate ? 0.021 : 0.026)),
      lift - h / 2 + (plate ? 0.038 : 0.028) * open + 0.012 * Math.sin(t * PI),
      0,
    ).applyQuaternion(frame)
    const fingers = sizes.map((size, i) => {
      const spread = (i - 1.5) * 0.023
      const under = plate ? Math.sqrt(0.118 ** 2 - spread ** 2) : 0
      const inward = plate
        ? half + clearance - under
        : bear
          ? 0.027 + Math.abs(spread) * 0.19
          : clearance - 0.009
      const y = plate ? 0.014 : bear ? 0.066 : k === 'file' ? 0.011 : 0.023
      const bend = plate ? 1.26 : bear ? 0.67 : 0.46
      const angles = digit(size, lift + 0.007 - y - (1 - size) * 0.054, inward, bend)
      return angles.map((a, j) => a * t + [0.05, 0.15, 0.2][j] * open)
    })
    const top = plate ? 0.045 : bear ? 0.158 : h + 0.009
    const thumb = V(
      side * (0.02 + 0.017 * open),
      top - lift + 0.019 * open,
      (plate ? 0.051 : bear ? 0.056 : 0.055) - 0.012 * open,
    )
    return {
      rotation,
      offset,
      fingers,
      thumb,
      levelFingertips: 1,
      knuckle: plate ? 0.037 : bear ? 0.049 : k === 'book' ? 0.028 : 0.0095,
      pole: V(side, 0.45, 0.35),
    }
  }
  if (k === 'remote' || k === 'cloth') {
    const cloth = k === 'cloth'
    // Oppose the thumb and the fingertips across the two long edges of the remote.
    const rotation = frame
      .clone()
      .multiply(
        new T.Quaternion().setFromRotationMatrix(
          new T.Matrix4().makeBasis(V(0, 0, 1), V(-1, 0, 0), V(0, -1, 0)),
        ),
      )
    const offset = V(cloth ? 0.023 : 0.008, cloth ? 0.027 : 0.061 + 0.029 * open, 0).applyQuaternion(frame)
    const fingers = sizes.map((size) => {
      if (cloth) return [0.032, 0.076, 0.12]
      const end = digit(size, 0.054, 0.06, 1.75)
      return end.map((a, i) => a * t + [0.17, 0.51, 0.91][i] * open)
    })
    return {
      rotation,
      offset,
      fingers,
      thumb: cloth ? V(-0.057, 0.012, 0.021) : V(-0.012, 0.056 + open * 0.018, 0.059 - open * 0.009),
      knuckle: 0.055,
      pole: V(-0.4, 1, 0.25),
    }
  }
  const radius = k === 'handle' ? 0.023 : 0.0466
  const rotation = frame.multiply(
    new T.Quaternion().setFromEuler(new T.Euler(0, (-side * PI) / 2, (side * PI) / 2, 'YXZ')),
  )
  if (k === 'coffee' || k === 'mug') {
    // The middle and ring fingers hook into the opening. Index and little
    // finger brace the two bends; the thumb closes from behind the loop.
    const offset = V(side * (barX + 0.031 + open * 0.029), 0, -0.001).applyQuaternion(q(up, yaw))
    const fingers = sizes.map((size, i) => {
      const inside = i === 1 || i === 2
      const bend = inside ? digit(size, 0.013, 0.0505, 2.88) : digit(size, 0.028, 0.0375, 2.72)
      return bend.map((v, j) => v * t + [0.07, 0.37, 0.77][j] * open)
    })
    return {
      rotation,
      offset,
      fingers,
      thumb: V(side * (0.034 + open * 0.012), 0.019 + open * 0.023, 0.036 - open * 0.009),
      knuckle: 0.054,
      pole: V(side * 0.25, 0.27, 1),
    }
  }
  const gap = radius + 0.027
  const offset = V(0, -0.01, -gap - 0.013 * open).applyQuaternion(rotation)
  const fingers = sizes.map((size, i) => {
    const a = radius + 0.009
    const arc = (k === 'handle' ? 1.88 : 1.22) * size
    const end = digit(size, a * Math.sin(arc) - 0.003, gap - a * Math.cos(arc), arc + 0.21)
    return end.map((v, j) => v * t + [0.08, 0.14, 0.26][j] * open)
  })
  const thumb = V(
    side * (0.013 + 0.021 * open),
    0.01 + radius + 0.008 + open * 0.019,
    gap - 0.014 - open * 0.012,
  )
  return { rotation, offset, fingers, thumb, knuckle: 0.057, pole: V(side * 0.3, 1, 0.14) }
}

// The support hand rolls outside the silhouette before it slides under the
// load. Reverse exactly the same path to withdraw before setting down.
export const padHeight = 0.028
export function cradlePose(k: Kind, side: number, t: number, w: number, h: number, across = false): Pose {
  const phase = (lo: number, hi: number) => T.MathUtils.smoothstep(t, lo, hi)
  const from = graspPose(k, side, 1 - phase(0, 0.2), 0, across)
  const roll = phase(0.25, 0.55),
    slide = phase(0.55, 0.89),
    seat = phase(0.87, 1)
  const yaw = k === 'remote' ? 0.82 : 0.39
  const wrist = V(side * Math.cos(yaw), 0, -Math.sin(yaw))
  const rotation = new T.Quaternion().setFromRotationMatrix(
    new T.Matrix4().makeBasis(wrist.clone().cross(up), wrist, up),
  )
  const offset = V(side * (w / 2 + 0.119), -h / 2 - padHeight - 0.027, 0)
  offset.x = T.MathUtils.lerp(offset.x, wrist.x * (w < 0.12 ? -0.014 : 0.001), slide)
  offset.z = wrist.z * (w < 0.12 ? -0.014 : 0.001) * slide
  offset.y += seat * 0.027
  const supported = paired(k)
  if (supported) {
    const outside = from.offset.clone()
    outside.x = side * (w / 2 + 0.119)
    from.offset.lerp(outside, phase(0.13, 0.31))
    offset.lerp(from.offset, 1 - phase(0.28, 0.57))
    rotation.slerp(from.rotation, 1 - roll)
  }
  const bend = supported ? roll : 1
  const fingers = sizes.map((size, i) => {
    const arc = Math.asin(0.019 / (0.077 * size))
    return [arc + 0.061, arc - 0.008, arc - 0.12].map((angle, j) =>
      T.MathUtils.lerp(from.fingers[i][j], angle, bend),
    )
  })
  return {
    rotation,
    offset,
    fingers,
    thumb: from.thumb.lerp(V(side * 0.052, -0.014, 0.014), bend),
    knuckle: T.MathUtils.lerp(from.knuckle, 0.05, bend),
    thumbDepth: T.MathUtils.lerp(0.019, 0.014, bend),
    pole: from.pole.lerp(V(side, 0.05, -0.16), bend),
    levelFingertips: 1 - bend,
  }
}

// Orient both phalanges, keeping the thumb knuckle outside the grasp volume.
export function oppose(base: T.Group, tip: T.Group, pose: Pose, t: number) {
  const goal = pose.thumb.clone().sub(base.parent!.position)
  const a = 0.042,
    b = 0.0275,
    d = clamp(goal.length(), a - b + 0.0001, a + b - 0.00001)
  const axis = goal.normalize()
  const along = (a * a - b * b + d * d) / (2 * d)
  const joint = pose.pole
    .addScaledVector(axis, -pose.pole.dot(axis))
    .normalize()
    .multiplyScalar(Math.sqrt(Math.max(0, a * a - along * along)))
    .addScaledVector(axis, along)
  const down = V(0, -1, 0)
  const parent = new T.Quaternion().setFromUnitVectors(down, joint.clone().normalize())
  const child = new T.Quaternion().setFromUnitVectors(down, axis.multiplyScalar(d).sub(joint).normalize())
  base.quaternion.slerp(parent, t)
  tip.quaternion.slerp(parent.invert().multiply(child), t)
}
