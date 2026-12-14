import { conifer } from './conifers'
import * as T from 'three'
import {
  canvas,
  curve,
  V,
  PI,
  box,
  rod,
  mesh,
  link,
  group,
  ao,
  night,
  oak,
  walnut,
  glow,
  gold,
  stone,
  terra,
  cloth,
  rng,
} from './form'
import { vase } from './inside'
import { fabric } from './softgoods'
type Block = (name: string, x: number, z: number, w: number, d: number, h?: number) => unknown

// Low-poly branching trees carry clusters of individual leaves rather than a billboard.
function tree(p: T.Group, x: number, z: number, size: number, autumn: boolean, seed: number) {
  const a = group(p, x, 0, z),
    random = rng(seed)
  a.scale.setScalar(size)
  const trunk = 0x695040
  link(a, trunk, V(), V(0.13, 1.63, 0.037), 0.149, 0.081)
  const verts: number[] = [],
    uv: number[] = [],
    colors: number[] = []
  const palette = (
    autumn
      ? [0xb04325, 0xe77b31, 0xb2522e, 0xeea844, 0xaf3820]
      : [0x67733f, 0x7d8b52, 0x405033, 0x8b9d6c, 0xa7ad6e]
  ).map((c) => new T.Color(c))
  for (let i = 0; i < 12; i++) {
    const u = i * 2.399,
      h = 1.02 + 0.053 * i,
      width = 1.44 - 0.075 * i
    const b = V(Math.sin(u) * width, h + 0.43 + i * 0.087, Math.cos(u) * width),
      tip = b.clone().add(V(0.168, 0.257, -0.067))
    link(a, trunk, V((0.13 * h) / 1.63, h, 0.037), b, 0.054, 0.016)
    link(a, trunk, b, tip, 0.019, 0.004)
    for (let j = 0; j < 162; j++) {
      const angle = random() * 2 * PI,
        radius = Math.sqrt(random()) * 0.81
      const cx = tip.x + Math.cos(angle) * radius,
        cz = tip.z + Math.sin(angle) * radius,
        cy = tip.y + random() * 0.33 - 0.38 * radius * radius
      const t = random() * 2 * PI,
        dx = 0.108 * Math.cos(t),
        dz = 0.108 * Math.sin(t),
        dy = random() * 0.125
      const color = palette[(i + Math.floor(random() * 4)) % 5]
      verts.push(
        cx - dx,
        cy - dy,
        cz - dz,
        cx - dz * 0.65,
        cy + 0.091,
        cz + dx * 0.65,
        cx + dx,
        cy + dy,
        cz + dz,
        cx - dx,
        cy - dy,
        cz - dz,
        cx + dx,
        cy + dy,
        cz + dz,
        cx + dz * 0.68,
        cy,
        cz - dx * 0.68,
      )
      uv.push(0, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 0)
      for (let k = 0; k < 6; k++) colors.push(color.r, color.g, color.b)
    }
  }
  const leaves = new T.BufferGeometry()
  leaves.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  leaves.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  leaves.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  leaves.computeVertexNormals()
  mesh(a, autumn ? maple : evergreen, leaves, 0, 0, 0, false)
}
// Colour and fine veins share two small cutouts, one per species.
function foliage(autumn: boolean) {
  const map = canvas(128, 128, (c) => {
    c.translate(64, 64)
    c.rotate(-PI / 4)
    c.translate(-64, -64)
    const g = c.createLinearGradient(0, -12, 0, 143)
    g.addColorStop(0, '#ffffff')
    g.addColorStop(0.62, '#eee8d9')
    g.addColorStop(1, '#968b77')
    c.fillStyle = g
    c.beginPath()
    c.moveTo(64, -17)
    for (const i of [1, -1]) {
      const side = autumn
        ? [
            [80, 24],
            [94, 15],
            [86, 52],
            [124, 28],
            [117, 56],
            [131, 56],
            [96, 84],
            [113, 91],
            [82, 111],
            [68, 106],
            [64, 124],
          ]
        : [
            [93, 19],
            [104, 47],
            [101, 81],
            [87, 108],
            [64, 130],
          ]
      for (const [x, y] of i > 0 ? side : side.reverse()) c.lineTo(64 + (x - 64) * i, y)
    }
    c.closePath()
    c.fill()
    c.strokeStyle = '#fffbd58f'
    c.lineWidth = 2
    c.beginPath()
    c.moveTo(64, 145)
    c.lineTo(64, -8)
    c.stroke()
    c.lineWidth = 1.2
    for (const i of [-1, 1])
      for (let j = 0; j < 4; j++) {
        c.beginPath()
        c.moveTo(64, 54 + j * 18)
        c.lineTo(64 + i * (j === 0 ? 22 : 33), 19 + j * 20)
        c.stroke()
      }
  })
  return new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true, map, alphaTest: 0.37 })
}
const maple = foliage(true),
  evergreen = foliage(false)
