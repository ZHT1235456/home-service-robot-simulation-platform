import { deliveryId, nouns, sites, type Delivery, type Site } from './delivery'
import type { Kind } from './objects'

// Identify the prop before considering the destination. In particular, 茶几
// and 餐桌 in a transfer request are not instructions to tidy a whole room.
const props: Record<Kind, RegExp> = {
  water: /瓶装水|水瓶|瓶(?:矿泉|饮用|冰)?水|矿泉水|饮用水|水(?=放|摆|拿|送|挪|移|搁)/,
  remote: /[遥摇]控(?:器|板)?/,
  book: /书(?!架|房|柜|橱|桌|廊|包|店|签|法|写|页|画)|课本|小说/,
  toy: /小熊(?:玩具)?|玩具|玩偶|布偶|公仔|泰迪熊|娃娃/,
  plate: /空?餐盘|盘子|空盘|碟子|饭盘|盘(?=放|摆|送|挪|移)/,
  mug: /随行杯|紫色的?杯子?|紫杯|空杯子?|水杯|饮料杯/,
  coffee: /咖啡(?!桌|机)(?:杯)?|(?<!空|水|紫|随行|饮料|紫色|紫色的)杯子/,
  file: /私人文件|文件夹?|资料|文档/,
}
export const targets: Record<Site, RegExp> = {
  Shelf: /书架|书柜|书橱/,
  Desk: /书桌|写字台|办公桌/,
  Media: /电视机?柜|影音柜/,
  Lounge: /茶几|咖啡桌/,
  Dining: /餐桌|饭桌/,
  Counter: /厨房(?:的)?(?:操作|料理|工作|厨)?台(?:面)?|厨台|料理台|操作台|橱柜台面|台面/,
  Rack: /沥水架|滤水架|沥干架|碗碟架|水槽|洗碗池/,
  Cold: /冰箱|冷藏(?:室|层|区|格)/,
}
export type PlacementIssue = 'unsupported' | { clarify: Kind }
type Matched = Delivery | 'book' | 'file' | 'coffee' | PlacementIssue
export const mentionedItems = (t: string) => (Object.keys(props) as Kind[]).filter((k) => props[k].test(t))

// Expand the shared predicate in “把咖啡和文件都放到书桌上” before splitting
// the command. A conjunction between full commands keeps its original scope.
export function expandTransfers(t: string) {
  return t
    .replace(
      /(?:不要|别)把([^，,。；;]{1,18}?)放[^，,。；;]{0,20}[，,](?:请|改为|改)?(?=放(?:[到回在上进]|书架|书桌|书柜|电视柜|茶几|餐桌|冰箱|厨房|沥水架))/g,
      '把$1',
    )
    .replace(/(?:拿起来?|取出|取下来)[，,]?(?:然后|接着|再)(?:把它)?(?=放|摆|搁|送到)/g, '')
    .replace(
      /([^，,。；;]+?)((?:都|一起)?(?:放|摆|送|拿|搁|挪|移)(?:到|在|回|进|入|上)[^，,。；;和、]+)(?=[，,。；;]|$)/g,
      (full, prefix: string, suffix: string) => {
        const parts = prefix.split(/和|、|以及/)
        if (
          parts.length < 2 ||
          !parts.every((part) => mentionedItems(part).length === 1 && !/放|送到|收好/.test(part))
        )
          return full
        return parts.map((part) => part + suffix).join('和')
      },
    )
}

