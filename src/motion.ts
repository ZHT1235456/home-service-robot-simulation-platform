import type { Vector3 } from 'three'
import { V, clamp } from './form'
import type { Solid, Point } from './house'
import { dist, heading, turn } from './path'

// Test the entire swept disc. Dynamic objects enter the route only through depth
// observations, with the live contact interlock still checked every simulation tick.
function sightLine(blocks: Solid[], depth: Iterable<Point>) {
  const occupied = blocks.filter((b) => b.fixed).map((b) => ({ x: b.x, z: b.z, w: b.w * 0.5, h: b.d * 0.5 }))
  for (const p of depth) occupied.push({ x: p.x, z: p.z, w: 0, h: 0 })
  return (a: Point, b: Point, pad = 0.345) => {
    const dx = b.x - a.x,
      dz = b.z - a.z,
      d2 = dx * dx + dz * dz
    const rangeX = Math.abs(dx) * 0.5 + pad,
      rangeZ = Math.abs(dz) * 0.5 + pad
    const mx = (a.x + b.x) / 2,
      mz = (a.z + b.z) / 2,
      r2 = pad * pad
    for (const box of occupied) {
      const { x, z, w, h } = box
      if (Math.abs(mx - x) > rangeX + w || Math.abs(mz - z) > rangeZ + h) continue
      const rx = x - a.x,
        rz = z - a.z
      const margin = Math.abs(rx * dz - rz * dx) - w * Math.abs(dz) - h * Math.abs(dx)
      if (margin > 0 && margin * margin >= r2 * d2) continue
      // Separating axes of the segment and the box.
      if (
        margin <= 0 &&
        Math.abs(mx - x) <= Math.abs(dx) * 0.5 + w &&
        Math.abs(mz - z) <= Math.abs(dz) * 0.5 + h
      )
        return false
      if (w || h) {
        for (const end of [a, b]) {
          const u = Math.max(0, Math.abs(end.x - x) - w),
            v = Math.max(0, Math.abs(end.z - z) - h)
          if (u * u + v * v < r2) return false
        }
      }
      for (let i = 0; i < (w || h ? 4 : 1); i++) {
        const u = rx + (i & 1 ? w : -w),
          v = rz + (i & 2 ? h : -h)
        const k = clamp((u * dx + v * dz) / (d2 || 1), 0, 1)
        if ((u - k * dx) ** 2 + (v - k * dz) ** 2 < r2) return false
      }
    }
    return true
  }
}

// Pull a route taut then round only corners whose chords still clear the walls.
export function trajectory(
  start: Vector3,
  grid: Vector3[],
  blocks: Solid[],
  depth: Iterable<Point>,
  initialSpeed = 0,
) {
  const clear = sightLine(blocks, depth),
    points = [start.clone()]
  for (let i = 0; i < grid.length; ) {
    let j = grid.length - 1
    while (j > i && !clear(points.at(-1)!, grid[j])) j--
    if (dist(points.at(-1)!, grid[j]) > 0.001) points.push(grid[j])
    i = j + 1
  }
  if (points.length === 1) return
  const nodes = [points[0]]
  function line(p: Vector3) {
    const prev = nodes.at(-1)!,
      length = dist(prev, p)
    if (length < 1e-6) return
    const n = Math.max(1, Math.ceil(length / 0.045))
    for (let i = 1; i <= n; i++) nodes.push(prev.clone().lerp(p, i / n))
  }
  for (let j = 1; j < points.length - 1; j++) {
    const a = points[j - 1],
      b = points[j],
      c = points[j + 1]
    let trim = Math.min(0.57, dist(a, b) * 0.44, dist(b, c) * 0.44),
      smooth = false
    while (trim > 0.032) {
      const u = b.clone().lerp(a, trim / dist(a, b)),
        v = b.clone().lerp(c, trim / dist(b, c))
      const curve = [u],
        n = Math.max(4, Math.ceil((2 * trim) / 0.04))
      for (let i = 1; i <= n; i++) {
        const s = i / n
        const next = u.clone().lerp(b, s).lerp(b.clone().lerp(v, s), s)
        if (!clear(curve[i - 1], next, 0.331)) break
        curve.push(next)
      }
      if (curve.length === n + 1) {
        line(u)
        nodes.push(...curve.slice(1))
        smooth = true
        break
      }
      trim *= 0.55
    }
    if (!smooth) line(b)
  }
  line(points.at(-1)!)
  if (nodes.length === 2) nodes.splice(1, 0, nodes[0].clone().lerp(nodes[1], 0.5))
  // Forward and backward speed passes enforce longitudinal acceleration and
  // the lateral speed limit through bends, including approach and braking.
  const end = nodes.length - 1,
    s = [0],
    t = [0],
    v = [initialSpeed],
    accel = 2.65
  for (let j = 1; j <= end; j++) {
    const ds = dist(nodes[j - 1], nodes[j])
    s.push(s[j - 1] + ds)
    const da =
      j === end ? 0 : Math.abs(turn(heading(nodes[j], nodes[j + 1]) - heading(nodes[j - 1], nodes[j])))
    const bend = da > 0.0001 ? Math.max(0.105, Math.sqrt((1.9 * ds) / da)) : 1.28
    v.push(j === end ? 0 : Math.min(1.28, bend, Math.sqrt(v[j - 1] ** 2 + 2 * accel * ds)))
  }
  for (let j = end - 1; j >= 0; j--)
    v[j] = Math.min(v[j], Math.sqrt(v[j + 1] ** 2 + 2 * accel * (s[j + 1] - s[j])))
  for (let j = 1; j <= end; j++) t.push(t[j - 1] + (2 * (s[j] - s[j - 1])) / (v[j] + v[j - 1]))
  const cursor = V(),
    aim = V()
  let j = 1
  return {
    duration: t[end],
    length: s[end],
    yaw: heading(nodes[0], nodes[1]),
    blockedAhead(depth: Iterable<Point>) {
      if (s[end] - s[j] < 0.55) return false
      for (const obs of depth) {
        if (Math.abs(obs.x - cursor.x) > 1.6 || Math.abs(obs.z - cursor.z) > 1.6) continue
        for (let k = j + 2; k <= end && s[k] - s[j] < 1.26; k += 2) {
          const x = nodes[k].x - obs.x,
            z = nodes[k].z - obs.z
          if (x * x + z * z < 0.313 ** 2) return true
        }
      }
      return false
    },
    sample(q: number) {
      const now = q * t[end]
      while (j < end && t[j] < now) j++
      const elapsed = now - t[j - 1],
        speed = v[j - 1] + (v[j] - v[j - 1]) * (elapsed / (t[j] - t[j - 1]))
      const d = s[j - 1] + ((speed + v[j - 1]) * elapsed) / 2
      cursor.lerpVectors(nodes[j - 1], nodes[j], clamp((d - s[j - 1]) / (s[j] - s[j - 1]), 0, 1))
      let k = j
      const look = Math.min(s[end], d + 0.13 + speed * 0.19)
      while (k < end && s[k] < look) k++
      aim.lerpVectors(nodes[k - 1], nodes[k], (look - s[k - 1]) / (s[k] - s[k - 1]))
      return {
        pos: cursor,
        speed,
        yaw: s[end] - d < 0.001 ? heading(nodes[end - 1], nodes[end]) : heading(cursor, aim),
      }
    },
  }
}
