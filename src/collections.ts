import { diffuser } from './power'
import { cabinet } from './storage'
import { conifer } from './conifers'
import * as T from 'three'
import { steel } from './form'
import {
  ao,
  box,
  piping,
  ball,
  cloth,
  group,
  gold,
  glow,
  terra,
  rod,
  sage,
  night,
  stone,
  ring,
  linen,
  oak,
  walnut,
  PI,
  rng,
  mesh,
  unlit,
} from './form'
import { fabric } from './softgoods'
import { garden, studio } from './residence'
import { books, pendant, vase } from './inside'
type Block = (name: string, x: number, z: number, w: number, d: number, h?: number) => unknown

// Modules sit along an arc and face the bay. Separate pads, backs and seams remain visible in silhouette.
export function crescent(p: T.Group) {
  ao(p, 0, 0.002, 0, 1.91, 3.485)
  for (let i = -2; i <= 2; i++) {
    const a = i * 0.243
    const g = group(p, 2.18 * (1 - Math.cos(a)) - 0.122, 0, 2.18 * Math.sin(a), PI / 2 + a)
    box(g, oak, 0, 0.104, 0, 0.563, 0.18, 0.87, 0.084)
    box(g, sage, 0, 0.248, 0, 0.604, 0.257, 1.034, 0.127)
    box(g, linen, 0, 0.424, 0.043, 0.578, 0.226, 0.904, 0.108)
    piping(g, 0, 0.424, 0.043, 0.578, 0.904, 0.108)
    box(g, sage, 0, 0.571, -0.365, 0.678, 0.751, 0.286, 0.141).rotation.x = -0.139
    box(g, linen, 0, 0.643, -0.208, 0.596, 0.552, 0.22, 0.11).rotation.x = -0.182
    if (i !== 0 && Math.abs(i) === 2) {
      box(g, sage, -Math.sign(i) * 0.179, 0.514, 0.069, 0.204, 0.359, 0.94, 0.095)
      const pillow = fabric(g, 'Cushion', i < 0 ? terra : cloth, 0, 0.699, 0.064, 0.502, 0.505, 0.223)
      pillow.rotation.set(-0.32, 0, -i * 0.162)
    }
  }
}
export function sectional(p: T.Group) {
  ao(p, 0, 0, 0, 4.775, 1.705)
  box(p, walnut, 0, 0.142, 0, 3.817, 0.192, 1.063, 0.073)
  box(p, sage, 0, 0.289, 0, 3.707, 0.214, 1.08, 0.083)
  box(p, sage, 0, 0.645, -0.429, 3.786, 0.677, 0.263, 0.101)
  for (const i of [-1, 0, 1]) {
    const x = 1.14 * i
    box(p, sage, x, 0.419, 0.104, 1.12, 0.212, 0.885, 0.083)
    piping(p, x, 0.419, 0.104, 1.12, 0.885, 0.083)
    box(p, sage, x, 0.755, -0.222, 1.126, 0.603, 0.28, 0.118).rotation.x = -0.169
    const a = fabric(p, 'Cushion', i === 0 ? terra : linen, x - 0.173, 0.728, 0.121, 0.626, 0.523, 0.307)
    a.rotation.set(-0.23, i * 0.423, 0.243 * i)
  }
  for (const side of [-1, 1]) {
    box(p, walnut, 1.835 * side, 0.391, 0.012, 0.24, 0.546, 1.072, 0.035)
    box(p, sage, 1.835 * side, 0.655, 0.012, 0.241, 0.109, 1.054, 0.046)
  }
}
export function chaise(p: T.Group, solid: Block) {
  const x = 2.368,
    z = -3.015
  box(p, walnut, x, 0.163, z, 1.126, 0.233, 0.995, 0.06)
  box(p, sage, x, 0.296, z, 1.132, 0.216, 0.988, 0.091)
  box(p, sage, x, 0.419, z, 1.119, 0.212, 0.975, 0.084)
  ao(p, x, 0.002, z, 1.42, 1.25)
  solid('贵妃榻', x, z, 1.13, 0.984, 0.531)
}
export function coffee(p: T.Group) {
  if (studio) {
    for (const s of [-1, 1]) {
      rod(p, oak, s * 0.424, 0.207, 0, 0.199, 0.398, 0.158)
      ring(p, steel, s * 0.424, 0.036, 0, 0.183, 0.015)
    }
    // Rounded end caps are tangent to the centre section.
    box(p, oak, 0, 0.424, 0, 0.787, 0.092, 0.862, 0.035)
    for (const s of [-1, 1]) rod(p, oak, s * 0.39, 0.424, 0, 0.431, 0.092, 0.431, 64)
  } else {
    for (const x of [-0.561, 0.561]) {
      box(p, walnut, x, 0.208, 0, 0.321, 0.402, 0.613, 0.031)
      for (let j = -3; j <= 3; j++) box(p, gold, x + 0.039 * j, 0.206, 0.316, 0.009, 0.331, 0.017)
    }
    box(p, gold, 0, 0.389, 0, 1.547, 0.022, 0.749, 0.011)
    box(p, 0x413f3d, 0, 0.435, 0, 1.612, 0.07, 0.791, 0.034)
  }
}
export function island(p: T.Group, solid: Block) {
  // Glazed side panels flank a display niche between the kitchen and the lounge.
  const x = -3.24
  for (const [z, len] of [
    [-4.115, 1.607],
    [-1.098, 1.045],
  ]) {
    const g = group(p, x, 0, z, PI / 2)
    box(g, walnut, 0, 0.493, 0, len, 0.969, 0.136, 0.013)
    box(g, stone, 0, 0.991, 0, len, 0.057, 0.211, 0.021)
    box(g, gold, 0, 2.762, 0, len, 0.083, 0.132)
    box(g, glow, 0, 2.706, 0, len, 0.029, 0.061)
    box(
      g,
      new T.MeshPhysicalMaterial({ transparent: true, opacity: 0.21, color: 0xb8cbd0, depthWrite: false }),
      0,
      1.87,
      0,
      len,
      1.744,
      0.035,
      0,
      false,
    )
    for (const i of [-1, 0, 1]) box(g, night, i * (len / 2 - 0.022), 1.955, 0, 0.041, 1.965, 0.084)
    solid('厨餐隔断', x, z, 0.216, len, 2.929)
  }
  box(p, walnut, x, 2.763, -2.458, 0.121, 0.351, 1.799)
  const niche = group(p, x, 0, -2.466, PI / 2)
  solid('胡桃木展示柜', x, -2.466, 0.244, 1.691, 2.921)
  box(niche, walnut, 0, 1.3, -0.09, 1.695, 2.6, 0.052)
  for (const i of [-1, 1]) box(niche, walnut, i * 0.823, 1.3, 0, 0.047, 2.6, 0.231)
  cabinet(niche, '胡桃木展示柜', 0, 0.48, 0.023, 1.594, 0.946, 0.169, {
    columns: 4,
    fluted: true,
    stock: 'jars',
  })
  for (const y of [0.98, 1.562, 2.065, 2.571]) {
    box(niche, walnut, 0, y, 0, 1.61, 0.043, 0.233, 0.006)
    box(niche, gold, 0, y, 0.119, 1.61, 0.009, 0.007)
    box(niche, glow, 0, y - 0.024, 0.076, 1.56, 0.006, 0.021)
  }
  vase(niche, -0.485, 1.002, 0.034, 0.747)
  books(niche, 0.172, 1.002, 0.025, 9, 0.315)
  books(niche, -0.728, 1.584, 0.025, 7, 0.288)
  vase(niche, 0.395, 1.584, 0.027, 0.727, sage)
  vase(niche, 0.587, 1.584, 0.027, 0.523)
  books(niche, 0.211, 2.087, 0.025, 8)
  vase(niche, -0.193, 2.087, 0.027, 0.72)
}
export function meals(g: T.Group) {
  if (studio) {
    rod(g, walnut, 0, 0.071, 0, 0.386, 0.097, 0.246)
    rod(g, oak, 0, 0.426, 0, 0.165, 0.673, 0.214)
    box(g, oak, 0, 0.739, 0, 1.936, 0.082, 1.096, 0.041)
  } else if (garden) {
    for (const side of [-1, 1]) {
      const leg = group(g, side * 0.639, 0, 0)
      rod(leg, walnut, 0, 0.372, 0, 0.182, 0.673, 0.24).scale.z = 1.567
      rod(leg, gold, 0, 0.029, 0, 0.246, 0.052, 0.246).scale.z = 1.564
    }
    box(g, walnut, 0, 0.731, 0, 2.302, 0.098, 1.092, 0.042)
    box(g, gold, 0, 0.691, 0, 2.252, 0.015, 1.044, 0.007)
  } else {
    for (const i of [-1, 1]) {
      box(g, walnut, i * 0.826, 0.36, 0, 0.107, 0.71, 0.855, 0.021)
      box(g, gold, i * 0.826, 0.045, 0, 0.144, 0.065, 0.896, 0.01)
    }
    box(g, walnut, 0, 0.714, 0, 2.276, 0.094, 1.09, 0.01)
    box(g, stone, 0, 0.769, 0, 2.303, 0.022, 1.095, 0.009)
  }
}
export function diningExtras(g: T.Group, solid: Block) {
  if (studio) {
    const a = group(g, -1.37, 0, -3.573)
    box(a, oak, 0, 0.207, 0, 2.412, 0.415, 0.647, 0.061)
    box(a, linen, 0, 0.464, 0, 2.377, 0.128, 0.638, 0.062)
    box(a, sage, 0, 0.793, -0.284, 2.406, 0.757, 0.161, 0.072)
    for (let k = -5; k <= 5; k++) box(a, linen, k * 0.207, 0.807, -0.192, 0.201, 0.677, 0.121, 0.059)
    for (const k of [-1, 1])
      fabric(a, 'Cushion', k === 1 ? terra : sage, k * 0.89, 0.728, 0.018, 0.448, 0.441, 0.207).rotation.z =
        0.283 * k
    solid('餐厅卡座', -1.37, -3.573, 2.412, 0.672, 1.173)
    pendant(g, -1.37, -2.493, 1.949, 0.241)
    rod(g, oak, -1.37, 2.071, -2.493, 0.387, 0.157, 0.281)
    cabinet(g, '餐边柜', -1.55, 0.407, -4.683, 2.816, 0.811, 0.419, {
      columns: 5,
      drawer: true,
      rows: 2,
      stock: 'linen',
    })
    vase(g, -2.596, 0.819, -4.674, 0.965, sage)
    books(g, -0.871, 0.821, -4.71, 6)
    solid('餐边柜', -1.55, -4.683, 2.816, 0.419, 0.827)
  } else {
    const a = group(g, -1.37, 0, -2.53)
    if (garden) {
      for (const s of [-1, 1]) {
        const lantern = group(a, s * 0.526, 0, 0)
        rod(lantern, night, 0, 2.498, 0, 0.007, 0.916)
        rod(lantern, walnut, 0, 2.247, 0, 0.056, 0.127)
        ball(lantern, diffuser(lantern, '餐厅灯'), 0, 2.012, 0, 0.284, 0.216, 0.284)
        for (let i = -3; i <= 3; i++) {
          const dy = i * 0.051
          ring(
            lantern,
            i === -3 || i === 3 ? oak : linen,
            0,
            2.012 + dy,
            0,
            0.284 * Math.sqrt(1 - (dy / 0.216) ** 2),
            0.006,
          )
        }
      }
    } else {
      for (let j = 0; j < 3; j++) {
        const t = (PI * 2 * j) / 3
        rod(a, gold, 0.916 * Math.cos(t), 2.495, 0.361 * Math.sin(t), 0.005, 0.951)
      }
      ring(a, gold, 0, 2.024, 0, 0.916, 0.029).scale.y = 0.394
      ring(a, diffuser(a, '餐厅灯'), 0, 1.998, 0, 0.916, 0.018).scale.y = 0.394
      for (let i = 0; i < 27; i++) {
        const t = (i * PI * 2) / 27
        const x = 0.916 * Math.cos(t),
          z = 0.361 * Math.sin(t),
          h = 0.083 + 0.093 * (0.5 + 0.5 * Math.cos(3 * t))
        rod(a, i % 3 === 0 ? diffuser(a, '餐厅灯') : linen, x, 2.014 - h / 2, z, 0.016, h)
      }
    }
  }
}
// Layered coast or a grove, built entirely from geometry outside the apartment.
export function surroundings(p: T.Group) {
  const rand = rng(71)
  for (let tier = 0; tier < 3; tier++) {
    const pts: number[] = []
    const radius = 25 + 10 * tier
    function point(i: number, y: number) {
      const a = (i * 2 * PI) / 180
      return [radius * Math.cos(a), y, radius * Math.sin(a)]
    }
    const level = (j: number) =>
      (studio ? -2 : 2) +
      tier * 3.17 +
      1.712 * Math.sin(j * 0.276 + tier) +
      1.23 * Math.cos(j * 0.45) +
      1.912 * Math.sin(j * 0.116 - 3 * tier)
    for (let i = 0; i < 180; i++) {
      const a = point(i, level(i)),
        b = point(i + 1, level(i + 1)),
        c = point(i, -15),
        d = point(i + 1, -15)
      pts.push(...a, ...b, ...c, ...b, ...d, ...c)
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
    const color = (studio ? [0x729da6, 0x81a7bf, 0x9bbdce] : [0x436058, 0x739182, 0xa0b1a0])[tier]
    mesh(p, new T.MeshBasicMaterial({ color, side: T.DoubleSide }), geo, 0, 0, 0, false)
  }
  if (studio) {
    const sea = rod(p, unlit(0x75b9cd), 0, -1.48, 0, 28, 0.023, 28, 80)
    sea.castShadow = false
    for (let j = 0; j < 170; j++)
      box(
        p,
        unlit(0xa4d3d8),
        rand() * 43 - 21,
        -1.461,
        rand() * 43 - 21,
        0.123,
        0.001,
        0.31 + rand() * 2.8,
        0,
        false,
      )
  }
  for (let j = 0; j < (garden ? 112 : 36); j++) {
    const a = j * 2.4,
      r = studio ? 21 + rand() * 3.1 : 11.56 + rand() * 10.87
    const x = Math.cos(a) * r,
      z = Math.sin(a) * r
    const h = studio ? 2.3 + rand() * 1.98 : 3.371 + rand() * 6.733
    const g = group(p, x, -2.714, z)
    rod(g, walnut, 0, h * 0.414, 0, 0.128, h * 0.844, 0.06, 7)
    conifer(g, 0, 0, 0, h, [0x496755, 0x649079, 0x3f7466, 0x779474][j % 4], j)
  }
}
