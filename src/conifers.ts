import * as T from 'three'
import { PI, mesh, rng } from './form'

// The distant tree line only needs a silhouette. Offset the leaders and build
// overlapping, forked boughs with shaded undersides in one vertex-coloured mesh.
const canopy = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
export function conifer(
  parent: T.Object3D,
  x: number,
  y: number,
  z: number,
  height: number,
  tint: number,
  seed: number,
) {
  const r = rng(7723 + seed * 375)
  const pos: number[] = [],
    colors: number[] = []
  const color = new T.Color(tint)
  const point = (a: number, radius: number, h: number, light: number) => {
    pos.push(Math.cos(a) * radius, h, Math.sin(a) * radius)
    colors.push(color.r * light, color.g * light, color.b * light)
  }
  for (let level = 0; level < 9; level++) {
    const q = level / 9
    const trunk = 0.283 + q * 0.698
    const span = (0.245 - 0.183 * q) * (0.805 + 0.313 * r())
    const limbs = 13 - Math.floor(q * 6)
    for (let j = 0; j < limbs; j++) {
      const a = ((j + 0.28 * r()) * 2 * PI) / limbs + level * 1.17
      const w = (PI / limbs) * 1.63
      const slope = trunk - 0.022 - r() * 0.061
      const tip = span * (0.744 + 0.357 * r())
      const hue = 0.648 + 0.43 * r() + q * 0.204
      const split = tip * (0.46 + 0.295 * r())
      const peak = Math.min(1.02, trunk + 0.114 + 0.047 * r())
      for (const side of [-1, 1]) {
        point(a, 0.012, peak, hue * 1.16)
        point(a, tip, slope, hue * 0.843)
        point(a + side * w, split, slope + 0.045, hue * 0.73)
        point(a, 0.02, trunk, hue * 0.71)
        point(a + side * w * 0.57, tip * 0.968, slope + 0.021 + r() * 0.045, hue)
        point(a + side * w, split, slope + 0.011, hue * 0.79)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const model = mesh(parent, canopy, geo, x, y, z, false)
  model.scale.setScalar(height)
}
