import * as T from 'three'
import { PI, V, group, paint, box, lathe, rod, ring, ao, steel, gold, batch, clamp } from './form'
import type { Stage } from './stage'
import { bathCenters } from './wing'
import { villa } from './residence'

export type LidPart = 'lid' | 'seat'
export class Toilet {
  readonly base: T.Group
  readonly lid: T.Group
  readonly seat: T.Group
  open = false
  raised = false
  private cover = 0
  private rim = 0
  constructor(
    scene: T.Scene,
    readonly name: string,
    readonly index: number,
    x: number,
    z: number,
    readonly height: number,
  ) {
    const base = (this.base = group(scene, x, 0, z, PI / 2))
    const china = paint(index ? 0xf8f4ed : 0xf7fafb, 0.19, 0.035),
      metal = index ? gold : steel
    const fixed = group(base)
    const h = height
    ao(fixed, 0, h + 0.002, 0.345, 0.68, 0.991)
    box(fixed, china, 0, h + 0.383, 0.092, 0.404, 0.755, 0.168, 0.048)
    box(fixed, china, 0, h + 0.765, 0.094, 0.418, 0.034, 0.181, 0.014)
    rod(fixed, metal, 0, h + 0.785, 0.091, 0.042, 0.008)
    rod(fixed, china, 0, h + 0.79, 0.091, 0.036, 0.004)
    box(fixed, metal, 0, h + 0.793, 0.091, 0.0016, 0.002, 0.069)
    // Continuous glazed cross-section, including the inner wall and water trap.
    lathe(
      fixed,
      china,
      0,
      h,
      0.422,
      [
        [0.139, 0],
        [0.144, 0.012],
        [0.129, 0.134],
        [0.135, 0.198],
        [0.18, 0.269],
        [0.197, 0.342],
        [0.2, 0.379],
        [0.199, 0.391],
        [0.195, 0.397],
        [0.156, 0.397],
        [0.147, 0.391],
        [0.143, 0.371],
        [0.143, 0.333],
        [0.113, 0.26],
        [0.077, 0.225],
        [0.053, 0.209],
        [0.038, 0.149],
        [0, 0.148],
      ],
      1.298,
    )
    rod(fixed, paint(0x94bcbc, 0.103, 0.21), 0, h + 0.24, 0.422, 0.094, 0.002, 0.094, 64).scale.z = 1.298
    ring(fixed, paint(0xc5e9ea, 0.21), 0, h + 0.241, 0.422, 0.092, 0.0016).scale.y = 1.298
    const seat = (this.seat = group(base, 0, h + 0.414, 0.243))
    const lid = (this.lid = group(base, 0, h + 0.453, 0.218))
    for (const side of [-1, 1]) {
      rod(fixed, metal, side * 0.128, h + 0.409, 0.218, 0.022, 0.038)
      rod(fixed, metal, side * 0.128, h + 0.433, 0.23, 0.018, 0.05).rotation.z = PI / 2
      box(lid, china, side * 0.099, 0, 0.047, 0.049, 0.021, 0.109, 0.01)
      box(seat, china, side * 0.097, 0.008, 0.056, 0.049, 0.018, 0.119, 0.008)
      for (const k of [-1, 1]) {
        box(lid, 0xd4d6d2, side * 0.112, -0.014, 0.182 + k * 0.116, 0.019, 0.008, 0.04, 0.004)
        box(seat, 0xd4d6d2, side * 0.132, -0.012, 0.204 + k * 0.111, 0.021, 0.009, 0.041, 0.004)
      }
    }
    lathe(
      seat,
      china,
      0,
      0.006,
      0.21,
      [
        [0.139, -0.013],
        [0.181, -0.013],
        [0.192, -0.01],
        [0.194, -0.003],
        [0.193, 0.006],
        [0.181, 0.012],
        [0.15, 0.013],
        [0.136, 0.01],
        [0.131, 0.004],
        [0.132, -0.008],
        [0.139, -0.013],
      ],
      1.17,
    )
    lathe(
      lid,
      china,
      0,
      0,
      0.217,
      [
        [0, -0.008],
        [0.163, -0.008],
        [0.193, -0.01],
        [0.199, -0.008],
        [0.201, 0],
        [0.197, 0.009],
        [0.179, 0.012],
        [0.1, 0.018],
        [0, 0.019],
      ],
      1.217,
    )
    for (const part of [fixed, seat, lid]) {
      batch(part)
      part.userData.toilet = index
      part.userData.part = part === seat ? 'seat' : 'lid'
    }
  }
  view(stage: Stage) {
    const local = (x: number, y: number, z: number) => this.base.localToWorld(V(x, y, z))
    stage.detail(this.name + '马桶', local(-0.497, 1.198, 1.258), local(0, 0.49, 0.397), 52)
  }
  set(which: LidPart, on: boolean) {
    if (which === 'lid') {
      this.open = on
      if (!on) this.raised = false
    } else {
      this.raised = on
      if (on) this.open = true
    }
  }
  restore(state?: boolean[]) {
    this.open = state?.[0] === true
    this.raised = this.open && state?.[1] === true
    this.cover = Number(this.open)
    this.rim = Number(this.raised)
    this.step(0)
  }
  step(dt: number) {
    const advance = (v: number, on: boolean) => clamp(v + dt * (on ? 1.42 : -1.08), 0, 1)
    // The two hinges share a swept volume. Keep the cover ahead of the seat.
    if (this.open || this.rim === 0) this.cover = advance(this.cover, this.open)
    if (!this.raised || this.cover === 1) this.rim = advance(this.rim, this.raised)
    this.lid.rotation.x = -1.61 * T.MathUtils.smoothstep(this.cover, 0, 1)
    this.seat.rotation.x = -1.495 * T.MathUtils.smoothstep(this.rim, 0, 1)
  }
}
export function installToilets(scene: T.Scene) {
  const list = bathCenters.map((x, i) => new Toilet(scene, i ? '主卫' : '公卫', i, x - 0.706, 3.311, 0.022))
  if (villa) list.push(new Toilet(scene, '主卫', 1, 1.112, 2.962, 0.018))
  return list
}
