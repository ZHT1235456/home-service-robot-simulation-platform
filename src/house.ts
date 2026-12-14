import { Dispenser } from './dispenser'
import { installToilets } from './toilets'
import { installDesktop } from './desktop'
import { diffuser, installPower } from './power'
import { cabinet, storage } from './storage'
import { architecturalFeatures, gardenRoof } from './floorplans'
import { bookcase } from './bookcase'
import { entryView, buildEntrance, inEntrance } from './entrance'
import { Lift } from './lift'
import { buildSink } from './washing'
import { buildRefrigerator } from './refrigerator'
import { FamilyCare } from './care'
import { station } from './pet-layout'
import { hardware } from './hardware'
import { Bath } from './tub'
import { buildVilla, villaSofa, villaTable, villaCeiling, villaArea } from './villa'
import { crescent, sectional, coffee, meals, diningExtras, island, surroundings } from './collections'
import {
  cold,
  diningRoom,
  home,
  studio,
  garden,
  villa,
  bedX,
  officeDX,
  balconyDX,
  deck,
  lampX,
  lampZ,
  shadeX,
  shadeZ,
} from './residence'
import { envelope, bedrooms, utility, bay, music, backdrop } from './architecture'
import * as T from 'three'
import { pantry, details, Devices } from './living'
import { backRooms, bedroomX, bathCenters, privacyDoors, publicDoor, suiteDoor } from './wing'
import {
  V,
  PI,
  clamp,
  group,
  box,
  rod,
  link,
  ball,
  ao,
  curve,
  lathe,
  rng,
  ring,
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
  batch,
  Mat,
} from './form'
import { art, galleryFor } from './gallery'
import { bath, books, blind, chair, lamp, outside, pendant, plant, rug, shelf, sofa, vase } from './inside'

export type Solid = {
  x: number
  z: number
  w: number
  d: number
  h: number
  name: string
  move?: T.Group
  fixed: boolean
  top?: boolean
}
export type Point = { x: number; z: number }
type View = readonly [string, number, number, number, number, number, number]
const shift = home.lounge
export const viewList: View[] = [
  studio
    ? ['客厅', 0.778, 1.371, 0.488, 2.78, 1.039, -2.882]
    : garden
      ? ['客厅', 3.391, 1.431, 0.886, -0.593, 1.026, -2.926]
      : ['客厅', 1.84 + shift, 1.3, 0.91, 3.13 + shift, 1.06, -2.3],
  studio
    ? ['餐厅', -3.983, 1.466, 0.276, -5.415, 1.075, 3.295]
    : garden
      ? ['餐厅', 6.247, 1.454, 0.291, 2.465, 1.217, -3.135]
      : ['餐厅', 0.11, 1.53, -0.02, -1.2, 0.92, -2.9],
  studio
    ? ['厨房', -5.884, 1.524, 0.883, -5.098, 1.041, -3.562]
    : garden
      ? ['厨房', -5.393, 1.605, -1.254, -4.364, 1.162, -4.215]
      : ['厨房', -3.01, 1.54, -0.22, -5.52, 1.09, -2.88],
  ['书房', -4.04 + officeDX, 1.56, 1.44, -5.68 + officeDX, 1.1, 4.41],
  garden
    ? ['主卧', 3.256, 1.512, 1.486, 5.05, 1.138, 3.531]
    : studio
      ? ['主卧', 4.813, 1.51, 1.417, bedX, 1.1, 3.891]
      : ['主卧', 3.02, 1.52, 1.49, bedX, 1.05, 3.87],
  studio
    ? ['家务间', -2.478, 1.579, -1.601, -1.249, 1.164, -4.353]
    : [garden ? '儿童房' : '次卧', 0.602, 1.44, 1.49, -1.04, 1.05, 3.58],
  ['公卫', -2.677, 1.563, 1.199, -2.976, 1.222, 3.441],
]
if (!studio)
  viewList.push(
    ['主卫', 2.206, 1.567, 1.303, 1.627, 1.243, 3.51],
    ['阳台', 6.49 + balconyDX, 1.55, 0.21, 6.42 + balconyDX, 1, -3.94],
  )
