import { Bedding } from './bedding'
import type { Bedroom } from './bed-tasks'
import { cabinet } from './storage'
import * as T from 'three'
import {
  PI,
  group,
  box,
  rod,
  ring,
  ball,
  ao,
  paint,
  steel,
  oak,
  walnut,
  gold,
  night,
  glow,
  stone,
  cloth,
  sage,
  linen,
  terra,
} from './form'
import { art, roundArt } from './gallery'
import { plant, bed, vase, books, rug, pendant } from './inside'
import { home, studio, garden, villa, cx, bedX, suite } from './residence'
import { fabric } from './softgoods'
type Block = (name: string, x: number, z: number, w: number, d: number, h?: number) => unknown
type Wall = (x: number, z: number, w: number, d: number) => void
const ivory = 0xe8e2d8

// A window replaces part of the facade. The sill and glazing retain a continuous collision boundary.
export function envelope(p: T.Group, wall: Wall, solid: Block) {
  function windowWall(
    x: number,
    z: number,
    width: number,
    span: number,
    sill: number,
    rot: number,
    folds = true,
  ) {
    const g = group(p, x, 0, z, rot),
      side = Math.abs(Math.cos(rot)) < 0.1
    solid('墙', x, z, side ? 0.12 : width, side ? width : 0.12)
    const h = 2.56 - sill
    for (const s of [-1, 1]) {
      const edge = (width - span) / 2
      box(g, ivory, (s * (span + edge)) / 2, 1.48, 0, edge, 2.96, 0.12, 0, false)
      box(g, steel, s * (span / 2 - 0.026), sill + h / 2, 0, 0.056, h, 0.11)
      box(g, steel, s * span * 0.257, sill + h / 2, 0, 0.035, h, 0.085)
      if (folds)
        for (let j = 0; j < 6; j++) {
          const y = (sill + 2.808) * 0.5
          box(
            g,
            cloth,
            s * (span / 2 + 0.054 - j * 0.047),
            y,
            0.128 + Math.cos(2 * j) * 0.042,
            0.074,
            2.79 - sill,
            0.082,
            0.035,
            false,
          )
        }
    }
    box(g, ivory, 0, sill / 2, 0, span, sill, 0.12, 0, false)
    box(g, ivory, 0, 2.76, 0, span, 0.4, 0.12, 0, false)
    box(g, stone, 0, sill, 0.037, span + 0.089, 0.042, 0.19, 0.01)
    for (const y of [sill + 0.041, 2.53]) box(g, steel, 0, y, 0, span, 0.058, 0.104)
    box(g, oak, 0, 2.795, 0.078, span + 0.31, 0.145, 0.145, 0.01)
    box(g, glow, 0, 2.72, 0.105, span + 0.28, 0.018, 0.024)
    box(g, 0xb4a99b, 0, 0.062, 0, width, 0.124, 0.139)
    box(
      g,
      new T.MeshBasicMaterial({ transparent: true, opacity: 0.085, color: 0xc1eeee, depthWrite: false }),
      0,
      sill + h / 2,
      0,
      span,
      h,
      0.009,
      0,
      false,
    )
    // Exterior balcony parapet seen through the glazing.
    box(g, 0xa0a9ab, 0, sill + 0.175, -0.152, span, 0.032, 0.047, 0, false)
  }
  const { x, z, w } = home.entry
  if (home.id === 'court') {
    wall(-7, (-5 + z - w / 2) / 2, 0.117, 5 + z - w / 2)
    wall(-7, (5 + z + w / 2) / 2, 0.117, 5 - z - w / 2)
  } else wall(-7, 0, 0.117, 10)
  if (studio) {
    wall(5.4, (-1 + z - w / 2) / 2, 0.117, 1 + z - w / 2)
    wall(5.4, (1.107 + z + w / 2) / 2, 0.117, 1.107 - z - w / 2)
  }
  wall(-6.31, -5, 1.38, 0.118)
  windowWall(-4.556, -5, 2.128, 1.924, 1.129, 0, false)
  if (villa) wall(-1.446, -5, 4.092, 0.118)
  else if (studio) {
    windowWall(-1.593, -5, 3.798, 2.578, 1.112, 0)
    wall((home.right + 0.306) / 2, -5, home.right - 0.306, 0.118)
  } else if (garden) {
    wall((x - w / 2 - 3.492) / 2, -5, x - w / 2 + 3.492, 0.118)
    wall((x + w / 2 + home.right) / 2, -5, home.right - x - w / 2, 0.118)
  } else wall((home.right - 3.492) / 2, -5, home.right + 3.492, 0.118)
  for (const a of home.wing) {
    const width = a.right - a.left
    if (a.label.endsWith('卫') || (a.label === '主卧' && !garden && !villa)) wall(cx(a), 5, width, 0.129)
    else windowWall(cx(a), 5, width, width - 0.73, a.label === '书房' ? 1.014 : 0.83, PI, a.label !== '书房')
  }
  if (garden) wall(home.right, 3.041, 0.118, 3.93)
  else windowWall(home.right, 3.041, 3.92, 2.74, 0.688, -PI / 2)
}

