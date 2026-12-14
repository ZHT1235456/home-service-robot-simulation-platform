import fs from 'node:fs'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1248, height: 702 } })
  const errors = []
  page.on('pageerror', (e) => {
    console.error(e.message)
    errors.push(e.message)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(m.text())
      console.error(m.text())
    }
  })
  for (const id of ['court', 'garden', 'loft', 'villa']) {
    await page.goto('http://127.0.0.1:5173/?test&house=' + id)
    await page.waitForFunction(() => window.ready)
    if (id !== 'garden') {
      const snap = await page.evaluate(() => {
        const z = window.lab.policy.family.station.z
        const { stage: s } = window.lab
        s.detail(
          '饮水站',
          s.robot.pos.clone().set(-5.72, 0.513, z - 0.17),
          s.robot.pos.clone().set(-6.61, 0.272, z),
          39,
        )
        s.step(1 / 60)
        s.finish.draw(s.scene, s.camera)
        return s.render.domElement.toDataURL().split(',')[1]
      })
      fs.writeFileSync('.test/pet-' + id + '.png', Buffer.from(snap, 'base64'))
    }
    const result = await page.evaluate(() => {
      const { stage: s, policy: p } = window.lab
      const c = p.family
      function run(task, choose = 0) {
        p.start(task)
        let q = ''
        for (let i = 0; i < 7000 && p.busy; i++) {
          s.house.privacy.update(1 / 60, p.bot.pos)
          p.tick(1 / 60)
          if (p.ask && p.ask.answer === undefined) {
            q = p.ask.message
            if (!q.startsWith('模拟问候')) break
            if (choose >= 0) p.answer(choose)
          }
        }
        const message = p.justFinished,
          done = p.doneCount,
          history = p.history.slice(-2)
        if (p.busy) p.stop()
        return { q, message, done, history }
      }
      const hasPet = !!s.house.residence.pet
      const a = run([...(hasPet ? ['pet'] : []), 'child', 'night', 'checkin'])
      const b = run(['pet'])
      if (!hasPet && p.busy) throw Error('Unexpected pet job')
      const d = run(['checkin', 'water'], -1)
      const handoff = c.handoff
      c.setHandoff(false)
      return { a, b, d, handoff, open: c.routeOpen, level: c.level, lit: c.lit }
    })
    console.log(id, JSON.stringify(result))
    if (
      !result.open ||
      result.a.done !== (id === 'garden' ? 3 : 4) ||
      (id !== 'garden' && result.b.done !== 1) ||
      !result.handoff ||
      result.d.done !== 0 ||
      Math.abs(result.level - (id === 'garden' ? 0.26 : 0.91)) > 0.001
    )
      process.exitCode = 1
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
