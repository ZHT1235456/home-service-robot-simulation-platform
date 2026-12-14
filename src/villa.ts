import { cabinet } from './storage'
import { shaft } from './lift'
import * as T from 'three'
import {
  unlit,
  V,
  PI,
  box,
  piping,
  rod,
  ring,
  mesh,
  ball,
  link,
  group,
  ao,
  paint,
  surf,
  steel,
  night,
  oak,
  walnut,
  glow,
  gold,
  stone,
  linen,
  terra,
  cloth,
  sage,
  clamp,
  canvas,
  rng,
} from './form'
import { art } from './gallery'
import { chair, plant, books, rug, shelf, sofa, vase } from './inside'
import { fabric } from './softgoods'
import type { Point, Solid } from './house'
import { courtyard } from './grounds'

type Block = (name: string, x: number, z: number, w: number, d: number, h?: number) => unknown
const upper = shaft.upper,
  cornice = 6.27,
  west = 0.6,
  landing = 1.11
const cream = 0xf4e9d7
const frame = paint(0x534337, 0.31, 0.54)
const glass = new T.MeshStandardMaterial({
  color: 0xa6c8cc,
  roughness: 0.15,
  metalness: 0.21,
  transparent: true,
  opacity: 0.126,
  depthWrite: false,
})
const trim = paint(0xb57a42, 0.27, 0.49)
const wood = surf('#946344', 'wood', 0.53)
const stair = { left: 10.11, right: 11.69, bottom: -3.63, top: landing, n: 18 }
const seat = surf('#dca470')
const cushion = surf('#fff4dd')

// This wall and the upper gallery form an L around the double-height space.
export function villaCeiling(p: T.Group) {
  const top = box(p, cream, 2.5, cornice + 0.136, 0, 20.68, 0.272, 11.62, 0, false)
  box(p, walnut, 2.5, cornice + 0.119, 0, 20.72, 0.084, 11.66, 0, false)
  box(p, stone, 2.5, cornice + 0.309, 0, 20.82, 0.137, 11.73, 0, false)
  for (const [x, z, w, d] of [
    [-3.2, 0, 7.6, 10],
    [6.3, 3.055, 11.4, 3.89],
  ]) {
    box(p, cream, x, 3.05, z, w, 0.2, d, 0, false)
    box(p, oak, x, 3.151, z, w, 0.018, d, 0, false)
  }
  for (let i = 0; i < 19; i++) {
    const x = 0.89 + i * 0.608
    box(p, oak, x, 6.244, -1.937, 0.597, 0.052, 6.047, 0, false)
    if (i % 3 === 0) {
      box(p, walnut, x, 6.148, -1.937, 0.157, 0.189, 6.257, 0, false)
      box(p, glow, x, 6.046, -1.937, 0.031, 0.019, 5.91, 0, false)
    }
  }
  box(p, walnut, 0.61, 3.041, -1.945, 0.145, 0.263, 6.12)
  box(p, glow, 0.688, 2.991, -1.945, 0.018, 0.021, 6.016)
  box(p, walnut, 6.339, 3.044, landing, 11.53, 0.251, 0.129)
  box(p, glow, 6.332, 2.992, 1.036, 11.52, 0.021, 0.019)
  for (let x = -6.23; x < 11.9; x += 1.81)
    for (let z = -4.16; z < 5; z += 2.043) {
      if (x > west && z < landing) continue
      for (const y of [2.946, cornice - 0.012]) {
        rod(p, frame, x, y, z, 0.062, 0.015).castShadow = false
        rod(p, glow, x, y - 0.009, z, 0.048, 0.012).castShadow = false
      }
    }
  return top
}

