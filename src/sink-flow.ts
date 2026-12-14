import * as T from 'three'
import { V, group, mesh, ball, ring, paint, clamp } from './form'
import { sink } from './washing'
import { servings, type Flavor } from './drinks'
import { fillY, floorY } from './cup-liquid'
import type { Stage } from './stage'

export const rinseView = '水槽特写'
const x = sink.x + sink.tap
// The left-hand bowl drains independently of the drying rack.
export const rinsePoint = V(x, 1.024, sink.z - 0.02)
export const spillPoint = V(x, 1.051, sink.z + 0.134)
export const sinkFront = V(x, 1.112, sink.z + 0.354)
export const sinkStand = V(x, 0, sink.z + 0.746)
const outlet = V(x, sink.rim + 0.22, sink.z - 0.02)

// Integrate vertical slices of the cup up to its lowered lip. Above 90°
// gravity empties the remaining film. The opening radius matches the inner glaze.
export function capacity(angle: number) {
  if (angle >= Math.PI / 2) return 0
  let ml = 0
  const r = 0.045,
    dz = (2 * r) / 48
  for (let j = 0; j < 48; j++) {
    const z = (j + 0.5) * dz - r
    const d = Math.max(0, 0.123 - floorY - (r + z) * Math.tan(angle))
    ml += d * dz * 2 * Math.sqrt(r * r - z * z) * 1e6
  }
  return ml
}

export class SinkFlow {
  private readonly root: T.Group
  private readonly liquid = paint(0xc1e5fa, 0.13, 0.12)
  private readonly skin = new T.PlaneGeometry(1, 1, 9, 24)
  private readonly splash: T.Mesh[] = []
  private readonly ripple: T.Mesh
  constructor(scene: T.Scene) {
    this.root = group(scene)
    this.root.name = '水槽水流'
    this.root.userData.visualOnly = true
    this.liquid.side = T.DoubleSide
    const stream = mesh(this.root, this.liquid, this.skin, 0, 0, 0, false)
    stream.frustumCulled = false
    for (let j = 0; j < 15; j++) this.splash.push(ball(this.root, this.liquid, 0, 0, 0, 0.0014))
    this.ripple = ring(this.root, this.liquid, 0, 0, 0, 0.032, 0.0011)
    this.reset()
  }
  reset() {
    this.root.visible = false
  }
  get active() {
    return this.root.visible
  }
  view(s: Stage) {
    const side = s.robot.primary
    s.detail(rinseView, V(x + 0.63 * side, 1.53, sink.z + 0.711), V(x, 0.986, sink.z + 0.061), 43)
  }
  fill(ml: number, u: number, t: number) {
    const a = clamp(Math.min(u, 1 - u) * 16, 0, 1)
    const end = rinsePoint.clone().setY(rinsePoint.y - 0.062 + fillY(ml))
    this.flow(outlet, end, 'pure', a, t, false)
  }
  pour(angle: number, flavor: Flavor, t: number) {
    const from = V(0, 0.06, -0.054)
      .applyAxisAngle(V(-1, 0, 0), angle)
      .add(spillPoint)
    const end = V(sink.x + sink.drain, sink.floor + 0.009, sink.z)
    const a = clamp((Math.PI * 0.5 - angle) * 3.2, 0, 1)
    this.flow(from, end, flavor, a, t, true)
  }
  private flow(from: T.Vector3, to: T.Vector3, flavor: Flavor, a: number, t: number, fall: boolean) {
    this.root.visible = a > 0.001
    this.liquid.color.setHex(fall ? servings[flavor].color : 0xa4d9f9)
    this.liquid.emissive.copy(this.liquid.color).multiplyScalar(0.19)
    const pos = this.skin.attributes.position
    const pt = V()
    for (let i = 0; i <= 24; i++) {
      const u = i / 24
      pt.lerpVectors(from, to, u)
      if (fall) pt.y = from.y + (to.y - from.y) * (0.24 * u + 0.76 * u * u)
      const r =
        (fall ? 0.007 : 0.0048) * (1 - 0.36 * u) * Math.sqrt(a) * (1 + 0.064 * Math.sin(t * 31 - 18 * u))
      for (let j = 0; j <= 9; j++) {
        const w = (j * Math.PI * 2) / 9
        pos.setXYZ(i * 10 + j, pt.x + Math.cos(w) * r, pt.y, pt.z + Math.sin(w) * r)
      }
    }
    pos.needsUpdate = true
    this.skin.computeVertexNormals()
    for (const [i, drop] of this.splash.entries()) {
      const f = (t * 6.2 + i * 0.618) % 1,
        r = (fall ? 0.039 : 0.024) * f,
        theta = i * 2.41
      drop.position.set(
        to.x + r * Math.cos(theta),
        to.y + 0.069 * f * (1 - f) * a,
        to.z + r * Math.sin(theta),
      )
    }
    this.ripple.visible = fall
    this.ripple.position.copy(to)
    this.ripple.scale.setScalar(0.7 + ((t * 3.2) % 1))
  }
}
