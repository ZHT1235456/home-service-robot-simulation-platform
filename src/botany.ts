import * as T from 'three'
import { V, PI, rng, canvas, mesh, group, link, lathe, rod, ring, paint, gold, stone, ao } from './form'
import { home } from './residence'

export type Species = 'fig' | 'bird' | 'monstera' | 'olive' | 'maple' | 'fern' | 'herb'
type Random = () => number
const bark = paint(0x72543c, 0.92, 0)
const stalk = paint(0x55713a, 0.75, 0)
const jade = paint(0x779998, 0.28, 0.03)
const clay = paint(0xb46846, 0.83, 0.02)
const chalk = paint(0xe6ddc7, 0.82, 0.01)
const coal = paint(0x484339, 0.67, 0.06)
const up = V(0, 1, 0)
const radial = (a: number) => V(Math.cos(a), 0, Math.sin(a))

// Procedural venation. Broad leaves have a pale midrib, smaller branches
// retain the same mesh topology with a plainer, lighter material.
function veins(parallel: boolean) {
  const r = rng(481)
  const tex = canvas(384, 768, (c) => {
    const shade = c.createLinearGradient(0, 0, 384, 0)
    for (const [x, t] of [
      [0, 204],
      [0.23, 238],
      [0.46, 209],
      [0.5, 185],
      [0.57, 233],
      [0.81, 240],
      [1, 207],
    ]) {
      shade.addColorStop(x, 'rgb(' + t + ',' + t + ',' + t + ')')
    }
    c.fillStyle = shade
    c.fillRect(0, 0, 384, 768)
    c.lineCap = 'round'
    for (let s of [-1, 1]) {
      for (let i = 0; i < 118; i++) {
        const y = 785 - i * 6.53 + r() * 3
        const delta = parallel ? 89 : 127
        c.strokeStyle = i % 10 === 0 ? 'rgba(255,255,240,.56)' : 'rgba(117,133,91,.16)'
        c.lineWidth = i % 10 === 0 ? (parallel ? 1.46 : 2.45) : 0.72
        c.beginPath()
        c.moveTo(192, y)
        c.bezierCurveTo(
          192 + s * 70,
          y - delta * 0.23,
          192 + s * 118,
          y - delta * 0.36,
          192 + s * 202,
          y - delta,
        )
        c.stroke()
      }
    }
    for (let i = 0; i < 6100; i++) {
      c.fillStyle = i % 2 ? 'rgba(50,76,26,.055)' : 'rgba(253,255,240,.12)'
      c.fillRect(r() * 384, r() * 768, 1 + r() * 2, 1 + r() * 2)
    }
    c.fillStyle = '#fffdd0'
    c.beginPath()
    c.moveTo(186, 768)
    c.lineTo(192, 3)
    c.lineTo(198, 768)
    c.fill()
  })
  return new T.MeshStandardMaterial({
    map: tex,
    vertexColors: true,
    side: T.DoubleSide,
    roughness: 0.5,
    metalness: 0,
  })
}
const broad = veins(false),
  striate = veins(true)
const fine = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.69 })
const shades = {
  fig: [0x385e31, 0x587e37, 0x466838, 0x769344, 0x354d29],
  monstera: [0x24634a, 0x34814e, 0x25573c, 0x548b44],
  bird: [0x337257, 0x709852, 0x365f47, 0x5f9549, 0x729859],
  herb: [0x4e7f3f, 0x7e9a4b, 0x557437, 0x88a653],
  olive: [0x54653e, 0x7d8956, 0x6d8653, 0x8e9c65, 0xa4ab79],
  maple: [0x963926, 0xcd5529, 0xdd7436, 0xb23e22, 0xe99242],
  fern: [0x366032, 0x6b953a, 0x739d4a, 0x527733],
}

