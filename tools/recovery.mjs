import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await b.newPage()
  await page.goto('http://127.0.0.1:5173/?test')
  await page.waitForFunction(() => window.ready)
  const result = await page.evaluate(() => {
    const { stage, policy: p, physics, vision } = window.lab
    const chair = physics.blocks.find((b) => b.name === '餐椅')
    const old = [chair.x, chair.z]
    const water = physics.items.find((v) => v.key === 'water')
    const fridge = water.mesh.position.clone()
    const step = (n, done) => {
      for (let i = 0; i < n; i++) {
        p.tick(1 / 60)
        if (done()) return true
      }
      return false
    }
    step(6, () => false)
    // Camera cannot see a bottle behind a closed fridge, even if the user's camera moves.
    p.bot.pos.set(-5.53, 0, -2.38)
    p.scan(fridge)
    const hidden = !vision.seen.has('water')
    p.bot.pos.set(4.302, 0, -1.826)
    physics.furniture(chair, -4.58, 1.085)
    p.start(['water'])
    const stopped = step(5900, () => !!p.ask)
    const asked = p.ask?.message
    const carrying = !!physics.held
    physics.furniture(chair, ...old)
    p.answer(0)
    const finished = step(4200, () => !p.busy)
    const delivered = water.mesh.position.z > 4.1 && water.mesh.position.x < -4.5
    p.start(['tidy'])
    const grasped = step(5200, () => !!physics.held)
    p.paused = true
    const origin = p.bot.pos.clone()
    step(100, () => false)
    const frozen = origin.equals(p.bot.pos)
    p.stop()
    const released = physics.held === undefined && !p.busy
    return { hidden, stopped, asked, carrying, finished, delivered, grasped, frozen, released }
  })
  console.log(result)
  for (const k of ['hidden', 'stopped', 'carrying', 'finished', 'delivered', 'grasped', 'frozen', 'released'])
    assert.equal(result[k], true, k)
} finally {
  await b.close()
}
