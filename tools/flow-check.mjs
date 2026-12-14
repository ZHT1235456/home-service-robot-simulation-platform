// Run with Node 24, or Node 22 with --experimental-strip-types.
import { strict as assert } from 'node:assert'
import { performance } from 'node:perf_hooks'
import { TubFlow, litres, limit, capacity, bottom, nx, nz, gridX, gridZ, inside } from '../src/flow.ts'
const close = (a, b, delta = 1e-6) => assert.ok(Math.abs(a - b) <= delta, [a, b, delta].join(' / '))
const f = new TubFlow()
const initial = f.volume
f.accelerated = false
f.filling = true
for (let i = 0; i < 120; i++) f.advance(1 / 60)
close(f.volume, initial + 0.8)
close(litres(f.depth), initial + 0.8)
f.accelerated = true
for (let i = 0; i < 680; i++) f.advance(1 / 60)
close(f.volume, capacity)
close(f.depth, limit)
assert.ok(!f.filling)
f.draining = true
for (let i = 0; i < 1100; i++) f.advance(1 / 60)
close(f.volume, 0)
close(f.depth, 0)
assert.ok(!f.draining)
console.log('Capacity and 24 L/min, full and empty cutoff OK', initial, capacity)
f.reset()
f.ripple(0, 0)
const k = (nx * nz - 1) / 2
close(f.height[k + 21], 0)
for (let i = 0; i < 15; i++) f.advance(1 / 60)
const crest = Math.max(...f.height.slice(k + 17, k + 27).map(Math.abs))
assert.ok(crest > 0.0005)
close(
  f.height.reduce((a, b) => a + b, 0),
  0,
  1e-5,
)
for (let i = 0; i < 360; i++) f.advance(1 / 60)
close(Math.max(...f.height), 0)
close(f.volume, initial)
console.log('Wave at 38 cm, then attenuation OK', crest)
f.launch()
let minY = 1
for (let i = 0; i < 420; i++) {
  f.advance(1 / 60)
  minY = Math.min(minY, f.ball.y)
}
assert.ok(minY < bottom + f.depth - 0.045 && minY >= bottom + 0.045)
const cap = bottom + f.depth - f.ball.y + 0.045
const buoyancy = (cap * cap * (0.135 - cap)) / (4 * 0.045 ** 3)
close(buoyancy, 0.58, 0.006)
console.log('Ball buoyancy OK', minY, buoyancy)
f.reset(0.405)
const start = performance.now()
for (let j = 0; j < 600; j++) {
  f.ripple(0.62 * Math.sin(j * 0.19), 0.21 * Math.cos(j * 0.073))
  f.advance(1 / 60)
}
const cost = (performance.now() - start) / 600
for (let j = 0; j < nz; j++)
  for (let i = 0; i < nx; i++) {
    const h = f.height[j * nx + i]
    assert.ok(Number.isFinite(h) && Math.abs(h) < 0.05)
    if (!inside(gridX(i), gridZ(j), f.depth)) close(h, 0)
  }
f.draining = true
f.advance(3, false)
assert.ok(f.volume < initial + 140)
assert.ok(!f.height.some(Boolean))
console.log('Repeated impulses, wall boundary and sleep OK. ms per active 60 Hz update', cost)
