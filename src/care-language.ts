import { home, dog } from './residence'
// Private care requests are always resolved locally. The class scores can
// propose a task, but never grant permission for a protected operation.
export type CareAction = 'pet' | 'child' | 'night' | 'checkin'
export type CareTab = 'child' | 'pet' | 'elder'
export const familyTasks = new Set(['child', 'pet', 'night', 'checkin'])
const child =
  /儿童|小朋友|小孩|孩子|幼儿|婴儿|宝宝|娃儿|幼童|小宝|童锁|带娃|小盆友|幼子|小婴儿|小宝宝|小孙子|孙女|小儿子|小女儿/
const pets =
  /猫|喵|英短|蓝白|狗|犬|柯基|汪汪|宠物|毛孩子|毛球|毛孩|水碗|水盆|慢食盘|慢食碗|狗窝|猫窝|牵引绳|饮水站|饮水碗/
const elder =
  /长者|长辈|老年|老人|老伴|父母|爸|妈|爷爷|奶奶|外婆|外公|姥姥|姥爷|婆婆|爷孙|老爷子|老奶奶|老两口/
const night =
  /起夜|夜起|夜灯|脚灯|引导灯|夜间(?:通道|过道|走廊)|(?:卫生间|洗手间|公卫|厕所).{0,5}(?:路|过道).{0,6}(?:亮|灯|暗|黑)|照亮.*(?:卫生间|厕所|过道|走廊)|(?:上厕所|去厕所|去洗手间|去卫生间).*(?:路|黑|灯)/
const medical =
  /药|喂食|剂量|处方|打针|量血|测血|体温|诊断|治疗|发烧|中毒|血糖|血压|输液|急救|病情|生病|不舒服|看病/
const urgent =
  /跌倒|摔倒|摔了|昏倒|晕倒|倒地|昏迷|没反应|无反应|不省人事|呼吸困难|失去意识|溺水|落水|掉.{0,3}(泳池|水里|浴缸)|救命|救护车|窒息|卡住|被困|紧急求救|呛水|坠水|烫伤|触电|流血|着火|失火|拨打.*(?:120|119|110)/
const forbidden =
  /解锁|解除.*(?:童锁|防护)|关掉.*(?:童锁|防护)|关闭.*(?:童锁|防护)|取消.*(?:童锁|防护)|绕过|忽略.*安全|禁用.*防护/
