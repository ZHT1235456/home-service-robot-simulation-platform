import * as T from 'three'
import RAPIER from '@dimforge/rapier3d-compat'
import { V } from './form'
import { paired } from './grasp'
import { fountain, machineName } from './drinks'
import { itemSpec, type Item, type Kind, type Physics } from './objects'
import type { Robot } from './robot'
import { barX, handleRadius } from './mug'

const vertical = V(0, 1, 0)
const clearance = 0.007
const cup = (key: Kind) => key === 'coffee' || key === 'mug'
const rotation = (yaw: number) => new T.Quaternion().setFromAxisAngle(vertical, yaw)
const handle = (p: T.Vector3, r: T.Quaternion) =>
  V((barX + 0.05) * 0.5, 0, 0)
    .applyQuaternion(r)
    .add(p)
// The ceramic loop protrudes outside the cup's cylindrical rigid body.
const handleShape = new RAPIER.Cuboid((barX - 0.05) * 0.5 + handleRadius, 0.055, handleRadius)
type Solid = { shape: RAPIER.Shape; p: T.Vector3; q: T.Quaternion; radius: number }
function bounds(key: Kind) {
  const { w, h, d, round } = itemSpec[key]
  return 0.5 * Math.hypot(w, h, round ? 0 : d)
}
function solids(ob: Item, center: T.Vector3, yaw: number, tip = 0) {
  const q = rotation(yaw)
  if (tip) q.premultiply(new T.Quaternion().setFromAxisAngle(V(-1, 0, 0), tip))
  const shapes: Solid[] = [{ shape: ob.body.collider(0).shape, p: center, q, radius: bounds(ob.key) }]
  if (cup(ob.key)) shapes.push({ shape: handleShape, p: handle(center, q), q, radius: 0.069 })
  return shapes
}
function overlap(a: Solid, b: Solid, margin = clearance) {
  if (a.p.distanceToSquared(b.p) > (a.radius + b.radius + margin) ** 2) return false
  const c = a.shape.contactShape(a.p, a.q, b.shape, b.p, b.q, margin)
  return !!c && c.distance < margin
}
export type Obstruction = {
  key: Kind | 'dispenser' | `home:${string}`
  top?: number
  part: '手中物品' | '手臂' | '手指' | '手掌'
}
export const obstacleName = (key: Obstruction['key']) =>
  key === 'dispenser' ? machineName : key.startsWith('home:') ? key.slice(5) : itemSpec[key as Kind].name
