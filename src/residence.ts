// Room extents and service coordinates are in metres. Origin stays fixed at the kitchen end.
export type Zone = { label: string; left: number; right: number; entry?: number; width?: number }
const zone = (label: string, left: number, right: number, entry?: number, width = 1.16): Zone => ({
  label,
  left,
  right,
  entry,
  width,
})
const wet = zone('公卫', -3.65, -2.11, -2.825, 1.02)
const ensuite = zone('主卫', 1, 2.55)
const family = {
  id: 'court',
  name: 'Ⅰ',
  entry: { x: -7, z: 0.079, yaw: Math.PI / 2, w: 1.246, h: 2.39 },
  pet: '橘猫',
  petZ: -1.4,
  fridgeZ: -2.68,
  area: 140,
  right: 7,
  summary: '三室两厅两卫',
  note: '横厅 · 西侧玄关与半开放厨房',
  palette: ['#e5c398', '#b57e55', '#835738', '#dad0be', '#768578', '#bd673b', '#f5ede1'],
  wing: [
    zone('书房', -7, -3.65, -4.576, 1.214),
    wet,
    zone('次卧', -2.11, 1, 0.173, 1.111),
    ensuite,
    zone('主卧', 2.55, 7, 3.303, 1.088),
  ],
  lounge: 0,
  dining: 0,
  media: 0,
  charge: 0,
  balcony: true,
}
export const homes = [
  family,
  {
    id: 'loft',
    name: 'Ⅱ',
    entry: { x: 5.4, z: 0.156, yaw: -Math.PI / 2, w: 1.264, h: 2.4 },
    pet: '蓝白英短',
    petZ: -0.41,
    fridgeZ: -2.61,
    area: 124,
    right: 5.4,
    summary: '两室两厅一卫',
    note: '纵向餐厨 · 窗边卡座与独立家务间',
    palette: ['#e8d6bd', '#cfac80', '#967150', '#afc4c5', '#496e7a', '#d5a758', '#f1eee6'],
    wing: [
      zone('餐厅', -7, -3.65, -5.32, 3.22),
      wet,
      zone('书房', -2.11, 1.24, -0.81, 1.58),
      zone('主卧', 1.24, 5.4, 4.264, 1.164),
    ],
    lounge: 0.205,
    dining: -3.95,
    media: -2.34,
    charge: -0.68,
    balcony: false,
  },
  {
    id: 'garden',
    name: 'Ⅲ',
    entry: { x: 6.053, z: -5, yaw: 0, w: 1.465, h: 2.49 },
    pet: null,
    petZ: 0,
    fridgeZ: -2.89,
    area: 168,
    right: 9.8,
    summary: '四室两厅两卫',
    note: '双厅围庭 · 天窗花园与钢琴书廊',
    palette: ['#be9470', '#865635', '#503a32', '#b7af9e', '#bd8057', '#874f39', '#e2ded3'],
    wing: [
      zone('长辈房', -7, -3.65, -4.43, 1.254),
      wet,
      zone('儿童房', -2.11, 1, 0.419, 1.034),
      ensuite,
      zone('主卧', 2.55, 6.45, 3.37, 1.165),
      zone('书房', 6.45, 9.8, 8.274, 2.552),
    ],
    lounge: -3.858,
    dining: 4.87,
    media: -6.064,
    charge: 0.38,
    balcony: true,
  },
  {
    id: 'villa',
    name: 'Ⅳ',
    entry: { x: 6.916, z: -5, yaw: 0, w: 1.624, h: 2.913 },
    pet: '柯基',
    petZ: -2.45,
    fridgeZ: 0.56,
    area: 310,
    right: 12,
    summary: '双层庭院别墅',
    note: '挑空会客厅 · 泳池、壁炉与长岛台',
    palette: ['#cfaf87', '#b18156', '#684638', '#e5cdae', '#ca8d66', '#9e533d', '#f0e5cf'],
    wing: [
      zone('家务间', -7, -3.65, -4.48),
      wet,
      zone('客卧', -2.11, 1, 0.173, 1.11),
      zone('主卫', 1, 3.95),
      zone('主卧', 3.95, 7.62, 4.846, 1.22),
      zone('书房', 7.62, 12, 8.56, 1.066),
    ],
    lounge: 1.75,
    dining: 0.381,
    media: 1.41,
    charge: 0.21,
    balcony: false,
  },
]
export const homeKey = 'oriel.residence'
const query = new URLSearchParams(location.search)
const pick =
  location.hostname === '127.0.0.1' && query.has('test') ? query.get('house') : localStorage.getItem(homeKey)
export const home = homes.find((h) => h.id === pick) ?? family
export const dog = home.pet === '柯基'
export const studio = home.id === 'loft',
  garden = home.id === 'garden',
  villa = home.id === 'villa'
export const northEdge = villa ? -10.5 : -5
export const study = home.wing.find((r) => r.label === '书房')!,
  suite = home.wing.find((r) => r.label === '主卧')!
export const officeDX = study.left + 7
export const balconyDX = home.right - 7
export const bedX = studio ? 3.16 : garden ? 4.73 : 4.941
// The dining nook in II faces north. Positive offsets are always on the serving side.
export const diningFrame = (h: typeof home) => ({
  x: -1.37 + h.dining,
  z: h.id === 'loft' ? 2.533 : -2.533,
  side: h.id === 'loft' ? -1 : 1,
})
export const diningRoom = diningFrame(home)
export const lampX = villa ? 1.27 : studio ? 2.092 : garden ? 0.26 : 0.834
export const lampZ = studio ? -4.419 : garden ? -3.236 : -4.214
// Keep the reading lamp base away from the household route and the shade clear of the seascape.
export const shadeX = studio ? lampX - 0.836 : lampX,
  shadeZ = studio ? lampZ + 0.463 : lampZ
export const deck = home.right - 1.18
export const cx = (r: Zone) => (r.left + r.right) / 2
export const roomAt = (x: number) =>
  (home.wing.find((r) => x < r.right) ?? home.wing[home.wing.length - 1]).label
export const homeStore = home === family ? 'oriel.home.1' : 'oriel.home.1.' + home.id
// The refrigerator model faces local +Z, with the hinge at +X.
// Shelves, bottle, hand targets and base poses share this transform.
export const hinge = { x: 0.559, y: 0.615, z: 0.432, angle: 1.63, gripX: 1.231, gripZ: 0.061 }
export const coldDeck = { width: 1.018, depth: 0.69, thickness: 0.034, y: 0.862, z: 0.045 }
export const fridgeYaw = villa ? Math.PI : studio ? -Math.PI / 2 : Math.PI / 2
export function cold(x: number, y: number, z: number): [number, number, number] {
  if (studio) return [-3.765 - z, y, home.fridgeZ + x]
  return villa ? [-6.112 - x, y, home.fridgeZ - z] : [-6.531 + z, y, home.fridgeZ - x]
}
