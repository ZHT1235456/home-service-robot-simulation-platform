import * as T from 'three'
import {
  V,
  PI,
  group,
  box,
  rod,
  ball,
  ring,
  lathe,
  mesh,
  batch,
  paint,
  surf,
  rng,
  oak,
  walnut,
  gold,
  glow,
  ao,
  type Mat,
} from './form'
import { buildCompanion } from './companions'
import { bowlWater } from './pet-water'
import type { Refill } from './bowl-flow'
import { station } from './pet-layout'

// All measurements are in metres in the local frame of the west wall.
const cream = 0xf4e5ca,
  clay = 0xbd6440,
  ink = 0x393837
function outline(w: number, d: number, r: number) {
  const a = w / 2,
    b = d / 2
  const q = new T.Shape()
  q.moveTo(a - r, b)
  q.lineTo(-a + r, b)
  q.absarc(-a + r, b - r, r, PI / 2, PI, false)
  q.lineTo(-a, -b + r)
  q.absarc(-a + r, -b + r, r, PI, PI * 1.5, false)
  q.lineTo(a - r, -b)
  q.absarc(a - r, -b + r, r, PI * 1.5, 2 * PI, false)
  q.lineTo(a, b - r)
  q.absarc(a - r, b - r, r, 0, PI / 2, false)
  q.closePath()
  return q
}
function pad(
  p: T.Group,
  mat: Mat,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  r: number,
  cut = 0,
) {
  const shape = outline(w, d, r)
  if (cut) shape.holes.push(outline(w - 2 * cut, d - 2 * cut, r - cut))
  const profile = new T.ExtrudeGeometry(shape, { depth: h, curveSegments: 7, bevelEnabled: false })
  const part = mesh(p, mat, profile, x, y, z)
  part.rotation.x = -PI / 2
  return part
}
function tube(p: T.Group, mat: Mat, points: T.Vector3[], r: number, closed = false) {
  return mesh(
    p,
    mat,
    new T.TubeGeometry(new T.CatmullRomCurve3(points, closed), Math.max(28, points.length * 2), r, 8, closed),
  )
}
function paw(p: T.Group, mat: Mat, x: number, y: number, z: number, size: number) {
  const o = group(p, x, y, z)
  o.scale.setScalar(size)
  ball(o, mat, 0, -0.2, 0, 0.48, 0.42, 0.11)
  for (const i of [-1, 1]) {
    ball(o, mat, 0.28 * i, -0.304, 0, 0.316, 0.278, 0.111)
    ball(o, mat, 0.233 * i, 0.504, 0, 0.186, 0.259, 0.104).rotation.z = -i * 0.136
    ball(o, mat, 0.642 * i, 0.22, 0, 0.171, 0.239, 0.098).rotation.z = -i * 0.429
  }
}

