// Elliptical freestanding bath in metres. The horizontal sections obey
// |x/a|^3 + |z/b|^3 = 1. Integrating the sections gives litres at each depth.
export const bottom = 0.147,
  limit = 0.412,
  drainX = 0.476,
  jetX = -0.365,
  jetZ = 0.117
export const widthAt = (h: number) => 0.673 + 0.424 * h
export const breadthAt = (h: number) => 0.257 + 0.268 * h
export const inside = (x: number, z: number, h: number) =>
  Math.abs(x / widthAt(h)) ** 3 + Math.abs(z / breadthAt(h)) ** 3 < 1
const area =
  (Array.from({ length: 1024 }, (_, i) => Math.cbrt(1 - ((i + 0.5) / 1024) ** 3)).reduce((a, b) => a + b) *
    4) /
  1024
export const litres = (h: number) =>
  1000 * area * h * (0.673 * 0.257 + ((0.673 * 0.268 + 0.424 * 0.257) * h) / 2 + (0.424 * 0.268 * h * h) / 3)
export const capacity = litres(limit)
export const nx = 99,
  nz = 47,
  dx = 0.018,
  step = 0.005
export const gridX = (i: number) => (i - (nx - 1) * 0.5) * dx
export const gridZ = (j: number) => (j - (nz - 1) * 0.5) * dx

export class TubFlow {
  volume = litres(0.266)
  depth = 0.266
  filling = false
  draining = false
  accelerated = true
  time = 0
  remaining = 0
  height = new Float32Array(nx * nz)
  velocity = new Float32Array(nx * nz)
  private wet = new Uint8Array(nx * nz)
  private maskDepth = -1
  private rest = 0
  ball = { active: false, x: 0.23, z: 0.027, y: 0.91, vx: 0, vy: 0, vz: 0, submerged: false }
  constructor() {
    this.updateWall()
  }
  reset(h = 0.266) {
    this.depth = Math.max(0, Math.min(limit, h))
    this.volume = litres(this.depth)
    this.filling = this.draining = this.ball.active = false
    this.clearWaves()
    this.updateWall()
  }
  private clearWaves() {
    this.height.fill(0)
    this.velocity.fill(0)
    this.rest = 0
    this.remaining = 0
  }
  private updateWall() {
    this.maskDepth = this.depth
    for (let j = 1; j < nz - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const k = i + nx * j
        this.wet[k] = +inside(gridX(i), gridZ(j), this.depth)
        if (!this.wet[k]) this.height[k] = this.velocity[k] = 0
      }
  }
  // Mexican-hat impulse. The lifted ring balances the depressed centre.
  ripple(x: number, z: number, amplitude = 0.034, r = 0.065) {
    if (this.depth < 0.004 || !inside(x, z, this.depth)) return
    this.rest = 5.8
    const a = Math.round(x / dx + (nx - 1) / 2),
      b = Math.round(z / dx + (nz - 1) / 2)
    const count = Math.ceil((2.7 * r) / dx)
    for (let j = Math.max(1, b - count); j <= Math.min(nz - 2, b + count); j++)
      for (let i = Math.max(1, a - count); i <= Math.min(nx - 2, a + count); i++) {
        const k = i + nx * j
        if (!this.wet[k]) continue
        const t = ((gridX(i) - x) ** 2 + (gridZ(j) - z) ** 2) / (r * r)
        this.height[k] += amplitude * (t - 1) * Math.exp(-t)
      }
  }
  launch() {
    Object.assign(this.ball, {
      active: true,
      x: 0.243,
      y: 0.984,
      z: 0.055,
      vx: -0.21,
      vz: -0.103,
      vy: 0.03,
      submerged: false,
    })
    this.rest = 6
  }
  private buoy() {
    const b = this.ball
    if (!b.active) return
    const i = Math.round(b.x / dx + (nx - 1) / 2) + nx * Math.round(b.z / dx + (nz - 1) / 2)
    const r = 0.045
    const cap = Math.min(2 * r, Math.max(0, bottom + this.depth + this.height[i] - b.y + r))
    const fraction = (cap * cap * (3 * r - cap)) / (4 * r ** 3)
    // Buoyancy from the immersed spherical cap. Relative density 0.58.
    b.vy += 9.81 * (fraction / 0.58 - 1) * step
    if (cap > 0 && this.depth > 0.004) {
      const impact = !b.submerged && b.vy < -0.5
      if (impact) this.ripple(b.x, b.z, 0.053, 0.085)
      b.vy *= Math.exp(-step * (4 + 21 * fraction))
      const slope = (-9.81 * step) / (2 * dx)
      b.vx = b.vx * 0.994 + slope * (this.height[i + 1] - this.height[i - 1])
      b.vz = b.vz * 0.994 + slope * (this.height[i + nx] - this.height[i - nx])
      // Local surface currents from the falling jet and the rotating outlet.
      if (this.filling || this.draining) {
        const u = b.x - (this.filling ? jetX : drainX),
          w = b.z - (this.filling ? jetZ : 0)
        const d = Math.hypot(u, w)
        const pull = this.filling ? 0.32 * Math.exp(-4 * d) : -0.049 / (0.25 + d * 4)
        const swirl = this.draining ? 0.31 * Math.exp(-10 * d) : 0
        b.vx += (step * (pull * u - swirl * w)) / (0.03 + d)
        b.vz += (step * (pull * w + swirl * u)) / (0.03 + d)
      }
      b.submerged = true
    } else b.submerged = false
    b.y += step * b.vy
    if (b.y < bottom + r) {
      b.y = bottom + r
      b.vy = Math.max(0, -b.vy * 0.17)
      b.vx *= 0.93
      b.vz *= 0.93
    }
    const x = b.x + step * b.vx,
      z = b.z + step * b.vz
    const a = widthAt(this.depth) - r - 0.009,
      c = breadthAt(this.depth) - r - 0.009
    const ratio = Math.cbrt(Math.abs(x / a) ** 3 + Math.abs(z / c) ** 3)
    if (ratio > 1) {
      const u = (x * Math.abs(x)) / a ** 3,
        v = (z * Math.abs(z)) / c ** 3
      const f = (1.55 * Math.max(0, u * b.vx + v * b.vz)) / (u * u + v * v)
      b.vx -= f * u
      b.vz -= f * v
    }
    b.x = x / Math.max(1, ratio)
    b.z = z / Math.max(1, ratio)
  }