function glazing(
  p: T.Group,
  x: number,
  z: number,
  width: number,
  y: number,
  h: number,
  panes: number,
  angle = 0,
) {
  const g = group(p, x, y, z, angle)
  for (let i = 0; i <= panes; i++) {
    const u = (i / panes - 0.5) * width
    box(g, frame, u, h * 0.5, 0, 0.056, h, 0.123, 0, false)
    box(g, trim, u, h * 0.5, 0.063, 0.012, h, 0.008, 0, false)
  }
  for (const yy of [0.044, h - 0.044]) box(g, frame, 0, yy, 0, width, 0.088, 0.12, 0, false)
  if (h > 4) box(g, frame, 0, upper - 0.078, 0, width, 0.078, 0.12, 0, false)
  box(g, glass, 0, h * 0.5, 0, width, h, 0.011, 0, false)
}

function balustrade(g: T.Group, x: number, z: number, w: number, rot = 0) {
  const a = group(g, x, upper, z, rot)
  box(a, glass, 0, 0.529, 0, w, 1.039, 0.023, 0, false)
  box(a, oak, 0, 1.063, 0, w + 0.03, 0.064, 0.072, 0.015)
  const n = Math.ceil(w / 1.45)
  for (let i = 0; i <= n; i++) {
    const u = (i / n - 0.5) * w
    box(a, frame, u, 0.517, 0, 0.024, 1.034, 0.031)
    box(a, gold, u, 0.09, 0, 0.045, 0.18, 0.058)
    box(a, frame, u, 0.012, 0, 0.087, 0.024, 0.087, 0, false)
    for (const y of [0.246, 0.893]) {
      box(a, gold, u, y, 0, 0.082, 0.05, 0.043, 0, false)
      for (const s of [-1, 1]) box(a, frame, u + s * 0.028, y, 0, 0.009, 0.009, 0.047, 0, false)
    }
  }
}

function staircase(p: T.Group, solid: Block) {
  const { left, right, bottom, top, n } = stair
  const w = right - left,
    x = (left + right) / 2,
    run = (top - bottom) / n,
    rise = upper / n
  const spine = group(p, x, 0, 0)
  for (let j = 0; j < n; j++) {
    const y = (j + 1) * rise,
      z = bottom + (j + 0.5) * run
    box(spine, walnut, 0, y - 0.067, z, w, 0.134, run + 0.027, 0.017)
    box(spine, oak, 0, y - 0.017, z, w + 0.016, 0.037, run + 0.038, 0.009)
    for (let strip = 0; strip < 2; strip++)
      box(
        spine,
        walnut,
        0,
        y + 0.0015,
        z - run * 0.5 + 0.011 + strip * 0.011,
        w - 0.156,
        0.002,
        0.004,
        0,
        false,
      )
    box(spine, glow, 0, y - 0.096, z - run * 0.5 - 0.015, w - 0.15, 0.012, 0.01)
    for (const k of [-1, 1]) {
      const a = k * (w / 2 - 0.045)
      box(spine, frame, a, y + 0.436, z, 0.026, 1.064, 0.028)
      box(spine, gold, a, y + 0.058, z, 0.041, 0.124, 0.045)
      box(spine, frame, a, y + 0.008, z, 0.073, 0.012, 0.109, 0, false)
      for (const side of [-1, 1])
        rod(spine, gold, a, y + 0.015, z + side * 0.039, 0.006, 0.005, 0.006, 6).castShadow = false
    }
  }
  const angle = -Math.atan2(upper, top - bottom)
  for (const s of [-1, 1]) {
    const h = Math.hypot(upper, top - bottom)
    box(spine, frame, s * 0.49, upper / 2 - 0.118, (bottom + top) / 2, 0.113, 0.18, h).rotation.x = angle
    box(
      spine,
      oak,
      s * (w / 2 - 0.045),
      upper / 2 + 1.049,
      (bottom + top) / 2,
      0.074,
      0.059,
      h,
      0.021,
    ).rotation.x = angle
  }
  solid('楼梯', x, (bottom + top) / 2, w, top - bottom, upper)
  const a = group(p, 11.92, 0, -1.94, -PI / 2)
  for (let i = 0; i < 8; i++) {
    box(a, walnut, -2.74 + 0.09 * i, 3.09, 0.136, 0.046, 6.2, 0.127, 0, false)
  }
}

