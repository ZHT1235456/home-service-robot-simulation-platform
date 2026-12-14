import * as T from 'three'
import { group, V, ball, mesh, paint, clamp, ring } from './form'
import { flavors, servings, servingML, type Flavor } from './drinks'

// Nearly cylindrical inner glaze. Volumes are in ml, coordinates in metres.
export const floorY = 0.0374
const area = Math.PI * 0.045 ** 2
export const fillY = (ml: number) => floorY + (1e-6 * ml) / area
const up = V(0, 1, 0)

export class CupLiquid {
  flavor?: Flavor
  ml = 0
  impact = 0
  rinsed = false
  private readonly pouring = new T.PlaneGeometry(1, 1, 12, 32)
  private readonly surface: T.Mesh
  private t = 0
  private readonly group: T.Group
  private readonly glaze = paint(0xffffff, 0.17, 0.12)
  private readonly geometry = new T.RingGeometry(0, 0.0472, 48, 9).rotateX(-Math.PI / 2)
  private readonly last = V()
  private readonly velocity = V()
  private readonly slope = V()
  private readonly drift = V()
  private readonly v = V()
  private readonly beads: T.Mesh[] = []
  private settled = false
  constructor(public readonly mug: T.Group) {
    const g = (this.group = group(mug))
    this.surface = mesh(mug, this.glaze, this.pouring, 0, 0, 0, false)
    this.surface.visible = false
    this.surface.frustumCulled = false
    this.glaze.side = T.DoubleSide
    const face = mesh(g, this.glaze, this.geometry, 0, 0, 0, false)
    face.name = '饮品液面'
    const rim = new T.MeshBasicMaterial({
      color: 0xfffbda,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    })
    ring(g, rim, 0, 0.0004, 0, 0.0457, 0.00067)
    for (let i = 0; i < 16; i++) this.beads.push(ball(g, rim, 0, 0, 0, 0.00094 + (i % 4) * 0.00033))
    this.set()
  }
  get name() {
    return this.flavor ? servings[this.flavor].name : '空杯'
  }
  get state() {
    return { flavor: this.flavor, ml: this.ml, rinsed: this.rinsed }
  }
  restore(data?: { flavor?: Flavor; ml: number; rinsed?: boolean }) {
    if (data?.flavor && flavors.includes(data.flavor) && Number.isFinite(data.ml))
      this.set(data.flavor, data.ml)
    else this.set()
    this.rinsed = !this.ml && !!data?.rinsed
    this.slope.set(0, 0, 0)
    this.drift.set(0, 0, 0)
    this.velocity.set(0, 0, 0)
    this.last.copy(this.mug.position)
    this.settled = false
    this.step(1 / 60)
  }
  set(flavor?: Flavor, ml = 0, impact = 0) {
    this.surface.visible = false
    this.rinsed = false
    this.ml = flavor ? clamp(ml, 0, servingML) : 0
    this.flavor = this.ml > 0 ? flavor : undefined
    this.impact = impact
    this.group.visible = !!this.flavor
    if (!this.flavor) return
    this.glaze.color.setHex(servings[this.flavor].color)
    this.glaze.emissive.copy(this.glaze.color).multiplyScalar(0.12)
    this.group.position.y = fillY(this.ml)
    this.settled = false
  }
  // Horizontal free surface clipped against the inside of the tilted cup.
  tilt(angle: number, yaw: number, start: number) {
    if (!this.ml || angle < 0.0001) return
    this.group.visible = false
    this.surface.visible = true
    this.surface.rotation.y = -yaw
    const attrs = this.pouring.attributes.position
    const slope = Math.tan(Math.min(angle, 1.569))
    const radius = 0.045
    const center = Math.min(fillY(start), 0.123 - radius * slope)
    const far = Math.min(radius, (center - floorY) / slope)
    for (let i = 0; i <= 32; i++) {
      const z = -radius + ((radius + far) * i) / 32
      const width = Math.sqrt(Math.max(0, radius ** 2 - z ** 2))
      for (let j = 0; j <= 12; j++) attrs.setXYZ(i * 13 + j, width * (j / 6 - 1), center - z * slope, z)
    }
    attrs.needsUpdate = true
    this.pouring.computeVertexNormals()
  }
  step(dt: number) {
    if (!this.group.visible) return
    const pos = this.mug.position
    if (this.settled && pos.distanceToSquared(this.last) < 1e-10) return
    const v = this.v.subVectors(pos, this.last).setY(0)
    if (v.lengthSq() > 0.01) {
      this.velocity.set(0, 0, 0)
      this.drift.set(0, 0, 0)
      this.slope.set(0, 0, 0)
      v.set(0, 0, 0)
    }
    this.last.copy(pos)
    v.multiplyScalar(1 / dt)
    this.drift
      .addScaledVector(this.velocity, 5.2)
      .addScaledVector(v, -5.2)
      .addScaledVector(this.slope, -145 * dt)
      .multiplyScalar(Math.exp(-5.9 * dt))
    this.velocity.copy(v)
    this.slope.addScaledVector(this.drift, dt).clampLength(0, Math.min(0.105, this.ml * 0.002))
    this.t += dt
    const local = v.copy(this.slope).applyAxisAngle(up, -this.mug.rotation.y)
    const verts = this.geometry.attributes.position
    const depth = Math.min(1, this.ml / 24)
    const ripple = this.impact * depth
    this.settled =
      !this.impact && this.velocity.lengthSq() + this.slope.lengthSq() + this.drift.lengthSq() < 0.000002
    for (let i = 0; i < verts.count; i++) {
      const x = verts.getX(i),
        z = verts.getZ(i),
        r = Math.hypot(x, z)
      verts.setY(
        i,
        (this.settled ? 0 : x * local.x + z * local.z) +
          0.0012 * Math.pow(r / 0.0472, 10) +
          ripple * (0.00155 * Math.sin(340 * r - this.t * 31) - 0.0037 * Math.exp(-r * 136)),
      )
    }
    verts.needsUpdate = true
    this.geometry.computeVertexNormals()
    this.group.children[1].rotation.set(Math.PI / 2 + local.z, -local.x, 0)
    for (const [i, dot] of this.beads.entries()) {
      dot.visible = ripple > 0.01
      if (!dot.visible) continue
      const r = (this.t * 0.071 + 0.0277 * i) % 0.041,
        a = i * 2.4 + this.t * 0.47
      dot.position.set(r * Math.cos(a), 0.00076, r * Math.sin(a))
      dot.scale.setScalar((0.00094 + (i % 4) * 0.00033) * (1 - r / 0.05) * ripple)
    }
  }
}
