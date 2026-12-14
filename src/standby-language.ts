import { bedroomStops, stops, waitPlaces, type WaitTask } from './standby'

// A location identifies a destination, never a household action by itself.
const aliases: Record<string, WaitTask | 'bedroom'> = {
  客厅: 'waitLounge',
  起居室: 'waitLounge',
  客廳: 'waitLounge',
  挑空客厅: 'waitLounge',
  餐厅: 'waitDining',
  餐桌: 'waitDining',
  饭桌: 'waitDining',
  饭厅: 'waitDining',
  书房: 'waitStudy',
  书桌: 'waitDesk',
  办公桌: 'waitDesk',
  厨房: 'waitKitchen',
  门口: 'waitEntry',
  大门口: 'waitEntry',
  玄关: 'waitEntry',
  入户门: 'waitEntry',
  家门口: 'waitEntry',
  沙发: 'waitSofa',
  茶几: 'waitTable',
  主卧: 'waitMain',
  次卧: 'waitSecond',
  客卧: 'waitGuest',
  儿童房: 'waitChild',
  长辈房: 'waitElder',
  客房: 'waitGuest',
  卧室: 'bedroom',
  房间: 'bedroom',
}
const names = Object.keys(aliases).sort((a, b) => b.length - a.length)
const location = new RegExp(names.join('|'))
const origin = new RegExp('^从(?:' + names.join('|') + ')(?:里|那边)?(?=回|到|去|来|走|移动|前往)')
const somewhere =
  /卫生间|浴室|洗手间|阳台|走廊|楼上|二楼|楼下|花园|露台|门外|家务间|厕所|阳光房|车库|院子|外面|那边|那里/
const waiting =
  /等我|等你|等人|等一|等着|等候|稍等|候着|陪我|陪陪我|呆|待命|待会|待一|待着|待在|待机|站着|站好|停在|停一|停着|停好|歇|休息|原地|过来|来找我|来陪我|在这|在那|等下|站住|别动|别走|停下|停住/
const clean =
  /收(?:拾|纳|好|掉|一下|一收|下|走|桌|干净|起来|餐|盘|空|茶|客|杂)|整理|清理|清洁|打理|打扫|擦|归位|整齐|乱(?!动|跑)|脏|污渍|撤盘|饭后|归置/
const work =
  /收|整|理|打扫|擦|归|乱|脏|弄|撤|洗|扫|放|送|拿|喝|水|端|倒|取|还回|带|巡|检查|回充|充电|补电|回桩|问候|叠|铺|拉平|抚平|拾|捡|搬|挪|摆|搁|移|回原|开灯/
const polite =
  /^(?:你好|机器人|小机器人|我想(?:要)?让|我希望|我想请|麻烦(?:一下)?|劳驾|请问|请|帮我|给我|让|叫|你能不能|能不能|可不可以|可以|能否|能|你|他|它|自己|先|就|只要|只需|直接|赶紧|快点|快|乖乖|安静地?|稍微|暂时|现在|要不|还是|算了|改成|换成|不如|一下子|把你自己|把自己|到时候)/
const end =
  /(?:就好(?:了)?|就行(?:了)?|就可以了?|可以吗|行吗|好吗|好不好|谢谢你?|吧|呀|嘛|啦|哈|哦|啊|呢|吗|呗|哟|咯|噢|[!！。？?])+$/
const walk =
  /^(?:去|来|到|回|在|回到|回去|返回|移到|移动到|走到|走去|开到|驶到|前往|过来|过来一下|过去|过去一下|过到|挪到|停到|停在|停靠在|停靠到|站在|留在|待在|呆在|守在|待到|等在|去一下|来到|到达|去趟|去一趟|去到|赶到|去往|转到|走|走回|跑到|出发去|过来在|过来到|先去|下楼去|下楼到|下楼回到)$/
// Parse a short sequence of motion and waiting phrases without ambiguous regex repetition.
const phrase =
  /^(?:你|就|先|再|去|来|过去|过来|回去|一下子?|下班|下|稍微|稍|安静地?|乖乖|好好|在那儿?|在那里|在那边|原地|那儿|那里|站着|站好|站住|站|待着|呆着|待命|待机|待|呆|候着|等候|等等|等着|等|停住|停下|停靠|停好|停着|停留|停|留着|歇一歇|歇歇|歇|休息|陪我|陪陪我|稍等|坐等|守着|陪着我|我们|我|家人|人|吃完饭|开完会|回来后|回来|回家|一下子?|一会儿再说|一?会儿?|片刻|一阵子?|一小会儿?|别走|别动|别乱跑|别乱动|不要动|不要走|别过来|不要过来|别挡路|就行|就好|就可以)/
function idleSuffix(s: string) {
  if (
    !/^(?:你|就|先|再|去|来|过|回|一下|下|稍|安静|乖乖|好好|在|原地|那|站|待|呆|候|等|停|留|歇|休息|陪|守|别|不要)/.test(
      s,
    )
  )
    return false
  while (s) {
    const word = phrase.exec(s)
    if (!word) return false
    s = s.slice(word[0].length)
  }
  return true
}
const quiet =
  /(?:其他|别的)?(?:什么|啥)?(?:事情?|东西|活儿?)?(?:也|都|先|暂时|记得)?(?:不用|不必|别|不要|不许|无需|不需要|不)(?:再|去|帮我|乱)?(?:干活|干|做事|做|收拾|整理|打扫|收纳|收|清理|碰|动)(?:这里的|任何|我的|那些|桌上的|茶几上的|其他|别的)?(?:东西|物品|玩具|小熊|遥控器|书|床铺|活|了|什么|啥)*(?:了)?/g