export function villaSofa(p: T.Group) {
  // Four quilted, low modules with a shadow gap and separate bolsters.
  ao(p, 0, 0.001, 0, 4.98, 1.646, 0.59)
  box(p, walnut, 0, 0.109, 0, 3.648, 0.16, 0.91, 0.048)
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.948
    box(p, linen, x, 0.23, 0, 0.95, 0.263, 1.079, 0.121)
    box(p, cushion, x, 0.374, 0.05, 0.95, 0.228, 0.976, 0.114)
    piping(p, x, 0.374, 0.05, 0.95, 0.976, 0.114)
    box(p, linen, x, 0.581, -0.361, 0.975, 0.604, 0.393, 0.189).rotation.x = -0.148
    for (let j = -2; j <= 2; j++)
      box(p, cushion, x + 0.178 * j, 0.623, -0.263, 0.212, 0.55, 0.28, 0.106).rotation.x = -0.172
    if (i !== 2) {
      const b = fabric(
        p,
        'Cushion',
        [terra, seat, linen, seat][i],
        x + (i === 0 ? 0.19 : -0.098),
        0.692,
        0.036,
        0.53,
        0.492,
        0.261,
      )
      b.rotation.set(-0.395, i * 0.243, -0.41 + i * 0.231)
    }
  }
  for (const s of [-1, 1]) {
    box(p, cushion, 1.763 * s, 0.497, 0.019, 0.275, 0.428, 1.038, 0.136)
    const pad = fabric(p, 'Cushion', sage, s * 1.218, 0.54, 0.239, 0.562, 0.266, 0.245)
    pad.rotation.set(-0.34, s * 0.201, s * 0.024)
  }
}

export function villaTable(p: T.Group) {
  ao(p, 0, 0, 0, 2.28, 1.431)
  for (const s of [-1, 1]) {
    rod(p, walnut, s * 0.494, 0.207, 0, 0.23, 0.405, 0.159, 40)
    ring(p, trim, s * 0.494, 0.057, 0, 0.226, 0.009)
    for (let j = 0; j < 27; j++) {
      const a = (2 * PI * j) / 27
      link(
        p,
        oak,
        V(0.494 * s + 0.222 * Math.sin(a), 0.07, 0.222 * Math.cos(a)),
        V(0.494 * s + 0.164 * Math.sin(a), 0.387, 0.164 * Math.cos(a)),
        0.01,
      )
    }
  }
  box(p, trim, 0, 0.389, 0, 1.543, 0.033, 0.727, 0.016)
  box(p, stone, 0, 0.434, 0, 1.612, 0.072, 0.791, 0.035)
}

function chandelier(p: T.Group) {
  const g = group(p, 4.066, 0, -2.63)
  rod(g, trim, 0, 6.128, 0, 0.449, 0.091, 0.449, 54)
  for (const [i, r, y] of [
    [0, 1.163, 3.517],
    [1, 0.877, 3.096],
    [2, 0.549, 2.727],
  ]) {
    const a = group(g, 0, y, 0, i * 1.39)
    a.rotation.x = 0.194 + i * 0.044
    a.rotation.z = i === 1 ? -0.192 : 0.202
    ring(a, trim, 0, 0, 0, r, 0.038)
    ring(a, glow, 0, -0.032, 0, r, 0.021)
    for (let j = 0; j < 3; j++) {
      const u = (j * PI * 2) / 3 + i * 0.704
      const pt = V(Math.sin(u) * r, 0, Math.cos(u) * r).applyQuaternion(a.quaternion)
      link(g, trim, pt.add(a.position), V(0.324 * Math.sin(u), 6.115, 0.324 * Math.cos(u)), 0.004)
    }
    for (let j = 0; j < 12; j++) {
      const u = (PI * j) / 6
      ball(a, glow, Math.sin(u) * r, -0.065, Math.cos(u) * r, 0.026, 0.077, 0.026)
    }
  }
}

