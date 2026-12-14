import * as T from 'three'
import { V, box, gold, group, mesh, night, oak, paint, ring, walnut, type Mat } from './form'
import { home } from './residence'
import court from './assets/art/court.webp'
import loft from './assets/art/loft.webp'
import garden from './assets/art/garden.webp'
import villa from './assets/art/villa.webp'
import seasons from './assets/art/seasons.webp'
import trio from './assets/art/trio.webp'
import tea from './assets/art/tea.webp'

// The source plates have unequal divisions where the paintings were composed as a set.
// Cuts run left to right, then top to bottom. All coordinates are fractions of the plate.
function grid(
  url: string,
  columns = 3,
  rows = 2,
  cuts = Array.from({ length: columns + 1 }, (_, i) => i / columns),
) {
  return { url, columns, rows, cuts }
}
const plates = {
  court: grid(court),
  loft: grid(loft, 2),
  garden: grid(garden),
  villa: grid(villa),
  trio: grid(trio, 3, 1, [0, 383 / 1536, 1083 / 1536, 1]),
  seasons: grid(seasons, 4, 1),
  tea: grid(tea, 2, 1, [0, 0.75, 1]),
}
type Plate = keyof typeof plates
type Finish = 'brass' | 'ink' | 'oak' | 'walnut' | 'float' | 'round'
export type Place =
  | 'lounge'
  | 'entry'
  | 'study'
  | 'primary'
  | 'guest'
  | 'foot'
  | 'laundry'
  | 'child'
  | 'piano'
  | 'sax'
  | 'cello'
  | 'drum'
  | 'spring'
  | 'summer'
  | 'autumn'
  | 'winter'
  | 'tea'
  | 'alcove'
  | 'cinema'
interface Work {
  slot: Place
  room: string
  title: string
  plate: Plate
  index: number
  finish: Finish
}
function work(slot: Place, room: string, title: string, plate: Plate, index: number, finish: Finish): Work {
  return { slot, room, title, plate, index, finish }
}
// The order is also the route used by the picture viewer.
export const collections: Record<string, Work[]> = {
  court: [
    work('lounge', '客厅', '鹤影流金', 'court', 0, 'brass'),
    work('entry', '玄关', '柿子与青花', 'court', 1, 'walnut'),
    work('study', '书房', '桥边小雨', 'court', 2, 'ink'),
    work('primary', '主卧', '柳湾晚泊', 'court', 3, 'oak'),
    work('guest', '次卧', '玉兰初绽', 'court', 4, 'brass'),
    work('foot', '次卧', '曼陀林', 'court', 5, 'float'),
  ],
  loft: [
    work('lounge', '客厅', '潮眼', 'loft', 0, 'round'),
    work('study', '书房', '海岬灯塔', 'loft', 1, 'ink'),
    work('primary', '主卧', '晨风双帆', 'loft', 2, 'oak'),
    work('laundry', '家务间', '海藻蓝晒', 'loft', 3, 'oak'),
  ],
  garden: [
    work('sax', '客厅', '铜管引子', 'trio', 0, 'float'),
    work('cello', '客厅', '弦上独白', 'trio', 1, 'float'),
    work('drum', '客厅', '切分节拍', 'trio', 2, 'float'),
    work('piano', '琴区', '指间夜曲', 'garden', 0, 'brass'),
    work('guest', '长辈房', '冬枝双雀', 'garden', 1, 'walnut'),
    work('foot', '长辈房', '金色梯田', 'garden', 2, 'float'),
    work('child', '儿童房', '枕鲸入梦', 'garden', 4, 'oak'),
    work('primary', '主卧', '绡', 'garden', 3, 'oak'),
    work('study', '书房', '回旋书塔', 'garden', 5, 'ink'),
  ],
  villa: [
    work('study', '书房', '迎风松', 'villa', 0, 'ink'),
    work('primary', '主卧', '鸢尾庭院', 'villa', 3, 'brass'),
    work('guest', '客卧', '暮沙', 'villa', 4, 'oak'),
    work('foot', '客卧', '拱廊尽头', 'villa', 1, 'float'),
    work('laundry', '家务间', '蓝壶与柠檬', 'villa', 2, 'oak'),
    work('tea', '二层茶室', '云岭行舟', 'tea', 0, 'walnut'),
    work('spring', '二层书廊', '春樱', 'seasons', 0, 'walnut'),
    work('summer', '二层书廊', '夏鲤', 'seasons', 1, 'walnut'),
    work('autumn', '二层书廊', '秋塔', 'seasons', 2, 'walnut'),
    work('winter', '二层书廊', '冬鹿', 'seasons', 3, 'walnut'),
    work('alcove', '二层书廊', '奔墨', 'tea', 1, 'ink'),
    work('cinema', '二层影音室', '雨夜电车', 'villa', 5, 'float'),
  ],
}
export type Hanging = Work & {
  center: T.Vector3
  normal: T.Vector3
  width: number
  height: number
  paintWidth: number
  paintHeight: number
}
const finishes: Record<Finish, Mat> = {
  brass: gold,
  ink: night,
  oak,
  walnut,
  float: paint(0x432f27, 0.38, 0.45),
  round: gold,
}
const works = collections[home.id]
const surface = new Map<Plate, T.MeshStandardMaterial>()
export async function loadArt() {
  const loader = new T.TextureLoader()
  await Promise.all(
    [...new Set(works.map((w) => w.plate))].map(async (key) => {
      const map = await loader.loadAsync(plates[key].url)
      map.colorSpace = T.SRGBColorSpace
      map.anisotropy = 8
      const material = new T.MeshStandardMaterial({
        map,
        roughness: 0.91,
        metalness: 0,
        envMapIntensity: 0.56,
      })
      material.name = 'painting/' + key
      surface.set(key, material)
    }),
  )
}

