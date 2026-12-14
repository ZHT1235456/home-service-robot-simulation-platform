import { icon } from './icons'
import { tasks, type Policy, type Task } from './policy'
import { locate } from './house'
import { agendaMarkup, bindAgenda, gatePrompt } from './agenda'
import './remote.css'

const el = (id: string) => document.getElementById(id)!
const button = (action: string, label: string, mark: string, hint = label, cls = '') =>
  '<button type="button" class="key ' +
  cls +
  '" data-do="' +
  action +
  '" title="' +
  hint +
  '" aria-label="' +
  hint +
  '">' +
  (mark ? icon(mark, 24) : '') +
  '<span>' +
  label +
  '</span></button>'
const face = `<svg class="face" viewBox="0 0 46 32" fill="none" aria-hidden="true">
  <g class="face-eyes" fill="currentColor"><rect x="6" y="6" width="5.5" height="11" rx="2.75"/><rect x="34.5" y="6" width="5.5" height="11" rx="2.75"/></g>
  <path class="face-mouth" d="M17 18q6 7 12 0" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>
  <path d="M3 21h6m28 0h6" stroke="#fe9976" stroke-width="3.2" stroke-linecap="round"/>
</svg>`
const functionKeys = [
  ['meal', 'tray', '整理餐桌'],
  ['tidy', 'crate', '客厅收纳'],
  ['patrol', 'patrol', '巡查'],
] as const

export function remoteMarkup() {
  return `<section id="dock" aria-label="机器人遥控器">
    <div id="extension" class="sleeve" hidden>
      <div id="utilities">
        <button type="button" data-do="extra-lamp">${icon('sun', 17)}<span>室内灯</span></button>
        <button type="button" data-do="extra-television">${icon('tv', 17)}<span>电视</span></button>
        <button type="button" data-do="extra-fridge">${icon('fridge', 17)}<span>冰箱门</span></button>
        <button type="button" data-do="beds" title="整理床铺（N）">${icon('bed', 17)}<span>整理床铺</span></button>
        <button type="button" data-do="extra-dock">${icon('charge', 17)}<span>回充电座</span></button>
        <button type="button" data-do="fold" title="收起指令区（Esc）" aria-label="收起指令区">${icon('close', 18)}</button>
      </div>
      ${agendaMarkup}
      <form id="form">
        ${icon('command', 21)}
        <input id="command" autocomplete="off" maxlength="230" aria-label="家务指令" placeholder="试试「去客厅等我」"/>
        <button type="submit" id="send" title="发送指令（Enter）" aria-label="发送指令">${icon('go', 20)}</button>
      </form>
    </div>
    <div id="response" class="sleeve" role="region" aria-label="请帮机器人作选择" aria-live="polite" hidden></div>
    <div id="handset">
      <div id="quick">
        <button id="display" class="lcd" type="button" aria-expanded="true" title="收起遥控器（U）" aria-label="收起遥控器">
          ${face}<span class="readout"><strong>机器人 <small>H01</small></strong><span id="statusTitle">客厅 · 待命</span></span>
          <span class="fold-sign">${icon('collapse', 13)}</span>
        </button>
        <div id="shortcuts">
          ${button('drinks', '送饮品', 'cup', '送水或饮料（Y）')}
          ${functionKeys.map(([key, img, txt]) => button('run-' + key, txt, img, tasks[key])).join('')}
          ${button('compose', '指令', 'command', '输入指令与控制家电（Enter）', 'amber')}
        </div>
      </div>
      <div id="card" hidden></div>
      <div class="dial-bed">
        <button id="dial" type="button" aria-label="切换视角" title="切换视角 · 点击、拖动或滚动">
          <span class="dial-bezel"></span><span class="pointer"></span><span class="dial-cap"></span>
        </button>
      </div>
    </div>
  </section>`
}

