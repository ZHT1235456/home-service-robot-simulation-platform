import { coffee } from './power'
import { cabinet } from './storage'
import * as T from 'three'
import {
  PI,
  V,
  box,
  group,
  ring,
  rod,
  ball,
  glow,
  paint,
  walnut,
  oak,
  stone,
  linen,
  night,
  gold,
  mesh,
  canvas,
  batch,
  clamp,
  terra,
  cloth,
} from './form'
import { home, garden, villa, studio } from './residence'
import { art } from './gallery'
import { plant, rug, vase } from './inside'
import type { Point } from './house'

type Block = (name: string, x: number, z: number, w: number, d: number, h?: number) => unknown
const court = home.id === 'court',
  e = home.entry
const { x, z, yaw, w, h } = e
const bronze = paint(0x6a4830, 0.29, 0.6),
  mist = paint(0x72979c, 0.49),
  ivory = 0xeee5d6
const ease = (a: number, b: number, t: number) => T.MathUtils.smoothstep(t, a, b)
export const entryView: readonly [string, number, number, number, number, number, number] = court
  ? ['玄关', -6.676, 1.435, 0.121, -3.745, 1.16, -0.236]
  : studio
    ? ['玄关', 5.068, 1.44, 0.237, 2.08, 1.058, -1.447]
    : garden
      ? ['玄关', 6.13, 1.495, -1.758, 2.543, 1.098, -3.211]
      : ['玄关', 6.918, 1.536, -4.619, 9.723, 2.012, -0.74]