function wardrobe(p: T.Group, solid: Block, x: number, w: number, offset = 1.463) {
  const n = Math.ceil(w / 0.62)
  const g = group(p, x, 0, offset)
  const utility = w === 2.418
  cabinet(g, utility ? '清洁柜' : '衣柜', 0, 1.408, 0.011, w, 2.66, 0.539, {
    columns: n,
    front: ivory,
    alternate: oak,
    stock: utility ? 'bath' : 'clothes',
  })
  box(g, walnut, 0, 0.039, 0, w - 0.04, 0.078, 0.469)
  box(g, glow, 0, 0.068, 0.241, w - 0.074, 0.014, 0.038)
  solid('衣柜', x, offset, w, 0.603, 2.749)
}
export function bedrooms(p: T.Group, solid: Block) {
  const beds: Bedding[] = []
  function dress(
    name: Bedroom,
    x: number,
    z: number,
    w: number,
    slot: 'primary' | 'guest' | 'child',
    angle = PI,
  ) {
    bed(p, x, z, w, slot, angle)
    beds.push(new Bedding(p.parent!, name, x, z, w, angle))
  }
  if (!garden && !villa) {
    dress('主卧', bedX, 3.84, 1.92, 'primary')
    solid('主卧床', bedX, 3.84, 2.072, 2.152, 0.76)
    for (const k of [-1, 1]) solid('床头柜', bedX + 1.305 * k, 4.526, 0.51, 0.51, 0.83)
    wardrobe(p, solid, studio ? 2.424 : 5.456, studio ? 2.056 : 2.734)
    plant(p, studio ? 4.89 : 6.47, 0, 2.644, 0.633)
    solid('绿植', studio ? 4.89 : 6.47, 2.644, 0.41, 0.41, 1.42)
  } else {
    const x = suite.right - 1.17
    dress('主卧', x, 3.14, 1.846, 'primary', -PI / 2)
    solid('主卧床', x, 3.14, 2.18, 2.02, 0.76)
    for (const k of [-1, 1]) solid('床头柜', x + 0.686, 3.14 + 1.268 * k, 0.51, 0.51, 0.83)
    const g = group(p, suite.left + 0.347, 0, 3.736, PI / 2)
    wardrobe(g, () => {}, 0, 2.142, 0)
    solid('衣柜', suite.left + 0.347, 3.736, 0.603, 2.142, 2.749)
  }
  for (const r of home.wing.filter((r) => ['长辈房', '儿童房', '次卧', '客卧'].includes(r.label))) {
    const kid = r.label === '儿童房'
    const w = kid ? 1.16 : 1.44
    const x = r.left + 1.17,
      z = 3.277
    dress(r.label as Bedroom, x, z, w, kid ? 'child' : 'guest', PI / 2)
    solid(r.label + '床', x, z, 2.18, w + 0.165, 0.76)
    for (const k of [-1, 1]) solid('床头柜', x - 0.686, z + k * (w / 2 + 0.345), 0.51, 0.51, 0.83)
    wardrobe(p, solid, r.left + 0.796, 1.402)
    if (kid) {
      const mobileZ = z + 0.831
      for (let i = 0; i < 5; i++) {
        const m = [sage, terra, glow, oak, linen][i]
        const y = 2.384 - Math.sin(i * 0.786) * 0.238
        rod(p, gold, x - 0.43 + i * 0.222, (y + 2.968) / 2, mobileZ, 0.004, 2.96 - y)
        ball(p, m, x - 0.43 + i * 0.222, y, mobileZ, 0.088 + 0.014 * (i % 2))
      }
      rug(p, r.right - 0.426, 3.17, 0.71, 1.69)
    } else art(p, 'foot', r.right - 0.056, 1.671, 3.252, 0.855, 1.017, -PI / 2)
  }
  return beds
}
export function utility(p: T.Group, solid: Block) {
  const g = group(p, -5.335, 0, 4.536, PI)
  cabinet(g, '洗衣台柜', 0.473, 0.464, 0, 0.922, 0.888, 0.72, { columns: 2, stock: 'linen' })
  box(g, oak, 1.21, 0.464, 0, 0.55, 0.888, 0.72)
  box(g, stone, 0, 0.939, 0, 3.013, 0.061, 0.761, 0.02)
  for (const i of [0, 1]) {
    const x = -1.093 + i * 0.744
    box(g, ivory, x, 0.477, 0.018, 0.711, 0.898, 0.74, 0.024)
    rod(g, night, x, 0.462, 0.394, 0.264, 0.051).rotation.x = PI / 2
    rod(g, steel, x, 0.462, 0.429, 0.194, 0.044).rotation.x = PI / 2
    box(g, night, x, 0.815, 0.389, 0.543, 0.072, 0.022, 0.01)
    box(g, glow, x + 0.141, 0.81, 0.403, 0.123, 0.013, 0.006)
  }
  for (let j = 0; j < 4; j++)
    box(g, j === 3 ? sage : cloth, 0.472, 1.008 + 0.081 * j, 0.013, 0.533, 0.083, 0.362, 0.039)
  for (let j = 0; j < 3; j++) rod(g, j === 1 ? sage : ivory, 1.054 + 0.113 * j, 1.121, 0.04, 0.054, 0.296)
  solid('洗烘台', -5.335, 4.536, 3.016, 0.867, 0.97)
  wardrobe(group(p, -6.637, 0, 2.584, PI / 2), () => {}, 0, 2.418, 0)
  solid('清洁柜', -6.637, 2.584, 0.602, 2.418, 2.75)
  const bar = group(p, -5.328, 0, 3.639)
  for (const s of [-1, 1]) rod(bar, steel, s, 2.577, 0, 0.012, 0.747)
  box(bar, steel, 0, 2.206, 0, 2.17, 0.035, 0.035, 0.012)
  rug(p, -5.127, 3.476, 1.71, 0.862)
  art(p, 'laundry', -3.706, 1.61, 3.238, 0.772, 0.965, -PI / 2)
}
export function music(p: T.Group, solid: Block) {
  const g = group(p, 7.67, 0, -4.58)
  const piano = paint(0x252527, 0.19, 0.22)
  box(g, piano, 0, 0.641, -0.113, 1.595, 1.262, 0.371, 0.039)
  box(g, piano, 0, 1.267, -0.075, 1.635, 0.052, 0.434, 0.02)
  box(g, gold, 0, 0.937, 0.086, 1.489, 0.014, 0.021)
  box(g, piano, 0, 0.731, 0.203, 1.526, 0.146, 0.351, 0.017)
  for (const s of [-1, 1]) {
    box(g, piano, s * 0.741, 0.363, 0.31, 0.086, 0.713, 0.087, 0.021)
    box(g, piano, s * 0.743, 0.824, 0.191, 0.089, 0.116, 0.38, 0.019)
    box(g, gold, s * 0.741, 0.033, 0.304, 0.092, 0.05, 0.09, 0.017)
  }
  for (let i = 0; i < 52; i++) {
    const x = (i - 25.5) * 0.02645
    box(g, ivory, x, 0.812, 0.249, 0.0255, 0.03, 0.241, 0.003)
    if (i < 51 && ![1, 4].includes(i % 7)) box(g, night, x + 0.0125, 0.842, 0.208, 0.015, 0.03, 0.151, 0.002)
  }
  for (let j = -1; j <= 1; j++) box(g, gold, j * 0.06, 0.06, 0.192, 0.033, 0.028, 0.19, 0.005)
  for (const s of [-1, 1]) {
    box(g, ivory, s * 0.115, 1.075, 0.133, 0.225, 0.279, 0.019).rotation.x = -0.19
    for (let i = 0; i < 6; i++)
      box(g, steel, s * 0.115, 0.994 + 0.03 * i, 0.163 - 0.0057 * i, 0.184, 0.003, 0.003)
  }
  box(g, night, 0, 0.456, 0.988, 0.795, 0.122, 0.391, 0.056)
  for (const s of [-1, 1]) box(g, walnut, s * 0.303, 0.21, 0.988, 0.053, 0.42, 0.297, 0.022)
  solid('钢琴', 7.67, -4.548, 1.631, 0.733, 1.295)
  solid('琴凳', 7.67, -3.592, 0.806, 0.409, 0.53)
  art(g, 'piano', 0, 2.007, -0.36, 0.936, 1.056)
  pendant(g, 0.671, 0.681, 2.071, 0.145, false)
  rug(g, 0, 0.804, 1.868, 1.644)
  plant(p, 7.846, 0, -2.438, 0.686, 'bird')
  solid('盆栽', 7.846, -2.438, 0.522, 0.522, 1.25)
}
export function bay(p: T.Group, solid: Block) {
  const g = group(p, 5.042, 0, -2.484, -PI / 2)
  cabinet(g, '飘窗抽屉', 0, 0.214, 0.01, 2.84, 0.427, 0.541, {
    columns: 4,
    front: ivory,
    drawer: true,
    stock: 'linen',
  })
  box(g, linen, 0, 0.461, 0.02, 2.823, 0.096, 0.512, 0.046)
  for (let k = 0; k < 2; k++)
    fabric(g, 'Cushion', k ? sage : cloth, -1.045 + k * 0.44, 0.71, -0.059, 0.516, 0.501, 0.202).rotation.x =
      -0.314
  books(g, 0.861, 0.511, 0, 6, 0.22)
  solid('窗边长凳', 5.042, -2.484, 0.56, 2.84, 0.959)
}
export function backdrop(p: T.Group) {
  const g = group(p, studio ? 2.596 : 2.96, 0, -4.82)
  if (garden) {
    g.position.x = 2.538
    g.scale.x = 0.644
  }
  if (studio) {
    box(g, 0xdae2da, 0, 1.457, -0.065, 5.228, 2.902, 0.081, 0, false)
    rod(g, oak, 0, 1.73, -0.009, 0.928, 0.053).rotation.x = PI / 2
    rod(g, stone, 0, 1.73, 0.021, 0.871, 0.026).rotation.x = PI / 2
    roundArt(g)
    for (const s of [-1, 1]) {
      for (let i = 0; i < 8; i++)
        box(g, oak, s * (1.892 + i * 0.093), 1.475, 0.001, 0.067, 2.939, 0.129, 0.018)
      for (let j = 0; j < 2; j++) {
        const y = 1.346 + j * 0.607
        box(g, oak, s * 1.458, y, 0.018, 0.766, 0.045, 0.26, 0.019)
        box(g, glow, s * 1.458, y - 0.027, 0.102, 0.663, 0.012, 0.013)
        if (j === Number(s < 0)) vase(g, s * 1.46, y + 0.024, 0.054, 0.997, sage)
        else books(g, s * 1.458 - 0.173, y + 0.025, 0.044, 7, 0.288)
      }
    }
    pendant(g, 1.466, 1.091, 1.906, 0.201, false)
  } else {
    box(g, walnut, 0, 1.478, -0.053, 5.327, 2.935, 0.093, 0, false)
    for (let i = -3; i <= 3; i++)
      box(g, i === 0 ? 0xa99481 : 0x98806d, 0.69 * i, 1.453, 0.001, 0.677, 2.876, 0.071, 0.012, false)
    for (const s of [-1, 1]) {
      for (let j = 0; j < 8; j++)
        box(g, oak, s * (1.767 + j * 0.112), 1.481, 0.066, 0.063, 2.946, 0.125, 0.014, false)
      box(g, gold, s * 1.659, 1.48, 0.08, 0.019, 2.873, 0.025)
      box(g, glow, s * 1.632, 1.48, 0.075, 0.013, 2.873, 0.046)
    }
    // The backing is compressed to fit the lounge. Keep the instruments at their painted proportions.
    const music = group(g, 0, 1.871, 0.037)
    music.scale.x = 1 / g.scale.x
    art(music, 'sax', -0.815, 0, 0, 0.512, 1.311)
    art(music, 'cello', -0.041, 0, 0, 0.919, 1.311)
    art(music, 'drum', 0.777, 0, 0, 0.603, 1.311)
    box(g, gold, 0, 2.777, 0.023, 5.257, 0.094, 0.255)
    box(g, glow, 0, 2.725, 0.087, 5.17, 0.015, 0.113)
    for (let j = 0; j < 3; j++)
      pendant(g, -2.296 + j * 0.213, 0.621, 2.027 + 0.217 * Math.cos(j * 2), 0.107, false)
  }
}
