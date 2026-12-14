import { joinDrinkOrder, drinkRequest, cupRequest } from './drink-language'
import { isDrink, isCupJob } from './drinks'
import { beddingRequest } from './bed-tasks'
import { deliveryFor, isDelivery } from './delivery'
import type { Kind } from './objects'
import { expandTransfers, mentionedItems, placement, type PlacementIssue } from './placement'
import { careMatch, familyRule, familyTab, familyTasks, restricted } from './care-language'
import net from './intent-model.json'
import type { Task } from './policy'
import { villa } from './residence'
import { conditionalParts, eventFor } from './schedule'
import { isWait } from './standby'
import { cleanRequest, standbyRequest } from './standby-language'

const vocabulary = new Map(net.vocab.map((w, i) => [w, i]))
const weights = new Int8Array(Uint8Array.from(atob(net.weights), (c) => c.charCodeAt(0)).buffer)
export function classify(text: string) {
  const words = new Set<number>()
  for (let i = 0; i < text.length; i++)
    for (let n = 1; n <= 2; n++) {
      const k = vocabulary.get(text.slice(i, i + n))
      if (k !== undefined) words.add(k)
    }
  const scores = net.bias.slice()
  for (const k of words)
    for (let j = 0; j < scores.length; j++) scores[j] += weights[k * scores.length + j] * net.scale
  const best = Math.max(...scores)
  const confidence = 1 / scores.reduce((sum, s) => sum + Math.exp(s - best), 0)
  const tag = net.labels[scores.indexOf(best)]
  return { tag, confidence }
}

const objects: Task[] = ['remote', 'book', 'toy']
const exclusions = /别(?!墅)|不要|不许|不必|无需|不用|不想|禁止|勿|保留|留下|别碰|不动|不收|跳过|除了/
const unsafe =
  /浴缸|洗澡|淋浴|龙头|放水(?!瓶)|加水|注水|排水|关水|停水|投球|浇水|浇花|水温|水管|漏水|水果|水壶|水电|冲水|热水|凉水澡|灯|电视(?!机?柜|机?的?[遥摇]控)|电影|读.{0,3}书|书房.*(?:打扫|整理)|(?:打扫|整理)书房|回到客厅|去客厅看看|在哪里|在哪儿|扫地|拖地|做饭|读书|看书|读给|帮我读|讲故事|挪动|搬走|移动家具|介绍|推荐|充电器|取消|暂停|不支持/
// Restrict the planner to skills that the scene actually implements.
function rules(t: string) {
  const out: Task[] = []
  if (/下楼|回到?一[楼层]|回到?1楼/.test(t)) return villa ? (['downstairs'] as Task[]) : out
  if (/上楼|二[楼层]|2楼|书廊|茶室/.test(t)) return villa ? (['upstairs'] as Task[]) : out
  if (/露台|庭院|泳池|院子/.test(t)) {
    if (villa) out.push('terrace')
    return out
  }
  if (/巡查|巡逻|巡视|巡一圈|看看家里|打理一下|整理一下家/.test(t)) out.push('patrol')
  if (/送水|喝水|拿.{0,4}水|取.{0,4}水|瓶.{0,2}水|饮用水|矿泉水|口渴|渴了|水送|^水$/.test(t))
    out.push('water')
  if (/餐盘|餐具|空盘|盘子|碗|擦桌|饭后|收桌|桌子擦/.test(t) || (/餐桌|餐厅|饭桌/.test(t) && cleanRequest(t)))
    out.push('meal')
  if (/遥控|摇控/.test(t)) out.push('remote')
  if (
    /书本|书籍|精装书|收.{0,2}书(?!房)|(?:把|动|碰|除了|除|跳过|留下|保留)书(?!房)|整理书(?!房)|本书|书放|^书$/.test(
      t,
    )
  )
    out.push('book')
  if (/玩具|公仔|玩偶|小熊|布偶|泰迪熊|娃娃/.test(t)) out.push('toy')
  if ((/收纳/.test(t) || (/茶几|客厅|起居室/.test(t) && cleanRequest(t))) && !out.length) out.push('tidy')
  if (/充电|回家|回桩|回充|补电|回基站/.test(t)) out.push('dock')
  return out
}

