import { rinseView } from './sink-flow'
import { isDrink, machineName, isCupJob } from './drinks'
import { pourView } from './dispenser'
import { drinkPanel, drinkStops, type Stop } from './drink-panel'
import { isBedTask, beddingRequest } from './bed-tasks'
import { isWait, stops, waitPlaces } from './standby'
import { isGate } from './schedule'
import { cleanRequest, roomMention, type WaitPrompt } from './standby-language'
import { fixtures } from './fixtures'
import { bookBay } from './bookcase'
import { fridgeTitle, inspectFridge } from './refrigerator'
import { places, sites, deliveryId, isDelivery } from './delivery'
import type { Hanging } from './gallery'
import { V } from './form'
import { bowlName, petView, type PetView } from './pet-views'
import { familyAlert, familyChrome, familyPanel } from './care-panel'
import { type CareTab, familyTasks, lightOff } from './care-language'
import { seniorX } from './care'
import { limit as bathLimit } from './flow'
import { createThought } from './thought'
import { listHomes } from './picker'
import { home, villa, homes, homeKey, homeStore } from './residence'
import { invoke, isTauri } from '@tauri-apps/api/core'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { icon } from './icons'
import { interpret } from './intent'
import { tasks, Task, Policy } from './policy'
import { viewList, locate } from './house'
import { Kind, kinds, itemSpec } from './objects'
import { Sandbox } from './interaction'
import './style.css'
import { remoteMarkup, bindRemote } from './remote'

const el = (id: string) => document.getElementById(id)!
const tool = (id: string, img: string, label: string) =>
  '<button class="pill" id="' +
  id +
  '" title="' +
  label +
  '" aria-label="' +
  label +
  '">' +
  icon(img, 19) +
  '</button>'
const row = (action: string, text: string, img = '', tail = '', on = false) =>
  '<button data-do="' +
  action +
  '" class="' +
  (on ? 'active' : '') +
  '">' +
  (img ? icon(img, 18) : '') +
  text +
  (tail ? '<small>' + tail + '</small>' : '') +
  '</button>'
const html = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const program = homeStore
const phase = ['日光', '黄昏', '夜间']

