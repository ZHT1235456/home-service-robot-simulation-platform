import * as T from 'three'
import { batch, box, canvas, group, mesh, night, paint, rod, ring, steel, V, PI, type Mat } from './form'
import { cold, fridgeYaw, coldDeck, hinge, villa, studio, garden } from './residence'
import { crisper, stockColdCase, stockDoor, crystal, trim, milkGlass, graphite } from './provisions'
import type { Stage } from './stage'

export const fridgeTitle = '冰箱内部'
export function inspectFridge(s: Stage) {
  // The oven bank faces the fridge in II. Keep the lens in front of its handle.
  s.detail(
    fridgeTitle,
    V(...cold(-0.959, 1.454, studio ? 2.292 : 2.525)),
    V(...cold(0.193, 1.307, 0.519)),
    studio ? 66 : 61,
  )
}

function liner(p: T.Group, strip: Mat) {
  // Leave 480 mm clear above the one shelf reachable by the robot. The
  // two short upper shelves don't project into the space swept by the bins.
  const pearl = paint(0xe4e9e7, 0.28, 0.05)
  const enamel = paint(0xced7d5, 0.29, 0.12)
  const back = canvas(512, 1024, (c) => {
    const d = c.createLinearGradient(0, 0, 0, 1024)
    for (const [u, v] of [
      [0, '#b5c3c3'],
      [0.055, '#f6faf7'],
      [0.211, '#dbe3e0'],
      [0.273, '#a9b9b8'],
      [0.318, '#e4eeed'],
      [0.46, '#e6edea'],
      [0.523, '#afbfbd'],
      [0.59, '#e2ebe7'],
      [0.75, '#f2f4ee'],
      [1, '#b3bfba'],
    ] as const)
      d.addColorStop(u, v)
    c.fillStyle = d
    c.fillRect(0, 0, 512, 1024)
    const v = c.createLinearGradient(0, 0, 512, 0)
    v.addColorStop(0, '#2e484a48')
    v.addColorStop(0.15, '#effffc00')
    v.addColorStop(0.84, '#effffc00')
    v.addColorStop(1, '#2e484a48')
    c.fillStyle = v
    c.fillRect(0, 0, 512, 1024)
  })
  mesh(
    p,
    new T.MeshStandardMaterial({ map: back, roughness: 0.35 }),
    new T.PlaneGeometry(0.986, 1.56),
    0,
    1.396,
    -0.297,
    false,
  )
  box(p, pearl, 0, 2.163, 0.054, 0.996, 0.031, 0.69, 0.01)
  box(p, enamel, 0, 0.621, 0.044, 0.99, 0.014, 0.693, 0.005)
  box(p, strip, 0, 2.143, 0.035, 0.747, 0.016, 0.356, 0.008, false)
  for (const sign of [-1, 1]) {
    box(p, pearl, sign * 0.49, 1.389, 0.055, 0.012, 1.538, 0.701, 0.005)
    box(p, trim, sign * 0.483, 1.509, 0.292, 0.009, 1.209, 0.048, 0.004)
    box(p, strip, sign * 0.477, 1.509, 0.292, 0.007, 1.173, 0.029, 0.003, false)
    box(p, enamel, sign * 0.48, 1.535, -0.209, 0.014, 1.151, 0.057, 0.006)
    for (let k = 0; k < 14; k++)
      box(p, graphite, sign * 0.474, 1.021 + 0.077 * k, -0.209, 0.004, 0.035, 0.012)
  }
  // Rear air plenum with recessed louvres. Nothing sits behind the bottle
  // within the working depth of the middle shelf.
  box(p, enamel, 0, 1.757, -0.279, 0.573, 0.728, 0.035, 0.017)
  for (const y of [1.692, 2.059]) {
    box(p, trim, 0, y, -0.255, 0.523, 0.098, 0.023, 0.01)
    for (let i = -1; i <= 1; i++)
      for (const s of [-1, 1]) {
        box(p, graphite, s * 0.119, y + i * 0.022, -0.242, 0.201, 0.011, 0.005, 0.002)
        box(p, milkGlass, s * 0.119, y + i * 0.022 + 0.006, -0.238, 0.203, 0.003, 0.008)
      }
  }
  const { depth, y, z } = coldDeck
  box(p, trim, 0, y - 0.019, z + depth / 2, 0.983, 0.025, 0.007, 0.003)
  box(p, strip, 0, y - 0.006, z + depth / 2, 0.972, 0.003, 0.006, 0, false)
  for (const top of [1.368, 1.812]) {
    box(p, crystal, 0, top - 0.008, -0.043, 0.969, 0.016, 0.466, 0.006, false)
    box(p, trim, 0, top - 0.013, 0.187, 0.97, 0.026, 0.027, 0.006)
    box(p, strip, 0, top - 0.024, 0.192, 0.908, 0.003, 0.015, 0, false)
    for (const sign of [-1, 1]) {
      box(p, enamel, sign * 0.463, top - 0.03, -0.022, 0.043, 0.027, 0.404, 0.006)
      box(p, trim, sign * 0.472, top - 0.058, -0.188, 0.024, 0.043, 0.096, 0.006)
    }
  }
  // A flush instrument panel leaves the cold deck clear, including at the back.
  const readout = canvas(512, 96, (c) => {
    c.fillStyle = '#273536'
    c.fillRect(0, 0, 512, 96)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = '#edf7ef'
    c.font = 'bold 40px "Segoe UI"'
    c.fillText(' 4 °C', 368, 47)
    c.fillStyle = '#c2d4cd'
    c.font = '600 25px "Segoe UI"'
    c.fillText('FRESH   /   AIR', 154, 49)
    c.fillRect(272, 29, 2, 38)
    c.beginPath()
    c.arc(461, 49, 7, 0, 2 * PI)
    c.fillStyle = '#99e2c2'
    c.fill()
  })
  box(p, trim, 0, 1.247, -0.288, 0.408, 0.087, 0.012, 0.006)
  mesh(
    p,
    new T.MeshBasicMaterial({ map: readout }),
    new T.PlaneGeometry(0.395, 0.074),
    0,
    1.247,
    -0.281,
    false,
  )
}