// One indexed buffer per crown. Distances follow the curved midrib; the
// transverse cross-section rolls and cups independently towards the tip.
class Blades {
  pos: number[] = []
  uv: number[] = []
  colors: number[] = []
  bounds: T.Box3[] = []
  idx: number[] = []
  constructor(
    readonly species: Species,
    readonly random: Random,
  ) {}
  color() {
    const colors = shades[this.species]
    return colors[Math.floor(this.random() * colors.length)]
  }
  add(
    origin: T.Vector3,
    az: number,
    len: number,
    w: number,
    pitch: number,
    bend: number,
    tint = this.color(),
    roll = (this.random() - 0.5) * 1.18,
  ) {
    const type = this.species
    const small = type === 'olive' || type === 'maple' || type === 'fern'
    const rows = small ? 4 : type === 'monstera' ? 38 : type === 'herb' ? 9 : 22
    const sides = small ? 2 : type === 'herb' ? 4 : 8
    const color = new T.Color(tint)
    const base = this.pos.length / 3
    const phase = this.random() * PI * 2
    const heading = radial(az),
      side = radial(az + PI / 2)
    let center = origin.clone()
    const rib = new T.Vector3(),
      transverse = new T.Vector3()
    const notch = type === 'bird' && this.random() < 0.67 ? 9 + Math.floor(9 * this.random()) : -1
    for (let i = 0; i <= rows; i++) {
      const u = i / rows,
        theta = pitch - u * bend
      if (i) {
        const mid = theta + (bend / rows) * 0.5
        center
          .addScaledVector(heading, (len / rows) * Math.cos(mid))
          .addScaledVector(up, (len / rows) * Math.sin(mid))
      }
      const twist = roll * (0.19 + 0.81 * u) + Math.sin(phase + 4 * u) * 0.14
      rib.copy(up).multiplyScalar(Math.cos(theta)).addScaledVector(heading, -Math.sin(theta))
      transverse.copy(side).multiplyScalar(Math.cos(twist)).addScaledVector(rib, Math.sin(twist))
      rib.multiplyScalar(Math.cos(twist)).addScaledVector(side, -Math.sin(twist))
      let envelope = Math.pow(Math.max(0.0001, Math.sin(PI * u)), small ? 0.76 : 0.63)
      if (type === 'fig') envelope *= 0.94 - 0.22 * Math.sin(PI * 3.28 * u + 3.85) + 0.29 * u
      if (type === 'monstera')
        envelope = Math.pow(Math.max(0.0001, Math.sin(PI * Math.pow(u, 0.633))), 0.56) * (1.16 - 0.36 * u)
      if (type === 'bird') envelope *= 0.795 + 0.27 * u
      for (let j = 0; j <= sides; j++) {
        const v = (j / sides) * 2 - 1,
          e = Math.abs(v)
        let width = envelope * (1 + (0.046 * Math.sin(13 * u + phase + v) + 0.027 * Math.sin(27 * u + v)) * e)
        if (type === 'monstera' && i > 7 && i < 34) {
          const slit = (i + (v < 0 ? 2 : 0)) % 5
          if (slit === 0) width *= 0.26 + 0.26 * u
          if (slit === 1) width *= 0.79
        }
        if (i === notch && v > 0) width *= 0.31
        const a = width * w
        const curl = (0.21 * e - 0.37 * e * e * e + 0.085 * Math.sin(23 * u + phase + v) * e * e) * a
        const sweep = (type === 'monstera' ? 0.48 * u - 0.25 : 0.052) * e * e * a
        this.pos.push(
          center.x + transverse.x * v * a + rib.x * curl + heading.x * sweep,
          center.y + transverse.y * v * a + rib.y * curl,
          center.z + transverse.z * v * a + rib.z * curl + heading.z * sweep,
        )
        const f = (0.66 + 0.51 * u + 0.17 * e + 0.1 * v) * (j === sides / 2 ? 1.24 : 1)
        this.colors.push(color.r * f, color.g * f, color.b * f)
        this.uv.push(j / sides, u)
        if (i && j) {
          if (
            type === 'monstera' &&
            ((j === 3 && (i === 10 || i === 15 || i === 20)) || (j === 6 && (i === 13 || i === 18)))
          )
            continue
          const d = base + i * (sides + 1) + j,
            b = d - sides - 1
          this.idx.push(b - 1, b, d - 1, b, d, d - 1)
        }
      }
    }
    // Bound each leaf independently so gaps in a canopy stay traversable.
    const stride = Math.max(1, Math.ceil(rows / Math.ceil(len / 0.13)))
    for (let row = 0; row < rows; row += stride) {
      const box = new T.Box3(),
        pt = new T.Vector3()
      for (let j = base + row * (sides + 1); j < base + (Math.min(row + stride, rows) + 1) * (sides + 1); j++)
        box.expandByPoint(pt.fromArray(this.pos, j * 3))
      this.bounds.push(box.expandByScalar(0.0004))
    }
  }
  finish(p: T.Group) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    geo.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    geo.setIndex(this.idx)
    geo.userData.sections = this.bounds
    geo.computeVertexNormals()
    mesh(
      p,
      this.species === 'bird' ? striate : ['maple', 'olive', 'fern'].includes(this.species) ? fine : broad,
      geo,
      0,
      0,
      0,
    )
  }
}