viewList.push(entryView)
if (garden)
  viewList.push(
    ['长辈房', -4.111, 1.462, 1.506, -5.98, 1.041, 3.427],
    ['琴区', 6.413, 1.521, -1.65, 7.793, 1.152, -4.493],
    ['采光庭', 1.481, 1.424, -0.376, 1.125, 1.272, -3.917],
  )
if (villa)
  viewList.splice(
    0,
    viewList.length,
    ['挑空客厅', 2.559, 1.381, 0.893, 5.018, 1.369, -3.204],
    ['餐厅', 1.165, 1.546, 0.163, -1.846, 1.117, -2.592],
    ['厨房', -2.321, 1.591, -0.067, -4.36, 1.108, -3.043],
    ['书房', 11.448, 1.554, 1.512, 9.268, 1.079, 4.186],
    ['主卧', 4.87, 1.547, 1.542, 5.982, 1.07, 3.312],
    ['客卧', 0.602, 1.44, 1.49, -1.04, 1.05, 3.58],
    ['家务间', -4.016, 1.585, 1.528, -5.54, 1.16, 4.17],
    ['公卫', -2.677, 1.563, 1.199, -2.976, 1.222, 3.441],
    ['主卫', 3.47, 1.56, 1.47, 2.19, 1.02, 3.92],
    entryView,
    ['壁炉区', 6.436, 1.478, -0.281, 9.374, 1.379, -3.47],
    ['楼梯', 10.894, 1.511, -4.581, 10.894, 2.868, -0.811],
    ['二层书廊', 8.342, 5.348, 1.517, 4.642, 1.24, -2.454],
    ['二层茶室', 11.383, 4.447, 1.604, 8.333, 3.962, 3.535],
    ['二层影音室', -4.063, 4.972, -2.616, -4.979, 4.166, 4.174],
    ['泳池露台', 6.718, 1.566, -5.687, 1.505, 0.676, -8.427],
    ['别墅外景', -2.618, 4.327, -19.16, 2.45, 2.884, -4.182],
    ['浴缸水景', 3.055, 1.808, 2.85, 2.49, 0.667, 4.13],
  )
