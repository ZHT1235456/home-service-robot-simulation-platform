import { chromium } from 'playwright-core'
import { strict as assert } from 'node:assert'
import fs from 'node:fs'
fs.mkdirSync('.test', { recursive: true })
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const p = await browser.newPage({ viewport: { width: 1360, height: 768 } })
  const errors = []
  p.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(m.text())
      console.error(m.text())
    }
  })
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message)
  })
  await p.goto('http://127.0.0.1:5173/?test&house=villa')
  await p.waitForFunction(() => window.ready, undefined, { timeout: 45000 })
  for (const mode of ['fill', 'still', 'suite', 'empty']) {
    const data = await p.evaluate((mode) => {
      const s = window.lab.stage,
        b = s.house.tub
      s.jump(mode === 'suite' ? 8 : 17)
      s.resize()
      b.flow.reset(mode === 'empty' ? 0 : 0.266)
      if (mode === 'fill') {
        b.control('fill')
        b.control('ball')
        for (let i = 0; i < 25; i++) s.step(1 / 60)
      } else s.step(0.1)
      s.finish.draw(s.scene, s.camera)
      return s.render.domElement.toDataURL('image/png').split(',')[1]
    }, mode)
    fs.writeFileSync('.test/bath-' + mode + '.png', Buffer.from(data, 'base64'))
  }
  await p.goto('http://127.0.0.1:5173/')
  await p.waitForFunction(() => window.ready)
  await p.keyboard.press('5')
  await p.waitForSelector('#bathBar:visible', { timeout: 45000 })
  assert.equal(await p.locator('#homes span').innerText(), 'Ⅳ')
  const state = () =>
    p.evaluate(() => {
      const { stage, policy } = window.lab,
        f = stage.house.tub.flow
      return {
        fill: f.filling,
        drain: f.draining,
        depth: f.depth,
        accelerated: f.accelerated,
        moving: f.moving,
        speed: Math.max(...f.velocity.map(Math.abs)),
        busy: policy.busy,
        view: stage.view,
        yaw: stage.camera.rotation.y,
      }
    })
  await p.waitForTimeout(350)
  const before = await state()
  assert.equal(before.view, 17)
  assert.ok(!before.moving)
  const { x, y } = await p.evaluate(() => {
    const c = window.lab.stage.camera,
      q = c.position.clone().set(2.115, 0.961, 4.247).project(c)
    return { x: ((q.x + 1) * innerWidth) / 2, y: ((1 - q.y) * innerHeight) / 2 }
  })
  await p.mouse.click(x, y)
  assert.ok((await state()).fill, 'tap did not switch on')
  await p.mouse.click(x, y)
  assert.ok(!(await state()).fill, 'tap did not switch off')
  await p.locator('#bath-reset').click()
  await p.mouse.move(643, 428)
  await p.mouse.down()
  await p.mouse.move(736, 420, { steps: 5 })
  await p.mouse.up()
  const after = await state()
  assert.ok(after.speed > 0, JSON.stringify(after))
  assert.equal(before.yaw, after.yaw)
  await p.locator('#bath-rate').click()
  assert.ok(!(await state()).accelerated)
  await p.locator('#bath-fill').click()
  await p.waitForFunction(() => window.lab.stage.house.tub.flow.depth > 0.2661)
  await p.locator('#bath-ball').click()
  await p.waitForTimeout(510)
  await p.screenshot({ path: '.test/bath-ui.png' })
  await p.locator('#bath-drain').click()
  assert.ok((await state()).drain && !(await state()).fill)
  await p.locator('#bath-reset').click()
  assert.ok(!(await state()).drain)
  for (const [cmd, want] of [
    ['给浴缸放水', true],
    ['关掉水龙头', false],
    ['不要给浴缸放水', false],
  ]) {
    await p.keyboard.press('Enter')
    await p.fill('#command', cmd)
    await p.locator('#send').click()
    const res = await state()
    assert.equal(res.fill, want)
    assert.equal(res.busy, false)
  }
  await p.locator('#bath-rate').click()
  await p.locator('#bath-drain').click()
  await p.waitForFunction(() => window.lab.stage.house.tub.flow.depth < 0.222)
  await p.locator('#bath-drain').click()
  const depth = (await state()).depth
  await p.reload()
  await p.waitForFunction(() => window.ready)
  assert.equal((await state()).depth, depth)
  assert.ok(!(await state()).fill && !(await state()).drain)
  const legacy = await p.evaluate(async () => {
    const { stage: s, ui, policy } = window.lab
    const { hits } = await import('/src/path.ts')
    const old = JSON.parse(ui.box.snapshot())
    delete old.bathDepth
    old.bot = [3.95, 0, 3.8]
    const ok = ui.box.restore(JSON.stringify(old))
    return {
      ok,
      depth: s.house.tub.flow.depth,
      overlaps: s.house.blocks
        .filter((b) => hits(policy.bot.pos.x, policy.bot.pos.z, b, 0.305))
        .map((b) => b.name),
    }
  })
  assert.deepEqual(legacy, { ok: true, depth: 0.266, overlaps: [] })
  console.log('Direct faucet click and 1.5 wall collision recovery OK')
  for (const viewport of [
    { width: 1024, height: 768 },
    { width: 760, height: 540 },
  ]) {
    await p.setViewportSize(viewport)
    await p.keyboard.press('5')
    await p.waitForSelector('#bathBar:visible')
    const bounds = await p.locator('#bathBar').boundingBox()
    assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= viewport.width)
  }
  console.log('5 shortcut, drag, ball, valves, typed commands, persistence and controls OK')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
