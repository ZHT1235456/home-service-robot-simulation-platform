import { icon } from './icons'
import { deliveryId } from './delivery'
import { drinkId, flavors, servings, servingML, type Flavor } from './drinks'
import './drinks.css'

export const drinkStops = { Desk: '书房书桌', Lounge: '客厅茶几', Dining: '餐厅餐桌' } as const
export type Stop = keyof typeof drinkStops

// Small original product illustrations for the handset, sized for mouse or touch.
function art(f: Flavor | 'bottle') {
  const shade = f === 'bottle' ? '#57a6ad' : servings[f].accent
  const glyph =
    f === 'bottle'
      ? '<path d="M26 13h13v7q0 3 6 9v28q0 5-5 5H25q-5 0-5-5V29q6-6 6-9z" fill="#d2edf1"/><rect x="19" y="32" width="27" height="20" rx="2" fill="#298d93"/><rect x="25" y="6" width="15" height="8" rx="2" fill="#298d93"/><path d="M32 36q-8 10 0 11 8-1 0-11" fill="white"/><path d="M24 32v17" stroke="white" opacity=".46" stroke-width="3"/>'
      : `<path d="M48 25Q66 23 57 39q-4 6-12 6" fill="none" stroke="#8962a9" stroke-width="5"/><path d="M9 20q1 35 10 36 13 4 23 0 7-4 8-36" fill="#9775b5"/><path d="M14 27l2 13q1 9 4 11" stroke="#bea4d5" fill="none" stroke-width="4" stroke-linecap="round"/>
    <ellipse cx="29.5" cy="20" rx="21" ry="10.5" fill="#fff9ea"/><ellipse cx="29.5" cy="22" rx="18.6" ry="7.4" fill="${shade}"/>
    <path d="M17 22q2-4 10-4" fill="none" stroke="white" opacity=".8" stroke-linecap="round" stroke-width="2"/>
    ${f === 'pure' ? '<path d="M34 1q-12 17 0 17T34 1" fill="#55b1d5"/>' : f === 'orange' ? '<circle cx="45" cy="11" r="10" fill="#f39a34"/><path d="M44 4Q32 6 33 1q10-3 11 3" fill="#7b975d"/>' : '<path d="M29 24Q36 5 53 5q-1 17-24 19" fill="#7e9c55"/><path d="M34 26a10 10 0 0 1 20-4z" fill="#ffd869" stroke="#ffefb4" stroke-width="2"/>'}
    <path d="M30 35q-7 10 0 10t0-10" fill="#fff2d8"/>`
  return `<svg width="48" height="48" viewBox="0 0 66 66" aria-hidden="true"><ellipse cx="33" cy="60" rx="24" ry="4" fill="#69380d" opacity=".11"/>${glyph}</svg>`
}
export function drinkPanel(stop: Stop, contents: string, where: string, ready: boolean) {
  const options = (Object.keys(drinkStops) as Stop[])
    .map(
      (key) =>
        `<button data-do="serveAt-${key}" aria-pressed="${key === stop}" class="${key === stop ? 'active' : ''}">${drinkStops[key]}</button>`,
    )
    .join('')
  const tiles = ([...flavors, 'bottle'] as const)
    .map((k) => {
      const bottle = k === 'bottle',
        name = bottle ? '瓶装水' : servings[k].name
      const task = bottle ? (stop === 'Desk' ? 'water' : deliveryId('water', stop)) : drinkId(k, stop)
      return `<button class="drink-pick" data-do="run-${task}" aria-label="送${name}到${drinkStops[stop]}">${art(k)}<span><b>${name}</b><small>${bottle ? '取整瓶' : servingML + ' mL'}</small></span></button>`
    })
    .join('')
  return `<div class="drink-menu">
    <div class="drink-heading"><h2>送水与饮品</h2><button data-do="dismiss" aria-label="关闭饮品面板">${icon('close', 17)}</button></div>
    <div class="item-modes" aria-label="送到哪里">${options}</div>
    <p>选好饮品，机器人就出发。</p>
    <div class="grid">${tiles}</div>
    <div class="drink-line"><span>${icon('cup', 16)}随行杯 · ${contents}</span><small>${where}</small></div>
    <div class="cup-actions">
      ${contents.startsWith('空杯') ? '' : '<button class="drink-done" data-do="finishDrink">我喝完了</button><button class="drink-done" data-do="run-emptyMug">倒掉饮料</button>'}
      <button class="drink-done" data-do="run-rinseMug">冲洗杯子</button>
    </div>
    <hr>
    <button class="drink-look" data-do="drinkView">${icon('camera', 17)}查看饮水机<small>${ready ? '已就绪' : '已断电 · 按 J 检查'}</small></button>
  </div>`
}
