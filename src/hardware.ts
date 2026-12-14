import * as T from 'three'
import {
  PI,
  V,
  group,
  box,
  ring,
  ball,
  rod,
  curve,
  link,
  batch,
  night,
  steel,
  gold,
  walnut,
  glow,
  oak,
  stone,
  cloth,
  paint,
} from './form'
import { home, villa, studio, officeDX } from './residence'
import { bathCenters } from './wing'

// Each group is centred on the fixture. It shares its scene materials, but
// bolts, controls and other millimetre-scale parts disappear at a distance.
export function hardware(scene: T.Scene) {
  function near(x: number, y: number, z: number, build: (g: T.Group) => void, range = 4.8) {
    const lod = new T.LOD()
    lod.position.set(x, y, z)
    const model = new T.Group()
    lod.addLevel(model, 0)
    lod.addLevel(new T.Object3D(), range, 0.12)
    scene.add(lod)
    build(model)
    model.traverse((o) => {
      if (o instanceof T.Mesh) o.castShadow = false
    })
    batch(model)
  }
  near(
    -5.24,
    0.908,
    -4.56,
    (p) => {
      const g = group(p, 5.24, -0.908, 4.56)
      // Glass saucepan lid, knob, vent and twin riveted handles.
      const pot = group(g, -6.06, 1.075, -4.55)
      ball(pot, paint(0x72807b, 0.14, 0.71), 0, 0.002, 0, 0.134, 0.032, 0.134)
      rod(pot, gold, 0, 0.038, 0, 0.013, 0.023)
      rod(pot, night, 0, 0.057, 0, 0.036, 0.018, 0.031)
      ring(pot, gold, 0.092, 0.025, 0, 0.006, 0.002)
      for (const i of [-1, 1]) {
        curve(
          pot,
          steel,
          [
            [0.129 * i, -0.046, -0.051],
            [0.189 * i, -0.032, -0.051],
            [0.206 * i, -0.029, 0],
            [0.189 * i, -0.032, 0.051],
            [0.129 * i, -0.046, 0.051],
          ],
          0.009,
        )
        for (const j of [-1, 1]) ball(pot, gold, 0.129 * i, -0.046, j * 0.051, 0.013)
      }
      for (let i = 0; i < 12; i++)
        box(g, i < 5 ? glow : steel, -5.837 + i * 0.022, 0.92, -4.331, 0.014, 0.002, 0.006)
      for (const x of [-6.111, -5.976, -5.557]) {
        ring(g, steel, x, 0.92, -4.333, 0.019, 0.002)
        box(g, glow, x, 0.922, -4.333, 0.014, 0.003, 0.002)
      }
      box(g, walnut, -5.142, 0.041, -4.273, 3.279, 0.039, 0.026)
      const outlet = group(g, -6.493, 1.348, -4.934)
      box(outlet, stone, 0, 0, 0.013, 0.196, 0.096, 0.016, 0.006)
      for (const x of [-0.044, 0.044])
        for (const i of [-1, 0, 1])
          box(outlet, steel, x + i * 0.012, i ? -0.009 : 0.012, 0.022, 0.004, 0.013, 0.003).rotation.z =
            i * 0.48
    },
    5.7,
  )

  near(
    -5.6 + officeDX,
    1.025,
    4.494,
    (p) => {
      const desk = group(p, 5.6, -1.025, -4.494)
      box(desk, night, -5.307, 0.851, 4.263, 0.007, 0.008, 0.022)
      rod(desk, steel, -5.307, 0.854, 4.254, 0.009, 0.009).rotation.z = PI / 2
      box(desk, steel, -5.641, 0.843, 4.204, 0.151, 0.008, 0.015)
      for (let i = 0; i < 5; i++)
        rod(desk, i % 2 ? gold : steel, -6.346 + i * 0.019, 1.061, 4.204, 0.0046, 0.018)
      for (let x of [-6.372, -4.275])
        for (let z of [4.201, 4.774]) rod(desk, night, x, 0.018, z, 0.043, 0.028)
    },
    5.6,
  )

  for (const center of bathCenters)
    near(
      center,
      1.22,
      3.047,
      (p) => {
        const g = group(p, 0, -1.22, -0.006)
        const m = center === bathCenters[1] ? gold : steel
        // Shower jets and anti-slip drain grating.
        for (let i = 1; i <= 3; i++)
          for (let j = 0; j < 8 * i; j++) {
            const a = (PI * j) / (4 * i)
            rod(
              g,
              m,
              0.343 + 0.039 * i * Math.cos(a),
              2.183,
              1.47 + 0.039 * i * Math.sin(a),
              0.004,
              0.008,
              0.005,
              6,
            )
          }
        box(g, steel, 0, 0.025, 1.642, 1.04, 0.007, 0.091, 0.003)
        for (let j = -22; j <= 22; j++) box(g, night, 0.022 * j, 0.03, 1.642, 0.009, 0.003, 0.064)
        for (const i of [-1, 1]) {
          rod(g, m, 0.343 + i * 0.103, 1.116, 1.667, 0.03, 0.061).rotation.x = PI / 2
          box(g, glow, 0.343 + i * 0.103, 1.13, 1.636, 0.003, 0.013, 0.004)
          box(g, m, 0.694, 1.244 + 0.851 * i, 0.844, 0.055, 0.104, 0.026, 0.004)
          box(g, m, 0.633, 1.458, -0.247 + i * 0.264, 0.109, 0.038, 0.042)
        }
        rod(g, steel, -0.474, 0.878, -0.92, 0.033, 0.005)
      },
      4.5,
    )
  if (studio || villa)
    near(studio ? -1.575 : -5.335, 0.476, studio ? -4.536 : 4.536, (p) => {
      const a = group(p, 0, -0.476, 0, studio ? 0 : PI)
      for (let j = 0; j < 2; j++) {
        const x = -1.093 + j * 0.744
        for (const r of [0.194, 0.229, 0.251])
          ring(a, r < 0.23 ? night : steel, x, 0.462, 0.434, r, 0.01).rotation.x = 0
        rod(a, steel, x - 0.158, 0.813, 0.417, 0.04, 0.034).rotation.x = PI / 2
        box(a, glow, x - 0.159, 0.835, 0.434, 0.004, 0.018, 0.005)
        for (let i = 0; i < 8; i++) box(a, glow, x - 0.074 + i * 0.019, 0.817, 0.403, 0.008, 0.006, 0.005)
        box(a, night, x + 0.234, 0.463, 0.436, 0.036, 0.126, 0.024, 0.008)
        box(a, steel, x - 0.23, 0.458, 0.436, 0.037, 0.097, 0.021, 0.009)
        box(a, night, x, 0.124, 0.389, 0.655, 0.005, 0.004)
        for (const side of [-1, 1]) rod(a, steel, x + side * 0.26, 0.016, 0.283, 0.031, 0.032)
      }
      for (let j = 0; j < 3; j++) rod(a, walnut, 1.054 + 0.113 * j, 1.283, 0.04, 0.029, 0.034)
      for (let j = 0; j < 4; j++) {
        const g = group(a, -0.872 + 0.146 * j, 2.108, 0.896, 0.91)
        curve(
          g,
          gold,
          [
            [0, 0.021, 0],
            [0, 0.079, -0.027],
            [0, 0.123, 0.002],
            [0, 0.086, 0.024],
          ],
          0.004,
        )
        for (const i of [-1, 1]) link(g, oak, V(0, 0.02, 0), V(i * 0.195, -0.071, 0), 0.011)
        link(g, oak, V(-0.201, -0.071, 0), V(0.201, -0.071, 0), 0.008)
      }
    })
  near(
    4.862 + home.media,
    1.524,
    0.836,
    (g) => {
      for (const i of [-1, 1]) {
        box(g, steel, i * 0.831, -0.477, 0.007, 0.043, 0.012, 0.014)
        box(g, steel, i * 0.851, 0.468, 0.012, 0.021, 0.014, 0.012)
      }
      box(g, night, 0, -0.486, 0.004, 0.187, 0.019, 0.019, 0.004)
      box(g, glow, 0, -0.486, -0.007, 0.016, 0.005, 0.004)
    },
    4.15,
  )
}
