import { places, sites, type Site } from './delivery'

// A serving is measured at the cup, not at the pump. Coordinates are in metres.
export const servings = {
  pure: { name: '常温水', color: 0x96d9ee, accent: '#92def2' },
  orange: { name: '橙汁', color: 0xff9826, accent: '#ffb452' },
  lemon: { name: '柠檬茶', color: 0xbb6325, accent: '#efc878' },
}
export type Flavor = keyof typeof servings
export const flavors = Object.keys(servings) as Flavor[]
export const servingML = 400
export const fountain = {
  x: -5.187,
  y: 0.897,
  z: -4.485,
  nozzle: 0.312,
  // The tray and the full area swept by the cup must remain clear.
  overlaps(x: number, z: number, w: number, d: number) {
    return Math.abs(x - this.x) < 0.172 + w / 2 && z - d / 2 < this.z + 0.122
  },
}
export const cupHome = [-3.738, fountain.y, -4.317]
type Choice = Flavor | 'choice'
export type DrinkTask = `${Choice}${Site}`
export const drinkTasks = {} as Record<DrinkTask, string>
const orders = {} as Record<DrinkTask, { flavor: Choice; site: Site }>
export const drinkId = (flavor: Choice, site: Site): DrinkTask => `${flavor}${site}`
for (const flavor of [...flavors, 'choice'] as const)
  for (const site of sites) {
    const id = drinkId(flavor, site)
    orders[id] = { flavor, site }
    const name = flavor === 'choice' ? '饮料' : servings[flavor].name
    drinkTasks[id] = '送' + name + '到' + (site === 'Desk' ? '书房' : places[site])
  }
export function isDrink(k?: string): k is DrinkTask {
  return !!k && Object.hasOwn(orders, k)
}
export function orderFor(k: DrinkTask) {
  return orders[k]
}
export const machineName = '饮水机'
export const cupJobs = { emptyMug: '倒掉剩余饮料', rinseMug: '冲洗随行杯' }
export type CupJob = keyof typeof cupJobs
export function isCupJob(k?: string): k is CupJob {
  return !!k && Object.hasOwn(cupJobs, k)
}