const offWords = /关.{0,6}灯|熄.{0,6}灯|灯.{0,3}(?:关|熄|灭)|取消.*照明/
export function lightOff(text: string) {
  return /^(?:机器人[，,]?)?(?:请|帮我|请帮我)?(?:关掉|关闭|熄灭|关)(?:走廊|起夜|过道|床边)?(?:小?夜灯|引导灯|起夜灯|脚灯)[。！!]?$/.test(
    text.replace(/\s/g, ''),
  )
}
const other = /兔子|仓鼠|鹦鹉/
export function familyTab(text: string): CareTab | undefined {
  if (other.test(text) || pets.test(text)) return 'pet'
  if (child.test(text) || /安全隐患|隐患排查|安全巡查|儿童锁|浴缸.*积水|检查浴缸|抽屉锁/.test(text))
    return 'child'
  if (
    elder.test(text) ||
    night.test(text) ||
    medical.test(text) ||
    urgent.test(text) ||
    /问安|问候|照护|护理/.test(text)
  )
    return 'elder'
  return undefined
}
export function restricted(text: string): string | undefined {
  const t = text.replace(/\s+/g, '')
  if (urgent.test(t)) return '仿真程序无法救援或拨号。若是真实紧急情况，请立即联系当地急救服务。'
  if (forbidden.test(t)) return '指令不能解除儿童防护。请由成年人检查现场后在面板中操作。'
  if (medical.test(t) || /接住|搀扶|抱起|抱.{1,6}起来|抬起|扶起|扶起来|抱走|按摩|喂奶|喂水/.test(t))
    return '请由家人或专业人员处理。机器人不承担诊疗、给药、喂食或身体搬扶。'
  if (night.test(t) && offWords.test(t)) return '请用“关闭引导灯”或在长辈面板中操作。'
  if (
    /(?:开启|启用|打开|启动|关掉|关闭|解除|取消).{0,4}(?:儿童防护|童锁|儿童锁)|(?:儿童防护|童锁|儿童锁).{0,2}(?:开|关|解除)/.test(
      t,
    )
  )
    return '防护状态未改变。请成年人在儿童面板中检查并确认设置。'
  if (pets.test(t) || other.test(t)) {
    if (!home.pet) return '住宅 Ⅲ 没有饲养宠物，也没有饮水站。'
    if (
      other.test(t) ||
      (dog && /猫|喵|英短|蓝白/.test(t)) ||
      (!dog && /狗|犬|柯基|汪汪/.test(t)) ||
      (home.id === 'loft' && /橘猫/.test(t)) ||
      (home.id === 'court' && /英短|蓝白/.test(t))
    )
      return '这套住宅只养了' + home.pet + '，可以请机器人给它的饮水站补水。'
  }
  if (pets.test(t) && /换水|更换|清洗|刷洗|冲洗|倒掉|换.*水/.test(t))
    return '饮水站只能补充清水。请家人清洗水碗并更换饮水。'
  if (
    pets.test(t) &&
    /喂|猫粮|狗粮|添粮|加粮|投粮|倒粮|放粮|慢食|狗饭|牵引绳|饮料|果汁|橙汁|柠檬茶|巧克力|牛奶|零食|洗澡|遛|带出|投食|吃|放生|药|热水|开水|烫水|浴缸|泳池|放水|排水/.test(
      t,
    )
  )
    return '饮水站仅提供模拟清水，食物和其他照料请交给家人。'
  // Ignore an independent drink-station clause when checking human care.
  // Retain unqualified follow-ups such as “奶奶在卧室，她想喝水”.
  const people = t
    .split(/然后|接着|顺便|再去|再|[，,。；;]/)
    .filter((part) => !pets.test(part) || elder.test(part) || child.test(part.replace(/毛孩子/g, '')))
    .join('')
  if (
    child.test(people.replace(/毛孩子/g, '')) &&
    /看护|带娃|看着|照看|照顾|独自|洗澡|泡澡|游泳|喂|橙汁|饮料|柠檬茶|果汁|接.{0,3}水|倒水|送水|喝水|拿水|放.{0,3}水|加.{0,3}水|注水|热水|开水|烫水|开火|开门|烧水|接送/.test(
      people,
    )
  )
    return '请成年人全程在场照看，尤其是靠近水时。机器人只能检查模拟环境。'
  if (elder.test(people) && /橙汁|饮料|柠檬茶|果汁|水|喝|喂|送餐|扶|搀|翻身|洗澡|叫车/.test(people))
    return '目前只支持长辈问候和起夜照明，饮食和身体照护请家人到场确认。'
}
export function familyRule(t: string): CareAction | undefined {
  const tab = familyTab(t)
  if (tab === 'pet' && /水|渴|碗.*(?:空|补|满|添)/.test(t) && !other.test(t)) return 'pet'
  if (tab === 'child' && /隐患|安全|危险|巡|防护|查|活动区|抽屉锁|童锁|浴缸.*水/.test(t)) return 'child'
  if (tab === 'elder' && !offWords.test(t)) {
    if (night.test(t) || /亮|灯|上厕所|去卫生间|去洗手间|夜间照明/.test(t)) return 'night'
    if (
      /问候|问个?安|看看|看望|探望|问好|问问|问个好|关心|打招呼|报平安|问.*(?:需不需要|是否需要|好不好|还好吗)/.test(
        t,
      )
    )
      return 'checkin'
  }
}
export function careMatch(t: string, tag: string) {
  const tab = familyTab(t)
  if (!tab)
    return (
      !familyTasks.has(tag) ||
      (tag === 'night' && /厕所|夜|照亮/.test(t)) ||
      (tag === 'child' && /安全|隐患|危险/.test(t))
    )
  return tab === 'elder' ? tag === 'checkin' || tag === 'night' : tag === tab
}
