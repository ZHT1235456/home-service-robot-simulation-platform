import * as T from 'three'
import { group, V, mesh, box, paint, stone, PI, night, ring, rod, curve, link, gold } from './form'

// All heights, including the actual top of the removable grate, are shared with Rapier.
export const sink = {
  x: -4.588,
  z: -4.545,
  halfX: 0.374,
  halfZ: 0.222,
  rim: 0.897,
  floor: 0.726,
  drain: -0.203,
  tap: -0.187,
  rackX: 0.077,
  rackZ: 0.038,
  rackY: 0.814,
  radius: 0.005,
  halfLength: 0.159,
}
export const bars = Array.from({ length: 13 }, (_, i) => sink.rackX + (i - 6) * 0.026)
export const dishReturn = [sink.x + sink.rackX, sink.rackY, sink.z + sink.rackZ]
export const cupReturn = [-4.022, sink.rim, -4.385]

// Leave the aperture entirely open. The four cut edges continue down to the basin floor.
export function counterParts(
  add: (x: number, y: number, z: number, w: number, h: number, d: number) => void,
) {
  const { x, z, halfX: a, halfZ: b, rim, floor } = sink
  function section(x1: number, x2: number, z1: number, z2: number) {
    add((x1 + x2) / 2, rim - 0.034, (z1 + z2) / 2, x2 - x1, 0.068, z2 - z1)
  }
  section(-6.803, x - a, -4.919, -4.189)
  section(x + a, -3.481, -4.919, -4.189)
  section(x - a, x + a, -4.919, z - b)
  section(x - a, x + a, z + b, -4.189)
  add(x, floor - 0.007, z, a * 2, 0.014, b * 2)
  for (const s of [-1, 1]) {
    add(x + s * (a - 0.006), (rim + floor) / 2, z, 0.012, rim - floor, b * 2)
    add(x, (rim + floor) / 2, z + s * (b - 0.006), a * 2, rim - floor, 0.012)
  }
}
export function inBowl(x: number, z: number, w = 0, d = 0) {
  return (
    Math.abs(x - sink.x) + w / 2 <= sink.halfX - 0.026 && Math.abs(z - sink.z) + d / 2 <= sink.halfZ - 0.026
  )
}
export function overRack(x: number, z: number, w = 0, d = 0) {
  return (
    Math.abs(x - dishReturn[0]) + w / 2 <= 0.154 &&
    Math.abs(z - dishReturn[2]) + d / 2 <= sink.halfLength - 0.005
  )
}
export function cutsSink(x: number, z: number, w: number, d: number) {
  return (
    Math.abs(x - sink.x) < sink.halfX + w / 2 + 0.016 && Math.abs(z - sink.z) < sink.halfZ + d / 2 + 0.016
  )
}

