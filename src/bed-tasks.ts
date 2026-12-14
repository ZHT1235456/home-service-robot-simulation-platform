import { home } from './residence'

export const bedsByRoom = {
  主卧: 'bedMain',
  次卧: 'bedSecond',
  客卧: 'bedGuest',
  儿童房: 'bedChild',
  长辈房: 'bedElder',
} as const
export type Bedroom = keyof typeof bedsByRoom
export type BedTask = (typeof bedsByRoom)[Bedroom]
export const bedTasks: Record<BedTask, string> = {
  bedMain: '整理主卧床铺',
  bedSecond: '整理次卧床铺',
  bedGuest: '整理客卧床铺',
  bedChild: '整理儿童房床铺',
  bedElder: '整理长辈房床铺',
}
export function isBedTask(k: string): k is BedTask {
  return Object.hasOwn(bedTasks, k)
}
export const bedrooms = (Object.keys(bedsByRoom) as Bedroom[]).filter((label) =>
  home.wing.some((z) => z.label === label),
)

export function beddingRequest(text: string) {
  const s = text
    .replace(/客房/g, '客卧')
    .replace(/小孩房|孩子的?房间/g, '儿童房')
    .replace(/老人房|父母房/g, '长辈房')
  if (
    !/(?:整理|理好|打理|收拾|收一下|铺|拉平|抚平|整好|理一理|理下|整一下|整一整|叠).{0,14}(?:床(?!头柜)|被子|被褥|床单|被单)|(?:床(?!头柜)|被子|被褥|床单|被单).{0,8}(?:整理|收拾|拉平|抚平|铺好|铺一下|铺平|理好|整好|理一理|弄平|打理|叠好)/.test(
      s,
    )
  )
    return
  if (/猫|狗|宠物|床头柜|把.{0,5}(书|咖啡|玩具|遥控器|文件|水瓶|杯子)/.test(s)) return
  const which = (Object.keys(bedsByRoom) as Bedroom[]).find((k) => s.includes(k))
  if (which) return bedrooms.includes(which) ? [bedsByRoom[which]] : []
  return /每|各个|所有|全部|全屋|全家|都|每张/.test(s)
    ? bedrooms.map((name) => bedsByRoom[name])
    : [bedsByRoom.主卧]
}