const leafMat = new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true })

// Keep the sky and the distant ridges in the same light as the garden.
function horizon(scene: T.Scene, hills: T.MeshBasicMaterial[]) {
  const sky = new T.ShaderMaterial({
    uniforms: { high: { value: new T.Color() }, low: { value: new T.Color() }, night: { value: 0 } },
    side: T.BackSide,
    depthWrite: false,
    vertexShader: `varying vec3 ray; void main(){
      ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader: `
      uniform vec3 low,high;uniform float night;varying vec3 ray;
      void main(){
        vec3 d=normalize(ray);
        vec3 c=mix(low,high,smoothstep(.0,.64,d.y));
        vec2 uv=vec2(atan(d.x,d.z),asin(clamp(d.y,-1.,1.)))*106.;
        float seed=fract(sin(dot(floor(uv),vec2(63.52,13.92)))*43137.351);
        float star=1.-smoothstep(.0,.19,length(fract(uv)-.5));
        c+=night*step(.977,seed)*star*.8;
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  })
  mesh(scene, sky, new T.SphereGeometry(84, 48, 32), 0, 0, 0, false).userData.visualOnly = true
  let last = -1
  return (mode: number) => {
    if (mode === last) return
    last = mode
    sky.uniforms.high.value.set([0x79abd7, 0x7b7fba, 0x0c1831][mode])
    sky.uniforms.low.value.set([0xfff2d8, 0xffbb7e, 0x455881][mode])
    sky.uniforms.night.value = Number(mode === 2)
    const layers = [
      [0x788779, 0x8e9b93, 0xabb7bd, 0xb9c9d4],
      [0x766b68, 0x987c74, 0xbd9283, 0xdeb190],
      [0x17243a, 0x1b2944, 0x293955, 0x304161],
    ][mode]
    hills.forEach((m, i) => m.color.set(layers[i]))
  }
}
function foothills(p: T.Group) {
  const hills: T.MeshBasicMaterial[] = []
  const rand = rng(490)
  for (let i = 0; i < 4; i++) {
    const r = 25 + 12 * i,
      vertices: number[] = []
    let last = 0
    for (let j = 0; j <= 280; j++) {
      const a = (j / 280) * PI * 2
      const h =
        2 +
        i * 2.13 +
        Math.cos(5 * a + i) * 2.07 +
        Math.cos(12 * a - i) * 0.87 +
        Math.sin(21 * a + i * 2) * 0.618 +
        rand() * 0.36
      if (j) {
        const pt = (t: number, y: number) => [Math.sin(t) * r, y, Math.cos(t) * r]
        const b = a - (PI * 2) / 280
        vertices.push(...pt(b, last), ...pt(a, h), ...pt(a, -6), ...pt(a, -6), ...pt(b, -6), ...pt(b, last))
      }
      last = h
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    const mat = new T.MeshBasicMaterial({ side: T.DoubleSide })
    hills.push(mat)
    mesh(p, mat, geo, 0, 0, 0, false).userData.visualOnly = true
  }
  return hills
}

function landscape(p: T.Group) {
  const random = rng(840)
  const lawn = canvas(384, 384, (c) => {
    c.fillStyle = '#899359'
    c.fillRect(0, 0, 384, 384)
    for (let i = 0; i < 38000; i++) {
      c.fillStyle = i % 2 ? '#a8aa723b' : '#4b562e3b'
      c.fillRect(384 * random(), 384 * random(), 1 + random(), 1 + random() * 3)
    }
  })
  lawn.wrapS = lawn.wrapT = T.RepeatWrapping
  lawn.repeat.set(16, 16)
  const grass = new T.MeshStandardMaterial({ map: lawn, roughness: 1 })
  box(p, grass, 2.5, -0.244, 0, 51, 0.295, 46, 0, false)
  const bushes = [0x617049, 0x818844, 0x506345, 0xa6a65e, 0x7e8b62]
  const verts: number[] = [],
    colors: number[] = []
  function shrub(x: number, z: number, size: number, flower = false) {
    const v = new T.Color(bushes[Math.floor(random() * bushes.length)])
    const r = size * 0.72
    for (let k = 0; k < 7; k++) {
      const u = k * 2.4
      const ell = mesh(
        p,
        bushes[(k + Math.floor(size * 70)) % 5],
        pebble,
        x + 0.32 * r * Math.sin(u),
        size * (0.1 + random() * 0.25) - 0.12,
        z + 0.35 * r * Math.cos(u),
        false,
      )
      ell.scale.set(0.63 * r, (0.28 + random() * 0.21) * size, 0.61 * r)
    }
    ao(p, x, -0.093, z, r * 3.35, r * 3.028, 0.58)
    for (let i = 0; i < 54; i++) {
      const u = random() * 2 * PI,
        f = random()
      const a = x + r * f * Math.cos(u),
        b = z + r * f * Math.sin(u)
      const y = size * (0.81 - 0.309 * f + random() * 0.223) - 0.151
      const d = 0.04 + 0.044 * random()
      const tint =
        flower && i % 4 === 0
          ? new T.Color(i % 8 ? 0xffda96 : 0xd88566)
          : v.clone().multiplyScalar(0.85 + 0.74 * random())
      verts.push(
        a - d,
        y - d,
        b,
        a + d,
        y - d,
        b,
        a,
        y + d,
        b + d,
        a,
        y - d,
        b - d,
        a,
        y - d,
        b + d,
        a + d,
        y + d,
        b,
      )
      for (let j = 0; j < 6; j++) colors.push(tint.r, tint.g, tint.b)
    }
  }
  for (let i = 0; i < 53; i++) {
    const x = -12 + 0.553 * i
    const h = 0.55 + 0.737 * random()
    shrub(x, 6.381 + random(), h, i % 4 === 0)
    shrub(x, -14.927 - 0.87 * Math.sin(x * 0.51) - random(), 0.83 * h, i % 3 === 0)
    if (i % 2 === 0 && (x < -5.9 || x > 8)) shrub(x, -18.546 - random(), 1.54 * h)
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 30; i++) {
      const x = 2.5 + s * (10.165 + random() * 0.891),
        z = -11.116 + 0.59 * i
      shrub(x, z, 0.38 + random() * 0.73, i % 4 === 0)
      if (i % 3 === 0) shrub(x + s * 1.37, z, 1.278 + random())
    }
  }
  for (let i = 0; i < 33; i++) {
    const t = i / 32
    const x = -6.778 + t * 18.696
    if (x > -4.487 && x < -2.76) continue
    shrub(x, -11.096 - random() * 0.623, 0.455 + random() * 0.533, i % 2 === 0)
  }
  // A stepping-stone path leaves a gap in the planting, lined by warm bollards.
  for (let i = 0; i < 7; i++) {
    const x = -3.689 + 0.206 * Math.sin(i * 0.77),
      z = -10.833 - 0.612 * i
    box(p, stone, x, -0.083, z, 1.321, 0.111, 0.497, 0.031, false)
    if (i % 2 === 1)
      for (const s of [-1, 1]) {
        box(p, night, x + 0.867 * s, 0.153, z, 0.103, 0.487, 0.103)
        box(p, glow, x + 0.867 * s, 0.397, z, 0.077, 0.091, 0.077)
        box(p, walnut, x + 0.867 * s, 0.455, z, 0.12, 0.027, 0.12)
      }
  }
  for (let i = 0; i < 33; i++) {
    const a = i * 2.399,
      r = 21 + random() * 3.7
    const x = 2.5 + Math.sin(a) * r,
      z = Math.cos(a) * r
    const h = 2.3 + 3.451 * random()
    rod(p, walnut, x, h * 0.37, z, 0.128, h * 0.84, 0.053, 8).castShadow = false
    conifer(p, x, 0, z, h, bushes[i % 3], i)
  }
  const geo = new T.BufferGeometry()
  // Each shrub contributes 54 pairs of leaf triangles. Preserve the
  // empty courtyard between the borders instead of filling their union.
  const stride = 54 * 18
  geo.userData.sections = Array.from({ length: verts.length / stride }, (_, i) =>
    new T.Box3().setFromArray(verts.slice(i * stride, (i + 1) * stride)),
  )
  geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  mesh(p, leafMat, geo, 0, 0, 0, false)
}

function pool(scene: T.Scene) {
  const mat = new T.ShaderMaterial({
    uniforms: { time: { value: 0 }, light: { value: 1 } },
    vertexShader: `
      varying vec3 pt;
      void main(){vec4 p=modelMatrix*vec4(position,1.);pt=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader: `
      varying vec3 pt;
      uniform float time,light;
      float waves(vec2 p){
        return sin(p.x*4.+sin(p.y*3.+time)+time)+.66*sin(dot(p,vec2(9.,13.))+time*1.52)
          +.31*cos(p.x*18.-time*1.9+sin(p.y*17.))+.21*sin(p.y*31.-time*1.34);
      }
      void main(){
        vec2 s=pt.xz;
        float a=waves(s);
        vec3 n=normalize(vec3(a-waves(s+vec2(.018,0.)),2.35,a-waves(s+vec2(0.,.018))));
        vec3 v=normalize(cameraPosition-pt);
        float fres=pow(1.-abs(dot(v,n)),3.);
        vec2 uv=(s+.069*n.xz)*4.;
        vec2 f=abs(fract(uv)-.5);
        float tile=1.-smoothstep(.477,.503,max(f.x,f.y));
        vec3 bottom=mix(vec3(.044,.284,.322),vec3(.174,.657,.697),.25+tile*.39+.115*a);
        float caustic=pow(max(0.,1.-abs(sin(waves(s*1.2)))) ,9.);
        float shine=pow(max(0.,dot(reflect(-v,n),normalize(vec3(.45,.68,-.44)))),83.);
        vec3 water=mix(bottom,vec3(.842,.895,.908),fres*.81)+vec3(1.,.96,.82)*shine+.133*caustic;
        gl_FragColor=vec4(water*light,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const plane = mesh(scene, mat, new T.PlaneGeometry(8.08, 3.04), 1.748, 0.029, -8.42, false)
  plane.rotation.x = -PI / 2
  return (dt: number, mode: number) => {
    mat.uniforms.time.value += dt * 0.68
    mat.uniforms.light.value = [1, 0.64, 0.225][mode]
  }
}

export function courtyard(p: T.Group, scene: T.Scene, solid: Block) {
  const setSky = horizon(scene, foothills(p))
  landscape(p)
  box(p, 0xbdb098, 2.5, -0.128, -2.725, 19.21, 0.228, 15.59, 0, false)
  for (let i = 0; i < 42; i++) {
    const z = -5.0685 - i * 0.131
    box(p, i % 6 ? oak : walnut, 2.5, -0.011, z, 19, 0.022, 0.128, 0, false)
  }
  for (const s of [-1, 1]) {
    box(p, stone, 1.748, 0.043, -8.42 + s * 1.588, 8.342, 0.092, 0.153, 0.011)
    box(p, stone, 1.748 + s * 4.109, 0.043, -8.42, 0.153, 0.092, 3.054, 0.011)
    box(p, glow, 1.748, 0.052, -8.42 + s * 1.505, 7.934, 0.029, 0.014)
    for (const z of [-7.5, -9.34]) {
      box(p, gold, 1.748 + s * 4.02, 0.064, z, 0.026, 0.031, 0.25)
    }
  }
  // Pool ladder sockets and slotted overflow channels set into the coping.
  for (const z of [-8.73, -8.11]) {
    rod(p, gold, -2.369, 0.097, z, 0.058, 0.018)
    curve(
      p,
      night,
      [
        [-2.369, 0.09, z],
        [-2.366, 0.539, z],
        [-2.248, 0.655, z],
        [-2.057, 0.554, z],
        [-2.043, 0.246, z],
        [-2.043, -0.035, z],
      ],
      0.023,
    )
  }
  box(p, stone, -2.043, 0.111, -8.42, 0.125, 0.033, 0.62, 0.008)
  for (const side of [-1, 1]) {
    const z = -8.42 + side * 1.611
    for (let j = 0; j < 16; j++) {
      const x = 1.748 + (j - 7.5) * 0.496
      box(p, night, x, 0.09, z, 0.471, 0.006, 0.043, 0, false)
      for (let i = -6; i <= 6; i++) box(p, stone, x + 0.035 * i, 0.095, z, 0.021, 0.006, 0.045, 0, false)
    }
  }
  solid('泳池', 1.748, -8.42, 8.367, 3.352, 0.103)
  // Stone and timber return around the kitchen wing.
  for (let i = 0; i < 6; i++) {
    box(p, walnut, -6.954 + i * 0.24, 1.531, -5.123, 0.133, 3.092, 0.21, 0, false)
  }
  for (let j = 0; j < 6; j++) {
    box(p, stone, -3.171 + j * 0.673, 1.494, -5.063, 0.664, 2.964, 0.124, 0, false)
  }
  for (let i = 0; i < 6; i++) box(p, walnut, 0.102 + i * 0.089, 1.53, -5.137, 0.046, 3.061, 0.128)
  for (const x of [-6.946, 0.586, 11.975]) {
    box(p, walnut, x, 3.112, -5.156, 0.202, 6.233, 0.352, 0, false)
    box(p, glow, x, 3.119, -5.342, 0.042, 6.059, 0.032, 0, false)
  }
  box(p, walnut, -3.21, 3.123, -5.32, 8.576, 0.263, 1.638, 0, false)
  box(p, glow, -3.21, 2.984, -6.019, 8.458, 0.018, 0.048, 0, false)
  for (const x of [7.672, 10.003]) {
    const a = group(p, x, 0, -8.623)
    for (let i = 0; i < 2; i++) box(a, walnut, i ? 0.346 : -0.346, 0.159, 0, 0.077, 0.286, 1.929, 0.019)
    box(a, oak, 0, 0.274, 0, 0.965, 0.098, 2.1, 0.036)
    box(a, cloth, 0, 0.388, -0.362, 0.934, 0.156, 1.357, 0.077)
    box(a, cloth, 0, 0.577, 0.615, 0.934, 0.146, 0.849, 0.073).rotation.x = -0.61
    fabric(a, 'Cushion', terra, 0, 0.65, 0.397, 0.651, 0.253, 0.212).rotation.x = -0.568
    solid('躺椅', x, -8.623, 0.965, 2.1, 0.946)
  }
  rod(p, walnut, 8.837, 0.243, -8.424, 0.227, 0.477, 0.151)
  rod(p, stone, 8.837, 0.519, -8.424, 0.337, 0.068)
  vase(p, 8.837, 0.556, -8.424, 0.722, terra)
  solid('露台边桌', 8.837, -8.424, 0.685, 0.685, 0.801)
  for (const x of [6.708, 11.145]) {
    for (const z of [-10.023, -7.098]) {
      box(p, walnut, x, 1.319, z, 0.115, 2.646, 0.111)
      solid('廊柱', x, z, 0.13, 0.13, 2.72)
    }
    box(p, walnut, x, 2.66, -8.53, 0.158, 0.207, 3.527)
  }
  for (let i = 0; i < 16; i++) box(p, oak, 6.63 + 0.307 * i, 2.787, -8.535, 0.123, 0.142, 3.526, 0, false)
  for (const z of [-10.113, -6.952]) {
    box(p, walnut, 8.91, 2.595, z, 4.964, 0.202, 0.155)
    box(p, glow, 8.9, 2.481, z, 4.669, 0.032, 0.062)
  }
  for (const [i, x, z, size] of [
    [1, -4.688, -8.119, 1.38],
    [2, 15.526, -3.095, 1.38],
    [3, 16.211, 3.283, 1.735],
    [4, -10.631, -2.711, 1.3],
    [6, 1.96, 7.861, 1.381],
    [7, 8.137, 8.267, 1.19],
    [8, -10.853, -12.319, 1.64],
    [10, 14.418, -12.376, 1.646],
  ]) {
    tree(p, x, z, size, i % 2 === 1, i * 451)
    ao(p, x, i === 1 ? 0.002 : -0.09, z, 4.3 * size, 3.72 * size)
  }
  solid('庭院枫树', -4.688, -8.119, 2.14, 2.14, 0.534)
  rod(p, stone, -4.688, 0.107, -8.119, 1.065, 0.204, 1.062, 48)
  rod(p, 0x665648, -4.688, 0.211, -8.119, 0.969, 0.012, 0.971, 48)
  const rand = rng(253)
  for (let i = 0; i < 64; i++) {
    const a = i * 2.399
    const r = 0.366 + 0.543 * rand()
    const g = mesh(
      p,
      i % 3 === 0 ? 0x958575 : 0xc3b6a8,
      pebble,
      -4.688 + r * Math.sin(a),
      0.243,
      -8.119 + r * Math.cos(a),
      false,
    )
    g.scale.set(0.091 + rand() * 0.098, 0.083, 0.127)
  }
  for (let i = 0; i < 12; i++) {
    const x = -6.427 + 1.618 * i
    box(p, night, x, 0.141, -10.425, 0.097, 0.353, 0.096)
    box(p, glow, x, 0.352, -10.425, 0.086, 0.068, 0.086)
  }
  box(p, stone, 2.5, -0.138, -10.519, 19.04, 0.414, 0.146)
  const ripple = pool(scene)
  return (dt: number, mode: number) => {
    setSky(mode)
    ripple(dt, mode)
  }
}
const pebble = new T.IcosahedronGeometry(1, 0)
