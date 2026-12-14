import { retain, remember, type Components } from './part-shapes'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export type Mat = T.Material | string | number
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
export const clamp = T.MathUtils.clamp,
  PI = Math.PI
export function rng(n = 17) {
  return () => (n = (Math.imul(1664525, n) + 1013904223) >>> 0) / 4294967296
}
export function group(p: T.Object3D, x = 0, y = 0, z = 0, r = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  g.rotation.y = r
  p.add(g)
  return g
}
const mats = new Map<string | number, T.Material>(),
  geos = new Map<string, T.BufferGeometry>()
export function material(c: Mat): T.Material {
  if (typeof c === 'object') return c
  if (!mats.has(c)) mats.set(c, new T.MeshStandardMaterial({ color: c, roughness: 0.72 }))
  return mats.get(c)!
}
export const paint = (color: T.ColorRepresentation, roughness = 0.46, metalness = 0.08) =>
  new T.MeshStandardMaterial({ color, roughness, metalness })
export const unlit = (color: T.ColorRepresentation) => new T.MeshBasicMaterial({ color, toneMapped: false })
function geo(k: string, f: () => T.BufferGeometry) {
  if (!geos.has(k)) geos.set(k, f())
  return geos.get(k)!
}
export function mesh(p: T.Object3D, m: Mat, g: T.BufferGeometry, x = 0, y = 0, z = 0, shade = true) {
  const a = new T.Mesh(g, material(m))
  a.position.set(x, y, z)
  a.castShadow = shade
  a.receiveShadow = shade
  p.add(a)
  return a
}
export function box(
  p: T.Object3D,
  m: Mat,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  r = 0,
  shade = true,
) {
  const g = r
    ? geo(
        [w, h, d, r].join(','),
        () => new RoundedBoxGeometry(w, h, d, r > 0.06 ? 3 : 2, Math.min(r, w / 2, h / 2, d / 2)),
      )
    : geo('b', () => new T.BoxGeometry())
  const a = mesh(p, m, g, x, y, z, shade)
  if (!r) a.scale.set(w, h, d)
  if ((a.material as T.Material).userData.finish) a.userData.size = [w, h, d]
  return a
}
export function rod(
  p: T.Object3D,
  m: Mat,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  rt = r,
  n = 24,
) {
  return mesh(
    p,
    m,
    geo('c' + [r, h, rt, n].join(','), () => new T.CylinderGeometry(rt, r, h, n)),
    x,
    y,
    z,
  )
}
export function ball(p: T.Object3D, m: Mat, x: number, y: number, z: number, w: number, h = w, d = w) {
  const a = mesh(
    p,
    m,
    geo('s', () => new T.SphereGeometry(1, 20, 12)),
    x,
    y,
    z,
  )
  a.scale.set(w, h, d)
  return a
}
export function ring(p: T.Object3D, m: Mat, x: number, y: number, z: number, r: number, t: number) {
  const a = mesh(
    p,
    m,
    geo('r' + r + ',' + t, () => new T.TorusGeometry(r, t, 8, 48)),
    x,
    y,
    z,
  )
  a.rotation.x = PI / 2
  return a
}
export function link(p: T.Object3D, m: Mat, a: T.Vector3, b: T.Vector3, r: number, rt = r) {
  const c = a.clone().lerp(b, 0.5),
    o = rod(p, m, c.x, c.y, c.z, r, a.distanceTo(b), rt, 12)
  o.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize())
  return o
}
export function curve(p: T.Object3D, m: Mat, pts: number[][], r: number) {
  const path = new T.CatmullRomCurve3(pts.map(([x, y, z]) => V(x, y, z)))
  return mesh(p, m, new T.TubeGeometry(path, 20, r, 8, false))
}
export function lathe(
  p: T.Object3D,
  m: Mat,
  x: number,
  y: number,
  z: number,
  profile: number[][],
  ratio = 1,
) {
  const g = geo(
    'l' + JSON.stringify(profile),
    () =>
      new T.LatheGeometry(
        profile.map(([r, h]) => new T.Vector2(r, h)),
        40,
      ),
  )
  const o = mesh(p, m, g, x, y, z)
  o.scale.z = ratio
  return o
}
export function canvas(w: number, h: number, fn: (c: CanvasRenderingContext2D) => void) {
  const e = document.createElement('canvas')
  e.width = w
  e.height = h
  fn(e.getContext('2d')!)
  const t = new T.CanvasTexture(e)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  return t
}
// Tileable, multi-scale value noise. One texture per finish for the entire residence.
function mineral(kind: string) {
  const n = 512,
    r = rng(712)
  const map = canvas(n, n, (c) => {
    const buf = c.createImageData(n, n),
      data = buf.data
    const field = new Float32Array(n * n)
    for (let k = 2; k <= 256; k *= 2) {
      const nodes = Float32Array.from({ length: k * k }, () => r() - 0.5)
      const weight = 1.22 / Math.pow(k, 0.61)
      for (let y = 0; y < n; y++) {
        const iy = ((y * k) / n) | 0,
          ay = (y * k) / n - iy,
          v = ay * ay * (3 - 2 * ay)
        for (let x = 0; x < n; x++) {
          const ix = ((x * k) / n) | 0,
            ax = (x * k) / n - ix,
            u = ax * ax * (3 - 2 * ax)
          const l = iy * k,
            m = ((iy + 1) % k) * k,
            j = (ix + 1) % k
          const a = nodes[l + ix] * (1 - u) + nodes[l + j] * u,
            b = nodes[m + ix] * (1 - u) + nodes[m + j] * u
          field[y * n + x] += (a * (1 - v) + b * v) * weight
        }
      }
    }
    for (let y = 0, i = 0; y < n; y++)
      for (let x = 0; x < n; x++, i++) {
        const f = field[i],
          w = field[((x + 27) % n) * n + ((y + 316) % n)]
        const t = 2 * PI * (y / n + 0.022 * f + 0.006 * w)
        const vein = Math.abs(Math.sin(PI * ((x + y) / n + 0.87 * f + 0.26 * w)))
        const g =
          kind === 'stone'
            ? 241 +
              20 * f -
              63 * Math.exp(-32 * vein) -
              18 * Math.exp(-6 * vein) -
              22 * Math.exp(-61 * Math.abs(vein - 0.097 - w * 0.073))
            : 232 + 22 * f + 4 * Math.sin(9 * t) + 2 * Math.sin(59 * t) + 8 * w - (r() < 0.026 ? r() * 38 : 0)
        data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = g + (r() - 0.5) * 10
        data[i * 4 + 3] = 255
      }
    c.putImageData(buf, 0, 0)
  })
  map.wrapS = map.wrapT = T.RepeatWrapping
  return map
}
function grain(kind: string) {
  if (kind === 'stone' || kind === 'travertine') return mineral(kind)
  const floor = kind === 'floor',
    fabric = kind === 'linen',
    n = fabric ? 512 : 1024,
    R = rng(kind === 'walnut' ? 174 : 88)
  const map = canvas(n, n, (c) => {
    const pixels = c.createImageData(n, n),
      rgb = pixels.data
    const yarn = Float32Array.from({ length: n }, () => R() - 0.5)
    const tau = 2 * PI
    const bands = (x: number) => {
      const k = Math.floor(x),
        a = x - k
      return yarn[k & (n - 1)] * (1 - a) + yarn[(k + 1) & (n - 1)] * a
    }
    for (let y = 0, i = 0; y < n; y++) {
      const v = (y * tau) / n,
        drift = 0.008 * Math.sin(v) + 0.004 * Math.sin(3 * v + 0.61) + 0.0014 * Math.sin(7 * v)
      for (let x = 0; x < n; x++) {
        const u = (x * tau) / n,
          noise = R() - 0.5
        let shade = 222,
          warm = 0
        if (fabric) {
          // Stagger the warp and weft with thicker individual yarns.
          const tx = (x + 0.27 * Math.sin(v * 6)) * 0.25,
            ty = (y + 0.32 * Math.sin(u * 7)) * 0.25
          const weft = ((x >> 2) + (y >> 2)) & 1
          const a = weft ? ty : tx,
            b = weft ? tx : ty
          shade =
            222 +
            noise * 24 +
            15 * Math.sin(PI * (a - Math.floor(a))) -
            18 * Math.cos(tau * a) -
            8 * Math.cos(tau * b) +
            17 * yarn[x >> 2] +
            21 * yarn[128 + (y >> 2)] +
            9 * bands(ty * 0.5) +
            8 * bands(tx * 0.5)
        } else if (floor) {
          const b =
            v +
            0.026 * Math.sin(u * 2 + Math.sin(v * 6)) +
            0.009 * Math.sin(4 * u + 9 * v) +
            0.008 * Math.sin(u * 7 + v * 24)
          const j = y >> 6,
            k = (x + j * 313) % 1024
          shade =
            214 +
            5 * Math.sin(34 * b) +
            4 * Math.sin(124 * b + Math.cos(u * 3)) +
            6 * Math.sin(8 * b) +
            noise * 12 +
            6 * Math.sin(b * 57) +
            yarn[j * 2 + (k >> 9)] * 18
          if (y % 64 === 0 || k % 512 === 0) shade -= 44
          if (y % 64 === 1) shade += 13
        } else {
          // Continuous growth rings, fine longitudinal pores and a darker
          // latewood edge. Move through the same veneer across panel seams.
          const q = x / n + drift * (0.62 + 0.37 * Math.sin(4 * u)) + 0.003 * Math.sin(3 * u + 2 * v)
          const radial =
            q + 0.021 * Math.sin(5 * u + 0.91 * Math.sin(v)) + 0.004 * Math.sin(13 * u + Math.sin(2 * v))
          const p = radial * 48 + bands(radial * 64) * 0.5
          const late = Math.pow(0.5 + 0.5 * Math.cos(p * tau), 6)
          const pore = bands(q * 1024 + 0.29 * Math.sin(15 * v + 5 * u))
          const ray = bands(q * 256 + 0.42 * Math.sin(v * 2))
          const curl = Math.cos(3 * u + 0.71 * Math.sin(v))
          shade = 224 + bands(radial * 16) * 19 + ray * 19 + pore * 17 - 18 * late + noise * 9 + curl * 6
          if (pore > 0.287 && R() > 0.21) shade -= 23 * R()
          warm = late * 4 + ray * 3
        }
        rgb[i++] = shade + warm
        rgb[i++] = shade
        rgb[i++] = shade - warm
        rgb[i++] = 255
      }
    }
    c.putImageData(pixels, 0, 0)
  })
  map.wrapS = map.wrapT = T.RepeatWrapping
  if (floor) map.repeat.set(4.25, 3.04)
  if (fabric) map.repeat.set(2.25, 2.25)
  return map
}
const maps = new Map<string, T.Texture>()
export function surf(color: string, kind = 'linen', roughness = 0.85) {
  if (!maps.has(kind)) maps.set(kind, grain(kind))
  const map = maps.get(kind)!
  const wood = kind === 'wood' || kind === 'walnut'
  const mat = new T.MeshStandardMaterial({
    map,
    color,
    bumpMap: map,
    bumpScale: kind === 'floor' ? 0.009 : kind === 'linen' ? 0.008 : wood ? 0.004 : 0.0021,
    roughnessMap: kind === 'floor' || kind === 'linen' ? null : map,
    roughness: wood ? roughness * 1.19 : roughness,
  })
  if (kind !== 'floor') mat.userData.finish = kind
  return mat
}
import { home } from './residence'
const colors = home.palette
export const oak = surf(colors[1], 'wood', 0.54),
  walnut = surf(colors[2], 'walnut', 0.445),
  lightOak = surf('#edc28f', 'wood'),
  stone = surf(colors[6], 'stone', 0.36),
  steel = paint(0x363c3f, 0.34, 0.62),
  gold = paint(0xb49062, 0.33, 0.66),
  night = paint(0x272a2c, 0.52, 0.16),
  cloth = surf('#ece3d5'),
  linen = surf(colors[3]),
  sage = surf(colors[4]),
  terra = surf(colors[5]),
  glow = unlit(0xffedc7)
