import * as T from 'three'
import {
  type Mat,
  V,
  PI,
  box,
  rod,
  group,
  gold,
  night,
  oak,
  walnut,
  steel,
  lathe,
  linen,
  sage,
  cloth,
  terra,
  batch,
  link,
  ring,
  paint,
  clamp,
} from './form'

// A room is baked into static geometry. Keep articulated parts in the same
// coordinate system without including them in that bake.
export function world(p: T.Object3D) {
  let scene = p
  while (scene.parent) scene = scene.parent
  if (!(scene instanceof T.Scene)) throw Error('Missing residence')
  return scene
}
export function mount(p: T.Object3D, x = 0, y = 0, z = 0, rotation = 0) {
  const g = group(p, x, y, z, rotation)
  world(p).attach(g)
  return g
}
type Stock = 'linen' | 'clothes' | 'books' | 'dishes' | 'jars' | 'shoes' | 'bath' | 'pipe' | 'oven'
type Options = {
  limit?: number
  columns?: number
  rows?: number
  front?: Mat
  stock?: Stock
  drawer?: boolean
  fluted?: boolean
  reverse?: boolean
  glass?: boolean
  angle?: number
  alternate?: Mat
}
const ceramic = paint(0xe7deca, 0.28),
  porcelain = paint(0xc4cfcb, 0.32)
const smoked = new T.MeshStandardMaterial({
  color: 0x9bb6bd,
  transparent: true,
  opacity: 0.16,
  depthWrite: false,
  roughness: 0.12,
  side: T.DoubleSide,
})

export type Leaf = {
  id: number
  name: string
  pivot: T.Group
  inside: T.Group
  tray?: T.Group
  center: T.Vector3
  normal: T.Vector3
  width: number
  height: number
  travel: number
  side: number
  open: boolean
  fraction: number
  drawer: boolean
}
const registry = new WeakMap<T.Scene, Leaf[]>()

