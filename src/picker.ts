import { petLayout } from './pet-layout'
import { home, homes, diningFrame } from './residence'
import { icon } from './icons'

// Same wall dimensions as the 3D floor, with furnishings for orientation.
function plan(h: typeof home) {
  const edge = h.right,
    inset = h.balcony ? 1.18 : 0
  const block = (x: number, z: number, w: number, d: number, fill: string, rx = 0.075) =>
    '<rect x="' +
    x +
    '" y="' +
    z +
    '" width="' +
    w +
    '" height="' +
    d +
    '" fill="' +
    fill +
    '" rx="' +
    rx +
    '"/>'
  const furniture = (x: number, z: number, w: number, d: number) =>
    block(x - w / 2, z - d / 2, w, d, '#fff9ec', 0.081)
  let svg =
    block(-7, -5, edge + 7, 10, '#765a44', 0.24) + block(-6.87, -4.87, edge + 6.74, 5.897, h.palette[0])
  if (inset) svg += block(edge - inset, -4.87, inset - 0.13, 5.897, '#dbb892')
  for (const r of h.wing) {
    if (r.label === '餐厅') {
      svg +=
        block(-6.87, 0.97, 3.148, 3.892, h.palette[0]) +
        furniture(-5.321, 3.573, 2.412, 0.672) +
        furniture(-5.142, 4.683, 2.816, 0.419)
      continue
    }
    const wet = r.label.endsWith('卫')
    const mid = (r.left + r.right) / 2
    svg += block(
      r.left + 0.092,
      1.216,
      r.right - r.left - 0.184,
      3.647,
      wet ? '#b1b9bf' : r.label === '书房' ? '#d49567' : h.palette[1],
    )
    if (r.entry !== undefined) svg += block(r.entry - r.width! / 2, 0.95, r.width!, 0.421, h.palette[0])
    else svg += block(r.right - 0.199, 1.462, 0.39, 1.041, h.palette[1])
    if (wet) svg += furniture(mid - 0.293, 2.409, 0.535, 1.011) + furniture(mid, 4.166, 0.95, 0.834)
    else if (r.label === '书房')
      svg +=
        furniture(mid, 4.193, 2.4, 0.771) +
        furniture(mid - 0.25, 3.334, 0.598, 0.543) +
        furniture(r.left + 0.372, 2.602, 0.32, 1.889)
    else if (r.label === '家务间')
      svg += furniture(mid, 4.323, 2.891, 0.677) + furniture(r.left + 0.422, 2.65, 0.515, 2.211)
    else
      svg +=
        furniture(mid, 3.385, r.label === '主卧' ? 1.951 : 1.584, 2.219) +
        block(mid - 0.603, 3.89, 1.183, 0.33, h.palette[0])
  }
  const meal = diningFrame(h)
  if (h.id === 'loft') {
    svg +=
      block(-3.326, -4.999, 3.46, 3.894, '#765a44') +
      block(-3.175, -4.864, 3.147, 3.507, h.palette[1]) +
      block(-2.81, -1.46, 1.16, 0.458, h.palette[0]) +
      furniture(-1.58, -4.511, 2.91, 0.68) +
      furniture(-0.312, -2.57, 0.53, 2.27) +
      furniture(-6.608, -3.213, 0.649, 1.818)
  }
  svg +=
    furniture(-5.12, -4.445, 3.302, 0.672) +
    (h.id === 'villa'
      ? furniture(-6.112, h.fridgeZ, 1.14, 0.827)
      : furniture(h.id === 'loft' ? -3.765 : -6.531, h.fridgeZ, 0.827, 1.14)) +
    furniture(meal.x, meal.z, h.id === 'garden' || h.id === 'villa' ? 2.303 : 1.935, 1.093)
  if (h.id !== 'loft') svg += furniture(meal.x, -4.69, 2.79, 0.524)
  for (const side of [-1, 1]) {
    if (h.id !== 'loft') svg += furniture(meal.x + side * 0.636, -3.415, 0.47, 0.48)
    if (side < 0 || h.id !== 'loft')
      svg += furniture(
        meal.x + side * (h.id === 'loft' || h.id === 'court' ? 1.316 : 1.502),
        meal.z,
        0.456,
        0.474,
      )
  }
  svg +=
    h.id === 'loft'
      ? block(0.354, -4.472, 1.235, 2.799, h.palette[4], 0.535)
      : h.id === 'villa'
        ? block(1.945, -4.534, 1.089, 3.259, h.palette[4], 0.27)
        : block(
            (h.id === 'garden' ? 1 : 1.276) + h.lounge,
            -4.531,
            h.id === 'garden' ? 3.072 : 3.36,
            1.018,
            h.palette[4],
            0.21,
          )
  if (h.id === 'garden')
    svg +=
      block(0.46, -4.943, 1.32, 2.875, '#64442d') +
      block(0.535, -4.813, 1.17, 2.645, '#788558') +
      '<circle cx="1.12" cy="-3.76" r=".419" fill="#c96134"/><circle cx="1.19" cy="-2.76" r=".264" fill="#baca81"/>' +
      furniture(7.66, -4.518, 1.517, 0.654) +
      block(-3.34, -4.91, 0.226, 4.334, h.palette[2])
  svg += furniture(2.648 + h.lounge, -2.459, 1.613, 0.788) + furniture(4.829 + h.media, 0.773, 1.901, 0.476)
  const entry = () => {
    const { x, z, yaw, w } = h.entry
    return (
      '<g transform="translate(' +
      x +
      ' ' +
      z +
      ') rotate(' +
      (-yaw * 180) / Math.PI +
      ')">' +
      block(-w / 2, -0.125, w, 0.29, h.palette[0]) +
      '<path d="M-.17 0H.17V.64H.43L0 1.19L-.43 .64H-.17Z" fill="#833c19" stroke="#ffebc3" stroke-width=".054"/></g>'
    )
  }
  if (h.pet) {
    const a = petLayout(h)
    svg += block(
      a.x - a.width / 2,
      a.z - a.length / 2,
      a.width,
      a.length,
      a.profile.metal ? '#ad5538' : '#799992',
    )
  }
  if (h.id === 'court')
    svg +=
      block(-3.26, -4.872, 0.146, 2.284, '#785342') +
      furniture(-5.877, -0.624, 2.077, 0.548) +
      furniture(-5.952, 0.864, 1.597, 0.39)
  if (h.id === 'loft')
    svg +=
      block(-6.851, -1.854, 3.06, 3.203, '#f8edd263') +
      furniture(5.042, -2.484, 0.56, 2.84) +
      furniture(4.736, -0.851, 1.216, 0.392)
  if (h.id === 'villa') {
    svg +=
      furniture(-3.298, -2.646, 0.792, 2.516) +
      block(-7, -10.45, 19, 5.39, '#c6986f') +
      block(-2.416, -10.044, 8.358, 3.326, '#e7dec5') +
      block(-2.245, -9.882, 8.01, 3.002, '#80bdc7') +
      block(-5.713, -9.127, 2.095, 2.11, '#a75b30', 1.047) +
      furniture(7.671, -8.61, 0.954, 2.133) +
      furniture(10, -8.61, 0.954, 2.133) +
      block(7.815, -4.941, 2.04, 0.671, h.palette[2]) +
      block(6.111, -5.21, 1.566, 0.593, h.palette[0])
    svg += block(9.108, -0.135, 0.985, 1.23, '#789b9e') + entry()
    for (let i = 0; i < 12; i++) svg += block(10.152, -3.581 + 0.383 * i, 1.552, 0.293, '#785239')
    return '<svg class="plan" viewBox="-7 -10.5 19 15.5" aria-hidden="true">' + svg + '</svg>'
  }
  svg += entry()
  return '<svg class="plan" viewBox="-7 -5 ' + (edge + 7) + ' 10" aria-hidden="true">' + svg + '</svg>'
}
export function listHomes() {
  return (
    '<div class="home-title"><h2>选择住宅</h2><button data-do="dismiss" aria-label="关闭">' +
    icon('close', 18) +
    '</button></div><p class="info">箭头标出入口。按 9 体验入户，切换时自动保存当前布置。</p><div class="homes-list">' +
    homes
      .map((h) => {
        const selected = home === h
        return (
          '<button class="residence ' +
          (selected ? 'active' : '') +
          '" data-do="home-' +
          h.id +
          '" aria-pressed="' +
          selected +
          '">' +
          plan(h) +
          '<span><b>' +
          h.name +
          '<small>' +
          h.area +
          ' ㎡ · ' +
          h.summary +
          '</small></b><em>' +
          h.note +
          ' · ' +
          (h.pet ?? '无宠物') +
          '</em></span>' +
          icon(selected ? 'check' : 'right', 19) +
          '</button>'
        )
      })
      .join('') +
    '</div>'
  )
}
