import type { Policy } from './policy'
import { icon } from './icons'
import { cornerName } from './pet-views'
import { home, villa, dog } from './residence'
import { seniorRoom } from './care'
import type { CareTab } from './care-language'
import './care.css'

const button = (action: string, title: string, shape: string, style = '', disabled = false) =>
  '<button data-do="family-' +
  action +
  '" class="' +
  style +
  '" ' +
  (disabled ? 'disabled' : '') +
  '>' +
  icon(shape, 17) +
  title +
  '</button>'
const state = (label: string, value: string, warning = false) =>
  '<div class="family-line"><span>' +
  label +
  '</span><b class="' +
  (warning ? 'warm' : '') +
  '">' +
  value +
  '</b></div>'
const hero = (shape: string, title: string, copy: string) =>
  '<div class="care-hero"><i>' +
  icon(shape, 27) +
  '</i><div><strong>' +
  title +
  '</strong><small>' +
  copy +
  '</small></div></div>'
const foot = (str: string) => '<p class="care-note">' + str + '</p>'
export const familyChrome = () =>
  '<button id="care" class="pill" title="家庭照护（6）" aria-label="家庭照护（6）">' +
  icon('protect', 20) +
  '<span>照护</span></button>'
export function familyPanel(p: Policy, tab: CareTab, unlock: boolean, message: string) {
  const c = p.family,
    off = p.busy || !!c.hold || c.handoff
  let body =
    '<div class="care-head"><h2>家庭照护</h2><small>' +
    home.name +
    ' · 仿真</small><button data-do="dismiss" aria-label="收起照护面板">' +
    icon('close', 16) +
    '</button></div>'
  body +=
    '<div class="care-tabs">' +
    (['child', 'pet', 'elder'] as const)
      .map((key, i) =>
        key === 'pet' && !home.pet
          ? ''
          : button(
              key,
              ['儿童', '宠物', '长辈'][i],
              ['protect', 'paw', 'heart'][i],
              tab === key ? 'selected' : '',
            ),
      )
      .join('') +
    '</div>'
  if (message) body += '<div class="care-message" role="status">' + message + '</div>'
  if (tab === 'child') {
    const f = c.bath?.flow
    body += hero(
      'protect',
      c.protected ? '儿童防护已开启' : '儿童在家时开启',
      c.protected ? '注水与抽屉已限制 · 机器人慢行' : '开启后全屋生效，切换住宅时保留',
    )
    if (f)
      body += state(
        '浴缸',
        f.filling
          ? '正在注水'
          : f.draining
            ? '正在排空'
            : f.volume > 0
              ? '有水 · ' + Math.ceil(f.volume) + ' L'
              : '已排空',
        f.volume > 0 || f.filling,
      )
    body += state(
      '厨房抽屉',
      c.devices.pulled ? '拉开 · 请确认周围无人' : c.protected ? '已锁定' : '已关闭',
      c.devices.pulled,
    )
    if (villa) body += state('楼梯与泳池', c.protected ? '已显示围栏' : '未设围栏', !c.protected)
    if (c.devices.pulled) body += button('drawer', '确认无人接触后收起抽屉', 'check')
    if (c.protected && unlock) {
      body +=
        foot('请成年人确认孩子已离开危险区域，再解除浴缸和抽屉限制。') +
        '<div class="family-pair">' +
        button('keep', '保持防护', 'protect', 'primary') +
        button('off', '确认解除', 'check') +
        '</div>'
    } else {
      body += button(
        c.protected ? 'unlock' : 'on',
        c.protected ? '管理儿童防护' : '开启儿童防护',
        'protect',
        'primary',
      )
    }
    body +=
      '<div class="family-pair">' +
      button('run-child', '安全巡查', 'scan', '', off) +
      button(villa ? 'pool' : 'kitchen', villa ? '查看围栏' : '查看厨房', 'camera') +
      '</div>'
    if (c.lastReport) body += foot('上次巡查 · ' + c.lastReport)
    body += foot(
      (villa ? '开启时自动停水并排空浴缸。' : '') +
        '请成人全程照看孩子，特别是水边。检查窗户、柜体固定、热源和易取的小物件。',
    )
  } else if (tab === 'pet') {
    const capacity = c.station.profile.capacity
    body += hero(
      'paw',
      cornerName,
      dog
        ? '清水 ' + (capacity * c.level).toFixed(2) + ' / ' + capacity.toFixed(2) + ' L'
        : c.pouring
          ? '正在补水'
          : '模拟设备 · 清水余量',
    )
    body +=
      '<div class="care-gauge"><div><i style="width:' +
      Math.round(c.level * 100) +
      '%"></i></div><b>' +
      Math.round(c.level * 100) +
      '%</b></div>'
    body += state(
      '水位',
      c.pouring ? '正在出水' : c.level < 0.35 ? '建议补充' : c.level >= 0.85 ? '充足' : '可补充',
      c.level < 0.35,
    )
    body += button('run-pet', '让机器人去补水', 'drop', 'primary', off)
    body +=
      '<div class="family-pair">' +
      button('visit', dog ? '生活区全景' : '饮水站特写', 'camera') +
      button('low', '模拟低水位', 'empty', '', off) +
      '</div>'
    if (dog) {
      body +=
        '<div class="family-pair">' +
        button('bowl', '双碗特写', 'drop') +
        button('bed', '软窝和玩具', 'paw') +
        '</div>'
      body += foot('左侧水碗按需补充清水。右侧是慢食盘，添粮和清洗由家人负责。')
    } else
      body += foot(
        '机器人到站后读取设备水位。水量充足时会跳过。请家人每天清洗并更换饮水，喂食和用药由人负责。',
      )
  } else {
    body += hero('heart', '夜间陪伴', seniorRoom.label + '门口  →  公卫')
    body +=
      state('起夜引导灯', c.lit ? '已开启' : '已关闭') +
      state('模拟通道', c.routeOpen ? '可达' : '可能受阻 · 请查看', !c.routeOpen)
    if (c.reply) body += state('最近问候', c.reply, c.handoff)
    body += button('run-checkin', '让机器人去问候', 'heart', 'primary', off)
    body +=
      '<div class="family-pair">' +
      button(c.lit ? 'dark' : 'run-night', c.lit ? '关闭引导灯' : '点亮路线', 'spark', '', off) +
      button('viewnight', '查看夜景', 'moon') +
      '</div>'
    body += foot(
      '模拟问候等候 25 秒。需要家人或没有回应时，后续任务停止并在本机提醒。不会联系外部人员，也不能判断健康状况。',
    )
  }
  body +=
    '<div class="family-bottom">' +
    button(
      tab === 'pet' ? 'pet-near' : 'near',
      tab === 'pet' ? '模拟宠物靠近' : '模拟儿童靠近',
      'hand',
      '',
      !!c.hold,
    ) +
    button('halt', '停机 · X', 'stop', 'brake', !!c.hold) +
    '</div>'
  return body
}
export function familyAlert(p: Policy) {
  const c = p.family
  if (c.hold)
    return '<b>' + icon('pause', 18) + c.hold + ' · 已停机</b>' + button('clear', '确认周围已清空', 'check')
  if (c.handoff)
    return '<b>' + icon('heart', 18) + c.reply + ' · 仅本机提醒</b>' + button('ack', '家人已接手', 'check')
  if (c.lit && !c.routeOpen && !p.replyLeft)
    return (
      '<b>' + icon('protect', 18) + '起夜通道可能受阻 · 请检查家具位置</b>' + button('elder', '查看', 'heart')
    )
  if (p.replyLeft > 0 && p.ask?.answer === undefined)
    return '<b>' + icon('heart', 18) + '等待模拟回应 · ' + Math.ceil(p.replyLeft) + ' 秒</b>'
  return ''
}
