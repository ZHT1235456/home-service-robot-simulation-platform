import { drinkId, type DrinkTask } from './drinks'
import { sites } from './delivery'
import { targets } from './placement'

// A drink order creates a serving. A request to move the cup leaves its contents alone.
const juice = /橙汁|橘子?汁|鲜橙|果汁/
const tea = /柠檬(红|绿)?茶|冰红茶|[杯喝]茶(?!几|室)/
const beverage = /饮料(?!杯)|饮品|喝的/
const pour =
  /杯(?:子|装|的)?(?:直饮|常温|纯净|饮用|凉白开)?水|直饮水|常温水|纯净水|(?:倒|装|接|盛|打)(?:一?点|一些|满|好|一?杯)?水(?!瓶|壶|果|杯|碗|盆|槽)|饮水机.{0,7}(?:接|倒|取|送)|(?:送|喝|拿|取|来|带)(?:一?[点些]儿?)?白?水(?!瓶|壶|果|杯|碗|盆|槽|管|龙头)|水送到书房/
const excluded =
  /浴缸|水槽|水龙头|清洁|马桶|洗澡|浇|倒掉|水碗|饮水站|水盆|宠物|开水|滚水|热水|加热|烧水|水壶|温水澡|矿泉|水瓶|瓶装水|一?瓶(?:冰|纯净|饮用|常温)?水|冰箱里?的?水|(?:冰箱|冷藏)(?:里|中)?(?:拿|取|带|送)(?:瓶|一瓶)?水|冷藏水|冷冻|打扫|擦桌|儿童房|换水|关水|停水|取消|介绍|在哪里买|哪里有|在哪里|怎么|为什么|多少钱|几杯|能喝|想不想/
export function drinkRequest(s: string): DrinkTask | 'unsupported' | undefined {
  const choice = juice.test(s)
    ? 'orange'
    : tea.test(s)
      ? 'lemon'
      : beverage.test(s)
        ? 'choice'
        : pour.test(s)
          ? 'pure'
          : undefined
  if (!choice || excluded.test(s)) return
  if (/饮水机/.test(s) && /(?:开|关|拔|接上|检查|修理|清理)(?:一下|掉|上)?饮水机/.test(s) && !/杯/.test(s))
    return 'unsupported'
  if (
    /咖啡(?!桌)|牛奶|苹果汁|西瓜汁|可乐|雪碧|气泡水|苏打水|奶茶|汽水|啤酒|冰水|一壶|两杯|[2-9]杯|瓶.{0,3}(?:橙汁|柠檬茶|饮料|果汁)/.test(
      s,
    )
  )
    return 'unsupported'
  if (/卧室|主卧|次卧|客卧|床头|沙发|阳台|地下|楼上|二楼|露台|浴室|卫生间|窗台|书廊|茶室|床边/.test(s))
    return 'unsupported'
  const found = sites.filter((site) => targets[site].test(s))
  if (found.length > 1 || (/书房/.test(s) && found.length && !['Desk', 'Shelf'].includes(found[0])))
    return 'unsupported'
  if (found.length) return drinkId(choice, found[0])
  return drinkId(
    choice,
    /客厅/.test(s)
      ? 'Lounge'
      : /餐厅/.test(s)
        ? 'Dining'
        : /(?:送|放|拿|端)(?:去|到|在|回)?厨房/.test(s)
          ? 'Counter'
          : 'Desk',
  )
}
export function joinDrinkOrder(text: string) {
  return text
    .replace(
      /(?:不要|不用|别)(?:去|从)?(?:冰箱|冷藏室)(?:里)?(?:取|拿|取出|拿出)?(?:瓶装水|矿泉水|一?瓶水|水)?[，,]?(?=.{0,10}(?:接|倒|来|饮水机|果汁|橙汁|柠檬茶|送水))/g,
      '',
    )
    .replace(/(口渴了?|渴了)[，,](?=.{0,12}(?:水|汁|饮料|茶))/g, '')
    .replace(
      /((?:接|倒|装|送|拿|来|喝)[^，,。；;]{0,14}(?:水|饮料|橙汁|果汁|柠檬茶))[，,]?(?:然后|再|接着)?(?=(?:把它)?(?:送|端|放|拿)(?:到|去|在|给|往))/g,
      '$1',
    )
    .replace(
      /(拿|取)(?:一个|个|只|一只)?(?:空杯子?|水杯|随行杯|杯子)[，,]?(?:然后|再|去)?(?=.{0,7}(?:接|倒|装)(?:满|一?杯)?(?:水|纯净水|常温水|橙汁|果汁|柠檬茶))/g,
      '',
    )
}
export function cupRequest(text: string, previousCup = false) {
  if (/宠物|鱼缸|水碗|咖啡|水瓶|瓶装|洗碗机|马桶|浇花|哪里|怎么|为什么|能喝|水壶|酒杯|茶具/.test(text)) return
  const cup = /杯|杯具/.test(text) || (previousCup && /它|洗|冲/.test(text))
  const rinse =
    /洗一下|洗洗|冲洗|涮|清洗|洗干净|洗净|洗一洗|洗个|刷洗|冲一冲|冲下|冲一下|洗(?:掉|杯)|洗$/.test(text)
  const discard = /(?:倒|泼|清)(?:掉|出去|空|光|了|干净)|倒(?:进|入|在|到).{0,5}(?:水槽|下水道|洗碗池)/.test(
    text,
  )
  if (cup && rinse) return 'rinseMug'
  if (discard && (cup || /橙汁|果汁|柠檬茶|饮料|饮品|剩水|剩下的水/.test(text))) return 'emptyMug'
}
