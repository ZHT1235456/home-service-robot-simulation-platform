import { cabinet } from './storage'
import * as T from 'three'
import {
  PI,
  V,
  mesh,
  paint,
  surf,
  box,
  rod,
  group,
  ball,
  lathe,
  curve,
  ring,
  link,
  batch,
  walnut,
  oak,
  night,
  cloth,
  glow,
  gold,
  ao,
  canvas,
} from './form'
import { bottom, widthAt, breadthAt, jetX, jetZ, drainX } from './flow'

const ceramic = paint(0xfffcf3, 0.195, 0.015)
const brass = paint(0xdba96b, 0.21, 0.72),
  travertine = surf('#e2d3c1', 'travertine', 0.36)
const stone = surf('#f3ebdf', 'stone', 0.3),
  amber = paint(0x6b3920, 0.19, 0.24)
const linen = surf('#9aab9e'),
  rim = paint(0xe4d9c5, 0.29, 0.14)

function basinShell(g: T.Group) {
  const profile = [
    [0.001, 0.062, 0.001],
    [0.65, 0.062, 0.23],
    [0.718, 0.065, 0.274],
    [0.76, 0.084, 0.31],
    [0.787, 0.118, 0.331],
    [0.815, 0.178, 0.348],
    [0.89, 0.404, 0.416],
    [0.924, 0.561, 0.451],
    [0.928, 0.61, 0.454],
    [0.926, 0.626, 0.452],
    [0.917, 0.635, 0.444],
    [0.902, 0.637, 0.431],
    [0.89, 0.631, 0.419],
    [0.883, 0.617, 0.411],
    ...[0.453, 0.36, 0.23, 0.09, 0.028, 0.014].map((h) => [widthAt(h), bottom + h, breadthAt(h)]),
    [0.667, 0.151, 0.249],
    [0.642, bottom, 0.23],
    [0.521, bottom, 0.19],
    [0.005, bottom, 0.002],
    [0, bottom, 0],
  ]
  const p: number[] = [],
    uv: number[] = [],
    idx: number[] = [],
    sides = 144
  const f = (t: number) => Math.sign(t) * Math.abs(t) ** (2 / 3)
  for (let j = 0; j < profile.length; j++) {
    const [a, y, b] = profile[j]
    for (let i = 0; i < sides; i++) {
      const angle = (2 * PI * i) / sides
      p.push(a * f(Math.sin(angle)), y, b * f(Math.cos(angle)))
      uv.push(i / sides, j / (profile.length - 1))
      const k = j * sides + i,
        next = j * sides + ((i + 1) % sides)
      if (j < profile.length - 1) idx.push(k, next, k + sides, next, next + sides, k + sides)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  mesh(g, ceramic, geo)
  ao(g, 0, 0.017, 0, 2.54, 1.327, 0.65)
  rod(g, brass, 0, 0.056, 0, 0.662, 0.049, 0.679, 80).scale.z = 0.396
  rod(g, night, 0, 0.032, 0, 0.655, 0.022, 0.658, 80).scale.z = 0.384
  rod(g, night, drainX, bottom + 0.001, 0, 0.048, 0.003)
  rod(g, brass, drainX, bottom + 0.004, 0, 0.036, 0.005)
  ring(g, brass, drainX, bottom + 0.004, 0, 0.048, 0.003)
  box(g, brass, 0, 0.548, 0.357, 0.155, 0.03, 0.012, 0.005).rotation.x = 0.26
  box(g, night, 0, 0.549, 0.35, 0.137, 0.012, 0.009, 0.003).rotation.x = 0.26
}

function faucet(g: T.Group) {
  // Floor mounted mixer, aerator, hot/cold collars and quarter-turn handles.
  const a = group(g, jetX, 0, 0.535)
  lathe(a, brass, 0, 0, 0, [
    [0.079, 0.02],
    [0.079, 0.032],
    [0.072, 0.04],
    [0.045, 0.04],
    [0.04, 0.047],
    [0.034, 0.071],
    [0.034, 0.788],
    [0.048, 0.797],
    [0.046, 0.888],
    [0.029, 0.9],
    [0.029, 0.959],
  ])
  curve(
    a,
    brass,
    [
      [0, 0.91, 0],
      [0, 1.006, 0],
      [0, 1.064, -0.026],
      [0, 1.082, -0.092],
      [0, 1.082, -0.32],
      [0, 1.065, -0.39],
      [0, 1.018, -0.418],
      [0, 0.965, -0.418],
    ],
    0.025,
  )
  const dz = jetZ - 0.535
  rod(a, brass, 0, 0.961, dz, 0.029, 0.036)
  ring(a, night, 0, 0.942, dz, 0.022, 0.0028)
  rod(a, night, 0, 0.941, dz, 0.019, 0.003)
  for (let i = 0; i < 14; i++) {
    const theta = (i * PI) / 7
    rod(a, rim, Math.cos(theta) * 0.013, 0.94, dz + 0.013 * Math.sin(theta), 0.0015, 0.002, 0.0015, 6)
  }
  for (const sign of [-1, 1]) {
    const b = group(a, sign * 0.046, 0.844, 0)
    b.rotation.z = (-sign * PI) / 2
    for (const [y, r, h, m] of [
      [0.006, 0.037, 0.023, brass],
      [0.023, 0.029, 0.015, night],
      [0.064, 0.038, 0.07, brass],
      [0.1, 0.017, 0.003, sign > 0 ? 0xc07456 : 0x6f9da7],
    ] as const)
      rod(b, m, 0, y, 0, r, h)
    for (let i = 0; i < 24; i++)
      rod(
        b,
        brass,
        0.038 * Math.sin((i * PI) / 12),
        0.068,
        0.038 * Math.cos((i * PI) / 12),
        0.0013,
        0.055,
        0.0013,
        5,
      )
    link(b, brass, V(0, 0.049, 0.023), V(-sign * 0.023, 0.049, 0.112), 0.007)
  }
  batch(g)
  g.userData = { bath: 'fill', label: '龙头 · 注水 / 关闭' }
}
const label = new T.MeshStandardMaterial({
  map: canvas(512, 160, (c) => {
    c.fillStyle = '#f3e8ca'
    c.fillRect(0, 0, 512, 160)
    c.fillStyle = '#4a3425'
    c.font = 'bold 23px Georgia'
    c.textAlign = 'center'
    c.fillText('M A T I N', 256, 59)
    c.fillRect(226, 78, 60, 2)
    c.font = '14px Georgia'
    c.fillText('BOTANICAL   •   06', 256, 108)
  }),
})
function bottle(p: T.Group, x: number, y: number, z: number, scale = 1, white = false) {
  const g = group(p, x, y, z, -0.1)
  g.scale.setScalar(scale)
  lathe(g, white ? rim : amber, 0, 0, 0, [
    [0, 0],
    [0.037, 0],
    [0.04, 0.006],
    [0.04, 0.122],
    [0.037, 0.134],
    [0.011, 0.149],
    [0.011, 0.164],
  ])
  rod(g, label, 0, 0.068, 0, 0.0404, 0.066, 0.0404, 40)
  rod(g, night, 0, 0.163, 0, 0.017, 0.026)
  rod(g, brass, 0, 0.18, 0, 0.008, 0.016)
  box(g, night, 0.021, 0.192, 0, 0.073, 0.011, 0.022, 0.004)
  rod(g, night, 0.052, 0.187, 0, 0.006, 0.012)
  ao(g, 0, 0, 0, 0.118, 0.118)
}

export function dressBath(root: T.Group) {
  const shell = group(root),
    wall = group(root),
    tap = group(root)
  basinShell(shell)
  faucet(tap)
  // Large-format floor tiles and a removable slatted teak mat.
  box(shell, 0x897565, 0, 0.007, -1.085, 2.83, 0.012, 3.73)
  for (let i = -1; i <= 1; i++)
    for (let j = 0; j < 4; j++) box(shell, travertine, i * 0.944, 0.013, 0.331 - j * 0.935, 0.94, 0.01, 0.931)
  for (let i = -1; i <= 1; i += 2) box(shell, walnut, i * 0.345, 0.027, -0.823, 0.049, 0.018, 0.51)
  for (let i = -5; i <= 5; i++) box(shell, oak, 0, 0.047, -0.823 + i * 0.047, 1.104, 0.028, 0.039, 0.006)
  // Backlit stone alcove framed in ribbed walnut.
  box(wall, walnut, 0, 1.42, 0.768, 2.83, 2.84, 0.053)
  for (let i = -1; i <= 1; i++)
    for (let j = 0; j < 2; j++) box(wall, stone, i * 0.676, 0.701 + j * 1.404, 0.717, 0.674, 1.402, 0.044)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 9; i++)
      box(wall, oak, s * (1.052 + 0.042 * i), 1.405, 0.708, 0.024, 2.802, 0.085, 0.004)
    box(wall, glow, 1.022 * s, 1.436, 0.685, 0.014, 2.763, 0.021)
    box(wall, brass, 1.034 * s, 1.436, 0.671, 0.009, 2.763, 0.022)
  }
  box(wall, walnut, 0, 0.805, 0.627, 1.993, 0.054, 0.161, 0.012)
  box(wall, glow, 0, 0.777, 0.601, 1.937, 0.009, 0.066)
  box(wall, brass, 0, 0.798, 0.546, 1.934, 0.009, 0.003)
  for (let i = 0; i < 3; i++) bottle(wall, 0.852 - 0.104 * i, 0.833, 0.61, [0.96, 1.21, 0.83][i], i === 1)
  for (let i = 0; i < 2; i++) {
    const x = -0.878 + i * 0.132,
      y = 0.833,
      h = 0.15 - 0.044 * i
    rod(wall, amber, x, y + h / 2, 0.618, 0.054, h)
    rod(wall, glow, x, y + h, 0.618, 0.049, 0.003)
    rod(wall, night, x, y + h + 0.008, 0.618, 0.0014, 0.014)
    ball(wall, glow, x, y + h + 0.024, 0.618, 0.007, 0.016, 0.007)
  }
  const bench = group(wall, 1.167, 0.019, -0.11)
  for (const i of [-1, 1])
    for (const j of [-1, 1])
      link(bench, walnut, V(i * 0.172, 0, j * 0.234), V(i * 0.129, 0.415, j * 0.189), 0.018, 0.031)
  for (let i = -2; i <= 2; i++) box(bench, oak, i * 0.08, 0.423, 0, 0.074, 0.036, 0.557, 0.012)
  for (let j = 0; j < 3; j++) {
    const towel = group(bench, j === 2 ? 0 : j ? 0.084 : -0.084, j === 2 ? 0.661 : 0.518, 0)
    towel.rotation.x = PI / 2
    const m = j === 1 ? linen : cloth
    rod(towel, m, 0, 0, 0, 0.079, 0.401)
    for (const y of [-0.166, 0.166]) ring(towel, rim, 0, y, 0, 0.0787, 0.003)
    for (let i = 0; i < 5; i++) ring(towel, m, 0, -0.2, 0, 0.012 + i * 0.014, 0.006)
  }
  ao(shell, 1.16, 0.019, -0.11, 0.568, 0.74)

  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 2; j++)
      box(wall, travertine, -1.398, 0.704 + 1.409 * j, 0.325 - i * 0.934, 0.042, 1.406, 0.931)
  const vanity = group(wall, -1.361, 0, -2.215, PI / 2)
  cabinet(vanity, '悬浮浴室柜', 0, 0.55, 0.269, 1.019, 0.488, 0.536, { rows: 2, drawer: true, stock: 'bath' })
  box(vanity, stone, 0, 0.818, 0.272, 1.06, 0.046, 0.563, 0.008)
  box(vanity, glow, 0, 0.309, 0.456, 0.996, 0.009, 0.028)
  lathe(
    vanity,
    ceramic,
    0,
    0.841,
    0.317,
    [
      [0, 0],
      [0.201, 0],
      [0.286, 0.019],
      [0.339, 0.12],
      [0.334, 0.129],
      [0.316, 0.129],
      [0.266, 0.046],
      [0, 0.028],
    ],
    0.553,
  )
  rod(vanity, brass, 0, 0.872, 0.317, 0.031, 0.006)
  bottle(vanity, 0.424, 0.842, 0.283, 0.86)
  curve(
    vanity,
    brass,
    [
      [0, 0.843, 0.076],
      [0, 1.056, 0.076],
      [0, 1.115, 0.121],
      [0, 1.115, 0.235],
      [0, 1.09, 0.258],
    ],
    0.016,
  )
  rod(vanity, glow, 0, 1.677, 0.041, 0.479, 0.021, 0.479, 72).rotation.x = PI / 2
  ring(vanity, brass, 0, 1.677, 0.065, 0.452, 0.009).rotation.x = 0
  rod(vanity, paint(0xb7c4c7, 0.12, 0.85), 0, 1.677, 0.062, 0.452, 0.014, 0.452, 72).rotation.x = PI / 2
  // Heated towel rail on the opposite wall.
  box(wall, travertine, 1.388, 1.4, -0.417, 0.032, 2.797, 2.434)
  for (let i = -1; i <= 1; i += 2) {
    rod(wall, brass, 1.291, 1.27, -0.651 + 0.42 * i, 0.015, 0.968)
    for (let j = -1; j <= 1; j += 2)
      link(
        wall,
        brass,
        V(1.29, 1.27 + 0.427 * j, -0.651 + 0.42 * i),
        V(1.38, 1.27 + 0.427 * j, -0.651 + 0.42 * i),
        0.014,
      )
  }
  for (let j = -4; j <= 4; j++)
    link(wall, brass, V(1.29, 1.27 + 0.112 * j, -0.231), V(1.29, 1.27 + 0.112 * j, -1.071), 0.012)
  for (let i = 0; i < 2; i++) {
    box(wall, i ? cloth : linen, 1.258, 1.317, -0.852 + 0.41 * i, 0.033, 0.833, 0.349, 0.015)
    for (let j = 0; j < 3; j++)
      box(wall, rim, 1.241, 0.954 + 0.012 * j, -0.852 + 0.41 * i, 0.004, 0.006, 0.347)
  }
  // Continuous stone across the joints, with the veins aligned on adjacent panels.
  for (const g of [shell, wall])
    g.traverse((o) => {
      if (!(o instanceof T.Mesh) || (o.material !== stone && o.material !== travertine)) return
      const geo = (o.geometry = o.geometry.clone()),
        uv = geo.getAttribute('uv'),
        pos = geo.getAttribute('position')
      o.updateMatrix()
      for (let i = 0; i < pos.count; i++) {
        const v = V().fromBufferAttribute(pos, i).applyMatrix4(o.matrix)
        const u = g === shell || o.material === stone ? v.x : v.z
        uv.setXY(i, u * 0.58, (g === shell ? v.z : v.y) * 0.46)
      }
    })
  batch(wall)
  batch(shell)
  return { wall, tap }
}
