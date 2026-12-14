import * as T from 'three'
import { V, group, ball, paint, ring, glow } from './form'
import { TubFlow, bottom, limit, dx, nx, nz, drainX, jetX, jetZ, inside } from './flow'
import { dressBath } from './spa'
import { surfaceVertex, surfaceFragment, jetVertex, jetFragment } from './water-shader'
const x = 2.48,
  z = 4.13
export class Bath {
  flow = new TubFlow()
  private root: T.Group
  private mirrorScene = new T.Scene()
  private mirrorEye = new T.PerspectiveCamera()
  private reflection = new T.WebGLRenderTarget(640, 384)
  private combined = new T.Matrix4()
  private last = new T.Matrix4()
  private lastLevel = -1
  private lastUpdate = -1
  private shader = new T.ShaderMaterial({
    uniforms: {
      depth: { value: 0 },
      clockT: { value: 0 },
      jet: { value: 0 },
      outlet: { value: 0 },
      brightness: { value: 1 },
      drain: { value: new T.Vector2(drainX, 0) },
      source: { value: new T.Vector2(jetX, jetZ) },
      reflected: { value: this.reflection.texture },
      projector: { value: new T.Matrix4() },
      buoy: { value: new T.Vector4() },
    },
    vertexShader: surfaceVertex,
    fragmentShader: surfaceFragment,
  })
  private surface = new T.Mesh(
    new T.PlaneGeometry((nx - 1) * dx, (nz - 1) * dx, nx - 1, nz - 1).rotateX(-Math.PI / 2),
    this.shader,
  )
  private stream = new T.Mesh(
    new T.CylinderGeometry(0.014, 0.014, 1, 24, 44, true),
    new T.ShaderMaterial({
      uniforms: { time: { value: 0 }, fall: { value: 0 } },
      vertexShader: jetVertex,
      fragmentShader: jetFragment,
      transparent: true,
      depthWrite: false,
    }),
  )
  private spray = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6), paint(0xc2f3f6, 0.09, 0.31), 146)
  private marble = new T.Group()
  private elapsed = 0
  private splashT = -1
  private splashX = 0
  private splashZ = 0
  private dirty = true
  constructor(scene: T.Scene) {
    const root = (this.root = group(scene, x, 0, z))
    const { wall, tap } = dressBath(root)
    const reflectedRoot = group(this.mirrorScene, x, 0, z)
    reflectedRoot.add(wall.clone(), tap.clone())
    const lamp = new T.DirectionalLight(0xffead4, 1.58)
    lamp.position.set(2, 4, -3)
    this.mirrorScene.add(lamp, new T.HemisphereLight(0xfff5e6, 0xecd4be, 1.73))
    this.mirrorScene.background = new T.Color(0xebe6db)
    const m = this.marble
    ball(m, paint(0xea6b32, 0.29, 0.07), 0, 0, 0, 0.045)
    for (const y of [-0.009, 0.009]) ring(m, glow, 0, y, 0, 0.0437, 0.00165)
    this.stream.position.set(jetX, 0.942, jetZ)
    this.stream.frustumCulled = this.spray.frustumCulled = false
    this.stream.visible = m.visible = this.spray.visible = false
    this.surface.position.y = this.level
    this.surface.userData = { bath: 'surface', label: '点击或拖动水面' }
    const baseRay = this.surface.raycast.bind(this.surface)
    this.surface.raycast = (ray, hits) => {
      if (!this.surface.visible || !this.root.visible) return
      const results: T.Intersection[] = []
      baseRay(ray, results)
      const hit = results.find(({ point: p }) => inside(p.x - x, p.z - z, this.flow.depth))
      if (hit) hits.push(hit)
    }
    root.add(this.surface, this.stream, this.spray, m)
  }
  get level() {
    return bottom + this.flow.depth
  }
  locked = false
  paused = false
  lock(value: boolean) {
    this.locked = value
    if (value) {
      const f = this.flow
      f.filling = f.ball.active = false
      f.draining = f.volume > 0
      this.dirty = true
    }
  }
  restore(depth?: number) {
    this.flow.reset(this.locked ? 0 : depth)
    this.dirty = true
  }
  control(key: string) {
    if (
      (this.locked && ['fill', 'reset', 'ball', 'drain', 'stop'].includes(key)) ||
      (this.paused && ['fill', 'reset', 'ball'].includes(key))
    )
      return false
    const f = this.flow
    switch (key) {
      case 'fill':
        f.filling = !f.filling && f.depth < limit
        f.draining = false
        break
      case 'drain':
        f.draining = !f.draining && f.depth > 0.0001
        f.filling = false
        break
      case 'stop':
        f.filling = f.draining = false
        break
      case 'rate':
        f.accelerated = !f.accelerated
        break
      case 'ball':
        f.launch()
        break
      case 'reset':
        f.reset()
        this.splashT = -1
        break
    }
    this.dirty = true
    return true
  }
  poke(point: T.Vector3, amp = 0.036) {
    if (this.locked) return
    this.flow.ripple(point.x - x, point.z - z, amp)
  }
  private reflect(c: T.PerspectiveCamera, r: T.WebGLRenderer) {
    c.updateMatrixWorld()
    const matrix = this.combined.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)
    if (this.last.equals(matrix) && Math.abs(this.lastLevel - this.level) < 0.007) return
    if (this.elapsed - this.lastUpdate < 0.065) return
    this.lastUpdate = this.elapsed
    this.lastLevel = this.level
    this.last.copy(matrix)
    const eye = this.mirrorEye
    eye.projectionMatrix.copy(c.projectionMatrix)
    eye.position.copy(c.position)
    eye.position.y = 2 * this.level - c.position.y
    eye.up.set(0, 1, 0).applyQuaternion(c.quaternion)
    eye.up.y *= -1
    const dir = c.getWorldDirection(V())
    dir.y *= -1
    eye.lookAt(dir.add(eye.position))
    eye.updateMatrixWorld()
    this.shader.uniforms.projector.value.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse)
    const old = r.getRenderTarget()
    r.setRenderTarget(this.reflection)
    r.render(this.mirrorScene, eye)
    r.setRenderTarget(old)
  }
  private droplets() {
    const t = this.elapsed,
      age = t - this.splashT,
      f = this.flow
    this.spray.visible = f.depth > 0.001 && (f.filling || age < 0.53)
    if (!this.spray.visible) return
    const a = new T.Matrix4()
    let count = 0
    for (let i = 0; i < this.spray.instanceMatrix.count; i++) {
      const burst = i < 44
      if (burst ? age > 0.53 : !f.filling) continue
      const phi = i * 2.39996,
        rand = (i * 7.731) % 1
      const lifetime = burst ? 0.24 + 0.28 * rand : 0.116 + 0.179 * rand
      const dt = burst ? age : (t + rand) % lifetime
      if (dt > lifetime) continue
      const bubble = i > 87
      const height = bubble ? 0.001 : 4.905 * dt * (lifetime - dt)
      const radius = burst
        ? 0.045 + (0.25 + 0.23 * rand) * dt
        : bubble
          ? 0.009 + rand * 0.057
          : 0.006 + 0.207 * dt
      const size = burst ? 0.002 + rand * 0.004 : 0.001 + rand * 0.0034
      a.makeScale(size, size * (bubble ? 1 : 1.6), size)
      a.setPosition(
        (burst ? this.splashX : jetX) + Math.cos(phi) * radius,
        this.level + height,
        (burst ? this.splashZ : jetZ) + Math.sin(phi) * radius,
      )
      this.spray.setMatrixAt(count++, a)
    }
    this.spray.count = count
    this.spray.instanceMatrix.needsUpdate = true
  }
  step(dt: number, c: T.PerspectiveCamera, r: T.WebGLRenderer, light: number) {
    const f = this.flow,
      b = f.ball
    const p = c.position
    const near = p.y < 3.1 && p.x > 0.96 && p.x < 5.15 && p.z > 1.06 && p.z < 5.45
    const hit = b.submerged,
      moving = f.moving
    this.root.visible = near || (p.z > 1.08 && p.x > 3.9 && p.x < 7.63 && p.y < 3)
    f.advance(dt, near)
    if (!near && !this.root.visible) {
      this.dirty = true
      return
    }
    this.elapsed += dt
    const u = this.shader.uniforms
    u.brightness.value = [1, 0.76, 0.44][light]
    if (!b.active) this.splashT = -1
    if (!hit && b.submerged) {
      this.splashX = b.x
      this.splashZ = b.z
      this.splashT = this.elapsed
    }
    this.marble.visible = b.active
    if (b.active) {
      this.marble.position.set(b.x, b.y, b.z)
      this.marble.rotation.z = 0.41 + b.vx
    }
    u.buoy.value.set(b.x, b.z, b.y - this.level, +b.active)
    this.surface.visible = f.depth > 0.0001
    this.stream.visible = f.filling
    this.stream.material.uniforms.fall.value = 0.945 - this.level
    this.stream.material.uniforms.time.value = this.elapsed
    this.droplets()
    if (!this.surface.visible) {
      this.dirty = true
      return
    }
    this.reflect(c, r)
    u.clockT.value = this.elapsed
    u.depth.value = f.depth
    u.jet.value = +f.filling
    u.outlet.value = +f.draining
    if (!this.dirty && !moving && this.surface.position.y === this.level) return
    this.dirty = false
    this.surface.position.y = this.level
    const g = this.surface.geometry,
      pos = g.getAttribute('position')
    for (let i = 0; i < f.height.length; i++) {
      const dist = f.draining ? Math.hypot(pos.getX(i) - drainX, pos.getZ(i)) : 0
      const vortex = f.draining ? Math.min(0.027, f.depth * 0.82) * Math.exp(-dist * 36) : 0
      pos.setY(i, Math.max(-f.depth, f.height[i] - vortex))
    }
    pos.needsUpdate = true
    g.computeVertexNormals()
  }
}
