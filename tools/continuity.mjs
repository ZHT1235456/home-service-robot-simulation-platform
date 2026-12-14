import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const before = process.argv.includes('--baseline'),
  suffix = before ? '17' : '19'
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  page.setDefaultTimeout(48000)
  const errs = []
  page.on('pageerror', (e) => errs.push(e.message))
  const open = async (s = '') => {
    await page.goto('http://127.0.0.1:5173/' + s)
    await page.waitForFunction(() => window.ready)
  }
  await open()
  async function screen(selector, title) {
    const lcd = page.locator(selector)
    const check = () =>
      lcd.evaluate((e) => [
        getComputedStyle(e).backgroundImage,
        getComputedStyle(e).color,
        getComputedStyle(e.querySelector('.readout > span')).color,
      ])
    await page.mouse.move(12, 17)
    const normal = await check()
    await lcd.hover()
    await page.waitForTimeout(330)
    const hover = await check()
    console.log(title, hover[0] === 'none' ? 'lost dark panel' : hover.slice(1))
    await lcd.screenshot({ path: '.test/' + title + suffix + '.png' })
    if (!before) {
      assert.notEqual(hover[0], 'none')
      assert.deepEqual(hover, normal)
    }
  }
  await screen('#display', 'idle-hover')
  await page.locator('[data-do=drinks]').click()
  await page.locator('[data-do=run-water]').click()
  await screen('button.task-display', 'busy-hover')
  await page.locator('[data-do=pause]').click()
  await screen('button.task-display', 'pause-hover')
  await page.locator('[data-do=stop]').click()
  const full = {}
  for (const id of (process.env.HOMES || 'court,villa,loft,garden').split(',')) {
    await open('?test&house=' + id)
    const logs = await page.evaluate(() => {
      const { stage: s, policy: p } = window.lab
      const data = []
      s.following()
      const angle = (x) => Math.atan2(Math.sin(x), Math.cos(x))
      for (const job of ['water', 'meal', 'tidy', 'dock']) {
        const events = []
        p.start([job])
        let maxCam = 0,
          camJumps = 0,
          maxAccel = 0,
          holds = 0,
          ang = 0,
          peakRot = 0,
          prev = 0,
          meters = 0,
          t = 0,
          moveTime = 0,
          walkBreaks = 0,
          prevWalk = false
        const dt = 1 / 60
        for (; t < 60 * 150 && p.busy; t++) {
          const old = p.bot.pos.clone(),
            yaw = p.bot.root.rotation.y,
            cam = s.camera.position.clone()
          p.tick(dt)
          if (p.ask && p.ask.answer === undefined) {
            if (!p.ask.message.startsWith('桌上')) break
            p.answer(0)
          }
          s.step(dt, p.target, true)
          const dist = old.distanceTo(p.bot.pos),
            rot = Math.abs(angle(yaw - p.bot.root.rotation.y))
          const v = dist / dt
          if (v < 0.03 && prev > 0.25) holds++
          meters += dist
          maxAccel = Math.max(maxAccel, Math.abs(prev - v) / dt)
          prev = v
          ang += rot
          peakRot = Math.max(peakRot, rot / dt)
          const cd = cam.distanceTo(s.camera.position)
          if (t > 1) {
            maxCam = Math.max(cd, maxCam)
            if (cd > 0.7) camJumps++
          }
          const k = p.activity || p.detail
          if (k !== events.at(-1)?.detail)
            events.push({
              time: +(t * dt).toFixed(2),
              detail: k,
              x: +p.bot.pos.x.toFixed(2),
              z: +p.bot.pos.z.toFixed(2),
            })
          if (p.detail === '调整朝向' && prevWalk) walkBreaks++
          prevWalk = !!p.step?.walking
          if (p.step?.walking) moveTime += dt
        }
        const r = (x) => +x.toFixed(2)
        data.push({
          job,
          ok: !p.busy && p.doneCount === 1,
          seconds: r(t / 60),
          meters: r(meters),
          ang: r(ang),
          peakRot: r(peakRot),
          maxAccel: r(maxAccel),
          holds,
          walkBreaks,
          moveTime: r(moveTime),
          maxCam: r(maxCam),
          camJumps,
          messages: events.length,
          replans: p.history.filter((x) => /重新规划/.test(x)).length,
          events,
        })
        if (p.busy) break
      }
      return data
    })
    full[id] = logs
    fs.writeFileSync('.test/continuity' + suffix + '.json', JSON.stringify(full, null, 2))
    for (const { events, ...brief } of logs) console.log(id, JSON.stringify(brief))
    assert.ok(logs.length === 4 && logs.every((j) => j.ok))
    if (!before) {
      for (const job of logs) {
        assert.equal(job.camJumps, 0, 'Follow camera jumped at ' + job.job)
        assert.ok(job.peakRot < 3.4, 'Abrupt rotation at ' + job.job)
        assert.ok(job.messages < 45, 'Excessive state changes at ' + job.job)
      }
      assert.ok(logs[0].holds <= 1, 'Abrupt halt while carrying water')
    }
  }
  assert.deepEqual(errs, [])
} finally {
  await browser.close()
}
