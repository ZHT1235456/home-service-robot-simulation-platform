import { V } from './form'
import { dog, home } from './residence'
import { station } from './pet-layout'
import type { Stage } from './stage'

export const cornerName = dog ? '柯基生活区' : home.pet + '饮水站'
export const bowlName = home.pet + '水碗'
export type PetView = 'overview' | 'panel' | 'bed' | 'bowl'

// Keep the west-wall fittings visible even when the robot is parked in front of them.
export function petView(s: Stage, view: PetView) {
  const { x, z, bowlX, bowlZ } = station
  if (!home.pet) return
  const panel = view === 'panel'
  if (!dog) {
    if (view === 'bowl') s.detail(bowlName, V(-6.077, 0.551, z - 0.354), V(-6.553, 0.221, z - 0.207), 36)
    else s.detail(cornerName, V(-5.958, 0.684, z - 0.349), V(-6.63, 0.28, z + (panel ? -0.152 : 0.034)), 49)
    return
  }
  const bot = s.robot.pos
  const parked = bot.x < x + 1.55 && Math.abs(bot.z - z) < 0.66 && bot.y < 1.0
  if (view === 'bowl') {
    s.detail(bowlName, V(x + 0.655, 0.552, z - 0.337), V(x + bowlZ, 0.164, z - bowlX - 0.139), 41)
  } else if (view === 'bed') {
    s.detail(
      '柯基软窝',
      V(x + (parked ? 0.665 : 0.881), 0.546, z + (parked ? 0.428 : 0.222)),
      V(x, 0.304, z + 0.343),
      parked ? 64 : 56,
    )
  } else if (parked) {
    s.detail(cornerName, V(x + 0.761, 0.63, z - 0.482), V(x + 0.008, 0.292, z - (panel ? 0.225 : 0.052)), 64)
  } else {
    s.detail(
      cornerName,
      V(x + 1.19, 0.727, z - 0.32),
      V(x, 0.35, z - (panel ? 0.275 : 0.023)),
      panel ? 55 : 51,
    )
  }
}
