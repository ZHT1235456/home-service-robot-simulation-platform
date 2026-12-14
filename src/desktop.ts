import * as T from 'three'
import { bloom } from './bloom'
import { group, box, mesh, V, PI, steel, glow } from './form'
import { officeDX } from './residence'
import { displayScreen } from './power'
import type { Stage } from './stage'

const width = 1600,
  height = 900,
  title = '书房电脑'
const names = {
  pc: '此电脑',
  bin: '回收站',
  folder: '文件资源管理器',
  photo: '照片',
  calc: '计算器',
  settings: '设置',
  clock: '时钟',
  notes: '记事本',
  start: '开始',
  power: '关闭显示器',
}
type Icon = keyof typeof names
type App = Exclude<Icon, 'start' | 'power'>
type Hit = { x: number; y: number; w: number; h: number; label: string; action: () => void }
const pinned: App[] = ['folder', 'photo', 'notes', 'calc', 'clock', 'settings']
const paper = '#f8fbff',
  ink = '#122038',
  blue = '#0867c2'
const pad = (v: number) => String(v).padStart(2, '0')

// Everything on this simulated PC is painted locally, including the icons.
// Coordinates for interaction are the same ones used to draw each control.
export function installDesktop(scene: T.Scene) {
  const x = -5.656 + officeDX,
    y = 1.294,
    z = 4.654,
    panelWidth = 0.96,
    panelHeight = 0.54
  const panel = group(scene, x, y, z, PI)
  displayScreen(panel)
  const wallpaper = bloom()
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const c = canvas.getContext('2d')!
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  const screen = mesh(
    panel,
    new T.MeshBasicMaterial({ map: texture, toneMapped: false }),
    new T.PlaneGeometry(panelWidth, panelHeight),
    0,
    0,
    0,
    false,
  )
  screen.userData.desktop = true
  // Keep the 1600x900 texture resident while the cursor moves over the screen.
  const highlight = new T.MeshBasicMaterial({
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    toneMapped: false,
  })
  const hoverBox = mesh(panel, highlight, new T.PlaneGeometry(1, 1), 0, 0, 0.0006, false)
  hoverBox.visible = false
  hoverBox.raycast = () => {}
  box(panel, glow, 0.42, -0.289, -0.002, 0.013, 0.003, 0.006)
  const button = box(scene, steel, x - 0.42, y - 0.289, z + 0.004, 0.056, 0.014, 0.005, 0.002)
  button.userData.circuit = '书房显示器'
  const hits: Hit[] = []
  let app: App | undefined,
    start = false,
    max = false,
    min = false,
    night = false,
    showSeconds = false,
    minute = -1,
    second = -1
  let value = '0',
    acc = 0,
    operator = '',
    next = false
  const at = (s: Stage) => s.mode === 'room' && !s.walking && s.detailName === title
  const view = (s: Stage) => s.detail(title, V(x, y, z - 0.89), V(x, y, z), 45)
  const rect = (x: number, y: number, w: number, h: number, color: string, r = 0) => {
    c.beginPath()
    c.roundRect(x, y, w, h, r)
    c.fillStyle = color
    c.fill()
  }
  const circle = (x: number, y: number, r: number, color: string) => {
    c.beginPath()
    c.arc(x, y, r, 0, PI * 2)
    c.fillStyle = color
    c.fill()
  }
  const text = (
    str: string,
    x: number,
    y: number,
    size = 18,
    color = ink,
    weight = 400,
    align: CanvasTextAlign = 'left',
  ) => {
    c.font = weight + ' ' + size + 'px "Segoe UI","Microsoft YaHei UI",sans-serif'
    c.textBaseline = 'middle'
    c.textAlign = align
    c.fillStyle = color
    c.fillText(str, x, y)
  }
  const stroke = (points: number[], color = ink, sw = 2) => {
    c.beginPath()
    for (let j = 0; j < points.length; j += 2)
      j ? c.lineTo(points[j], points[j + 1]) : c.moveTo(points[j], points[j + 1])
    c.strokeStyle = color
    c.lineWidth = sw
    c.lineCap = 'round'
    c.lineJoin = 'round'
    c.stroke()
  }
  const icon = (id: Icon, x: number, y: number, size = 38) => {
    c.save()
    c.translate(x - size / 2, y - size / 2)
    c.scale(size / 40, size / 40)
    switch (id) {
      case 'start':
        for (const i of [1, 21])
          for (const j of [1, 21]) rect(i, j, 18, 18, j === 1 ? '#0b98f5' : '#0768d9', 0.7)
        break
      case 'pc':
        rect(1, 4, 38, 26, '#405068', 2)
        rect(3, 6, 34, 21, '#148ee8')
        stroke([4, 26, 35, 8, 35, 26], '#80e3ff', 2)
        rect(17, 30, 6, 4, '#717988')
        rect(9, 34, 22, 3, '#505565', 1)
        break
      case 'bin':
        rect(6, 5, 28, 33, '#a3bed5', 5)
        rect(7, 6, 26, 30, '#edf6ff', 4)
        rect(4, 3, 32, 6, '#b0c5d6', 2)
        rect(5, 3, 30, 3, 'white', 1)
        text('♻', 20, 22, 23, blue, 600, 'center')
        break
      case 'folder':
        rect(1, 6, 37, 29, '#df9522', 4)
        rect(1, 4, 18, 12, '#ffc53a', 3)
        rect(2, 9, 35, 21, '#fff2bf', 2)
        rect(1, 12, 38, 23, '#ffce43', 3)
        rect(15, 31, 10, 4, '#1679c9', 1)
        break
      case 'photo':
        rect(1, 3, 38, 34, '#1d71dd', 6)
        circle(29, 12, 4, '#ffe9a1')
        c.fillStyle = '#31cdea'
        c.fill(new Path2D('M1 31 L14 14 L37 35 L7 35Z'))
        c.fillStyle = '#0743ae'
        c.fill(new Path2D('M11 36 L29 19 L39 30 Q38 37 32 37Z'))
        break
      case 'calc':
        rect(5, 1, 30, 38, '#46637d', 4)
        rect(8, 4, 24, 10, '#c9efff', 2)
        for (let i = 0; i < 3; i++)
          for (let j = 0; j < 3; j++) rect(9 + i * 8, 17 + j * 7, 6, 5, i === 2 ? '#4fc4ff' : '#fafafa', 1)
        break
      case 'notes':
        rect(5, 2, 31, 36, '#1a9cdb', 4)
        rect(6, 8, 26, 28, '#faffff', 2)
        for (let i = 0; i < 4; i++) {
          rect(9, 13 + i * 6, 18 - (i % 2) * 4, 2, '#80b4d2')
          rect(9 + i * 6, 0, 3, 7, '#52748a', 1)
        }
        break
      case 'clock':
        circle(20, 20, 19, '#154477')
        circle(20, 20, 16, '#f9fcff')
        stroke([20, 8, 20, 20, 29, 25], '#1161c7', 3)
        circle(20, 20, 2, '#ff7d4a')
        break
      case 'settings':
        for (let i = 0; i < 8; i++) {
          c.save()
          c.translate(20, 20)
          c.rotate((i * PI) / 4)
          rect(-3, -20, 6, 10, '#596c83', 1)
          c.restore()
        }
        circle(20, 20, 16, '#7189a2')
        circle(20, 20, 10, '#d7edff')
        circle(20, 20, 7, '#0074d5')
        break
      case 'power':
        c.beginPath()
        c.arc(20, 22, 14, -1.01, PI + 1.01)
        c.strokeStyle = ink
        c.lineWidth = 3
        c.stroke()
        stroke([20, 3, 20, 20], ink, 3)
        break
    }
    c.restore()
  }
  const hit = (x: number, y: number, w: number, h: number, label: string, action: () => void) =>
    hits.push({ x, y, w, h, label, action })
  const open = (id: App) => {
    start = min = false
    app = id
    max = false
  }
  function tile(id: App, x: number, y: number, w: number, h: number, sz = 42) {
    icon(id, x + w / 2, y + sz * 0.64, sz)
    text(names[id], x + w / 2, y + sz + 22, 17, ink, 500, 'center')
    const offset = c.getTransform()
    hit(offset.e + x, offset.f + y, w, h, names[id], () => open(id))
  }
  function shadow(x: number, y: number, w: number, h: number) {
    c.save()
    c.shadowBlur = 43
    c.shadowColor = '#00144651'
    c.shadowOffsetY = 13
    rect(x - 1, y - 1, w + 2, h + 2, '#a2b6cd', 15)
    c.restore()
    rect(x, y, w, h, '#f6faff', 14)
  }
  function taskbar(d: Date) {
    rect(0, 834, width, 66, night ? '#c8d4ea' : '#ebf4fff5')
    rect(0, 834, width, 1, '#ffffff')
    const all: (App | 'start')[] = ['start', ...pinned]
    if (app && !all.includes(app)) all.push(app)
    for (const [i, id] of all.entries()) {
      const x = width / 2 + (i - (all.length - 1) / 2) * 65
      if ((id === 'start' && start) || (app === id && !min)) rect(x - 28, 840, 56, 54, '#ffffffdf', 7)
      icon(id, x, 867, 35)
      if (id === app) rect(x - 10, 890, 20, 4, min ? '#718096' : blue, 2)
      hit(x - 30, 835, 60, 65, names[id], () => {
        if (id === 'start') start = !start
        else if (id === app) {
          min = !min
          start = false
        } else open(id)
      })
    }
    stroke([1311, 871, 1318, 864, 1325, 871])
    text('中', 1358, 868, 19, ink, 500, 'center')
    for (let i = 0; i < 3; i++) {
      c.beginPath()
      c.arc(1400, 875, 5 + i * 5, PI * 1.24, PI * 1.76)
      c.strokeStyle = ink
      c.lineWidth = 2
      c.stroke()
    }
    circle(1400, 875, 1.6, ink)
    stroke([1422, 864, 1427, 864, 1433, 859, 1433, 876, 1427, 871, 1422, 871, 1422, 864])
    for (const i of [6, 11]) {
      c.beginPath()
      c.arc(1432, 867, i, -0.8, 0.8)
      c.stroke()
    }
    const time =
      pad(d.getHours()) + ':' + pad(d.getMinutes()) + (showSeconds ? ':' + pad(d.getSeconds()) : '')
    text(time, 1572, 855, 17, ink, 500, 'right')
    text([d.getFullYear(), d.getMonth() + 1, d.getDate()].join('/'), 1572, 879, 17, ink, 500, 'right')
    rect(1591, 846, 1, 42, '#7e8698')
    hit(1300, 835, 156, 65, '快速设置', () => open('settings'))
    hit(1457, 835, 128, 65, '时钟', () => open('clock'))
    hit(1586, 835, 14, 65, '显示桌面', () => {
      start = false
      min = true
    })
  }
  function launcher() {
    const x = 457,
      y = 206,
      w = 686
    shadow(x, y, w, 610)
    hit(x, y, w, 610, '开始菜单', () => {})
    text('已固定', x + 54, y + 48, 21, ink, 600)
    for (const [j, id] of [...pinned, 'pc' as const, 'bin' as const].entries())
      tile(id, x + 39 + (j % 4) * 152, y + 94 + Math.floor(j / 4) * 112, 152, 98, 45)
    rect(x + 37, y + 318, w - 74, 1, '#ced9e8')
    text('推荐的项目', x + 54, y + 359, 20, ink, 600)
    const recommendations: App[] = ['notes', 'photo']
    recommendations.forEach((id, i) => {
      const x0 = x + 55 + i * 300
      icon(id, x0 + 21, y + 432, 42)
      text(i ? '蓝色绽放' : '书房使用说明.txt', x0 + 56, y + 419, 18, ink, 500)
      text(i ? '桌面背景' : '文本文档', x0 + 56, y + 448, 16, '#5b6879')
      hit(x0, y + 393, 283, 82, names[id], () => open(id))
    })
    rect(x, y + 523, w, 87, '#e6effb', 14)
    circle(x + 70, y + 566, 22, '#98bce1')
    circle(x + 70, y + 559, 7, 'white')
    rect(x + 58, y + 569, 24, 13, 'white', 6)
    text('家庭用户', x + 109, y + 567, 18, ink, 500)
    icon('power', x + w - 68, y + 566, 29)
    hit(x + w - 103, y + 537, 70, 58, '关闭显示器', () => {
      start = false
      powerOff = true
    })
  }
  function key(k: string) {
    if (k === 'C') {
      value = '0'
      acc = 0
      operator = ''
      next = false
      return
    }
    if (k === '⌫') {
      if (!next) value = value.slice(0, -1) || '0'
      return
    }
    if (/^[0-9.]$/.test(k)) {
      if (next || value === '错误') {
        value = '0'
        next = false
      }
      if (k === '.' && value.includes('.')) return
      if (value.length < 12) value = value === '0' && k !== '.' ? k : value + k
      return
    }
    if (value === '错误') return
    const n = Number(value)
    if (operator && !next) {
      const v = operator === '+' ? acc + n : operator === '−' ? acc - n : operator === '×' ? acc * n : acc / n
      value = Number.isFinite(v) ? String(+v.toPrecision(10)) : '错误'
    }
    if (value === '错误') {
      acc = 0
      operator = ''
      next = true
      return
    }
    acc = Number(value)
    operator = k === '=' ? '' : k
    next = true
  }
  function windowView(id: App, d: Date) {
    const w = max ? 1552 : id === 'calc' ? 468 : 996,
      h = max ? 796 : 631,
      x = (width - w) / 2,
      y = (834 - h) / 2
    shadow(x, y, w, h)
    hit(x, y, w, h, names[id], () => {
      start = false
    })
    rect(x + 10, y + 10, w - 20, h - 20, '#ffffff', 8)
    rect(x + 1, y + 1, w - 2, 64, '#e9f1fb', 12)
    icon(id, x + 32, y + 32, 26)
    text(names[id], x + 58, y + 33, 18, ink, 500)
    const right = x + w
    stroke([right - 167, y + 32, right - 151, y + 32], ink, 1.6)
    stroke(
      [right - 103, y + 25, right - 89, y + 25, right - 89, y + 39, right - 103, y + 39, right - 103, y + 25],
      ink,
      1.6,
    )
    for (const t of [-7, 7]) stroke([right - 32 + t, y + 25, right - 32 - t, y + 39], ink, 1.7)
    hit(right - 192, y, 64, 62, '最小化', () => {
      min = true
    })
    hit(right - 128, y, 64, 62, max ? '还原' : '最大化', () => {
      max = !max
    })
    hit(right - 64, y, 64, 62, '关闭', () => {
      app = undefined
    })
    c.save()
    c.translate(x, y)
    if (id === 'pc' || id === 'folder' || id === 'bin') {
      const folders: App[] = ['folder', 'pc', 'bin', 'photo', 'notes']
      rect(12, 68, 215, h - 80, '#f6f9fe', 6)
      folders.forEach((a, i) => {
        const row = 116 + i * 59
        if (id === a) {
          rect(19, row - 24, 200, 48, '#e0edfa', 8)
          rect(20, row - 12, 4, 25, blue, 2)
        }
        icon(a, 46, row, 23)
        text(a === 'folder' ? '主页' : names[a], 71, row, 18)
        hit(x + 15, y + row - 26, 203, 54, names[a], () => open(a))
      })
      text(id === 'folder' ? '快速访问' : names[id], 269, 121, 26, ink, 600)
      rect(268, 157, w - 319, 1, '#d2dbe5')
      if (id === 'bin') {
        icon('bin', w / 2 + 100, 284, 76)
        text('此文件夹为空', w / 2 + 100, 355, 21, '#627282', 400, 'center')
      } else {
        const files: App[] =
          id === 'folder' ? ['pc', 'photo', 'notes', 'settings'] : ['photo', 'notes', 'clock', 'calc']
        files.forEach((f, i) => tile(f, 252 + (i * (w - 280)) / 4, 198, (w - 280) / 4, 108, 58))
        text(id === 'pc' ? '设备' : '推荐', 268, 369, 21, ink, 600)
        icon(id === 'pc' ? 'pc' : 'notes', 300, 443, 48)
        text(id === 'pc' ? '书房电脑   ·   Windows 11' : '书房使用说明.txt', 349, 435, 20)
        text(id === 'pc' ? '家庭用户   ·   本地仿真' : '文本文档', 349, 468, 17, '#6c7580')
        hit(x + 265, y + 399, 440, 102, id === 'pc' ? '设置' : '记事本', () =>
          open(id === 'pc' ? 'settings' : 'notes'),
        )
      }
    } else if (id === 'notes') {
      text('书房使用说明.txt', 52, 123, 26, ink, 600)
      const lines = [
        '欢迎使用书房电脑。',
        '单击屏幕底部的 Windows 图标可以打开开始菜单。',
        '在设置中切换桌面背景，或为时钟显示秒数。',
        '按 J 可以查看灯、显示器和电源插头。',
        '按 P 返回书房，按 Enter 向机器人发送家务指令。',
      ]
      lines.forEach((v, i) => text(v, 53, 198 + i * 57, 22))
      text('只读     UTF-8', w - 48, h - 44, 17, '#687483', 400, 'right')
    } else if (id === 'calc') {
      const left = (w - 420) / 2,
        top = (h - 630) / 2
      text(
        operator ? String(acc) + ' ' + operator : '标准',
        left + 404,
        top + 105,
        19,
        '#536479',
        500,
        'right',
      )
      text(value, left + 404, top + 166, value.length >= 11 ? 32 : 49, ink, 600, 'right')
      const keys = ['C', '⌫', '÷', '×', '7', '8', '9', '−', '4', '5', '6', '+', '1', '2', '3', '=', '0', '.']
      keys.forEach((k, i) => {
        const col = i < 16 ? i % 4 : i === 16 ? 0 : 2,
          row = i < 16 ? Math.floor(i / 4) : 4
        const a = left + col * 105,
          b = top + 214 + row * 78,
          wide = k === '0' ? 203 : 98,
          tall = k === '=' ? 148 : 70
        rect(a, b, wide, tall, k === '=' ? blue : '#edf3fa', 9)
        text(k, a + wide / 2, b + tall / 2, 27, k === '=' ? 'white' : ink, 500, 'center')
        hit(x + a, y + b, wide, tall, k, () => key(k))
      })
    } else if (id === 'photo') {
      const span = Math.min(w - 48, ((h - 112) * 16) / 9)
      c.drawImage(wallpaper, (w - span) / 2, 78, span, (span * 9) / 16)
      text('蓝色绽放', w / 2, h - 24, 17, ink, 500, 'center')
    } else if (id === 'clock') {
      icon('clock', w / 2, 186, 102)
      text(
        [pad(d.getHours()), pad(d.getMinutes()), pad(d.getSeconds())].join(':'),
        w / 2,
        303,
        78,
        ink,
        500,
        'center',
      )
      text(d.toLocaleDateString('zh-CN', { dateStyle: 'full' }), w / 2, 398, 28, '#445a75', 400, 'center')
    } else {
      text('个性化', 55, 130, 31, ink, 600)
      text('Windows 11    ·    书房电脑', 55, 185, 19, '#536479')
      for (let i = 0; i < 2; i++) {
        const active = i ? showSeconds : night,
          a = 250 + i * 111
        rect(46, a, w - 92, 95, '#edf3fa', 10)
        icon(i ? 'clock' : 'photo', 93, a + 47, 34)
        text(i ? '任务栏时钟显示秒数' : '深色桌面背景', 131, a + 48, 22)
        rect(w - 144, a + 31, 65, 33, active ? blue : '#aeb7c6', 18)
        circle(w - 127 + Number(active) * 31, a + 47, 12, 'white')
        hit(x + 46, y + a, w - 92, 95, i ? '时钟秒数' : '切换背景', () => {
          if (i) showSeconds = !showSeconds
          else night = !night
        })
      }
    }
    c.restore()
  }
  let powerOff = false
  function draw(d: Date) {
    hits.length = 0
    minute = d.getMinutes()
    second = d.getSeconds()
    c.drawImage(wallpaper, 0, 0)
    if (night) {
      c.globalCompositeOperation = 'multiply'
      rect(0, 0, width, height, '#254886')
      c.globalCompositeOperation = 'source-over'
    }
    for (const [i, a] of (['pc', 'bin', 'folder', 'notes'] as App[]).entries()) {
      const y = 34 + i * 123
      icon(a, 65, y + 29, 57)
      text(a === 'folder' ? '文件' : names[a], 65, y + 83, 19, night ? paper : ink, 500, 'center')
      hit(7, y - 9, 120, 112, names[a], () => open(a))
    }
    if (app && !min) windowView(app, d)
    if (start) {
      hits.length = 0
      launcher()
    }
    taskbar(d)
    texture.needsUpdate = true
  }
  draw(new Date())
  const find = (uv: T.Vector2) => {
    const a = uv.x * width,
      b = (1 - uv.y) * height
    for (let i = hits.length - 1; i >= 0; i--) {
      const h = hits[i]
      if (a >= h.x && a <= h.x + h.w && b >= h.y && b <= h.y + h.h) return h
    }
  }
  function click(s: Stage, uv: T.Vector2) {
    if (!at(s)) {
      view(s)
      return
    }
    const item = find(uv)
    if (item) item.action()
    else start = false
    hoverBox.visible = false
    draw(new Date())
    if (powerOff) {
      powerOff = false
      return s.house.power.use('书房显示器')
    }
  }
  function hover(uv?: T.Vector2) {
    const a = uv && find(uv)
    hoverBox.visible = false
    if (!a || (a.h > 120 && a.label !== '=')) return
    highlight.color.set(a.label === '关闭' ? '#fa153e' : a.label === '=' ? '#ffffff' : '#006de6')
    highlight.opacity = a.label === '关闭' ? 0.34 : 0.135
    hoverBox.position.set(
      ((a.x + a.w / 2) / width - 0.5) * panelWidth,
      (0.5 - (a.y + a.h / 2) / height) * panelHeight,
      0.0006,
    )
    hoverBox.scale.set(((a.w - 3) * panelWidth) / width, ((a.h - 3) * panelHeight) / height, 1)
    hoverBox.visible = true
  }
  let lastUpdate = 0
  function step(s: Stage) {
    if (hoverBox.visible && (!panel.visible || !at(s))) hover()
    const now = Date.now()
    if (!panel.visible || now - lastUpdate < 200) return
    lastUpdate = now
    const d = new Date(now)
    if (
      d.getMinutes() !== minute ||
      (((app === 'clock' && !min) || showSeconds) && d.getSeconds() !== second)
    )
      draw(d)
  }
  // Test only the depth of the known, fixed glass surface. Objects in front
  // of the monitor still contribute to recognition and obstacle detection.
  const onGlass = (p: T.Vector3) =>
    Math.abs(p.z - z) <= 0.003 &&
    Math.abs(p.x - x) <= panelWidth / 2 + 0.003 &&
    Math.abs(p.y - y) <= panelHeight / 2 + 0.003
  return {
    onGlass,
    view,
    at,
    click,
    step,
    screen,
    hover,
    label: (uv: T.Vector2) => find(uv)?.label ?? 'Windows 11 桌面',
  }
}