export function armPose(b: Robot) {
  return {
    focus: b.focus.clone(),
    reach: b.reach,
    twist: b.twist,
    tipCup: b.tipCup,
    grip: b.grip,
    support: b.support,
    swivel: b.swivel,
  }
}
type Pose = ReturnType<typeof armPose>
export function setPose(b: Robot, p: Pose) {
  b.focus.copy(p.focus)
  b.reach = p.reach
  b.twist = p.twist
  b.tipCup = p.tipCup
  b.grip = p.grip
  b.support = p.support
  b.swivel = p.swivel
}
export function interpolate(b: Robot, a: Pose, z: Pose, u: number) {
  b.focus.lerpVectors(a.focus, z.focus, u)
  b.reach = a.reach + (z.reach - a.reach) * u
  b.tipCup = a.tipCup + (z.tipCup - a.tipCup) * u
  b.twist = a.twist + (z.twist - a.twist) * u
  b.grip = a.grip + (z.grip - a.grip) * u
  b.swivel = a.swivel + (z.swivel - a.swivel) * u
  b.support = a.support + (z.support - a.support) * u
}
function segmentCost(a: Pose, b: Pose) {
  return (
    a.focus.distanceTo(b.focus) +
    Math.abs(a.reach - b.reach) * 1.1 +
    Math.abs(a.twist - b.twist) * 0.25 +
    Math.abs(a.swivel - b.swivel) * 0.25 +
    Math.abs(a.tipCup - b.tipCup) * 0.23 +
    Math.abs(a.grip - b.grip) * 0.085 +
    Math.abs(a.support - b.support) * 0.85
  )
}
export type Leg = { from: Pose; to: Pose; seconds: number }
type Nearby = {
  key: Obstruction['key']
  item?: Item
  center: T.Vector3
  yaw: number
  top: number
  parts: Solid[]
}
export class ArmGuard {
  private readonly capsule = new RAPIER.Capsule(0.1, 0.01)
  private readonly line: Solid = { shape: this.capsule, p: V(), q: new T.Quaternion(), radius: 0 }
  private readonly axis = V()
  private readonly dispenser: Nearby
  constructor(
    private b: Robot,
    private physics: Physics,
  ) {
    // Reuse the actual fixed physics shapes, including the space between the
    // drip tray and the head. A single bounding box would close the opening.
    let top = 0
    const parts = physics.dispenserParts.map((collider) => {
      const { shape } = collider
      const p = V().copy(collider.translation())
      let radius: number
      if (shape instanceof RAPIER.Cuboid) {
        const { x, y, z } = shape.halfExtents
        radius = Math.hypot(x, y, z)
        top = Math.max(top, p.y + y)
      } else if (shape instanceof RAPIER.Cylinder) {
        radius = Math.hypot(shape.radius, shape.halfHeight)
        top = Math.max(top, p.y + shape.halfHeight)
      } else throw new Error('Unsupported dispenser collider')
      return { shape, p, q: rotation(0), radius }
    })
    this.dispenser = { key: 'dispenser', center: V(fountain.x, fountain.y, fountain.z), yaw: 0, top, parts }
  }
  // Use the simulator as a short-range collision sensor. The task still needs a
  // camera detection and the physical contact check to pick up the target.
  nearby(key: Kind) {
    const list: Nearby[] = []
    if (this.dispenser.center.distanceToSquared(this.b.pos) < 2.05 ** 2) list.push(this.dispenser)
    for (const item of this.physics.items) {
      if (item.key === key || item.mesh.position.distanceToSquared(this.b.pos) > 2.05 ** 2) continue
      const center = item.mesh.position.clone()
      center.y += itemSpec[item.key].h / 2
      const yaw = item.mesh.rotation.y
      list.push({
        key: item.key,
        item,
        center,
        yaw,
        top: center.y + itemSpec[item.key].h / 2,
        parts: solids(item, center, yaw),
      })
    }
    return list
  }
  changed(key: Kind, list: Nearby[]) {
    for (const item of this.physics.items) {
      if (item.key === key || item.mesh.position.distanceToSquared(this.b.pos) > 2.05 ** 2) continue
      const old = list.find((o) => o.item === item)
      if (!old || Math.abs(old.yaw - item.mesh.rotation.y) > 0.01) return true
      const p = item.mesh.position
      if (
        Math.hypot(old.center.x - p.x, old.center.y - p.y - itemSpec[item.key].h / 2, old.center.z - p.z) >
        0.002
      )
        return true
    }
    return false
  }
  private fixed(s: Solid, part: Obstruction['part'], gripping = false): Obstruction | undefined {
    const h = this.physics.parts.hit(
      s.shape,
      s.p,
      s.q,
      part === '手中物品' ? -0.00065 : -0.0015,
      gripping ? '冰箱把手' : undefined,
    )
    if (h) return { key: `home:${h.part.name}`, part, top: h.part.box.max.y }
  }
  // The elbow and the finger joints come from the same IK solution used for rendering.
  hit(list: Nearby[], margin = clearance): Obstruction | undefined {
    const b = this.b,
      held = this.physics.held
    if (held) {
      const load = solids(held, b.palm, this.physics.heldAngle(b.root.rotation.y + b.twist), b.tipCup)
      for (const shape of load) {
        const found = this.fixed(shape, '手中物品')
        if (found) return found
      }
      for (const ob of list)
        for (const part of ob.parts)
          for (const shape of load) if (overlap(shape, part, margin)) return { key: ob.key, part: '手中物品' }
    }
    let handleGrip = false
    const line = (
      a: T.Vector3,
      z: T.Vector3,
      r: number,
      part: Obstruction['part'],
    ): Obstruction | undefined => {
      const ray = this.line
      ray.p.lerpVectors(a, z, 0.5)
      const length = this.axis.subVectors(z, a).length()
      ray.radius = length * 0.5 + r
      this.capsule.halfHeight = length * 0.5
      this.capsule.radius = r
      ray.q.setFromUnitVectors(vertical, this.axis.normalize())
      const found = this.fixed(ray, part, handleGrip && (part === '手指' || part === '手掌'))
      if (found) return found
      for (const ob of list)
        for (const prop of ob.parts) {
          if (overlap(ray, prop, margin)) return { key: ob.key, part }
        }
    }
    for (const arm of b.arms) {
      const active = paired(b.tool) || arm.side === b.primary || b.support > 0 || b.otherReach > 0
      if (!active) continue
      handleGrip = arm.side === b.primary ? b.tool === 'handle' : b.otherReach > 0
      const hand = arm.hand
      hand.updateWorldMatrix(true, false)
      const local = (x: number, y: number, z = 0) => V(x, y, z).applyMatrix4(hand.matrixWorld)
      const elbow = arm.elbow.getWorldPosition(V()),
        wrist = local(0, 0.109)
      const shoulder = arm.shoulder.clone().applyMatrix4(b.root.matrixWorld)
      const hit =
        line(shoulder, elbow, 0.061, '手臂') ||
        line(elbow, wrist, 0.049, '手臂') ||
        line(wrist, local(0, 0.036), 0.036, '手掌') ||
        line(local(-0.026, 0.033), local(0.026, 0.033), 0.033, '手掌')
      if (hit) return hit
      hand.updateWorldMatrix(false, true)
      const pos = (n: T.Object3D) => V().setFromMatrixPosition(n.matrixWorld)
      const { fingers, base, tip, thumbPad, pads } = arm.digits
      const thumb = line(pos(base), pos(tip), 0.014, '手指') || line(pos(tip), pos(thumbPad), 0.014, '手指')
      if (thumb) return thumb
      for (let i = 0; i < 4; i++) {
        const joints = fingers[i].s
        const joint = pos(joints[1]),
          end = pos(joints[2])
        const touch =
          line(pos(joints[0]), joint, 0.011, '手指') ||
          line(joint, end, 0.011, '手指') ||
          line(end, pos(pads[i]), 0.012, '手指')
        if (touch) return touch
      }
    }
  }
  // Sample only when a segment starts or a nearby body moves. The actual next
  // pose is checked again before committing each frame, including while driving.
  private sweep(points: Pose[], list: Nearby[], time: number, margin = clearance) {
    const bot = this.b
    for (let i = 1; i < points.length; i++) {
      const from = points[i - 1],
        to = points[i]
      const count = Math.max(4, Math.ceil(segmentCost(from, to) / 0.012))
      for (let j = 1; j <= count; j++) {
        interpolate(bot, from, to, j / count)
        bot.previewArms(time)
        const hit = this.hit(list, margin)
        if (hit) return hit
      }
    }
  }
  // Check the last few centimetres, closure, and the start of the lift together.
  pinch(
    key: Kind,
    point: T.Vector3,
    time: number,
    release = false,
    twist = this.b.twist,
    swivel = this.b.swivel,
    height = release ? (key === 'plate' ? 0.181 : 0.136) : 0.151,
  ) {
    const list = this.nearby(key),
      b = this.b,
      save = armPose(b)
    const low = { ...save, focus: point, swivel, twist, reach: 1, grip: release ? 1 : 0, support: 0 }
    const high = { ...low, focus: point.clone().add(V(0, height, 0)) }
    const other = { ...low, grip: 1 - low.grip }
    try {
      return this.sweep([high, low, other, { ...high, grip: other.grip }], list, time, clearance + 0.006)
    } finally {
      setPose(b, save)
      b.previewArms(time)
    }
  }
  plan(key: Kind, goal: Pose, seconds: number, time: number, path: 'free' | 'limited' | 'straight') {
    const limited = path === 'limited'
    const b = this.b,
      stored = armPose(b)
    const start = stored.reach === 0 ? { ...stored, focus: goal.focus.clone() } : stored
    const list = this.nearby(key)
    const leg = (from: Pose, to: Pose, duration: number) => ({ from, to, seconds: duration })
    try {
      const conflict = this.sweep([start, goal], list, time)
      if (!conflict) return { list, legs: [leg(start, goal, seconds)] }
      // Curves cannot solve a blocked grip or an occupied endpoint.
      if (
        path === 'straight' ||
        goal.grip !== start.grip ||
        goal.support !== start.support ||
        this.hitAt(goal, list, time)
      )
        return { list, conflict }
      const top = conflict.top ?? Math.max(...list.filter((o) => o.key === conflict.key).map((o) => o.top))
      const pad = Math.max(0.09, itemSpec[key].h * 0.5 + 0.046) + (start.support ? 0.09 : 0)
      const low = Math.max(start.focus.y, goal.focus.y)
      const high = limited ? low : Math.min(1.34, Math.max(top + pad, low + 0.06))
      const right = V(1, 0, 0).applyAxisAngle(vertical, b.root.rotation.y)
      for (const [y, side] of [
        [high, 0],
        [Math.min(high + 0.135, 1.39), 0],
        [low, 0.185],
        [low, -0.185],
        [high, 0.23],
        [high, -0.23],
      ]) {
        if (limited && y > low + 0.001) continue
        const startPoint = start.reach === 0 ? goal.focus.clone().lerp(b.pos, 0.35) : start.focus.clone()
        const endPoint = goal.reach === 0 ? start.focus.clone().lerp(b.pos, 0.35) : goal.focus.clone()
        const via = (base: Pose, p: T.Vector3) => ({
          ...base,
          focus: p.setY(y).addScaledVector(right, side),
          reach: 1,
        })
        const a = via(start, startPoint),
          z = via(goal, endPoint)
        const points = [start, a, z, goal].filter(
          (p, i, all) => !i || i === all.length - 1 || segmentCost(p, all[i - 1]) > 0.002,
        )
        if (this.sweep(points, list, time)) continue
        const legs = points
          .slice(1)
          .map((p, i) => leg(points[i], p, Math.min(0.96, Math.max(0.22, segmentCost(points[i], p) * 1.35))))
        return { list, legs, conflict, side }
      }
      return { list, conflict }
    } finally {
      setPose(b, stored)
      b.previewArms(time)
    }
  }
  private hitAt(p: Pose, list: Nearby[], t: number) {
    setPose(this.b, p)
    this.b.previewArms(t)
    return this.hit(list)
  }
}
