import * as T from 'three'
import { V, box, ball, batch, canvas, clamp, group, mesh, paint, rod, ring, steel, unlit, PI } from './form'
import { fountain as f, flavors, servings, servingML, machineName, type Flavor } from './drinks'
import { type CupLiquid, fillY } from './cup-liquid'
import { cabinet, spout, trayTop } from './dispenser-parts'
import { home } from './residence'
import type { Stage } from './stage'

const nickel = paint(0xc1bab0, 0.27, 0.74),
  brass = paint(0xc09963, 0.29, 0.71),
  graphite = paint(0x343538, 0.29, 0.47)
const glass = paint(0x22272a, 0.16, 0.35)
const rootColor = { court: 0xf5e9cf, loft: 0xc0d1d0, garden: 0xc9bbac, villa: 0x504945 }
export const pourView = '饮水机特写'
export class Dispenser {
  readonly jet: T.Group
  readonly standby: T.Mesh
  private readonly panel = canvas(640, 174, () => {})
  private readonly jetMat = paint(0xbbdfef, 0.11, 0.1)
  private readonly beads: T.Mesh[] = []
  private last = ''
  private flavor?: Flavor
  private amount = 0
  // Leave 43 mm from the rim to the outlet centre and space below the support wrist.
  readonly target = V(f.x, f.y + f.nozzle - 0.043 - 0.062, f.z)
  readonly approach = this.target.clone().add(V(0, 0, 0.264))
  constructor(
    scene: T.Scene,
    readonly circuit: { on: boolean; plugged: boolean },
  ) {
    const root = group(scene, f.x, f.y, f.z)
    root.userData.dispenser = true
    const fixed = group(root),
      shell = paint(rootColor[home.id as keyof typeof rootColor], 0.315, 0.21)
    // Open front and a continuous removable stainless drip grid.
    box(fixed, graphite, ...cabinet.foot, 0.008)
    box(fixed, shell, ...cabinet.tray, 0.013)
    box(fixed, steel, ...cabinet.grid, 0.003)
    for (let i = -9; i <= 9; i++) box(fixed, nickel, i * 0.013, 0.039, -0.017, 0.009, 0.005, 0.187, 0.002)
    ring(fixed, brass, 0, trayTop - 0.0018, 0, 0.065, 0.0018)
    box(fixed, shell, ...cabinet.back, 0.033)
    box(fixed, graphite, ...cabinet.liner, 0.006)
    for (let i = -14; i <= 14; i++)
      box(fixed, graphite, i * 0.0084, 0.186, -0.099, 0.004, 0.285, 0.006, 0.002)
    for (const side of [-1, 1]) {
      box(fixed, brass, side * 0.131, 0.192, -0.112, 0.0024, 0.31, 0.01, 0.001)
      for (let i = 0; i < 8; i++)
        box(fixed, graphite, side * 0.157, 0.123 + i * 0.011, -0.295, 0.002, 0.004, 0.081, 0.001)
    }
    box(fixed, shell, ...cabinet.head, 0.028)
    box(fixed, graphite, ...cabinet.plate, 0.006)
    box(fixed, brass, ...cabinet.trim, 0.006)
    box(fixed, glass, ...cabinet.glass, 0.006)
    box(fixed, nickel, ...cabinet.lid, 0.005)
    box(fixed, graphite, ...cabinet.tab, 0.002)
    rod(fixed, graphite, ...spout[0], 48)
    rod(fixed, brass, ...spout[1], 48)
    rod(fixed, nickel, ...spout[2], 48)
    rod(fixed, graphite, ...spout[3], 32)
    batch(fixed)
    const display = unlit(0xffffff)
    display.map = this.panel
    mesh(root, display, new T.PlaneGeometry(0.259, 0.078), 0, cabinet.glass[1] + 0.001, 0.078, false)
    this.standby = ring(root, unlit(0xffe5b6), 0, spout[1][1] - 0.001, 0, 0.027, 0.0019)
    this.jet = group(root, 0, f.nozzle, 0)
    this.jet.name = '饮品水柱'
    const liquid = rod(this.jet, this.jetMat, 0, -0.5, 0, 0.0047, 1, 0.0061, 24)
    liquid.castShadow = false
    const sheen = new T.MeshBasicMaterial({
      color: 0xfffcdf,
      transparent: true,
      opacity: 0.64,
      depthWrite: false,
    })
    for (const x of [-1, 1]) {
      const line = rod(this.jet, sheen, x * 0.0026, -0.5, 0.0044, x === 1 ? 0.00054 : 0.00027, 1)
      line.rotation.x = 0.0015
    }
    for (let i = 0; i < 12; i++) this.beads.push(ball(root, i % 3 ? sheen : this.jetMat, 0, 0, 0, 0.0015))
    this.reset()
  }
  get ready() {
    return this.circuit.on && this.circuit.plugged
  }
  reset() {
    this.flavor = undefined
    this.amount = 0
    this.hideStream()
    this.sync()
  }
  private hideStream() {
    this.jet.visible = false
    for (const drop of this.beads) drop.visible = false
  }
  sync() {
    if (!this.ready) this.hideStream()
    const active = this.ready ? this.flavor : undefined
    const key = this.ready ? (active ?? 'idle') + Math.floor(this.amount / 5) : 'off'
    if (this.last === key) return
    this.last = key
    this.standby.visible = this.ready
    const c = (this.panel.image as HTMLCanvasElement).getContext('2d')!
    c.fillStyle = '#151a1c'
    c.fillRect(0, 0, 640, 174)
    if (this.ready) {
      c.textBaseline = 'middle'
      c.textAlign = 'center'
      c.lineCap = 'round'
      if (active) {
        c.strokeStyle = '#434544'
        c.lineWidth = 10
        c.beginPath()
        c.arc(86, 86, 62, 0, 2 * PI)
        c.stroke()
        c.strokeStyle = servings[active].accent
        c.beginPath()
        c.arc(86, 86, 62, -PI / 2, (2 * PI * this.amount) / servingML - PI / 2)
        c.stroke()
        c.font = 'bold 34px "Microsoft YaHei"'
        c.fillStyle = c.strokeStyle
        c.fillText(Math.round((this.amount * 100) / servingML) + '%', 86, 89)
        c.fillStyle = '#fff8ed'
        c.textAlign = 'left'
        c.font = 'bold 46px "Microsoft YaHei"'
        c.fillText(servings[active].name, 196, 64)
        c.fillStyle = '#cccbba'
        c.font = '32px "Microsoft YaHei"'
        c.fillText(this.amount >= servingML ? '已完成' : '正在注入', 196, 123)
        c.textAlign = 'right'
        c.fillStyle = '#fff9dc'
        c.font = 'bold 55px "Segoe UI"'
        c.fillText(String(this.amount), 587, 63)
        c.font = '31px "Segoe UI"'
        c.fillText('mL', 586, 120)
      } else {
        for (const [i, drink] of flavors.entries()) {
          const x = 110 + i * 210
          c.save()
          c.translate(x, 50)
          c.strokeStyle = c.fillStyle = servings[drink].accent
          c.beginPath()
          if (i === 0) {
            c.moveTo(0, -30)
            c.bezierCurveTo(7, -11, 24, -1, 23, 11)
            c.bezierCurveTo(23, 39, -23, 39, -23, 11)
            c.bezierCurveTo(-24, -1, -7, -11, 0, -30)
          } else if (i === 1) c.arc(0, 7, 26, 0, 2 * PI)
          else {
            c.moveTo(-26, -18)
            c.lineTo(27, -18)
            c.quadraticCurveTo(24, 34, 0, 31)
            c.quadraticCurveTo(-24, 30, -26, -18)
          }
          c.fill()
          if (i === 1) {
            c.beginPath()
            c.ellipse(12, -23, 13, 6, -0.43, 0, 2 * PI)
            c.fill()
          }
          if (i === 2) {
            c.lineWidth = 6
            c.beginPath()
            c.arc(26, 0, 12, -PI / 2, PI / 2)
            c.stroke()
          }
          c.restore()
          c.font = 'bold 35px "Microsoft YaHei"'
          c.fillStyle = '#fff5dd'
          c.fillText(servings[drink].name, x, 128)
        }
      }
    }
    this.panel.needsUpdate = true
  }
  aligned(cup: CupLiquid) {
    const p = cup.mug.position
    return Math.hypot(p.x - f.x, p.z - f.z) < 0.01 && Math.abs(p.y + 0.062 - this.target.y) < 0.006
  }
  dispense(cup: CupLiquid, flavor: Flavor, u: number, time: number) {
    if (!this.ready || !this.aligned(cup) || (cup.flavor && cup.flavor !== flavor)) return false
    this.flavor = flavor
    const start = clamp(u / 0.042, 0, 1),
      end = clamp((u - 0.969) / 0.031, 0, 1)
    const amount = servingML * clamp((u - 0.042) / 0.958, 0, 1)
    const impact = clamp((u - 0.042) * 45, 0, 1) * (1 - end)
    cup.set(flavor, amount, impact)
    this.amount = Math.round(amount)
    const height = f.y + f.nozzle - cup.mug.position.y - fillY(amount)
    this.jetMat.color.setHex(servings[flavor].color)
    this.jetMat.emissive.copy(this.jetMat.color).multiplyScalar(0.27)
    this.jet.visible = u > 0 && u < 1
    const r = (0.965 + Math.sin(time * 36) * 0.035) * (1 - 0.56 * end)
    this.jet.position.y = f.nozzle - height * end * end
    this.jet.scale.set(r, height * (start * start - end * end) + 0.001, r)
    for (const [i, drop] of this.beads.entries()) {
      const t = (time * 8.1 + i * 0.611) % 1
      drop.visible = impact > 0
      const d = 0.003 + t * 0.027
      drop.position.set(
        Math.sin(i * 2.4) * d,
        f.nozzle - height + 4 * t * (1 - t) * (0.009 + 0.002 * (i % 6)),
        Math.cos(i * 2.4) * d,
      )
      drop.scale.setScalar((0.0007 + 0.0004 * (i % 3)) * impact)
    }
    this.sync()
    return true
  }
  view(s: Stage, pouring = false) {
    const center = V(f.x, f.y + (pouring ? 0.261 : 0.251), f.z + (pouring ? 0.038 : -0.041))
    const eye = center.clone().add(pouring ? V(0.45, 0.285, 0.491) : V(0.367, 0.269, 0.668))
    s.detail(pouring ? pourView : machineName, eye, center, pouring ? 43 : 45)
  }
}