export function placement(t: string, implied?: Kind): Matched | undefined {
  if (
    implied &&
    /^(?:把它|将它)?(?:放|摆|送|移|挪|拿|搁)(?:到|回|在|去|进|上)/.test(t) &&
    !mentionedItems(t).length
  )
    t = nouns[implied] + t
  const items = mentionedItems(t)
  if (!items.length) {
    if (
      /书架|书柜|书橱|书包|书签|书法|书店/.test(t) ||
      (/(?:放|摆|搁|搬|移|挪|送|拿)(?:到|回|在|进|上)/.test(t) && sites.some((site) => targets[site].test(t)))
    )
      return 'unsupported'
    return
  }
  if (
    /读|看书|讲故事|推荐|介绍|在哪里|在哪儿|哪本|几本书[？?]|有.{0,4}书[吗呢？?]|什么书|书[名单]|找书|翻书/.test(
      t,
    )
  )
    return 'unsupported'
  const k = items[0]
  // In a cleanup request the table is the thing to wipe. Only an explicit
  // transfer verb can turn it into the destination of the plate.
  if (
    k === 'plate' &&
    /擦(?:一下|干净|拭)?(?:餐|饭)?桌/.test(t) &&
    !/放|摆|送|拿|搁|移|挪|搬|收[到回进]/.test(t)
  )
    return
  const item = props[k].exec(t)!
  const before = t.slice(0, item.index)
  const tail = t.slice(item.index + item[0].length).replace(/^(本|籍)/, '')
  const verb = /放|摆|搁|送|拿|带|收|归|还|移|搬|插|塞|上架|挪|置|存|取/.test(t)
  if (!verb) return
  const locationFirst = before.match(
    /(?:在|往|向)(.+?)(?:放|摆|搁|收|插)(?:上|好|回|入|进)?(?:这本|那本|一本|精装|一杯|一只|一份|一个|一个小)?$/,
  )
  const to =
    locationFirst?.[1] ??
    tail.replace(/^.*(?:放|摆|送|搁|带|搬|挪|移|插|塞|存|置|收到|收进|收回|还到|还回|拿到|拿去)/, '')
  const ask = { clarify: k }
  const matches = sites.filter((site) => targets[site].test(to))
  if (
    /二[层楼]|2楼|楼上|书廊|茶室|卧室|床|沙发|阳台|玄关|窗|抽屉|鞋柜|柜顶|地上|旁|下面|上方|最高|最底|最上|最下|第.{1,3}[层格排]|指定|左边|右边|或|冷冻|冰箱(?:的)?(?:顶|上|外)/.test(
      to,
    )
  )
    return ask
  if (matches.length > 1 || (matches.length && items.length > 1)) return ask
  if (matches.length === 1) {
    const site = matches[0]
    if (
      (/客厅/.test(to) && site !== 'Lounge' && site !== 'Media') ||
      (/书房/.test(to) && site !== 'Shelf' && site !== 'Desk') ||
      (/餐厅/.test(to) && site !== 'Dining') ||
      (/厨房/.test(to) && !['Counter', 'Rack', 'Cold'].includes(site))
    )
      return ask
    return deliveryId(k, site)
  }
  // A bottled drink order uses the same room defaults as the drink menu.
  // Keep generic object moves (e.g. 把水瓶放到客厅) on the clarification path.
  if (k === 'water' && items.length === 1 && /送|拿|取|带/.test(t) && !/把|将|水瓶|放|摆|挪|移|搁/.test(t)) {
    const room =
      /^(?:到|去|往|给)?(客厅|餐厅)[吧吗呀呢啊哦呗！!。？?]*$/.exec(to)?.[1] ??
      (/^[吧吗呀呢啊哦呗！!。？?]*$/.test(tail)
        ? /(客厅|餐厅)(?:送|拿|取|带)一?$/.exec(before)?.[1]
        : undefined)
    if (room) return deliveryId(k, room === '客厅' ? 'Lounge' : 'Dining')
  }
  if (/书房/.test(to) && !/桌|柜|架|凳|椅|台/.test(to)) {
    if (k === 'book') return 'book'
    if (k === 'file') return 'file'
    if (k === 'water') return
  }
  if (/^(?:回去|起来|好|原处|回原位|回原处)[吧吗啦呀呢啊哦呗！!。？?]*$/.test(to)) return
  if (/到|在|进|往|桌|架|厅|室|房|柜|台|椅|上面|那边|箱|厨房/.test(to)) return ask
  if (k === 'book') return /收|归|还|上架|放好|放回|放整齐|摆好/.test(t) ? 'book' : ask
  if ((k === 'coffee' || k === 'mug' || k === 'file') && /放|送|拿|挪|移|摆|搁/.test(t)) return ask
  if (/(?:放|摆|搁|移|挪)(?:到|去|回)?(?:这里|那里|那|这|这儿|那儿|给我)/.test(tail)) return ask
}