export function attachUI(p: Policy) {
  const { stage: s, physics, vision: v } = p,
    desktop = isTauri()
  const app = el('app')
  app.innerHTML = `<header>
  <div class="brand">${icon('mark', 42)}<div><b>家庭服务机器人仿真平台</b><small>DOMESTIC SERVICE ROBOT SIMULATION PLATFORM</small></div></div>
  <div class="switcher pill" id="address">
    <button id="homes" title="切换住宅（R）" aria-label="切换住宅（R）">${icon('home', 18)}<span>${home.name}</span></button>
    <button id="room" title="切换房间（M）"><span id="roomName">客厅</span>${icon('down', 15)}</button>
  </div>
  <div class="switcher pill" id="artBar" role="group" aria-label="欣赏挂画" hidden>
    <button data-do="art-prev" title="上一幅（←）" aria-label="上一幅">${icon('down', 17)}</button>
    <span aria-live="polite"><b id="artTitle"></b><small id="artIndex"></small></span>
    <button data-do="art-next" title="下一幅（G 或 →）" aria-label="下一幅">${icon('down', 17)}</button>
    <button data-do="art-back" title="返回原视角（Esc）" aria-label="返回原视角">${icon('close', 16)}</button>
  </div>
  <div class="bar">
   ${familyChrome()}${tool('fixtures', 'bolt', '家居控制（J）')}${tool('light', 'sun', '切换光照（L）')}${tool('camera', 'camera', '观察视角（C）')}${tool('edit', 'edit', '布置住宅（B）')}${tool('settings', 'settings', '控制与存档')}${tool('exit', 'close', '退出平台（Alt + F4）')}
  </div></header>
  <footer>
   <button class="connection pill" id="server" title="运行模式与服务器">${icon('link', 17)}<em id="connection">本地小模型</em></button>
   <button id="help" class="hint pill">${icon('help', 17)}操作指南</button>
  </footer>
  <button class="hint pill" id="pcView" title="返回书房（Esc 或 P）">Esc　返回书房</button>
  ${remoteMarkup()}
  <section id="bathBar" class="interactive" hidden aria-label="浴缸控制">
    <div class="levelGauge"><strong id="bathLevel"></strong><i></i><small>拖动水面制造波纹</small></div>
    <button id="bath-fill">${icon('drop', 21)}<span>注水</span></button>
    <button id="bath-drain">${icon('empty', 21)}<span>排水</span></button>
    <button id="bath-ball" title="投放浮球">${icon('beach', 21)}<span>投球</span></button>
    <button id="bath-rate" title="只改变注排水速度，不影响波浪和浮球"><b>×40</b><span>注排速度</span></button>
    <button id="bath-reset" title="恢复初始水位">${icon('reset', 20)}<span>复位</span></button>
    <button data-do="spa-command" title="打开指令区（Enter）">${icon('command', 20)}<span>指令</span></button>
  </section>
  <aside class="panel" id="panel"></aside>
  <aside id="careAlert" role="alert"></aside>
  <div id="editTip" class="glass" hidden>布置模式　·　拖动家具或将物品放到桌面　·　按 B 完成</div>
  <div id="vision" class="glass"></div>
  <div id="hover"></div><div id="toast" class="glass" role="status"></div>`
  const modelKey = 'oriel.intent'
  let mode = localStorage.getItem(modelKey) || 'tiny'
  if (mode !== 'rules' && !(desktop && mode === 'hybrid')) mode = 'tiny'
  const thought = createThought(app, p)
  const thoughtStorage = 'oriel.show.thought'
  let bubbles = localStorage.getItem(thoughtStorage) !== '0'
  const panel = el('panel'),
    remote = bindRemote(p, switchCamera),
    input = el('command') as HTMLInputElement
  let toastTimer = 0,
    cameraHintTimer = 0,
    visible = '',
    edit = false,
    link = false,
    connecting = false,
    thinking = false,
    reqId = 0,
    dramatic = true
  let screen = desktop,
    diagnostics = false,
    taskPlan: Task[] = [],
    last = '',
    wasBusy = false
  const notice = (str: string, ms = 2800) => {
    el('toast').textContent = str
    clearTimeout(toastTimer)
    toastTimer = window.setTimeout(() => (el('toast').textContent = ''), ms)
  }
  function clearNotice() {
    clearTimeout(toastTimer)
    el('toast').textContent = ''
  }
  function close() {
    remote.fold()
    visible = ''
    panel.innerHTML = ''
    panel.className = 'panel'
  }
  function pop(id: string, content: string) {
    remote.fold()
    if (visible === id) {
      close()
      return
    }
    visible = id
    panel.className = 'panel' + (id === 'rooms' ? ' rooms' : id === 'homes' ? ' choose-house' : '')
    panel.innerHTML = content
  }
  function destinationRows(k: Kind, direct = false) {
    return (
      '<div class="grid targets">' +
      sites
        .map((site) => {
          const name = places[site]
          return row(direct ? 'place-' + k + '-' + name : 'run-' + deliveryId(k, site), name)
        })
        .join('') +
      '</div>'
    )
  }
  function choose(k: Kind, direct = false) {
    if (p.busy && !edit) {
      notice('当前选择 · ' + itemSpec[k].name)
      return
    }
    const todo = k === 'plate' ? 'meal' : k
    const ob = physics.items.find((o) => o.key === k)!
    const where = physics.placeAt(ob.mesh.position.x, ob.mesh.position.z)
    close()
    pop(
      'selected',
      '<div class="item-select"><h2>' +
        itemSpec[k].name +
        '<small>' +
        (where ?? '') +
        '</small></h2>' +
        '<div class="item-modes">' +
        row('send-' + k, '机器人搬运', 'robot', '', !direct) +
        row('direct-' + k, '沙盒摆放', 'edit', '', direct) +
        '</div>' +
        (direct
          ? ''
          : row(
              'careful-' + k,
              '搬运时托底',
              'hand',
              p.careful.has(k) ? '已开启' : '已关闭',
              p.careful.has(k),
            )) +
        '<p class="info">' +
        (direct ? '直接移动物品，不出动机器人' : '选择目的地，让机器人送过去') +
        '</p>' +
        destinationRows(k, direct) +
        '<hr>' +
        (k === 'mug' && !direct
          ? row('drinks', '选择饮品 · ' + physics.cup.name, 'cup') +
            (physics.cup.ml ? row('run-emptyMug', '倒掉剩余饮料', 'cup') : '') +
            row('run-rinseMug', '冲洗随行杯', 'cup')
          : '') +
        (direct ? row('arrange', '拖动布置', 'edit') : row('run-' + todo, tasks[todo], 'go')) +
        '</div>',
    )
  }
  let tab: CareTab = 'child',
    unlock = false,
    careMessage = '',
    lastPanel = '',
    lastAlert = ''
  let showcase = false
  let workingBed = ''
  const care = p.family
  const alertEl = el('careAlert')
  const refreshCare = () => {
    const alert = familyAlert(p)
    if (lastAlert !== alert) {
      alertEl.innerHTML = lastAlert = alert
    }
    const armed = care.protected || care.handoff || !!care.hold
    el('care').classList.toggle('armed', armed)
    const label = care.protected ? '儿童防护' : '照护'
    const text = el('care').querySelector('span')!
    if (text.textContent !== label) text.textContent = label
    if (visible !== 'family') return
    const content = familyPanel(p, tab, unlock, careMessage)
    if (lastPanel !== content || !panel.firstElementChild) {
      const scroll = panel.scrollTop
      panel.innerHTML = lastPanel = content
      panel.scrollTop = scroll
    }
  }
  function familyOpen(next: CareTab = tab, message = '') {
    remote.fold()
    if (edit) changeEdit(false)
    tab = next === 'pet' && !home.pet ? 'child' : next
    unlock = false
    careMessage = message
    care.checkPath()
    if (visible !== 'family') panel.innerHTML = ''
    visible = 'family'
    panel.className = 'panel family'
    refreshCare()
  }
  function closeup(view: PetView = 'overview') {
    petView(s, view)
    onOff('camera', false)
  }
  function guideView() {
    const side = seniorX < -2.825 ? -1 : 1
    const eyeX = seniorX + 0.47 * side
    s.detail('起夜路线', V(eyeX, 1.25, -0.285), V(seniorX - side * 1.48, 0.26, 0.816), 62)
    onOff('camera', false)
  }
  function familyAction(k: string) {
    if (k === 'clear') {
      p.hold('')
      refreshCare()
      notice(p.busy ? '已解除停机 · 任务按原进度继续' : '已解除停机')
      return
    }
    if (k === 'ack') {
      care.setHandoff(false)
      care.reply = '家人已接手'
      notice('本机已记录接手确认')
      refreshCare()
      return
    }
    if (k === 'halt' || k === 'near' || k === 'pet-near') {
      if (thinking || taskPlan.length) cancelQuery()
      close()
      p.hold(k === 'halt' ? '手动停机' : k === 'near' ? '儿童靠近' : '宠物靠近')
      refreshCare()
      return
    }
    if (['child', 'elder', 'pet'].includes(k)) {
      familyOpen(k as CareTab)
      if (k === 'pet') closeup('panel')
      return
    }
    if (k === 'visit' || k === 'bed' || k === 'bowl') {
      close()
      closeup(k === 'visit' ? 'overview' : k)
      return
    }
    if (k === 'pool') {
      room(15)
      return
    }
    if (k === 'kitchen') {
      room(2)
      return
    }
    if (k === 'viewnight') {
      close()
      s.setLight(2)
      el('light').innerHTML = icon('moon', 19)
      guideView()
      notice(care.lit ? '夜间预览 · L 切换光照' : '请按 6 点亮路线 · L 切换光照')
      return
    }
    if (k.startsWith('run-')) {
      action(k)
      return
    }
    if (k === 'on' || (k === 'off' && unlock)) {
      care.setChild(k === 'on')
      s.render.shadowMap.needsUpdate = true
      familyOpen(
        'child',
        k === 'on'
          ? villa
            ? '已停止注水。请确认浴缸排空，抽屉收好。'
            : '已限制抽屉开启。请确认抽屉收好。'
          : '已解除儿童防护。',
      )
    } else if (k === 'unlock' || k === 'keep') unlock = k === 'unlock'
    else if (k === 'drawer') {
      if (p.busy || care.hold || Math.hypot(p.bot.pos.x + 3.82, p.bot.pos.z + 3.905) < 0.61) {
        notice('请先确认机器人已离开抽屉区域')
        return
      }
      if (care.devices.pulled) care.devices.toggle('厨柜抽屉')
    } else if (!p.busy && !care.hold && !care.handoff) {
      if (k === 'low') care.level = 0.15
      if (k === 'dark') care.setLight(false)
    }
    refreshCare()
  }
  function lookAtArt(work: Hanging) {
    close()
    if (edit) changeEdit(false)
    // Discard the last camera hint, but keep newer task or care notifications.
    if (toastTimer === cameraHintTimer) clearNotice()
    s.showPicture(work)
    onOff('camera', true)
  }
  function backFromArt() {
    s.leavePicture()
    onOff('camera', s.mode !== 'room')
  }
  let lastPicture: Hanging | undefined
  function updatePicture() {
    const w = s.picture
    if (lastPicture === w) return
    if (lastPicture && !w) onOff('camera', s.mode !== 'room')
    lastPicture = w
    el('artBar').hidden = !w
    el('address').hidden = !!w
    el('hover').innerText = ''
    if (w) {
      el('artTitle').textContent = w.title
      el('artIndex').textContent =
        w.room + '   ·   ' + (s.house.gallery.indexOf(w) + 1) + ' / ' + s.house.gallery.length
    }
  }
  function bedMenu(key?: string) {
    if (p.busy) return notice('请在当前任务结束后安排床铺')
    close()
    const list = s.house.beds,
      bed = list.find((b) => b.task === key)
    if (bed) {
      bed.view(s)
      onOff('camera', false)
      pop(
        'bed-detail',
        '<h2>' +
          bed.name +
          '床铺</h2><p class="info">' +
          (bed.made ? '床面已铺平，可以再抚平一次。' : '机器人会从床尾提拉被子，抚平床尾巾。') +
          '</p>' +
          row('run-' + bed.task, '让机器人整理', 'robot') +
          row('rumple-' + bed.task, '弄乱被子', 'reset') +
          row('beds', '查看其他床铺', 'bed'),
      )
      return
    }
    pop(
      'beds',
      '<h2>整理床铺</h2><p class="info">点房间查看床铺，或直接安排机器人整理。</p>' +
        list
          .map(
            (b) =>
              row(
                'inspect-' + b.task,
                b.name,
                'bed',
                b.made ? '已整理' : b.progress > 0 ? '整理中断' : '待整理',
              ) + row('run-' + b.task, '整理' + b.name + '床铺', 'robot'),
          )
          .join('<hr>') +
        (list.length > 1 ? '<hr>' + row('allBeds', '整理全部床铺', 'spark', list.length + ' 张') : ''),
    )
  }
  let drinkStop: Stop = 'Desk'
  function drinks() {
    if (p.busy || thinking || taskPlan.length) return notice('请先完成或取消当前任务')
    if (care.hold || care.handoff) return notice('请先查看屏幕上方的照护提醒')
    close()
    const cup = physics.cup,
      pos = cup.mug.position
    pop(
      'drinks',
      drinkPanel(
        drinkStop,
        cup.rinsed ? '空杯 · 已冲洗' : cup.name,
        physics.placeAt(pos.x, pos.z) ?? '',
        s.house.dispenser.ready,
      ),
    )
  }
  const box = new Sandbox(p, notice, choose, close, () => familyAction('pet'), lookAtArt, bedMenu, drinks)
  const controls = fixtures(box, panel)
  const original = box.snapshot()
  function save(auto = false) {
    try {
      if (p.busy && !auto) {
        notice('完成或取消当前任务后即可保存')
        return
      }
      if (!p.busy || !physics.held) localStorage.setItem(program + (auto ? '.auto' : '.slot'), box.snapshot())
      if (!auto) notice('已保存住宅和物品位置')
    } catch {
      if (!auto) notice('无法写入本机存档')
    }
  }
  function restore(tag: string) {
    const str = tag === 'reset' ? original : localStorage.getItem(program + tag)
    if (!str) {
      notice('还没有手动存档')
      return
    }
    if (!box.restore(str)) {
      notice('存档无法读取')
      return
    }
    s.jump(0)
    s.resize()
    taskPlan = []
    p.justFinished = ''
    showTask()
    el('light').innerHTML = icon(['sun', 'dawn', 'moon'][s.lightMode], 19)
    if (tag === '.slot') notice('住宅存档已读取')
    if (tag === 'reset') notice('已恢复初始住宅')
  }
  if (localStorage.getItem(program + '.auto')) restore('.auto')
  window.addEventListener('pagehide', () => save(true))
  window.addEventListener('beforeunload', () => save(true))
  const onOff = (id: string, on: boolean) => el(id).classList.toggle('on', on)
  const changeEdit = (mode: boolean) => {
    box.edit = edit = mode
    el('editTip').hidden = !edit
    onOff('edit', edit)
    if (edit && s.mode === 'eye') s.following()
    if (!edit) save(true)
  }
  const levels = () =>
    p.bot.pos.y > 0 || s.house.lift?.active
      ? row('run-downstairs', '机器人乘梯下楼', 'robot')
      : row('run-upstairs', '机器人上楼巡查', 'robot')
  const room = (i: number) => {
    s.jump(i)
    if (viewList[i][0] === '玄关') s.house.entrance.begin()
    s.resize()
    onOff('camera', false)
    close()
  }
  const atFridge = () => s.mode === 'room' && s.detailName === fridgeTitle && !s.walking
  const leaveFridge = () => {
    p.endFridgeView()
    room(viewList.findIndex((v) => v[0] === '厨房'))
  }
  function switchCamera(m: string) {
    if (m === 'follow' || m === 'portrait') s.following(m === 'portrait')
    if (m === 'room') {
      s.jump(s.view)
      s.resize()
    }
    if (m === 'eye') {
      s.mode = m
      s.resize()
    }
    onOff('camera', m !== 'room')
    if (m === 'portrait') {
      clearNotice()
      return
    }
    notice(
      m === 'follow'
        ? '跟随视角 · 拖动环绕，滚轮缩放'
        : m === 'eye'
          ? '机器人视角 · 按 C 切换'
          : '自由视角 · WASD 移动',
    )
    cameraHintTimer = toastTimer
  }
  function showTask() {
    remote.show(taskPlan, thinking)
    if (workingBed && (!p.busy || p.task !== workingBed)) {
      if (p.busy && s.detailName.endsWith('整理特写') && !s.walking) {
        s.following()
        onOff('camera', true)
      }
      workingBed = ''
    }
    if (
      s.mode === 'room' &&
      s.detailName === pourView &&
      !s.walking &&
      (!p.busy ||
        !isDrink(p.task) ||
        p.detail.startsWith('送往') ||
        p.detail === '调整朝向' ||
        p.detail === '对准放置位置')
    ) {
      s.following()
      onOff('camera', true)
    }
    if (
      s.mode === 'room' &&
      s.detailName === rinseView &&
      !s.walking &&
      (!p.busy || p.detail === '收回随行杯' || p.detail.startsWith('送往') || p.detail === '前往饮水机')
    ) {
      s.following()
      onOff('camera', true)
    }
    if (p.busy && dramatic) {
      if (p.detail === '在水槽前调整杯口' && s.mode === 'follow' && !s.manualOrbit) {
        p.sinkFlow.view(s)
        onOff('camera', false)
      }
      if (
        isDrink(p.task) &&
        (p.detail === '在饮水机前调整杯高' || p.detail === '杯口对准出水口') &&
        s.mode === 'follow' &&
        !s.manualOrbit
      ) {
        s.house.dispenser.view(s, true)
        onOff('camera', false)
      }
      if (
        p.task &&
        isBedTask(p.task) &&
        p.detail === '查看床尾和被面' &&
        s.mode === 'follow' &&
        !s.manualOrbit
      ) {
        const bed = s.house.beds.find((b) => b.task === p.task)
        if (bed) {
          workingBed = bed.task
          bed.workView(s)
          onOff('camera', false)
        }
      }
      if (p.task === 'pet' && p.detail === '读取饮水站水位' && s.detailName !== bowlName) {
        showcase = true
        closeup()
      } else if (p.task === 'night' && p.detail.startsWith('检查')) {
        showcase = true
        guideView()
      } else if (showcase && p.task && p.task !== 'night' && p.task !== 'pet') {
        showcase = false
        s.following()
      }
    }
    if (!p.busy) showcase = false
    refreshCare()
    if (wasBusy && !p.busy && p.justFinished) {
      notice(p.justFinished)
      save(true)
    }
    wasBusy = p.busy
  }
  p.onChange = showTask
  function start(jobs: Task[]) {
    if (care.handoff || care.hold) {
      notice('请先查看屏幕上方的照护提醒')
      close()
      return
    }
    if (p.busy) return
    close()
    changeEdit(false)
    taskPlan = []
    last = ''
    input.blur()
    if (!jobs.length) {
      notice('没有执行操作。试试「去客厅等我」或「整理餐桌」')
      showTask()
      remote.extend()
      input.select()
      return
    }
    input.value = ''
    clearNotice()
    const inspect =
      s.mode === 'room' &&
      ((s.detailName === '书房书架' && (jobs[0] === 'book' || jobs[0].endsWith('Shelf'))) ||
        (s.detailName === '厨房水槽' && (jobs[0] === 'meal' || jobs[0].endsWith('Rack'))) ||
        (s.detailName === bowlName && jobs[0] === 'pet'))
    if (!inspect && dramatic && (s.mode === 'room' || (s.mode === 'follow' && s.portrait))) {
      s.following()
      onOff('camera', true)
    }
    p.start(jobs)
  }
  const cancelQuery = () => {
    reqId++
    thinking = false
    taskPlan = []
    input.disabled = false
    showTask()
  }
  const waitMenu = ({ title, choices, alternative }: WaitPrompt) => {
    input.value = ''
    pop(
      'standby',
      '<h2>' +
        title +
        '</h2><p class="info">到达后原地等候，物品保持原样。</p>' +
        '<div class="grid">' +
        choices
          .map((k) =>
            row('run-' + k, choices.length === 1 || k === 'waitHere' ? tasks[k] : waitPlaces[k], 'robot'),
          )
          .join('') +
        (alternative
          ? row('run-' + alternative, tasks[alternative], alternative === 'tidy' ? 'crate' : 'tray')
          : '') +
        '</div><hr>' +
        row('dismiss', '取消', 'close'),
    )
  }
  if (villa && sessionStorage.getItem('oriel.openBath')) {
    sessionStorage.removeItem('oriel.openBath')
    room(17)
  }
  const submit = async (text: string) => {
    if (!text || thinking) return
    if (care.hold || care.handoff) return notice('请先查看屏幕上方的照护提醒')
    if (p.busy) {
      const urgent = /^(?:请)?(?:优先(?:执行|做)?|插队|紧急|加急)[，,：:\s]*/
      const addition = interpret(
        text.replace(urgent, '').replace(/^(?:追加|加一个任务|再加一项)[，,：:\s]*/, ''),
        mode !== 'rules',
      )
      remote.agenda.reset()
      if (addition.signal) {
        if (!p.signal(addition.signal)) return notice('清单中没有等待这条确认的任务')
        input.value = ''
        close()
        return notice(p.paused ? '已确认，继续后执行' : '已确认，按清单顺序执行')
      }
      if (addition.warning) return notice(addition.warning)
      if (addition.scheduleError) return notice('条件未识别，清单没有改变')
      if (!addition.tasks.length || addition.unknown || addition.issue)
        return notice('请写清要追加的任务和地点，原清单保持不变')
      input.blur()
      remote.agenda.preview(addition.tasks, urgent.test(text))
      return
    }
    input.blur()
    close()
    last = text
    const local = interpret(text, mode !== 'rules')
    if (local.scheduleError || local.signal) {
      input.value = ''
      return notice(
        local.signal ? '当前没有等待确认的任务' : '没有执行，请说明要等什么条件和要做的家务',
        4200,
      )
    }
    if (local.tasks.some(isGate)) {
      taskPlan = local.tasks
      showTask()
      return
    }
    if (
      /^(?:打开|查看|看看|去|切换到)?(?:饮品菜单|送饮品面板|饮水机|饮水机特写|饮品面板)$/.test(text.trim())
    ) {
      input.value = ''
      if (text.includes(machineName)) action('drinkView')
      return drinks()
    }
    if (/马桶盖|坐便器盖|马桶座圈|马桶圈|座圈/.test(text)) {
      const on = /打开|掀|抬起|翻起|开启/.test(text),
        off = /放下|关上|关闭|合上|盖上|合拢/.test(text)
      if (on === off || /不要|不许|别|不必|不用|无需|禁止|不想|取消/.test(text))
        return notice('未操作马桶，可按 J 在卫浴中选择开合')
      const w = s.house.toilets.find((t) => t.name === (/主卫|主卧/.test(text) ? '主卫' : '公卫'))
      if (!w) return notice('这套住宅只有公卫')
      input.value = ''
      w.view(s)
      onOff('camera', false)
      return box.toilet(w.index, /座圈|马桶圈/.test(text) ? 'seat' : 'lid', on)
    }
    if (beddingRequest(text)?.length === 0) {
      input.value = ''
      notice('这套住宅没有指定的卧室')
      return bedMenu()
    }
    if (lightOff(text)) {
      care.setLight(false)
      input.value = ''
      notice('起夜引导灯已关闭')
      return
    }
    if (local.movement === 'decline') {
      input.value = ''
      return notice('我留在原地，物品也保持原样。')
    }
    if (typeof local.movement === 'object') return waitMenu(local.movement)
    const careRequest = !!local.focus || local.tasks.some((t) => familyTasks.has(t))
    if (local.warning || (careRequest && !local.tasks.length)) {
      input.value = ''
      if (local.focus === 'pet' && !home.pet) return notice(local.warning || '住宅 Ⅲ 没有饲养宠物')
      familyOpen(local.focus ?? 'elder', local.warning || '未执行操作。请在这里选择具体的照护项目。')
      return
    }
    if (local.issue) {
      input.value = ''
      if (typeof local.issue === 'object') {
        const k = local.issue.clarify
        pop(
          'destination',
          '<div class="item-select"><h2>' +
            itemSpec[k].name +
            '放在哪里？</h2><p class="info">暂未移动物品。请选择机器人能送达的位置，或按 Esc 取消。</p>' +
            destinationRows(k) +
            '</div>',
        )
      } else notice('这项操作暂不支持，物品保持原位。')
      return
    }
    if (!careRequest && /^(跟随|跟着机器人)/.test(text)) return switchCamera('follow')
    if (!careRequest && /^(打开|关闭)冰箱/.test(text)) {
      p.setDoor(text.startsWith('打开') ? 1 : 0)
      notice('已调整冰箱门')
      input.value = ''
      return
    }
    if (!careRequest && /浴缸|放水(?!瓶)|排水|注水|龙头|投球|关水|停水|放掉水|排掉水|洗澡水/.test(text)) {
      if (!s.house.tub) {
        notice('在 Ⅳ 号别墅的主卫试试浴缸，按 5 前往')
        return
      }
      const tub = s.house.tub
      if (edit) changeEdit(false)
      input.value = ''
      room(17)
      if (tub.locked || care.hold) {
        notice(tub.locked ? '儿童防护中 · 禁止注水和投球' : '请先确认现场已清空')
        return
      }
      if (
        /不要|别|勿|不想|不用|禁止|不许|不必|不再|无需|然后|随后|再去|，|,|并且|同时|试问|吗|能否|能不能|修|检查|怎么|为何|可否|是否|漏水/.test(
          text,
        )
      ) {
        notice('水阀保持原状，请使用下方按键控制')
        return
      }
      if (/关闭|关掉|关水|停|关上/.test(text)) tub.control('stop')
      else if (/排|放掉|放空|抽干|放干/.test(text)) {
        if (!tub.flow.draining) tub.control('drain')
      } else if (/放水|注水|加水|接水|蓄水|装水|打开.*龙头|放满|洗澡水/.test(text)) {
        if (!tub.flow.filling) tub.control('fill')
      } else if (/投球|扔球|丢球/.test(text)) tub.control('ball')
      return
    }
    const offline = () => {
      if (local.confirm && local.tasks.length) {
        taskPlan = local.tasks
        showTask()
        if (local.unknown) notice('部分指令未识别，请核对安排')
      } else start(local.tasks)
    }
    if (
      careRequest ||
      local.tasks.some(isWait) ||
      (roomMention(text) && (!local.tasks.length || local.unknown)) ||
      local.tasks.some(isBedTask) ||
      local.tasks.some(isDrink) ||
      local.tasks.some(isCupJob) ||
      local.tasks.some(isDelivery) ||
      /书架|书柜|书橱/.test(text) ||
      mode !== 'hybrid' ||
      !link ||
      local.tasks.some((t) => ['dock', 'patrol', 'terrace', 'upstairs', 'downstairs'].includes(t)) ||
      (!local.confirm && local.tasks.length === 1) ||
      /不|别|勿|保留|除了|留下/.test(text)
    ) {
      return offline()
    }
    const id = ++reqId
    thinking = true
    input.disabled = true
    showTask()
    try {
      const raw = await invoke<string>('lab', { text })
      if (id !== reqId) return
      const arr = JSON.parse(raw)
      cancelQuery()
      const allowed = ['water', 'meal', 'tidy', 'remote', 'book', 'toy']
      if (
        !Array.isArray(arr) ||
        arr.length > 6 ||
        !arr.length ||
        !arr.every((k) => allowed.includes(k)) ||
        (arr.some((k) => k === 'tidy' || k === 'meal') && !cleanRequest(text))
      )
        return offline()
      taskPlan = [...new Set(arr)] as Task[]
      showTask()
    } catch {
      if (id !== reqId) return
      cancelQuery()
      link = false
      status()
      offline()
      if (local.tasks.length) notice('连接中断，已切回本机，请核对安排')
    }
  }
  function status() {
    el('connection').innerText =
      mode === 'rules'
        ? '本地规则'
        : mode === 'tiny'
          ? '本地小模型'
          : connecting
            ? '正在连接实验室'
            : link
              ? '混合模式'
              : '本地小模型'
    el('server').classList.toggle('connected', link)
  }
  async function connect() {
    if (mode !== 'hybrid' || !desktop || connecting) return
    connecting = true
    status()
    try {
      const alias = await invoke<string>('lab', { text: null })
      link = !!alias && mode === 'hybrid'
    } catch {
      link = false
    }
    connecting = false
    status()
    if (mode === 'hybrid' && !link) notice('实验室不可用，继续使用本地小模型')
  }
  function help() {
    pop(
      'help',
      '<h2>操作指南</h2><p>用下方遥控器安排家务。点击、拖动或滚动右侧旋钮切换视角，点左侧小屏收起或展开遥控器。按 J 控制柜门、灯和电器或查看镜子。按 6 打开家庭照护，按 X 让机器人停机。</p><p>按 Y 选择常温水、橙汁、柠檬茶或瓶装水。按 Enter 输入「去客厅等我」让机器人到达后停下。只输入「客厅」可选等候或收纳。按「指令」也可以操作灯、电视和冰箱。按「巡查」让机器人寻找需要收拾的物品。</p><p>执行中按 Enter 或点「清单」，可追加、优先执行、调整顺序或移除待办。试试「等我吃完饭再收拾餐桌」，饭后点「我吃完了」继续。</p><hr><p>左键拖动转向，滚轮缩放。WASD 移动，Q / E 升降，按住 Shift 加速。</p><p>Ⅳ 号住宅可输入「上楼巡查」「下楼」<br>5 体验 Ⅳ 号主卫浴缸，拖动水面或投球<br>N 整理床铺　J 卫浴与马桶盖<br>P 体验书房电脑，Esc 返回书房<br>7 厨房水槽特写　F 冰箱内部' +
        (home.pet ? '　8 ' + home.pet + '水碗特写' : '') +
        '<br>9 从入户门走进住宅　0 书架特写<br>G 欣赏挂画　← / → 切换　Esc 返回<br>R 切换住宅　M 选择房间　T 思考气泡<br>C 切换视角　4 机器人特写　L 切换光照<br>B 布置住宅　空格 暂停或继续<br>U 收起或展开遥控器　Esc 关闭面板</p><hr><p>布置模式可拖动餐椅、桌子和沙发。点击物品可跨房间摆放。点击入户门、冰箱门、电视、落地灯和厨房最右侧的抽屉可操作它们。</p><p>点击顶部住宅名或按 R 换房。各套住宅分开保存。点一下待命的机器人，它会点头挥手。头顶的气泡会告诉你它在忙什么，按 T 可以关闭。</p>' +
        row('tips', '查看视觉数据', 'eye') +
        row('dismiss', '知道了', 'check'),
    )
  }
  function info() {
    pop(
      'server',
      '<h2>机器人 H01 · 指令模式</h2><p>常用家务在本机运行。多步、含例外或由模型推断的任务会先显示安排。</p>' +
        row('mode-tiny', '本地小模型', 'robot', '离线 · 51 KiB', mode === 'tiny') +
        row('mode-rules', '仅用关键词规则', 'log', '离线', mode === 'rules') +
        (desktop
          ? row(
              'mode-hybrid',
              '本地优先，实验室辅助',
              'link',
              link ? '已连接' : connecting ? '连接中' : '可选',
              mode === 'hybrid',
            )
          : '') +
        (desktop
          ? '<p class="info">启用实验室辅助后，部分复杂指令会通过 SSH 发给 Qwen。断开时自动使用本地小模型。</p>'
          : '') +
        '<hr>' +
        row('tips', diagnostics ? '隐藏视觉数据' : '查看视觉数据', 'eye') +
        row('run-dock', '返回充电座', 'bolt'),
    )
  }
  function settings() {
    pop(
      'settings',
      '<h2>住宅与控制</h2>' +
        row('homes', '切换住宅', 'home', home.name + ' · ' + home.area + ' ㎡') +
        row('fixtures', '家居控制', 'bolt', 'J') +
        row('thought', '思考气泡', 'cloud', bubbles ? '开' : '关') +
        row('drinks', '送水与饮品', 'cup', 'Y') +
        row('standby', '让机器人去等候', 'robot') +
        row('beds', '整理床铺', 'bed', 'N') +
        row('run-patrol', '管家巡查', 'mark') +
        (villa ? levels() + row('run-terrace', '让机器人巡看露台', 'patrol') : '') +
        row('trace', '动作与观察记录', 'log') +
        row('quality', '画面质量', 'sun', s.finish.active ? '精细' : '流畅') +
        row('auto', dramatic ? '任务开始时自动跟随' : '保持当前观察位置', 'camera', dramatic ? '开' : '关') +
        row('rate', '仿真速度', 'bolt', p.speed + '×') +
        row('tips', '视觉与性能', 'eye', diagnostics ? '开' : '关') +
        row('lamp', s.house.devices.on ? '关闭室内灯' : '点亮室内灯', 'sun') +
        row('television', s.house.devices.watch ? '关闭电视' : '打开电视', 'play') +
        row('fridge', p.door ? '关闭冰箱' : '打开冰箱', 'fridge') +
        row('run-dock', '回到充电座', 'bolt') +
        '<hr>' +
        row('save', '保存当前场景', 'save') +
        row('load', '读取手动存档', 'load') +
        row('reset', '恢复初始住宅', 'reset') +
        (desktop ? row('screen', screen ? '改用窗口显示' : '切换至全屏', 'edit', 'F11') : '') +
        row('guide', '操作指南', 'help'),
    )
  }
  function action(k: string) {
    if (k === 'agenda') {
      if (remote.isOpen()) remote.fold()
      else {
        close()
        remote.extend()
      }
      return
    }
    if (k === 'agenda-add' || k === 'agenda-now' || k.startsWith('job-') || k.startsWith('signal-')) {
      if (care.hold || care.handoff) return notice('请先查看屏幕上方的照护提醒')
      if (!p.busy) return
      if (k.startsWith('signal-')) {
        if (p.waitingFor && p.signal(p.waitingFor, Number(k.slice(7))))
          notice(p.paused ? '已确认，继续后执行' : '已确认')
        return
      }
      const edit = k.match(/^job-(up|down|remove|first)-(\d+)$/)
      const state = edit
        ? p.adjust(+edit[2], edit[1] as 'up' | 'down' | 'remove' | 'first')
        : p.enqueue(remote.agenda.draft, k === 'agenda-now')
      if (!state) return notice('未修改清单，请检查任务')
      if (!edit) {
        input.value = ''
        remote.agenda.reset()
      }
      if (state === 'now') notice(p.paused ? '已优先安排，继续后执行' : '已优先安排，原任务保留')
      if (state === 'next') notice('做完手上这项，下一项优先执行')
      if (state === 'added') notice('已追加到清单末尾')
      if (state === 'removed' && p.busy) notice('已移除这项任务')
      return
    }
    if (k === 'standby') return waitMenu({ title: '要我去哪里等你？', choices: stops })
    if (k === 'drinks') return visible === 'drinks' ? close() : drinks()
    if (k.startsWith('serveAt-')) {
      const key = k.slice(8)
      if (Object.hasOwn(drinkStops, key)) drinkStop = key as Stop
      return drinks()
    }
    if (k === 'drinkView') {
      close()
      s.house.dispenser.view(s)
      onOff('camera', false)
      return
    }
    if (k === 'finishDrink' && !p.busy && !care.hold && !care.handoff) {
      physics.cup.set()
      save(true)
      notice('随行杯已空，可以选择下一杯了')
      return drinks()
    }
    if (k === 'beds') return visible === 'beds' ? close() : bedMenu()
    if (k.startsWith('inspect-bed')) return bedMenu(k.slice(8))
    if (k.startsWith('rumple-bed')) {
      const bed = s.house.beds.find((b) => b.task === k.slice(7))
      if (bed && !p.busy) {
        bed.set(0)
        save(true)
        bedMenu(bed.task)
      }
      return
    }
    if (k === 'allBeds') return start(s.house.beds.map((b) => b.task))
    if (k === 'fixtures') {
      if (visible === 'fixtures') return close()
      remote.fold()
      visible = 'fixtures'
      controls.show()
      return
    }
    if (k === 'pcView') {
      close()
      if (s.house.desktop.at(s)) return room(viewList.findIndex((v) => v[0] === '书房'))
      s.house.desktop.view(s)
      onOff('camera', false)
      return
    }
    if (k.startsWith('fix-')) {
      controls.act(k)
      onOff('camera', false)
      return
    }
    if (k === 'gallery' || k === 'art-next' || k === 'art-prev') {
      const works = s.house.gallery
      const i = s.picture ? works.indexOf(s.picture) : -1
      lookAtArt(works[(works.length + i + (k === 'art-prev' ? -1 : 1)) % works.length])
      return
    }
    if (k === 'art-back') {
      backFromArt()
      return
    }
    if (k === 'care') {
      if (visible === 'family') close()
      else familyOpen()
      return
    }
    if (k.startsWith('family-')) {
      familyAction(k.slice(7))
      return
    }
    if (
      (care.hold && ['pause', 'load', 'yes', 'spa', 'edit', 'fridge', 'extra-fridge'].includes(k)) ||
      (care.hold && (k.startsWith('home-') || k.startsWith('answer-')))
    ) {
      notice('停机中 · 请先确认现场')
      return
    }
    if (k === 'spa') {
      if (villa) {
        if (edit) changeEdit(false)
        room(17)
        return
      }
      if (p.busy || taskPlan.length || thinking) {
        notice('请先完成当前任务再切换住宅')
        return
      }
      sessionStorage.setItem('oriel.openBath', '1')
      action('home-villa')
      return
    }
    if (k.startsWith('bath-')) {
      if (!s.house.tub?.control(k.slice(5))) notice('防护中 · 此操作已锁定')
      return
    }
    if (k === 'compose' || k === 'spa-command') {
      if (remote.isOpen()) remote.fold()
      else {
        close()
        remote.extend()
      }
      return
    }
    if (k === 'display') {
      close()
      remote.toggle()
      return
    }
    if (k.startsWith('mode-')) {
      cancelQuery()
      mode = k.slice(5)
      localStorage.setItem(modelKey, mode)
      link = false
      status()
      close()
      if (mode === 'hybrid') void connect()
      else notice(mode === 'tiny' ? '本地小模型 · 支持离线使用' : '已切换为本地规则')
      return
    }
    if (k.startsWith('extra-')) {
      const command = k.slice(6)
      if (command === 'dock') action('run-dock')
      else if (!p.busy) {
        if (command === 'fridge') p.setDoor(p.door > 0.5 ? 0 : 1)
        else if (command === 'lamp' || command === 'television')
          box.power(command === 'lamp' ? '室内灯' : '电视')
        remote.refreshUtilities()
      }
      return
    }
    if (k.startsWith('home-')) {
      const target = homes.find((r) => r.id === k.slice(5))
      if (!target || target === home) {
        close()
        return
      }
      if (p.busy || thinking || taskPlan.length) {
        close()
        notice('请先完成或取消当前任务，再切换住宅')
        return
      }
      try {
        localStorage.setItem(program + '.auto', box.snapshot())
        localStorage.setItem(homeKey, target.id)
      } catch {
        sessionStorage.removeItem('oriel.openBath')
        notice('无法保存当前住宅，已保留现场')
        return
      }
      panel.innerHTML = '<h2>正在进入' + target.name + '…</h2>'
      location.reload()
      return
    }
    if (k.startsWith('answer-')) {
      p.answer(+k.slice(7))
      showTask()
      return
    }
    if (k.startsWith('careful-')) {
      const key = k.slice(8) as Kind
      if (!p.busy && kinds.includes(key)) {
        if (p.careful.has(key)) p.careful.delete(key)
        else p.careful.add(key)
        save(true)
        choose(key)
      }
      return
    }
    if (k.startsWith('send-') || k.startsWith('direct-')) {
      const kind = k.split('-')[1] as Kind
      if (kinds.includes(kind)) choose(kind, k.startsWith('direct-'))
      return
    }
    if (k.startsWith('place-')) {
      const [, item, name] = k.split('-')
      const ok = box.place(item as Kind, name)
      if (ok) {
        save(true)
        notice('已放到' + name)
      } else notice('这里没有足够的空位')
      close()
      return
    }
    if (k.startsWith('room-')) {
      if (edit && villa && +k.slice(5) === 17) changeEdit(false)
      room(+k.slice(5))
      return
    }
    if (k === 'fridgeView') {
      close()
      if (atFridge() && p.door > 0.99) return leaveFridge()
      if (!p.beginFridgeView()) {
        notice(p.busy ? '任务进行中，暂时由机器人操作冰箱' : '停机中 · 请先确认现场')
        return
      }
      inspectFridge(s)
      onOff('camera', false)
      return
    }
    if (k === 'bookView') {
      close()
      const { x, z } = bookBay
      s.detail('书房书架', V(x + 0.5, 1.15, z - 0.41), V(x, 0.96, z), 53)
      onOff('camera', false)
      return
    }
    if (k === 'sinkView' || k === 'bowlView') {
      close()
      if (k === 'sinkView') s.detail('厨房水槽', V(-3.708, 1.648, -4.02), V(-4.563, 0.96, -4.539), 39)
      else if (home.pet) petView(s, 'bowl')
      else return notice('住宅 Ⅲ 没有饲养宠物')
      onOff('camera', false)
      return
    }
    if (k.startsWith('cam-')) {
      close()
      switchCamera(k.slice(4))
      return
    }
    if (k === 'quality') {
      if (!s.render.extensions.has('EXT_color_buffer_float')) {
        notice('当前显卡采用流畅模式')
        return
      }
      s.finish.active = !s.finish.active
      localStorage.setItem(program + '.quality', s.finish.active ? '1' : '0')
      s.resize()
      notice(s.finish.active ? '精细画质' : '流畅画质')
      close()
      return
    }
    if (k.startsWith('run-')) {
      close()
      if (p.busy) {
        notice('请先完成或取消当前任务')
        return
      }
      cancelQuery()
      start([k.slice(4) as Task])
      return
    }
    switch (k) {
      case 'homes':
        pop('homes', listHomes())
        return
      case 'thought':
        bubbles = !bubbles
        localStorage.setItem(thoughtStorage, bubbles ? '1' : '0')
        notice(bubbles ? '思考气泡已开启' : '思考气泡已关闭')
        break
      case 'trace': {
        const history = p.history.filter((x, i) => x !== p.history[i - 1]).slice(-10)
        const recent = [...v.memory].filter(([k]) => v.time >= v.memory.get(k)!.time)
        const list = recent
          .map(
            ([k, h]) =>
              itemSpec[k].name + '　·　' + locate(h.p) + '　' + Math.round(p.time - h.time) + ' 秒前',
          )
          .join('<br>')
        pop(
          'trace',
          '<h2>动作记录</h2><p>' +
            html(history.join(' · ') || '还没有执行家务') +
            '</p><hr><h2>上次观察</h2><p>' +
            (list || '视野内尚未发现任务物品') +
            '</p>' +
            row('dismiss', '关闭', 'check'),
        )
        return
      }
      case 'settings':
        settings()
        return
      case 'help':
        help()
        return
      case 'guide':
        close()
        help()
        return
      case 'server':
        info()
        return
      case 'room':
        pop(
          'rooms',
          row('homes', home.name + ' · ' + home.area + ' ㎡', 'home', '切换住宅') +
            (villa
              ? '<hr><div class="villaQuick">' +
                levels() +
                row('spa', '主卫 · 浴缸水景', 'drop', '5') +
                row('run-terrace', '让机器人巡看露台', 'patrol') +
                '</div><p class="info">机器人可乘梯往返。巡查后在二楼待命，接到一楼家务会自动下楼。自由视角可用 W / S 走楼梯。</p>'
              : '') +
            '<div class="grid">' +
            row('pcView', '书房电脑', 'camera', 'P') +
            row('drinkView', '厨房饮水机', 'cup') +
            row('sinkView', '厨房水槽', 'drop', '7') +
            row('fridgeView', atFridge() && p.door > 0.99 ? '返回厨房' : fridgeTitle, 'fridge', 'F') +
            (home.pet ? row('bowlView', bowlName, 'drop', '8') : '') +
            '</div>' +
            (villa
              ? '<hr><h2>前往房间与庭院</h2><div class="grid villaViews">'
              : '<hr><h2>前往房间</h2><div class="grid">') +
            viewList
              .map(([name], i) =>
                row(
                  'room-' + i,
                  name === '玄关' ? '入户体验' : name,
                  '',
                  name === '玄关' ? '9' : '',
                  s.mode === 'room' && !s.walking
                    ? s.view === i
                    : locate(s.mode === 'room' ? s.camera.position : p.bot.pos) === name,
                ),
              )
              .join('') +
            '</div>',
        )
        return
      case 'camera':
        pop(
          'camera',
          '<h2>观察视角</h2>' +
            row('cam-room', '自由漫游', 'cursor', '1', s.mode === 'room' && !s.picture) +
            row('cam-follow', '跟随机器人', 'camera', '2', s.mode === 'follow' && !s.portrait) +
            row('cam-eye', '机器人视角', 'eye', '3', s.mode === 'eye') +
            row('cam-portrait', '机器人特写', 'robot', '4', s.mode === 'follow' && s.portrait) +
            row('bookView', '书架特写', 'camera', '0', s.detailName === '书房书架') +
            row('gallery', '欣赏挂画', 'gallery', 'G', !!s.picture),
        )
        return
      case 'exit':
        save(true)
        if (desktop) void getCurrentWindow().close()
        else notice('浏览器预览中，可直接关闭标签页')
        return
      case 'edit':
        changeEdit(!edit)
        break
      case 'arrange':
        changeEdit(true)
        break
      case 'stop':
        p.stop()
        break
      case 'pause':
        p.paused = !p.paused
        showTask()
        if (remote.isOpen()) return
        break
      case 'rate':
        p.speed = p.speed === 1 ? 2 : p.speed === 2 ? 4 : 1
        showTask()
        notice('仿真速度 ' + p.speed + '×')
        if (remote.isOpen()) return
        break
      case 'focus':
        switchCamera('follow')
        break
      case 'decline':
        cancelQuery()
        break
      case 'accept':
        start(taskPlan)
        break
      case 'local':
        cancelQuery()
        taskPlan = interpret(last).tasks
        if (taskPlan.length) showTask()
        else start([])
        break
      case 'light':
        s.setLight((s.lightMode + 1) % 3)
        el('light').innerHTML = icon(['sun', 'dawn', 'moon'][s.lightMode], 19)
        notice(phase[s.lightMode])
        break
      case 'lamp':
        box.power('室内灯')
        break
      case 'television':
        box.power('电视')
        break
      case 'fridge':
        if (!p.busy) {
          p.setDoor(1 - p.door)
          notice(p.door ? '已打开冰箱' : '已关闭冰箱')
        } else notice('请等待当前任务结束')
        break
      case 'save':
        save()
        break
      case 'load':
        cancelQuery()
        restore('.slot')
        break
      case 'reset':
        pop(
          'reset',
          '<h2>恢复初始住宅？</h2><p>当前任务将结束，家具、物品和机器人回到初始位置。已手动保存的场景仍会保留。</p>' +
            row('yes', '恢复初始状态', 'reset') +
            row('dismiss', '取消'),
        )
        return
      case 'yes':
        cancelQuery()
        restore('reset')
        save(true)
        break
      case 'auto':
        dramatic = !dramatic
        notice(dramatic ? '自动跟随已开启' : '保持当前观察位置')
        break
      case 'tips':
        diagnostics = !diagnostics
        if (!diagnostics) el('vision').innerHTML = ''
        break
      case 'screen':
        if (desktop) {
          screen = !screen
          void getCurrentWindow().setFullscreen(screen)
        }
        break
    }
    close()
  }
  app.addEventListener('click', (e) => {
    const b = (e.target as Element).closest('button')
    if (b && e.detail > 0) b.blur()
    if (b && b.id !== 'send') action(b.dataset.do || b.id)
  })
  el('form').addEventListener('submit', (e) => {
    e.preventDefault()
    void submit(input.value.trim())
  })
  window.addEventListener('keydown', (e) => {
    if (e.isComposing) return
    const target = e.target as HTMLElement
    if (target.tagName === 'BUTTON' && (e.key === 'Enter' || e.key === ' ')) return
    if (e.key === 'Escape') {
      if (remote.isOpen() || visible) close()
      else if (s.house.desktop.at(s)) action('pcView')
      else if (s.picture) backFromArt()
      else if (atFridge()) leaveFridge()
      else if (edit) changeEdit(false)
      else if (s.mode !== 'room') switchCamera('room')
      else help()
      return
    }
    if (document.activeElement === input) return
    const k = e.key.toLowerCase()
    if (e.ctrlKey && k === 'z' && edit && box.undo && !p.busy) {
      box.restore(box.undo)
      notice('已撤销移动')
      box.undo = undefined
      return
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if ('wasdqe'.split('').includes(k) || k === 'shift') {
      s.keys.add(k)
      return
    }
    if (e.repeat) return
    if (s.picture && !visible && (k === 'arrowleft' || k === 'arrowright')) {
      e.preventDefault()
      action(k === 'arrowleft' ? 'art-prev' : 'art-next')
      return
    }
    const map: Record<string, string> = {
      y: 'drinks',
      j: 'fixtures',
      p: 'pcView',
      n: 'beds',
      f: 'fridgeView',
      g: 'art-next',
      b: 'edit',
      u: 'display',
      m: 'room',
      r: 'homes',
      t: 'thought',
      l: 'light',
      h: 'help',
      v: 'tips',
      '0': 'bookView',
      '1': 'cam-room',
      '2': 'cam-follow',
      '3': 'cam-eye',
      '4': 'cam-portrait',
      '5': 'spa',
      '6': 'care',
      '7': 'sinkView',
      '8': 'bowlView',
      '9': 'room-' + viewList.findIndex((v) => v[0] === '玄关'),
      x: 'family-halt',
      f11: 'screen',
      '?': 'help',
    }
    if (k === 'c') switchCamera(s.mode === 'follow' ? 'eye' : s.mode === 'eye' ? 'room' : 'follow')
    else if (k === ' ' && p.busy) {
      e.preventDefault()
      action('pause')
    } else if (k === 'enter') {
      e.preventDefault()
      close()
      remote.extend()
    } else if (map[k]) {
      e.preventDefault()
      action(map[k])
    }
  })
  window.addEventListener('keyup', (e) => s.keys.delete(e.key.toLowerCase()))
  window.addEventListener('blur', () => s.keys.clear())
  window.addEventListener('contextmenu', (e) => {
    if (e.target !== input) e.preventDefault()
  })
  status()
  window.addEventListener('online', () => void connect())
  void connect()
  if (localStorage.getItem(program + '.quality') === '0') {
    s.finish.active = false
    s.resize()
  }
  const bathBar = el('bathBar')
  const updateBath = () => {
    const tub = s.house.tub
    if (!tub) return
    const pos = s.camera.position
    const show =
      s.mode === 'room' &&
      pos.x > 1 &&
      pos.x < 3.95 &&
      pos.y < 2.99 &&
      pos.z > 1.16 &&
      pos.z < 5 &&
      !visible &&
      !edit &&
      !p.busy &&
      !thinking &&
      !taskPlan.length &&
      !remote.isOpen()
    if (bathBar.hidden === show) {
      bathBar.hidden = !show
      app.classList.toggle('bathing', show)
    }
    if (!show) return
    const f = tub.flow
    const levels = (f.depth * 100).toFixed(1) + ' cm  ·  ' + Math.round(f.volume) + ' L'
    if (el('bathLevel').textContent !== levels) {
      el('bathLevel').textContent = levels
      bathBar.style.setProperty('--level', (f.depth / bathLimit) * 100 + '%')
    }
    for (const k of ['fill', 'drain'] as const) {
      const btn = el('bath-' + k) as HTMLButtonElement
      const on = k === 'fill' ? f.filling : f.draining
      btn.disabled =
        tub.locked || !!care.hold || (!on && (k === 'fill' ? f.depth >= bathLimit : f.depth <= 0.0001))
      if (btn.getAttribute('aria-pressed') === String(on)) continue
      btn.setAttribute('aria-pressed', String(on))
      btn.querySelector('span')!.textContent = k === 'fill' ? (on ? '关水' : '注水') : on ? '关阀' : '排水'
    }
    for (const id of ['bath-ball', 'bath-reset'])
      (el(id) as HTMLButtonElement).disabled = tub.locked || !!care.hold
    const tip = bathBar.querySelector('small')!
    const info = tub.locked ? '儿童防护 · 已锁定' : '拖动水面制造波纹'
    if (tip.textContent !== info) tip.textContent = info
    const rate = el('bath-rate').querySelector('b')!
    const speed = f.accelerated ? '×40' : '×1'
    if (rate.textContent !== speed) rate.textContent = speed
  }
  let updated = -5
  return {
    box,
    save,
    update(fps: number, t: number) {
      if (!atFridge()) p.endFridgeView()
      updatePicture()
      updateBath()
      thought(t, bubbles && !visible && !edit, thinking)
      app.classList.toggle('pc-view', s.house.desktop.at(s) && !p.busy && !remote.isOpen())
      if (t - updated < 0.34) return
      updated = t
      refreshCare()
      el('roomName').innerText =
        s.mode === 'room' && !s.walking
          ? s.detailName || viewList[s.view][0]
          : locate(s.mode === 'room' ? s.camera.position : p.bot.pos)
      remote.update()
      if (diagnostics || s.mode === 'eye') {
        if (p.time - v.time > 0.4 && !p.paused) v.scan(p.time)
        const lines = [...v.seen].map(
          ([k, h]) => itemSpec[k].name + '　' + h.p.distanceTo(v.cam.position).toFixed(2) + ' m',
        )
        el('vision').innerHTML =
          '<b>RGB-D　/　H01</b><p>' +
          Math.round(fps) +
          ' FPS　·　' +
          v.w +
          ' × ' +
          v.h +
          '　·　' +
          Math.round(v.cost) +
          ' ms</p><p>' +
          (lines.join('<br>') || '当前未识别到可操作物品') +
          '</p>'
      } else if (el('vision').innerHTML) el('vision').innerHTML = ''
    },
  }
}
