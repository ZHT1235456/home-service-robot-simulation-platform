import { itemSpec } from './objects'
import { cradlePose, padHeight, graspPose, oppose, paired, sizes, type Tool } from './grasp'
import { panel } from './bodywork'
import { studio, garden, villa } from './residence'
import * as T from 'three'
import {
  V,
  group,
  box,
  ball,
  lathe,
  rod,
  ring,
  ao,
  unlit,
  paint,
  PI,
  steel,
  night,
  batch,
  clamp,
  canvas,
} from './form'

const pearl = paint(0xf6f1e8, 0.36, 0.1),
  shell = paint(0xddd8d0, 0.38, 0.16),
  dark = paint(0x343130, 0.45, 0.2),
  band = paint(0xb9afa4, 0.31, 0.68),
  parting = paint(0x989087, 0.46, 0.16),
  visor = paint(0x131114, 0.38, 0.1),
  led = unlit(0xffdeb1)

// A repeating pair of yarn loops follows the collar's UVs through the front scoop.
function knit() {
  const tex = canvas(96, 96, (c) => {
    c.fillStyle = '#665f59'
    c.fillRect(0, 0, 96, 96)
    c.lineCap = 'round'
    for (let x = 0; x <= 96; x += 12)
      for (let y = -16; y <= 96; y += 16)
        for (const side of [-1, 1]) {
          c.lineWidth = 4.8
          c.strokeStyle = side === 1 ? '#d6d1cb' : '#b9b3ad'
          c.beginPath()
          c.moveTo(x + side * 4, y)
          c.quadraticCurveTo(x + side * 4, y + 7, x, y + 13)
          c.stroke()
        }
  })
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.repeat.set(34, 14)
  return new T.MeshStandardMaterial({
    color: 0x696564,
    map: tex,
    bumpMap: tex,
    bumpScale: 0.00044,
    roughness: 0.89,
  })
}
const fabric = knit()

