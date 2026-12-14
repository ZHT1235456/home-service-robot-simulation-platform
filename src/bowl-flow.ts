// Both inner walls are truncated cones, with radius increasing 0.20 m per metre of depth.
// Heights include the base and mat. Use the same profile for liquid, mesh and valve timing.
function vessel(
  baseRadius: number,
  fullDepth: number,
  bottom: number,
  spout: number,
  jetZ: number,
  metal: boolean,
) {
  const radiusAt = (h: number) => baseRadius + 0.2 * h
  const litresAt = (h: number) =>
    Math.PI * 1000 * h * (baseRadius ** 2 + baseRadius * 0.2 * h + (0.04 * h * h) / 3)
  const capacity = litresAt(fullDepth)
  const depthAt = (fraction: number) =>
    (Math.cbrt(baseRadius ** 3 + (0.6 * capacity * Math.max(0, Math.min(1, fraction))) / (1000 * Math.PI)) -
      baseRadius) /
    0.2
  return { baseRadius, fullDepth, bottom, spout, jetZ, metal, capacity, depthAt, radiusAt, litresAt }
}
export const catBowl = vessel(0.114, 0.079, 0.125, 0.35, -0.052, false)
export const dogBowl = vessel(0.14, 0.068, 0.039, 0.231, -0.078, true)
export type Bowl = typeof catBowl
export const nozzle = 0.0108,
  speed = 0.91
export const flight = (d: number) => (Math.sqrt(speed * speed + 2 * 9.81 * d) - speed) / 9.81
export const rate = 1000 * Math.PI * nozzle ** 2 * speed
const ramp = 0.24
function delivered(t: number) {
  if (t < 0) return 0
  if (t >= ramp) return t - 0.5 * ramp
  return 0.5 * (t - (ramp / Math.PI) * Math.sin((Math.PI * t) / ramp))
}
export class Refill {
  age = 0
  readonly run: number
  readonly duration: number
  readonly initial: number
  readonly bowl: Bowl
  constructor(initial: number, bowl = catBowl) {
    this.bowl = bowl
    const { capacity, bottom, spout, depthAt } = bowl
    this.initial = initial
    this.run = ((0.91 - initial) * capacity) / rate + ramp
    this.duration = this.run + flight(spout - bottom - depthAt(0.91))
  }
  sample(t: number) {
    this.age = t
    // Integrate the tapered valve opening at the time of emission, not at the spout.
    const { bottom, spout, depthAt, capacity } = this.bowl
    let fraction = this.initial
    for (let i = 0; i < 4; i++) {
      const launch = t - flight(spout - bottom - depthAt(fraction))
      const total = launch < this.run / 2 ? delivered(launch) : this.run - ramp - delivered(this.run - launch)
      fraction = this.initial + (total * rate) / capacity
    }
    return t >= this.duration ? 0.91 : Math.min(0.91, fraction)
  }
}
export const N = 73
const size = N * N,
  mid = (N - 1) / 2,
  dt = 1 / 240
const sat = (a: number) => Math.max(0, Math.min(1, a))
const cap = (a: number) => Math.max(-1, Math.min(1, a))
// Height and velocity on a disc, with reflecting wall boundaries. Store slopes and
// displacement in a filterable byte texture so WebGL does not need float extensions.
export class BowlWaves {
  height = new Float32Array(size)
  velocity = new Float32Array(size)
  pixels = new Uint8Array(size * 4)
  private time = 0
  private remaining = 0
  private still = 3
  private cells: number[] = []
  private adjacent = new Uint16Array(size * 4)
  private rim: number[] = []
  private bowl: Bowl
  constructor(bowl = catBowl) {
    this.bowl = bowl
    const active = (x: number, z: number) => x * x + z * z <= (mid - 1) ** 2
    for (let z = -mid; z <= mid; z++)
      for (let x = -mid; x <= mid; x++) {
        const i = (z + mid) * N + x + mid
        if (!active(x, z)) {
          const s = (mid - 1.76) / Math.hypot(x, z)
          this.rim.push(i, (Math.round(z * s) + mid) * N + mid + Math.round(x * s))
          continue
        }
        this.cells.push(i)
        this.adjacent.set(
          [
            active(x - 1, z) ? i - 1 : i,
            active(x + 1, z) ? i + 1 : i,
            active(x, z - 1) ? i - N : i,
            active(x, z + 1) ? i + N : i,
          ],
          4 * i,
        )
      }
    this.pixels.fill(128)
  }
  step(elapsed: number, depth: number, power: number) {
    if (!power && this.still >= 2.4) return false
    this.still = power ? 0 : this.still + elapsed
    const h = this.height,
      v = this.velocity,
      p = this.pixels,
      n = this.adjacent,
      r = this.bowl.radiusAt(depth)
    if (this.still >= 2.4) {
      h.fill(0)
      v.fill(0)
      p.fill(128)
      return true
    }
    const dx = r / (mid - 1),
      c = Math.min(0.5, Math.sqrt(9.81 * (0.006 + depth)))
    const k = ((c * dt) / dx) ** 2,
      damp = Math.exp(-3.06 * dt)
    this.remaining += Math.min(elapsed, 0.12)
    while (this.remaining >= dt) {
      this.remaining -= dt
      this.time += dt
      for (const i of this.cells) {
        const j = 4 * i
        v[i] = (v[i] + k * (h[n[j]] + h[n[j + 1]] + h[n[j + 2]] + h[n[j + 3]] - 4 * h[i])) * damp
      }
      if (power) {
        const t = this.time,
          x = mid + 0.55 * Math.sin(t * 22),
          z = mid + this.bowl.jetZ / dx + 0.48 * Math.cos(t * 27)
        // Equal and opposite impulse on the little depression and its raised lip.
        const force =
          (0.82 + 0.51 * Math.sin(t * 51) + 0.23 * Math.sin(t * 76.7) + 0.29 * Math.cos(t * 34)) * power
        // Each cell covers a larger area in the wider bowl. Keep the jet footprint in metres.
        const width = (0.00865 / dx) ** 2
        let sum = 0
        for (let j = Math.round(z) - 6; j <= Math.round(z) + 6; j++)
          for (let i = mid - 6; i <= mid + 6; i++) {
            const d = ((i - x) ** 2 + (j - z) ** 2) / width
            const dv = (d - 1) * Math.exp(-d) * 0.00083 * force
            v[j * N + i] += dv
            sum += dv
          }
        v[Math.round(z) * N + mid] -= sum
      }
      for (const i of this.cells) h[i] += v[i]
    }
    for (const i of this.cells) {
      const j = 4 * i
      p[j] = 128 + Math.round(126 * cap((h[n[j]] - h[n[j + 1]]) / (dx * 1.42)))
      p[j + 1] = 128 + Math.round(126 * cap((h[n[j + 2]] - h[n[j + 3]]) / (dx * 1.42)))
      p[j + 2] = 128 + Math.round(126 * cap(h[i] / 0.007))
      p[j + 3] = Math.round(255 * sat(Math.abs(v[i]) * 1800))
    }
    for (let j = 0; j < this.rim.length; j += 2) {
      const to = this.rim[j] * 4,
        from = this.rim[j + 1] * 4
      p[to] = p[from]
      p[to + 1] = p[from + 1]
      p[to + 2] = p[from + 2]
      p[to + 3] = p[from + 3]
    }
    return true
  }
}
