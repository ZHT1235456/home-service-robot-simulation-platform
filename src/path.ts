import { home, northEdge } from './residence'
import { V } from './form'
import { Point, Solid } from './house'
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export const heading = (a: Point, b: Point) => Math.atan2(b.x - a.x, b.z - a.z)
export const turn = (d: number) => Math.atan2(Math.sin(d), Math.cos(d))
export function hits(x: number, z: number, b: Solid, pad = 0.325) {
  const u = Math.max(0, Math.abs(x - b.x) - b.w / 2),
    v = Math.max(0, Math.abs(z - b.z) - b.d / 2)
  return u * u + v * v < pad * pad
}
// A* uses walls, fixed built-ins and only the occupied cells measured by the depth camera.
export function plan(
  start: Point,
  goal: Point,
  solids: Solid[],
  observations: Iterable<Point>,
  goClose = true,
) {
  const samples = Array.from(observations)
  // A narrow aisle can fall between grid lines. Refine only failed routes,
  // keeping the same obstacle margins even when both ends are tight.
  return search(10) ?? search(20)
  function search(res: number) {
    const W = Math.round((home.right + 7) * res) + 1,
      offset = -res * northEdge,
      H = offset + res * 5 + 1,
      N = W * H,
      border = 0.4 * res
    const id = (x: number, z: number) => Math.round(res * x) + 7 * res + (Math.round(res * z) + offset) * W
    const point = (i: number) => V(((i % W) - 7 * res) / res, 0, (Math.floor(i / W) - offset) / res)
    const closed = new Uint8Array(N),
      prev = new Int32Array(N).fill(-1),
      cost = new Float32Array(N).fill(Infinity)
    function mask(x: number, z: number, w: number, d: number, pad: number) {
      const xmin = Math.max(0, Math.floor((x - w / 2 - pad) * res) + 7 * res),
        xmax = Math.min(W - 1, Math.ceil((x + w / 2 + pad) * res) + 7 * res)
      const zmin = Math.max(0, Math.floor((z - d / 2 - pad) * res) + offset),
        zmax = Math.min(H - 1, Math.ceil((z + d / 2 + pad) * res) + offset)
      for (let k = zmin; k <= zmax; k++)
        for (let i = xmin; i <= xmax; i++) {
          const dx = Math.max(0, Math.abs((i - 7 * res) / res - x) - w / 2),
            dz = Math.max(0, Math.abs((k - offset) / res - z) - d / 2)
          if (dx * dx + dz * dz < pad * pad) closed[i + W * k] = 1
        }
    }
    for (let i = 0; i < N; i++)
      if (i % W < border || i % W >= W - border || i < border * W || i >= (H - border) * W) closed[i] = 1
    for (const b of solids) if (b.fixed) mask(b.x, b.z, b.w, b.d, 0.357)
    for (const p of samples) mask(p.x, p.z, 0, 0, 0.357)
    const a = id(start.x, start.z),
      open = [a],
      score = new Float32Array(N)
    closed[a] = 0
    cost[a] = 0
    let best = -1,
      lowest = Infinity
    const sq = (i: number) => dist(point(i), goal)
    while (open.length) {
      let hi = 0
      for (let i = 1; i < open.length; i++) if (score[open[i]] < score[open[hi]]) hi = i
      const cur = open[hi]
      open[hi] = open[open.length - 1]
      open.pop()
      if (closed[cur] === 2) continue
      closed[cur] = 2
      const delta = sq(cur)
      if (delta < lowest) {
        best = cur
        lowest = delta
      }
      if (delta <= (goClose ? 0.591 : 0.092)) break
      for (const dz of [-W, 0, W])
        for (const dx of [-1, 0, 1]) {
          const j = cur + dz + dx
          if (closed[j] || (dx && dz && (closed[cur + dx] === 1 || closed[cur + dz] === 1))) continue
          const g = cost[cur] + (dx && dz ? 1.414214 : 1)
          if (g >= cost[j] - 0.00001) continue
          prev[j] = cur
          cost[j] = g
          score[j] = g + res * sq(j)
          open.push(j)
        }
    }
    if (best < 0 || lowest > (goClose ? 0.89 : 0.35)) return null
    const path: ReturnType<typeof V>[] = []
    for (let v = best; v !== a && v >= 0; v = prev[v]) path.push(point(v))
    path.reverse()
    return path.filter((p, i) => {
      if (i === path.length - 1) return true
      const before = point(i ? id(path[i - 1].x, path[i - 1].z) : a)
      return Math.abs(turn(heading(before, p) - heading(p, path[i + 1]))) > 0.001
    })
  }
}