function container(p: T.Group, s: Species, r: Random) {
  const m =
    s === 'bird' ? jade : s === 'olive' ? stone : s === 'monstera' ? clay : s === 'fern' ? coal : chalk
  const round = s === 'olive' || s === 'fern'
  lathe(
    p,
    m,
    0,
    0,
    0,
    round
      ? [
          [0, 0],
          [0.133, 0],
          [0.156, 0.021],
          [0.202, 0.065],
          [0.241, 0.135],
          [0.251, 0.233],
          [0.235, 0.338],
          [0.194, 0.405],
          [0.182, 0.411],
          [0.166, 0.41],
          [0.166, 0.375],
        ]
      : [
          [0, 0],
          [0.148, 0],
          [0.15, 0.02],
          [0.18, 0.029],
          [0.191, 0.066],
          [0.219, 0.38],
          [0.222, 0.4],
          [0.218, 0.416],
          [0.2, 0.416],
          [0.196, 0.397],
          [0.188, 0.355],
        ],
  )
  if (!round) {
    if (s === 'fig' || s === 'bird') {
      for (let i = 0; i < 48; i++) {
        const d = radial((i * PI) / 24)
        link(
          p,
          m,
          d.clone().multiplyScalar(0.19).setY(0.069),
          d.multiplyScalar(0.217).setY(0.379),
          0.004,
          0.005,
        )
      }
    }
    ring(p, s === 'monstera' ? m : gold, 0, 0.042, 0, 0.185, 0.005)
    ring(p, m, 0, 0.403, 0, 0.215, 0.009)
  } else
    for (let j = 0; j < 4; j++) ring(p, m, 0, 0.204 + j * 0.016, 0, 0.25 - Math.abs(j - 2) * 0.0016, 0.003)
  rod(p, 0x39291b, 0, 0.38, 0, round ? 0.173 : 0.195, 0.016)
  ao(p, 0, 0.002, 0, 0.866, 0.866)
  const gravel = [0x89684a, 0x796452, 0x462d20, 0xc4ab87]
  for (let i = 0; i < 46; i++) {
    const q = radial(i * 2.4).multiplyScalar(Math.sqrt(r()) * (round ? 0.146 : 0.17))
    const radius = 0.009 + r() * 0.014
    const b = mesh(p, gravel[i % 4], pebble, q.x, 0.389, q.z)
    b.scale.set(radius, radius * 0.44, radius * 0.75)
    b.rotation.y = r() * PI
  }
}
const pebble = new T.IcosahedronGeometry(1, 0)

function tropical(p: T.Group, leaves: Blades) {
  const r = leaves.random
  const upright = leaves.species === 'bird',
    split = leaves.species === 'monstera'
  const height = upright ? 1.229 : split ? 0.947 : 0.56
  const count = upright ? 16 : split ? 17 : 23
  for (let i = 0; i < count; i++) {
    const angle = i * 2.398 + r() * 0.3
    const f = i / (count - 1),
      dir = radial(angle)
    const start = dir
      .clone()
      .multiplyScalar(0.092 * (1 - f * 0.65))
      .setY(0.38)
    const elbow = dir
      .clone()
      .multiplyScalar(0.093 + (1 - f) * 0.068)
      .setY(0.45 + height * 0.286)
    const base = dir
      .multiplyScalar(0.038 + (1 - f) * 0.252 + r() * 0.073)
      .setY(0.39 + height * (0.39 + 0.61 * f + r() * 0.076))
    link(p, stalk, start, elbow, 0.016, 0.011)
    link(p, stalk, elbow, base, 0.011, 0.005)
    const size = 0.82 + r() * 0.32
    if (upright) leaves.add(base, angle, 0.769 * size, 0.138 * size, 0.53 + f * 0.92, 0.95 - 0.68 * f)
    else if (split) leaves.add(base, angle, 0.494 * size, 0.206 * size, 0.23 + f * 0.91, 1.193)
    else leaves.add(base, angle, 0.241 * size, 0.114 * size, 0.285 + f * 1.04, 1.13)
  }
}
function ficus(p: T.Group, leaves: Blades) {
  const r = leaves.random
  const root = V(0, 0.37, 0),
    fork = V(0.042, 0.786, -0.038)
  link(p, bark, root, fork, 0.035, 0.024)
  for (let j = 0; j < 4; j++) {
    const a = j * 2.4,
      D = radial(a)
    let prev = fork
    const end = [1.55, 1.912, 1.224, 1.664][j]
    for (let k = 0; k < 8; k++) {
      const u = (k + 1) / 8
      const joint = D.clone()
        .multiplyScalar((j === 1 ? 0.145 : 0.309) * Math.sin(1.72 * u))
        .add(fork)
      joint.y += u * (end - fork.y)
      joint.x += 0.023 * Math.sin(9 * u)
      link(p, bark, prev, joint, 0.02 - 0.013 * u, 0.018 - 0.013 * u)
      prev = joint
      if (k < 1 || (j === 1 && k < 3)) continue
      const az = a + 2.4 * k + r() * 0.2
      const base = joint.clone().addScaledVector(radial(az), 0.079).addScaledVector(up, 0.042)
      link(p, stalk, joint, base, 0.005, 0.003)
      const size = 0.824 + r() * 0.382
      leaves.add(base, az, 0.347 * size, 0.126 * size, 0.239 + r() * 0.672 + 0.236 * u, 0.71 + r() * 0.81)
    }
  }
}
function fern(p: T.Group, leaves: Blades, bed: boolean) {
  for (let j = 0; j < 16; j++) {
    const dir = j * 2.399,
      d = radial(dir)
    let prev = V(0, bed ? 0 : 0.38, 0)
    const rise = 1 + j * 0.038
    for (let i = 0; i < 10; i++) {
      const t = i / 10,
        a = rise - t * 1.782
      const q = prev
        .clone()
        .addScaledVector(d, 0.094 * Math.cos(a))
        .addScaledVector(up, 0.094 * Math.sin(a))
      link(p, stalk, prev, q, 0.005 - t * 0.003, 0.004 - t * 0.003)
      if (i > 0)
        for (const sign of [-1, 1]) {
          const len = 0.206 * Math.sin(t * PI) ** 0.56 + 0.033
          leaves.add(q, dir + sign * (1.177 - 0.617 * t), len, len * 0.137, a * 0.35 + 0.086, 0.455)
        }
      prev = q
    }
  }
}