// Interior details are only drawn while the compartment is exposed.
function stock(g: T.Group, kind: Stock, w: number, h: number, d: number, seed: number) {
  const tones = [cloth, linen, sage, terra],
    t = tones[seed % 4]
  if (kind === 'clothes') {
    const y = h - 0.115
    link(g, gold, V(-w / 2, y, 0), V(w / 2, y, 0), 0.012)
    for (let i = -1; i <= 1; i++) {
      const a = group(g, i * w * 0.27, 0, 0, PI / 2 - 0.16)
      ring(a, gold, 0, y, 0, 0.026, 0.003).rotation.x = 0
      const m = tones[(seed + i + 4) % 4]
      for (const s of [-1, 1]) {
        link(a, oak, V(0, y - 0.029, 0), V(s * d * 0.4, y - 0.125, 0), 0.013)
        box(a, m, s * d * 0.379, y - 0.348, 0, d * 0.187, 0.483, 0.097, 0.038).rotation.z = s * 0.115
      }
      box(a, m, 0, y - 0.538, 0, d * 0.689, 0.862, 0.105, 0.043)
      box(a, m, 0, y - 0.124, 0, 0.121, 0.071, 0.124, 0.02)
      box(a, t, 0, y - 0.543, 0.054, 0.012, 0.813, 0.003)
    }
  } else if (kind === 'dishes') {
    const count = w > 0.44 ? 2 : 1
    for (let j = 0; j < count; j++) {
      const x = ((j - (count - 1) / 2) * w) / count,
        r = Math.min((w / count) * 0.43, d * 0.426, 0.137)
      for (let i = 0; i < 4; i++) {
        const y = 0.012 + i * 0.028
        rod(g, j ? porcelain : ceramic, x, y, 0, r * 0.74, 0.024, r, 32)
        ring(g, j ? ceramic : gold, x, y + 0.012, 0, r - 0.002, 0.002)
      }
      lathe(g, j ? porcelain : ceramic, x, 0.108, 0, [
        [0, 0],
        [r * 0.36, 0],
        [r * 0.36, 0.009],
        [r * 0.65, 0.036],
        [r * 0.76, 0.069],
        [r * 0.7, 0.069],
        [r * 0.596, 0.041],
        [r * 0.31, 0.017],
        [0, 0.017],
      ])
      ring(g, gold, x, 0.177, 0, r * 0.73, 0.0016)
    }
  } else if (kind === 'jars' || kind === 'bath') {
    const count = Math.max(2, Math.floor(w / 0.145))
    for (let j = 0; j < count; j++) {
      const x = ((j + 0.5) / count - 0.5) * w,
        r = Math.min(0.061, d * 0.37, (w / count) * 0.415),
        y = Math.min(h * 0.68, 0.123 + 0.032 * ((seed + j) % 3))
      const m = [ceramic, porcelain, 0x956549][(j + seed) % 3]
      rod(g, m, x, y / 2, 0, r, y, r, 18)
      rod(g, m, x, y + 0.009, 0, r, 0.018, r * 0.64, 18)
      rod(g, kind === 'bath' ? gold : walnut, x, y + 0.029, 0, r * (kind === 'bath' ? 0.52 : 0.96), 0.024)
      box(g, cloth, x, y * 0.53, r, r * 1.07, y * 0.46, 0.002)
      box(g, steel, x, y * 0.59, r + 0.002, r * 0.73, 0.004, 0.002)
    }
  } else if (kind === 'shoes') {
    for (const s of [-1, 1]) {
      const a = group(g, s * 0.096, 0, 0, s * 0.08)
      box(a, ceramic, 0, 0.016, 0, 0.143, 0.029, 0.272, 0.014)
      box(a, t, 0, 0.056, 0.047, 0.14, 0.079, 0.17, 0.038)
      box(a, t, 0, 0.065, -0.074, 0.136, 0.094, 0.12, 0.025)
      box(a, walnut, 0, 0.112, -0.071, 0.095, 0.004, 0.097)
      for (let j = 0; j < 3; j++) box(a, cloth, 0, 0.096, j * 0.022, 0.085, 0.006, 0.008)
    }
  } else if (kind === 'books') {
    const count = Math.min(3, Math.floor(h / 0.043))
    for (let i = 0; i < count; i++) {
      const a = group(g, 0, 0.02 + 0.043 * i, 0, i * 0.036)
      box(a, tones[(seed + i) % 4], 0, 0, 0, w * 0.63, 0.041, d * 0.68)
      box(a, ceramic, 0, 0, d * 0.339, w * 0.61, 0.03, 0.004)
    }
  } else {
    for (let j = 0; j < Math.min(4, Math.floor(h / 0.054)); j++) {
      const m = tones[(j + seed) % 4]
      box(g, m, 0, 0.027 + 0.054 * j, 0, w * 0.78, 0.054, d * 0.78, 0.021)
      box(g, cloth, w * 0.219, 0.026 + 0.054 * j, d * 0.389, 0.032, 0.021, 0.003)
    }
  }
}

