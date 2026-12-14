import { diffuser, reading } from './power'
import { cabinet } from './storage'
import { boardY, bookcase, caseParts } from './bookcase'
import { art } from './gallery'
import { studio, garden } from './residence'

import * as T from 'three'
import { fabric } from './softgoods'
import {
  V,
  PI,
  group,
  box,
  piping,
  rod,
  link,
  ball,
  ao,
  curve,
  lathe,
  rng,
  ring,
  canvas,
  mesh,
  unlit,
  night,
  oak,
  walnut,
  stone,
  glow,
  cloth,
  linen,
  sage,
  gold,
  terra,
  steel,
  paint,
  surf,
  Mat,
} from './form'
const cream = 0xede7df,
  white = 0xfffcf5,
  ink = 0x343232
export function vase(p: T.Object3D, x: number, y: number, z: number, s = 1, m: Mat = cream) {
  const g = group(p, x, y, z)
  g.scale.setScalar(s)
  lathe(g, m, 0, 0, 0, [
    [0, 0],
    [0.095, 0],
    [0.102, 0.015],
    [0.123, 0.12],
    [0.116, 0.19],
    [0.069, 0.245],
    [0.05, 0.268],
    [0.05, 0.31],
    [0.041, 0.31],
    [0.041, 0.259],
  ])
  rod(g, 0x48382c, 0, 0.291, 0, 0.042, 0.004)
  for (let i = 0; i < 4; i++) ring(g, m, 0, 0.107 + 0.013 * i, 0, 0.121 - i * 0.001, 0.002)
  return g
}
export { plant } from './botany'
export function pendant(p: T.Object3D, x: number, z: number, bottom: number, r: number, controlled = true) {
  rod(p, night, x, 2.935, z, 0.054, 0.035)
  rod(p, night, x, (bottom + 2.95) / 2, z, 0.006, 2.95 - bottom)
  rod(p, gold, x, bottom + 0.11, z, 0.03, 0.18)
  ball(p, controlled ? diffuser(p, '餐厅灯') : glow, x, bottom, z, r, r * 0.95, r)
  ring(p, gold, x, bottom + 0.025, z, r * 1.05, 0.013)
}
export function lamp(
  p: T.Object3D,
  x: number,
  z: number,
  y = 0,
  h = 1.65,
  dx = 0,
  dz = 0,
  circuit = y ? '书桌灯' : '客厅灯',
) {
  const g = group(p, x, y, z)
  g.scale.setScalar(h / 1.65)
  rod(g, night, 0, 0.022, 0, 0.212, 0.043)
  if (dx || dz) {
    curve(
      g,
      gold,
      [
        [0, 0.04, 0],
        [0, 0.63, 0],
        [0.21 * dx, 1.043, 0.21 * dz],
        [0.8 * dx, 1.212, 0.8 * dz],
        [dx, 1.395, dz],
      ],
      0.018,
    )
    rod(g, walnut, 0, 0.286, 0, 0.028, 0.46)
    ring(g, gold, 0, 0.512, 0, 0.026, 0.0045)
  } else rod(g, gold, 0, 0.71, 0, 0.016, 1.42)
  const shade = group(g, dx, 0, dz)
  lathe(shade, diffuser(p, circuit), 0, 1.35, 0, [
    [0, 0.02],
    [0.31, 0],
    [0.31, 0.034],
    [0.196, 0.36],
    [0, 0.36],
  ])
  ring(shade, gold, 0, 1.37, 0, 0.31, 0.009)
  ring(g, gold, 0, 0.051, 0, 0.067, 0.009)
  rod(g, gold, 0.134, 0.05, 0.058, 0.017, 0.022)
  link(shade, gold, V(0.217, 1.341, 0), V(0.217, 1.147, 0), 0.003)
  ball(shade, walnut, 0.217, 1.13, 0, 0.017, 0.029, 0.017)
  ring(shade, night, 0, 1.705, 0, 0.197, 0.006)
  rod(shade, gold, 0, 1.726, 0, 0.03, 0.045)
  ao(g, 0, 0, 0, 0.7, 0.7)
}
export function books(p: T.Object3D, x: number, y: number, z: number, n = 6, h = 0.23) {
  const R = rng(n * 17 + Math.round(x * 100))
  for (let i = 0; i < n; i++) {
    const a = h * (0.76 + R() * 0.38),
      w = 0.032 + R() * 0.033
    box(
      p,
      [0x575b53, 0xf1ead8, 0xa5784d, 0xb6b29b, 0x474644, 0xcb9976][i % 6],
      x + w / 2,
      y + a / 2,
      z,
      w,
      a,
      0.164,
    )
    box(p, i % 2 ? night : gold, x + w / 2, y + 0.039, z + 0.083, w * 0.75, 0.005, 0.003)
    x += w + 0.002
  }
}
export function shelf(p: T.Object3D, x: number, z: number, w = 1.7, a = 0, study = false) {
  const g = group(p, x, 0, z, a)
  cabinet(g, study ? '书柜下层' : '藏书柜', 0, 0.45, 0.181, w, 0.795, 0.056, { columns: 4, glass: true })
  caseParts(w, (x, y, z, width, height, depth, level) => {
    box(g, level === undefined ? walnut : oak, x, y, z, width, height, depth)
  })
  for (let i = 0; i < 6; i++) {
    const y = boardY(i)
    for (let j = -1; j <= 1; j += 2) {
      if (study && i === bookcase.level && j === -1) {
        const center = -w / 4
        books(g, center - 0.394, y + 0.02, 0.045, 2, 0.23)
        books(g, center + 0.315, y + 0.02, 0.057, 2, 0.256)
        for (const side of [-1, 1]) {
          box(g, gold, center + side * 0.296, y + 0.103, 0.057, 0.009, 0.167, 0.217, 0.004)
          box(g, gold, center + side * 0.271, y + 0.024, 0.057, 0.053, 0.009, 0.217, 0.003)
        }
        box(g, gold, center, y, 0.191, 0.254, 0.021, 0.003)
        continue
      }
      if ((j + i + 1) % 3 === 0) vase(g, (j * w) / 4, y + 0.02, 0.01, 0.85, i % 2 ? sage : cream)
      else
        books(g, (j * w) / 4 - w * 0.17, y + 0.02, 0.064, Math.max(3, Math.floor(w * 4) + j + (i % 3)), 0.265)
    }
  }
}
export function chair(g: T.Group) {
  for (const a of [-1, 1])
    for (const b of [-1, 1])
      link(g, walnut, V(0.223 * a, 0.01, 0.21 * b), V(0.17 * a, 0.44, 0.165 * b), 0.014, 0.028)
  for (const i of [-1, 1]) {
    link(g, walnut, V(i * 0.196, 0.246, -0.188), V(i * 0.196, 0.246, 0.188), 0.012)
    for (const j of [-1, 1]) {
      rod(g, night, i * 0.223, 0.009, j * 0.21, 0.016, 0.017, 0.015, 10)
      rod(g, gold, i * 0.222, 0.023, j * 0.209, 0.015, 0.009, 0.016, 10)
      link(g, gold, V(i * 0.236, 0.414, j * 0.165), V(i * 0.246, 0.414, j * 0.165), 0.006)
    }
    link(g, walnut, V(i * 0.181, 0.438, -0.193), V(i * 0.181, 0.779, -0.245), 0.019)
    link(g, gold, V(i * 0.181, 0.768, -0.267), V(i * 0.181, 0.768, -0.28), 0.009)
  }
  box(g, walnut, 0, 0.416, 0, 0.49, 0.066, 0.47, 0.03)
  box(g, linen, 0, 0.478, 0.015, 0.495, 0.089, 0.448, 0.041)
  box(g, linen, 0, 0.693, -0.204, 0.504, 0.415, 0.094, 0.046).rotation.x = -0.15
  box(g, walnut, 0, 0.761, -0.245, 0.511, 0.083, 0.061, 0.029).rotation.x = -0.15
  ao(g, 0, 0, 0, 0.94, 0.8)
}
export function sofa(g: T.Group) {
  ao(g, 0, 0, 0, 4.5, 1.63, 0.65)
  box(g, walnut, 0, 0.126, 0, 3.17, 0.16, 0.91, 0.054)
  box(g, linen, 0, 0.243, 0, 3.42, 0.265, 1.02, 0.112)
  box(g, cloth, 0, 0.58, -0.368, 3.39, 0.64, 0.293, 0.121)
  for (const i of [-1, 0, 1]) {
    box(g, cloth, i * 0.964, 0.405, 0.095, 0.96, 0.243, 0.877, 0.109)
    piping(g, i * 0.964, 0.405, 0.095, 0.96, 0.877, 0.109)
    box(g, cloth, i * 0.965, 0.726, -0.24, 0.961, 0.656, 0.293, 0.139).rotation.x = -0.16
  }
  for (const i of [-1, 1]) {
    box(g, cloth, i * 1.571, 0.474, 0.009, 0.286, 0.5, 1.025, 0.12)
    for (let j = 0; j < 2; j++) {
      const o = group(g, i * (1.158 - 0.386 * j), 0.758 - 0.038 * j, 0.015 + j * 0.148)
      o.rotation.set(-0.21, i * 0.19, -i * (j === 0 ? 0.16 : 0.34))
      fabric(o, 'Cushion', j ? (i === 1 ? terra : linen) : sage, 0, 0, 0, 0.56, 0.535, 0.281)
    }
  }
}
export function rug(p: T.Object3D, x: number, z: number, w: number, d: number) {
  const t = canvas(640, 480, (c) => {
    const R = rng()
    c.fillStyle = '#cdc6b5'
    c.fillRect(0, 0, 640, 480)
    c.lineWidth = 4
    c.strokeStyle = '#9b9587'
    c.strokeRect(13, 13, 614, 454)
    c.lineWidth = 1
    c.strokeRect(21, 21, 598, 438)
    for (let i = 0; i < 11; i++) {
      c.strokeStyle = i === 3 ? '#837d70' : '#aaa497'
      c.beginPath()
      c.ellipse(43, 380, 179 + i * 7, 177 + i * 7, 0, 0, PI * 2)
      c.stroke()
      c.beginPath()
      c.arc(515, -28, 267 + i * 8, 0, PI * 2)
      c.stroke()
    }
    for (let i = 0; i < 98000; i++) {
      c.fillStyle = R() < 0.5 ? '#67534421' : '#ffffff35'
      c.fillRect(R() * 640, R() * 480, 1, 3)
    }
  })
  const o = mesh(
    p,
    new T.MeshStandardMaterial({ map: t, roughness: 1 }),
    new T.PlaneGeometry(w, d),
    x,
    0.003,
    z,
  )
  o.rotation.x = -PI / 2
  o.castShadow = false
  for (const i of [-1, 1]) {
    box(p, cloth, x + i * (w / 2 - 0.012), 0.004, z, 0.009, 0.006, d - 0.026, 0, false)
    box(p, cloth, x, 0.004, z + i * (d / 2 - 0.012), w - 0.026, 0.006, 0.009, 0, false)
  }
}
export function bed(
  p: T.Group,
  x: number,
  z: number,
  w: number,
  slot: 'primary' | 'guest' | 'child',
  orientation = PI,
) {
  const g = group(p, x, 0, z, orientation)
  rug(g, 0, 0.3, w + 0.83, 2.24)
  ao(g, 0, 0, 0, w + 1.1, 3.1)
  box(g, walnut, 0, 0.16, 0, w + 0.09, 0.29, 2.09, 0.054)
  box(g, linen, 0, 0.61, -0.991, w + 0.165, 1.21, 0.173, 0.08)
  box(g, cloth, 0, 0.43, 0, w, 0.324, 2.014, 0.117)
  for (let j = -3; j <= 3; j++) box(g, cloth, (j * w) / 7, 0.927, -0.904, 0.005, 0.396, 0.003, 0, false)
  box(g, cloth, 0, 1.117, -0.904, w, 0.005, 0.003, 0, false)
  for (let i of [-1, 1]) {
    const nightstand = group(g, i * (w / 2 + 0.345), 0, -0.686)
    for (const s of [-1, 1])
      for (const end of [-1, 1])
        rod(nightstand, walnut, 0.192 * s, 0.027, 0.173 * end, 0.026, 0.056, 0.029, 10)
    cabinet(nightstand, i < 0 ? '左床头柜' : '右床头柜', 0, 0.308, 0.005, 0.49, 0.514, 0.485, {
      rows: 2,
      stock: i < 0 ? 'books' : 'linen',
      drawer: true,
      front: walnut,
    })
    fabric(g, 'Cushion', cloth, i * w * 0.235, 0.732, -0.645, w * 0.467, 0.54, 0.239, true).rotation.x += 0.23
    const lx = i * (w / 2 + 0.35)
    lamp(g, lx, -0.69, 0.566, 0.55, 0, 0, reading(g, lx, -0.69))
  }
  const primary = slot === 'primary'
  art(
    g,
    slot,
    0,
    1.922,
    orientation === PI ? -1.095 : -1.113,
    primary ? 1.476 : 0.951,
    primary ? 0.967 : 1.117,
  )
}
export function bath(g: T.Group, suite: boolean) {
  const fittings = suite ? gold : steel,
    splash = suite ? surf('#776963', 'stone', 0.32) : paint(0x9fb7b5, 0.34)
  box(g, stone, 0, 0.011, 0, 1.526, 0.022, 3.79)
  box(g, splash, 0, 1.47, 1.861, 1.53, 2.94, 0.023)
  // A shallow vanity recess and shelf with folded towels above the cistern.
  box(g, suite ? walnut : 0xd4e5e2, -0.677, 1.463, 0.286, 0.052, 2.882, 1.015)
  box(g, suite ? oak : stone, -0.591, 1.111, 0.298, 0.221, 0.052, 0.859, 0.021)
  box(g, glow, -0.564, 1.079, 0.298, 0.029, 0.022, 0.811)
  for (let j = 0; j < 3; j++)
    box(g, j === 2 && !suite ? sage : cloth, -0.568, 1.182 + j * 0.075, 0.463, 0.184, 0.076, 0.295, 0.032)
  vase(g, -0.57, 1.139, 0.056, 0.67, suite ? 0xc5b79b : 0x587875)
  for (const s of [-1, 1]) {
    box(g, fittings, s * 0.677, 1.423, 1.337, 0.021, 2.841, 0.97)
    box(g, glow, s * 0.65, 1.415, 1.822, 0.018, 2.803, 0.029)
  }
  if (!suite) for (let i = -3; i <= 3; i++) box(g, 0xc2d5d2, i * 0.181, 1.47, 1.846, 0.003, 2.92, 0.006)
  box(g, fittings, -0.289, 1.156, 1.747, 0.49, 0.029, 0.173, 0.012)
  for (const i of [-1, 0, 1]) {
    const x = -0.281 + i * 0.132,
      h = 0.134 + (1 - i) * 0.025
    rod(g, i === 0 ? 0xc2a883 : cream, x, 1.171 + h / 2, 1.745, 0.047, h)
    rod(g, fittings, x, 1.179 + h, 1.745, 0.026, 0.028)
  }
  rod(g, fittings, 0.343, 1.32, 1.785, 0.018, 1.85)
  link(g, fittings, V(0.343, 2.23, 1.8), V(0.343, 2.23, 1.47), 0.016)
  rod(g, fittings, 0.343, 2.216, 1.47, 0.157, 0.039)
  rod(g, night, 0.343, 2.19, 1.47, 0.136, 0.013)
  box(g, fittings, 0.343, 1.114, 1.733, 0.274, 0.054, 0.09, 0.023)
  curve(
    g,
    fittings,
    [
      [0.342, 1.1, 1.733],
      [0.422, 0.62, 1.71],
      [0.512, 0.622, 1.735],
      [0.532, 1.572, 1.762],
    ],
    0.009,
  )
  rod(g, fittings, 0.532, 1.64, 1.711, 0.034, 0.244).rotation.x = -0.48
  box(g, paint(0xaabbbb, 0.4, 0.6), -0.667, 1.411, -0.918, 0.04, 0.987, 0.834, 0.019)
  cabinet(g, '浴室柜', -0.484, 0.471, -0.92, 1.042, 0.621, 0.473, {
    angle: PI / 2,
    drawer: true,
    stock: 'bath',
    rows: 2,
    front: suite ? walnut : oak,
  })
  box(g, white, -0.477, 0.815, -0.92, 0.531, 0.079, 1.047, 0.028)
  lathe(
    g,
    white,
    -0.474,
    0.849,
    -0.92,
    [
      [0.143, 0],
      [0.207, 0.126],
      [0.181, 0.126],
      [0.139, 0.026],
      [0, 0.026],
    ],
    1.42,
  )
  curve(
    g,
    steel,
    [
      [-0.634, 0.855, -1.13],
      [-0.634, 1.111, -1.13],
      [-0.542, 1.146, -1.13],
      [-0.478, 1.107, -1.13],
    ],
    0.016,
  )
  box(g, steel, 0, 0.046, 0.842, 1.51, 0.045, 0.041)
  box(g, steel, 0.721, 1.265, 0.842, 0.024, 2.414, 0.025)
  box(
    g,
    new T.MeshPhysicalMaterial({ transparent: true, opacity: 0.15, color: 0xafd8d6, depthWrite: false }),
    0.416,
    1.244,
    0.841,
    0.602,
    2.406,
    0.012,
    0,
    false,
  )
}
export function outside(p: T.Group) {
  const R = rng(567)
  const sky = canvas(16, 512, (c) => {
    const grad = c.createLinearGradient(0, 0, 0, 512)
    for (const [k, v] of [
      [0, '#8daed0'],
      [0.38, '#bbd9e7'],
      [0.485, '#fcf4e5'],
      [0.52, '#fff5dd'],
      [1, '#d5dbca'],
    ] as const)
      grad.addColorStop(k, v)
    c.fillStyle = grad
    c.fillRect(0, 0, 16, 512)
  })
  mesh(
    p,
    new T.MeshBasicMaterial({ map: sky, side: T.BackSide, toneMapped: false }),
    new T.SphereGeometry(86, 32, 24),
    0,
    0,
    0,
    false,
  )
  if (studio || garden) return
  for (let i = 0; i < 48; i++) {
    const angle = (PI * 2 * i) / 48,
      d = 20 + R() * 17,
      h = R() * 12 + 1.63,
      w = 2.2 + R() * 3.85
    const g = group(p, d * Math.sin(angle), 0, d * Math.cos(angle), angle)
    const col = [0xadc2c6, 0xc6cdca, 0xb3c4cb, 0xd7d4cc, 0xc9d3d1][i % 5]
    box(g, unlit(col), 0, (h - 14) / 2, 0, w, h + 14, 4, 0, false)
    const edge = unlit(0xe0e5e2)
    for (let j = 0; j < 12; j++) box(g, edge, 0, h - 1.55 * j, 0, w + 0.06, 0.115, 4.04, 0, false)
  }
}
export function blind(g: T.Group, x: number, z: number, length: number, r = 0) {
  const a = group(g, x, 0, z, r)
  box(a, night, 0, 0.07, 0, length, 0.108, 0.113)
  box(a, night, 0, 2.903, 0, length, 0.113, 0.113)
  for (let i = 0; i <= 4; i++) box(a, night, (i / 4 - 0.5) * length, 1.47, 0, 0.047, 2.88, 0.072)
  for (const side of [-1, 1])
    for (let j = 0; j < 11; j++) {
      const h = 2.838 + Math.sin(j) * 0.019
      box(
        a,
        cloth,
        side * (length / 2 - 0.051 * j - 0.039),
        1.465,
        0.125 + Math.sin(2 * j) * 0.054,
        0.093,
        h,
        0.076,
        0.035,
      )
    }
}
