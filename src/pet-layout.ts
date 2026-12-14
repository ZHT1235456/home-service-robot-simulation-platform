import { home } from './residence'
import { catBowl, dogBowl } from './bowl-flow'

// The pet corner faces east. Local bowl X points north (-world Z),
// and local Z measures distance from the wall (+world X).
export function petLayout(h: typeof home) {
  return h.pet === '柯基'
    ? {
        x: -6.615,
        z: h.petZ,
        width: 0.63,
        length: 1.292,
        height: 1.03,
        bowlX: 0.128,
        bowlZ: 0.062,
        profile: dogBowl,
      }
    : {
        x: -6.625,
        z: h.petZ,
        width: 0.571,
        length: 0.864,
        height: 0.615,
        bowlX: 0.206,
        bowlZ: 0.066,
        profile: catBowl,
      }
}
export const station = petLayout(home)
