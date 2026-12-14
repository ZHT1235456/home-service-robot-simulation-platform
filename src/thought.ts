import { home } from './residence'
import { isWait, waitPlaces } from './standby'
import { Vector3, Ray, Box3 } from 'three'
import type { Policy } from './policy'
import { itemSpec } from './objects'
import { icon } from './icons'
import { clamp } from './form'

type Cue = [string, string]
// Character dialogue comes from the current action, the item in the gripper and any pending question.
function cue(p: Policy, planning: boolean): Cue | undefined {
  if (p.family.hold) return ['pause', '先停稳，等你确认']
  if (p.family.handoff) return ['help', '请家人到场看看']
  if (planning) return ['log', '我在安排顺序']
  if (!p.busy) {
    if (p.justFinished.startsWith('我在') && p.time - p.bot.pleasedAt < 3.5) return ['heart', p.justFinished]
    if (p.time - p.bot.greetedAt < 2.4) return ['heart', '嗨，见到你啦！']
    if (p.justFinished === '家务已完成' && p.time - p.bot.pleasedAt < 2.8) return ['spark', '都做好啦！']
    return
  }
  if (p.paused) return ['pause', '先停在这里']
  if (p.waitingFor) return ['pause', p.title]
  if (p.ask && p.ask.answer === undefined) {
    const q = p.ask.message
    if (q.includes('可能碰到')) return ['help', '这里太挤了，帮我挪一下？']
    if (q.startsWith('模拟问候')) return ['heart', '您还好吗？']
    if (q.startsWith('桌上'))
      return [
        'help',
        q.includes('咖啡') && q.includes('文件')
          ? '咖啡和文件也收吗？'
          : q.includes('文件')
            ? '文件要收起来吗？'
            : '咖啡还要喝吗？',
      ]
    if (q.includes('放置位置')) return ['help', '请先帮我腾出一点位置']
    if (q.includes('哪种饮品')) return ['help', '挑一种喜欢的吧']
    if (q.includes('随行杯')) return ['help', '杯子里还有饮料哦']
    if (q.includes('饮水机')) return ['help', '先给饮水机接电']
    if (q.includes('路线')) return ['help', '路被挡住了，帮帮我？']
    if (q.includes('没找到')) return ['help', '没找到，能帮我看看吗？']
    return ['help', '能帮我挪近一点吗？']
  }
  const action = p.activity
  const thing = p.subject
    ? itemSpec[p.subject].name
        .replace('瓶装水', '水瓶')
        .replace('小熊玩具', '小熊')
        .replace('半杯咖啡', '咖啡')
        .replace('私人文件', '文件')
        .replace('精装书', '书')
    : '物品'
  if (/避开|换个落点/.test(action)) return ['hand', action]
  if (action.startsWith('附近物品移动')) return ['scan', '有东西挪动了，再看一下']
  if (/障碍|检查通道/.test(action)) return ['route', '这里不通，换条路']
  if (p.task && isWait(p.task))
    return action.startsWith('我在') || p.task === 'waitHere'
      ? ['heart', '我在' + waitPlaces[p.task] + '等你']
      : ['route', '去' + waitPlaces[p.task] + '等你']
  if (action.includes('完成')) return ['spark', '这件做完啦']
  if (p.task === 'child') return ['scan', '检查家里的隐患']
  if (p.task === 'pet')
    return ['heart', p.family.pouring ? '给' + home.pet + '添点水' : '看看' + home.pet + '的水碗']
  if (p.task?.startsWith('bed'))
    return /前往|朝向/.test(action) ? ['route', '去床尾整理一下'] : ['spark', action]
  if (p.task === 'night') return ['spark', '我来点亮过道']
  if (p.task === 'checkin') return ['heart', '去门口问声好']
  if (p.task === 'upstairs' || p.task === 'downstairs')
    return /观察|查看/.test(action)
      ? ['scan', action]
      : ['route', action.includes('梯') ? action : p.task === 'upstairs' ? '去二楼看看' : '回一楼啦']
  if (p.task === 'terrace')
    return action.includes('观察')
      ? ['scan', '看看泳池边']
      : action.includes('回')
        ? ['route', '回客厅啦']
        : ['route', '去露台转一圈']
  if (/擦拭|准备清理/.test(action)) return ['spark', '小心避开桌上物品']
  if (/返回餐桌/.test(action)) return ['route', '回去看看桌面']
  if (/冰箱|把手|关门/.test(action))
    return ['fridge', p.physics.held || /关好|关门/.test(action) ? '别忘了关冰箱' : '先打开冰箱看看']
  if (/观察桌面|巡视|根据观察/.test(action)) return ['scan', '看看哪里需要整理']
  if (action.includes('没有发现')) return ['check', '这里已经整齐啦']
  if (p.task === 'dock') return ['bolt', '回充电座啦']
  if (/饮水机|出水口|接取|停止出水|接好|水平取出随行杯/.test(action)) return ['hand', action]
  if (action.includes('杯把')) return ['hand', '握稳杯把']
  if (action.includes('托底')) return ['hand', '一只手托稳底部']
  if (action.includes('托手')) return ['hand', '先撤手，再轻放']
  if (action.startsWith('送往')) return ['route', thing + '送到' + action.slice(2)]
  if (p.subject) {
    if (p.node === 'find') {
      const where = action.match(/前往(.+?)寻找/)?.[1]
      if (where) return ['scan', '去' + where + '找' + thing]
      return ['scan', '找找' + thing + '在哪儿']
    }
    if (p.node === 'approach' || p.node === 'confirm') return ['scan', '再看清' + thing + '的位置']
    if (p.node === 'pick') return ['hand', '轻轻拿起' + thing]
    if (p.node === 'carry') return ['route', '拿稳' + thing + '再走']
    if (p.node === 'release') return ['hand', '慢慢放下' + thing]
    if (p.node === 'check') return ['check', '检查一下放稳了没']
  }
  return ['scan', p.task === 'meal' ? '再看看桌面' : '看看接下来做什么']
}
export function createThought(app: HTMLElement, p: Policy) {
  const node = document.createElement('div')
  node.id = 'thought'
  node.hidden = true
  node.setAttribute('aria-hidden', 'true')
  node.innerHTML = `<div class="puffs"><i></i><i></i><i></i></div><div class="thought-in"><div class="floating">
  <svg class="cloud" viewBox="0 0 230 88" fill="none" aria-hidden="true">
  <defs><linearGradient id="fog" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#ffffff"/><stop offset="1" stop-color="#ffedd6"/></linearGradient></defs>
  <path d="M32 73 C-2 75 -6 32 23 30 C25 11 49 6 63 17 C74 -1 103 0 115 13 C131 -3 159 3 167 19 C181 8 201 15 205 31 C234 33 235 72 205 73 C197 84 172 84 160 78 C143 88 122 87 110 81 C92 88 69 87 59 78 C45 84 36 80 32 73Z" fill="url(#fog)" stroke="#fff" stroke-width="2.4"/>
  </svg><div class="thought-line"></div></div></div>`
  app.append(node)
  const line = node.querySelector('.thought-line') as HTMLElement
  let previous = '',
    last = -50,
    side = 1,
    wasUrgent = false
  const pos = new Vector3(),
    screen = new Vector3(),
    box = new Box3(),
    hit = new Vector3(),
    ray = new Ray()
  function hide() {
    if (!node.hidden) node.hidden = true
    previous = ''
  }
  function update(t: number, show: boolean, planning: boolean) {
    const s = p.stage,
      c = s.camera
    if (!show || s.mode === 'eye') return hide()
    const data = cue(p, planning)
    if (!data) return hide()
    p.bot.head.localToWorld(pos.set(0, 0.176, 0.024))
    screen.copy(pos).project(c)
    if (Math.abs(screen.x) > 0.998 || Math.abs(screen.y) > 0.986 || screen.z > 1 || screen.z < -1)
      return hide()
    const distance = pos.distanceTo(c.position)
    if (s.mode === 'room') {
      ray.origin.copy(c.position)
      ray.direction.subVectors(pos, c.position).normalize()
      for (const b of s.house.blocks) {
        if (b.h < 1.12) continue
        box.min.set(b.x - b.w * 0.5, 0, b.z - b.d * 0.5)
        box.max.set(b.x + b.w * 0.5, b.h, b.z + b.d * 0.5)
        if (ray.intersectBox(box, hit) && hit.distanceTo(c.position) < distance - 0.21) return hide()
      }
    }
    const w = innerWidth,
      h = innerHeight,
      x = w * (0.5 + screen.x * 0.5),
      y = h * (0.5 - screen.y * 0.5)
    const radius = clamp((h * c.projectionMatrix.elements[5] * 0.11) / distance, 19, 121)
    const scale = clamp(w / 1350, 0.84, 1.16)
    const width = 230 * scale
    if (node.hidden) side = x < 0.61 * w ? 1 : -1
    if (x > w - width - radius - 23) side = -1
    else if (x < width + radius + 23) side = 1
    const left = clamp(x + side * (radius + 19 + width / 2) - width / 2, 9, w - width - 9)
    const top = clamp(
      y - radius * 0.78 - 95 * scale,
      Math.min(82, h * 0.165),
      h - 125 * scale - (p.ask ? 176 : 88),
    )
    node.style.transform =
      'translate3d(' + Math.round(left) + 'px,' + Math.round(top) + 'px,0) scale(' + scale + ')'
    node.classList.toggle('to-left', side === -1)
    const urgent = !!p.ask || !p.busy || p.paused || !!p.family.hold || p.family.handoff
    const [symbol, message] = data
    if (previous !== message && (!previous || urgent || wasUrgent || t - last > 1.12)) {
      last = t
      previous = message
      node.dataset.cue = symbol
      const txt = document.createElement('span')
      txt.textContent = message
      line.innerHTML = '<b>' + icon(symbol, 19) + '</b>'
      line.append(txt)
    }
    wasUrgent = urgent
    node.hidden = false
  }
  return update
}