function tree(p: T.Group, leaves: Blades, bed: boolean) {
  const r = leaves.random,
    maple = leaves.species === 'maple'
  const root = V(0, bed ? -0.05 : 0.365, 0),
    trunk = V(-0.081, 0.724, 0.049),
    fork = V(0.037, 0.976, 0.069)
  link(p, bark, root, trunk, 0.054, 0.038)
  link(p, bark, trunk, fork, 0.039, 0.031)
  for (let i = 0; i < 9; i++) {
    const a = i * 2.397,
      d = radial(a)
    const branch = i === 0 ? trunk : fork
    const joint = branch
      .clone()
      .addScaledVector(d, 0.192 + r() * 0.133)
      .setY(0.977 + i * 0.079)
    const end = joint
      .clone()
      .addScaledVector(radial(a + 0.37), 0.14 + r() * 0.131)
      .setY(joint.y + 0.213 + r() * 0.211)
    link(p, bark, branch, joint, 0.022, 0.014)
    link(p, bark, joint, end, 0.015, 0.007)
    for (let j = 0; j < 9; j++) {
      const base = joint.clone().lerp(end, 0.053 + j * 0.117)
      const az = a + j * 2.443
      const tip = base
        .clone()
        .addScaledVector(radial(az), 0.147 + r() * 0.148)
        .addScaledVector(up, 0.047 + r() * 0.211)
      const middle = base.clone().lerp(tip, 0.48).addScaledVector(up, 0.047)
      link(p, bark, base, middle, 0.007, 0.004)
      link(p, bark, middle, tip, 0.004, 0.0016)
      for (let k = 0; k < 8; k++) {
        const m = k / 7
        const node = m < 0.5 ? base.clone().lerp(middle, 2 * m) : middle.clone().lerp(tip, m * 2 - 1)
        const angle = az + k * 2.41
        const tint = leaves.color()
        if (maple) {
          const length = 0.081 + r() * 0.064
          for (let n = -2; n <= 2; n++) {
            leaves.add(
              node,
              angle + n * 0.435,
              length * (1 - 0.116 * Math.abs(n)),
              length * 0.18,
              0.169 - 0.17 * n + (r() - 0.5) * 1.06,
              0.739,
              tint,
              n * 0.123,
            )
          }
        } else {
          for (const side of [-1, 1])
            leaves.add(
              node,
              angle + side * 0.924,
              0.113 + r() * 0.106,
              0.019 + r() * 0.011,
              0.172 + r() * 0.795,
              0.761,
              tint,
            )
        }
      }
    }
  }
}

export function plant(p: T.Object3D, x: number, y: number, z: number, s = 1, species?: Species, bed = false) {
  const kind =
    species ?? (s < 0.41 ? 'herb' : s < 0.61 ? 'fern' : s < 0.7 ? 'monstera' : s > 1 ? 'olive' : 'fig')
  const g = group(p, x, y, z)
  g.scale.setScalar(s)
  if (bed) g.scale.x *= 0.467
  if (kind === 'olive') g.scale.z *= 0.65
  const r = rng(Math.round(2557 * x + 539 * z + 29 * home.right))
  const leaves = new Blades(kind, r)
  if (!bed) container(g, kind, r)
  if (kind === 'fig') ficus(g, leaves)
  else if (kind === 'olive' || kind === 'maple') tree(g, leaves, bed)
  else if (kind === 'fern') fern(g, leaves, bed)
  else tropical(g, leaves)
  leaves.finish(g)
}
