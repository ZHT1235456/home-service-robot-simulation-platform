import { cabinet } from './storage'
import * as T from 'three'
import {
  ao,
  ball,
  box,
  glow,
  gold,
  group,
  night,
  oak,
  paint,
  PI,
  ring,
  rng,
  rod,
  stone,
  walnut,
} from './form'
import { plant } from './inside'
import { home, garden, studio, villa } from './residence'

type Block = (name: string, x: number, z: number, w: number, d: number, h?: number) => unknown
type Wall = (x: number, z: number, w: number, d: number) => void
const bronze = paint(0x695241, 0.39, 0.58)
const mist = paint(0x98b7bb, 0.63, 0.09)
const glass = new T.MeshStandardMaterial({
  color: 0xb8e4e5,
  transparent: true,
  opacity: 0.094,
  roughness: 0.12,
  depthWrite: false,
})
const plaster = 0xf7f2ea

// Leave an actual opening through the ceiling, with a separate clerestory above.
export function gardenRoof(p: T.Group) {
  const roof = group(p)
  const slab = (x0: number, x1: number, z0: number, z1: number) =>
    box(roof, plaster, (x0 + x1) / 2, 2.999, (z0 + z1) / 2, x1 - x0, 0.088, z1 - z0, 0, false)
  slab(-7, 0.48, -5, 5)
  slab(1.76, home.right, -5, 5)
  slab(0.48, 1.76, -2.086, 5)
  const g = group(roof, 1.12, 0, -3.54)
  for (const sign of [-1, 1]) {
    box(g, bronze, sign * 0.65, 3.066, 0, 0.106, 0.45, 2.93)
    box(g, glow, sign * 0.588, 3.057, 0, 0.021, 0.068, 2.84)
    box(g, bronze, 0, 3.073, sign * 1.418, 1.262, 0.45, 0.076)
  }
  box(g, glass, 0, 3.271, 0, 1.285, 0.016, 2.852, 0, false)
  for (let j = -3; j <= 3; j++) box(g, bronze, 0, 3.249, 0.423 * j, 1.26, 0.049, 0.038)
  return roof
}
function winterGarden(p: T.Group, solid: Block) {
  const g = group(p, 1.12, 0, -3.54)
  solid('玻璃采光庭', 1.12, -3.54, 1.226, 2.855, 3)
  box(g, stone, 0, 0.089, 0, 1.219, 0.178, 2.841, 0.041)
  box(g, 0x59503d, 0, 0.183, 0, 1.157, 0.024, 2.736)
  for (const sign of [-1, 1]) {
    box(g, glass, sign * 0.586, 1.562, 0, 0.014, 2.733, 2.776, 0, false)
    box(g, walnut, sign * 0.572, 0.167, 0, 0.071, 0.139, 2.835, 0.01)
    box(g, glow, sign * 0.606, 0.131, 0, 0.011, 0.022, 2.806)
    for (const z of [-1.369, 0, 1.363]) box(g, bronze, sign * 0.58, 1.565, z, 0.043, 2.884, 0.046)
  }
  box(g, glass, 0, 1.569, 1.39, 1.146, 2.756, 0.017, 0, false)
  box(g, walnut, 0, 0.167, 1.379, 1.181, 0.139, 0.079)
  box(g, glow, 0, 0.131, 1.414, 1.181, 0.022, 0.011)
  box(g, 0xcac2ac, 0, 1.54, -1.363, 1.17, 2.841, 0.038)
  const r = rng(553)
  const rocks = [0xaaa698, 0x5d5e55, 0x7c796d, 0xbcb7a4, 0xcfc7ad]
  for (let i = 0; i < 84; i++) {
    const x = (r() - 0.5) * 1.055,
      z = (r() - 0.5) * 2.57,
      radius = 0.046 + r() * 0.081
    const stone = ball(g, rocks[i % 5], x, 0.197, z, radius, radius * (0.33 + r() * 0.22), radius * 0.74)
    stone.rotation.y = PI * r()
  }
  for (const [x, z, h] of [
    [-0.27, 0.801, 0.23],
    [0.127, 0.921, 0.123],
    [0.25, -0.683, 0.288],
  ]) {
    const rock = ball(g, 0x70695c, x, 0.192, z, 0.213, h, 0.252)
    rock.rotation.z = 0.33
    ao(g, x, 0.212, z, 0.569, 0.617)
  }
  plant(g, -0.03, 0.181, -0.211, 1.09, 'maple', true)
  plant(g, 0.241, 0.194, 0.672, 0.466, 'fern', true)
  plant(g, -0.245, 0.184, -0.871, 0.513, 'fern', true)
  for (let j = 0; j < 6; j++) {
    const x = 1.12 + (j - 2.5) * 0.244
    box(p, walnut, x, 2.834, -1.26, 0.067, 0.232, 1.775, 0.007)
    if (j === 0 || j === 5) box(p, glow, x, 2.713, -1.26, 0.036, 0.016, 1.717)
  }
}
function islandBar(p: T.Group, solid: Block) {
  // Narrow end of the kitchen island leaves a continuous route to the terrace.
  const g = group(p, -3.298, 0, -2.646)
  solid('备餐岛台', -3.298, -2.646, 0.792, 2.516, 0.975)
  ao(g, 0, 0.008, 0, 1.353, 3.266)
  box(g, night, 0, 0.095, 0, 0.625, 0.19, 2.304, 0.02)
  cabinet(g, '岛台西柜', -0.186, 0.555, 0, 2.334, 0.718, 0.37, { angle: -PI / 2, columns: 5 })
  // The chair opposite the centre bay needs a knee recess, not a drawer.
  for (const side of [-1, 1]) {
    cabinet(g, '岛台东柜', 0.186, 0.555, 0.791 * side, 0.752, 0.718, 0.37, {
      angle: PI / 2,
      columns: 2,
      drawer: true,
      rows: 2,
    })
  }
  box(g, walnut, 0.016, 0.555, 0, 0.027, 0.718, 0.828)
  box(g, bronze, 0.198, 0.276, 0, 0.027, 0.038, 0.825, 0.011)
  box(g, stone, 0, 0.944, 0, 0.792, 0.062, 2.516, 0.016)
  for (const sign of [-1, 1]) {
    box(g, stone, 0, 0.474, sign * 1.226, 0.788, 0.948, 0.06, 0.012)
    box(g, glow, sign * 0.359, 0.113, 0, 0.022, 0.016, 2.366)
  }
  box(g, walnut, 0, 0.99, -0.472, 0.496, 0.036, 0.893, 0.016)
  for (let j = 0; j < 3; j++) {
    const x = 0.119 * (j % 2 ? 1 : -1),
      z = -0.719 + j * 0.226
    rod(g, 0xe9ded2, x, 1.061, z, 0.069, 0.117, 0.077)
    rod(g, 0x5e3931, x, 1.119, z, 0.071, 0.005)
    ring(g, gold, x, 1.123, z, 0.074, 0.003)
  }
  for (const z of [-0.92, 0.92]) rod(g, bronze, 0, 2.512, z, 0.009, 1.004)
  box(g, bronze, 0, 2.033, 0, 0.117, 0.109, 2.111, 0.043)
  box(g, glow, 0, 1.974, 0, 0.074, 0.025, 2.032, 0.011)
  // A built-in screen behind the sofa lines the second-floor edge.
  for (let j = 0; j < 7; j++) {
    const x = 0.695 + j * 0.103
    box(p, walnut, x, 3.098, -4.708, 0.046, 6.167, 0.18, 0.007)
    if (j === 0 || j === 6) box(p, glow, x, 3.098, -4.611, 0.021, 6.101, 0.011)
  }
}
export function architecturalFeatures(p: T.Group, solid: Block, wall: Wall) {
  if (garden) {
    winterGarden(p, solid)
    // An open library and piano form one gallery, without a row of doors.
    for (const side of [-1, 1]) {
      const x = 8.274 + side * 1.273
      box(p, walnut, x, 1.435, 1.107, 0.123, 2.87, 0.282, 0.014)
      box(p, gold, x, 1.21, 0.962, 0.022, 2.391, 0.013)
    }
    return
  }
  if (villa) {
    islandBar(p, solid)
    return
  }
  if (studio) {
    wall(-3.265, -3.101, 0.116, 3.742)
    wall(0.071, -3.101, 0.114, 3.742)
    wall(-3.046, -1.23, 0.47, 0.131)
    wall(-0.79, -1.23, 1.72, 0.131)
    // The opposite wall now takes a floor-to-ceiling pantry and built-in oven.
    const bank = group(p, -6.608, 0, -3.213, PI / 2)
    solid('烤箱高柜', -6.608, -3.213, 0.649, 1.818, 2.688)
    cabinet(bank, '烤箱高柜下层', 0, 0.402, 0.014, 1.806, 0.763, 0.597, {
      columns: 3,
      front: mist,
      drawer: true,
      stock: 'jars',
    })
    cabinet(bank, '烤箱高柜上层', 0, 2.234, 0.014, 1.806, 0.899, 0.597, { columns: 3, front: mist })
    for (const s of [-1, 1])
      cabinet(bank, '烤箱侧柜', s * 0.602, 1.284, 0.014, 0.602, 1, 0.597, { front: mist, reverse: s === 1 })
    cabinet(bank, '嵌入式烤箱', 0, 1.164, 0.014, 0.602, 0.76, 0.597, { front: night, stock: 'oven' })
    box(bank, night, 0, 1.664, 0.014, 0.601, 0.239, 0.596, 0.007)
    for (const s of [-1, 1]) rod(bank, bronze, s * 0.185, 1.659, 0.324, 0.039, 0.033).rotation.x = PI / 2
    box(bank, glow, 0, 1.655, 0.314, 0.093, 0.016, 0.008)
    // A continuous ceiling track and the tiled runner lead from kitchen to banquette.
    box(p, 0xd4cabe, -5.303, 0.002, -1.671, 3.23, 0.004, 6.412, 0, false)
    for (const x of [-6.798, -3.817]) {
      box(p, bronze, x, 0.005, -1.66, 0.014, 0.004, 6.424)
      box(p, mist, x, 2.843, 0.875, 0.094, 0.216, 7.73)
      box(p, glow, x, 2.727, 0.875, 0.046, 0.019, 7.71)
    }
    const g = group(p, -5.306, 0, 1.107)
    box(g, mist, 0, 2.754, 0, 3.244, 0.417, 0.23, 0.039)
    box(g, glow, 0, 2.541, 0.016, 3.121, 0.013, 0.082)
    for (const s of [-1, 1]) box(g, mist, 1.572 * s, 1.326, 0, 0.092, 2.652, 0.218, 0.038)
    return
  }
  // Ribbed glazing makes a semi-enclosed cooking room in the west-entry apartment.
  const g = group(p, -3.187, 0, -3.781)
  solid('长虹玻璃隔断', -3.187, -3.781, 0.143, 2.289, 2.942)
  box(g, oak, 0, 0.448, 0, 0.137, 0.896, 2.289, 0.012)
  box(g, glass, 0, 1.863, 0, 0.028, 1.93, 2.231, 0, false)
  for (let j = -1; j <= 1; j++) box(g, walnut, 0, 1.451, 1.119 * j, 0.119, 2.902, 0.052)
  for (let i = 0; i < 35; i++) box(g, glass, 0, 1.884, -1.065 + i * 0.063, 0.053, 1.905, 0.018, 0, false)
  for (const y of [0.874, 2.818]) box(g, walnut, 0, y, 0, 0.14, 0.087, 2.284)
  box(p, oak, -3.187, 2.829, -2.744, 0.149, 0.249, 4.324)
  box(p, glow, -3.187, 2.698, -2.744, 0.071, 0.013, 4.328)
}
