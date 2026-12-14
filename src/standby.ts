import { home } from './residence'

export const waitPlaces = {
  waitLounge: '客厅',
  waitDining: '餐厅',
  waitStudy: '书房',
  waitKitchen: '厨房',
  waitEntry: '玄关',
  waitMain: '主卧',
  waitSecond: '次卧',
  waitGuest: '客卧',
  waitChild: '儿童房',
  waitElder: '长辈房',
  waitSofa: '沙发旁',
  waitTable: '茶几旁',
  waitDesk: '书桌旁',
  waitHere: '原地',
} as const
export type WaitTask = keyof typeof waitPlaces
const keys = Object.keys(waitPlaces) as WaitTask[]
export const waitTitles = Object.fromEntries(
  keys.map((k) => [k, k === 'waitHere' ? '原地等候' : '去' + waitPlaces[k] + '等候']),
) as Record<WaitTask, string>
export function isWait(k: string): k is WaitTask {
  return Object.hasOwn(waitPlaces, k)
}
export const bedroomStops = keys.filter(
  (k) => /卧|儿童房|长辈房/.test(waitPlaces[k]) && home.wing.some((z) => z.label === waitPlaces[k]),
)
export const stops: WaitTask[] = [
  'waitLounge',
  'waitDining',
  'waitStudy',
  'waitKitchen',
  'waitEntry',
  ...bedroomStops,
  'waitSofa',
  'waitTable',
  'waitDesk',
  'waitHere',
]
export function waitRoom(k: WaitTask) {
  if (k === 'waitSofa' || k === 'waitTable') return '客厅'
  if (k === 'waitDesk') return '书房'
  return waitPlaces[k]
}