function fireplace(p: T.Group, solid: Block, scene: T.Scene) {
  const g = group(p, 8.829, 0, -4.812)
  for (let j = 0; j < 4; j++) {
    box(g, stone, 0, j * 1.544 + 0.77, 0, 2.021, 1.536, 0.39, 0, false)
    box(g, walnut, 0, j * 1.544, -0.216, 2.015, 0.019, 0.04)
  }
  for (const s of [-1, 1]) {
    box(g, walnut, s * 0.985, 3.115, 0.203, 0.077, 6.23, 0.088)
    box(g, glow, s * 0.921, 3.11, 0.209, 0.022, 6.212, 0.037)
  }
  box(g, night, 0, 0.666, 0.227, 1.71, 0.831, 0.072, 0.021)
  box(g, walnut, 0, 0.235, 0.218, 1.876, 0.163, 0.52, 0.029)
  box(g, trim, 0, 0.321, 0.274, 1.75, 0.019, 0.41)
  const fire = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { t: { value: 0 } },
    vertexShader: `varying vec2 tex;void main(){tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `
    varying vec2 tex;uniform float t;
    float hash(vec2 p){return fract(sin(dot(p,vec2(17.17,31.38)))*1051.33);}
    float noise(vec2 p){
      vec2 q=floor(p),u=smoothstep(0.,1.,fract(p));
      return mix(mix(hash(q),hash(q+vec2(1,0)),u.x),mix(hash(q+vec2(0,1)),hash(q+vec2(1,1)),u.x),u.y);
    }
    void main(){
      vec2 st=tex*vec2(14.,2.6);
      st.x+=tex.y*sin(t+st.x*1.1+.6*cos(t*.86+st.y));
      float d=noise(st-vec2(.17*t,t*1.29))*.74+.21*noise(2.06*st-vec2(0.,3.45*t));
      float f=clamp(.732+d*.897-1.784*tex.y,0.,1.);
      float edge=smoothstep(0.,.056,min(tex.x,1.-tex.x));
      gl_FragColor=vec4(mix(vec3(1.,.21,.029),vec3(1.,.86,.39),f*f),smoothstep(.29,.825,f)*edge);
    }`,
  })
  mesh(scene, fire, new T.PlaneGeometry(1.582, 0.594), 8.829, 0.676, -4.487, false)
  const ember = unlit(0xff902d)
  box(g, ember, 0, 0.379, 0.315, 1.54, 0.042, 0.041)
  for (let i = 0; i < 13; i++) {
    const x = (i - 6) * 0.113
    box(g, i % 2 ? walnut : night, x, 0.395, 0.366, 0.131, 0.072, 0.081, 0.033).rotation.y =
      0.47 * Math.sin(i * 372)
  }
  box(g, glass, 0, 0.622, 0.415, 1.624, 0.514, 0.013, 0, false)
  // A sun disk framed by hammered bronze and vertical timber flutes.
  rod(g, trim, 0, 2.314, 0.253, 0.668, 0.074, 0.668, 64).rotation.x = PI / 2
  rod(g, walnut, 0, 2.314, 0.296, 0.616, 0.025, 0.616, 64).rotation.x = PI / 2
  for (let i = -12; i <= 12; i++) {
    const x = i * 0.046
    box(g, oak, x, 2.314, 0.319, 0.021, 2 * Math.sqrt(0.35 - x * x), 0.023)
  }
  ring(g, gold, 0, 2.314, 0.34, 0.397, 0.018).rotation.x = 0
  rod(g, glow, 0, 2.314, 0.349, 0.213, 0.029, 0.213, 60).rotation.x = PI / 2
  solid('壁炉', 8.829, -4.654, 2.051, 0.656, 6.27)
  const f = group(p, 8.922, 0, -1.847, PI + 0.36)
  chair(f)
  box(f, seat, 0, 0.432, 0, 0.679, 0.227, 0.689, 0.112)
  box(f, seat, 0, 0.737, -0.233, 0.698, 0.594, 0.234, 0.117).rotation.x = -0.14
  for (const s of [-1, 1]) box(f, oak, s * 0.341, 0.551, 0, 0.057, 0.275, 0.601, 0.028)
  solid('休闲椅', 8.922, -1.847, 0.876, 0.856, 1.032)
  rod(p, walnut, 8.389, 0.213, -2.734, 0.216, 0.416, 0.13)
  rod(p, stone, 8.389, 0.437, -2.734, 0.31, 0.042, 0.31, 40)
  vase(p, 8.389, 0.46, -2.734, 0.78, terra)
  solid('壁炉边几', 8.389, -2.734, 0.62, 0.62, 0.71)
  rug(p, 8.753, -2.473, 2.274, 2.958)
  return (dt: number) => {
    fire.uniforms.t.value += dt
  }
}
function upstairs(p: T.Group) {
  const g = group(p, 0, upper, 0)
  box(g, cream, -7, 1.552, 0, 0.135, 3.121, 10, 0, false)
  box(g, cream, 2.5, 1.552, 5, 19, 3.121, 0.132, 0, false)
  box(g, oak, 2.5, 0.097, 4.925, 19, 0.194, 0.055, 0, false)
  box(g, walnut, 2.5, 2.931, 4.824, 19, 0.34, 0.314, 0, false)
  box(g, glow, 2.5, 2.753, 4.751, 19, 0.025, 0.044)
  glazing(p, -3.2, -5, 7.6, upper, 3.11, 5)
  const edge = shaft.x - shaft.w / 2
  balustrade(p, (edge + 0.619) / 2, 1.18, edge - 0.619)
  balustrade(p, 0.568, -1.922, 6.184, -PI / 2)
  balustrade(p, 11.809, 1.18, 0.299)
  // Reading gallery and window tea table.
  for (let i = 0; i < 3; i++) {
    const x = 1.27 + i * 1.858
    shelf(g, x, 4.692, 1.818, PI)
    box(g, glow, x, 2.532, 4.437, 1.681, 0.027, 0.027)
  }
  art(g, 'tea', 9.088, 1.605, 4.933, 3.866, 1.99, PI)
  rug(g, 8.397, 3.621, 4.604, 2.187)
  box(g, walnut, 8.487, 0.362, 3.312, 2.12, 0.118, 0.89, 0.041)
  for (const sign of [-1, 1]) {
    box(g, oak, 8.487 + 0.763 * sign, 0.153, 3.312, 0.157, 0.308, 0.787, 0.043)
    const pad = group(g, 8.487 + 1.471 * sign, 0, 3.312, (-sign * PI) / 2)
    box(pad, seat, 0, 0.103, 0, 0.708, 0.201, 0.66, 0.092)
    box(pad, seat, 0, 0.367, -0.287, 0.695, 0.681, 0.151, 0.073).rotation.x = -0.162
    fabric(pad, 'Cushion', cloth, 0, 0.397, -0.12, 0.514, 0.45, 0.213).rotation.x = -0.227
    rod(g, stone, 8.487 + sign * 0.448, 0.47, 3.365, 0.063, 0.095, 0.074)
    rod(g, 0x593b27, 8.487 + sign * 0.448, 0.518, 3.365, 0.058, 0.004)
  }
  vase(g, 8.258, 0.424, 3.278, 0.691, terra)
  ball(g, walnut, 8.686, 0.519, 3.317, 0.124, 0.118, 0.113)
  ring(g, gold, 8.686, 0.607, 3.317, 0.139, 0.013).rotation.x = 0
  plant(g, 11.247, 0, 4.21, 0.892)
  for (const x of [7.643, 8.482, 9.321]) {
    const y = 2.07 + Math.cos(x * 7) * 0.148
    rod(g, trim, x, (y + 3.1) / 2, 3.247, 0.008, 3.1 - y)
    ball(g, glow, x, y, 3.247, 0.258, 0.193, 0.258)
    for (let i = -4; i <= 4; i++) ring(g, oak, x, y + i * 0.034, 3.247, 0.266 - 0.0045 * i * i, 0.006)
  }
  // Separate screening room opening onto the gallery.
  box(g, walnut, -2.927, 1.555, -3.165, 0.154, 3.11, 3.67, 0, false)
  box(g, walnut, -2.927, 1.555, 2.591, 0.154, 3.11, 4.818, 0, false)
  box(g, walnut, -2.927, 2.851, -0.58, 0.155, 0.521, 1.54, 0, false)
  const seasons = ['spring', 'summer', 'autumn', 'winter'] as const
  seasons.forEach((slot, i) => art(g, slot, -2.849, 1.582, 4.15 - i * 1.077, 0.796, 1.216, PI / 2))
  const cinema = group(g, -4.952, 0, 4.707, PI)
  box(cinema, night, 0, 1.612, 0, 3.738, 2.183, 0.145, 0.07)
  // Ink-wash landscape on the projection screen.
  const mural = canvas(768, 432, (c) => {
    const bg = c.createLinearGradient(0, 0, 0, 432)
    bg.addColorStop(0, '#444573')
    bg.addColorStop(0.63, '#efab74')
    bg.addColorStop(1, '#835463')
    c.fillStyle = bg
    c.fillRect(0, 0, 768, 432)
    c.fillStyle = '#fff1c5'
    c.beginPath()
    c.arc(518, 154, 60, 0, Math.PI * 2)
    c.fill()
    const rand = rng(157)
    for (let j = 0; j < 6; j++) {
      c.fillStyle = ['#a47873', '#815e66', '#644965', '#483852', '#342d47', '#1c1b33'][j]
      c.beginPath()
      c.moveTo(0, 432)
      for (let i = 0; i <= 768; i++)
        c.lineTo(
          i,
          202 + 36 * j + 23 * Math.sin(i * 0.017 + j * 0.8) + 31 * Math.sin(i * 0.013 - j * 8) + 4 * rand(),
        )
      c.lineTo(768, 432)
      c.fill()
    }
  })
  mesh(
    cinema,
    new T.MeshBasicMaterial({ map: mural }),
    new T.PlaneGeometry(3.58, 2.014),
    0,
    1.612,
    0.075,
    false,
  )
  rug(g, -4.993, 2.076, 3.676, 4.711)
  sofa(group(g, -4.928, 0, 0.17))
  for (const s of [-1, 1]) {
    rod(g, night, -4.946 + 1.522 * s, 0.343, 4.176, 0.139, 0.676)
    rod(g, trim, -4.946 + 1.522 * s, 0.653, 4.176, 0.143, 0.025)
    box(g, linen, -4.939 + 0.753 * s, 0.222, 1.61, 1.282, 0.445, 0.764, 0.171)
  }
  plant(g, -6.299, 0, -4.16, 1.227)
  shelf(g, -6.734, -1.906, 1.977, PI / 2)
  art(g, 'cinema', -6.932, 1.661, 2.203, 1.617, 1.921, PI / 2)
  plant(g, -1.951, 0, -4.227, 0.855)
  cabinet(g, '二楼茶柜', -0.994, 0.421, -4.512, 2.092, 0.83, 0.442, { columns: 4, fluted: true })
  vase(g, -0.275, 0.84, -4.522, 1.118)
  books(g, -1.228, 0.841, -4.497, 8)
  chair(group(g, -0.421, 0, -3.052, -0.727))
  chair(group(g, -1.337, 0, -2.671, 0.91))
  art(g, 'alcove', -2.849, 1.765, -3.203, 1.323, 1.917, PI / 2)
}

export function buildVilla(p: T.Group, scene: T.Scene, solid: Block) {
  // A recessed entrance spans the central bay.
  glazing(p, 3.352, -5, 5.504, 0, cornice, 4)
  glazing(p, 6.916, -5, 1.624, upper, 3.11, 1)
  glazing(p, 10.917, -5, 2.166, 0, cornice, 2)
  glazing(p, 12, -1.945, 6.11, 0, cornice, 4, -PI / 2)
  glazing(p, 12, 3.055, 3.89, upper, 3.11, 2, -PI / 2)
  solid('墙', 3.352, -5, 5.504, 0.131)
  solid('墙', 10.917, -5, 2.166, 0.131)
  box(p, oak, 6.936, 3.056, -5, 1.716, 0.211, 0.194)
  box(p, steel, 6.929, 0.008, -5, 1.645, 0.017, 0.068)
  for (const x of [0.611, 6.109, 7.733, 9.825, 12]) {
    box(p, walnut, x, 3.116, -4.982, 0.119, 6.232, 0.222, 0, false)
    box(p, glow, x, 3.108, -4.858, 0.017, 6.179, 0.023, 0, false)
  }
  for (const edge of [0.717, 6.051])
    for (let j = 0; j < 8; j++)
      box(
        p,
        cloth,
        edge + (edge > 2 ? -1 : 1) * 0.056 * j,
        3.105,
        -4.795 + Math.sin(j * 2) * 0.068,
        0.089,
        6.103,
        0.136,
        0.044,
        false,
      )
  const lightFire = fireplace(p, solid, scene)
  chandelier(p)
  staircase(p, solid)
  upstairs(p)
  const flow = courtyard(p, scene, solid)
  return (dt: number, mode: number) => {
    flow(dt, mode)
    lightFire(dt)
  }
}

export function villaArea({ x, z, y = 0 }: Point & { y?: number }) {
  if (z < -10.5 || x < -7 || x > 12) return '别墅外景'
  if (z < -5) return '泳池露台'
  if (Math.abs(x - shaft.x) < shaft.w / 2 && Math.abs(z - shaft.z) < shaft.d / 2) return '升降梯'
  if (x > stair.left && x < stair.right && z >= -4.86 && z < landing) return '楼梯'
  if (y >= upper && (z > landing || x < west))
    return x < -2.927 ? '二层影音室' : x > 6.427 && z > 2.245 ? '二层茶室' : '二层书廊'
  if (z < landing && x > 7.662) return '壁炉区'
  return ''
}

// Carry the free-view camera along the stair pitch. Wheel navigation uses the ground-floor solids only.
export function walkVilla(c: T.Vector3, delta: T.Vector3, blocks: Solid[]) {
  const upperWing = (x: number, z: number) => x < west || z >= landing
  const onSteps = (x: number, z: number) =>
    x > stair.left && x < stair.right && z >= stair.bottom && z < landing
  const height = (x: number, z: number) =>
    onSteps(x, z) ? (upper * (z - stair.bottom)) / (landing - stair.bottom) : 0
  const move = (x: number, z: number) => {
    if (x < -6.85 || x > 11.85 || z > 4.84 || z < -10.36) return
    const upstairs = upperWing(c.x, c.z) && c.y >= upper
    const next = onSteps(x, z),
      current = onSteps(c.x, c.z)
    if (current || next) {
      if (current !== next) {
        if (Math.abs(x - c.x) > 0.00001 && z > stair.bottom + 0.12) return
        if (next && c.z >= landing && !upstairs) return
      }
      const above = c.y - (current ? height(c.x, c.z) : upstairs ? upper : 0)
      c.y = clamp(above, 0.42, 2.685) + (next ? height(x, z) : z >= landing ? upper : 0)
    } else if (upstairs) {
      if (!upperWing(x, z) || z < -4.843) return
      if (Math.abs(x + 2.927) < 0.151 && (z < -1.23 || z > 0.081)) return
    } else {
      if (c.y > 2.79 && upperWing(x, z)) return
      if (
        blocks.some(
          (b) =>
            ['墙', '泳池', '壁炉'].includes(b.name) &&
            Math.abs(x - b.x) < b.w / 2 + 0.076 &&
            Math.abs(z - b.z) < b.d / 2 + 0.076,
        )
      )
        return
    }
    c.x = x
    c.z = z
  }
  if (c.z < -10.5) {
    c.add(delta).clamp(V(-14, 0.6, -25), V(19, 11, -10.61))
    return
  }
  if (delta.x) move(c.x + delta.x, c.z)
  if (delta.z) move(c.x, c.z + delta.z)
  const up = upperWing(c.x, c.z) && c.y >= upper,
    step = onSteps(c.x, c.z)
  const base = up ? upper : height(c.x, c.z)
  c.y = clamp(c.y + delta.y, base + 0.33, step || upperWing(c.x, c.z) ? base + 2.786 : 6.062)
}
