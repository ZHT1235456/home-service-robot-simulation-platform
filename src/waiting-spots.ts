import { V } from './form'
import { locate, type Solid } from './house'
import { dist, hits } from './path'
import { home, diningRoom, studio, villa, garden } from './residence'
import { waitRoom, type WaitTask } from './standby'

// Each preference is local to the room or to a piece of furniture. The base
// still travels along its normal planned route, with live depth observations.
function anchors(k: WaitTask, blocks: Solid[]) {
  const furniture = (name: string) => blocks.find((b) => b.name === name)!
  const seat = furniture('沙发'),
    table = furniture('茶几')
  const ground = (x: number, z: number) => V(x, 0, z)
  const look = (x: number, z: number) => V(x, 0.86, z)
  switch (k) {
    case 'waitLounge':
    case 'waitTable':
      return {
        preferred: [
          ground(table.x, table.z + (k === 'waitTable' ? 1.01 : 1.32)),
          ground(2.65 + home.lounge, -1.16),
        ],
        face: k === 'waitTable' ? look(table.x, table.z) : look(seat.x, seat.z),
      }
    case 'waitSofa': {
      const dx = seat.w / 2 + 0.63,
        dz = seat.d / 2 + 0.63
      const preferred =
        seat.d > seat.w
          ? [ground(seat.x, seat.z + dz), ground(seat.x - dx, seat.z + 0.48), ground(seat.x + dx, seat.z)]
          : [
              ground(seat.x + dx, seat.z + 0.68),
              ground(seat.x - dx, seat.z + 0.68),
              ground(seat.x, seat.z + dz),
            ]
      // In III the garden glazing and a floor lamp leave a narrow gap beside the table.
      if (garden) preferred.unshift(ground(table.x + table.w / 2 + 0.455, table.z))
      return { preferred, face: look(seat.x, seat.z) }
    }
    case 'waitDining': {
      const t = furniture('餐桌')
      return {
        preferred: [
          ground(t.x, t.z + diningRoom.side * (studio ? 1.22 : 1.45)),
          ground(diningRoom.x, studio ? 1.28 : -1.02),
        ],
        face: look(t.x, t.z),
      }
    }
    case 'waitKitchen':
      return { preferred: [ground(-4.64, -2.02), ground(-4.37, -1.26)], face: look(-4.38, -4.33) }
    case 'waitEntry': {
      const { x, z, yaw } = home.entry
      const step = garden ? 1.95 : villa ? 0.86 : 1.38
      return { preferred: [ground(x + Math.sin(yaw) * step, z + Math.cos(yaw) * step)], face: look(x, z) }
    }
    case 'waitDesk':
    case 'waitStudy': {
      const desk = furniture('书桌')
      return {
        preferred: [
          ground(desk.x + 0.7, k === 'waitDesk' ? desk.z - 1.14 : 2.39),
          ground(desk.x - 0.67, desk.z - 1.17),
        ],
        face: look(desk.x, desk.z),
      }
    }
    default: {
      const zone = home.wing.find((r) => r.label === waitRoom(k))!
      return { preferred: [ground(zone.entry!, 2.13)], face: look((zone.left + zone.right) / 2, 3.8) }
    }
  }
}

export function waitingSpots(k: WaitTask, blocks: Solid[]) {
  const { preferred, face } = anchors(k, blocks)
  const room = waitRoom(k)
  const inside = (p: ReturnType<typeof V>) =>
    p.x >= -6.6 &&
    p.x <= home.right - 0.4 &&
    Math.abs(p.z) <= 4.6 &&
    locate(p).replace('挑空客厅', '客厅') === room &&
    p.y === 0 &&
    !blocks.some((b) => hits(p.x, p.z, b, 0.348))
  const choices: ReturnType<typeof V>[] = []
  for (const center of preferred) {
    for (const radius of [0, 0.32, 0.64, 0.95]) {
      for (let i = 0; i < (radius ? 12 : 1); i++) {
        const a = (Math.PI * i) / 6
        const p = center.clone().add(V(Math.cos(a) * radius, 0, Math.sin(a) * radius))
        if (!inside(p) || blocks.some((b) => hits(p.x, p.z, b, 0.43))) continue
        if (choices.some((q) => dist(p, q) < 0.52)) continue
        choices.push(p)
        if (choices.length >= 4) return { choices, face, inside }
      }
    }
  }
  return { choices, face, inside }
}