// The clear cover sits above physical lenses. Only the light reflected by the
// cover is blended over them. Window reflections shift as the observer moves.
function opticalGlass() {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec3 nWorld;
      varying vec3 toEye;
      void main(){
        vec4 world = modelMatrix * vec4(position,1.);
        nWorld = mat3(modelMatrix) * normal;
        toEye = cameraPosition - world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      varying vec3 nWorld;
      varying vec3 toEye;
      void main(){
        vec3 n=normalize(nWorld), v=normalize(toEye);
        vec3 r=reflect(-v,n);
        float f=pow(1.-clamp(dot(v,n),0.,1.),5.);
        float u=fract(atan(r.x,r.z)*.477465+.36);
        float pane=(1.-smoothstep(.137,.148,abs(u-.5)))
                   *smoothstep(.006,.012,abs(u-.5))
                   *(1.-smoothstep(.37,.39,abs(r.y-.27)))
                   *smoothstep(.009,.018,abs(r.y-.17));
        float sky=smoothstep(.05,.53,r.y);
        vec3 light=mix(vec3(.014,.012,.011),vec3(.119,.134,.145),sky);
        light+=vec3(.47,.47,.45)*pane*(.33+.67*sky);
        gl_FragColor=vec4(light,.27+.46*f);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
}
function headAssembly(head: T.Group) {
  const status = new T.MeshStandardMaterial({ color: 0xffedce, emissive: 0xffb866, roughness: 0.35 })
  panel(head, 'Crown', pearl)
  panel(head, 'Grille', dark)
  panel(head, 'Parting', parting)
  panel(head, 'Seal', dark)
  panel(head, 'SensorBed', visor)
  panel(head, 'OpticRings', paint(0x3e4044, 0.25, 0.72))
  panel(head, 'OpticCoating', paint(0x284650, 0.17, 0.27))
  panel(head, 'Pupils', visor)
  panel(head, 'Reflex', unlit(0x70a5b0))
  panel(head, 'Status', status)
  batch(head)
  const window = panel(head, 'Windows', opticalGlass())
  window.castShadow = window.receiveShadow = false
  return status
}
function limb(p: T.Group, fore = false) {
  const axis = group(p)
  const sleeve = group(axis)
  panel(sleeve, fore ? 'Forearm' : 'UpperArm', pearl)
  rod(sleeve, dark, 0, 0.5, 0, fore ? 0.046 : 0.057, 1, fore ? 0.032 : 0.044)
  if (fore) {
    rod(sleeve, band, 0, 0.923, 0, 0.039, 0.013)
  } else {
    const shoulder = group(axis)
    panel(shoulder, 'Pauldron', pearl)
    ring(shoulder, parting, 0, 0.081, 0, 0.0703, 0.00155)
    batch(shoulder)
  }
  batch(sleeve)
  return (a: T.Vector3, b: T.Vector3) => {
    axis.position.copy(a)
    sleeve.scale.y = a.distanceTo(b)
    axis.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize())
  }
}

function hand(root: T.Group, side: number) {
  const palm = group(root)
  panel(palm, 'Palm', pearl)
  ball(palm, dark, 0, 0.032, 0.011, 0.046, 0.035, 0.017)
  batch(palm)
  function segment(parent: T.Group, length: number, width: number, end: boolean) {
    const g = group(parent)
    ball(g, dark, 0, 0, 0, 0.0096 * width, 0.0091 * width, 0.0095 * width)
    panel(g, end ? 'FingerTip' : 'Finger', end ? shell : pearl).scale.set(width, length, width)
    return g
  }
  const fingers = sizes.map((size, i) => {
    const f = group(root, -side * (i - 1.5) * 0.023, 0.007, 0)
    let last = f
    const joints = [0.034, 0.027, 0.022].map((h, index) => {
      const node = segment(last, h * size, Math.sqrt(size), index === 2)
      last = group(node, 0, -h * size, 0)
      return node
    })
    return { g: f, s: joints, base: (1.5 - i) * 0.063 * side }
  })
  const thumb = group(root, side * 0.04, 0.059, 0.009)
  const base = segment(thumb, 0.042, 1.32, false)
  const tip = segment(group(base, 0, -0.042, 0), 0.037, 1.18, true)
  const pads = fingers.map(({ s }, i) => group(s[2], 0, -0.016 * sizes[i], 0))
  const thumbPad = group(tip, 0, -0.0275, 0)
  const curl = (t: number, blend: number, pose?: ReturnType<typeof graspPose>) => {
    thumb.rotation.set(-0.48 - t * 0.78, 0, side * (0.45 - t * 1.1))
    thumb.position.set(side * 0.04, 0.059, 0.009)
    base.quaternion.identity()
    tip.rotation.set(-0.49 - t * 0.36, 0, 0)
    if (pose) {
      thumb.position.lerp(V(side * 0.039, pose.knuckle, pose.thumbDepth ?? 0.019), blend)
      thumb.quaternion.slerp(new T.Quaternion(), blend)
      oppose(base, tip, pose, blend)
    }
    fingers.forEach((finger, i) => {
      finger.g.rotation.z = finger.base * (1 - t) * (1 - blend)
      finger.g.position.y = 0.007 - (1 - sizes[i]) * 0.054 * blend * (pose?.levelFingertips ?? 0)
      const angles = pose?.fingers[i]
      finger.s.forEach((j, n) => {
        const rest = 0.09 + t * [0.96, 1.19, 0.88][n]
        const target = angles ? angles[n] - (n ? angles[n - 1] : 0) : rest
        j.rotation.x = -(rest + (target - rest) * blend)
      })
    })
  }
  return { curl, pads, thumbPad, fingers, base, tip }
}
export class Robot {
  root: T.Group
  torso: T.Group
  head: T.Group
  status: T.MeshStandardMaterial
  pleased = false
  greetedAt = -10
  pleasedAt = -10
  tilt = 0
  greet(t: number) {
    this.greetedAt = t
    this.pleasedAt = t
  }
  body: T.Group
  arms: {
    side: number
    up: ReturnType<typeof limb>
    down: ReturnType<typeof limb>
    hand: T.Group
    digits: ReturnType<typeof hand>
    elbow: T.Group
    shoulder: T.Vector3
  }[] = []
  reach = 0
  grip = 0
  across = false
  swivel = 0
  focus = V()
  palm = V()
  tool?: Tool
  tipCup = 0
  twist = 0
  primary = -1
  handleGrip = 0
  support = 0
  // Actual point on the compliant pad, after the arm reach limit is applied.
  supportPad = V()
  supportNormal = V()
  get contacts() {
    return this.arms
      .filter((a) => a.side === this.primary || paired(this.tool) || this.support === 1)
      .map((a) => ({
        fingers: a.digits.pads.map((p) => p.getWorldPosition(V())),
        thumb: a.digits.thumbPad.getWorldPosition(V()),
        face: V(0, 0, 1).applyQuaternion(a.hand.getWorldQuaternion(new T.Quaternion())),
        origin: a.hand.getWorldPosition(V()),
      }))
  }
  speed = 0
  otherReach = 0
  otherFocus = V()
  constructor(scene: T.Scene) {
    const root = (this.root = group(scene))
    const base = group(root)
    ao(base, 0, 0.004, 0, 1.06, 1.05, 0.66)
    for (let i = 0; i < 4; i++) {
      const a = group(base, 0, 0, 0, (i * PI) / 2 + PI / 4)
      rod(a, night, 0, 0.097, 0.211, 0.099, 0.09).rotation.z = PI / 2
      rod(a, band, 0, 0.1, 0.262, 0.06, 0.012).rotation.z = PI / 2
    }
    lathe(base, dark, 0, 0, 0, [
      [0, 0.039],
      [0.253, 0.039],
      [0.291, 0.079],
      [0.3, 0.134],
      [0.294, 0.199],
      [0, 0.2],
    ])
    panel(base, 'Drive', pearl)
    ring(base, band, 0, 0.311, 0, 0.168, 0.005)
    ring(base, band, 0, 0.139, 0, 0.296, 0.006)
    ring(base, led, 0, 0.168, 0, 0.305, 0.0022)
    box(base, visor, 0, 0.228, 0.293, 0.141, 0.038, 0.022, 0.011)
    for (let s of [-1, 1]) ball(base, dark, s * 0.049, 0.23, 0.304, 0.007)
    panel(base, 'Column', shell)
    ring(base, band, 0, 0.63, 0, 0.106, 0.004)
    rod(base, steel, 0, 0.626, 0, 0.092, 0.398)
    for (let j = 0; j < 6; j++) ring(base, night, 0, 0.657 + j * 0.016, 0, 0.092, 0.004)
    batch(base)
    const body = (this.body = group(root, 0, 0.718, 0)),
      torso = (this.torso = group(body))
    panel(torso, 'Pelvis', pearl)
    panel(torso, 'Diaphragm', fabric)
    panel(torso, 'Breast', pearl)
    panel(torso, 'Dart', parting)
    panel(torso, 'Collar', band)
    panel(torso, 'Neck', fabric)
    for (const side of [-1, 1]) {
      ball(torso, dark, side * 0.198, 0.452, 0, 0.062, 0.068, 0.067)
      const elbow = group(root)
      ball(elbow, dark, 0, 0, 0, 0.052)
      const handGroup = group(root)
      ball(handGroup, dark, 0, 0.109, 0, 0.035)
      this.arms.push({
        side,
        up: limb(root),
        down: limb(root, true),
        hand: handGroup,
        digits: hand(handGroup, side),
        elbow,
        shoulder: V(),
      })
    }
    batch(torso)
    this.head = group(body, 0, 0.67, 0)
    this.head.rotation.order = 'YXZ'
    this.status = headAssembly(this.head)
    root.position.set(
      villa ? 6.131 : studio ? 3.926 : garden ? 0.377 : 4.302,
      0,
      villa ? -1.48 : studio ? -1.457 : garden ? -1.488 : -1.826,
    )
    root.rotation.y = villa ? -0.81 : studio ? -1.12 : garden ? 0.518 : -0.655
    this.update(0)
  }
  get pos() {
    return this.root.position
  }
  private torsoPose(t: number) {
    const lift = clamp(this.focus.y - 0.86, -0.139, 0.113) * this.reach
    this.body.position.y = 0.718 + lift + 0.005 * Math.sin(t * 1.9)
    // Lean the torso into a long, low reach before extending the telescoping links.
    const range = this.reach ? Math.hypot(this.pos.x - this.focus.x, this.pos.z - this.focus.z) : 0
    const bend = clamp((range - 0.54) * 0.75 + Math.max(0, 0.73 - this.focus.y) * 0.46, 0, 0.315)
    this.body.rotation.x = (0.14 + bend) * this.reach + 0.014 * this.speed
  }
  // A trial pose runs the same kinematics as rendering without advancing animation.
  previewArms(t: number) {
    this.torsoPose(t)
    this.solveArms(t, 0, 0)
  }
  update(t: number, working = false, waiting = false, gripRadius = 0) {
    if (working) this.greetedAt = -10
    const elapsed = t - this.greetedAt
    const wave = elapsed >= 0 && elapsed < 2.55 ? Math.min(1, elapsed / 0.51, (2.55 - elapsed) / 0.55) : 0
    const raised = wave * wave * (3 - 2 * wave)
    const joy = !working && t - this.pleasedAt < 2.35
    this.pleased = joy
    this.torsoPose(t)
    const tilt = waiting
      ? 0.181
      : working
        ? 0
        : joy
          ? -0.148
          : 0.09 * Math.sin(0.81 * t + 0.38) * (0.62 + 0.38 * Math.cos(0.58 * t))
    this.tilt += (tilt - this.tilt) * 0.1
    const reach = Math.max(this.reach, this.otherReach)
    let yaw = 0.115 * Math.sin(0.8 * t)
    let pitch = 0.044 + 0.027 * Math.sin(t * 0.93)
    if (reach > 0) {
      // Express the active hand target in the tilting torso's coordinates.
      const point = this.reach >= this.otherReach ? this.focus : this.otherFocus
      const aim = this.body.worldToLocal(point.clone()).sub(this.head.position)
      const distance = Math.hypot(aim.x, aim.z)
      const lookDown = Math.atan2(0.072 - aim.y, distance) - 0.16
      yaw += (clamp(Math.atan2(aim.x, aim.z), -0.69, 0.69) - yaw) * reach
      pitch += (clamp(lookDown, -0.14, 0.46) - pitch) * reach
    }
    const nod = joy ? 0.12 * Math.sin(PI * clamp((t - this.pleasedAt) * 1.36, 0, 1)) : 0
    this.head.rotation.z = this.tilt
    this.head.rotation.y += (yaw - this.head.rotation.y) * 0.14
    this.head.rotation.x += (pitch + nod - this.head.rotation.x) * 0.18
    this.status.emissiveIntensity =
      (waiting ? 1.8 : joy ? 2.6 : working ? 1.15 : 0.75) * (1 + 0.24 * Math.sin(t * (waiting ? 5 : 2.1)))
    this.solveArms(t, raised, gripRadius)
  }
  private solveArms(t: number, raised: number, gripRadius: number) {
    const elapsed = t - this.greetedAt
    for (const a of this.arms) {
      const s = a.side
      const tool = this.tool ?? (gripRadius > 0 ? 'water' : undefined)
      const cradle =
        s !== this.primary &&
        this.support > 0 &&
        tool &&
        tool !== 'handle' &&
        tool !== 'cloth' &&
        tool !== 'linen'
          ? tool
          : undefined
      const main = s === this.primary || paired(tool)
      const amt = main ? this.reach : cradle ? T.MathUtils.smoothstep(this.support, 0, 0.54) : this.otherReach
      const shoulder = this.root.worldToLocal(this.body.localToWorld(V(0.262 * s, 0.452, 0)))
      a.shoulder.copy(shoulder)
      const hand = V(0.247 * s, 0.508, 0.064 + this.speed * 0.023 * Math.sin(6 * t) * s)
      const goal = this.root.worldToLocal((main || cradle ? this.focus : this.otherFocus).clone())
      const restY = hand.y
      const extend = tool && !['cloth', 'linen', 'handle'].includes(tool)
      hand.lerp(goal, extend ? T.MathUtils.smoothstep(amt, 0.27, 1) : amt)
      // Raise the empty hand first so the fingertips clear the table edge on both approach and exit.
      if (amt > 0 && amt < 1) {
        const height = extend ? 1 - (1 - amt) ** 5 : cradle ? amt : 1 - (1 - amt) ** 2.7
        hand.y = restY + (goal.y - restY) * height + (extend ? 0.132 : 0.048) * Math.sin(PI * amt)
      }
      a.hand.rotation.set(-0.165, -1.77 * s, -0.039 * s)
      const grasp = V()
      const mode = main || tool === 'linen' ? tool : 'handle'
      const pose = cradle
        ? cradlePose(
            cradle,
            s,
            this.support,
            this.across ? itemSpec[cradle].d : itemSpec[cradle].w,
            itemSpec[cradle].h,
            this.across,
          )
        : amt > 0 && mode
          ? graspPose(mode, s, main ? this.grip : this.handleGrip, main ? this.twist : 0, this.across)
          : undefined
      if (pose && main && tool === 'mug' && this.tipCup) {
        const tilt = new T.Quaternion().setFromAxisAngle(
          V(-1, 0, 0).applyAxisAngle(V(0, 1, 0), -this.root.rotation.y),
          this.tipCup,
        )
        pose.rotation.premultiply(tilt)
        pose.offset.applyQuaternion(tilt)
      }
      if (pose) {
        a.hand.quaternion.slerp(pose.rotation, amt)
        grasp.copy(pose.offset).multiplyScalar(-amt)
        hand.sub(grasp)
      }
      if (s > 0 && raised > 0) {
        const wag = Math.sin(8.9 * elapsed)
        hand.lerp(V(0.535 + 0.085 * wag, 1.476 + 0.021 * Math.cos(8.9 * elapsed), 0.29), raised)
        a.hand.quaternion.slerp(
          new T.Quaternion().setFromEuler(new T.Euler(0.15, 0.023, PI - 0.4 * wag)),
          raised,
        )
      }
      const wristOffset = V(0, 0.109, 0).applyQuaternion(a.hand.quaternion)
      const wrist = hand.clone().add(wristOffset),
        dir = wrist.clone().sub(shoulder)
      const len = clamp(dir.length(), 0.08, 0.94)
      dir.normalize()
      wrist.copy(shoulder).addScaledVector(dir, len)
      a.hand.position.copy(wrist).sub(wristOffset)
      const out = V(0.4 * s, -0.72, -1)
      out.addScaledVector(dir, -out.dot(dir)).normalize()
      if (this.swivel && (main || cradle)) out.applyAxisAngle(dir, s * this.swivel * amt)
      // Short resting links slide out to the original reach envelope.
      const span = Math.max(0.225, len * 0.5 + 0.007)
      const mid = shoulder
        .clone()
        .lerp(wrist, 0.5)
        .addScaledVector(out, Math.sqrt(Math.max(0, Math.min(0.472, span) ** 2 - (len * len) / 4)))
      a.up(shoulder, mid)
      a.down(mid, wrist)
      a.elbow.position.copy(mid)
      a.digits.curl(0.085 + 0.115 * this.speed, amt, pose)
      if (cradle) {
        this.supportPad.set(0, 0.032, padHeight)
        a.hand.localToWorld(this.supportPad)
        this.supportNormal.set(0, 0, 1).transformDirection(a.hand.matrixWorld)
      }
      if (s === this.primary) this.palm.copy(this.root.localToWorld(a.hand.position.clone().add(grasp)))
    }
  }
}
