import { home, roomAt, studio, garden, villa, suite } from './residence'
import * as T from 'three'
import { PI, box, group, walnut, oak, gold, paint, stone, batch } from './form'
import type { Point } from './house'

export const bathCenters = studio || villa ? [-2.88] : [-2.88, 1.775]
export const bedroomX = -0.555
const shared = home.wing.find((r) => r.label === '公卫')!
export const publicDoor = { x: shared.entry!, z: 1.107, width: shared.width!, side: false }
export const suiteDoor = { x: suite.left, z: 1.943, width: 1.074, side: true }
export const backRooms = roomAt

// Paired leaves retreat into pockets in the wall. A vertical door frame also
// caps the opening where the bedroom adjoins the private bathroom.
export function privacyDoors(scene: T.Scene) {
  const panel = paint(studio ? 0x849fab : garden ? 0x976847 : villa ? 0x966e50 : 0x98a5a0, 0.33, 0.2)
  const glass = paint(studio ? 0xcedeeb : garden ? 0xd69862 : villa ? 0xc79c65 : 0xadc1b9, 0.29, 0.19)
  const baths = studio ? [publicDoor] : [publicDoor, suiteDoor]
  const privateEntries = home.wing
    .filter((z) => z.entry !== undefined && !['书房', '公卫', '餐厅'].includes(z.label))
    .map((z) => ({ x: z.entry!, z: 1.107, width: z.width!, side: false }))
  if (studio) privateEntries.push({ x: -2.23, z: -1.23, width: 1.16, side: false })
  const gates = [...baths, ...privateEntries].map((d) => {
    const frame = group(scene, d.x, 0, d.z, d.side ? -PI / 2 : 0)
    for (const s of [-1, 1]) box(frame, walnut, (s * d.width) / 2, 1.187, 0, 0.069, 2.398, 0.17)
    box(frame, walnut, 0, 2.365, 0, d.width + 0.041, 0.072, 0.17)
    box(frame, 0xe8e2d8, 0, 2.677, 0, d.width, 0.56, 0.116, 0, false)
    box(frame, stone, 0, 0.014, 0, d.width, 0.028, 0.183)
    for (const sign of [-1, 1]) {
      box(frame, gold, 0, 0.028, sign * 0.066, d.width, 0.004, 0.006)
      box(frame, walnut, 0, 2.325, sign * 0.028, d.width, 0.013, 0.015)
      box(frame, gold, sign * (d.width * 0.5 - 0.024), 2.302, 0, 0.019, 0.031, 0.075)
      for (const y of [0.155, 1.167, 2.22])
        box(frame, gold, sign * d.width * 0.5, y, -0.088, 0.021, 0.021, 0.009, 0.004)
    }
    const side = d.side ? 1 : -1
    const plateX = side * (d.width / 2 + 0.125)
    box(frame, stone, plateX, 1.232, -0.071, 0.1, 0.112, 0.017, 0.006)
    for (let i of [-1, 1]) box(frame, panel, plateX + i * 0.02, 1.227, -0.083, 0.036, 0.069, 0.01, 0.004)
    box(frame, gold, plateX + 0.02, 1.246, -0.09, 0.014, 0.003, 0.005)
    batch(frame)
    const sides = [-1, 1].map((s) => {
      const leaf = group(frame, s * d.width * 0.25, 0, 0)
      box(
        leaf,
        d === publicDoor ? panel : studio ? 0xe4e9e3 : villa ? walnut : oak,
        0,
        1.171,
        0,
        d.width / 2,
        2.33,
        0.038,
      )
      if (studio) {
        for (const y of [0.34, 0.65, 1.68, 1.99])
          box(leaf, d === publicDoor ? glass : panel, 0, y, 0, d.width / 2 - 0.065, 0.016, 0.043)
      } else if (garden) {
        for (let j = 0; j < 7; j++)
          box(leaf, walnut, 0, 0.206 + j * 0.322, 0, d.width / 2 - 0.067, 0.03, 0.052)
        for (const u of [-1, 1])
          box(leaf, walnut, u * (d.width * 0.25 - 0.045), 1.171, 0, 0.021, 2.184, 0.052)
      } else if (villa) {
        for (const u of [-1, 1]) box(leaf, gold, u * (d.width * 0.25 - 0.054), 1.171, 0, 0.011, 2.184, 0.051)
        for (const y of [0.105, 2.224]) box(leaf, gold, 0, y, 0, d.width / 2 - 0.098, 0.011, 0.051)
      } else
        for (let j = 0; j < 12; j++) {
          const x = s * (0.071 - j * 0.025)
          box(leaf, d === publicDoor ? glass : walnut, x, 1.176, 0, 0.011, 2.28, 0.049)
        }
      box(leaf, walnut, -s * (d.width * 0.25 - 0.02), 1.173, 0, 0.039, 2.333, 0.063)
      for (const z of [-0.033, 0.033])
        box(leaf, gold, -s * (d.width * 0.25 - 0.057), 1.08, z, 0.015, 0.381, 0.023, 0.006)
      for (const m of [-1, 1]) {
        const handle = -s * (d.width * 0.25 - 0.057)
        box(leaf, walnut, handle, 1.08, m * 0.021, 0.052, 0.409, 0.009, 0.004)
        for (const y of [0.901, 1.259]) box(leaf, gold, handle, y, m * 0.033, 0.033, 0.026, 0.026, 0.004)
        box(leaf, gold, 0, 0.065, m * 0.021, d.width * 0.5 - 0.08, 0.004, 0.005)
      }
      leaf.userData.articulated = true
      leaf.userData.component = '室内移门'
      batch(leaf)
      return { s, leaf }
    })
    return { d, sides, fraction: 0 }
  })
  function update(dt: number, robot: Point, visitor?: Point) {
    for (const door of gates) {
      const { d } = door
      const near = (p: Point) => {
        const x = Math.abs(p.x - d.x),
          z = Math.abs(p.z - d.z)
        return d.side ? x < 0.92 && z < 0.775 && p.z > 1.16 : z < 0.88 && x < 0.807
      }
      const target = near(robot) || (visitor && near(visitor)) ? 1 : 0
      door.fraction = T.MathUtils.damp(door.fraction, target, 13, dt)
      if (Math.abs(door.fraction - target) < 0.00001) door.fraction = target
      const open = door.fraction * door.fraction * (3 - 2 * door.fraction)
      for (const { leaf, s } of door.sides) {
        if (studio && !d.side && d !== publicDoor) {
          // In the compact home the two panels stack in one side pocket.
          const side = d.z < 0 ? 1 : d.x < 0 ? -1 : 1
          leaf.position.x = T.MathUtils.lerp(s * d.width * 0.25, side * d.width * 0.752, open)
          leaf.position.z = s * 0.029
        } else leaf.position.x = s * (d.width * 0.25 + open * d.width * 0.502)
      }
    }
  }
  // A moving leaf is not a permanent object for the navigator.
  function isPanel(p: Point) {
    return gates.some(
      ({ d, fraction }) =>
        fraction < 0.97 &&
        (d.side
          ? Math.abs(p.x - d.x) < 0.061 && Math.abs(p.z - d.z) < d.width / 2
          : // Offset sliding leaves in the compact layout have 29 mm of stagger
            // plus a projecting pull. Filter their full moving profile.
            Math.abs(p.z - d.z) < (studio && d !== publicDoor ? 0.081 : 0.061) &&
            Math.abs(p.x - d.x) < d.width / 2),
    )
  }
  return { update, doors: gates.slice(0, baths.length), gates, isPanel }
}
