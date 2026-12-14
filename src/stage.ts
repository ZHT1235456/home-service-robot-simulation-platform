import { HomeParts } from './home-parts'
import { installMirrors } from './mirrors'
import { walkVilla } from './villa'
import { fridgeTitle } from './refrigerator'
import { home, garden, villa, northEdge } from './residence'
import * as T from 'three'
import { PI, V, group, box, unlit, clamp } from './form'
import { buildHouse, viewList, locate, Point, Solid } from './house'
import { Robot } from './robot'
import { Finish } from './finish'
import type { Hanging } from './gallery'

export class Stage {
  readonly parts: HomeParts
  stepDoors(dt: number) {
    const pos = this.robot.pos
    this.house.privacy.update(
      dt,
      pos.y > 0.08 || this.house.lift?.active ? { x: -20, z: -20 } : pos,
      this.mode === 'room' && this.camera.position.y < 3 ? this.camera.position : undefined,
    )
  }
  scene = new T.Scene()
  render = new T.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false,
  })
  camera = new T.PerspectiveCamera(52, 1, 0.027, 114)
  mirrors: ReturnType<typeof installMirrors>
  robot: Robot
  house: ReturnType<typeof buildHouse>
  finish = new Finish(this.render)
  sun = new T.DirectionalLight(0xffe0ad, 2.32)
  ambient = new T.HemisphereLight(0xfff8ef, 0xe8d3ba, 1.35)
  fill = new T.DirectionalLight(0xe8f5ff, 0.73)
  envMap: T.WebGLRenderTarget
  lightMode = 0
  orbit = 0
  pitch = 0.19
  radius = 2.33
  mode = 'room'
  view = 0
  detailName = ''
  detailFov = 0
  detail(name: string, eye: T.Vector3, focus: T.Vector3, fov = 45) {
    this.jump(0)
    this.detailName = name
    this.detailFov = fov
    this.camera.position.copy(eye)
    this.camera.lookAt(focus)
    this.resize()
  }
  picture?: Hanging
  private returnCamera?: () => void
  showPicture(work: Hanging) {
    const c = this.camera
    if (!this.picture) {
      const { mode, view, detailName, detailFov, walking } = this
      const position = c.position.clone(),
        rotation = c.quaternion.clone(),
        fov = c.fov,
        aspect = c.aspect
      this.returnCamera = () => {
        Object.assign(this, { mode, view, detailName, detailFov, walking })
        c.position.copy(position)
        c.quaternion.copy(rotation)
        this.resize()
        if (c.aspect === aspect) {
          c.fov = fov
          c.updateProjectionMatrix()
        }
      }
    }
    this.house.entrance.stop()
    this.mode = 'room'
    this.walking = false
    this.picture = work
    this.detailName = '《' + work.title + '》'
    // Short sight lines stay in front of the entry joinery and tea-room pendants.
    const distance =
      work.slot === 'tea' ? 1.25 : work.slot === 'entry' ? 1.2 : Math.min(2.14, work.height * 1.51)
    const aim = work.center.clone()
    aim.y -= work.height * 0.04
    c.position.copy(aim).addScaledVector(work.normal, distance)
    c.lookAt(aim)
    this.resize()
  }
  leavePicture() {
    if (!this.picture) return
    this.picture = undefined
    this.returnCamera?.()
    this.returnCamera = undefined
  }
  keys = new Set<string>()
  portrait = false
  manualOrbit = false
  walking = false
  framing?: T.Vector3
  private followOffset = V()
  private bearing = 0
  private elevation = 0
  private boom = 0
  private adjustAfter = 0
  eye = V(0, 1.53, 0)
  look = V(0, 0.92, 0)
  constructor() {
    const { scene, render: r, ambient, sun, fill } = this
    r.outputColorSpace = T.SRGBColorSpace
    r.toneMapping = T.ACESFilmicToneMapping
    r.toneMappingExposure = 1.04
    r.shadowMap.enabled = true
    // Sun and room geometry are fixed. Reuse the last depth map between shadow updates.
    r.shadowMap.autoUpdate = false
    r.shadowMap.needsUpdate = true
    r.shadowMap.type = T.PCFSoftShadowMap
    r.domElement.id = 'viewport'
    document.body.prepend(r.domElement)
    const studio = new T.Scene()
    studio.background = new T.Color(0x9e968a)
    box(studio, unlit(0xffffff), 3, 1, 0, 0.05, 3, 4)
    box(studio, unlit(0xf4e9cf), 0, 4, 0, 4, 0.05, 5)
    const pm = new T.PMREMGenerator(r)
    this.envMap = pm.fromScene(studio, 0.022, 0.1, 8)
    scene.environment = this.envMap.texture
    scene.environmentIntensity = 0.44
    pm.dispose()
    scene.background = new T.Color(0xe4e7e4)
    scene.fog = new T.FogExp2(0xf3f4ed, home.id === 'court' ? 0.023 : 0.011)
    scene.add(ambient, sun, fill)
    sun.position.set(8.5, 5.87, -1.66)
    fill.position.set(-3, 4, 6)
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    Object.assign(sun.shadow.camera, {
      near: 0.25,
      far: 24,
      left: -8.3,
      right: Math.max(8.3, home.right + 1),
      top: 7.9,
      bottom: -7.9,
    })
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.normalBias = 0.016
    sun.shadow.bias = -0.00012
    sun.shadow.radius = 3
    this.house = buildHouse(scene)
    this.setLight(0)
    this.house.sky.userData.visualOnly = true
    this.parts = new HomeParts(scene, this.house.blocks)
    this.robot = new Robot(scene)
    this.mirrors = installMirrors(this)
    this.camera.rotation.order = 'YXZ'
    this.jump(0)
    this.resize()
    window.addEventListener('resize', () => this.resize())
  }
  setLight(v: number) {
    this.render.shadowMap.needsUpdate = true
    this.lightMode = v
    const k = v % 3
    this.sun.position.set(8.5, [5.87, 3.44, 8][k], [-1.66, -3.21, 0.1][k])
    this.sun.color.set([garden ? 0xffd49c : 0xffe4bf, 0xffb36b, 0x9baece][k])
    this.sun.intensity = [2.68, 2.43, 0.34][k]
    this.ambient.intensity = [1.21, 0.92, 0.49][k]
    this.ambient.color.set([0xfff8ef, 0xffe4cc, 0xe0ecff][k])
    this.fill.color.set([0xe8f5ff, 0xffd7a4, 0xffcda1][k])
    this.fill.intensity = [0.73, 0.62, 0.94][k]
    this.scene.environmentIntensity = [0.47, 0.41, 0.22][k]
    this.house.sky.visible = k !== 2
    if (villa) {
      this.scene.fog?.color.set([0xf3f4ed, 0xffccae, 0x263954][k])
      this.house.stepCourtyard?.(0, k)
    }
    this.scene.background = new T.Color(k === 2 ? 0x283959 : 0xe4e7e4)
  }
  resize() {
    const w = innerWidth,
      h = innerHeight
    this.render.setPixelRatio(
      Math.min(window.devicePixelRatio, Math.max(0.55, (this.finish.active ? 1920 : 1440) / w), 1.6),
    )
    this.render.setSize(w, h)
    this.camera.aspect = w / h
    this.camera.fov =
      this.mode === 'room' && viewList[this.view][0].endsWith('卫')
        ? 68
        : clamp(
            ((villa && this.mode === 'room' && [0, 11, 12, 16].includes(this.view) ? 63 : 53) * 1.62) /
              (w / h),
            48,
            72,
          )
    if (this.mode === 'room' && viewList[this.view][0] === '玄关')
      this.camera.fov = clamp((villa ? 109 : 102) / this.camera.aspect, 54, 81)
    if (this.mode === 'room' && viewList[this.view][0] === '绿植')
      this.camera.fov = clamp(108 / this.camera.aspect, 58, 77)
    if (this.mode === 'room' && this.detailName)
      this.camera.fov = clamp(
        (this.detailFov * 1.777) / this.camera.aspect,
        this.detailName === fridgeTitle || this.house.desktop.at(this) ? this.detailFov : 34,
        76,
      )
    if (this.mode === 'follow' && this.portrait)
      this.camera.fov = clamp((30 * 1.38) / this.camera.aspect, 29, 60)
    if (this.mode === 'room' && this.picture) {
      const { height, width, normal, center } = this.picture
      const distance = this.camera.position.clone().sub(center).dot(normal)
      const span = Math.max(
        height / Math.min(0.71, 1 - 228 / Math.max(436, h)),
        width / (0.89 * this.camera.aspect),
      )
      this.camera.fov = T.MathUtils.radToDeg(2 * Math.atan(span / (2 * distance)))
    }
    this.camera.updateProjectionMatrix()
  }
  jump(n: number) {
    this.picture = undefined
    this.returnCamera = undefined
    this.house.entrance.stop()
    this.mode = 'room'
    this.view = n
    this.detailName = ''
    this.walking = false
    const [, x, y, z, u, v, w] = viewList[n]
    this.camera.position.set(x, y, z)
    this.camera.lookAt(u, v, w)
  }
  following(portrait = false) {
    this.picture = undefined
    this.returnCamera = undefined
    this.mode = 'follow'
    this.portrait = portrait
    this.manualOrbit = false
    this.resize()
    this.framing = undefined
    this.boom = 0
    this.adjustAfter = 0
    this.followOffset.set(0, 0, 0)
    this.orbit = this.robot.root.rotation.y + (portrait ? 0.48 : PI + 0.77)
    this.pitch = portrait ? 0.082 : 0.36
    this.radius = portrait ? 1.69 : 2.47
  }
  drag(dx: number, dy: number) {
    if (this.mode === 'follow') {
      this.manualOrbit = true
      this.orbit -= dx * 0.005
      this.pitch = clamp(this.pitch + 0.005 * dy, -0.28, 1.19)
    } else if (this.mode === 'room') {
      this.camera.rotation.y -= dx * 0.0036
      this.camera.rotation.x = clamp(this.camera.rotation.x - dy * 0.0036, -1.421, 1.33)
    }
  }
  private shadowDelay = 0
  step(dt: number, lookAt?: T.Vector3, active = true, paused = false) {
    this.shadowDelay -= dt
    if (this.shadowDelay <= 0) {
      this.render.shadowMap.needsUpdate = true
      this.shadowDelay = active ? 1 / 28 : 1 / 8
    }
    const { camera: c, robot: r } = this
    if (this.picture && (this.mode !== 'room' || this.keys.size > Number(this.keys.has('shift')))) {
      this.picture = undefined
      this.returnCamera = undefined
      this.detailName = ''
      this.resize()
    }
    r.root.visible = this.mode !== 'eye'
    if (paused) this.stepDoors(dt)
    this.house.stepCourtyard?.(dt, this.lightMode)
    for (const mirror of this.mirrors) mirror.update(c.position)
    this.house.dispenser.sync()
    for (const fixture of this.house.toilets) fixture.step(dt)
    this.house.desktop.step(this)
    this.house.power.step(c.position, paused || !!this.house.care.hold ? 0 : dt)
    this.house.tub?.step(dt, c, this.render, this.lightMode)
    this.house.care.step(dt, r.pos, paused, this.lightMode)
    if (this.house.entrance.step(dt, c, this.mode === 'room', this.keys.size > 0)) return
    if (this.mode === 'room') {
      const key = (k: string) => Number(this.keys.has(k)),
        x = key('d') - key('a'),
        z = key('s') - key('w')
      const v = V(x, key('e') - key('q'), z)
        .applyAxisAngle(V(0, 1, 0), c.rotation.y)
        .multiplyScalar(dt * (key('shift') ? 4 : 2.18))
      if (villa) {
        if (v.lengthSq() > 0) this.walking = true
        walkVilla(c.position, v, this.house.blocks)
        return
      }
      if (v.lengthSq() > 0) {
        this.walking = true
        const free = (x: number, z: number) =>
          !this.house.blocks.some(
            (b) =>
              b.name === '墙' && Math.abs(x - b.x) < b.w / 2 + 0.081 && Math.abs(z - b.z) < b.d / 2 + 0.081,
          )
        if (free(c.position.x + v.x, c.position.z)) c.position.x += v.x
        if (free(c.position.x, c.position.z + v.z)) c.position.z += v.z
        c.position.y = clamp(c.position.y + v.y, 0.34, 2.81)
      }
      c.position.clamp(V(-6.839, 0.34, -4.817), V(home.right - 0.2, 2.796, 4.817))
    } else if (this.mode === 'follow') {
      const center = this.portrait ? r.body.localToWorld(V(0, 0.595, 0)) : r.pos.clone().add(V(0, 0.984, 0))
      const offset = V()
      if (!this.portrait && lookAt && lookAt.distanceTo(center) < (this.framing ? 1.66 : 1.42)) {
        offset.subVectors(lookAt, center).multiplyScalar(0.3)
        if (!this.manualOrbit && (!this.framing || this.framing.distanceTo(lookAt) > 0.25)) {
          this.framing = lookAt.clone()
          const yaw = Math.atan2(lookAt.x - r.pos.x, lookAt.z - r.pos.z)
          this.orbit = yaw - PI + 0.99
          this.pitch = 0.419
        }
      } else this.framing = undefined
      this.followOffset.lerp(offset, 1 - Math.exp(-dt * 5.8))
      center.add(this.followOffset)
      // Stay aligned with the open bay until the robot has cleared the door.
      // Then drift over the water, away from the pergola posts on the other side.
      const patio =
        villa && !this.portrait && !this.manualOrbit && r.pos.x > 6.36 && r.pos.x < 7.47 && r.pos.z < -3.88
      // Frame the open side of the appliance. Keep the virtual camera out
      // of the swept volume of its door for the complete two-handed action.
      const kitchen =
        !this.portrait &&
        !this.manualOrbit &&
        r.pos.x < -3.62 &&
        r.pos.z < (villa ? -0.1 : -1.26) &&
        r.pos.z > -3.56
      const through =
        !this.portrait &&
        !this.manualOrbit &&
        !lookAt &&
        r.speed > 0.04 &&
        r.pos.z > -1.24 &&
        r.pos.z < 2.66 &&
        Math.abs(Math.cos(r.root.rotation.y)) > 0.44 &&
        home.wing.some((z) => z.entry !== undefined && Math.abs(z.entry - r.pos.x) < 0.94)
      const lifting = !!this.house.lift && (this.house.lift.active || r.pos.y > 0)
      if (lifting && !this.manualOrbit) {
        const corridor = clamp((r.pos.z - 0.48) / 1.47, 0, 1)
        this.orbit = this.portrait ? r.root.rotation.y + 0.48 : -2.17 - 0.5 * corridor
        this.pitch = this.portrait ? 0.1 : 0.232 + 0.072 * corridor
      } else if (kitchen) {
        this.orbit = villa && r.pos.z > -1.85 ? 2.25 : home.id === 'loft' ? -0.76 : 0.89
        this.pitch = 0.385
      } else if (through) {
        this.orbit = Math.cos(r.root.rotation.y) > 0 ? PI : 0
        this.pitch = 0.355
      }
      const desired = patio ? PI + 0.94 * clamp((-r.pos.z - 4.84) / 0.96, 0, 1) : this.orbit
      const first = !this.boom
      if (first) {
        this.bearing = desired
        this.elevation = this.pitch
      }
      const delta = Math.atan2(Math.sin(desired - this.bearing), Math.cos(desired - this.bearing))
      const maxRate = this.manualOrbit ? 6.4 : 1.92
      this.bearing += clamp(
        delta * (1 - Math.exp(-dt * (this.manualOrbit ? 20 : 6))),
        -maxRate * dt,
        maxRate * dt,
      )
      this.elevation += (this.pitch - this.elevation) * (1 - Math.exp(-dt * 15))
      const direction = (a: number) =>
        V(
          Math.sin(a) * Math.cos(this.elevation),
          Math.sin(this.elevation),
          Math.cos(a) * Math.cos(this.elevation),
        )
      const d = direction(this.bearing)
      const ray = new T.Ray(center, V()),
        box = new T.Box3(),
        point = V()
      const cast = (dir: T.Vector3) => {
        let best = this.radius + (lifting && !this.portrait && !this.manualOrbit ? 0.44 : 0)
        ray.direction.copy(dir)
        for (const b of this.house.blocks) {
          if (
            (lifting && b.name === '升降梯') ||
            b.h < 1 ||
            Math.abs(b.x - center.x) > b.w / 2 + best + 0.13 ||
            Math.abs(b.z - center.z) > b.d / 2 + best + 0.13
          )
            continue
          box.min.set(b.x - b.w / 2, 0, b.z - b.d / 2)
          box.max.set(b.x + b.w / 2, b.h, b.z + b.d / 2)
          if (ray.intersectBox(box, point)) best = Math.min(best, center.distanceTo(point) - 0.13)
        }
        return Math.max(0.39, best)
      }
      let far = cast(d)
      this.adjustAfter -= dt
      // Look for an open angle only after the previous move has settled.
      if (
        !lifting &&
        !patio &&
        !kitchen &&
        !through &&
        !this.manualOrbit &&
        Math.abs(delta) < 0.24 &&
        this.adjustAfter <= 0 &&
        far < (this.portrait ? 1.38 : 1.13) &&
        this.radius > 1.45
      ) {
        this.adjustAfter = 0.48
        for (const a of [0.78, -0.78, 1.48, -1.48, 2.25, -2.25, PI]) {
          const dist = cast(direction(this.bearing + a))
          if (dist < 1.56) continue
          this.orbit = this.bearing + a
          if (first) {
            this.bearing = this.orbit
            d.copy(direction(this.bearing))
            far = dist
          }
          break
        }
      }
      // Critically limit pull-back speed. Never teleport to a new view when
      // the gripper changes target or the doorway clears.
      if (first) this.boom = far
      else
        this.boom += clamp(
          (far - this.boom) * (1 - Math.exp(-dt * (far < this.boom ? 20 : 4.4))),
          -6 * dt,
          2.45 * dt,
        )
      const next = center
        .clone()
        .addScaledVector(d, this.boom)
        .clamp(V(-6.8, 0.25, northEdge + 0.2), V(home.right - 0.2, r.pos.y + 2.78, 4.8))
      c.position.copy(next)
      c.lookAt(center)
    } else {
      c.position.copy(this.eye)
      c.lookAt(this.look)
    }
  }
}