export function bindRemote(p: Policy, selectView: (mode: string) => void) {
  const dock = el('dock'),
    extension = el('extension'),
    display = el('display'),
    dial = el('dial'),
    response = el('response'),
    card = el('card'),
    input = el('command') as HTMLInputElement
  const compose = dock.querySelector<HTMLButtonElement>('[data-do=compose]')!
  const agenda = bindAgenda(p, input)
  const idleHint = input.placeholder
  compose.setAttribute('aria-controls', 'extension')
  compose.setAttribute('aria-expanded', 'false')
  const modes = ['room', 'follow', 'eye']
  const names = ['自由', '跟随', '第一视角']
  let activeMode = '',
    mode = 'idle',
    mini = false,
    question = ''
  function updateDial() {
    const view = p.stage.mode
    if (view === activeMode) return
    activeMode = view
    const i = modes.indexOf(view)
    dial.style.setProperty('--turn', (i - 1) * 59 + 'deg')
    dial.setAttribute('aria-label', '切换视角，当前为' + names[i])
    dial.title = '当前为' + names[i] + ' · 点击、拖动或滚动切换视角'
    dial.querySelector('.dial-cap')!.innerHTML = icon(['camera', 'follow', 'eye'][i], 21) + '<b>视角</b>'
  }
  function rotate(n: number) {
    const now = modes.indexOf(p.stage.mode)
    selectView(modes[(now + n + 3) % 3])
    updateDial()
  }
  let lastWheel = -Infinity,
    dragStart = 0,
    dragY = 0,
    dragMode = 0,
    dragged = false
  dial.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      if (!e.deltaY || e.timeStamp - lastWheel < 185) return
      lastWheel = e.timeStamp
      rotate(Math.sign(e.deltaY))
    },
    { passive: false },
  )
  dial.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return
    dragStart = e.clientX
    dragY = e.clientY
    dragged = false
    dragMode = modes.indexOf(p.stage.mode)
    dial.setPointerCapture(e.pointerId)
  })
  dial.addEventListener('pointermove', (e) => {
    if (!dial.hasPointerCapture(e.pointerId)) return
    const dx = e.clientX - dragStart,
      dy = dragY - e.clientY,
      travel = Math.abs(dx) > Math.abs(dy) ? dx : dy
    if (Math.abs(travel) < 7 && !dragged) return
    dragged = true
    const n = Math.max(0, Math.min(2, dragMode + Math.round(travel / 27)))
    if (modes[n] !== p.stage.mode) {
      selectView(modes[n])
      updateDial()
    }
  })
  dial.addEventListener('click', (e) => {
    if (!dragged || e.detail === 0) rotate(1)
    dragged = false
  })
  dial.addEventListener('keydown', (e) => {
    if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return
    e.preventDefault()
    rotate(['ArrowUp', 'ArrowRight'].includes(e.key) ? 1 : -1)
  })
  function compact(value: boolean) {
    if (mode !== 'idle') return
    fold()
    mini = value
    dock.classList.toggle('mini', mini)
    display.setAttribute('aria-expanded', String(!mini))
    display.title = (mini ? '展开' : '收起') + '遥控器（U）'
    display.setAttribute('aria-label', display.title)
    display.querySelector('.fold-sign')!.innerHTML = icon(mini ? 'expand' : 'collapse', 13)
  }
  function fold() {
    if (extension.hidden) return
    input.blur()
    extension.hidden = true
    agenda.reset()
    card.querySelector('[data-do=agenda]')?.setAttribute('aria-expanded', 'false')
    compose.setAttribute('aria-expanded', 'false')
  }
  function refreshUtilities() {
    const d = p.stage.house.devices
    const settings = [
      ['lamp', d.on, '室内灯'],
      ['television', d.watch, '电视'],
      ['fridge', p.door > 0.5, '冰箱门'],
    ] as const
    for (const [action, on, label] of settings) {
      const key = el('utilities').querySelector<HTMLButtonElement>('[data-do=extra-' + action + ']')!
      if (key.getAttribute('aria-pressed') === String(on)) continue
      key.setAttribute('aria-pressed', String(on))
      key.querySelector('span')!.textContent = (on ? '关闭' : '打开') + label
    }
  }
  function extend() {
    if (mode !== 'idle' && mode !== 'busy') return
    if (mini) compact(false)
    refreshUtilities()
    el('agenda').hidden = mode !== 'busy'
    agenda.update()
    input.placeholder = mode === 'busy' ? '添加家务，或输入「我吃完了」' : idleHint
    card.querySelector('[data-do=agenda]')?.setAttribute('aria-expanded', 'true')
    extension.hidden = false
    compose.setAttribute('aria-expanded', 'true')
    input.focus()
  }
  function update() {
    updateDial()
    if (!extension.hidden) refreshUtilities()
    const label = locate(p.bot.pos).replace('挑空客厅', '客厅').replace('泳池露台', '露台') + ' · 待命'
    if (el('statusTitle').textContent !== label) el('statusTitle').textContent = label
    display.classList.toggle('smiles', p.bot.pleased)
  }
  function show(plan: Task[], thinking: boolean) {
    const next = p.busy ? 'busy' : plan.length ? 'pending' : thinking ? 'planning' : 'idle'
    if (next !== mode) {
      if (mini) compact(false)
      const draftOpen = mode === 'busy' && !extension.hidden && next === 'idle' && !!input.value.trim()
      fold()
      mode = next
      el('quick').hidden = mode !== 'idle'
      card.hidden = mode === 'idle'
      dock.dataset.mode = mode
      const text =
        '<div class="readout"><div class="action-name"><strong id="action-title"></strong><small id="action-count"></small></div><span id="action-detail" aria-live="polite"></span></div>'
      if (mode === 'busy') {
        card.innerHTML =
          '<button class="lcd task-display" data-do="trace" title="查看动作与观察记录">' +
          face +
          text +
          '</button><div class="controls">' +
          button('agenda', '清单', 'log', '查看、追加或调整任务（Enter）') +
          button('rate', '速度', '', '切换仿真速度') +
          button('focus', '跟随', 'follow', '跟随机器人') +
          button('stop', '取消', 'stop', '取消任务', 'cancel') +
          button('pause', '暂停', 'pause', '暂停', 'amber') +
          '</div>'
      } else if (mode === 'idle') card.replaceChildren()
      else
        card.innerHTML =
          '<div class="lcd task-display">' +
          face +
          text +
          '</div><div class="controls confirm">' +
          button('decline', '取消', 'close') +
          (mode === 'pending'
            ? button('accept', '开始', 'play', '开始执行', 'amber')
            : button('local', '用本机', 'robot', '切换到本机', 'amber')) +
          '</div>'
      if (draftOpen) extend()
    }
    if (mode === 'busy') {
      if (!extension.hidden) agenda.update()
      const title = p.title
      const count = p.total > 1 ? Math.min(p.doneCount + 1, p.total) + '/' + p.total : ''
      if (el('action-count').textContent !== count) el('action-count').textContent = count
      const status = p.family.hold ? '已停机 · 等待确认' : (p.paused ? '已暂停 · ' : '') + p.activity
      if (el('action-title').textContent !== title) el('action-title').textContent = title
      if (el('action-detail').textContent !== status) el('action-detail').textContent = status
      const rate = card.querySelector<HTMLButtonElement>('[data-do=rate]')!
      if (rate.dataset.speed !== String(p.speed)) {
        rate.dataset.speed = String(p.speed)
        rate.innerHTML = '<b>' + p.speed + '×</b><span>速度</span>'
      }
      const pause = card.querySelector<HTMLButtonElement>('[data-do=pause]')!
      pause.disabled = !!p.family.hold
      const label = p.paused ? '继续' : '暂停'
      if (pause.title !== label) {
        pause.title = label
        pause.setAttribute('aria-label', label)
        pause.innerHTML = icon(p.paused ? 'play' : 'pause', 24) + '<span>' + label + '</span>'
      }
    } else if (mode !== 'idle') {
      el('action-title').textContent = mode === 'pending' ? '确认家务安排' : '实验室正在规划'
      const detail = mode === 'pending' ? plan.map((k) => tasks[k]).join('　→　') : '稍候，或切换到本机'
      el('action-detail').textContent = detail
      el('action-detail').title = detail
    }
    const ask = p.ask?.answer === undefined ? p.ask : undefined
    const gate = gatePrompt(p)
    const content = gate ? 'gate-' + gate.id : ask?.message || ''
    if (question !== content) {
      question = content
      response.hidden = !ask && !gate
      response.replaceChildren()
      if (gate) {
        const message = document.createElement('p')
        message.textContent = gate.message
        const options = document.createElement('div')
        for (const [key, label] of [
          [gate.primary, gate.label],
          ['job-remove-' + gate.id, '跳过这项'],
        ]) {
          const b = document.createElement('button')
          b.dataset.do = key
          b.textContent = label
          options.append(b)
        }
        response.append(message, options)
      } else if (ask) {
        const q = document.createElement('p')
        q.textContent = ask.message
        const options = document.createElement('div')
        ask.choices.forEach((choice, i) => {
          const b = document.createElement('button')
          b.dataset.do = 'answer-' + i
          b.textContent = choice
          options.append(b)
        })
        response.append(q, options)
      }
    }
    update()
  }
  update()
  return {
    agenda,
    update,
    show,
    fold,
    extend,
    toggle: () => compact(!mini),
    isOpen: () => !extension.hidden,
    refreshUtilities,
  }
}
