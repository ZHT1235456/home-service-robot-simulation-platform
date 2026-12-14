import * as T from 'three'
import { ao, ball, box, canvas, group, lathe, mesh, paint, PI, ring, rng, rod, type Mat } from './form'
import { villa, studio, garden } from './residence'

// Groceries are batched with the insert they sit on. The working shelf and
// the interactive bottle live separately, with Rapier support and RGB-D.
export const trim = paint(0xa6b2b3, 0.27, 0.54)
export const graphite = paint(0x425050, 0.34, 0.24)
export const milkGlass = paint(0xf1f1e9, 0.28, 0.02)
export const crystal = new T.MeshPhysicalMaterial({
  color: 0xa8d2d1,
  roughness: 0.16,
  clearcoat: 0.86,
  transparent: true,
  opacity: 0.233,
  depthWrite: false,
  side: T.DoubleSide,
})
const edge = paint(0x96b6b3, 0.25, 0.25),
  bronze = paint(0xc4a677, 0.26, 0.56),
  cream = paint(0xfff2d4, 0.38),
  seed = paint(0x655739, 0.53)
const olive = paint(0x587030, 0.46),
  lemon = paint(0xe7bd43, 0.42),
  pear = paint(0x9baa4d, 0.35),
  tomato = paint(0xd25333, 0.29),
  mandarin = paint(0xe99537, 0.42)
const ink = '#233e37',
  leaf = '#657853',
  honey = '#c9872e',
  bordeaux = '#974d3a'
