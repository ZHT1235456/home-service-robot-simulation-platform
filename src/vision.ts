import * as T from 'three'
import { V, clamp } from './form'
import { itemSpec, Kind, kinds } from './objects'
import { Stage } from './stage'

import model from './vision-model.json'

// Evaluate the trained multilayer classifier for the quantized sensor gamut once.
// 5-bit RGB lookup keeps inference in the camera pass independent of frame size.
export function buildClassifier() {
  const table = new Int8Array(32768).fill(-1)
  const layers = model.layers.map((layer) => ({
    bias: new Float32Array(layer.bias),
    w: layer.weights.map((row) => new Float32Array(row)),
    out: new Float32Array(layer.bias.length),
  }))
  const input = new Float32Array(3)
  for (let i = 0; i < table.length; i++) {
    input[0] = ((i >> 10) * 8 + 4) / 127.5 - 1
    input[1] = (((i >> 5) & 31) * 8 + 4) / 127.5 - 1
    input[2] = ((i & 31) * 8 + 4) / 127.5 - 1
    let a = input
    for (const l of layers) {
      const last = l === layers[layers.length - 1]
      l.out.set(l.bias)
      for (let j = 0; j < a.length; j++) {
        if (!a[j]) continue
        const row = l.w[j]
        for (let k = 0; k < row.length; k++) l.out[k] += a[j] * row[k]
      }
      if (!last) for (let j = 0; j < l.out.length; j++) l.out[j] = Math.max(0, l.out[j])
      a = l.out
    }
    let top = 0
    for (let k = 1; k < a.length; k++) if (a[k] > a[top]) top = k
    if (!top) continue
    let denom = 0
    for (let k = 0; k < a.length; k++) denom += Math.exp(a[k] - a[top])
    if (1 / denom > 0.943) table[i] = kinds.indexOf(model.outputs[top] as Kind)
  }
  return table
}
export type Sight = { p: T.Vector3; time: number; pixels: number }
export class Vision {
  w = 640
  h = 480
  cam = new T.PerspectiveCamera(68, 4 / 3, 0.047, 12)
  rt = new T.WebGLRenderTarget(this.w, this.h)
  depth = new T.WebGLRenderTarget(this.w, this.h)
  pass = new T.Scene()
  ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  rgb = new Uint8Array(this.w * this.h * 4)
  range = new Uint8Array(this.rgb.length)
  net = buildClassifier()
  seen = new Map<Kind, Sight>()
  memory = new Map<Kind, Sight>()
  occupancy = new Map<number, { x: number; z: number; t: number }>()
  frames = 0
  time = 0
  cost = 0
  near = 10
  lastHeading = 0
  carried?: T.Object3D
  constructor(public s: Stage) {
    this.rt.texture.colorSpace = T.SRGBColorSpace
    this.rt.depthTexture = new T.DepthTexture(this.w, this.h, T.UnsignedIntType)
    const mat = new T.ShaderMaterial({
      uniforms: {
        depthMap: { value: this.rt.depthTexture },
        n: { value: this.cam.near },
        f: { value: this.cam.far },
      },
      vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:
        'uniform sampler2D depthMap;uniform float n;uniform float f; varying vec2 u; void main(){float z=texture2D(depthMap,u).x;float mm=floor(1000.*n*f/(f-z*(f-n))+.5);gl_FragColor=vec4(floor(mm/256.)/255.,mod(mm,256.)/255.,0.,1.);}',
    })
    this.pass.add(new T.Mesh(new T.PlaneGeometry(2, 2), mat))
  }
  aim(point?: T.Vector3) {
    const { robot: r } = this.s,
      yaw = r.root.rotation.y,
      dir = V(Math.sin(yaw), 0, Math.cos(yaw))
    this.s.eye
      .copy(r.pos)
      .add(V(0, 1.514, 0))
      .addScaledVector(dir, 0.142)
    this.s.look.copy(
      point ||
        r.pos
          .clone()
          .addScaledVector(dir, 2.12)
          .add(V(0, 0.665, 0)),
    )
    this.cam.position.copy(this.s.eye)
    this.cam.lookAt(this.s.look)
    this.cam.updateMatrixWorld()
  }
  clear() {
    this.occupancy.clear()
    this.seen.clear()
  }
  scan(t: number, nav = false) {
    const before = performance.now()
    const { render: r, robot, scene } = this.s
    const visible = robot.root.visible,
      update = r.shadowMap.autoUpdate,
      old = r.getRenderTarget()
    robot.root.visible = false
    r.shadowMap.autoUpdate = false
    if (this.carried) this.carried.visible = false
    r.setRenderTarget(this.rt)
    r.render(scene, this.cam)
    r.readRenderTargetPixels(this.rt, 0, 0, this.w, this.h, this.rgb)
    r.setRenderTarget(this.depth)
    r.render(this.pass, this.ortho)
    r.readRenderTargetPixels(this.depth, 0, 0, this.w, this.h, this.range)
    r.setRenderTarget(old)
    r.shadowMap.autoUpdate = update
    robot.root.visible = visible
    if (this.carried) this.carried.visible = true
    this.frames++
    this.time = t
    this.process(t, nav)
    this.cost = performance.now() - before
    return this.seen
  }
  process(t: number, nav: boolean) {
    const { w, h, rgb: c, range: d, cam, net } = this,
      floor = this.s.robot.pos.y
    this.seen.clear()
    for (const [k, b] of this.occupancy) if (t - b.t > 22) this.occupancy.delete(k)
    type Cluster = { sum: T.Vector3; count: number; min: T.Vector3; max: T.Vector3 }
    const clusters: Cluster[][] = kinds.map(() => [])
    const pos = V(),
      fx = cam.projectionMatrix.elements[0],
      fy = cam.projectionMatrix.elements[5]
    this.near = 10
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const b = (j * w + i) * 4,
          z = (d[b] * 256 + d[b + 1]) * 0.001
        if (z > 5.4 || z < 0.08) continue
        const k = net[((c[b] >> 3) << 10) | ((c[b + 1] >> 3) << 5) | (c[b + 2] >> 3)]
        if (k < 0 && (!nav || j % 5 || i % 5)) continue
        pos
          .set(((((i + 0.5) * 2) / w - 1) * z) / fx, ((((j + 0.5) * 2) / h - 1) * z) / fy, -z)
          .applyMatrix4(cam.matrixWorld)
        if (
          nav &&
          pos.y - floor > 0.127 &&
          pos.y - floor < 1.375 &&
          z < 3.1 &&
          !this.s.house.privacy.isPanel(pos) &&
          !this.s.house.entrance.isPanel(pos)
        ) {
          const x = Math.round(pos.x * 10),
            q = Math.round(pos.z * 10)
          this.occupancy.set((x + 74) * 256 + q + 120, { x: x / 10, z: q / 10, t })
          if (Math.abs(((i - w / 2) * 2 * z) / (w * fx)) < 0.32) this.near = Math.min(this.near, z)
        }
        if (k < 0 || pos.y < floor || pos.y - floor > 1.41) continue
        // The display is an obstacle. Its wallpaper and icons sit on the
        // same flat glass in RGB-D and must never become pickup targets.
        if (this.s.house.desktop.onGlass(pos)) continue
        // Keep similarly coloured pixels on separated surfaces in different clusters.
        const spec = itemSpec[kinds[k]],
          list = clusters[k]
        let m = list.find(
          (obj) =>
            pos.x <= obj.max.x + spec.w * 0.69 &&
            pos.x >= obj.min.x - spec.w * 0.69 &&
            pos.y <= obj.max.y + spec.h + 0.027 &&
            pos.y >= obj.min.y - spec.h - 0.027 &&
            pos.z <= obj.max.z + spec.d * 0.69 &&
            pos.z >= obj.min.z - spec.d * 0.69,
        )
        if (!m) {
          if (list.length >= 24) continue
          m = { sum: V(), count: 0, min: pos.clone(), max: pos.clone() }
          list.push(m)
        }
        m.sum.add(pos)
        m.count++
        m.min.min(pos)
        m.max.max(pos)
      }
    for (let i = 0; i < clusters.length; i++)
      for (const cluster of clusters[i].sort((a, b) => b.count - a.count)) {
        const { sum, count, min, max } = cluster,
          k = kinds[i],
          sp = itemSpec[k]
        // Reject features like the red power key on the remote: a plausible colour
        // alone is insufficient, the visible 3D extent must fit the item too.
        if (max.distanceTo(min) < Math.max(sp.w, sp.d, sp.h) * 0.287) continue
        // A flat folder should have pixels in both horizontal dimensions.
        // The curved blades of a blue-green plant can have the same hue but
        // span several centimetres in height. Allow 6 mm for depth noise.
        if (
          k === 'file' &&
          (max.y - min.y > sp.h + 0.006 || max.x - min.x < sp.w * 0.32 || max.z - min.z < sp.d * 0.32)
        )
          continue
        if (
          count < 9 ||
          max.x - min.x > sp.w + 0.09 ||
          max.z - min.z > sp.d + 0.09 ||
          max.y - min.y > sp.h + 0.081
        )
          continue
        const p = sum.multiplyScalar(1 / count)
        const delta = p.clone().sub(cam.position).setY(0).normalize()
        if (sp.h > 0.1) p.addScaledVector(delta, sp.w * 0.27)
        if (k === 'water') p.y = clamp(p.y, min.y + 0.015, max.y)
        if (sp.h < 0.1) p.y = max.y - sp.h * 0.5
        const hit = { p, time: t, pixels: count }
        this.seen.set(k, hit)
        this.memory.set(k, hit)
        break
      }
  }
}
