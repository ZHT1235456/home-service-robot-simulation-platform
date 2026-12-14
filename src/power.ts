import { fountain, machineName } from './drinks'
import * as T from 'three'
import {
  canvas,
  group,
  box,
  curve,
  ring,
  rod,
  batch,
  night,
  gold,
  steel,
  paint,
  unlit,
  PI,
  V,
  lathe,
} from './form'
import { mount, world } from './storage'
import { roomAt, home, officeDX, garden, studio, villa } from './residence'
import type { Devices } from './living'

const pearl = paint(0xede6d8, 0.38),
  brass = paint(0xb89669, 0.27, 0.76),
  lit = unlit(0xffc074),
  dark = paint(0x36383a, 0.4)
type Circuit = {
  name: string
  kind: 'lamp' | 'appliance'
  on: boolean
  initial: boolean
  plugged: boolean
  center: T.Vector3
  normal: T.Vector3
  plug?: T.Group
  rocker?: T.Group
  indicator?: T.Mesh
  effect?: (t: number, on: boolean) => void
  elapsed?: number
  shade?: T.MeshStandardMaterial
  light?: T.Vector3
  display?: T.Object3D
  button?: T.Object3D
}
const scenes = new WeakMap<T.Scene, Map<string, Circuit>>()
function circuit(p: T.Object3D, name: string, appliance = false, on = true) {
  const s = world(p),
    table = scenes.get(s) ?? new Map<string, Circuit>()
  scenes.set(s, table)
  if (!table.has(name))
    table.set(name, {
      name,
      kind: appliance ? 'appliance' : 'lamp',
      on,
      initial: on,
      plugged: true,
      center: V(),
      normal: V(0, 0, 1),
    })
  return table.get(name)!
}
export function diffuser(p: T.Object3D, name: string) {
  const c = circuit(p, name)
  if (!c.shade) {
    c.shade = paint(0xdbcbb2, 0.72, 0)
    c.shade.emissive.set(0xffe3b3)
  }
  return c.shade
}
function identify(g: T.Object3D, c: Circuit, plug = false) {
  g.userData.circuit = c.name
  g.userData.plug = plug
}
function locate(g: T.Group, c: Circuit) {
  g.updateWorldMatrix(true, false)
  g.getWorldPosition(c.center)
  c.normal.set(0, 0, 1).transformDirection(g.matrixWorld)
}
function rocker(g: T.Group, c: Circuit) {
  identify(g, c)
  locate(g, c)
  box(g, brass, 0, 0, 0.005, 0.103, 0.103, 0.01, 0.005)
  box(g, pearl, 0, 0, 0.012, 0.1, 0.1, 0.01, 0.005)
  box(g, night, 0, 0, 0.017, 0.079, 0.08, 0.004, 0.002)
  batch(g)
  const button = (c.rocker = group(g, 0, 0, 0.021))
  button.userData.articulated = true
  box(button, pearl, 0, 0, 0, 0.076, 0.077, 0.012, 0.004)
  c.indicator = box(button, lit, 0, 0.022, 0.0066, 0.022, 0.003, 0.001)
}
function socket(g: T.Group, c: Circuit, cable: number[][]) {
  identify(g, c, true)
  box(g, brass, 0, 0, 0.005, 0.105, 0.103, 0.01, 0.005)
  box(g, pearl, 0, 0, 0.013, 0.102, 0.1, 0.009, 0.004)
  for (const i of [-1, 1]) {
    box(g, night, i * 0.011, 0.028, 0.018, 0.003, 0.012, 0.002)
    box(g, night, i * 0.014, -0.022, 0.018, 0.004, 0.014, 0.002).rotation.z = i * 0.52
  }
  box(g, night, 0, -0.001, 0.018, 0.004, 0.012, 0.002)
  curve(g, night, [[0, -0.012, 0.139], ...cable], 0.0049)
  batch(g)
  const plug = (c.plug = group(g, 0, -0.012, 0.018))
  plug.userData.articulated = true
  for (const i of [-1, 1])
    box(plug, brass, i * 0.014, -0.01, -0.009, 0.003, 0.009, 0.018).rotation.z = i * 0.52
  box(plug, brass, 0, 0.011, -0.009, 0.003, 0.009, 0.018)
  box(plug, dark, 0, 0, 0.021, 0.053, 0.047, 0.042, 0.012)
  rod(plug, dark, 0, 0, 0.048, 0.012, 0.023, 0.008, 16).rotation.x = PI / 2
  for (let j = 0; j < 4; j++)
    rod(plug, steel, 0, 0, 0.043 + j * 0.004, 0.012 - j * 0.0008, 0.0018, 0.012 - j * 0.0008, 16).rotation.x =
      PI / 2
  batch(plug)
  // The flexible boot telescopes along the same axis as the plug.
  const boot = (c.button = group(g, 0, -0.012, 0.14))
  boot.userData.articulated = true
  rod(boot, night, 0, 0, -0.032, 0.005, 0.066, 0.005, 12).rotation.x = PI / 2
}
export function reading(p: T.Object3D, x: number, z: number) {
  const plate = mount(p, x, 0.827, z - 0.304)
  const c = circuit(p, roomAt(plate.position.x) + (x < 0 ? '左' : '右') + '床头灯')
  box(plate, night, 0, 0, -0.045, 0.254, 0.127, 0.09, 0.012)
  rocker(group(plate, -0.056), c)
  socket(group(plate, 0.056), c, [
    [-0.003, -0.083, 0.17],
    [-0.051, -0.246, 0.204],
    [-0.056, -0.254, 0.288],
  ])
  c.light = plate.localToWorld(V(0, 0.177, 0.35))
  return c.name
}
export function displayScreen(g: T.Group) {
  const c = circuit(g, '书房显示器', true)
  c.display = g
  identify(g, c)
}
function brewer(p: T.Group, c: Circuit, x: number, y: number, z: number, h: number, twin = false) {
  const liquid = mount(p, x, y, z)
  rod(liquid, 0x60351e, 0, 0.001, 0, twin ? 0.059 : 0.041, 0.003)
  const jets = group(liquid)
  for (const a of twin ? [-0.038, 0.038] : [0]) rod(jets, 0x8d4d23, a, h * 0.5, 0.008, 0.0023, h, 0.003, 10)
  batch(jets)
  liquid.userData.visualOnly = jets.userData.visualOnly = true
  liquid.visible = false
  c.effect = (t, on) => {
    liquid.visible = on
    jets.visible = t < 6
    jets.scale.x = 1 + 0.025 * Math.sin(t * 41)
  }
}
export function coffee(p: T.Group) {
  const c = circuit(p, '咖啡机', true, false)
  const g = mount(p, -0.157, 0.939, -0.077)
  identify(g, c)
  box(g, night, 0, 0.169, 0, 0.317, 0.339, 0.277, 0.043)
  box(g, brass, 0, 0.292, 0.152, 0.302, 0.087, 0.067, 0.024)
  box(g, steel, 0, 0.012, 0.178, 0.257, 0.024, 0.144, 0.011)
  rod(g, brass, 0, 0.226, 0.224, 0.034, 0.066)
  for (let j = -5; j <= 5; j++) box(g, night, j * 0.02, 0.025, 0.177, 0.008, 0.003, 0.111)
  for (const s of [-1, 1]) rod(g, night, s * 0.086, 0.293, 0.187, 0.019, 0.012).rotation.x = PI / 2
  batch(g)
  locate(g, c)
  c.center.y += 0.21
  c.indicator = box(g, lit, 0, 0.294, 0.187, 0.072, 0.012, 0.003)
  brewer(p, c, -0.157, 1.059, 0.145, 0.075)
  socket(mount(p, 0.122, 1.218, -0.27), c, [
    [0.018, -0.122, 0.162],
    [-0.032, -0.249, 0.132],
    [-0.134, -0.25, 0.107],
  ])
}