function outline(a: number, b: number, r: number) {
  const path = new T.Shape()
  path
    .moveTo(-a + r, -b)
    .lineTo(a - r, -b)
    .absarc(a - r, -b + r, r, -PI / 2, 0, false)
    .lineTo(a, b - r)
    .absarc(a - r, b - r, r, 0, PI / 2, false)
    .lineTo(-a + r, b)
    .absarc(-a + r, b - r, r, PI / 2, PI, false)
    .lineTo(-a, -b + r)
    .absarc(-a + r, -b + r, r, PI, 1.5 * PI, false)
    .closePath()
  return path
}
export function buildSink(kitchen: T.Group) {
  const {
    x,
    z,
    halfX: a,
    halfZ: b,
    rim,
    floor,
    rackX: u,
    rackZ: v,
    rackY: h,
    radius: r,
    halfLength: l,
  } = sink
  const g = group(kitchen, x, 0, z)
  const brushed = paint(0x9da6a7, 0.29, 0.46),
    bright = paint(0xd4dcdb, 0.215, 0.53)
  const gunmetal = paint(0x414646, 0.29, 0.54),
    rubber = paint(0x4a514f, 0.82)
  const slab = new T.Shape()
  slab.moveTo(-2.212, -0.353).lineTo(1.104, -0.353).lineTo(1.104, 0.371).lineTo(-2.212, 0.371).closePath()
  slab.holes.push(outline(a, b, 0.049))
  const top = mesh(
    g,
    stone,
    new T.ExtrudeGeometry(slab, { depth: 0.068, bevelSegments: 3, bevelThickness: 0.003, bevelSize: 0.003 }),
    0,
    rim - 0.071,
    0,
  )
  top.rotation.x = -PI / 2
  top.userData.visualOnly = true
  box(kitchen, stone, -5.142, 0.999, -4.879, 3.323, 0.207, 0.052)
  // Rounded rolled lip, narrow satin reveal and a filleted bottom. Same section count in every ring.
  const xyz: number[] = [],
    tex: number[] = [],
    index: number[] = []
  const profile = [
    [0.013, rim + 0.001],
    [0.011, rim + 0.004],
    [-0.002, rim + 0.004],
    [-0.01, rim - 0.002],
    [-0.012, rim - 0.012],
    [-0.014, floor + 0.028],
    [-0.018, floor + 0.014],
    [-0.027, floor + 0.005],
    [-0.042, floor + 0.0003],
  ]
  for (const [i, [inset, y]] of profile.entries()) {
    const row = outline(a + inset, b + inset, 0.049 + inset * 0.5)
      .getPoints(9)
      .slice(0, -1)
    const n = row.length
    row.forEach(({ x, y: z }, j) => {
      xyz.push(x, y, z)
      tex.push(x, z)
      if (i) {
        const k = i * n + j,
          m = i * n + ((j + 1) % n)
        index.push(k - n, k, m - n, m - n, k, m)
      }
    })
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(tex, 2))
  geo.setIndex(index)
  geo.computeVertexNormals()
  brushed.side = T.DoubleSide
  mesh(g, brushed, geo, 0, 0, 0).userData.visualOnly = true
  box(g, brushed, 0, floor - 0.005, 0, 2 * a - 0.038, 0.01, 2 * b - 0.038, 0.004)
  const drain = group(g, sink.drain, floor, 0)
  rod(drain, gunmetal, 0, 0.0015, 0, 0.052, 0.003, 0.052, 48)
  ring(drain, bright, 0, 0.003, 0, 0.0495, 0.003)
  rod(drain, bright, 0, 0.003, 0, 0.041, 0.002, 0.041, 48)
  rod(drain, gunmetal, 0, 0.005, 0, 0.008, 0.003)
  for (let j = 0; j < 14; j++) {
    const p = group(drain, 0, 0, 0, (j * PI) / 7)
    box(p, night, 0, 0.004, 0.026, 0.006, 0.0015, 0.018, 0.0007)
  }
  box(g, gunmetal, sink.tap, 0.855, -b + 0.015, 0.083, 0.012, 0.004, 0.002)
  // Two footed rails support individual steel rods. A dish rests below the stone rim.
  for (const sign of [-1, 1]) {
    const zz = v + sign * (l - 0.016)
    box(g, rubber, u, h - 0.017, zz, 0.346, 0.014, 0.021, 0.006)
    for (const side of [-1, 1]) {
      const xx = u + side * 0.147
      rod(g, gunmetal, xx, (h - 0.017 + floor) / 2, zz, 0.009, h - 0.017 - floor)
      rod(g, rubber, xx, floor + 0.005, zz, 0.014, 0.01)
    }
    const edge = v + sign * 0.152
    curve(
      g,
      bright,
      [
        [u - 0.12, h - 0.003, edge],
        [u - 0.104, h + 0.018, edge],
        [u + 0.104, h + 0.018, edge],
        [u + 0.12, h - 0.003, edge],
      ],
      0.004,
    )
  }
  for (const xx of bars) link(g, bright, V(xx, h - r, v - l), V(xx, h - r, v + l), r)
  const faucet = group(g, sink.tap, rim, -0.267)
  rod(faucet, gunmetal, 0, 0.047, 0, 0.032, 0.094)
  ring(faucet, gold, 0, 0.088, 0, 0.031, 0.0024)
  rod(faucet, bright, 0, 0.177, 0, 0.019, 0.168, 0.019, 48)
  rod(faucet, gunmetal, 0, 0.261, 0, 0.022, 0.019, 0.022, 48)
  ring(faucet, gold, 0, 0.254, 0, 0.0216, 0.0013)
  curve(
    faucet,
    gunmetal,
    [
      [0, 0.259, 0],
      [0, 0.289, 0.002],
      [0, 0.364, 0.035],
      [0, 0.39, 0.136],
      [0, 0.353, 0.228],
      [0, 0.291, 0.247],
    ],
    0.019,
  )
  rod(faucet, gunmetal, 0, 0.26, 0.247, 0.024, 0.071)
  ring(faucet, gold, 0, 0.24, 0.247, 0.0235, 0.0017)
  rod(faucet, night, 0, 0.223, 0.247, 0.018, 0.006)
  link(faucet, gunmetal, V(0.018, 0.061, 0), V(0.061, 0.061, 0), 0.017)
  link(faucet, gunmetal, V(0.061, 0.06, 0), V(0.061, 0.16, 0.031), 0.008)
}
