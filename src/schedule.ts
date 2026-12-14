import type { Task } from './policy'

// Conditions travel with the action when a resident changes its position.
export const gateNames = {
  afterDinner: '等你吃完饭',
  afterReturn: '等你回家',
  afterReady: '等你说开始',
  afterPower: '等饮水机通电',
} as const
export type Gate = keyof typeof gateNames
export const gateButtons: Record<Gate, string> = {
  afterDinner: '我吃完了',
  afterReturn: '我回来了',
  afterReady: '现在开始',
  afterPower: '检查电源',
}
export function isGate(k: string): k is Gate {
  return Object.hasOwn(gateNames, k)
}
export type Job = {
  id: number
  task: Exclude<Task, Gate>
  gate?: Gate
  resume?: boolean
  committed?: boolean
}

export function eventFor(text: string): Gate | undefined {
  const s = text.replace(/\s/g, '').replace(/[！!。啦啊]+$/, '')
  if (/^(?:我|我们|大家|全家)?(?:都|已经|都已经)?(?:吃完饭|吃好饭|吃完|吃好|吃饱|用完餐)了?$/.test(s))
    return 'afterDinner'
  if (
    /^(?:我|我们)?(?:已|已经)?(?:回家|到家|回来)了$/.test(s) ||
    /^(?:我|我们)?(?:回家|到家|回来)啦[！!。]*$/.test(text.trim())
  )
    return 'afterReturn'
  if (/^(?:开始|现在开始|可以开始了?|开始吧|我准备好了|我们准备好了)$/.test(s)) return 'afterReady'
}
const triggers: [Gate, RegExp][] = [
  [
    'afterDinner',
    /^(?:(?:等到?|待)(?:我(?:们)?|大家|全家)?(?:都)?(?:吃完饭?|吃好饭?|用完餐|吃饱)|(?:我(?:们)?|大家)?(?:吃完饭|吃好饭|用完餐)(?=再|后|以后|之后))/,
  ],
  [
    'afterReturn',
    /^(?:(?:等到?|待)(?:我(?:们)?|大家)(?:下班)?(?:回到家|回家|回来|到家)|我(?:下班)?(?:回家|到家|回来)(?=后|再|以后|之后))/,
  ],
  ['afterReady', /^(?:等到?|待)我(?:们)?(?:说[“「"]?开始[”」"]?|确认|准备好|发话|通知你)/],
  ['afterPower', /^(?:等到?|待)?饮水机(?:重新)?(?:接通电源|接上电源|通电|有电|恢复供电|开机|开启)/],
]
// Recognise a condition at a clause boundary, before splitting on 再 or 然后.
// Do not interpret an unknown or negated trigger as immediate permission.
export function conditionalParts(raw: string) {
  const text = raw.replace(/\s/g, '')
  const boundaries = [
    0,
    ...Array.from(text.matchAll(/然后|接着|最后|[，,。；;]|再(?=等)/g), (m) => m.index! + m[0].length),
  ]
  const parts: { text: string; gate?: Gate }[] = []
  let from = 0,
    gate: Gate | undefined
  for (const index of boundaries) {
    if (index < from) continue
    const tail = text
      .slice(index)
      .replace(/^(?:请你?|麻烦你?|机器人|先|就|那就|帮我|你|可以|还是|我们先)+/, '')
    const hit = triggers.find(([, pattern]) => pattern.test(tail))
    if (!hit) {
      if (/^(?:(?:不要|别|不用|不必)?等(?!候)|如果|当我|待我).{1,22}(?:再|后|就)(?=.)/.test(tail)) return []
      if (
        /^(?:等一?会儿?|待会儿?|过一会儿?|明天|后天|今晚|下周|(?:等|过)?[零一二两三四五六七八九十半\d]+(?:秒钟?|分钟|小时|点钟?))(?:以?后|之后)?(?:再|才|去|帮|收|整理|送|[，,])/.test(
          tail,
        )
      )
        return []
      continue
    }
    const preceding = text.slice(from, index).replace(/(?:然后|接着|最后|再|[，,。；;])+$/, '')
    if (preceding) parts.push({ text: preceding, gate })
    else if (gate) return []
    gate = hit[0]
    const rest = tail
      .replace(hit[1], '')
      .replace(/^了?(?:之?后|以后|的时候)?[，,]?(?:你)?(?:再|然后|接着|就)?/, '')
    from = text.length - rest.length
  }
  if (!gate) return
  if (!text.slice(from).replace(/[，,。；;！!]/g, '')) return []
  parts.push({ text: text.slice(from), gate })
  return parts
}

export function packJobs(list: Task[], nextId: () => number) {
  const jobs: Job[] = []
  let gate: Gate | undefined
  for (const task of list) {
    if (isGate(task)) {
      if (gate) return []
      gate = task
    } else {
      jobs.push({ id: nextId(), task, gate })
      gate = undefined
    }
  }
  return gate ? [] : jobs
}