export function espresso(p: T.Group) {
  const c = circuit(p, '咖啡机', true, false)
  const g = mount(p)
  identify(g, c)
  c.center.copy(g.localToWorld(V(-0.908, 1.123, 0.237)))
  brewer(p, c, -0.937, 1.009, 0.203, 0.027, true)
  socket(mount(p, -0.522, 1.158, -0.138), c, [
    [0.01, -0.158, 0.18],
    [-0.069, -0.284, 0.184],
    [-0.212, -0.277, 0.154],
  ])
  c.indicator = box(mount(g), lit, -0.938, 1.218, 0.293, 0.14, 0.012, 0.004)
  return g
}

// Electric kettle with a brushed base, spout, water gauge and illuminated ring.
function kettle(s: T.Scene) {
  const g = group(s, -3.691, 0.898, -4.634)
  const c = circuit(g, '电热水壶', true, false)
  identify(g, c)
  locate(g, c)
  c.center.y += 0.146
  c.center.x -= 0.105
  rod(g, steel, 0, 0.013, 0, 0.108, 0.026, 0.108, 48)
  lathe(g, pearl, 0, 0.027, 0, [
    [0.002, 0],
    [0.087, 0],
    [0.103, 0.014],
    [0.104, 0.056],
    [0.093, 0.164],
    [0.079, 0.219],
    [0.072, 0.224],
    [0, 0.224],
  ])
  ring(g, brass, 0, 0.247, 0, 0.075, 0.005)
  rod(g, night, 0, 0.254, 0, 0.073, 0.01, 0.071, 48)
  rod(g, brass, 0, 0.268, 0, 0.023, 0.025, 0.026, 24)
  curve(
    g,
    steel,
    [
      [0.065, 0.219, 0],
      [0.127, 0.218, 0],
      [0.15, 0.184, 0],
      [0.143, 0.089, 0],
      [0.088, 0.064, 0],
    ],
    0.013,
  )
  curve(
    g,
    brass,
    [
      [-0.071, 0.171, 0],
      [-0.106, 0.189, 0],
      [-0.132, 0.23, 0],
    ],
    0.024,
  )
  rod(g, night, -0.132, 0.231, 0, 0.021, 0.001).rotation.z = 0.508
  box(g, steel, 0, 0.134, 0.098, 0.026, 0.143, 0.012, 0.006).rotation.x = -0.087
  for (let i = -2; i <= 2; i++)
    box(g, pearl, 0, 0.134 + i * 0.022, 0.105 - i * 0.002, i % 2 ? 0.008 : 0.015, 0.002, 0.001)
  batch(g)
  c.indicator = ring(g, lit, 0, 0.027, 0, 0.102, 0.004)
  const plume = group(s, -3.823, 1.124, -4.634)
  const mist = canvas(64, 64, (ctx) => {
    const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
    gradient.addColorStop(0, '#fff')
    gradient.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 64, 64)
  })
  const puffs = Array.from({ length: 8 }, () => {
    const puff = new T.Sprite(new T.SpriteMaterial({ map: mist, transparent: true, depthWrite: false }))
    // Steam is purely visual and must never intercept a pick or a visibility ray.
    puff.raycast = () => {}
    plume.add(puff)
    return puff
  })
  plume.userData.visualOnly = true
  plume.visible = false
  c.effect = (t, on) => {
    plume.visible = on && t > 1
    if (!plume.visible) return
    puffs.forEach((p, i) => {
      const f = (t * 0.64 + i / 8) % 1
      p.position.set(
        -f * 0.053 + Math.sin(t * 4 + i * 0.6) * f * 0.023,
        f * 0.273,
        0.027 * f * Math.sin(t + i),
      )
      p.scale.setScalar(0.041 + 0.119 * f)
      p.material.opacity = Math.sin(f * PI) * 0.225 * Math.min(1, t - 1)
    })
  }
  socket(group(s, -3.95, 1.017, -4.852), c, [
    [0.02, -0.081, 0.181],
    [0.075, -0.112, 0.216],
    [0.184, -0.105, 0.22],
  ])
}
export function installPower(s: T.Scene, d: Devices) {
  const x = 4.862 + home.media
  const tv = circuit(s, '电视', true, false)
  socket(group(s, x - 0.642, 0.839, 0.962, PI), tv, [
    [0.069, 0.054, 0.147],
    [0.077, 0.181, 0.134],
    [0.076, 0.235, 0.095],
  ])
  tv.center.set(x - 0.317, 1.03, 0.838)
  tv.normal.set(0, 0, -1)
  rocker(group(s, x + 0.662, 0.842, 0.962, PI), circuit(s, '客厅灯'))
  rocker(group(s, -6.282, 1.346, -4.94), circuit(s, '厨房灯'))
  const dining = group(s, -1.44 + home.dining, 0, studio ? 4.689 : -4.689, studio ? PI : 0)
  if (studio) dining.position.x += 0.14
  rocker(
    group(
      dining,
      villa ? 0.665 : studio ? 1.156 : garden ? 1.228 : 0.758,
      studio ? 1.067 : garden ? 1.5 : 1.186,
      studio ? -0.248 : villa ? -0.118 : garden ? -0.01 : -0.138,
    ),
    circuit(s, '餐厅灯'),
  )
  const monitor = circuit(s, '书房显示器', true)
  const desk = group(s, -4.913 + officeDX, 0.79, 4.868, PI)
  box(desk, steel, 0, 0.081, 0, 0.269, 0.162, 0.055, 0.018)
  socket(group(desk, 0.058, 0.083, 0.027), monitor, [
    [0.01, -0.062, 0.144],
    [0.095, -0.071, 0.068],
    [0.335, -0.057, 0.038],
    [0.74, 0.26, 0.092],
  ])
  monitor.center.set(-5.294 + officeDX, 1.113, 4.63)
  monitor.normal.set(0, 0, -1)
  const study = circuit(s, '书桌灯')
  rocker(group(desk, -0.059, 0.083, 0.027), study)
  study.light = V(-6.328 + officeDX, 1.365, 4.569)
  kettle(s)
  const dispenser = circuit(s, machineName, true, true)
  dispenser.center.set(fountain.x, fountain.y + 0.223, fountain.z - 0.04)
  socket(group(s, fountain.x - 0.206, 1.124, -4.928), dispenser, [
    [-0.008, -0.07, 0.165],
    [0.008, -0.182, 0.134],
    [0.06, -0.205, 0.154],
  ])
  const map = scenes.get(s)!
  const circuits = [...map.values()]
  const pool = new T.PointLight(0xffc991, 0, 1.72, 1.7)
  s.add(pool)
  function sync() {
    for (const c of circuits) {
      if (c.rocker) c.rocker.rotation.x = c.on ? -0.102 : 0.102
      if (c.indicator) c.indicator.material = c.on ? lit : dark
      if (c.shade) c.shade.emissiveIntensity = c.on ? 1.07 : 0
      if (c.plug) {
        c.plug.position.z = c.plugged ? 0.018 : 0.073
        c.button!.scale.z = c.plugged ? 1 : 0.17
      }
      if (c.display) c.display.visible = c.on
      if (!c.on) {
        c.elapsed = 0
        c.effect?.(0, false)
      }
    }
    d.on = circuits.some((c) => c.kind === 'lamp' && c.on)
    d.watch = d.tv.visible = tv.on
    d.lamp.intensity = map.get('客厅灯')!.on ? 2.29 : 0
    d.light.intensity = map.get('餐厅灯')!.on ? 1.67 : 0
    d.counter.intensity = map.get('厨房灯')!.on ? 1.34 : 0
  }
  function all(on: boolean) {
    for (const c of circuits) if (c.kind === 'lamp') c.on = on
    sync()
  }
  function use(name: string, plug = false) {
    const c = map.get(name)
    if (!c) return ''
    if (plug && c.plug) {
      if (d.drawerLocked) return '儿童防护中 · 插头已锁定'
      c.plugged = !c.plugged
      if (!c.plugged) c.on = false
      sync()
      return name + (c.plugged ? '已接电 · 可单独开启' : '已拔下插头')
    }
    if (!c.plugged) return name + '未接电 · 请先接上插头'
    if (d.drawerLocked && !c.on && ['电热水壶', '咖啡机'].includes(name)) return '儿童防护中 · 加热电器已锁定'
    c.on = !c.on
    sync()
    return (c.on ? '已开启 · ' : '已关闭 · ') + name
  }
  function step(eye: T.Vector3, dt: number) {
    for (const c of circuits)
      if (c.effect && c.on) {
        if (d.drawerLocked) {
          c.on = false
          sync()
          continue
        }
        c.elapsed = (c.elapsed ?? 0) + dt
        c.effect(c.elapsed, true)
      }
    // Use the nearest active reading light, leaving the shader's light count stable.
    let distance = 8.41
    pool.intensity = 0
    for (const c of circuits)
      if (c.light && c.on) {
        const d = c.light.distanceToSquared(eye)
        if (d < distance) {
          pool.position.copy(c.light)
          pool.intensity = Math.min(1, (8.41 - d) * 0.35)
          distance = d
        }
      }
  }
  function save() {
    return Object.fromEntries(circuits.map((c) => [c.name, [c.on, c.plugged]]))
  }
  function restore(data?: Record<string, boolean[]>) {
    const master = d.on
    for (const c of circuits) {
      const v = data?.[c.name]
      c.plugged = !c.plug || v?.[1] !== false
      c.on =
        c.plugged &&
        (typeof v?.[0] === 'boolean' ? v[0] : c === tv ? d.watch : c.kind === 'lamp' ? master : c.initial)
    }
    if (d.drawerLocked) {
      for (const c of circuits) if (c.effect) c.on = false
    }
    sync()
  }
  sync()
  return { circuits, dispenser, all, use, step, save, restore }
}