const labelCache = new Map<string, T.MeshStandardMaterial>()
// A single print per flavour, wrapped on a partial cylinder for curved jars.
function print(word: string, tone: string) {
  const key = word + tone
  if (!labelCache.has(key)) {
    const map = canvas(384, 384, (c) => {
      c.fillStyle = '#faf3df'
      c.fillRect(0, 0, 384, 384)
      c.fillStyle = tone
      c.fillRect(0, 0, 384, 16)
      c.fillRect(0, 340, 384, 44)
      c.textAlign = 'center'
      c.fillStyle = ink
      c.font = '600 20px "Segoe UI"'
      c.fillText('F I E L D    /    0 1', 192, 53)
      c.fillStyle = tone
      c.beginPath()
      c.ellipse(188, 165, 70, 63, 0.25, 0, 2 * PI)
      c.fill()
      c.fillStyle = '#fff6dd'
      c.beginPath()
      c.ellipse(163, 143, 12, 22, 0.78, 0, 2 * PI)
      c.fill()
      c.beginPath()
      c.ellipse(211, 95, 31, 12, -0.49, 0, 2 * PI)
      c.fillStyle = leaf
      c.fill()
      c.fillStyle = ink
      c.font = 'bold 61px Georgia'
      c.fillText(word, 192, 305, 318)
      c.fillStyle = '#fff9ef'
      c.font = 'bold 17px "Segoe UI"'
      c.fillText('F R E S H      S E L E C T I O N', 192, 371)
    })
    labelCache.set(key, new T.MeshStandardMaterial({ map, roughness: 0.59 }))
  }
  return labelCache.get(key)!
}
function wrap(g: T.Group, r: number, y: number, h: number, name: string, color: string) {
  const arc = 2.16
  mesh(g, print(name, color), new T.CylinderGeometry(r, r, h, 32, 1, true, -arc / 2, arc), 0, y, 0, false)
}
function fruit(g: T.Group, x: number, base: number, z: number, r: number, color: Mat, angle: number) {
  const a = group(g, x, base, z, angle)
  const apple = color === pear,
    citrus = color === lemon
  const h = r * (apple ? 0.958 : citrus ? 0.815 : 0.879)
  ball(a, color, 0, h, 0, r, h, r * 0.962)
  if (citrus) {
    const end = ball(a, color, 0, h, 0, r * 1.11, h * 0.39, r * 0.476)
    end.rotation.z = 0.16
  } else if (color === tomato) {
    for (let n = 0; n < 5; n++) {
      const l = group(a, 0, h * 1.97, 0, n * PI * 0.4)
      ball(l, olive, r * 0.24, 0, 0, r * 0.34, 0.004, r * 0.078).rotation.z = -0.2
    }
    rod(a, olive, 0, h * 2, 0, 0.005, 0.018, 0.003, 7)
  } else {
    rod(a, seed, 0, h * 2.018, 0, 0.004, apple ? 0.029 : 0.009, 0.003, 8).rotation.z = 0.256
    if (apple) ball(a, olive, 0.019, h * 2.083, 0.005, 0.027, 0.004, 0.011).rotation.z = 0.31
  }
}
export function crisper(p: T.Group, s: number) {
  const drawer = group(p, s * 0.239, 0.629, 0)
  box(drawer, milkGlass, 0, 0.007, -0.038, 0.466, 0.014, 0.466, 0.006)
  for (const i of [-1, 1]) box(drawer, edge, 0.226 * i, 0.09, -0.04, 0.009, 0.169, 0.457, 0.004)
  box(drawer, crystal, 0, 0.094, 0.19, 0.463, 0.161, 0.011, 0.005, false)
  box(drawer, trim, 0, 0.166, 0.19, 0.452, 0.021, 0.019, 0.006)
  box(drawer, graphite, 0, 0.151, 0.196, 0.214, 0.012, 0.005, 0.002)
  box(drawer, edge, 0, 0.024, 0.191, 0.466, 0.021, 0.015, 0.005)
  // Spaced on the drawer floor, with the drawer rails and door egg bin clear.
  const random = rng(s + 21)
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) {
      const x = (j - 1) * 0.143,
        z = 0.109 - 0.142 * i
      const col = s < 0 ? ((i + j) % 4 === 0 ? mandarin : tomato) : (i + j) % 2 === 0 ? pear : lemon
      const r = 0.058 + random() * 0.007
      fruit(drawer, x, 0.014, z, r, col, random() * PI)
      ao(drawer, x, 0.014, z, r * 2.32, r * 2.29, 0.34)
    }
  return drawer
}
function bottle(
  g: T.Group,
  x: number,
  z: number,
  r: number,
  scale: number,
  body: Mat,
  cap: Mat,
  word: string,
  tone: string,
) {
  const a = group(g, x, 0, z)
  a.scale.set(r / 0.052, scale, r / 0.052)
  lathe(a, body, 0, 0, 0, [
    [0, 0],
    [0.042, 0],
    [0.05, 0.008],
    [0.052, 0.025],
    [0.052, 0.163],
    [0.05, 0.176],
    [0.044, 0.188],
    [0.028, 0.216],
    [0.024, 0.225],
    [0.024, 0.251],
    [0, 0.251],
  ])
  ring(a, body, 0, 0.022, 0, 0.051, 0.0024)
  rod(a, cap, 0, 0.256, 0, 0.029, 0.034)
  ring(a, cap, 0, 0.233, 0, 0.026, 0.003)
  rod(a, cap, 0, 0.274, 0, 0.027, 0.003, 0.025)
  wrap(a, 0.0528, 0.102, 0.116, word, tone)
}
function carton(p: T.Group, x: number, y: number, z: number, main: Mat, word: string, ink: string) {
  const a = group(p, x, y, z)
  box(a, milkGlass, 0, 0.125, 0, 0.139, 0.25, 0.143, 0.006)
  box(a, main, 0, 0.02, 0, 0.14, 0.037, 0.144, 0.004)
  // Folded gable, crimped seam and a threaded cap on the inclined face.
  const profile = new T.Shape()
  profile.moveTo(-0.0715, 0)
  profile.lineTo(0.0715, 0)
  profile.lineTo(0, 0.064)
  profile.closePath()
  const top = mesh(
    a,
    main,
    new T.ExtrudeGeometry(profile, { depth: 0.138, bevelEnabled: false }),
    -0.069,
    0.249,
    0,
  )
  top.rotation.y = PI / 2
  box(a, main, 0, 0.316, 0, 0.139, 0.022, 0.008, 0.002)
  const cap = group(a, 0.021, 0.283, 0.038)
  cap.rotation.x = 0.844
  rod(cap, milkGlass, 0, 0.007, 0, 0.021, 0.02)
  ring(cap, main, 0, 0.015, 0, 0.019, 0.0018)
  mesh(a, print(word, ink), new T.PlaneGeometry(0.136, 0.173), 0, 0.133, 0.072, false)
}
function jar(
  p: T.Group,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  body: Mat,
  word: string,
  tone: string,
  lid: Mat,
) {
  const g = group(p, x, y, z)
  rod(g, body, 0, (h - 0.014) / 2, 0, r, h - 0.014, r, 32)
  ring(g, body, 0, 0.006, 0, r * 0.94, 0.006)
  ring(g, body, 0, h * 0.87, 0, r * 0.938, 0.006)
  rod(g, lid, 0, h - 0.008, 0, r + 0.003, 0.016, r + 0.003, 36)
  ring(g, trim, 0, h - 0.016, 0, r, 0.0018)
  wrap(g, r + 0.0008, h * 0.474, h * 0.59, word, tone)
}
function keeper(p: T.Group, x: number, base: number, flavor: number) {
  const tray = group(p, x, base, -0.004)
  box(tray, milkGlass, 0, 0.007, 0, 0.291, 0.014, 0.227, 0.007)
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 3; j++) {
      const tint = flavor ? (i % 2 === 0 ? pear : olive) : i % 3 === 0 ? tomato : mandarin
      ball(tray, tint, (i - 1.5) * 0.064, 0.047, (j - 1) * 0.067, 0.03, 0.033, 0.031)
    }
  for (const s of [-1, 1]) {
    box(tray, crystal, 0, 0.054, s * 0.113, 0.29, 0.093, 0.006, 0.003, false)
    box(tray, crystal, s * 0.144, 0.054, 0, 0.006, 0.093, 0.226, 0.003, false)
  }
  box(tray, flavor ? edge : bronze, 0, 0.103, 0, 0.301, 0.011, 0.241, 0.005)
  box(tray, milkGlass, 0, 0.114, 0, 0.302, 0.016, 0.242, 0.007)
  box(tray, trim, 0, 0.102, 0.122, 0.109, 0.027, 0.013, 0.004)
}
export function stockColdCase(p: T.Group) {
  const berry = paint(0x853537, 0.29),
    nectar = paint(0xe7a543, 0.33),
    tea = paint(0x8a5328, 0.29)
  const mint = paint(0x7f9c8b, 0.36),
    cider = paint(0xe2c081, 0.41)
  // Two short shelves end at +190 mm. Shortening the shelves gives the door baskets clearance.
  const dairy = group(p, 0, 1.368, 0)
  carton(dairy, -0.369, 0, 0.065, mint, studio ? 'Oat' : 'Milk', leaf)
  carton(dairy, -0.204, 0, 0.043, cider, garden ? 'Pear' : 'Oats', honey)
  keeper(dairy, 0.059, 0, 1)
  keeper(dairy, 0.059, 0.122, 0)
  bottle(dairy, 0.296, 0.065, 0.057, 1.1, nectar, milkGlass, 'Citrus', honey)
  bottle(
    dairy,
    0.419,
    0.034,
    0.052,
    0.964,
    villa ? berry : tea,
    bronze,
    villa ? 'Berry' : 'Tea',
    villa ? bordeaux : leaf,
  )
  const top = group(p, 0, 1.812, 0)
  jar(top, -0.385, 0, 0.068, 0.068, 0.177, berry, 'Plum', bordeaux, bronze)
  jar(top, -0.226, 0, 0.066, 0.068, 0.177, nectar, 'Honey', honey, bronze)
  for (const x of [-0.044, 0.104]) {
    jar(top, x, 0, 0.045, 0.065, 0.107, cream, 'Yogurt', leaf, milkGlass)
    jar(top, x, 0.107, 0.045, 0.065, 0.107, cream, 'Yogurt', leaf, milkGlass)
  }
  for (const x of [0.254, 0.396]) {
    jar(top, x, 0, 0.061, 0.058, 0.217, mint, 'Soda', leaf, trim)
    ring(top, trim, x, 0.221, 0.061, 0.019, 0.003).scale.x = 0.7
  }
}