function trimDoor(p: T.Group) {
  box(p, milkGlass, 0, 1.429, -0.008, 0.969, 1.516, 0.016, 0.008)
  for (const s of [-1, 1]) {
    box(p, milkGlass, 0.452 * s, 1.752, 0.008, 0.053, 0.857, 0.024, 0.012)
    box(p, trim, 0.465 * s, 1.746, 0.02, 0.004, 0.797, 0.004)
  }
  for (const y of [0.907, 1.268, 1.736, 2.14]) {
    box(p, trim, 0, y, 0.002, 0.844, 0.004, 0.004)
  }
  for (let j = 0; j < 6; j++) box(p, trim, (j - 2.5) * 0.061, 1.059, 0.001, 0.038, 0.007, 0.004, 0.002)
  stockDoor(p)
}

export function buildRefrigerator(scene: T.Scene) {
  const fridge = group(scene, ...cold(0, 0, 0), fridgeYaw),
    metal = paint(villa ? 0x414448 : studio ? 0xadb7b4 : garden ? 0x948379 : 0x888984, 0.29, 0.47)
  box(fridge, metal, 0, 1.152, -0.36, 1.139, 2.274, 0.108, 0.048)
  box(fridge, metal, 0, 0.032, 0, 1.139, 0.064, 0.8, 0.015)
  for (const sign of [-1, 1]) box(fridge, metal, sign * 0.535, 0.306, -0.013, 0.069, 0.505, 0.769, 0.014)
  box(fridge, milkGlass, 0, 0.586, -0.013, 1.08, 0.054, 0.769, 0.009)
  for (const x of [-0.532, 0.532]) box(fridge, metal, x, 1.423, 0, 0.074, 1.749, 0.813, 0.033)
  box(fridge, metal, 0, 2.239, 0, 1.092, 0.122, 0.813, 0.038)
  const freezer = group(scene, ...cold(0, 0, 0), fridgeYaw)
  box(freezer, metal, 0, 0.328, 0.409, 1.119, 0.526, 0.069, 0.022)
  box(freezer, steel, 0, 0.522, 0.462, 0.811, 0.023, 0.032, 0.009)
  for (const sign of [-1, 1]) box(freezer, steel, sign * 0.37, 0.522, 0.446, 0.029, 0.032, 0.042, 0.008)
  batch(freezer)
  const bin = group(freezer)
  box(bin, milkGlass, 0, 0.105, 0.057, 0.97, 0.041, 0.643, 0.013)
  for (const side of [-1, 1]) {
    box(bin, milkGlass, side * 0.478, 0.246, 0.057, 0.02, 0.309, 0.639, 0.005)
    box(bin, trim, side * 0.49, 0.205, 0.054, 0.013, 0.032, 0.63)
  }
  box(bin, milkGlass, 0, 0.231, -0.254, 0.938, 0.232, 0.02)
  box(bin, milkGlass, 0, 0.243, 0.054, 0.016, 0.254, 0.633)
  const sage = paint(0x8eaaaa, 0.43)
  for (const x of [-0.23, 0.23])
    for (let j = 0; j < 2; j++) {
      const z = -0.081 + j * 0.289
      box(bin, milkGlass, x, 0.214, z, 0.395, 0.176, 0.25, 0.026)
      box(bin, (j === 0) === x < 0 ? sage : graphite, x, 0.306, z, 0.402, 0.024, 0.262, 0.011)
      box(bin, trim, x, 0.323, z, 0.112, 0.01, 0.044, 0.005)
    }
  batch(bin)
  bin.visible = false
  for (let i = 0; i < 16; i++) box(fridge, night, (i - 7.5) * 0.051, 0.043, 0.403, 0.031, 0.008, 0.012)
  // The working shelf is permanent, including when the door is shut.
  // Decorative parts can be culled without losing the physical support.
  const { width, depth, y, z, thickness } = coldDeck
  box(fridge, milkGlass, 0, y - thickness / 2, z, width, thickness, depth, 0.009)
  batch(fridge)
  const door = group(scene, ...cold(hinge.x, hinge.y, hinge.z), fridgeYaw)
  box(door, metal, -0.555, 0.818, 0.025, 1.134, 1.633, 0.106, 0.046)
  box(door, night, -0.32, 1.105, 0.083, 0.251, 0.174, 0.022, 0.01)
  const display = canvas(384, 120, (c) => {
    c.fillStyle = '#152020'
    c.fillRect(0, 0, 384, 120)
    c.fillStyle = '#a5ded7'
    c.textAlign = 'center'
    c.font = 'bold 17px Segoe UI'
    c.fillText('FRIDGE', 95, 26)
    c.fillText('FREEZER', 280, 26)
    c.font = '58px Consolas'
    c.fillText('4°', 98, 94)
    c.fillText('−18°', 288, 94)
    c.fillStyle = '#517774'
    c.fillRect(190, 19, 2, 78)
  })
  mesh(
    door,
    new T.MeshBasicMaterial({ map: display }),
    new T.PlaneGeometry(0.214, 0.077),
    -0.32,
    1.128,
    0.095,
    false,
  )
  // Keep both sides of the vertical rail accessible throughout the swing.
  rod(door, steel, -hinge.gripX, 0.697, hinge.gripZ, 0.017, 0.796).userData.component = '冰箱把手'
  for (const y of [0.316, 1.079]) box(door, steel, -1.164, y, hinge.gripZ, 0.17, 0.039, 0.036, 0.012)
  for (const s of [-1, 1]) {
    box(door, night, -0.555 + s * 0.519, 0.818, -0.034, 0.019, 1.563, 0.016, 0.004)
    box(door, night, -0.555, 0.818 + s * 0.776, -0.034, 1.05, 0.018, 0.017, 0.004)
    rod(door, steel, -0.017, 0.818 + s * 0.758, 0, 0.026, 0.103)
  }
  for (let j = 0; j < 3; j++)
    rod(door, steel, -0.411 + j * 0.083, 1.059, 0.096, 0.009, 0.004).rotation.x = PI / 2

  door.userData.articulated = true
  door.userData.component = '冰箱门'
  fridge.userData.component = '冰箱'
  bin.userData.articulated = true
  batch(door)
  // Batch door pockets independently so the hinge remains their only moving part.
  const interior = group(scene, ...cold(0, 0, 0), fridgeYaw)
  const innerDoor = group(door, -hinge.x, -hinge.y, -0.031, PI)
  const strip = new T.MeshBasicMaterial({ color: 0xf5fffe, toneMapped: false })
  interior.userData.component = '冰箱内件'
  liner(interior, strip)
  stockColdCase(interior)
  trimDoor(innerDoor)
  batch(interior)
  const containers = [freezer, crisper(interior, -1), crisper(interior, 1)]
  const drawers = containers.map((model, i) => {
    if (i) batch(model)
    model.userData.coldDrawer = i
    return { model, open: false, amount: 0, name: ['冷冻抽屉', '左果蔬抽屉', '右果蔬抽屉'][i] }
  })
  const base = freezer.position.clone(),
    direction = V(0, 0, 1).applyQuaternion(freezer.quaternion)
  function advance(dt: number) {
    let moving = false
    for (const [i, d] of drawers.entries()) {
      if (Number(d.open) === d.amount) continue
      d.amount = T.MathUtils.clamp(d.amount + dt * (d.open ? 2.45 : -2.45), 0, 1)
      moving ||= d.amount !== Number(d.open)
      const u = T.MathUtils.smoothstep(d.amount, 0, 1)
      // The hinge-side crisper stops before the egg bin.
      if (i) d.model.position.z = (i === 1 ? 0.383 : 0.304) * u
      else {
        freezer.position.copy(base).addScaledVector(direction, 0.418 * u)
        bin.visible = u > 0
      }
    }
    return moving
  }
  function shut() {
    for (const d of drawers) d.open = false
  }
  function restore(state?: boolean[]) {
    drawers.forEach((d, i) => {
      d.open = state?.[i] === true && (!i || interior.visible)
    })
    advance(1)
  }
  batch(innerDoor)
  const light = new T.PointLight(0xf6fffc, 0, 1.24, 1.5)
  light.position.set(...cold(0, 1.469, 0.368))
  scene.add(light)
  function setOpening(t: number) {
    if (t < 0.999)
      for (const d of drawers.slice(1)) {
        d.open = false
        d.amount = d.model.position.z = 0
      }
    door.rotation.y = fridgeYaw + t * hinge.angle
    const on = t > 0.001
    interior.visible = innerDoor.visible = on
    const k = T.MathUtils.smoothstep(t, 0.003, 0.245)
    light.intensity = 0.426 * k
    strip.color.setRGB(0.88 * k, 0.992 * k, 1 * k)
  }
  setOpening(0)
  return { door, setOpening, interior, innerDoor, drawers, advance, shut, restore }
}
