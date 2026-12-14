import { fountain as f } from './drinks'

// Metres in the dispenser frame. The origin is on the counter under the
// outlet, +Z points towards the robot. Leave the front of the bay open.
export const cabinet = {
  foot: [0, 0.009, -0.137, 0.301, 0.018, 0.478],
  tray: [0, 0.022, -0.14, 0.314, 0.027, 0.496],
  grid: [0, 0.035, -0.017, 0.268, 0.006, 0.211],
  back: [0, 0.256, -0.247, 0.314, 0.485, 0.28],
  liner: [0, 0.202, -0.106, 0.258, 0.33, 0.012],
  head: [0, 0.423, -0.094, 0.314, 0.145, 0.326],
  plate: [0, 0.352, -0.025, 0.264, 0.013, 0.142],
  trim: [0, 0.426, 0.065, 0.288, 0.111, 0.012],
  glass: [0, 0.426, 0.071, 0.283, 0.106, 0.013],
  lid: [0, 0.499, -0.245, 0.273, 0.01, 0.229],
  tab: [0, 0.505, -0.16, 0.077, 0.005, 0.015],
} as const
export const spout = [
  [0, 0.345, 0, 0.033, 0.016, 0.035],
  [0, 0.333, 0, 0.024, 0.016, 0.029],
  [0, 0.322, 0, 0.0135, 0.018, 0.018],
  [0, f.nozzle, 0, 0.0085, 0.003, 0.0085],
] as const

// Cover the raised drip ribs and brass ring, and the vertical grille.
// The liquid and indicator lights are not solid.
export const trayTop = 0.0438
export const dispenserBoxes = [
  ...Object.values(cabinet),
  [0, (0.038 + trayTop) / 2, -0.017, 0.268, trayTop - 0.038, 0.211],
  [0, 0.186, -0.099, 0.24, 0.285, 0.006],
] as const
