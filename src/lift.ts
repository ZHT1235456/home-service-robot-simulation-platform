import * as T from 'three'
import { group, box, rod, glow, paint, stone, batch, canvas, mesh, PI, clamp } from './form'
import type { Solid } from './house'

export const shaft = { x: 9.6, z: 0.48, w: 0.985, d: 1.23, upper: 3.16, approach: -0.56, hall: 2.07 }
const brass = paint(0xc29960, 0.28, 0.62),
  bronze = paint(0x5a4638, 0.3, 0.54)
const glass = new T.MeshStandardMaterial({
  color: 0xc3deda,
  roughness: 0.12,
  metalness: 0.16,
  transparent: true,
  opacity: 0.097,
  depthWrite: false,
})

// The front gate serves the ground floor, the opposite one the gallery.
// The rails and the two retracting landing gates stay attached to the house.
export class Lift {
  car: T.Group
  gates: T.Group[] = []
  indicators: T.MeshBasicMaterial[] = []
  active = false
  constructor(
    scene: T.Scene,
    solid: (name: string, x: number, z: number, w: number, d: number, h: number) => Solid,
  ) {
    const { x, z, w, d, upper } = shaft
    const frame = group(scene, x, 0, z)
    solid('升降梯', x, z, w, d, upper)
    const car = (this.car = group(scene, x, 0, z))
    car.userData.articulated = true
    car.name = '升降平台'
    box(car, bronze, 0, -0.074, 0, w - 0.054, 0.119, d - 0.057, 0.019)
    box(car, stone, 0, -0.012, 0, w - 0.056, 0.024, d - 0.052, 0.008)
    box(car, bronze, 0, 2.08, 0, w - 0.049, 0.098, d - 0.062, 0.019)
    box(car, glow, 0, 2.023, 0, w - 0.173, 0.018, d - 0.207, 0.009)
    for (const side of [-1, 1]) {
      const sx = side * (w / 2 - 0.023)
      box(frame, glass, sx, 3.118, 0, 0.014, 6.23, d - 0.02, 0, false)
      box(frame, bronze, sx, 3.118, 0, 0.058, 6.23, 0.089)
      for (const sign of [-1, 1]) {
        const sz = sign * (d / 2 - 0.026)
        box(frame, bronze, sx, 3.118, sz, 0.053, 6.23, 0.061)
        box(frame, brass, sx + side * 0.029, 3.118, sz, 0.009, 6.23, 0.032)
        box(car, brass, side * (w / 2 - 0.065), 1.012, sz - sign * 0.039, 0.024, 2.079, 0.024, 0.006)
        box(car, glow, side * (w / 2 - 0.067), -0.036, sz, 0.0084, 0.012, 0.038)
      }
      for (const y of [0.11, 0.94, 1.98])
        box(car, brass, side * (w / 2 - 0.067), y, 0, 0.035, 0.035, d - 0.13, 0.012)
      box(car, glass, side * (w / 2 - 0.065), 0.5, 0, 0.011, 0.94, d - 0.141, 0, false)
      box(car, glow, 0, -0.041, side * (d / 2 - 0.024), w - 0.109, 0.015, 0.012)
      rod(frame, brass, sx - side * 0.038, 3.11, 0.01, 0.011, 6.22)
    }
    for (const floor of [0, 1]) {
      const y = floor * upper,
        sign = floor ? 1 : -1,
        edge = (sign * d) / 2
      const gate = group(scene, x, y, z + edge)
      gate.userData.articulated = true
      this.gates.push(gate)
      box(gate, glass, 0, 1.038, 0, w - 0.055, 2.067, 0.023, 0, false)
      for (const h of [0.041, 1.04, 2.035]) box(gate, brass, 0, h, 0, w - 0.067, 0.035, 0.039, 0.006)
      for (const s of [-1, 1]) box(gate, bronze, s * (w / 2 - 0.04), 1.037, 0, 0.023, 2.046, 0.028)
      for (let i = -4; i <= 4; i++) box(gate, brass, i * 0.093, 1.074, 0, 0.055, 0.008, 0.029)
      box(frame, bronze, 0, y + 2.183, edge, w, 0.226, 0.105, 0.014)
      box(frame, brass, 0, y + 2.288, edge, w, 0.012, 0.117)
      const display = canvas(320, 80, (c) => {
        c.fillStyle = '#302922'
        c.fillRect(0, 0, 320, 80)
        c.fillStyle = '#fff0bb'
        c.textAlign = 'center'
        c.font = '500 48px Segoe UI'
        c.fillText(floor ? '02   /   GALLERY' : '01   /   LIVING', 160, 56)
      })
      mesh(
        frame,
        new T.MeshBasicMaterial({ map: display }),
        new T.PlaneGeometry(0.54, 0.135),
        0,
        y + 2.189,
        edge + sign * 0.054,
      ).rotation.y = floor ? 0 : PI
      const led = new T.MeshBasicMaterial()
      this.indicators.push(led)
      box(frame, led, 0, y + 2.097, edge, 0.796, 0.015, 0.128)
      box(frame, glass, 0, y + 2.695, edge, w, 0.831, 0.015, 0, false)
      box(frame, glass, 0, y + 1.565, -edge, w, 3.124, 0.017, 0, false)
      box(frame, bronze, 0, y - 0.041, edge, w, 0.081, 0.114)
      batch(gate)
    }
    batch(car)
    frame.traverse((o) => {
      if (o instanceof T.Mesh) o.castShadow = false
    })
    batch(frame)
    this.sync(0, 0, 0)
  }
  sync(height: number, bottom: number, top: number) {
    this.car.position.y = clamp(height, 0, shaft.upper)
    this.gates.forEach((gate, i) => {
      const open = height === i * shaft.upper ? clamp(i ? top : bottom, 0, 1) : 0
      // Each shutter rolls into the lintel. Never open into an empty shaft.
      gate.scale.y = Math.max(0.001, 1 - open)
      gate.position.y = i * shaft.upper + open * 2.072
      gate.visible = open < 0.999
      this.indicators[i].color.setHex(
        open > 0.98 ? 0x9cf1c2 : height === i * shaft.upper ? 0xffdda0 : 0x714635,
      )
    })
  }
  save() {
    return [this.car.position.y, ...this.gates.map((g) => 1 - g.scale.y), Number(this.active)]
  }
  restore(data?: number[]) {
    const [y, b, t, a] = data ?? [0, 0, 0, 0]
    this.sync(y, b, t)
    this.active = !!a
  }
}
