import { diffuser, espresso } from './power'
import { cabinet } from './storage'
import { home, diningRoom, officeDX, garden, villa, bedX, studio, shadeX, shadeZ } from './residence'
import * as T from 'three'
import { bathCenters, bedroomX } from './wing'
import {
  V,
  PI,
  box,
  lathe,
  rod,
  ring,
  group,
  curve,
  link,
  ball,
  ao,
  mesh,
  canvas,
  unlit,
  gold,
  night,
  oak,
  stone,
  sage,
  steel,
  walnut,
  glow,
  rng,
  batch,
  textMap,
  paint,
} from './form'
import type { Solid } from './house'
import { vase, plant } from './inside'
const cream = 0xf2eadc
function bowl(p: T.Group, x: number, y: number, z: number, s = 1) {
  const g = group(p, x, y, z)
  g.scale.setScalar(s)
  lathe(g, cream, 0, 0, 0, [
    [0, 0],
    [0.082, 0],
    [0.086, 0.016],
    [0.129, 0.043],
    [0.153, 0.078],
    [0.152, 0.089],
    [0.143, 0.085],
    [0.117, 0.052],
    [0.057, 0.026],
    [0, 0.026],
  ])
  ring(g, gold, 0, 0.078, 0, 0.152, 0.0021)
}
// The tea room has a low sideboard with a circular display niche. The
// villa uses two tall glass cabinets with a continuous stone splashback.
function teaSideboard(g: T.Group) {
  box(g, walnut, 0, 1.356, -0.184, 2.774, 2.71, 0.097, 0.015)
  cabinet(g, '茶室餐边柜', 0, 0.454, 0.057, 2.7, 0.594, 0.37, { columns: 5, fluted: true })
  box(g, night, 0, 0.078, 0, 2.57, 0.14, 0.385, 0.01)
  box(g, walnut, 0, 0.795, 0, 2.794, 0.086, 0.51, 0.023)
  const moon = group(g, -0.351, 1.762, -0.088)
  rod(moon, 0xe1b68f, 0, 0, 0, 0.827, 0.051, 0.827, 96).rotation.x = PI / 2
  ring(moon, gold, 0, 0, 0.055, 0.839, 0.031).rotation.x = 0
  ring(moon, glow, 0, 0, 0.029, 0.792, 0.011).rotation.x = 0
  for (const [y, len] of [
    [-0.338, 1.53],
    [0.132, 1.662],
  ]) {
    box(moon, oak, 0, y, 0.114, len, 0.042, 0.248, 0.01)
    box(moon, glow, 0, y - 0.025, 0.191, len - 0.117, 0.011, 0.015)
  }
  vase(moon, 0.419, 0.154, 0.097, 0.818, sage)
  vase(moon, 0.216, 0.154, 0.108, 0.534, cream)
  for (const i of [-1, 1]) for (let k = 0; k < 3; k++) bowl(moon, i * 0.23, -0.317 + k * 0.033, 0.109, 0.812)
  for (let i = 0; i < 10; i++) box(g, oak, 0.661 + i * 0.071, 1.736, -0.084, 0.034, 1.75, 0.145, 0.008)
  plant(g, 0.945, 0.84, 0.074, 0.361, 'fern')
  vase(g, -1.117, 0.84, 0.088, 0.98, 0x5a4036)
  vase(g, -0.875, 0.84, 0.083, 0.732, cream)
}
function stoneSideboard(g: T.Group) {
  box(g, stone, 0, 1.364, -0.166, 2.792, 2.71, 0.094, 0.016)
  box(g, walnut, 0, 0.084, 0, 2.56, 0.159, 0.347)
  cabinet(g, '岩板餐边柜', 0, 0.487, 0.065, 2.78, 0.649, 0.35, { columns: 4, front: stone })
  box(g, night, 0, 0.838, 0, 2.796, 0.051, 0.518, 0.012)
  for (const sign of [-1, 1]) {
    const a = group(g, sign * 1.073, 0.866, 0)
    box(a, walnut, 0, 0.923, -0.087, 0.641, 1.847, 0.064)
    for (const side of [-1, 1]) {
      box(a, walnut, side * 0.301, 0.917, 0.074, 0.047, 1.834, 0.327, 0.008)
      box(a, glow, side * 0.268, 0.922, 0.091, 0.012, 1.794, 0.024)
    }
    for (let i = 0; i < 4; i++) {
      const base = 0.451 * i
      box(a, gold, 0, base + 0.449, 0.071, 0.594, 0.018, 0.317)
      for (const side of [-1, 1]) {
        const x = side * 0.123
        if ((i + sign + 1) % 3 === 1) vase(a, x, base + 0.011, 0.085, 0.81, side === 1 ? sage : cream)
        else {
          rod(a, cream, x, base + 0.019, 0.077, 0.069, 0.019)
          rod(a, gold, x, base + 0.089, 0.077, 0.006, 0.136)
          rod(a, cream, x, base + 0.23, 0.077, 0.078, 0.138, 0.053)
          ring(a, gold, x, base + 0.296, 0.077, 0.078, 0.004)
        }
      }
    }
    cabinet(a, '玻璃酒柜', 0, 0.918, 0.222, 0.549, 1.833, 0.044, { glass: true, reverse: sign === 1 })
  }
  for (const y of [1.547, 2.421]) {
    box(g, walnut, 0, y, 0.01, 1.521, 0.044, 0.273, 0.009)
    box(g, glow, 0, y - 0.029, 0.122, 1.445, 0.01, 0.018)
  }
  for (const [x, r] of [
    [-0.201, 0.31],
    [0.177, 0.247],
  ]) {
    const loop = ring(g, gold, x, 1.574 + r, 0.022 + x * 0.18, r, 0.027)
    loop.rotation.set(0.058, 0.19 + x, 0)
  }
  box(g, night, 0, 1.592, 0.062, 0.883, 0.05, 0.173, 0.013)
  for (let i = 0; i < 5; i++) bowl(g, -0.427, 0.865 + 0.037 * i, 0.049, 1.12)
  vase(g, 0.461, 0.865, 0.055, 1.105, 0x75533c)
  vase(g, 0.21, 0.865, 0.068, 0.741, cream)
}
export function pantry(p: T.Group) {
  const g = group(p, -1.44, 0, -4.689)
  if (garden) return teaSideboard(g)
  if (villa) return stoneSideboard(g)
  box(g, walnut, 0, 1.353, -0.174, 2.792, 2.691, 0.07)
  cabinet(g, '餐边柜', 0, 0.421, 0.062, 2.795, 0.766, 0.396, { columns: 5, front: walnut })
  box(g, stone, 0, 0.832, 0.025, 2.858, 0.053, 0.517, 0.021)
  for (let i = 0; i < 4; i++) {
    const y = 1.487 + 0.401 * i
    box(g, oak, 0, y, 0, 2.79, 0.035, 0.4)
    box(g, glow, 0, y - 0.021, 0.153, 2.68, 0.01, 0.018)
    box(g, walnut, -1.393 + 0.929 * i, 2.088, 0, 0.032, 1.226, 0.401)
    if (i === 3) break
    for (let j = 0; j < 3; j++) {
      const x = -0.93 + 0.93 * j
      if ((i + j) % 3 === 0) {
        for (const k of [-1, 0, 1]) {
          const cx = x + k * 0.244
          rod(g, cream, cx, y + 0.105, 0.024, 0.084, 0.166, 0.067)
          rod(g, walnut, cx, y + 0.204, 0.024, 0.073, 0.027)
          box(g, night, cx, y + 0.12, 0.102, 0.061, 0.044, 0.004)
        }
      } else if ((i + j) % 3 === 1) {
        for (const side of [-1, 1]) {
          for (let k = 0; k < 4; k++) bowl(g, x + side * 0.175, y + 0.022 + k * 0.039, 0, 0.94)
        }
      } else {
        for (const k of [-1, 0, 1]) {
          const cx = x + k * 0.227
          lathe(g, 0xaabaaf, cx, y + 0.019, 0.029, [
            [0, 0],
            [0.048, 0],
            [0.069, 0.017],
            [0.075, 0.122],
            [0.039, 0.172],
            [0.019, 0.212],
            [0.021, 0.274],
            [0, 0.274],
          ])
          rod(g, gold, cx, y + 0.294, 0.029, 0.022, 0.022)
        }
      }
    }
  }
  // Espresso maker, stone tray and stacked cups
  const machine = espresso(g)
  box(machine, night, -0.938, 1.083, 0.023, 0.467, 0.451, 0.324, 0.05)
  box(machine, steel, -0.938, 1.214, 0.17, 0.47, 0.175, 0.221, 0.035)
  box(machine, night, -0.938, 1.218, 0.283, 0.198, 0.061, 0.015, 0.007)
  for (const side of [-1, 1]) {
    rod(machine, gold, -0.937 + side * 0.16, 1.221, 0.278, 0.033, 0.018).rotation.x = PI / 2
    rod(machine, steel, -0.937 + side * 0.038, 1.083, 0.215, 0.017, 0.096)
  }
  box(machine, steel, -0.937, 0.884, 0.194, 0.401, 0.035, 0.169, 0.012)
  batch(machine)
  rod(g, cream, -0.937, 0.956, 0.203, 0.053, 0.104, 0.068)
  ring(g, cream, -0.874, 0.956, 0.203, 0.033, 0.009).rotation.x = 0
  bowl(g, 0.409, 0.866, 0.074, 1.36)
  for (let k = 0; k < 5; k++) {
    const a = k * PI * 0.4
    ball(
      g,
      k % 2 ? 0xcc9860 : 0xa8ab75,
      0.407 + Math.cos(a) * 0.118,
      0.992,
      0.067 + Math.sin(a) * 0.109,
      0.072,
    )
  }
  ball(g, 0xe1b579, 0.415, 1.061, 0.061, 0.076)
  box(g, lightWood(), 1.076, 1.083, -0.063, 0.253, 0.436, 0.037, 0.017).rotation.z = -0.12
  ao(g, 0, 0, 0.142, 3.66, 0.872)
}
function lightWood() {
  return oak
}