const walls = new WeakMap<T.Object3D, Map<Place, Hanging>>()
export function galleryFor(scene: T.Scene) {
  return works.map((w) => {
    const h = walls.get(scene)?.get(w.slot)
    if (!h) throw Error('Missing artwork ' + w.title)
    return h
  })
}
function bounds(w: Work) {
  const { columns, rows, cuts } = plates[w.plate]
  const i = w.index % columns,
    top = Math.floor(w.index / columns) / rows
  return { left: cuts[i], right: cuts[i + 1], bottom: 1 - top - 1 / rows, top: 1 - top }
}
// Scene batching retains UVs and material identity but removes the individual meshes.
export function identifyArt(hit: T.Intersection, collection: Hanging[]) {
  const uv = hit.uv,
    mat = (hit.object as T.Mesh).material
  if (!uv || Array.isArray(mat) || !mat?.name?.startsWith('painting/')) return
  return collection.find((w) => {
    if (mat.name !== 'painting/' + w.plate) return false
    const b = bounds(w)
    return uv.x >= b.left && uv.x <= b.right && uv.y >= b.bottom && uv.y <= b.top
  })
}
function mount(
  p: T.Group,
  slot: Place,
  width: number,
  height: number,
  innerWidth: number,
  innerHeight: number,
  depth: number,
) {
  const w = works.find((a) => a.slot === slot)!
  const mat = surface.get(w.plate)!
  const tex = mat.map!.image
  const { left, right, top, bottom } = bounds(w)
  // Inset past the painted seams. Crop symmetrically to preserve the native aspect ratio.
  const fit = Math.max(
    innerWidth / ((right - left) * tex.width - 12),
    innerHeight / ((top - bottom) * tex.height - 12),
  )
  const du = innerWidth / (fit * tex.width),
    dv = innerHeight / (fit * tex.height)
  const g =
    w.finish === 'round'
      ? new T.CircleGeometry(innerWidth / 2, 112)
      : new T.PlaneGeometry(innerWidth, innerHeight)
  const uv = g.attributes.uv
  for (let i = 0; i < uv.count; i++)
    uv.setXY(
      i,
      (left + right) * 0.5 + (uv.getX(i) - 0.5) * du,
      (bottom + top) * 0.5 + (uv.getY(i) - 0.5) * dv,
    )
  const image = mesh(p, mat, g, 0, 0, depth, false)
  // Record world poses once, before the static architecture is merged.
  let scene: T.Object3D = p
  while (scene.parent) scene = scene.parent
  if (!walls.has(scene)) walls.set(scene, new Map())
  const entries = walls.get(scene)!
  if (entries.has(slot)) throw Error('Duplicate artwork ' + w.title)
  entries.set(slot, {
    ...w,
    width,
    height,
    paintWidth: innerWidth,
    paintHeight: innerHeight,
    center: image.getWorldPosition(V()),
    normal: image.getWorldDirection(V()),
  })
}
// The mounting origin is the finished wall surface. A raised moulding, a fine lip
// and a recessed, warm cotton mount give ink prints a different edge from oils.
export function art(
  parent: T.Object3D,
  slot: Place,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  rot = 0,
) {
  const g = group(parent, x, y, z, rot)
  const finish = works.find((a) => a.slot === slot)!.finish
  const rail = finishes[finish]
  const size = Math.min(w, h, 1.3)
  const edge = finish === 'float' ? 0.014 : finish === 'brass' ? 0.019 : 0.025
  const paper = finish === 'ink' ? 0.076 : finish === 'oak' ? 0.05 : finish === 'walnut' ? 0.036 : 0
  const margin = edge + paper * size + 0.009
  const a = w - 2 * margin,
    b = h - 2 * margin
  box(g, 0x302521, 0, 0, 0.013, w - 0.006, h - 0.006, 0.028, 0, false)
  box(g, paper ? 0xf7eedb : 0x241d19, 0, 0, 0.03, w - 2 * edge, h - 2 * edge, 0.008, 0, false)
  for (const sign of [-1, 1]) {
    box(g, rail, 0, sign * (h - edge) * 0.5, 0.027, w, edge, 0.052, 0.002)
    box(g, rail, sign * (w - edge) * 0.5, 0, 0.027, edge, h - 2 * edge, 0.052, 0.002)
    const bevel = finish === 'ink' || finish === 'oak' ? 0xd6c5ad : gold
    box(g, bevel, 0, sign * (b + 0.006) * 0.5, 0.034, a + 0.012, 0.006, 0.005, 0, false)
    box(g, bevel, sign * (a + 0.006) * 0.5, 0, 0.034, 0.006, b, 0.005, 0, false)
  }
  if (!paper) box(g, 0x4c382b, 0, 0, 0.037, a, b, 0.008, 0, false)
  mount(g, slot, w, h, a, b, paper ? 0.035 : 0.042)
}
export function roundArt(p: T.Group) {
  const g = group(p, 0, 1.73, 0.035)
  ring(g, gold, 0, 0, 0.011, 0.844, 0.009).rotation.x = 0
  ring(g, night, 0, 0, 0.005, 0.804, 0.006).rotation.x = 0
  mount(g, 'lounge', 1.856, 1.856, 1.605, 1.605, 0.006)
}
