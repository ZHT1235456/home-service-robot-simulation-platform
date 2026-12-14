import { officeDX } from './residence'
import type { Solid } from './house'

// Coordinates inside the study case. Its front (+Z) faces world +X.
export const bookcase = { x: -6.691, z: 2.345, width: 1.8, depth: 0.38, level: 2 }
export const boardY = (i: number) => 0.055 + 0.395 * i
const thickness = 0.039
export function caseParts(
  w: number,
  part: (
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    depth: number,
    level?: number,
  ) => void,
) {
  part(0, 1.22, -0.143, w, 2.44, 0.07)
  for (const side of [-1, 0, 1]) part((side * (w - 0.033)) / 2, 1.22, 0, 0.033, 2.44, bookcase.depth)
  for (let i = 0; i <= 6; i++) part(0, boardY(i), 0, w, thickness, bookcase.depth, i)
}

// Only the clear part of the left bay can receive objects. The full cabinet
// remains a single obstacle for navigation. The surface excludes the back panel.
export const bookBay: Solid = {
  name: '书架',
  x: bookcase.x + officeDX + 0.041,
  z: bookcase.z + bookcase.width / 4,
  w: 0.298,
  d: 0.466,
  h: boardY(bookcase.level) + thickness / 2,
  fixed: true,
  top: true,
}
export const bookReturn = [bookBay.x + 0.027, bookBay.h, bookBay.z]