function basket(p: T.Group, y: number, h: number) {
  // Door coordinates face the opposite direction to the cabinet. The outer
  // edge stops at +221 mm in the closed cabinet, clear of the glass.
  const g = group(p, 0, y, 0.09)
  box(g, milkGlass, 0, -0.006, 0, 0.84, 0.012, 0.179, 0.006)
  for (const s of [-1, 1]) {
    box(g, milkGlass, s * 0.413, h / 2 - 0.004, -0.001, 0.014, h + 0.011, 0.177, 0.006)
    box(g, trim, s * 0.418, h * 0.34, -0.083, 0.029, h * 0.838, 0.025, 0.008)
  }
  box(g, crystal, 0, h / 2, 0.083, 0.82, h, 0.011, 0.005, false)
  box(g, edge, 0, h - 0.002, 0.083, 0.833, 0.008, 0.014, 0.004)
  box(g, trim, 0, 0.005, 0.086, 0.828, 0.012, 0.012, 0.005)
  return g
}
export function stockDoor(p: T.Group) {
  const top = basket(p, 1.803, 0.098)
  const middle = basket(p, 1.351, 0.106)
  const bottom = basket(p, 0.675, 0.052)
  const ochre = paint(0xc67d36, 0.31),
    oil = paint(0x7a833f, 0.28),
    clay = paint(0x984a33, 0.32)
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 0.131
    const variant = i < 2 ? 0 : i < 4 ? 1 : 2
    bottle(
      top,
      x,
      -0.003,
      0.049,
      variant === 2 ? 0.873 : 1,
      [cream, ochre, clay][variant],
      milkGlass,
      ['Milk', 'Peach', 'Apple'][variant],
      [leaf, honey, bordeaux][variant],
    )
  }
  for (let i = 0; i < 3; i++) {
    const x = -0.324 + i * 0.127
    bottle(
      middle,
      x,
      -0.005,
      0.049,
      1.09 + i * 0.075,
      i < 2 ? oil : clay,
      bronze,
      i < 2 ? 'Olive' : 'Chili',
      i < 2 ? leaf : bordeaux,
    )
  }
  for (let i = 0; i < 3; i++) {
    const x = 0.066 + i * 0.134
    jar(
      middle,
      x,
      0,
      0.004,
      0.056,
      0.181,
      [ochre, cream, clay][i],
      ['Honey', 'Salt', 'Jam'][i],
      [honey, leaf, bordeaux][i],
      i === 1 ? trim : bronze,
    )
  }
  const eggs = [paint(0xeec595, 0.61), paint(0xffeed3, 0.62), paint(0xd19768, 0.56)]
  for (let i = 0; i < 8; i++) {
    const x = (i - 3.5) * 0.099
    rod(bottom, milkGlass, x, 0.015, 0, 0.044, 0.03, 0.047)
    ring(bottom, edge, x, 0.032, 0, 0.041, 0.004)
    const egg = lathe(bottom, eggs[(i * 2 + Math.floor(i / 3)) % 3], x, 0.02, 0, [
      [0, 0],
      [0.023, 0.006],
      [0.034, 0.021],
      [0.039, 0.042],
      [0.038, 0.057],
      [0.031, 0.079],
      [0.019, 0.098],
      [0, 0.104],
    ])
    egg.rotation.z = Math.sin(i * 13.1) * 0.066
  }
}
