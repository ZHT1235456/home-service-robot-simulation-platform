import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage()
  await page.goto('http://127.0.0.1:5173/?test&house=villa')
  await page.waitForFunction(() => window.ready)
  const report = await page.evaluate(() => {
    const { stage, policy: p } = window.lab,
      c = p.family
    const tick = (n = 1) => {
      for (let i = 0; i < n; i++) {
        stage.house.privacy.update(1 / 60, p.bot.pos)
        p.tick(1 / 60)
      }
    }
    const until = (cond) => {
      for (let i = 0; i < 9000; i++) {
        if (cond()) return
        tick()
      }
      throw Error('Unexpected wait in ' + p.detail)
    }
    p.start(['child'])
    until(() => p.step?.walking && p.bot.speed > 0.9999 && p.step.duration - p.elapsed > 0.6)
    const a = p.bot.pos.clone()
    tick()
    const b = p.bot.pos.clone()
    c.setChild(true, false)
    tick()
    const slow = b.distanceTo(p.bot.pos) * 60,
      regular = a.distanceTo(b) * 60
    p.hold('儿童靠近')
    const here = p.bot.pos.clone()
    tick(90)
    const distance = here.distanceTo(p.bot.pos)
    p.hold('')
    until(() => !p.busy)
    c.setChild(false, false)
    c.devices.toggle('厨柜抽屉')
    c.bath.control('fill')
    c.setChild(true, false)
    const locked = c.devices.pulled && c.risk.includes('抽屉敞开') && !c.bath.flow.filling
    c.devices.toggle('厨柜抽屉')
    c.devices.toggle('厨柜抽屉')
    const closed = !c.devices.pulled
    c.bath.restore(0.255)
    const empty = c.bath.flow.volume === 0
    p.start(['pet'])
    until(() => c.pouring)
    tick(45)
    const level = c.level
    p.hold('宠物靠近')
    tick(200)
    const dry = !c.pouring && c.level === level
    p.hold('')
    until(() => !p.busy)
    const filled = Math.abs(c.level - 0.91) < 1e-6
    p.start(['checkin', 'water'])
    until(() => p.replyLeft > 0)
    p.speed = 4
    p.hold('手动停机')
    p.answer(0)
    const left = p.replyLeft
    tick(240)
    const frozen = p.ask?.answer === undefined && p.replyLeft === left
    p.hold('')
    tick(60 * 4 * 24)
    const remaining = p.replyLeft
    tick(255)
    const stopped = c.handoff && !p.busy && p.doneCount === 0
    c.setHandoff(false)
    p.start(['checkin', 'water'])
    until(() => p.replyLeft > 0)
    p.stop()
    const cancelled = c.handoff && !p.busy
    return {
      regular,
      slow,
      distance,
      locked,
      closed,
      empty,
      dry,
      filled,
      frozen,
      remaining,
      stopped,
      cancelled,
    }
  })
  console.log(JSON.stringify(report))
  assert.ok(Math.abs(report.regular - 1.28) < 0.001 && Math.abs(report.slow - 0.66) < 0.001)
  assert.equal(report.distance, 0)
  assert.ok(Math.abs(report.remaining - 1) < 0.02)
  for (const [key, value] of Object.entries(report)) if (typeof value === 'boolean') assert.ok(value, key)
} finally {
  await browser.close()
}
