import { home, dog } from './residence'
import { station } from './pet-layout'
import { dogCorner } from './dog-corner'
import { buildCompanion } from './companions'
import { bowlWater } from './pet-water'
import type { Refill } from './bowl-flow'
import { buildTabby } from './tabby'
import * as T from 'three'
import {
  group,
  box,
  mesh,
  rod,
  ring,
  lathe,
  paint,
  ao,
  batch,
  canvas,
  unlit,
  oak,
  walnut,
  PI,
  glow,
} from './form'

export function petCorner(scene: T.Scene) {
  const root = group(scene, station.x, 0, station.z, PI / 2)
  root.userData.pet = true
  if (dog) return dogCorner(root)
  const base = group(root)
  const glaze = paint(0xfbf7ea, 0.29, 0.065),
    jade = paint(0x77a69a, 0.25, 0.1),
    trim = paint(0xc29559, 0.29, 0.62)
  const mint = unlit(0x9cf8e0)
  // Woven mat with a bound edge, wall backing and raised porcelain dish.
  box(base, walnut, 0, 0.016, 0, 0.839, 0.029, 0.538, 0.014)
  box(base, 0xb89674, 0, 0.033, 0, 0.82, 0.018, 0.523, 0.009)
  box(base, 0xd6b993, 0, 0.042, 0, 0.802, 0.006, 0.505, 0.003)
  box(base, oak, 0, 0.305, -0.266, 0.866, 0.574, 0.026, 0.012)
  for (let i = -10; i <= 10; i++) box(base, walnut, i * 0.039, 0.306, -0.251, 0.005, 0.532, 0.006)
  box(base, trim, 0, 0.579, -0.244, 0.84, 0.012, 0.017)
  box(base, glow, 0, 0.564, -0.244, 0.818, 0.007, 0.006)
  const animate = home.id === 'court' ? buildTabby(root) : buildCompanion(root)
  // The smart dispenser has a separate flow path and independent tank level.
  const { bowlX: x, bowlZ: z } = station
  const fountain = group(base, x, 0.046, z)
  box(fountain, jade, 0, 0.029, -0.048, 0.349, 0.061, 0.38, 0.028)
  box(fountain, glaze, 0, 0.193, -0.223, 0.298, 0.383, 0.112, 0.048)
  box(fountain, trim, 0, 0.343, -0.13, 0.061, 0.032, 0.171, 0.014)
  rod(fountain, jade, 0, 0.317, -0.052, 0.019, 0.026)
  ring(fountain, trim, 0, 0.304, -0.052, 0.018, 0.003)
  rod(fountain, 0x394944, 0, 0.304, -0.052, 0.015, 0.003, 0.015, 36)
  ring(fountain, trim, 0, 0.3028, -0.052, 0.0118, 0.0009)
  lathe(fountain, glaze, 0, 0.059, 0, [
    [0.002, 0],
    [0.124, 0],
    [0.136, 0.012],
    [0.148, 0.098],
    [0.146, 0.107],
    [0.139, 0.11],
    [0.131, 0.105],
    [0.114, 0.02],
    [0, 0.02],
  ])
  for (const radius of [0.093, 0.098]) ring(fountain, jade, 0, 0.079, 0, radius, 0.00075)
  ring(fountain, trim, 0, 0.154, 0, 0.147, 0.0025)
  ao(base, x, 0.046, z - 0.026, 0.448, 0.448)
  const badge = canvas(256, 128, (c) => {
    c.fillStyle = '#40615a'
    c.fillRect(0, 0, 256, 128)
    c.fillStyle = '#bcfff0'
    c.font = '600 27px Segoe UI'
    c.textAlign = 'center'
    c.fillText('M I S T', 128, 56)
    c.fillStyle = '#e4e9de'
    c.font = '18px Segoe UI'
    c.fillText('W A T E R', 128, 88)
  })
  mesh(fountain, new T.MeshBasicMaterial({ map: badge }), new T.PlaneGeometry(0.098, 0.049), 0, 0.257, -0.165)
  box(fountain, 0x496560, 0.106, 0.196, -0.161, 0.024, 0.166, 0.01, 0.004)
  const water = bowlWater(root, x, z, station.profile)
  const gauge = box(root, mint, x + 0.106, 0.22, z - 0.154, 0.013, 0.12, 0.004, 0, false)
  batch(base)
  return (time: number, level: number, pouring: boolean, cycle?: Refill, mode = 0) => {
    water(time, level, pouring, cycle, mode)
    gauge.scale.y = 0.142 * level + 0.002
    gauge.position.y = 0.17 + level * 0.071
    animate(time, pouring)
  }
}
