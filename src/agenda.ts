import { icon } from './icons'
import { tasks, type Policy, type Task } from './policy'
import { gateButtons, gateNames, type Job } from './schedule'
import './agenda.css'

// Keep the text field outside the frequently refreshed list so a change in
// robot activity never interrupts typing or Chinese IME composition.
export const agendaMarkup = `<div id="agenda" hidden>
  <div class="agenda-top"><strong>任务清单</strong><span id="agenda-count"></span>
    <button type="button" data-do="fold" title="收起清单" aria-label="收起清单">${icon('close', 16)}</button></div>
  <div id="agenda-rows"></div>
  <div id="agenda-review" hidden></div>
  <div class="agenda-tip" id="agenda-tip">输入新任务，确认后可追加或优先执行</div>
</div>`
export function bindAgenda(p: Policy, input: HTMLInputElement) {
  const el = (s: string) => document.getElementById(s)!
  const rows = el('agenda-rows'),
    review = el('agenda-review'),
    tip = el('agenda-tip')
  let previous = '',
    draft: Task[] = []
  const reset = () => {
    draft = []
    review.hidden = true
    review.innerHTML = ''
    tip.textContent = '输入新任务，确认后可追加或优先执行'
  }
  input.addEventListener('input', reset)
  function preview(plan: Task[], priority: boolean) {
    draft = plan.slice()
    review.innerHTML =
      '<span>' +
      plan.map((k) => tasks[k]).join(' → ') +
      '</span>' +
      '<div><button type="button" data-do="agenda-add" class="' +
      (priority ? '' : 'selected') +
      '">追加到末尾</button>' +
      '<button type="button" data-do="agenda-now" class="' +
      (priority ? 'selected' : '') +
      '">优先执行</button></div>'
    review.hidden = false
    tip.textContent = '优先任务会在可切换时开始，手中物品会先放稳'
  }
  function button(j: Job, op: string, label: string, mark: string, off = false) {
    return (
      '<button type="button" title="' +
      label +
      '" aria-label="' +
      label +
      ' · ' +
      tasks[j.task] +
      '" data-do="job-' +
      op +
      '-' +
      j.id +
      '"' +
      (off ? ' disabled' : '') +
      '>' +
      (mark ? icon(mark, 15) : label) +
      '</button>'
    )
  }
  function update() {
    if (!p.busy) return
    const current = p.current
    const list = p.pending
    const sig = [p.doneCount, p.paused, p.task, current?.id, ...list.map((j) => j.id + ':' + j.gate)].join(
      '/',
    )
    if (previous === sig) return
    previous = sig
    el('agenda-count').textContent = '已完成 ' + p.doneCount + ' / ' + p.total
    const scroll = rows.scrollTop
    rows.innerHTML =
      (current
        ? '<div class="agenda-row current"><i>' +
          icon(p.paused ? 'pause' : 'play', 14) +
          '</i><span><small>' +
          (p.paused ? '已暂停' : '正在执行') +
          '</small><b>' +
          tasks[current.task] +
          '</b></span></div>'
        : '') +
      list
        .map((j, i) => {
          const waiting = !current && !i
          const sub = j.gate ? gateNames[j.gate] : j.resume ? '稍后继续' : !i ? '下一项' : ''
          return (
            '<div class="agenda-row' +
            (waiting ? ' waiting' : '') +
            '" data-job="' +
            j.id +
            '"><i>' +
            (p.doneCount + i + (current ? 2 : 1)) +
            '</i><span>' +
            (sub ? '<small>' + sub + '</small>' : '') +
            '<b>' +
            tasks[j.task] +
            '</b></span>' +
            '<div class="agenda-buttons">' +
            (!waiting && !j.gate ? button(j, 'first', '优先', '') : '') +
            button(j, 'up', '上移', 'down', !i) +
            button(j, 'down', '下移', 'down', i === list.length - 1) +
            button(j, 'remove', '移除', 'close') +
            '</div></div>'
          )
        })
        .join('')
    rows.scrollTop = scroll
  }
  return {
    update,
    preview,
    reset,
    get draft() {
      return draft
    },
  }
}
export function gatePrompt(p: Policy) {
  const gate = p.waitingFor
  if (!gate) return
  const j = p.pending[0]
  const power = gate === 'afterPower'
  return {
    id: j.id,
    message: power ? '饮水机通电并开启后，会自动继续。' : '确认后开始「' + tasks[j.task] + '」',
    primary: power ? 'fixtures' : 'signal-' + j.id,
    label: power ? '打开电器面板' : gateButtons[gate],
  }
}
