import assert from 'node:assert/strict'
import { BowlWaves, N, Refill, catBowl, dogBowl, rate, flight } from '../src/bowl-flow.ts'

assert.ok(
  dogBowl.capacity > catBowl.capacity &&
    dogBowl.bottom + dogBowl.fullDepth < catBowl.bottom + catBowl.fullDepth,
)
for (const bowl of [catBowl, dogBowl]) {
  const { capacity, depthAt, litresAt, bottom, spout } = bowl
  for (let j = 0; j <= 100; j++)
    assert.ok(Math.abs(litresAt(depthAt(j / 100)) - (capacity * j) / 100) < 1e-10)
  for (const initial of [0, 0.15, 0.26, 0.76, 0.849]) {
    const f = new Refill(initial, bowl)
    assert.equal(f.sample(flight(spout - bottom - depthAt(initial)) * 0.95), initial)
    let current = initial
    for (let i = 0; i <= Math.ceil(f.duration * 120); i++) {
      const n = f.sample(i / 120)
      assert.ok(n >= current - 1e-10 && n <= 0.91)
      assert.ok((n - current) * 120 * capacity < rate * 1.04)
      current = n
    }
    assert.equal(current, 0.91)
  }
  const r = new Refill(0.15, bowl)
  const m = new BowlWaves(bowl),
    max = () => Math.max(...m.height.map(Math.abs))
  let peak = 0,
    reach = 0
  for (let t = 0; t < 220; t++) {
    m.step(1 / 60, 0.049, 1)
    peak = Math.max(peak, max())
    reach = Math.max(reach, Math.abs(m.height[53 * N + 36]))
    assert.ok(Math.abs(m.height.reduce((sum, y) => sum + y, 0)) < 1e-5)
  }
  assert.ok(peak > 0.001 && peak < 0.009)
  assert.ok(reach > 0.0001)
  m.step(1 / 60, 0.049, 0)
  assert.ok(max() > 0.0001)
  for (let i = 0; i < 190; i++) m.step(1 / 60, 0.049, 0)
  assert.equal(max(), 0)
  assert.equal(m.step(1 / 60, 0.049, 0), false)
  console.log({ capacity, rate, duration: r.duration, peak, reach })
}
