import { V } from './form'
import { locate } from './house'
import type { Sandbox } from './interaction'
import { icon } from './icons'
import { studio } from './residence'

export function fixtures(box: Sandbox, panel: HTMLElement) {
  const { stage: s } = box.policy,
    { storage, power, devices } = s.house
  let tab = 0
  const button = (id: string, label: string, active = false, title = '') =>
    '<button data-do="fix-' +
    id +
    '" class="' +
    (active ? 'active' : '') +
    '" title="' +
    (title || label) +
    '" aria-label="' +
    (title || label) +
    '" aria-pressed="' +
    active +
    '">' +
    label +
    '</button>'
  function html() {
    const tabs = ['灯与电器', '柜门与抽屉', '卫浴']
    let body = ''
    const label = (t: string) => '<h3>' + t + '</h3>'
    if (!tab) {
      body = '<p>点名称查看近景，点右侧控制电源。</p>'
      for (const kind of ['lamp', 'appliance']) {
        body += label(kind === 'lamp' ? '照明' : '电器')
        power.circuits.forEach((c, i) => {
          if (c.kind !== kind) return
          body +=
            '<div class="equipment">' +
            button('look-' + i, c.name, false, '查看' + c.name) +
            (c.plug
              ? button(
                  'plug-' + i,
                  c.plugged ? '拔下' : '接上',
                  false,
                  (c.plugged ? '拔下' : '接上') + c.name + '插头',
                )
              : '') +
            button(
              'toggle-' + i,
              c.on ? '已开' : c.plugged ? '已关' : '断电',
              c.on,
              (c.on ? '关闭' : '开启') + c.name,
            ) +
            '</div>'
        })
      }
      body +=
        '<div class="reset-bank">' + button('all', devices.on ? '关闭分区照明' : '开启分区照明') + '</div>'
    } else if (tab === 1) {
      const groups = new Map<string, Map<string, number[]>>()
      function add(area: string, name: string, id: number) {
        if (!groups.has(area)) groups.set(area, new Map())
        const entries = groups.get(area)!
        if (!entries.has(name)) entries.set(name, [])
        entries.get(name)!.push(id)
      }
      add('厨房', '餐具抽屉', -1)
      for (const l of storage.leaves) {
        const area = l.name.includes('餐边柜')
          ? '餐厅'
          : l.name.includes('浴室柜') && l.center.x > 0
            ? '主卫'
            : l.center.y > 3.1
              ? '二楼'
              : l.name.startsWith('玄关')
                ? '玄关'
                : l.name.startsWith('厨房') || l.name.includes('岛台') || l.name === '水槽柜'
                  ? '厨房'
                  : locate(l.center)
        add(area, l.name, l.id)
      }
      body =
        '<p>点编号开合并查看近景。金色表示已打开。机器人出发前会收起柜门，儿童巡查会保留餐具抽屉的原状态。</p><div class="reset-bank">' +
        button('shut', '全部收起') +
        '</div>'
      for (const [area, entries] of groups) {
        body += label(area)
        if (area === '厨房')
          body +=
            '<div class="compartments"><strong>冰箱抽屉</strong><div>' +
            s.house.refrigerator.drawers
              .map((d, i) =>
                button('cold-' + i, ['冻', '左', '右'][i], d.open, (d.open ? '关闭' : '打开') + d.name),
              )
              .join('') +
            '</div></div>'
        for (const [name, ids] of entries) {
          body +=
            '<div class="compartments"><strong>' +
            name +
            '</strong><div>' +
            ids
              .map((id, j) => {
                const active = id === -1 ? devices.pulled : storage.leaves[id].open
                return button(
                  'leaf-' + (id + 1),
                  String(j + 1),
                  active,
                  (active ? '关闭' : '打开') + area + name + ' ' + (j + 1),
                )
              })
              .join('') +
            '</div></div>'
        }
      }
    } else {
      body = label('浴室镜') + '<p>走到镜前或移动视角，查看房间与机器人的倒影。</p>'
      body += s.mirrors
        .map((m, i) => '<div class="reset-bank">' + button('mirror-' + i, m.name) + '</div>')
        .join('')
      body += label('坐便器') + '<p>点名称查看近景。座圈掀起前会先开盖，合盖时先放下座圈。</p>'
      for (const w of s.house.toilets)
        body +=
          '<div class="equipment">' +
          button('wc-' + w.index, w.name + '马桶', false, '查看' + w.name + '马桶') +
          button(
            'lid-' + w.index,
            w.open ? '合盖' : '开盖',
            w.open,
            (w.open ? '关闭' : '打开') + w.name + '马桶盖',
          ) +
          button(
            'seat-' + w.index,
            w.raised ? '放下座圈' : '掀起座圈',
            w.raised,
            (w.raised ? '放下' : '掀起') + w.name + '座圈',
          ) +
          '</div>'
    }
    return (
      '<div class="fix-header"><h2>家居控制</h2><button data-do="dismiss" aria-label="关闭面板">' +
      icon('close', 16) +
      '</button></div><div class="fix-tabs">' +
      tabs.map((v, i) => button('tab-' + i, v, i === tab)).join('') +
      '</div><section>' +
      body +
      '</section>'
    )
  }
  function show() {
    panel.className = 'panel fixtures'
    panel.innerHTML = html()
  }
  function act(id: string) {
    const [, action, idx] = id.split('-'),
      i = Number(idx)
    const scroll = panel.querySelector('section')?.scrollTop ?? 0
    if (action === 'tab') tab = i
    else if (action === 'cold') box.coldDrawer(i, true)
    else if (action === 'shut') box.operate(-2)
    else if (action === 'all') box.power('室内灯')
    else if (action === 'wc' || action === 'lid' || action === 'seat') {
      s.house.toilets[i].view(s)
      if (action === 'wc') return box.close()
      box.toilet(i, action)
    } else if (action === 'mirror') s.mirrors[i].view()
    else if (action === 'leaf') {
      const leaf = i - 1,
        { eye, target, fov } = storage.view(leaf)
      s.detail(storage.leaves[leaf]?.name ?? '餐具抽屉', eye, target, fov)
      box.operate(leaf)
    } else {
      const c = power.circuits[i]
      const plug = action === 'plug'
      if (c.name === '书房显示器' && !plug) {
        s.house.desktop.view(s)
        if (action === 'look') return box.close()
      } else {
        const center = plug ? c.plug!.getWorldPosition(V()) : c.center.clone()
        const screen = c.name === '电视'
        const offset = plug
          ? 0.42
          : screen
            ? 1.31
            : c.name === '餐厅灯' && studio
              ? 0.478
              : c.kind === 'lamp'
                ? 0.49
                : 0.66
        const eye = center.clone().addScaledVector(c.normal, offset)
        eye.y += screen && !plug ? 0.22 : 0.105
        if (c.name === '电视' && !plug) center.y += 0.26
        s.detail(c.name, eye, center, 50)
      }
      if (action !== 'look') box.power(c.name, plug)
    }
    show()
    if (action !== 'tab') panel.querySelector('section')!.scrollTop = scroll
  }
  return { act, show }
}
