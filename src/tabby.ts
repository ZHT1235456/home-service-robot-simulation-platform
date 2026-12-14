import { home, dog } from './residence'
import blue from './assets/blue-atlas.png'
import corgi from './assets/corgi-atlas.png'
import * as T from 'three'
import { V, PI, mesh, group, ao, clamp, rng } from './form'
import frontPhoto from './assets/tabby-bib.png'
import tabbyPhoto from './assets/tabby-atlas.png'

// Two views of the same coat. The landmarks are in the original 1774 x 887
// atlas. Nothing is rendered as a screen-facing plane.
let atlas: T.Texture, bib: T.Texture
export async function loadPet() {
  if (!home.pet) return
  const loader = new T.TextureLoader()
  if (home.id === 'court')
    [atlas, bib] = await Promise.all([loader.loadAsync(tabbyPhoto), loader.loadAsync(frontPhoto)])
  else atlas = bib = await loader.loadAsync(dog ? corgi : blue)
  for (const tex of [atlas, bib]) {
    tex.colorSpace = T.SRGBColorSpace
    tex.anisotropy = 4
  }
}
const ease = (lo: number, hi: number, x: number) => T.MathUtils.smoothstep(x, lo, hi)
export function material(chest = false) {
  const m = new T.MeshStandardMaterial({
    map: atlas,
    roughness: 0.89,
    side: T.DoubleSide,
    vertexColors: true,
  })
  m.onBeforeCompile = (shader) => {
    shader.uniforms.patchMap = { value: chest ? bib : atlas }
    shader.vertexShader =
      'attribute vec3 coat; varying vec3 patchUV;\n' +
      shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\npatchUV=coat;')
    shader.fragmentShader =
      'uniform sampler2D patchMap; varying vec3 patchUV;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
    vec4 baseFur=texture2D(map,vMapUv);
    vec4 patchFur=texture2D(patchMap,patchUV.xy);
    diffuseColor*=mix(baseFur,patchFur,clamp(patchUV.z,0.,1.));
   `,
      )
  }
  return m
}
type Vertex = [number, number, number, number, number, number?, number?, number?, number?]
// Shared indexed surfaces, one draw per independently animated part.
export class Coat {
  xyz: number[] = []
  uv: number[] = []
  patch: number[] = []
  tint: number[] = []
  indices: number[] = []
  add([x, y, z, u, v, a = 0, b = 0, f = 0, d = 1]: Vertex) {
    this.xyz.push(x, y, z)
    this.uv.push(u / 1774, 1 - v / 887)
    this.patch.push(a / 1774, 1 - b / 887, f)
    this.tint.push(d, d, d)
  }
  grid(n: number, h: number, fn: (s: number, t: number) => Vertex, flip = false) {
    const start = this.xyz.length / 3
    for (let j = 0; j <= h; j++)
      for (let i = 0; i <= n; i++) {
        this.add(fn(i / n, j / h))
        if (i && j) {
          const c = start + i + j * (n + 1),
            a = c - n - 2
          if (flip) this.indices.push(a, a + 1, c - 1, c - 1, a + 1, c)
          else this.indices.push(a, c - 1, a + 1, c - 1, c, a + 1)
        }
      }
  }
  build(parent: T.Group, m: T.Material) {
    const g = new T.BufferGeometry()
    for (const [k, data, stride] of [
      ['position', this.xyz, 3],
      ['uv', this.uv, 2],
      ['coat', this.patch, 3],
      ['color', this.tint, 3],
    ] as const)
      g.setAttribute(k, new T.Float32BufferAttribute(data, stride))
    g.setIndex(this.indices)
    g.computeVertexNormals()
    return mesh(parent, m, g)
  }
}
// Small tapered tufts soften the silhouette at the drinking station. Sample
// coat coordinates and normals from the surface, with the strands directed
// out from the brow and down over the cheeks and chest.
export function guardHairs(part: T.Mesh, amount: number, kind: 'head' | 'body' | 'ear' | 'tail') {
  const geo = part.geometry,
    idx = geo.getIndex()!,
    normal = geo.getAttribute('normal')
  const pos = geo.getAttribute('position'),
    uv = geo.getAttribute('uv'),
    patch = geo.getAttribute('coat')
  const rnd = rng(82 + amount),
    tufts = new Coat(),
    normals: number[] = []
  const at = V(),
    n = V(),
    tip = V(),
    width = V(),
    flow = V()
  for (let j = 0; j < amount; j++) {
    const face = Math.floor((rnd() * idx.count) / 3) * 3,
      i = idx.getX(face),
      b = idx.getX(face + 1),
      c = idx.getX(face + 2)
    const r = rnd(),
      s = (1 - r) * rnd(),
      t = 1 - r - s
    const mix = (attr: T.BufferAttribute | T.InterleavedBufferAttribute, k: number) =>
      attr.getComponent(i, k) * r + attr.getComponent(b, k) * s + attr.getComponent(c, k) * t
    at.set(mix(pos, 0), mix(pos, 1), mix(pos, 2))
    n.set(mix(normal, 0), mix(normal, 1), mix(normal, 2)).normalize()
    const head = kind === 'head',
      ear = kind === 'ear'
    if (head && at.z > 136 && Math.abs(at.x) < 235 && at.y < 136 && at.y > -264) continue
    if (kind === 'body' && at.y < 12) continue
    if (kind === 'tail') n.negate()
    if (head) flow.set(at.x / 197, at.y > 60 ? 1 : -1, -0.46)
    else if (ear) flow.set(at.x / 111, 0.95, -0.1)
    else flow.set(n.x * 0.56, -1, -0.29)
    flow
      .normalize()
      .addScaledVector(n, 0.56 + 0.55 * rnd())
      .normalize()
    const length = (head ? 16 : ear ? 12 : kind === 'tail' ? 5.8 : 8) * (0.32 + 0.92 * rnd())
    const radius = (head || ear ? 1.45 : 0.61) * (0.54 + rnd() * 0.68)
    width
      .set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5)
      .cross(flow)
      .normalize()
      .multiplyScalar(radius)
    tip.copy(at).addScaledVector(flow, length)
    const u = 1774 * mix(uv, 0),
      v = 887 * (1 - mix(uv, 1)),
      pu = 1774 * mix(patch, 0),
      pv = 887 * (1 - mix(patch, 1)),
      a = mix(patch, 2)
    const d = 0.9 + 0.15 * rnd(),
      start = tufts.xyz.length / 3
    tufts.add([at.x - width.x, at.y - width.y, at.z - width.z, u, v, pu, pv, a, d])
    tufts.add([at.x + width.x, at.y + width.y, at.z + width.z, u, v, pu, pv, a, d])
    tufts.add([tip.x, tip.y, tip.z, u, v, pu, pv, a, d * 1.088])
    for (let k = 0; k < 3; k++) normals.push(n.x, n.y, n.z)
    tufts.indices.push(start, start + 1, start + 2)
  }
  const lod = new T.LOD(),
    close = new T.Group()
  const fur = material(kind === 'body')
  const mapFur = fur.onBeforeCompile
  fur.transparent = true
  fur.opacity = 0.51
  fur.forceSinglePass = true
  fur.depthWrite = false
  fur.onBeforeCompile = (shader, renderer) => {
    mapFur.call(fur, shader, renderer)
    // Tufts inherit the skin normal on both sides.
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\nnormal *= faceDirection;',
    )
  }
  const fuzz = tufts.build(close, fur)
  fuzz.geometry.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  fuzz.castShadow = false
  lod.addLevel(close, 0)
  lod.addLevel(new T.Group(), 2.35, 0.15)
  part.add(lod)
}
// Cubic interpolation of the measured cross sections. The first coordinate
// is the vertical station, the remaining columns are profile control points.
export function section(rows: number[][]) {
  return (y: number) => {
    let i = 0
    while (i < rows.length - 2 && rows[i + 1][0] < y) i++
    const a = rows[Math.max(i - 1, 0)],
      b = rows[i],
      c = rows[i + 1],
      d = rows[Math.min(i + 2, rows.length - 1)]
    const h = c[0] - b[0],
      t = clamp((y - b[0]) / h, 0, 1),
      q = 1 - t,
      out: number[] = []
    for (let j = 1; j < b.length; j++) {
      const left = (c[j] - a[j]) / (c[0] - a[0]),
        right = (d[j] - b[j]) / (d[0] - b[0])
      out.push(b[j] * (1 + 2 * t) * q * q + c[j] * (1 + 2 * q) * t * t + h * t * q * (left * q - right * t))
    }
    return out
  }
}
const size = 0.000665
const skullSize = 0.000217
const profile = section([
  [167, 1, -22, -20],
  [178, 117, -126, 73],
  [209, 211, -206, 147],
  [265, 279, -260, 216],
  [337, 318, -289, 245],
  [396, 335, -301, 259],
  [462, 345, -298, 252],
  [525, 348, -274, 254],
  [589, 335, -248, 265],
  [645, 305, -208, 265],
  [696, 252, -114, 258],
  [748, 154, 22, 232],
  [779, 78, 86, 191],
  [790, 1, 136, 139],
])
const lump = (x: number, y: number, w: number, h: number) => Math.exp((-x * x) / (w * w) - (y * y) / (h * h))
function faceDepth(x: number, y: number, sin: number, front: number, back: number) {
  const a = Math.abs(x)
  // Forehead, brow ridges, orbital recesses, eyeballs, nasal bridge,
  // whisker pads, cheek and jaw all have distinct depths.
  let z = (front + back) * 0.5 + (front - back) * 0.5 * sin
  if (sin > 0) {
    const sculpt =
      19 * lump(a - 141, y - 379, 97, 48) -
      29 * lump(a - 140, y - 438, 91, 76) +
      37 * lump(a - 137, y - 447, 53, 46) +
      49 * lump(x, y - 524, 65, 143) +
      72 * lump(x, y - 603, 55, 50) +
      64 * lump(a - 75, y - 642, 89, 73) +
      28 * lump(a - 214, y - 552, 99, 86) +
      32 * lump(x, y - 726, 97, 42) -
      9 * lump(x, y - 683, 13, 36)
    z += sculpt * ease(0, 0.54, sin)
  }
  return z
}
function frontZ(x: number, y: number) {
  const [r, b, f] = profile(y)
  return faceDepth(x, y, Math.sqrt(Math.max(0, 1 - (x / r) ** 2)), f, b)
}
// The three skulls share eyelid and ear articulation. Each sample is in
// face-photo coordinates and carries an independent sagittal profile.
export type Portrait = {
  eyeY: number
  eyeX: number
  eyeWidth: number
  eyeHeight: number
  left: number
  right: number
  noseY: number
  height: number
  top: number
  depth: (x: number, y: number, c: number) => number
  sample: (s: number, t: number) => Vertex
  ear: (s: number, t: number, side: number) => Vertex
}
export function skull(g: T.Group, m: T.Material, face?: Portrait) {
  const eye = face?.eyeY ?? 450,
    center = face?.eyeX ?? 138
  const surface = (x: number, y: number) => (face ? face.depth(x, y, NaN) : frontZ(x, y))
  const head = new Coat()
  head.grid(144, 83, (s, t) => {
    if (face) return face.sample(s, t)
    const y = 167 + 623 * t,
      [w, b, f] = profile(y)
    const a = (s - 0.5) * 2 * PI,
      front = Math.cos(a),
      x = Math.sin(a) * w
    const z = faceDepth(x, y, front, f, b)
    const side = ease(0.18, 0.83, 0.9 - front)
    const u = 451 + x * (1 - 0.043 * ease(225, 341, Math.abs(x)))
    const v = Math.max(y, 181 + Math.max(0, Math.abs(x) - 130) * 0.18)
    const white = ease(616, 770, y)
    const patchX = 1257 + 0.34 * z,
      patchY = 368 + 0.41 * (y - 144)
    return [x, 450 - y, z, u, v, patchX, patchY, side * (1 - white), 0.97 - 0.33 * ease(702, 790, y)]
  })
  guardHairs(head.build(g, m), 12400, 'head')
  // The ear cups have a raised rim, recessed pinna and fur on the back.
  const ears: T.Group[] = []
  const earShape = section([
    [0, 6, 5],
    [16, 41, 21],
    [58, 82, 54],
    [123, 124, 89],
    [198, 154, 118],
    [262, 164, 122],
    [313, 133, 103],
    [344, 54, 38],
  ])
  for (const side of [-1, 1]) {
    const ear = group(g, side * 216, 154, -12)
    const earCoat = new Coat()
    earCoat.grid(48, 35, (s, t) => {
      if (face) return face.ear(s, t, side)
      const depth = t * 344,
        y = 17 + depth,
        [outer, inner] = earShape(depth)
      const a = 2 * PI * (s - 0.5),
        cosine = Math.cos(a)
      const cx = side * (307 - 91 * ease(0, 304, depth)),
        x = cx + Math.sin(a) * outer * 0.87
      const p = Math.sin(t * PI) ** 0.6
      const z =
        -62 +
        76 * t +
        cosine * inner * 0.61 -
        58 * p * ease(0.48, 1, cosine) -
        0.12 * (side * x - Math.abs(cx))
      const u = (side < 0 ? 143 : 750) + (x - side * 304) * (0.66 + 0.28 * t)
      return [
        x - side * 212,
        308 - y,
        z + 68,
        u,
        y + 12,
        1290 + 0.45 * (x - side * 266),
        327 + 0.59 * depth,
        ease(0.03, 0.44, 0.36 - cosine),
        0.98 - 0.24 * p * ease(0.59, 1, cosine),
      ]
    })
    guardHairs(earCoat.build(ear, m), 1700, 'ear')
    ears.push(ear)
  }
  // The eyelids slide along the convex face. Only these vertices move when
  // blinking. No scale changes are applied to the eyeballs or the head.
  const lids = new Coat()
  const links: { x: number; y: number; edge: number }[] = []
  for (const side of [-1, 1])
    for (const lower of [0, 1]) {
      lids.grid(
        30,
        5,
        (u, v) => {
          const k = 2 * u - 1,
            span = Math.sqrt(Math.max(0, 1 - k * k)),
            x = side * (center + (face?.eyeWidth ?? 75) * k),
            mid = face ? eye - 6 * k : 446 - 15 * k
          const edge = mid + span * 6,
            y = mid + (face ? (lower ? 1 : -1) * face.eyeHeight : lower ? 57 : -54) * span
          const ty = y + (lower ? 1 : -1) * 18 * span * (1 - v)
          links.push({ x, y, edge: y + (edge - y) * v })
          return [
            x,
            eye - y,
            surface(x, y) + 1,
            (face ? (side === 1 ? face.right : face.left) : 451) + x,
            ty,
            0,
            0,
            0,
            1 - 0.53 * ease(0.71, 1, v),
          ]
        },
        (lower === 0) !== side > 0,
      )
    }
  const eyelids = lids.build(g, m)
  eyelids.castShadow = false
  eyelids.visible = false
  // Tapered vibrissae are independent of the fur texture.
  const fibers = new Coat(),
    rand = rng(901)
  for (const side of [-1, 1]) {
    for (let j = 0; j < (dog ? 5 : 10); j++) {
      const x = side * (68 + rand() * 70),
        y = (face?.noseY ?? 603) + rand() * 62,
        z = surface(x, y)
      const len = (248 + rand() * 187) * (dog ? 0.25 : 1),
        dy = (j - 3) * 19 + 76 * rand()
      fibers.grid(3, 11, (s, t) => {
        const tau = s * 2 * PI,
          r = 1.26 * (1 - t * t)
        return [
          x + side * t * len,
          eye - y + Math.sin(PI * t) * 24 - t * dy + r * Math.cos(tau),
          z + 7 + 44 * Math.sin(2.25 * t) - 39 * t * t + r * Math.sin(tau),
          459,
          809,
        ]
      })
    }
  }
  const whiskers = fibers.build(
    g,
    new T.MeshBasicMaterial({
      color: 0xfff4dd,
      transparent: true,
      opacity: dog ? 0.24 : 0.56,
      side: T.DoubleSide,
    }),
  )
  whiskers.castShadow = false
  return (time: number) => {
    const phase = (time + 0.6) % 7.9
    const blink = Math.max(...[2.58, 6.06, 6.49].map((v) => Math.max(0, 1 - ((phase - v) / 0.133) ** 2)))
    eyelids.visible = blink > 0.04
    if (eyelids.visible) {
      const attr = eyelids.geometry.getAttribute('position')
      links.forEach(({ x, y, edge }, i) => {
        const h = y + (edge - y) * blink
        attr.setXYZ(i, x, eye - h, surface(x, h) + 2)
      })
      attr.needsUpdate = true
      eyelids.geometry.computeVertexNormals()
    }
    ears.forEach((ear, i) => {
      const twitch = Math.max(0, Math.cos(time * 1.35 + i * 2.1)) ** 45
      ear.rotation.z = (i ? -1 : 1) * (0.018 * Math.sin(1.78 * time + i) + twitch * 0.106)
      ear.rotation.y = (i ? 1 : -1) * (0.065 + 0.132 * twitch)
    })
  }
}

// In the profile view +z points toward the cat's nose. Each ring defines
// the back, chest, half breadth and lateral offset of one body part.
function bodyShell(coat: Coat, rows: number[][], part: 'trunk' | 'haunch' | 'leg' | 'paw', side = 0) {
  const sample = section(rows),
    start = rows[0][0],
    stop = rows.at(-1)![0]
  const trunk = part === 'trunk',
    leg = part === 'leg',
    shoe = part === 'paw'
  coat.grid(trunk ? 64 : 36, trunk ? 48 : 24, (s, t) => {
    const y = start + (stop - start) * t,
      [back, front, width, center] = sample(y)
    const angle = (s - 0.5) * 2 * PI,
      cos = Math.cos(angle)
    const x = (center || 0) * side + Math.sin(angle) * width
    const profile = (back + front) / 2 + ((front - back) * cos) / 2
    const z = profile - 1360
    let u = (back + front) / 2 + (front - back) * cos * 0.442,
      v = y
    let frontX = x * 1.51,
      frontY = clamp(1.635 * y + 67, 477, 1335)
    let patch = ease(-0.08, 0.58, cos),
      brightness = 0.94
    if (trunk) {
      u = clamp(u, 1126, 1514)
      v = clamp(v, 207, 706)
      if (y < 250) u = clamp(u, 1456, 1510)
      if (y > 539) u = Math.min(u, 1346)
      frontX = x * (1.59 - 0.89 * ease(382, 575, y))
      frontY = clamp(1.78 * y + 30, 473, 1095)
      patch = ease(0.23, 0.73, cos)
      brightness = 0.98 - 0.25 * (1 - ease(175, 241, y))
    } else if (leg) {
      u = 1419 + (profile - 1431) * 0.53
      v = clamp(y, 356, 729)
      frontX = (x - side * center) * 1.35 + side * (119 - 51 * ease(421, 717, y))
      frontY = clamp(y * 1.68 + 61, 671, 1305)
      patch = Math.max(ease(-0.4, 0.62, cos), ease(690, 724, y))
      brightness = 1 - 0.14 * ease(710, 749, y)
    } else if (shoe) {
      patch = 1
      frontX = x * 1.29
      if (center > 84) frontX = side * 186 + (x - side * 128) * 0.91
      frontY = clamp(1268 + (y - 722) * 1.15, 1264, 1336) - (center > 84 ? 16 : 0)
      brightness = 1.13 - 0.32 * ease(755, 785, y)
    } else {
      u = 1220 + (profile - 1214) * 0.74
      v = clamp(y, 448, 722)
      frontX = (x - side * 102) * 0.79 + side * 237
      frontY = clamp(y * 1.61 + 65, 819, 1202)
      patch = ease(-0.23, 0.82, cos)
    }
    return [x, 781 - y, z, u, v, (621 + frontX) * (1774 / 1086), frontY * (887 / 1448), patch, brightness]
  })
}
function tailOf(cat: T.Group, m: T.Material) {
  const root = group(cat, -71, 52, -142)
  const arc = new T.CatmullRomCurve3([
    V(0, 32, 0),
    V(-67, 23, -32),
    V(-121, 3, 10),
    V(-133, -7, 138),
    V(-126, -12, 234),
    V(-92, -15, 311),
    V(-37, -18, 340),
    V(54, -24, 348),
    V(117, -23, 339),
  ])
  const tail = new Coat()
  tail.grid(22, 62, (s, t) => {
    const p = arc.getPoint(t),
      r = (48 - 16 * t) * Math.sqrt(1 - ease(0.916, 1, t) ** 2),
      a = 2 * PI * s
    const dir = arc.getTangent(t)
    const x = p.x + dir.z * Math.cos(a) * r,
      z = p.z - dir.x * Math.cos(a) * r
    const y = p.y + Math.sin(a) * r
    return [x, y, z, 1071 + 379 * t, 800 + 16 * Math.sin(a), 0, 0, 0, 1.17]
  })
  guardHairs(tail.build(root, m), 2700, 'tail')
  return root
}
export function buildTabby(parent: T.Group) {
  const cat = group(parent, -0.197, 0.045, -0.005, 0.27)
  ao(cat, 0, 0.001, -0.023, 0.406, 0.476, 0.69)
  ao(cat, -0.032, 0.001, 0.124, 0.267, 0.137, 0.61)
  for (const i of [-1, 1]) {
    ao(cat, i * 0.085, 0.0015, -0.012, 0.122, 0.115, 0.73)
    ao(cat, i * 0.031, 0.0015, 0.068, 0.081, 0.109, 0.76)
  }
  ao(cat, -0.054, 0.0015, 0.133, 0.199, 0.076, 0.58)
  const torso = group(cat)
  torso.scale.setScalar(size)
  const coat = new Coat(),
    m = material()
  bodyShell(
    coat,
    [
      [124, 1507, 1508, 1],
      [158, 1460, 1553, 62],
      [198, 1422, 1583, 91],
      [246, 1406, 1579, 105],
      [277, 1358, 1572, 117],
      [320, 1241, 1560, 132],
      [382, 1159, 1538, 145],
      [458, 1106, 1504, 143],
      [534, 1082, 1451, 142],
      [610, 1080, 1390, 138],
      [681, 1097, 1376, 125],
      [728, 1158, 1341, 96],
      [750, 1231, 1233, 1],
    ],
    'trunk',
  )
  for (const i of [-1, 1]) {
    bodyShell(
      coat,
      [
        [430, 1240, 1242, 1, 98],
        [463, 1162, 1281, 42, 101],
        [524, 1112, 1329, 70, 108],
        [600, 1095, 1351, 83, 104],
        [677, 1103, 1355, 79, 104],
        [714, 1126, 1354, 67, 114],
        [745, 1152, 1344, 49, 119],
        [764, 1184, 1326, 33, 121],
        [779, 1208, 1321, 20, 124],
        [781, 1242, 1244, 1, 124],
      ],
      'haunch',
      i,
    )
    bodyShell(
      coat,
      [
        [337, 1420, 1422, 1, 66],
        [396, 1352, 1506, 46, 73],
        [467, 1351, 1502, 58, 72],
        [555, 1364, 1486, 52, 59],
        [655, 1386, 1471, 41, 50],
        [710, 1396, 1469, 36, 47],
        [751, 1414, 1454, 24, 47],
        [766, 1440, 1442, 1, 57],
      ],
      'leg',
      i,
    )
    for (const back of [false, true]) {
      const c = back ? 1338 : 1454,
        x = back ? 128 : 47,
        r = back ? 48 : 44
      bodyShell(
        coat,
        [
          [718, c - 15, c - 14, 1, x],
          [735, c - 66, c + 30, r * 0.74, x],
          [756, c - 64, c + 52, r, x],
          [774, c - 52, c + 46, r * 0.94, x],
          [781, c - 43, c + 41, r * 0.71, x],
          [782, c, c + 1, 1, x],
        ],
        'paw',
        i,
      )
      for (let j = -1; j <= 1; j++) {
        const l = c + (j ? 29 : 39),
          toe = x + j * 24
        bodyShell(
          coat,
          [
            [741, l, l + 1, 1, toe],
            [755, l - 22, l + 20, 14.6, toe],
            [771, l - 19, l + 24, 15, toe],
            [781, l - 12, l + 17, 11, toe],
            [782, l, l + 1, 1, toe],
          ],
          'paw',
          i,
        )
      }
    }
  }
  guardHairs(coat.build(torso, material(true)), 15400, 'body')
  const tail = tailOf(torso, m)
  const neck = group(cat, 0, 0.374, 0.088)
  const head = group(neck, 0, 0.041, 0.036)
  head.scale.setScalar(skullSize)
  const blink = skull(head, m)
  let last = 0,
    attention = 0
  return (time: number, pouring: boolean) => {
    const dt = clamp(time - last, 0, 0.1)
    last = time
    attention += ((pouring ? 1 : 0) - attention) * (1 - Math.exp(-dt * 3.1))
    const breath = Math.sin(time * 1.84)
    torso.scale.y = size * (1 + 0.0036 * breath)
    neck.position.y = 0.374 + 0.0011 * breath
    neck.rotation.order = 'YXZ'
    neck.rotation.y = 0.37 + 0.112 * Math.sin(0.79 * time) + 0.049 * Math.sin(2.03 * time) + attention * 0.66
    neck.rotation.x =
      -0.238 + 0.052 * Math.sin(time * 1.29) + 0.042 * Math.cos(0.46 * time) + attention * 0.64
    neck.rotation.z = 0.035 * Math.sin(1.52 * time)
    tail.rotation.y =
      0.023 * Math.sin(1.05 * time) + 0.021 * Math.sin(2.08 * time) * Math.max(0, Math.cos(0.63 * time))
    blink(time)
  }
}