export interface CommandPlan {
  tasks: Task[]
  confirm: boolean
  unknown: boolean
  inferred: boolean
  focus?: ReturnType<typeof familyTab>
  warning?: string
  movement?: ReturnType<typeof standbyRequest>
  issue?: PlacementIssue
  signal?: ReturnType<typeof eventFor>
  scheduleError?: boolean
}
export function interpret(text: string, model = true): CommandPlan {
  const signal = eventFor(text)
  const parts = conditionalParts(text)
  if (!parts && !signal) return interpretActions(text, model)
  const empty = {
    tasks: [] as Task[],
    confirm: true,
    unknown: true,
    inferred: false,
    focus: familyTab(text),
    warning: restricted(text),
  }
  if (empty.warning) return empty
  if (signal) return { ...empty, signal }
  const result: Task[] = []
  if (parts?.length) {
    for (const part of parts) {
      const plan = interpretActions(part.text, model)
      if (!plan.tasks.length || plan.unknown || plan.warning || plan.issue)
        return { ...empty, scheduleError: true }
      if (part.gate) result.push(part.gate)
      result.push(...plan.tasks)
    }
    return { ...empty, tasks: result, unknown: false }
  }
  return { ...empty, scheduleError: true }
}

// Split by actual words. Splitting by individual characters breaks 充电后 and loses negation scope.
function interpretActions(text: string, model: boolean) {
  const warning = restricted(text)
  const focus = familyTab(text.replace(/\s/g, ''))
  if (warning) return { tasks: [] as Task[], confirm: true, unknown: true, inferred: false, focus, warning }
  const movement = standbyRequest(text)
  if (movement && (!focus || (movement !== 'decline' && /儿童房|长辈房/.test(text)))) {
    const tasks: Task[] = typeof movement === 'string' && isWait(movement) ? [movement] : []
    return {
      tasks,
      movement,
      confirm: !tasks.length,
      unknown: !tasks.length,
      inferred: false,
      focus: undefined,
      warning,
    }
  }
  const yes: Task[] = [],
    no = new Set<Task>()
  const excludedItems = new Set<Kind>()
  let issue: PlacementIssue | undefined
  let previous: Kind | undefined
  let inferred = false,
    unknown = false,
    negative = false
  for (const clause of expandTransfers(
    joinDrinkOrder(text.replace(/\s/g, '').replace(/能不能|可不可以|好不好/g, '')),
  )
    // Do not treat 再 in a prohibition as a fresh positive clause.
    .replace(/(别|禁止|不许|不需要|不要|不用|不必|无需|勿|不)再/g, '$1')
    .replace(
      /(清理|整理|收拾|擦)完([^，,。；;]{1,9}?)(?:后|就)(?=(?:去|到|回).{0,9}(?:待|呆|等|停|歇|休息))/g,
      '$1$2，然后',
    )
    .replace(/除了(.+?)(?:以外|之外)/g, '别动$1，')
    .replace(
      /([^，,。；;和、]{1,12}(?:(?:和|、|以及)[^，,。；;和、]{1,12})+)(?:都)?(?:不要|别|不许|勿|不用|不)(?:动|碰|收)/g,
      (full, list: string) =>
        list.split(/和|、|以及/).every((part) => mentionedItems(part).length === 1) ? '别动' + list : full,
    )
    .split(/(然后|接着|再|，|。|,|；|;|、|还有|最后|之后|顺便|但是|但|和|以及|并且|完成后|\n)/)) {
    if (!clause || /^(先|请|机器人|帮我|麻烦你)$/.test(clause)) continue
    if (/^(和|、|以及)$/.test(clause)) continue
    if (/^(然后|接着|再去|再|，|。|,|；|;|还有|最后|之后|顺便|但是|但|并且|完成后)$/.test(clause)) {
      negative = false
      continue
    }
    const family = familyRule(clause),
      tab = familyTab(clause)
    const stop = !tab ? standbyRequest(clause) : undefined
    if (typeof stop === 'string' && isWait(stop)) {
      if (!negative) yes.push(stop)
      previous = undefined
      continue
    }
    if (stop === 'decline' && !tab && !exclusions.test(clause) && !clause.includes('不')) {
      unknown = true
      previous = undefined
      continue
    }
    // Low-water descriptions and indirect questions can contain a non-negating 不.
    const scope =
      tab === 'pet'
        ? clause.replace(/够不够|不剩|不足|不够|不多/g, '')
        : tab === 'elder' && /问/.test(clause)
          ? clause.replace(/需不需要|要不要|想不想/g, '')
          : clause
    negative = negative || exclusions.test(scope) || /不(?!错|好意思)/.test(scope)
    if (negative && !tab) for (const k of mentionedItems(clause)) excludedItems.add(k)
    const beds = beddingRequest(clause)
    if (beds) {
      if (!beds.length) unknown = true
      for (const bed of beds)
        if (negative) no.add(bed)
        else yes.push(bed)
      previous = undefined
      continue
    }
    const washing = !tab ? cupRequest(clause, previous === 'mug') : undefined
    if (washing) {
      if (negative) no.add(washing)
      else if (washing === 'rinseMug' && yes.at(-1) === 'emptyMug') yes[yes.length - 1] = washing
      else yes.push(washing)
      previous = 'mug'
      continue
    }
    const serving = !tab ? drinkRequest(clause) : undefined
    if (serving && serving !== 'unsupported') {
      if (negative) no.add(serving)
      else yes.push(serving)
      previous = undefined
      continue
    }
    const directive =
      serving === 'unsupported' ? 'unsupported' : !tab ? placement(clause, previous) : undefined
    previous =
      !negative && typeof directive === 'string' && isDelivery(directive)
        ? deliveryFor(directive).kind
        : undefined
    if (typeof directive === 'object' || directive === 'unsupported') {
      if (negative && typeof directive === 'object') excludedItems.add(directive.clarify)
      else if (!negative) issue = directive
      unknown = true
      continue
    }
    if (
      !family &&
      ((unsafe.test(clause) && !(directive && isDelivery(directive) && /挪动|搬走|回到客厅/.test(clause))) ||
        (!villa && /露台|庭院|泳池|院子|上楼|下楼|二[楼层]|2楼|书廊|茶室/.test(clause)))
    ) {
      unknown = true
      continue
    }
    const explicit: Task[] = family ? [family] : tab ? [] : directive ? [directive] : rules(clause)
    // Mess is a hint, not a direct request to touch the resident's things.
    if (
      explicit.some((k) => k === 'tidy' || k === 'meal') &&
      /乱|脏|污渍/.test(clause) &&
      !/整理|收|清理|打扫|打理|擦|归位/.test(clause)
    )
      inferred = true
    const match = model && !explicit.length ? classify(clause) : undefined
    if (
      match &&
      match.confidence >= 0.58 &&
      match.tag !== 'other' &&
      (!['meal', 'tidy'].includes(match.tag) || cleanRequest(clause)) &&
      careMatch(clause, match.tag)
    ) {
      const tag = match.tag as Task
      if (tag !== 'terrace' || villa) {
        explicit.push(tag)
        inferred = true
      }
    }
    if (!explicit.length) {
      unknown = true
      continue
    }
    for (const task of explicit) {
      if (negative) no.add(task)
      else yes.push(task)
    }
  }
  if (issue)
    return { tasks: [] as Task[], confirm: true, unknown: true, inferred: false, focus, warning, issue }
  for (const kind of excludedItems) no.add(kind === 'plate' ? 'meal' : kind)
  if (no.has('tidy')) for (const k of objects) no.add(k)
  const plan: Task[] = []
  for (const t of yes) {
    if (
      (isDelivery(t) && no.has(deliveryFor(t).kind === 'plate' ? 'meal' : (deliveryFor(t).kind as Task))) ||
      ((isDrink(t) || isCupJob(t)) && no.has('mug')) ||
      (t === 'rinseMug' && no.has('emptyMug')) ||
      no.has(t) ||
      (t === 'patrol' && [...no].some((k) => !familyTasks.has(k)))
    )
      continue
    if (t === 'tidy' && objects.some((k) => no.has(k))) plan.push(...objects.filter((k) => !no.has(k)))
    else plan.push(t)
  }
  // Preserve explicit revisits, e.g. tea table → media cabinet → tea table.
  const result = plan.filter(
    (t, i) =>
      isDelivery(t) || (isWait(t) || isCupJob(t) || isDrink(t) ? plan[i - 1] !== t : plan.indexOf(t) === i),
  )
  return {
    tasks: result,
    focus,
    warning,
    confirm:
      inferred || unknown || no.size > 0 || result.length > 1 || result.some((k) => familyTasks.has(k)),
    unknown,
    inferred,
  }
}
