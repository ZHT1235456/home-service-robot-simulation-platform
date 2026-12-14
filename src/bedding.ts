import * as T from 'three'
import { V, cloth, terra, sage, group, clamp } from './form'
import { fabric } from './softgoods'
import { type Bedroom, bedsByRoom } from './bed-tasks'
import type { Stage } from './stage'

// Each bed has its own morph targets. Preserve seams, underside and texture coordinates
// of the shared fabric models. Both layers share the same displacement field in metres.
function deform(piece: T.Mesh, runner: boolean, seed: number) {
  const geometry = (piece.geometry = piece.geometry.clone())
  const position = geometry.getAttribute('position')
  const targets = [position.clone(), position.clone()]
  for (let i = 0; i < position.count; i++) {
    const u = position.getX(i),
      x = u * piece.scale.x,
      z = piece.position.z - position.getY(i) * piece.scale.y
    const t = T.MathUtils.smoothstep(z, -0.58, 0.89)
    const wave = Math.sin(10 * x - 4 * z + seed) + 0.34 * Math.sin(22 * x + 7 * z)
    const crest = Math.exp(-Math.pow((z - 0.24 - 0.155 * Math.sin(6 * x + seed)) / 0.174, 2))
    const dx = t * (0.074 * Math.sin(5 * z + seed) + 0.036 * Math.cos(7 * x)) - 0.052 * u * t
    const dz = t * (-0.185 + 0.036 * wave + 0.158 * u - 0.047 * crest) + (runner ? -0.024 + 0.081 * u : 0)
    const dy =
      0.018 * t + 0.092 * crest + 0.032 * t * (0.61 + 0.39 * wave) + 0.009 * Math.cos(23 * x + 9 * z) * t
    const lift = T.MathUtils.smoothstep(z, 0.03, 0.79) * (1 - 0.74 * Math.pow(2 * u, 4))
    const set = (j: number, a: number, b: number, c: number) =>
      targets[j].setXYZ(
        i,
        u + a / piece.scale.x,
        position.getY(i) - c / piece.scale.y,
        position.getZ(i) + b / piece.scale.z,
      )
    set(0, dx, dy, dz)
    set(1, 0, 0.114 * lift, -0.044 * lift)
  }
  geometry.morphAttributes.position = targets
  geometry.morphAttributes.normal = targets.map((pos) => {
    const g = new T.BufferGeometry()
    g.setIndex(geometry.index)
    g.setAttribute('position', pos)
    g.computeVertexNormals()
    return g.getAttribute('normal') as T.BufferAttribute
  })
  piece.updateMorphTargets()
  geometry.computeBoundingSphere()
  return piece
}

export class Bedding {
  readonly root: T.Group
  readonly duvet: T.Mesh
  readonly runner: T.Mesh
  readonly task
  readonly stance
  readonly anchors: number[][] = []
  progress = 0
  lift = 0
  constructor(
    scene: T.Object3D,
    readonly name: Bedroom,
    x: number,
    z: number,
    readonly width: number,
    readonly yaw: number,
  ) {
    this.task = bedsByRoom[name]
    const root = (this.root = group(scene, x, 0, z, yaw))
    root.userData.bedTask = this.task
    const seed = width * 2.4
    this.duvet = deform(
      fabric(root, 'Duvet', cloth, 0, 0.641, 0.295, width + 0.144, 1.653, 0.227, true),
      false,
      seed,
    )
    this.runner = deform(
      fabric(root, 'Runner', width > 1.7 ? sage : terra, 0, 0.745, 0.675, width + 0.202, 0.538, 0.122, true),
      true,
      seed,
    )
    this.stance = this.local(0, 0, 1.49)
    // Track material points on the upper surface of the runner, even while lifting.
    const r = this.runner,
      attr = r.geometry.getAttribute('position')
    r.updateMatrix()
    for (const side of [-1, 1]) {
      const band = []
      for (let j = 0; j <= 16; j++) {
        let best = -1,
          bestD = Infinity
        const u = -side * (0.17 + (0.22 * j) / 16),
          v = 0.838 - 0.043 * Math.sin((j * Math.PI) / 16)
        for (let i = 0; i < attr.count; i++) {
          const p = V().fromBufferAttribute(attr, i).applyMatrix4(r.matrix)
          const d = (p.x - u) ** 2 + (p.z - v) ** 2 - 0.012 * (p.y - 0.75)
          if (d < bestD) {
            bestD = d
            best = i
          }
        }
        band.push(best)
      }
      this.anchors.push(band)
    }
    this.set(0)
  }
  local(x: number, y: number, z: number) {
    return this.root.localToWorld(V(x, y, z))
  }
  get made() {
    return this.progress >= 0.9999
  }
  set(value: number, lift = 0) {
    this.progress = clamp(value, 0, 1)
    this.lift = lift
    for (const part of [this.duvet, this.runner]) {
      part.morphTargetInfluences![0] = 1 - this.progress
      part.morphTargetInfluences![1] = lift
    }
  }
  contact(side: number, spread: number) {
    const a = this.anchors[side < 0 ? 0 : 1],
      t = clamp(spread, 0, 1) * (a.length - 1)
    const j = Math.min(a.length - 2, Math.floor(t))
    const vertex = (i: number) => this.runner.getVertexPosition(a[i], V())
    return this.runner.localToWorld(vertex(j).lerp(vertex(j + 1), t - j))
  }
  workView(stage: Stage) {
    // Look along the side of the bed so the robot never hides the contact area.
    const wide = this.width > 1.7
    stage.detail(
      this.name + '整理特写',
      this.local(wide ? 1.54 : 1.22, 1.67, wide ? 0.02 : 0.19),
      this.local(0, 0.89, 0.96),
      wide ? 55 : 61,
    )
  }
  view(stage: Stage) {
    const headOn = this.yaw === Math.PI
    stage.detail(
      this.name + '床铺',
      this.local(headOn ? -0.14 : 0.48, 2.54, headOn ? 1.88 : 1.76),
      this.local(0, 0.78, 0.14),
      headOn ? 59 : 64,
    )
  }
}
