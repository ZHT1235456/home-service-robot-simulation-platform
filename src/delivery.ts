import type { Kind } from './objects'

// Stable task IDs keep an object and its destination together in the planner,
// the confirmation card and the action selected from the object menu.
export const places = {
  Lounge: '茶几',
  Dining: '餐桌',
  Desk: '书桌',
  Media: '电视柜',
  Shelf: '书架',
  Counter: '厨房台面',
  Rack: '沥水架',
  Cold: '冰箱冷藏层',
} as const
export type Site = keyof typeof places
export type Place = (typeof places)[Site]
export type Delivery = `${Kind}${Site}`
export const sites = Object.keys(places) as Site[]
export const nouns: Record<Kind, string> = {
  book: '书',
  remote: '遥控器',
  water: '瓶装水',
  file: '文件',
  toy: '小熊',
  plate: '餐盘',
  coffee: '咖啡',
  mug: '随行杯',
}
export function deliveryId(k: Kind, site: Site): Delivery {
  return `${k}${site}`
}
export const deliveryNames = {} as Record<Delivery, string>
const routes = {} as Record<Delivery, { kind: Kind; place: Place }>
for (const kind of Object.keys(nouns) as Kind[])
  for (const site of sites) {
    const key = deliveryId(kind, site),
      place = places[site]
    routes[key] = { kind, place }
    deliveryNames[key] = nouns[kind] + '放到' + (site === 'Shelf' ? '书房书架' : place)
  }
export function isDelivery(task: string): task is Delivery {
  return Object.hasOwn(routes, task)
}
export function deliveryFor(task: Delivery) {
  return routes[task]
}