// +Z is the finished face. The hinge lies on the outer corner of the
// panel, so the full thickness clears the adjacent stile at 90 degrees.
export function cabinet(
  p: T.Object3D,
  name: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  opt: Options = {},
) {
  const { columns = 1, rows = 1, stock: kind = 'dishes', drawer = false, glass = false } = opt
  const scene = world(p),
    list = registry.get(scene) ?? []
  registry.set(scene, list)
  const base = group(p, x, y, z, opt.angle),
    cw = w / columns,
    ch = h / rows,
    face = d / 2
  const front = opt.front ?? oak
  if (!glass) {
    box(base, walnut, 0, 0, -face + 0.009, w, h, 0.018)
    for (let i = 0; i <= columns; i++)
      box(base, oak, (i / columns - 0.5) * (w - 0.019), 0, -0.003, 0.019, h, d - 0.042)
    for (let j = 0; j <= rows; j++)
      box(base, oak, 0, (j / rows - 0.5) * (h - 0.02), -0.004, w - 0.004, 0.02, d - 0.041)
  }
  for (let col = 0; col < columns; col++)
    for (let row = 0; row < rows; row++) {
      const u = (col + 0.5 - columns / 2) * cw,
        v = (row + 0.5 - rows / 2) * ch
      const sign = drawer ? 0 : (col % 2 === 0) !== !!opt.reverse ? -1 : 1
      const width = cw - 0.006,
        height = ch - 0.006
      const origin = mount(base, u, v, face)
      const pivot = group(origin, (sign * width) / 2)
      const door = group(pivot, (-sign * width) / 2)
      const inside = group(origin, 0, -ch / 2 + 0.022, -face)
      const id = list.length
      const leaf: Leaf = {
        id,
        name,
        pivot,
        inside,
        center: origin.position.clone(),
        normal: V(0, 0, 1).applyQuaternion(origin.quaternion),
        side: sign,
        width,
        height,
        travel: drawer ? Math.min(opt.limit ?? 0.365, d * 0.72) : width,
        open: false,
        fraction: 0,
        drawer,
      }
      list.push(leaf)
      pivot.userData.leaf = id
      pivot.userData.component = name + (drawer ? '抽屉' : '柜门')
      inside.userData.component = name + '内件'
      inside.userData.articulated = drawer
      if (glass) {
        box(door, smoked, 0, 0, -0.006, width - 0.016, height - 0.016, 0.009, 0, false)
        for (const s of [-1, 1]) {
          box(door, gold, s * (width / 2 - 0.006), 0, -0.008, 0.012, height, 0.016)
          box(door, gold, 0, s * (height / 2 - 0.006), -0.008, width, 0.012, 0.016)
        }
      } else {
        box(door, col % 2 && opt.alternate ? opt.alternate : front, 0, 0, -0.012, width, height, 0.024, 0.005)
        if (opt.fluted) {
          const n = Math.round(width / 0.042)
          for (let i = 0; i < n; i++)
            box(
              door,
              walnut,
              ((i + 0.5) / n - 0.5) * width,
              0,
              0.004,
              (width / n) * 0.78,
              height - 0.012,
              0.012,
              0.004,
            )
        }
      }
      const vertical = height > 0.55 && !drawer
      const handle = group(
        door,
        vertical ? -sign * (width / 2 - 0.052) : 0,
        height > 2 ? -0.167 : vertical ? 0 : height * 0.193,
        opt.fluted ? 0.016 : 0,
      )
      const length = vertical ? Math.min(0.517, height * 0.34) : Math.min(width * 0.42, 0.32)
      if (vertical) handle.rotation.z = PI / 2
      box(handle, gold, 0, 0, 0.031, length, 0.014, 0.017, 0.005)
      for (const s of [-1, 1]) {
        box(handle, gold, s * (length / 2 - 0.021), 0, 0.013, 0.016, 0.014, 0.031)
        if (!drawer) {
          box(door, steel, sign * (width * 0.5 - 0.032), s * height * 0.363, -0.028, 0.045, 0.035, 0.008)
          rod(door, gold, sign * (width * 0.5 - 0.008), s * height * 0.363, -0.025, 0.008, 0.057, 0.008, 12)
        }
      }
      batch(pivot)
      if (!glass) {
        const iw = cw - 0.056,
          ih = ch - 0.045,
          depth = d - 0.068
        if (drawer) {
          const tray = (leaf.tray = inside)
          box(tray, walnut, 0, 0.011, 0, iw, 0.019, depth)
          for (const s of [-1, 1]) {
            box(tray, oak, s * (iw / 2 - 0.008), ih * 0.34, 0, 0.016, ih * 0.68, depth)
            box(tray, steel, (s * iw) / 2, ih * 0.17, 0, 0.009, 0.021, depth - 0.024)
          }
          box(tray, oak, 0, ih * 0.34, -depth / 2 + 0.009, iw, 0.68 * ih, 0.018)
          stock(group(tray, 0, 0.021), kind, iw - 0.036, ih - 0.034, depth - 0.021, id)
        } else if (kind === 'pipe') {
          const pipeX = -4.791 - leaf.center.x
          if (pipeX < 0) {
            const offset = Math.max(pipeX, -iw / 2 + 0.055)
            rod(inside, steel, offset, 0.48, 0, 0.028, 0.391)
            link(inside, steel, V(offset, 0.295, 0), V(offset, 0.295, -depth * 0.5), 0.027)
            for (const y of [0.298, 0.556, 0.638]) rod(inside, gold, offset, y, 0, 0.036, 0.021)
          } else stock(inside, 'jars', iw, 0.29, depth, id)
        } else if (kind === 'oven') {
          for (let j = 0; j < 3; j++)
            for (let i = -4; i <= 4; i++)
              box(inside, steel, (i * iw) / 10, 0.151 + j * 0.21, 0, 0.007, 0.009, depth)
        } else if (kind === 'clothes') {
          for (const a of [0.41, ih - 0.4]) box(inside, oak, 0, a, 0, cw - 0.021, 0.019, depth)
          stock(inside, 'linen', iw, 0.37, depth, id)
          stock(group(inside, 0, 0.42), kind, iw, ih - 0.831, depth, id)
          stock(group(inside, 0, ih - 0.39), 'linen', iw, 0.36, depth, id + 2)
        } else {
          const n = Math.max(1, Math.floor(ih / 0.298))
          for (let j = 0; j < n; j++) {
            const a = (ih * j) / n
            if (j) box(inside, oak, 0, a - 0.01, 0, cw - 0.021, 0.02, depth)
            stock(
              group(inside, 0, a),
              kind === 'dishes' && j % 2 ? 'jars' : kind,
              iw,
              ih / n - 0.02,
              depth,
              id + j,
            )
          }
        }
        batch(inside)
      }
      inside.visible = false
    }
}