  get moving() {
    return this.rest > 0 || this.filling || this.draining
  }
  private balance(dt: number) {
    const change =
      (this.filling ? 0.4 : this.draining ? -1.15 * Math.sqrt(this.depth / limit) : 0) *
      dt *
      (this.accelerated ? 40 : 1)
    this.volume = Math.min(capacity, Math.max(0, this.volume + change))
    if (this.volume >= capacity) this.filling = false
    if (this.volume <= 0) this.draining = false
    for (let i = 0; i < 4; i++)
      this.depth +=
        (this.volume - litres(this.depth)) / (1000 * area * widthAt(this.depth) * breadthAt(this.depth))
    this.depth =
      this.volume === capacity ? limit : this.volume === 0 ? 0 : Math.min(limit, Math.max(0, this.depth))
    if (Math.abs(this.depth - this.maskDepth) > 0.001 || this.volume === 0 || this.volume === capacity)
      this.updateWall()
  }
  advance(dt: number, near = true) {
    // Account for changing outflow even across a long or a missed frame.
    if (this.filling || this.draining) {
      for (let left = dt; left > 1e-9 && (this.filling || this.draining); left -= 0.02)
        this.balance(Math.min(left, 0.02))
    }
    if (!near) {
      if (this.rest > 0) this.clearWaves()
      if (this.ball.active) {
        this.ball.y = bottom + Math.max(0.045, this.depth - 0.005)
        this.ball.vy = this.ball.vx = this.ball.vz = 0
      }
      return
    }
    if (!this.moving) return
    const h = this.height,
      v = this.velocity,
      wet = this.wet
    this.remaining += Math.min(dt, 0.125)
    // Damped shallow-water waves, reflected at the actual wet perimeter.
    // At full depth the Courant number is .56, below 1/sqrt(2).
    const gain = (9.81 * this.depth * step) / (dx * dx)
    const maxHeight = Math.min(0.048, 0.95 * this.depth)
    if (this.depth < 0.002) {
      h.fill(0)
      v.fill(0)
    }
    while (this.remaining >= step - 1e-9) {
      this.remaining -= step
      this.time += step
      this.rest -= step
      this.buoy()
      if (this.depth < 0.002) continue
      const tick = Math.round(this.time / step)
      if (this.filling && tick % 13 === 0)
        this.ripple(
          jetX + 0.015 * Math.cos(this.time * 19),
          jetZ + 0.01 * Math.sin(this.time * 29),
          0.009 + 0.004 * Math.sin(this.time * 13),
          0.047,
        )
      if (this.draining && tick % 19 === 0)
        this.ripple(drainX + 0.024 * Math.cos(this.time * 9), 0.024 * Math.sin(this.time * 9), 0.002, 0.05)
      for (let k = nx; k < h.length - nx; k++)
        if (wet[k]) {
          const y = h[k]
          const lap =
            (h[k - 1] - y) * wet[k - 1] +
            (h[k + 1] - y) * wet[k + 1] +
            (h[k - nx] - y) * wet[k - nx] +
            (h[k + nx] - y) * wet[k + nx]
          v[k] = v[k] * 0.992 + gain * lap
        }
      let sum = 0,
        count = 0
      for (let k = nx; k < h.length - nx; k++)
        if (wet[k]) {
          h[k] = Math.max(-maxHeight, Math.min(maxHeight, h[k] + v[k] * step))
          sum += h[k]
          count++
        }
      const offset = sum / count
      for (let k = nx; k < h.length - nx; k++) if (wet[k]) h[k] -= offset
    }
    if (!this.moving) this.clearWaves()
  }
}