export type WaitPrompt = { title: string; choices: WaitTask[]; alternative?: 'tidy' | 'meal' }
export type WaitResponse = WaitTask | WaitPrompt | 'decline'
const where = (title: string): WaitPrompt => ({ title, choices: stops })
export function roomMention(s: string) {
  return location.test(s) || waiting.test(s) || somewhere.test(s)
}
export function cleanRequest(s: string) {
  return clean.test(s)
}
export function standbyRequest(raw: string): WaitResponse | undefined {
  const compact = raw.replace(/\s+/g, '').replace(end, '')
  if (!roomMention(compact)) return
  const compound = /然后|再去|[，,。；;、]|但是|但|和|之后|顺便/.test(compact)
  // Questions about a previous action and descriptions of a person's plans
  // do not instruct the robot to carry out that action.
  if (
    !compound &&
    (/^(?:我(?:刚|今天|已经|自己|准备|打算|正|先去|去|也去|没(?:有)?(?:让|叫|请))|我(?:想|要)(?!要?让|请).{0,3}去|我在.+(?:喝水|吃饭|看书|工作|等你)|谁|为什么|为啥|怎么|你怎么|你为什么|你刚|你是不是|你有没有|你刚才|你要去|你在哪|你(?:现在|还|已经)?在[^等待呆陪停]+吗[？?]?$)/.test(
      raw.replace(/\s+/g, ''),
    ) ||
      /(?:我来|我自己|不用你|自己来|已经|早就).{0,6}(?:收拾|清理|整理|打扫)|(?:收拾|整理|打扫|清理|擦)(?:完|过|好|干净)了|(?:挺|十分|已经|很|都|非常)(?:整齐|干净|整洁)|有没有|有什么|放哪|在哪里|在哪儿|几点|还有.{0,4}(?:水|饮料|茶|书|杯子)(?:吗|[？?])/.test(
        raw,
      ) ||
      /^(?:他|她|孩子|有人|大家|你们)(?:在|要|去)/.test(compact))
  )
    return 'decline'
  // Remove a "do nothing else" modifier only when the remainder still forms
  // a complete movement request. Leave negated transfers to their own parser.
  let request = compact
  while (polite.test(request)) request = request.replace(polite, '')
  if (/^(?:别动|别乱动|不要动|别走|站住|停下|原地|原地别动|在原地等我|不用动)$/.test(request))
    return 'waitHere'
  const here = /^(?:原地|(?:留|待|呆)?在这[里儿边]?|就地)(.*)$/.exec(request)
  if (here && (!here[1] || idleSuffix(here[1]))) return 'waitHere'
  let text = request
    .replace(quiet, '')
    .replace(/[，,；;。！!]/g, '')
    .replace(end, '')
  while (polite.test(text)) text = text.replace(polite, '')
  if (
    /^(?:等(?:等|着|候)?(?:我|我回来|我回家|一下|会儿?)?|待命|待机|稍等(?:一下)?|呆着|待着|停住|停一下|不动|保持不动)$/.test(
      text,
    )
  )
    return 'waitHere'
  const s = text
    .replace(origin, '')
    .replace(/(?:客厅|起居室)(?:里|的)?(?=沙发|茶几)|书房的?(?=书桌|办公桌)|餐厅的?(?=餐桌|饭桌)/g, '')
  const hit = location.exec(s)
  if (!hit) {
    if (
      /^(?:过来|过来一下|到我这儿来|来这边|去那里|过去等我|来陪我|去哪等我|等候位置|去等我|来找我)$/.test(
        text,
      )
    )
      return where('要我去哪里等你？')
    if (!compound && somewhere.test(text) && waiting.test(text) && !work.test(text))
      return where('这里还没有等候点，换个位置吧')
    return
  }
  const before = s.slice(0, hit.index)
  const after = s
    .slice(hit.index + hit[0].length)
    .replace(/^(?:的)?(?:那边|那儿|这里|里面|里边|旁边|边上|一旁|边儿|附近|旁|边|里|那|内|前面|前|区域)/, '')
  const dest = aliases[hit[0]]
  if (!compound && /^(?:我(?:要|在|到|来|回)|你们)/.test(compact) && !work.test(compact)) return 'decline'
  if (before.startsWith('在') && !after && /别(?:乱)?动|不要动/.test(request))
    return dest === 'bedroom'
      ? where('要我在哪间卧室等？')
      : stops.includes(dest)
        ? dest
        : where('请选择等候位置')
  if (!before && !after && /别|不要|不用|不必|不许|无需|不需要/.test(request)) return 'decline'
  const at = before === '在' || before === ''
  if ((at || walk.test(before)) && (!after || idleSuffix(after))) {
    if (dest === 'bedroom') {
      if (bedroomStops.length > 1) return { title: '要我在哪间卧室等？', choices: bedroomStops }
      return bedroomStops[0]
    }
    if (!stops.includes(dest)) return where('这套住宅没有' + waitPlaces[dest] + '，请选择等候位置')
    if (at && !after)
      return {
        title: '要我在' + waitPlaces[dest] + '做什么？',
        choices: [dest],
        alternative:
          dest === 'waitLounge' || dest === 'waitTable' ? 'tidy' : dest === 'waitDining' ? 'meal' : undefined,
      }
    return dest
  }
  if (
    !compound &&
    (at || walk.test(before)) &&
    /^坐(?:着|下|一?会儿?)?$/.test(after) &&
    dest !== 'bedroom' &&
    stops.includes(dest)
  )
    return { title: '我不能坐下，去' + waitPlaces[dest] + '停好可以吗？', choices: [dest] }
  if (!work.test(compact) && !compound) {
    if (waiting.test(s) && /或|还是/.test(s) && location.test(after)) return where('要我去哪个地方等你？')
    return 'decline'
  }
}