export function storage(scene: T.Scene) {
  const leaves = registry.get(scene) ?? []
  // One static draw per finish during ordinary navigation and RGB-D captures.
  const closed = group(scene)
  for (const leaf of leaves) {
    const copy = leaf.pivot.clone()
    leaf.pivot.updateWorldMatrix(true, false)
    leaf.pivot.matrixWorld.decompose(copy.position, copy.quaternion, copy.scale)
    closed.add(copy)
    leaf.pivot.visible = false
  }
  batch(closed)
  for (const part of closed.children) part.userData.facades = true
  function hit(point: T.Vector3) {
    return leaves.find((l) => {
      const v = point.clone().sub(l.center),
        n = l.normal
      return (
        Math.abs(v.dot(n)) < 0.068 &&
        Math.abs(v.y) <= l.height / 2 + 0.001 &&
        Math.abs(v.x * n.z - v.z * n.x) <= l.width / 2 + 0.001
      )
    })
  }
  function step(dt: number) {
    let moving = false,
      active = false
    for (const l of leaves) {
      if (l.fraction === Number(l.open)) {
        active ||= l.open
        continue
      }
      l.fraction = clamp(l.fraction + (l.open ? 1 : -1) * dt * (l.drawer ? 2.55 : 1.96), 0, 1)
      const u = l.fraction * l.fraction * (3 - 2 * l.fraction)
      active ||= u > 0
      moving ||= l.fraction !== Number(l.open)
      l.inside.visible = u > 0
      if (l.tray) {
        l.tray.position.z += l.travel * u - l.pivot.position.z
        l.pivot.position.z = l.travel * u
      } else l.pivot.rotation.y = l.side * u * PI * 0.488
    }
    if (closed.visible === active) {
      closed.visible = !active
      for (const l of leaves) l.pivot.visible = active
    }
    return moving
  }
  function view(id: number) {
    const l = leaves[id]
    const n = l?.normal ?? V(0, 0, 1),
      target = l?.center.clone() ?? V(-3.821, 0.662, -4.217)
    const drawer = !l || l.drawer
    const tight = l && l.name === '餐边柜' && l.drawer
    const depth =
      l?.name === '胡桃木展示柜'
        ? 0.429
        : tight
          ? 0.458
          : drawer
            ? l?.name === '岛台东柜'
              ? 0.547
              : 0.659
            : l.height > 1.7
              ? 1.32
              : l.height < 0.85
                ? 0.709
                : Math.max(0.746, l.width + 0.29)
    const eye = target.clone().addScaledVector(n, depth)
    if (drawer) {
      eye.y += tight ? 0.326 : l?.name === '岛台东柜' ? 0.31 : 0.472
      target.addScaledVector(n, 0.114)
    } else {
      eye.y += l.height > 1.7 ? 0.025 : 0.117
      eye.addScaledVector(V(n.z, 0, -n.x), -l.side * 0.125)
    }
    if (l?.name === '胡桃木展示柜') {
      eye.addScaledVector(V(n.z, 0, -n.x), l.side * 0.105)
      return { eye, target, fov: 75 }
    }
    return { eye, target, fov: l && l.height > 1.7 ? 86 : 65 }
  }
  function shut() {
    for (const l of leaves) l.open = false
  }
  function restore(open: unknown) {
    for (const l of leaves) l.open = Array.isArray(open) && open.includes(l.id)
    step(1)
  }
  return { leaves, hit, step, shut, restore, view }
}