export function details(p: T.Group) {
  const shelfZ =
    home.id === 'loft' ? -1.639 : home.id === 'villa' ? -3.752 : home.id === 'garden' ? -1.37 : -3.712
  if (!villa) {
    const frame = group(p, -6.777, 0, shelfZ, PI / 2)
    box(frame, walnut, 0, 1.586, 0, 0.81, 0.067, 0.314, 0.011)
    for (let j = -1; j <= 1; j++) {
      rod(frame, cream, j * 0.213, 1.713, 0, 0.071, 0.186)
      rod(frame, oak, j * 0.213, 1.821, 0, 0.074, 0.034)
    }
  }
  const desk = group(p, officeDX)
  // The monitor rests on the desk itself, 83 mm behind the desk pad.
  box(desk, steel, -5.656, 0.8025, 4.704, 0.378, 0.025, 0.218, 0.009)
  box(desk, 0x43464a, -5.626, 0.793, 4.32, 0.939, 0.006, 0.384, 0.003)
  for (const side of [-1, 1]) {
    box(desk, 0x757472, -5.626 + side * 0.463, 0.7962, 4.32, 0.0012, 0.0004, 0.374)
    box(desk, 0x757472, -5.626, 0.7962, 4.32 + side * 0.187, 0.926, 0.0004, 0.0012)
  }
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 13; j++)
      box(desk, 0x575a5d, -5.872 + j * 0.036, 0.833, 4.216 + i * 0.04, 0.03, 0.012, 0.031)
  ball(desk, 0x5b5e5f, -5.307, 0.824, 4.282, 0.041, 0.028, 0.072)
  rod(desk, walnut, -6.312, 0.862, 4.203, 0.052, 0.144)
  for (let i = 0; i < 5; i++)
    rod(desk, night, -6.338 + i * 0.014, 0.971, 4.204, 0.004, 0.185).rotation.z = 0.27 - 0.124 * i
  if (!garden && !villa)
    for (const [x, w] of [[bedX, studio ? 3.42 : 3.76]]) {
      // End the panelling above the headboard but below the picture and its shadow line.
      const railY = 1.338
      for (let j = 0; j < 6; j++) {
        box(
          p,
          0xaba18f,
          x + w * ((j + 0.5) / 6 - 0.5),
          railY / 2,
          4.91,
          w / 6 - 0.009,
          railY - 0.021,
          0.033,
          0.015,
        )
      }
      box(p, gold, x, railY, 4.91, w, 0.036, 0.047)
      box(p, glow, x, railY + 0.032, 4.909, w, 0.029, 0.039)
    }
  for (const x of bathCenters) {
    const g = group(p, x, 0, 3.04)
    for (let j = 0; j < 6; j++) box(g, 0xcec6bf, 0, 0.48 * j + 0.055, 1.844, 1.422, 0.003, 0.012)
    box(g, glow, -0.635, 1.945, -0.921, 0.024, 0.024, 0.831)
    link(g, gold, V(0.662, 1.459, -0.511), V(0.662, 1.459, 0.026), 0.019)
    box(g, x === bathCenters[1] ? 0xc99d78 : sage, 0.633, 1.19, -0.3, 0.054, 0.583, 0.409, 0.026)
    box(g, 0xc6cabc, 0.607, 1.108, -0.3, 0.016, 0.02, 0.406)
    rod(g, 0xd6aa74, -0.454, 0.953, -1.351, 0.046, 0.185)
    rod(g, steel, -0.454, 1.066, -1.351, 0.017, 0.046)
  }
}
function ambientArt() {
  const map = canvas(768, 432, (c) => {
    const gradient = c.createLinearGradient(0, 0, 0, 432)
    gradient.addColorStop(0, '#286175')
    gradient.addColorStop(1, '#ffa477')
    c.fillStyle = gradient
    c.fillRect(0, 0, 768, 432)
    c.fillStyle = '#ffedbb'
    c.beginPath()
    c.arc(457, 186, 69, 0, PI * 2)
    c.fill()
    const r = rng(422)
    for (let i = 0; i < 6; i++) {
      c.fillStyle = ['#967f79', '#676975', '#545d69', '#374a57', '#213746', '#172b36'][i]
      c.beginPath()
      c.moveTo(0, 432)
      for (let x = 0; x <= 780; x += 3)
        c.lineTo(
          x,
          208 + i * 38 + Math.sin(x * 0.014 - i * 1.1) * 24 + Math.sin(x * 0.022 + i) * 13 + r() * 3,
        )
      c.lineTo(780, 432)
      c.fill()
    }
  })
  return new T.MeshBasicMaterial({ map })
}
export class Devices {
  drawer: T.Group
  tv: T.Mesh
  lamp: T.Light
  light: T.Light
  counter: T.Light
  shelf: Solid
  drawerLocked = false
  pulled = false
  watch = false
  on = true
  constructor(scene: T.Scene, blocks: Solid[]) {
    this.tv = mesh(
      scene,
      ambientArt(),
      new T.PlaneGeometry(1.698, 0.938),
      4.862 + home.media,
      1.524,
      0.84,
      false,
    )
    this.tv.rotation.y = PI
    this.tv.visible = false
    const front = box(
      scene,
      paint(0x192024, 0.21, 0.44),
      4.862 + home.media,
      1.524,
      0.848,
      1.721,
      0.951,
      0.009,
    )
    front.userData.device = '电视'
    this.tv.userData.device = '电视'
    const a = (this.drawer = group(scene, -3.821, 0.662, -4.217))
    a.userData.device = '厨柜抽屉'
    a.userData.articulated = true
    a.userData.component = '厨柜抽屉'
    box(a, oak, 0, 0, 0, 0.653, 0.313, 0.039, 0.012)
    box(a, gold, 0, 0.037, 0.037, 0.246, 0.016, 0.035, 0.007)
    for (const v of [-1, 1]) box(a, walnut, v * 0.302, -0.043, -0.22, 0.028, 0.181, 0.398)
    box(a, walnut, 0, -0.117, -0.22, 0.61, 0.035, 0.396)
    for (const j of [-1, 0, 1]) box(a, 0x9d9381, j * 0.175, -0.063, -0.206, 0.132, 0.031, 0.256, 0.013)
    for (const i of [-1, 1]) {
      box(a, steel, i * 0.313, -0.071, -0.215, 0.016, 0.031, 0.372)
      box(a, steel, i * 0.099, 0.039, 0.027, 0.019, 0.018, 0.029)
    }
    for (let i = -1; i <= 1; i++)
      for (const j of [-1, 1]) {
        const x = i * 0.175 + j * 0.028
        box(a, steel, x, -0.039, -0.184, 0.01, 0.008, 0.208, 0.002)
        ball(a, steel, x, -0.036, -0.296, 0.021, 0.006, 0.034)
      }
    batch(a)
    this.shelf = { name: '厨柜抽屉', x: -3.821, z: -4.23, w: 0.643, d: 0.022, h: 0.84, fixed: true }
    blocks.push(this.shelf)
    const glowOrb = ball(scene, diffuser(scene, '客厅灯'), shadeX, 1.47, shadeZ, 0.242, 0.168, 0.242)
    glowOrb.userData.device = '客厅灯'
    const lampTarget = mesh(
      scene,
      new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
      new T.BoxGeometry(0.6, 0.47, 0.59),
      shadeX,
      1.53,
      shadeZ,
      false,
    )
    lampTarget.userData.device = '客厅灯'
    lampTarget.userData.visualOnly = true
    this.lamp = new T.PointLight(0xffb878, 2.29, 2.34, 1.75)
    this.lamp.position.set(shadeX, 1.43, shadeZ + 0.045)
    this.light = new T.PointLight(0xffddab, 1.77, 2.25, 1.64)
    this.light.position.set(-1.451 + home.dining, 1.787, -2.499 * diningRoom.side)
    this.counter = new T.PointLight(0xffe4b7, 1.38, 2.36, 1.6)
    this.counter.position.set(-4.865, 1.374, -4.303)
    scene.add(this.lamp, this.light, this.counter)
  }
  toggle(which: string) {
    if (which === '厨柜抽屉') {
      if (this.drawerLocked && !this.pulled) return false
      this.pulled = !this.pulled
      return this.pulled
    }
    return false
  }
  set(a: boolean, b: boolean, c: boolean) {
    this.watch = this.tv.visible = a
    this.pulled = b && !this.drawerLocked
    this.on = c
  }
  step(dt: number) {
    const move = this.pulled ? (villa ? 0.245 : 0.352) : 0
    const offset = this.drawer.position.z + 4.217
    const d = offset + (move - offset) * (1 - Math.exp(-dt * 8))
    this.drawer.position.z = -4.217 + d
    this.shelf.d = 0.025 + d
    this.shelf.z = -4.219 + d / 2
  }
}
