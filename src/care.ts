import type { Refill } from './bowl-flow'
import * as T from 'three'
import { group, box, rod, ring, mesh, batch, PI, V, night, walnut, glow, gold, paint, canvas } from './form'
import { home, villa } from './residence'
import { plan, dist, hits } from './path'
import { publicDoor } from './wing'
import { petCorner } from './companion'
import { station } from './pet-layout'
import type { Bath } from './tub'
import type { Devices } from './living'
import type { Solid, Point } from './house'
export const seniorRoom =
  home.wing.find((z) => z.label === '长辈房') ?? home.wing.find((z) => z.label === '主卧')!
export const seniorX = seniorRoom.entry!
const wcX = publicDoor.x
export const childKey = 'oriel.families.child'
export type PauseReason = '' | '儿童靠近' | '宠物靠近' | '手动停机'

function rails(scene: T.Scene) {
  const g = group(scene)
  if (villa) {
    const bronze = paint(0x594538, 0.31, 0.59)
    function guard(x: number, y: number, z: number, w: number, h: number, rot = 0, gate = false) {
      const a = group(g, x, y, z, rot)
      for (const i of [-1, 1]) {
        box(a, bronze, i * (w / 2 - 0.016), h * 0.5, 0, 0.044, h, 0.052)
        box(a, gold, i * (w / 2 - 0.016), h, 0, 0.048, 0.017, 0.055)
        box(a, bronze, 0, i < 0 ? 0.045 : h - 0.04, 0, w, 0.052, 0.042)
      }
      const n = Math.ceil(w / 0.102)
      for (let i = 1; i < n; i++) box(a, bronze, (i / n - 0.5) * w, h * 0.5, 0, 0.014, h - 0.11, 0.021)
      if (gate) {
        for (let i of [-1, 1])
          box(a, gold, -w * 0.5 + 0.021, h * 0.5 + 0.27 * h * i, 0, 0.08, 0.09, 0.068, 0.008)
        box(a, gold, w * 0.5 - 0.048, h - 0.145, 0, 0.155, 0.086, 0.065, 0.012)
        box(a, night, w * 0.5 - 0.052, h - 0.145, 0, 0.032, 0.041, 0.072, 0.005)
        box(a, walnut, 0, h, 0, w, 0.039, 0.063, 0.012)
      }
    }
    guard(10.9, 0, -3.635, 1.589, 1.008, 0, true)
    guard(10.9, 3.16, 1.133, 1.589, 1.008, 0, true)
    for (const side of [-1, 1]) {
      guard(1.748 + 4.16 * side, 0, -8.42, 3.294, 1.288, PI / 2)
      for (let i = -2; i <= 2; i++)
        guard(1.748 + i * 1.664, 0, -8.42 + side * 1.642, 1.664, 1.288, 0, i === -2 && side === 1)
    }
  }
  box(g, night, -3.628, 0.807, -4.176, 0.075, 0.095, 0.019, 0.006)
  box(g, gold, -3.628, 0.812, -4.162, 0.052, 0.021, 0.017, 0.005)
  batch(g)
  return g
}
function guideLight(scene: T.Scene) {
  const lights = group(scene)
  const led = new T.MeshBasicMaterial({ color: 0xfffbde })
  const falloff = canvas(96, 96, (c) => {
    const grad = c.createRadialGradient(48, 48, 0, 48, 48, 48)
    grad.addColorStop(0, '#ffd69883')
    grad.addColorStop(0.36, '#ffb05640')
    grad.addColorStop(1, '#ffac5c00')
    c.fillStyle = grad
    c.fillRect(0, 0, 96, 96)
  })
  const glowmat = new T.MeshBasicMaterial({
    map: falloff,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  const floor = new T.PlaneGeometry(1, 1)
  for (const x of [seniorX, wcX]) {
    for (const i of [-1, 1]) {
      const zone = home.wing.find((z) => z.entry === x)!
      const px = x + i * (zone.width! * 0.5 - 0.003)
      box(lights, night, px, 0.231, 1.009, 0.061, 0.117, 0.029, 0.008, false)
      box(lights, glow, px, 0.223, 0.992, 0.046, 0.067, 0.009, 0.003, false)
      const pool = mesh(lights, glowmat, floor, px, 0.036, 0.764, false)
      pool.rotation.x = -PI / 2
      pool.scale.set(1.38, 1.65, 1)
    }
  }
  batch(lights)
  const guide = group(lights)
  return {
    lights,
    draw(path: Point[]) {
      guide.traverse((o) => {
        if (o instanceof T.Mesh) o.geometry.dispose()
      })
      guide.clear()
      let rest = 0
      for (let j = 1; j < path.length; j++) {
        const a = path[j - 1],
          b = path[j],
          len = dist(a, b)
        if (len < 0.001) continue
        for (; rest < len; rest += 0.315) {
          const t = rest / len,
            x = a.x + (b.x - a.x) * t,
            z = a.z + (b.z - a.z) * t
          const angle = Math.atan2(b.x - a.x, b.z - a.z)
          const m = mesh(guide, glowmat, floor, x, 0.035, z, false)
          m.rotation.x = -PI / 2
          m.scale.set(0.875, 0.875, 1)
          const point = group(guide, x, 0.036, z, angle)
          for (const s of [-1, 1])
            box(point, led, 0.035 * s, 0, 0, 0.094, 0.003, 0.022, 0, false).rotation.y = s * 0.582
        }
        rest -= len
      }
      batch(guide)
    },
  }
}

export class FamilyCare {
  protected = false
  hold: PauseReason = ''
  cycle?: Refill
  level = 0.26
  pouring = false
  lit = false
  handoff = false
  reply = ''
  routeOpen = false
  lastReport = ''
  time = 0
  private signature = ''
  private guide: ReturnType<typeof guideLight>
  private animal?: ReturnType<typeof petCorner>
  private barrier: T.Group
  private halo: T.Group
  private checkAt = 0
  constructor(
    scene: T.Scene,
    private blocks: Solid[],
    public devices: Devices,
    public bath?: Bath,
  ) {
    this.barrier = rails(scene)
    this.guide = guideLight(scene)
    this.guide.lights.visible = false
    if (home.pet) this.animal = petCorner(scene)
    this.animal?.(0, this.level, false)
    this.halo = group(scene)
    this.halo.userData.visualOnly = true
    this.barrier.userData.switchable = true
    this.barrier.userData.component = '儿童防护栏'
    const ringMat = new T.MeshBasicMaterial({ color: 0xff993a, transparent: true, opacity: 0.86 })
    ring(this.halo, ringMat, 0, 0.042, 0, 0.484, 0.013)
    ring(this.halo, ringMat, 0, 0.042, 0, 0.518, 0.003)
    this.halo.visible = false
    const note = localStorage.getItem('oriel.familyAlert')
    if (note) {
      this.reply = note === '请求家人到场' ? note : '未收到回应'
      this.handoff = true
    }
    this.setChild(localStorage.getItem(childKey) === '1', false)
    this.checkPath()
  }
  setHandoff(on: boolean) {
    this.handoff = on
    if (on) localStorage.setItem('oriel.familyAlert', this.reply)
    else localStorage.removeItem('oriel.familyAlert')
  }
  setChild(active: boolean, persist = true) {
    this.protected = this.barrier.visible = this.devices.drawerLocked = active
    this.bath?.lock(active)
    if (persist) localStorage.setItem(childKey, active ? '1' : '0')
  }
  setHold(reason: PauseReason) {
    this.hold = reason
    this.halo.visible = !!reason
    if (this.bath) this.bath.paused = !!reason
    if (reason) {
      this.pouring = false
      if (this.bath?.flow.filling) this.bath.control('stop')
    }
  }
  // Only movable furniture changes the floor route. Include it here even when
  // the RGB-D camera has not yet observed the change. This is a sandbox audit.
  checkPath() {
    const signature = this.blocks
      .filter((b) => !b.fixed || b.name === '厨柜抽屉')
      .map((b) => [b.x, b.z, b.d].join(','))
      .join('|')
    if (signature === this.signature) return this.routeOpen
    this.signature = signature
    const start = V(seniorX, 0, 1.715),
      end = V(wcX + 0.183, 0, 1.731)
    const solids = this.blocks.map((b) => ({ ...b, fixed: true }))
    const path = plan(start, end, solids, [], false)
    this.routeOpen =
      !!path &&
      path.length > 0 &&
      dist(path[path.length - 1], end) < 0.14 &&
      !solids.some((b) => hits(start.x, start.z, b, 0.34) || hits(end.x, end.z, b, 0.34))
    this.guide.draw(this.routeOpen ? [start, ...path!] : [])
    return this.routeOpen
  }
  setLight(on: boolean) {
    if (on) this.checkPath()
    this.lit = this.guide.lights.visible = on
  }
  step(dt: number, robot: Point, paused = false, mode = 0) {
    this.time += dt
    if (this.lit && this.time > this.checkAt) {
      this.checkAt = this.time + 0.7
      this.checkPath()
    }
    if (this.hold) {
      this.halo.position.set(robot.x, (robot as Point & { y?: number }).y ?? 0, robot.z)
      this.halo.scale.setScalar(1 + 0.039 * Math.sin(this.time * 4))
    }
    this.animal?.(this.time, this.level, this.pouring && !paused && !this.hold, this.cycle, mode)
  }
  get station() {
    return station
  }
  get risk() {
    const flow = this.bath?.flow
    const water = flow && (flow.filling || flow.depth > 0.0001)
    return [
      water ? '浴缸有水' : '',
      this.devices.pulled ? '抽屉敞开' : '',
      !this.protected ? '防护未开' : '',
    ].filter(Boolean)
  }
}