function dogBed(p: T.Group) {
  const bed = group(p, -0.341, 0, 0.008)
  const canvas = surf('#c58358'),
    cushion = surf('#ffe2bc'),
    piping = surf('#91502c')
  ao(bed, 0, 0, 0.01, 0.836, 0.778, 0.74)
  pad(bed, piping, 0, 0.001, 0, 0.575, 0.547, 0.018, 0.12)
  pad(bed, canvas, 0, 0.014, 0, 0.59, 0.557, 0.042, 0.128)
  pad(bed, cushion, 0, 0.045, 0, 0.524, 0.489, 0.029, 0.108)
  // A wraparound upholstered bolster, with a cut-down centre at the front.
  const contour = outline(0.485, 0.458, 0.112).getSpacedPoints(144).slice(0, -1)
  const hem: T.Vector3[] = [],
    welt: T.Vector3[] = []
  const pos: number[] = [],
    uv: number[] = [],
    indices: number[] = []
  const rings = 24,
    n = contour.length
  for (let j = 0; j <= n; j++) {
    const k = j % n,
      a = contour[k],
      prev = contour[(k + n - 1) % n],
      next = contour[(k + 1) % n]
    const dir = next.clone().sub(prev).normalize()
    const front =
      T.MathUtils.smoothstep(a.y, 0.103, 0.228) * (1 - T.MathUtils.smoothstep(Math.abs(a.x), 0.09, 0.221))
    const h = 0.075 - 0.037 * front - 0.014 * T.MathUtils.smoothstep(a.y, -0.21, 0.171)
    const y = 0.035 + h
    const width = 0.052 - 0.02 * front
    const rim = (dx: number, dy: number) => V(a.x + dir.y * dx, y + dy, a.y - dir.x * dx)
    if (j < n) {
      hem.push(rim(width, 0.002))
      welt.push(rim(0.009, h * 0.988))
    }
    for (let i = 0; i <= rings; i++) {
      const angle = (i * 2 * PI) / rings
      const point = rim(width * Math.cos(angle), h * Math.sin(angle))
      pos.push(point.x, point.y, point.z)
      uv.push((4 * j) / n, i / rings)
      if (i && j) {
        const v = j * (rings + 1) + i
        indices.push(v - rings - 2, v, v - 1, v - rings - 2, v - rings - 1, v)
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  mesh(bed, canvas, g)
  tube(bed, piping, hem, 0.0025, true)
  tube(bed, cushion, welt, 0.0028, true)
  box(bed, piping, -0.024, 0.052, 0.275, 0.088, 0.049, 0.011, 0.005)
  paw(bed, cream, -0.024, 0.052, 0.282, 0.023)
  // A soft play ball with a continuous curved seam.
  const toy = group(bed, -0.154, 0.118, 0.129, -0.45)
  const terry = surf('#608994')
  ball(toy, terry, 0, 0, 0, 0.044)
  const seam = Array.from({ length: 64 }, (_, i) => {
    const t = (i * PI) / 32,
      phi = 0.695 * Math.cos(2 * t)
    return V(Math.cos(t) * Math.cos(phi), Math.sin(phi), Math.sin(t) * Math.cos(phi)).multiplyScalar(0.044)
  })
  tube(toy, cream, seam, 0.0018, true)
  toy.rotation.z = 0.45
  ao(bed, -0.154, 0.073, 0.129, 0.117, 0.097, 0.84)
}

function walkingGear(p: T.Group) {
  const mount = group(p, 0, 0, -0.339)
  const leather = surf('#36606b'),
    strap = surf('#b2663e')
  // Flush fixings, a small rounded peg rail, a coiled lead and its swivel clip.
  const rail = group(mount, 0.272, 0.777, 0.014)
  pad(rail, oak, 0, 0, 0, 0.688, 0.143, 0.033, 0.068).rotation.x = 0
  for (const u of [-0.298, 0.298]) {
    rod(rail, gold, u, 0, 0.036, 0.01, 0.006).rotation.x = PI / 2
    box(rail, ink, u, 0, 0.039, 0.011, 0.002, 0.001)
  }
  for (const u of [-0.167, 0.044, 0.211]) {
    rod(rail, gold, u, 0, 0.064, 0.012, 0.077).rotation.x = PI / 2
    rod(rail, walnut, u, 0, 0.109, 0.024, 0.021).rotation.x = PI / 2
    rod(rail, gold, u, 0, 0.122, 0.009, 0.005).rotation.x = PI / 2
  }
  const u = 0.044
  for (let i = 0; i < 3; i++) {
    const a = -0.018 * i,
      z = 0.061 + i * 0.012,
      dy = -0.041 * i
    const lead = [
      V(u, 0.018, z),
      V(u - 0.024, -0.02, z),
      V(u - 0.032 + a, -0.195, z),
      V(u - 0.042 + a, -0.317 + dy, z),
      V(u - 0.019 + a, -0.345 + dy, z),
      V(u + 0.017 + a, -0.337 + dy, z),
      V(u + 0.035 + a, -0.251, z),
      V(u + 0.025, -0.066, z),
    ]
    tube(rail, leather, lead, 0.0074, true)
  }
  tube(
    rail,
    leather,
    [
      V(u, 0.014, 0.083),
      V(u + 0.031, -0.071, 0.082),
      V(u + 0.071, -0.211, 0.094),
      V(u + 0.055, -0.348, 0.096),
    ],
    0.008,
  )
  box(rail, strap, u + 0.055, -0.342, 0.096, 0.025, 0.048, 0.021, 0.005)
  ball(rail, gold, u + 0.055, -0.345, 0.108, 0.004)
  rod(rail, gold, u + 0.055, -0.379, 0.096, 0.008, 0.038)
  ring(rail, gold, u + 0.057, -0.405, 0.096, 0.016, 0.0038).rotation.x = 0
  // Folded collar and engraved tag on a second peg.
  for (const [off, r] of [
    [0, 0.08],
    [0.011, 0.071],
  ]) {
    const collar = mesh(rail, strap, new T.TorusGeometry(r, 0.009, 10, 48), 0.211, -0.057, 0.07 + off)
    collar.scale.y = 1.16
  }
  box(rail, gold, 0.188, -0.144, 0.083, 0.04, 0.023, 0.024, 0.004)
  ring(rail, gold, 0.209, -0.169, 0.088, 0.012, 0.002).rotation.x = 0
  rod(rail, gold, 0.21, -0.197, 0.088, 0.023, 0.005, 0.023, 40).rotation.x = PI / 2
  paw(rail, walnut, 0.21, -0.197, 0.093, 0.015)
  const badge = group(rail, -0.166, -0.094, 0.069)
  tube(
    badge,
    strap,
    [V(-0.013, -0.003, 0), V(-0.015, 0.065, 0), V(0, 0.109, 0), V(0.015, 0.065, 0), V(0.013, -0.003, 0)],
    0.004,
  )
  box(badge, leather, 0, -0.048, 0, 0.133, 0.109, 0.066, 0.028)
  box(badge, strap, 0, -0.017, 0.032, 0.118, 0.014, 0.008, 0.003)
  paw(badge, cream, 0, -0.06, 0.035, 0.032)
}

function feedingArea(p: T.Group, steel: T.Material) {
  const { bowlX: x, bowlZ: z, profile } = station
  const { bottom, fullDepth, baseRadius, radiusAt, spout, jetZ } = profile
  const edge = radiusAt(fullDepth)
  const mat = group(p, 0.296, 0, 0.009)
  // A moulded lip and recessed channels collect splashes around the two sockets.
  ao(mat, 0, 0, 0, 0.905, 0.743, 0.57)
  pad(mat, 0x713d2b, 0, 0.001, 0, 0.682, 0.549, 0.009, 0.082)
  pad(mat, clay, 0, 0.01, 0, 0.682, 0.549, 0.008, 0.082)
  pad(mat, 0xb25934, 0, 0.018, 0, 0.681, 0.548, 0.012, 0.082, 0.011)
  pad(mat, 0xe18a55, 0, 0.03, 0, 0.679, 0.546, 0.002, 0.081, 0.007)
  pad(mat, 0x944725, 0, 0.018, 0, 0.64, 0.502, 0.001, 0.067, 0.006)
  for (let j = -12; j <= 12; j++) box(mat, 0xd57d50, j * 0.022, 0.019, 0.011, 0.005, 0.003, 0.41, 0.0015)
  const bowl = group(p, x, 0, z)
  rod(bowl, ink, 0, 0.028, 0, 0.168, 0.015, 0.164, 72)
  ring(bowl, clay, 0, 0.035, 0, 0.16, 0.0045)
  lathe(bowl, steel, 0, 0, 0, [
    [0, 0.033],
    [0.155, 0.033],
    [0.164, 0.043],
    [0.16, 0.088],
    [0.164, 0.109],
    [0.163, 0.115],
    [edge + 0.001, 0.115],
    [edge, bottom + fullDepth],
    [baseRadius, bottom],
    [0, bottom],
  ])
  ring(bowl, steel, 0, 0.114, 0, 0.161, 0.0044)
  ring(bowl, 0x958e81, 0, 0.044, 0, 0.164, 0.0018)
  // The raised islands of the removable slow-feed insert form separate channels.
  const dish = group(p, 0.462, 0, 0.071)
  const insert = paint(0xdb8458, 0.54, 0)
  rod(dish, ink, 0, 0.028, 0, 0.144, 0.015, 0.139, 64)
  lathe(dish, cream, 0, 0, 0, [
    [0, 0.033],
    [0.135, 0.033],
    [0.144, 0.041],
    [0.137, 0.096],
    [0.133, 0.102],
    [0.124, 0.1],
    [0.119, 0.05],
    [0, 0.05],
  ])
  ring(dish, steel, 0, 0.099, 0, 0.131, 0.0039)
  rod(dish, insert, 0, 0.052, 0, 0.119, 0.008, 0.119, 64)
  const pellets = group(dish)
  const random = rng(869)
  for (let j = 0; j < 5; j++) {
    const lane = group(dish, 0, 0, 0, (2 * PI * j) / 5)
    const ridge = [
      V(0.005, 0.057, 0.031),
      V(-0.017, 0.057, 0.055),
      V(-0.02, 0.057, 0.08),
      V(-0.005, 0.057, 0.098),
    ]
    tube(lane, insert, ridge, 0.013)
    for (const end of [ridge[0], ridge[3]]) ball(lane, insert, end.x, end.y, end.z, 0.013)
    for (let k = 0; k < 4; k++) {
      const a = (2 * PI * j) / 5 + 0.36 + (random() - 0.5) * 0.36,
        d = 0.048 + 0.018 * k + 0.003 * random()
      // Staged by the household. The robot controls the water valve only.
      const pellet = rod(
        pellets,
        k % 3 ? 0x814628 : 0xa66334,
        d * Math.sin(a),
        0.061,
        d * Math.cos(a),
        0.0074,
        0.01,
        0.006,
        7,
      )
      pellet.rotation.y = random() * PI
    }
  }
  ball(dish, insert, 0, 0.056, 0, 0.014, 0.019, 0.014)
  // Low rear manifold leaves the entire front of the drinking bowl free.
  const tap = group(p, x, 0, z + jetZ)
  const back = -0.179
  box(tap, cream, 0, 0.158, back, 0.163, 0.276, 0.104, 0.041)
  box(tap, walnut, 0, 0.286, back, 0.149, 0.033, 0.099, 0.015)
  box(tap, ink, 0.036, 0.17, back + 0.05, 0.047, 0.178, 0.016, 0.008)
  for (let i = 0; i <= 4; i++) box(tap, cream, 0.048, 0.104 + i * 0.033, back + 0.059, 0.011, 0.0015, 0.002)
  tube(
    tap,
    gold,
    [
      V(0, 0.284, back),
      V(0, 0.327, back + 0.014),
      V(0, 0.342, back + 0.073),
      V(0, 0.335, -0.034),
      V(0, 0.3, -0.004),
      V(0, spout + 0.018, 0),
    ],
    0.013,
  )
  rod(tap, gold, 0, spout + 0.021, 0, 0.022, 0.042, 0.021, 40)
  ring(tap, steel, 0, spout + 0.009, 0, 0.022, 0.0017)
  rod(tap, ink, 0, spout + 0.001, 0, 0.015, 0.002)
  ring(tap, steel, 0, spout, 0, 0.012, 0.001)
  return { x: x + 0.026, z: z + jetZ + back + 0.059 }
}

export function dogCorner(root: T.Group) {
  root.name = '柯基生活区'
  const base = group(root)
  const steel = paint(0xcad1d3, 0.228, 0.83)
  dogBed(base)
  walkingGear(base)
  const dial = feedingArea(base, steel)
  batch(base)
  const gauge = box(root, glow, dial.x, 0.17, dial.z, 0.011, 0.1, 0.003, 0, false)
  gauge.name = 'dogWaterGauge'
  const animate = buildCompanion(root)
  const water = bowlWater(root, station.bowlX, station.bowlZ, station.profile)
  return (time: number, level: number, on: boolean, cycle?: Refill, mode = 0) => {
    water(time, level, on, cycle, mode)
    gauge.scale.y = 0.002 + 0.132 * level
    gauge.position.y = 0.104 + 0.066 * level
    animate(time, on)
  }
}