viewList.push(
  studio
    ? ['绿植', 3.048, 1.018, -2.91, 4.423, 0.912, -4.152]
    : garden
      ? ['绿植', 1.502, 1.44, -1.13, 1.109, 1.474, -3.62]
      : villa
        ? ['绿植', 3.005, 1.575, -1.43, 4.91, 1.506, -4.122]
        : ['绿植', 3.72, 1.228, -2.104, 5.132, 1.138, -4.131],
)
export function locate(p: Point & { y?: number }) {
  const { x, z } = p
  if (inEntrance(p)) return '玄关'
  if (villa) {
    const key = villaArea(p)
    if (key) return key
    if (z < 1.107 && x >= 0.48 + home.dining) return '挑空客厅'
  }
  if (z > 1.1) return backRooms(x)
  if (studio && z < -1.23 && x > -3.25 && x < 0.09) return '家务间'
  if (garden && x >= 0.654 && x < 1.764 && z < -1.878) return '采光庭'
  if (garden && x >= -3.12 && x < 1.78) return '客厅'
  if (studio && x >= -3.12) return '客厅'
  if (home.balcony && x > deck) return '阳台'
  if (garden && x > 6.771 && z < -0.722) return '琴区'
  return x < -3.12 ? '厨房' : x < 0.48 + home.dining ? '餐厅' : '客厅'
}
const ivory = 0xe8e2d8
export function buildHouse(scene: T.Scene) {
  const structure = group(scene),
    lounge = group(scene),
    kitchen = group(scene),
    rooms = group(scene),
    terrace = group(scene),
    sky = group(scene)
  const blocks: Solid[] = []
  const solid = (
    name: string,
    x: number,
    z: number,
    w: number,
    d: number,
    h = 3,
    fixed = true,
    top = false,
  ) => {
    const b: Solid = { name, x, z, w, d, h, fixed, top }
    blocks.push(b)
    return b
  }
  function movable(
    name: string,
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    r: number,
    fn: (g: T.Group) => void,
    top = false,
  ) {
    const b = solid(name, x, z, w, d, h, false, top),
      g = group(scene, x, 0, z, r)
    b.move = g
    g.userData.furniture = b
    fn(g)
    batch(g)
    return b
  }
  function wall(x: number, z: number, w: number, d: number, m: Mat = ivory) {
    solid('墙', x, z, w, d)
    box(structure, m, x, 1.48, z, w, 2.96, d, 0, false).receiveShadow = true
    box(structure, 0xb4a99b, x, 0.062, z, w + 0.022, 0.124, d + 0.022)
    box(structure, 0xd4c6b1, x, 2.853, z, w + 0.037, 0.177, d + 0.034, 0, false)
    box(structure, glow, x, 2.796, z, w + 0.046, 0.019, d + 0.043, 0, false)
  }
  function opening(x: number, z: number, w: number) {
    for (let k of [-1, 1]) box(structure, walnut, x + (k * w) / 2, 1.187, z, 0.072, 2.399, 0.186)
    box(structure, walnut, x, 2.365, z, w + 0.052, 0.072, 0.186)
    box(structure, ivory, x, 2.68, z, w, 0.56, 0.13, 0, false)
  }
  const floor = surf(home.palette[0], 'floor', 0.61)
  const plane = mesh(structure, floor, new T.PlaneGeometry(home.right + 7, 10), balconyDX / 2, 0, 0)
  plane.rotation.x = -PI / 2
  plane.castShadow = false
  const ceiling = villa
    ? villaCeiling(structure)
    : garden
      ? gardenRoof(structure)
      : box(structure, 0xf7f2ea, balconyDX / 2, 2.999, 0, home.right + 7, 0.088, 10, 0, false)
  if (!villa)
    for (let x = -6.5; x < home.right - 0.13; x += 1.83)
      for (let z = -4; z < 5; z += 2.03) {
        if (garden && x > 0.32 && x < 1.73 && z < -1.92) continue
        rod(structure, steel, x, 2.941, z, 0.062, 0.012).castShadow = false
        rod(structure, glow, x, 2.933, z, 0.046, 0.008).castShadow = false
      }
  envelope(structure, wall, solid)
  for (const zone of home.wing.slice(1)) {
    const x = zone.left
    if (zone.label === '主卧' && !studio) {
      const start = suiteDoor.z - suiteDoor.width / 2,
        end = suiteDoor.z + suiteDoor.width / 2
      wall(x, (1.107 + start) / 2, 0.112, start - 1.107)
      wall(x, (5 + end) / 2, 0.112, 5 - end)
    } else wall(x, 3.052, 0.112, 3.896)
  }
  const privacy = privacyDoors(scene)
  let begin = -7
  for (const zone of home.wing) {
    if (zone.label === '餐厅') {
      begin = zone.right
      continue
    }
    if (zone.entry === undefined) continue
    const center = zone.entry,
      w = zone.width!
    const end = center - w / 2
    wall((begin + end) / 2, 1.107, end - begin, 0.13)
    if (zone.label === '书房') opening(center, 1.107, w)
    begin = center + w / 2
  }
  wall((begin + home.right) / 2, 1.107, home.right - begin, 0.13)
  solid('窗框', home.right, studio ? -3 : -1.956, 0.087, studio ? 4 : 6.111)
  architecturalFeatures(rooms, solid, wall)
  const entrance = buildEntrance(scene, solid)
  const lift = villa ? new Lift(scene, solid) : undefined
  const stepCourtyard = villa ? buildVilla(terrace, scene, solid) : undefined
  if (studio) {
    blind(terrace, 5.355, -3, 4, -PI / 2)
    bay(terrace, solid)
  } else if (!villa) {
    terrace.position.x = balconyDX
    // Balcony with glazed frames, a sill, and open access from the living room.
    blind(terrace, 6.93, -1.933, 6.11, -PI / 2)
    box(terrace, stone, 6.412, 0.003, -1.94, 1.15, 0.009, 6.015)
    for (const z of [-4.901, -2.838, -0.205, 1.025]) {
      box(terrace, steel, 5.811, 1.47, z, 0.073, 2.94, 0.063)
      solid('窗框', 5.811 + balconyDX, z, 0.073, 0.063)
    }
    for (let i = 0; i < 3; i++) box(terrace, steel, 5.82, 0.009, -1.922 + i * 0.01, 0.026, 0.019, 6.062)
    box(terrace, walnut, 5.83, 2.823, -1.95, 0.19, 0.256, 6.01, 0, false)
    for (let z of [-4.64, -0.471])
      for (let j = 0; j < 10; j++)
        box(terrace, cloth, 5.682 + Math.cos(j * 2) * 0.061, 1.395, z + j * 0.047, 0.09, 2.756, 0.093, 0.043)
    plant(terrace, 6.37, 0, -4.256, 0.592)
    solid('盆栽', 6.37 + balconyDX, -4.256, 0.56, 0.56, 1.33)
    box(terrace, ivory, 6.438, 0.477, 0.425, 0.854, 0.953, 0.79, 0.054)
    rod(terrace, night, 6.43, 0.488, 0.018, 0.271, 0.036).rotation.x = PI / 2
    rod(terrace, steel, 6.43, 0.488, -0.005, 0.208, 0.04).rotation.x = PI / 2
    solid('洗衣机', 6.438 + balconyDX, 0.425, 0.854, 0.79, 0.954)
  }
  if (garden) music(rooms, solid)
  lounge.position.x = shift
  if (!villa) outside(sky)
  if (studio || garden) surroundings(sky)
  // Lounge
  if (studio || garden) backdrop(lounge)
  else if (!villa) {
    box(lounge, 0xe1d7c6, 3.014, 1.5, -4.875, 5.46, 2.935, 0.08, 0, false)
    for (const [x, n] of [
      [0.53, 17],
      [4.27, 18],
    ])
      for (let j = 0; j < n; j++) {
        box(lounge, oak, x + j * 0.075, 1.444, -4.778, 0.052, 2.815, 0.118, 0, false).receiveShadow = true
      }
    for (let x of [1.812, 4.156]) box(lounge, glow, x, 1.41, -4.734, 0.018, 2.733, 0.016)
    box(lounge, walnut, 3.04, 2.683, -4.656, 5.59, 0.1, 0.455, 0, false)
    box(lounge, glow, 3.04, 2.628, -4.462, 5.489, 0.025, 0.04, 0, false)
    art(lounge, 'lounge', 2.96, 1.901, -4.834, 1.126, 1.33)
    for (let x of [2.044, 3.883]) {
      box(lounge, gold, x, 1.948, -4.75, 0.039, 0.686, 0.045)
      box(lounge, glow, x, 1.949, -4.723, 0.025, 0.599, 0.016)
    }
  }
  lamp(rooms, lampX, lampZ, 0, 1.65, shadeX - lampX, shadeZ - lampZ)
  const potX = villa ? 4.946 : studio ? 4.389 : garden ? -2.678 : 5.161 + shift
  plant(
    rooms,
    potX,
    0,
    garden ? -2.614 : -4.136,
    studio ? 0.745 : villa ? 1.31 : garden ? 0.748 : 1.03,
    studio ? 'bird' : villa ? 'olive' : garden ? 'monstera' : 'fig',
  )
  solid('落地灯', lampX, lampZ, 0.42, 0.42, 1.72)
  solid('绿植', potX, garden ? -2.614 : -4.136, villa ? 0.68 : 0.5, villa ? 0.68 : 0.5, villa ? 2.85 : 1.8)
  if (studio) {
    movable('沙发', 0.959, -3.09, 1.496, 2.84, 1.043, 0, crescent)
    rod(rooms, cloth, 2.776, 0.009, -2.425, 1.957, 0.014, 1.957, 80)
    for (let i = 0; i < 5; i++)
      ring(rooms, i === 3 ? sage : linen, 2.776, 0.018, -2.425, 1.734 + i * 0.041, 0.009)
  } else {
    movable(
      '沙发',
      villa ? 2.49 : 2.955 + shift - (garden ? 0.419 : 0),
      villa ? -2.904 : -4.053,
      villa ? 1.089 : garden ? 3.072 : 3.397,
      villa ? 3.259 : garden ? 1.089 : 1.01,
      1.02,
      villa ? PI / 2 : 0,
      villa || garden
        ? (g) => {
            const seat = group(g)
            seat.scale.x = villa ? 3.259 / 3.835 : 3.072 / 3.91
            ;(villa ? villaSofa : sectional)(seat)
          }
        : sofa,
    )
    rug(
      lounge,
      villa ? 2.44 : garden ? 2.507 : 2.945,
      -2.326,
      villa ? 4.21 : garden ? 3.88 : 4.233,
      villa ? 3.577 : 3.151,
    )
  }
  movable(
    '茶几',
    2.648 + shift,
    -2.459,
    1.612,
    studio ? 0.862 : 0.791,
    0.47,
    0,
    villa
      ? villaTable
      : studio || garden
        ? coffee
        : (g) => {
            ao(g, 0, 0.004, 0, 2.14, 1.266)
            box(g, walnut, 0, 0.203, 0, 1.256, 0.37, 0.591, 0.131)
            for (let x = -0.497; x <= 0.497; x += 0.039) box(g, oak, x, 0.202, 0.296, 0.021, 0.365, 0.014)
            box(g, gold, 0, 0.415, 0, 1.521, 0.02, 0.708, 0.01)
            box(g, stone, 0, 0.444, 0, 1.612, 0.052, 0.791, 0.026)
          },
    true,
  )
  const media = group(rooms, home.media)
  // A low recharging station and a media unit.
  box(media, walnut, 4.865, 1.408, 0.987, 1.91, 2.79, 0.048, 0, false)
  box(media, night, 4.862, 1.524, 0.921, 1.779, 1.019, 0.09, 0.03)
  box(media, paint(0x182326, 0.16, 0.54), 4.862, 1.524, 0.863, 1.731, 0.966, 0.029, 0.012)
  cabinet(media, '电视柜', 4.829, 0.294, 0.765, 1.911, 0.438, 0.499, {
    angle: PI,
    columns: 3,
    drawer: true,
    front: walnut,
    stock: 'books',
  })
  box(media, stone, 4.829, 0.534, 0.773, 1.921, 0.042, 0.512, 0.019)
  ao(media, 4.829, 0, 0.773, 2.44, 1.12)
  solid('电视柜', 4.829 + home.media, 0.773, 1.921, 0.512, 0.555, true, true)
  const dock = group(rooms, home.charge)
  box(dock, ivory, 1.333, 0.414, 0.867, 1.184, 0.835, 0.312, 0.129)
  box(dock, night, 1.333, 0.373, 0.68, 0.985, 0.594, 0.069, 0.033)
  box(dock, unlit(0x85ffcf), 1.333, 0.548, 0.641, 0.529, 0.021, 0.011)
  solid('充电座', 1.333 + home.charge, 0.862, 1.183, 0.372, 0.84)
  for (const x of [0.86, 1.81]) rod(dock, steel, x, 0.031, 0.561, 0.053, 0.045)
  const accent = group(scene, 1.341 + shift, 0, -2.456)
  if (!studio && !garden && !villa) {
    rod(accent, oak, 0, 0.242, 0, 0.155, 0.423, 0.135)
    rod(accent, walnut, 0, 0.464, 0, 0.252, 0.041)
    ao(accent, 0, 0.002, 0, 0.69, 0.69)
    vase(accent, 0, 0.487, 0, 0.845, 0xebe3cf)
    for (let j = 0; j < 8; j++) {
      const x = 0.193 * Math.sin(j * 2.25),
        z = 0.15 * Math.cos(j * 2.25),
        y = 1.014 + Math.sin(j) * 0.113
      link(accent, 0x777545, V(0, 0.625, 0), V(x, y, z), 0.003)
      ball(accent, j % 2 ? 0xad795d : 0xe4c599, x, y, z, 0.026, 0.055, 0.026).rotation.z = -x * 3
    }
    solid('边几', 1.341 + shift, -2.456, 0.492, 0.492, 0.947)
  }
  if (garden) island(rooms, solid)
  // Dining area
  const dining = group(kitchen, studio ? home.dining - 2.74 : home.dining, 0, 0, studio ? PI : 0)
  if (!studio) {
    pantry(dining)
    solid('餐边柜', -1.44 + home.dining, -4.689, 2.792, 0.524, 2.725)
  }
  movable(
    '餐桌',
    diningRoom.x,
    diningRoom.z,
    villa || garden ? 2.303 : 1.935,
    1.093,
    0.78,
    0,
    villa || studio || garden
      ? meals
      : (g) => {
          ao(g, 0, 0, 0, 2.7, 1.76)
          for (let x of [-0.594, 0.594]) box(g, walnut, x, 0.365, 0, 0.233, 0.719, 0.686, 0.085)
          box(g, stone, 0, 0.736, 0, 1.935, 0.088, 1.093, 0.043)
        },
    true,
  )
  for (const i of [-1, 1]) {
    if (!studio)
      movable(
        '餐椅',
        -1.37 + home.dining + i * (villa || garden ? 0.764 : 0.541),
        -3.415,
        0.511,
        0.53,
        0.906,
        0,
        chair,
      )
    if (!studio || i < 0)
      movable(
        '餐椅',
        -1.37 + home.dining + i * (villa || garden ? 1.502 : 1.316),
        diningRoom.z,
        0.51,
        0.532,
        0.906,
        (-i * PI) / 2,
        chair,
      )
  }
  if (villa || garden) movable('餐椅', -1.37 + home.dining, -3.415, 0.511, 0.53, 0.906, 0, chair)
  if (villa || studio || garden)
    diningExtras(
      dining,
      studio ? (name, x, z, w, d, h) => solid(name, dining.position.x - x, -z, w, d, h) : solid,
    )
  else
    for (let k = 0; k < 3; k++)
      pendant(dining, -1.895 + k * 0.532, -2.539, 1.864 + Math.sin(k * 2) * 0.122, 0.173)
  // Kitchen
  // Respect the side return in the L-shaped kitchens. Its blind corner is
  // covered by a fixed end panel instead of a door opening into the wall.
  const inset = studio ? 0.553 : villa ? 0.451 : 0
  if (inset) box(kitchen, oak, -6.8 + inset / 2, 0.435, -4.578, inset, 0.793, 0.685)
  cabinet(kitchen, '锅具柜', -6.138 + inset / 2, 0.434, -4.578, 1.324 - inset, 0.79, 0.69, {
    columns: 2,
    rows: 2,
    drawer: true,
  })
  if (studio) box(kitchen, ivory, -6.525, 2.213, -4.706, 0.55, 1.037, 0.435)
  cabinet(
    kitchen,
    '厨房吊柜',
    studio ? -5.863 : -6.138,
    2.213,
    -4.706,
    studio ? 0.774 : 1.324,
    1.037,
    0.435,
    { columns: 2, front: ivory, stock: 'jars' },
  )
  box(kitchen, diffuser(kitchen, '厨房灯'), -6.138, 1.689, -4.515, 1.315, 0.017, 0.048)
  cabinet(kitchen, '水槽柜', -4.814, 0.369, -4.578, 1.324, 0.662, 0.69, { columns: 2, stock: 'pipe' })
  box(kitchen, oak, -4.814, 0.764, -4.253, 1.323, 0.13, 0.034)
  cabinet(kitchen, '厨柜下层', -3.821, 0.268, -4.578, 0.66, 0.46, 0.69, {
    drawer: true,
    stock: 'jars',
    limit: villa ? 0.236 : undefined,
  })
  for (const s of [-1, 1]) box(kitchen, walnut, -3.821 + s * 0.325, 0.663, -4.593, 0.009, 0.332, 0.619)
  box(kitchen, walnut, -3.821, 0.663, -4.903, 0.656, 0.332, 0.019)
  buildSink(kitchen)
  solid('厨房台面', -5.142, -4.554, 3.323, 0.731, 0.897, true, true)
  box(kitchen, night, -5.851, 0.907, -4.551, 0.847, 0.023, 0.549)
  for (let x of [-6.052, -5.672]) ring(kitchen, steel, x, 0.921, -4.551, 0.152, 0.005)
  rod(kitchen, steel, -6.06, 0.997, -4.55, 0.139, 0.155)
  ring(kitchen, gold, -6.06, 1.075, -4.55, 0.139, 0.008)
  const refrigerator = buildRefrigerator(scene)
  const [fx, , fz] = cold(0, 0, 0.007)
  solid('冰箱', fx, fz, villa ? 1.14 : 0.827, villa ? 0.827 : 1.14, 2.287)
  const beds = bedrooms(rooms, solid)
  if (studio)
    utility(group(rooms, -6.91, 0, 0, PI), (name, x, z, w, d, h) => solid(name, -6.91 - x, -z, w, d, h))
  if (villa) utility(rooms, solid)
  for (let x of bathCenters) {
    bath(group(rooms, x, 0, 3.041), x === bathCenters[1])
    solid('洗手台', x - 0.457, 2.134, 0.554, 1.082, 1.03)
    solid('坐便器', x - 0.39, 3.307, 0.735, 0.51, 0.554)
  }
  const tub = villa ? new Bath(scene) : undefined
  if (tub) {
    solid('浴缸', 2.48, 4.13, 1.9, 0.95, 0.637)
    solid('洗手台', 1.38, 1.9, 0.58, 1.05, 1.04)
    solid('坐便器', 1.46, 2.97, 0.72, 0.5, 0.76)
    solid('浴巾凳', 3.64, 4.02, 0.433, 0.586, 0.76)
  }
  const office = group(rooms, officeDX)
  // Study
  shelf(office, bookcase.x, bookcase.z, bookcase.width, PI / 2, true)
  solid('书柜', bookcase.x + officeDX, bookcase.z, 0.411, bookcase.width, 2.446)
  rug(office, -5.134, 3.681, 2.245, 1.764)
  box(office, oak, -5.323, 0.755, 4.484, 2.38, 0.07, 0.814, 0.031)
  for (let x of [-6.371, -4.276]) box(office, walnut, x, 0.37, 4.49, 0.184, 0.738, 0.682, 0.044)
  solid('书桌', -5.323 + officeDX, 4.484, 2.38, 0.814, 0.79, true, true)
  box(office, steel, -5.656, 0.951, 4.704, 0.086, 0.272, 0.072, 0.01)
  box(office, night, -5.656, 1.286, 4.707, 1.006, 0.594, 0.07, 0.018)
  box(
    scene,
    paint(0x15191d, 0.25, 0.46),
    -5.656 + officeDX,
    1.294,
    4.664,
    0.979,
    0.554,
    0.017,
    0.007,
  ).userData.circuit = '书房显示器'
  box(office, steel, -5.656, 0.814, 4.278, 0.518, 0.036, 0.184, 0.012)
  lamp(office, -6.328, 4.569, 0.79, 0.75)
  books(office, -4.583, 0.789, 4.754, 5)
  movable('书椅', -5.668 + officeDX, 3.647, 0.533, 0.535, 0.944, 0, chair)
  art(office, 'study', -6.94, 1.699, 3.966, 0.961, studio ? 0.974 : 1.11, PI / 2)
  details(rooms)
  for (const g of [structure, lounge, kitchen, rooms, terrace, sky, accent]) batch(g)
  hardware(scene)
  const devices = new Devices(scene, blocks)
  if (home.pet) solid('宠物饮水站', station.x, station.z, station.width, station.length, station.height)
  const care = new FamilyCare(scene, blocks, devices, tub)
  const power = installPower(scene, devices)
  return {
    beds,
    toilets: installToilets(scene),
    desktop: installDesktop(scene),
    power,
    dispenser: new Dispenser(scene, power.dispenser),
    storage: storage(scene),
    gallery: galleryFor(scene),
    entrance,
    blocks,
    door: refrigerator.door,
    refrigerator,
    ceiling,
    sky,
    devices,
    privacy,
    tub,
    lift,
    stepCourtyard,
    care,
    residence: home,
  }
}