const contact = canvas(128, 128, (c) => {
  const a = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  a.addColorStop(0, 'rgba(27,15,8,1)')
  a.addColorStop(0.48, 'rgba(32,15,10,.7)')
  a.addColorStop(1, 'rgba(28,16,8,0)')
  c.fillStyle = a
  c.fillRect(0, 0, 128, 128)
})
const shades = new Map<number, T.MeshBasicMaterial>()
export function ao(p: T.Object3D, x: number, y: number, z: number, w: number, d: number, opacity = 0.46) {
  if (!shades.has(opacity))
    shades.set(
      opacity,
      new T.MeshBasicMaterial({
        map: contact,
        transparent: true,
        opacity,
        depthWrite: false,
        toneMapped: false,
      }),
    )
  const a = mesh(
    p,
    shades.get(opacity)!,
    geo('plane', () => new T.PlaneGeometry(1, 1)),
    x,
    y + 0.004,
    z,
    false,
  )
  a.rotation.x = -PI / 2
  a.scale.set(w, d, 1)
  return a
}
// Use the dimensions of each side to set texture scale. The shared input
// geometry is untouched, as only the per-batch copy receives new UVs.
function panelUV(g: T.BufferGeometry, size: number[], finish: string, m: T.Matrix4) {
  const uv = g.getAttribute('uv')
  const [width, height, depth] = size,
    wood = finish === 'wood' || finish === 'walnut'
  const x = m.elements[12],
    y = m.elements[13],
    z = m.elements[14]
  const scale = wood ? 1 / 0.83 : finish === 'linen' ? 1.37 : 0.63
  for (let i = 0; i < uv.count; i++) {
    const side = Math.floor((i * 3) / uv.count)
    const w = side === 0 ? depth : width,
      h = side === 1 ? depth : height
    const a = uv.getX(i) * w,
      b = uv.getY(i) * h
    const turn = wood && w > h * 1.4
    uv.setXY(
      i,
      (turn ? b : a) * scale + x * 0.63 + z * 0.31,
      (turn ? a : b) * (wood ? 0.45 : scale) + y * 0.37 + z * 0.22,
    )
  }
}
const seam = paint(0x927456, 0.86, 0)
export function piping(p: T.Group, x: number, y: number, z: number, w: number, d: number, r: number) {
  const points: T.Vector3[] = []
  for (let j = 0; j < 4; j++) {
    const a = (j * PI) / 2,
      cx = Math.sign(Math.cos(a + 0.7)) * (w / 2 - r),
      cz = Math.sign(Math.sin(a + 0.7)) * (d / 2 - r)
    for (let k = 0; k <= 5; k++)
      points.push(V(cx + Math.cos(a + (k * PI) / 10) * r, 0, cz + Math.sin(a + (k * PI) / 10) * r))
    const end = points[points.length - 1]
    points.push(V(j % 2 ? end.x : 0, 0, j % 2 ? 0 : end.z))
  }
  mesh(p, seam, new T.TubeGeometry(new T.CatmullRomCurve3(points, true), 84, 0.0032, 5, true), x, y, z, false)
}
// Only immutable pieces get merged. Moving parts retain their own transforms.
export function batch(root: T.Group) {
  root.updateWorldMatrix(true, true)
  const inverse = root.matrixWorld.clone().invert()
  const buckets = new Map<
    string,
    { mat: T.Material; shadow: boolean; parts: T.BufferGeometry[]; solids: Components }
  >()
  root.traverse((a) => {
    if (!(a instanceof T.Mesh)) return
    const m = a.material as T.Material
    const k = m.uuid + Number(a.castShadow)
    let set = buckets.get(k)
    if (!set) {
      set = { mat: m, shadow: a.castShadow, parts: [], solids: [] }
      buckets.set(k, set)
    }
    const g = a.geometry.index ? a.geometry.toNonIndexed() : a.geometry.clone()
    if (a.userData.size) panelUV(g, a.userData.size, m.userData.finish, a.matrixWorld)
    const local = new T.Matrix4().multiplyMatrices(inverse, a.matrixWorld)
    retain(a, local, set.solids)
    g.applyMatrix4(local)
    set.parts.push(g)
  })
  root.clear()
  for (const set of buckets.values()) {
    const b = mergeGeometries(set.parts)
    if (b) {
      remember(b, set.solids)
      const model = mesh(root, set.mat, b, 0, 0, 0, set.shadow)
      if (set.mat instanceof T.MeshStandardMaterial) model.receiveShadow = true
      model.matrixAutoUpdate = false
      model.updateMatrix()
    }
    set.parts.forEach((g) => g.dispose())
  }
}
export function textMap(str: string, color: string, bg: string, w = 512, h = 128) {
  return canvas(w, h, (c) => {
    c.fillStyle = bg
    c.fillRect(0, 0, w, h)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = color
    c.font = 'bold ' + Math.round(h * 0.55) + 'px Arial'
    c.fillText(str, w / 2, h * 0.53, w * 0.96)
  })
}