export function inEntrance(p: Point & { y?: number }) {
  if ((p.y ?? 0) > 3 || p.z >= 1.1) return false
  if (court) return p.x < -4.2 && p.z > -0.848
  if (studio) return p.x > 3.65 && p.z > -0.85
  return Math.abs(p.x - x) < w * 0.63 && p.z >= -5 && p.z < (garden ? -2.03 : -3.87)
}
function roundel(p: T.Group, x: number, y: number, z: number, r: number) {
  rod(p, glow, x, y, z, r + 0.028, 0.028, r + 0.028, 80).rotation.x = PI / 2
  rod(p, bronze, x, y, z + 0.019, r + 0.012, 0.036, r + 0.012, 80).rotation.x = PI / 2
  const field = canvas(640, 640, (c) => {
    const grad = c.createLinearGradient(0, 0, 590, 530)
    grad.addColorStop(0, '#a6bab9')
    grad.addColorStop(0.66, '#efdfc7')
    grad.addColorStop(1, '#e29e5c')
    c.fillStyle = grad
    c.fillRect(0, 0, 640, 640)
    c.fillStyle = '#fff3cc'
    c.beginPath()
    c.arc(411, 218, 78, 0, 2 * PI)
    c.fill()
    for (let i = 0; i < 5; i++) {
      c.fillStyle = ['#9fac9b', '#708e87', '#507579', '#36595c', '#253e43'][i]
      c.beginPath()
      c.moveTo(0, 640)
      for (let j = 0; j <= 640; j += 3)
        c.lineTo(j, 282 + i * 53 + Math.sin(j * 0.009 + i * 3) * 54 + Math.sin(j * 0.042) * 7)
      c.lineTo(640, 640)
      c.fill()
    }
  })
  mesh(
    p,
    new T.MeshStandardMaterial({ map: field, roughness: 0.42 }),
    new T.CircleGeometry(r, 80),
    x,
    y,
    z + 0.039,
  )
}
function gallery(p: T.Group, solid: Block) {
  if (court) {
    const a = group(p, -5.877, 0, -0.845)
    // A solid-backed mudroom. The open shoe niche is on the dry side.
    box(a, walnut, 0, 1.468, 0, 2.077, 2.936, 0.105, 0.025)
    box(a, oak, 0, 1.45, 0.052, 1.978, 2.823, 0.034, 0.012)
    for (let j = 0; j < 24; j++) box(a, walnut, -0.459 + j * 0.061, 1.493, 0.083, 0.019, 2.787, 0.027, 0.006)
    cabinet(a, '玄关衣帽柜', -0.768, 1.434, 0.289, 0.537, 2.864, 0.36, { stock: 'clothes' })
    cabinet(a, '玄关鞋柜', 0.263, 0.212, 0.279, 1.519, 0.345, 0.353, {
      columns: 3,
      drawer: true,
      stock: 'shoes',
    })
    box(a, linen, 0.263, 0.433, 0.28, 1.524, 0.102, 0.395, 0.046)
    for (let i = -1; i <= 1; i++) {
      rod(a, bronze, -0.278 + i * 0.117, 1.665, 0.144, 0.014, 0.13).rotation.x = PI / 2
      ball(a, gold, -0.278 + i * 0.117, 1.665, 0.212, 0.027)
    }
    roundel(a, 0.495, 1.513, 0.115, 0.427)
    cabinet(a, '玄关吊柜', 0.26, 2.69, 0.257, 1.534, 0.215, 0.299, { columns: 3, stock: 'linen' })
    box(a, glow, 0.26, 2.578, 0.351, 1.497, 0.018, 0.024)
    box(a, glow, 0.266, 0.051, 0.429, 1.477, 0.019, 0.016)
    solid('玄关鞋柜', -5.877, -0.624, 2.077, 0.548, 2.936)
    const b = group(p, -5.952, 0, 0.864, PI)
    cabinet(b, '玄关柜', 0, 0.575, 0.006, 1.55, 0.572, 0.349, { columns: 3, stock: 'books', front: walnut })
    box(b, stone, 0, 0.883, 0, 1.596, 0.046, 0.389, 0.012)
    art(b, 'entry', 0.125, 1.747, -0.177, 0.908, 1.102)
    vase(b, -0.515, 0.907, 0.01, 0.82, terra)
    plant(b, 0.611, 0.907, 0.02, 0.19)
    solid('玄关柜', -5.952, 0.864, 1.597, 0.39, 0.908)
    rug(p, -5.9, 0.137, 1.907, 0.868)
    for (const x of [-6.615, -4.883]) {
      box(p, walnut, x, 2.782, 0.053, 0.126, 0.328, 2.036, 0.015)
      box(p, glow, x, 2.609, 0.053, 0.032, 0.014, 1.573)
    }
    return
  }
  if (studio) {
    // A low curved return continues the window bench into the entry.
    const b = group(p, 4.736, 0, -0.851)
    cabinet(b, '迎宾鞋柜', 0, 0.398, 0, 1.19, 0.782, 0.379, { columns: 2, stock: 'shoes', front: mist })
    box(b, stone, 0, 0.817, 0, 1.216, 0.056, 0.392, 0.027)
    box(b, mist, 0.339, 1.86, -0.102, 0.622, 2.177, 0.134, 0.065)
    for (let j = 0; j < 11; j++)
      box(b, 0x9bb6b3, 0.061 + j * 0.056, 1.867, -0.026, 0.018, 2.163, 0.019, 0.007)
    roundel(b, 0.166, 1.663, 0.039, 0.388)
    vase(b, -0.302, 0.849, 0.01, 0.898, ivory)
    solid('弧角迎宾台', 4.736, -0.851, 1.216, 0.392, 2.83)
    for (const y of [2.78, 2.843]) box(p, mist, 4.685, y, 0.148, 1.323, 0.053, 1.819, 0.026)
    for (let i = 0; i < 4; i++) box(p, glow, 4.216 + 0.296 * i, 2.739, 0.148, 0.084, 0.016, 1.499)
    rod(p, cloth, 4.396, 0.009, 0.123, 0.625, 0.018, 0.625, 64)
  } else if (garden) {
    rug(p, 6.093, -3.517, 1.161, 2.823)
    for (const side of [-1, 1]) {
      box(p, gold, 6.093 + side * 0.48, 0.022, -3.517, 0.012, 0.005, 2.663)
      box(p, walnut, 6.07 + side * 0.795, 2.793, -3.847, 0.109, 0.282, 2.212, 0.014)
      box(p, glow, 6.07 + side * 0.733, 2.689, -3.847, 0.016, 0.026, 2.202)
    }
    for (let i = 0; i < 3; i++) {
      const z = -4.522 + i * 0.716
      rod(p, bronze, 6.084, 2.727, z, 0.008, 0.466)
      ball(p, glow, 6.084, 2.456, z, 0.121, 0.121, 0.121)
      ring(p, gold, 6.084, 2.455, z, 0.19, 0.009).rotation.x = PI / 2
    }
  } else {
    box(p, stone, 6.91, 0.0031, -4.12, 1.473, 0.006, 1.734, 0.002)
    for (const side of [-1, 1]) {
      box(p, gold, 6.91 + side * 0.675, 0.007, -4.12, 0.017, 0.003, 1.726)
      box(p, bronze, 6.916 + side * 0.815, 1.532, -5.116, 0.145, 3.057, 0.149, 0.022)
      box(p, glow, 6.916 + side * 0.815, 1.532, -5.194, 0.036, 2.852, 0.015)
    }
  }
  // Reclaim the previous west door for a coffee counter or glazed pantry.
  const bar = group(p, -6.671, 0, villa ? -3.642 : garden ? -0.472 : -1.686, PI / 2)
  const width = villa ? 1.008 : garden ? 2.466 : 1.137
  cabinet(bar, '咖啡吧地柜', 0, 0.449, 0.009, width, 0.88, 0.531, {
    columns: Math.round(width / 0.506),
    front: studio ? mist : oak,
  })
  box(bar, stone, 0, 0.914, 0, width + 0.016, 0.05, 0.538, 0.011)
  if (garden) cabinet(bar, '餐具壁柜', 0, 2.244, -0.047, width, 0.943, 0.366, { columns: 5, stock: 'jars' })
  if (garden || villa) {
    box(bar, oak, 0, 1.574, -0.086, width, 0.047, 0.316, 0.008)
    box(bar, glow, 0, 1.543, 0.058, width - 0.088, 0.012, 0.014)
    for (let i = 0; i < (villa ? 4 : 6); i++)
      rod(bar, i % 2 ? ivory : terra, -width * 0.43 + 0.137 * i, 1.701, -0.08, 0.054, 0.208)
  }
  coffee(bar)
  rod(bar, ivory, -0.157, 1.011, 0.145, 0.047, 0.093)
  rod(bar, night, -0.157, 1.058, 0.145, 0.04, 0.003)
  plant(bar, width * 0.325, 0.939, 0, 0.208)
  solid(garden ? '餐具壁柜' : '咖啡吧', -6.671, bar.position.z, 0.565, width + 0.016, garden ? 2.721 : 1.847)
}
function landing(p: T.Group) {
  const fixed = group(p, x, 0, z, yaw)
  if (!villa) {
    box(fixed, ivory, 0, (2.967 + h) * 0.5, 0, w, 2.967 - h, 0.135)
    box(fixed, stone, 0, -0.055, -1.607, 4.635, 0.11, 3.254)
    box(fixed, studio ? 0xcbd8d6 : ivory, 0, 2.955, -1.541, 4.635, 0.102, 3.152)
    for (const side of [-1, 1]) {
      const q = side * (w * 0.5 + 0.771)
      box(fixed, garden ? stone : studio ? mist : oak, q, 1.459, -0.092, 1.54, 2.94, 0.055)
      for (let i = 0; i < 11; i++)
        box(fixed, studio ? ivory : walnut, q + 0.054 * (i - 5), 1.463, -0.138, 0.016, 2.904, 0.038, 0.006)
      if (garden) {
        box(fixed, bronze, q, 1.536, -0.221, 0.264, 0.769, 0.21, 0.064)
        rod(fixed, glow, q, 1.537, -0.333, 0.138, 0.62)
        for (let i = -4; i <= 4; i++) ring(fixed, gold, q, 1.537 + i * 0.073, -0.333, 0.147, 0.009)
      } else if (studio) {
        rod(fixed, ivory, q, 2.76, -0.197, 0.156, 0.035)
        ball(fixed, glow, q, 2.685, -0.197, 0.089)
      } else {
        box(fixed, bronze, q, 1.555, -0.202, 0.15, 1.466, 0.103, 0.038)
        box(fixed, glow, q, 1.555, -0.261, 0.079, 1.35, 0.024, 0.012)
      }
      box(fixed, stone, side * 2.152, 1.448, -1.585, 0.144, 2.92, 3.101)
      box(fixed, glow, side * 1.847, 2.88, -1.581, 0.053, 0.021, 3.005)
    }
    plant(fixed, -1.458, 0, studio ? -1.218 : -0.666, garden ? 0.815 : 0.562)
    box(fixed, walnut, 0, 1.45, -3.162, 4.428, 2.98, 0.078)
    for (let j = 0; j < 12; j++) box(fixed, oak, (j - 5.5) * 0.286, 1.412, -3.102, 0.28, 2.83, 0.044, 0.01)
    box(fixed, glow, 0, 2.635, -3.07, 3.885, 0.025, 0.036)
    rug(fixed, 0, -0.765, w + 0.04, 0.915)
    if (garden) {
      for (let i = 0; i < 7; i++)
        box(fixed, bronze, 0, 2.67 + i * 0.034, -0.099, w + 0.35 - i * 0.043, 0.012, 0.039)
    }
  }
  for (const side of [-1, 1]) {
    box(fixed, studio ? ivory : bronze, (side * w) / 2, h / 2, 0, 0.085, h + 0.079, 0.199, 0.011)
    box(fixed, gold, side * (w * 0.5 - 0.03), h / 2, -0.105, 0.014, h, 0.02)
  }
  box(fixed, bronze, 0, h, 0, w + 0.089, 0.094, 0.206, 0.013)
  box(fixed, glow, 0, h - 0.049, -0.084, w - 0.057, 0.01, 0.026)
  box(fixed, bronze, 0, 0.006, 0, w, 0.012, 0.156)
  const badge = canvas(320, 320, (c) => {
    c.fillStyle = studio ? '#344f57' : '#50392c'
    c.fillRect(0, 0, 320, 320)
    c.strokeStyle = '#ecd096'
    c.lineWidth = 4
    c.strokeRect(11, 11, 298, 298)
    c.textAlign = 'center'
    c.fillStyle = '#ffe5a9'
    c.font = '144px Georgia,serif'
    c.fillText(home.name, 160, 213)
  })
  mesh(
    fixed,
    new T.MeshBasicMaterial({ map: badge }),
    new T.PlaneGeometry(0.252, 0.252),
    villa ? 0.994 : w / 2 + 0.289,
    1.608,
    villa ? -0.226 : -0.18,
  ).rotation.y = PI
}
// Each articulated leaf is batched in its own pivot space.
function doors(scene: T.Scene) {
  const root = group(scene, x, 0, z, yaw),
    motion: ((u: number) => void)[] = []
  root.userData.frontDoor = true
  const span = w - (villa ? 0.157 : 0.083),
    n = villa ? 4 : garden ? 2 : 1,
    width = span / n
  const pane = new T.MeshStandardMaterial({
    color: 0x92adae,
    roughness: 0.11,
    metalness: 0.16,
    transparent: true,
    opacity: 0.23,
    depthWrite: false,
  })
  for (let j = 0; j < n; j++) {
    const side = j < n / 2 ? -1 : 1,
      inner = villa && (j === 1 || j === 2)
    const leaf = group(root)
    const a = group(leaf, (-side * width) / 2, 0, 0)
    if (villa) {
      box(a, pane, 0, h / 2, 0, width - 0.042, h - 0.129, 0.016, 0, false)
      for (const s of [-1, 1]) {
        box(a, bronze, s * (width / 2 - 0.015), h / 2, 0, 0.026, h - 0.053, 0.034)
        box(a, bronze, 0, h / 2 + s * (h / 2 - 0.064), 0, width - 0.014, 0.079, 0.042)
      }
      box(a, gold, 0, 1.945, 0, width - 0.026, 0.017, 0.035)
      if (inner) box(a, gold, -side * (width / 2 - 0.043), 1.168, 0, 0.023, 0.874, 0.087, 0.008)
    } else {
      box(a, studio ? mist : garden ? 0x653e2e : oak, 0, h / 2, 0, width - 0.008, h - 0.052, 0.071, 0.016)
      for (const s of [-1, 1]) {
        if (studio) {
          for (let i = 0; i < 14; i++)
            box(a, 0x94b7b9, -0.491 + i * 0.056, h / 2, s * 0.042, 0.029, h - 0.214, 0.017, 0.008)
          rod(a, gold, 0, 1.648, s * 0.056, 0.288, 0.033, 0.288, 64).rotation.x = PI / 2
          rod(a, 0x395866, 0, 1.648, s * 0.078, 0.265, 0.017, 0.265, 64).rotation.x = PI / 2
          for (let i = 0; i < 5; i++)
            box(a, 0xd3e3de, 0, 1.57 + i * 0.041, s * 0.09, 0.375 - 0.02 * i, 0.012, 0.007)
        } else if (garden) {
          for (let i = 0; i < 11; i++)
            box(a, oak, 0, 0.189 + 0.207 * i, s * 0.039, width - 0.137, 0.198, 0.02, 0.007)
          for (const d of [-1, 1])
            box(a, bronze, d * (width / 2 - 0.049), h / 2, s * 0.045, 0.028, h - 0.148, 0.017)
          ring(a, gold, 0, 1.755, s * 0.06, 0.206, 0.01).rotation.x = 0
          rod(a, walnut, 0, 1.755, s * 0.066, 0.164, 0.018, 0.164, 52).rotation.x = PI / 2
        } else {
          for (const u of [-1, 1]) {
            box(a, walnut, u * (width / 2 - 0.068), h / 2, s * 0.036, 0.027, h - 0.162, 0.01)
            box(a, gold, 0, h / 2 + u * (h / 2 - 0.093), s * 0.039, width - 0.142, 0.01, 0.011)
          }
          for (let i = 0; i < 10; i++)
            box(a, walnut, -0.435 + i * 0.042, h / 2, s * 0.041, 0.019, h - 0.2, 0.016, 0.006)
          rod(a, bronze, 0.043, 1.558, s * 0.045, 0.031, 0.026).rotation.x = PI / 2
          rod(a, night, 0.043, 1.558, s * 0.06, 0.014, 0.009).rotation.x = PI / 2
        }
        const u = -side * (width * 0.5 - 0.135)
        box(a, bronze, u, 1.118, s * 0.054, 0.078, 0.626, 0.027, 0.011)
        for (const y of [0.901, 1.345]) box(a, bronze, u, y, s * 0.088, 0.024, 0.031, 0.066)
        box(a, gold, u, 1.121, s * 0.119, 0.026, 0.49, 0.029, 0.011)
      }
      if (!studio)
        for (const y of [0.211, 1.13, 2.217]) rod(a, bronze, side * width * 0.49, y, -0.042, 0.019, 0.137)
    }
    batch(leaf)
    leaf.children.forEach((o) => (o.userData.frontDoor = true))
    motion.push((f) => {
      if (studio) {
        leaf.position.set(-width / 2 - f * (width + 0.087), 0, -0.304)
        return
      }
      const theta = -side * (villa ? 1.487 : 1.565) * f
      leaf.position.set((side * span) / 2, 0, 0)
      leaf.rotation.y = inner ? -theta : theta
      if (inner) {
        leaf.position.x -= side * width * Math.cos(theta)
        leaf.position.z += side * width * Math.sin(theta)
      }
    })
  }
  motion.forEach((fn) => fn(0))
  return motion
}
export function buildEntrance(scene: T.Scene, solid: Block) {
  const g = group(scene)
  landing(g)
  gallery(g, solid)
  if (!villa) solid('墙', x, z, yaw ? 0.11 : w, yaw ? w : 0.11)
  batch(g)
  const leaves = doors(scene)
  let fraction = 0,
    manual = false,
    tour = -1,
    visitor = false,
    auto = false
  function drive(dt: number, open: boolean) {
    const last = fraction
    fraction = clamp(fraction + ((open ? 1 : -1) * dt) / (villa ? 0.69 : 1.236), 0, 1)
    if (last !== fraction) leaves.forEach((fn) => fn(ease(0, 1, fraction)))
  }
  function fly(c: T.PerspectiveCamera, t: number) {
    const [, a, b, d, l, m, n] = entryView
    const k = ease(0.83, garden ? 5.26 : 4.57, t),
      turn = ease(garden ? 3.03 : 2.46, garden ? 6.68 : 5.43, t)
    const facing = V(Math.sin(yaw), 0, Math.cos(yaw))
    const exterior = V(x, 1.42, z).addScaledVector(facing, villa ? -1.916 : -2.849)
    c.position.lerpVectors(exterior, V(a, b, d), k)
    // Interpolate bearing, not a chord through the viewer, on the piano turn.
    const end = V(l - a, m - b, n - d).normalize()
    const delta = Math.atan2(end.x, end.z) - yaw
    const angle = yaw + turn * Math.atan2(Math.sin(delta), Math.cos(delta))
    const pitch = T.MathUtils.lerp(-0.024, end.y, turn)
    const cos = Math.sqrt(1 - pitch * pitch)
    c.lookAt(c.position.clone().add(V(Math.sin(angle) * cos, pitch, Math.cos(angle) * cos)))
  }
  return {
    get fraction() {
      return fraction
    },
    get touring() {
      return tour >= 0
    },
    begin() {
      tour = 0
      manual = false
    },
    toggle() {
      manual = !manual
    },
    stop() {
      tour = -1
    },
    approach(dt: number, bot: T.Vector3) {
      if (!villa) return
      auto = bot.y < 0.15 && Math.abs(bot.x - x) < 1.516 && Math.abs(bot.z - z) < 1.623
      if (tour < 0) drive(dt, auto || visitor || manual)
    },
    step(dt: number, c: T.PerspectiveCamera, room: boolean, skip: boolean) {
      visitor =
        room &&
        villa &&
        tour < 0 &&
        Math.abs(c.position.x - x) < 1.258 &&
        Math.abs(c.position.z - z) < 1.228 &&
        c.position.y < 2.9
      if (!room) tour = -1
      if (!villa || tour >= 0) drive(dt, manual || tour > 0.37 || auto)
      if (tour < 0) return false
      if (skip) {
        fly(c, 8)
        tour = -1
        return false
      }
      tour += dt
      fly(c, tour)
      if (tour >= (garden ? 6.68 : 5.43)) tour = -1
      return true
    },
    isPanel(p: Point) {
      return villa && Math.abs(p.x - x) < 0.827 && Math.abs(p.z - z) < 0.501
    },
  }
}
