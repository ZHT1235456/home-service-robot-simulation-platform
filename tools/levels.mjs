import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import fs from 'node:fs'
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1008, height: 567 } })
  page.on('pageerror', (e) => console.error(e.message))
  await page.goto('http://127.0.0.1:5173/?test&house=villa')
  await page.waitForFunction(() => window.ready)
  const out = await page.evaluate(async () => {
    const { stage: s, policy: p, vision } = window.lab,
      l = s.house.lift
    const { interpret } = await import('/src/intent.ts'),
      { Sandbox } = await import('/src/interaction.ts')
    const box = new Sandbox(
      p,
      () => {},
      () => {},
      () => {},
      () => {},
    )
    const tick = () => {
      p.tick(1 / 60)
      s.step(1 / 60, p.target, p.busy, p.paused)
    }
    const photos = {}
    function shot(name) {
      s.finish.draw(s.scene, s.camera)
      photos[name] = s.render.domElement.toDataURL().split(',')[1]
    }
    const logs = [],
      b = p.bot.pos
    function run(tasks, cancel = false) {
      p.start(tasks)
      let max = 0,
        errors = 0,
        held = false
      const v = b.clone()
      for (let j = 0; j < 12000 && p.busy && !p.ask; j++) {
        tick()
        max = Math.max(max, b.distanceTo(v))
        v.copy(b)
        if (l.active && Math.abs(l.car.position.y - b.y) > 1e-4) errors++
        if (b.y > 0 && b.y < 3.16) {
          if (l.gates.some((g) => g.scale.y < 0.999) || Math.hypot(b.x - 9.6, b.z - 0.48) > 0.01) errors++
          if (!held && b.y > 1.35) {
            held = true
            if (!photos.car) shot('car')
            p.hold('儿童靠近')
            for (let i = 0; i < 70; i++) tick()
            if (b.distanceTo(v) > 0.0001) errors++
            p.hold('')
            if (cancel) {
              p.stop()
              break
            }
          }
        }
        if (p.detail === '查看书廊' && p.elapsed > 0.8 && !photos.gallery) shot('gallery')
        if (p.detail === '查看茶桌' && p.elapsed > 0.8 && !photos.tea) shot('tea')
      }
      logs.push({
        tasks,
        max,
        errors,
        result: p.justFinished,
        ask: p.ask,
        at: b.toArray(),
        frames: vision.frames,
        history: [...p.history],
      })
    }
    s.following()
    run(interpret('机器人，上楼巡查').tasks)
    const save = box.snapshot()
    run(interpret('请下楼').tasks)
    if (!box.restore(save)) throw Error('restore failed')
    run(['dock'])
    run(['upstairs'], true)
    const mid = box.snapshot()
    if (!box.restore(mid)) throw Error('mid-flight restore failed')
    run(['downstairs'])
    return { logs, photos }
  })
  fs.mkdirSync('.test', { recursive: true })
  for (const [name, v] of Object.entries(out.photos))
    fs.writeFileSync('.test/level-' + name + '.png', Buffer.from(v, 'base64'))
  console.log(JSON.stringify(out.logs))
  out.logs.forEach((r, i) => {
    assert.ok(!r.ask && r.result && r.at[1] === (i === 0 ? 3.16 : i === 3 ? r.at[1] : 0))
    assert.ok(r.errors === 0 && r.max < 0.041)
  })
  assert.ok(out.logs[0].history.includes('查看茶桌') && out.logs[0].history.includes('查看书廊'))
  assert.ok(out.logs[2].history.includes('乘梯下楼'))
  assert.ok(out.logs[3].at[1] > 0 && out.logs[3].at[1] < 3.16)
} finally {
  await browser.close()
}
