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
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text())
  })
  page.setDefaultTimeout(40000)
  const home = 'http://127.0.0.1:5173/'
  await page.goto(home)
  await page.waitForFunction(() => window.ready)
  assert.equal(await page.locator('.brand b').innerText(), '家庭服务机器人仿真平台')
  for (const width of [1920, 1360, 970, 760, 600, 1280]) {
    await page.setViewportSize({ width, height: 720 })
    const good = await page.evaluate(() => {
      const [logo, room, tools] = ['.brand', '#room', '.bar'].map((k) =>
        document.querySelector(k).getBoundingClientRect(),
      )
      return logo.right < room.left && room.right < tools.left && tools.right <= innerWidth
    })
    assert.ok(good, 'Header collision at ' + width)
  }
  await page.waitForFunction(
    () => Math.abs(window.lab.stage.camera.aspect - innerWidth / innerHeight) < 0.001,
  )
  const xy = await page.evaluate(() => {
    const { robot: r, camera: c } = window.lab.stage
    const center = r.head.localToWorld(r.pos.clone().set(0, 0.065, 0.137)).project(c)
    return [((center.x + 1) * innerWidth) / 2, ((1 - center.y) * innerHeight) / 2]
  })
  await page.mouse.move(...xy)
  console.log('pointer', xy, await page.locator('#hover').textContent())
  await page.mouse.click(...xy)
  console.log(
    'greeting',
    await page.evaluate(() => [window.lab.policy.time, window.lab.stage.robot.greetedAt]),
  )
  await page.waitForFunction(() => {
    const { policy: p, stage: s } = window.lab
    return s.robot.pleased && p.time - s.robot.greetedAt > 0.75
  })
  assert.ok(await page.evaluate(() => window.lab.stage.robot.arms[1].hand.position.y > 1.33), 'waving hand')
  await page.screenshot({ path: '.test/hello.png' })
  await page.waitForFunction(() => !window.lab.stage.robot.pleased)
  await page.keyboard.press('4')
  await page.waitForFunction(() => window.lab.stage.portrait && window.lab.stage.camera.fov < 32)
  await page.waitForTimeout(500)
  await page.screenshot({ path: '.test/h01-in-app.png' })
  await page.keyboard.press('3')
  await page.waitForFunction(() => window.lab.stage.mode === 'eye' && window.lab.stage.camera.fov > 40)
  await page.keyboard.press('1')
  await page.locator('#camera').click()
  await page.locator('[data-do=cam-portrait]').click()
  await page.waitForFunction(() => window.lab.stage.mode === 'follow' && window.lab.stage.portrait)
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => window.lab.stage.mode === 'room')
  for (const id of [4, 5, 6, 7]) {
    await page.locator('#room').click()
    await page.locator('[data-do=room-' + id + ']').click()
    await page.waitForTimeout(480)
    await page.screenshot({ path: '.test/newroom' + id + '.png' })
  }
  const result = await page.evaluate(async () => {
    const { stage: s } = window.lab
    const { plan } = await import('/src/path.ts')
    const { locate } = await import('/src/house.ts')
    const { publicDoor, suiteDoor } = await import('/src/wing.ts')
    const start = { x: -3.2, z: 0.14 },
      shared = { x: -2.656, z: 2.8 },
      privateRoom = { x: 2.006, z: 2.8 }
    const blocks = s.house.blocks
    const closeDoor = (d) => ({
      x: d.x,
      z: d.z,
      w: d.side ? 0.13 : d.width,
      d: d.side ? d.width : 0.13,
      h: 3,
      fixed: true,
      name: '墙',
    })
    function canReach(p, door) {
      const route = plan(start, p, door ? [...blocks, closeDoor(door)] : blocks, [], false)
      return route && route.map((q) => locate(q))
    }
    return {
      publicPath: canReach(shared),
      suitePath: canReach(privateRoom),
      publicBlocked: canReach(shared, publicDoor),
      suiteBlocked: canReach(privateRoom, suiteDoor),
      width: document.querySelector('.brand').offsetWidth,
    }
  })
  console.log(result)
  assert.ok(result.publicPath.includes('公卫') && !result.publicPath.includes('主卧'))
  assert.ok(result.suitePath.includes('主卧') && result.suitePath.includes('主卫'))
  assert.equal(result.publicBlocked, null)
  assert.equal(result.suiteBlocked, null)
  const walk = await page.evaluate(async () => {
    const { stage: s } = window.lab
    const { publicDoor, suiteDoor } = await import('/src/wing.ts')
    const { locate } = await import('/src/house.ts')
    const { doors } = s.house.privacy
    const enter = (x, z, key, index) => {
      s.camera.rotation.set(0, 0, 0)
      s.camera.position.set(x, 1.58, z)
      for (let i = 0; i < 36; i++) s.step(1 / 60)
      const closed = doors.every((door) => door.fraction < 0.01)
      const start = locate(s.camera.position)
      s.keys.add(key)
      for (let i = 0; i < 46; i++) s.step(1 / 60)
      s.keys.delete(key)
      const opened = doors[index].fraction > 0.98 && doors[1 - index].fraction < 0.01
      return [start, locate(s.camera.position), closed, opened]
    }
    const shared = enter(publicDoor.x, 0.1, 's', 0)
    const suite = enter(suiteDoor.x + 1.05, suiteDoor.z, 'a', 1)
    return { shared, suite }
  })
  console.log('Walking through automatic doors', walk)
  assert.deepEqual(walk.shared.slice(1), ['公卫', true, true])
  assert.deepEqual(walk.suite, ['主卧', '主卫', true, true])
  const saves = await page.evaluate(() => {
    const { ui, stage } = window.lab
    const snap = JSON.parse(ui.box.snapshot())
    snap.ver = 1
    snap.bot = [-1.38, 0, 1.784]
    if (!ui.box.restore(JSON.stringify(snap))) return false
    const after = JSON.parse(ui.box.snapshot())
    if (Math.abs(after.bot[0] - 0.16) > 0.01 || after.ver !== 3) return false
    return ui.box.restore(JSON.stringify(after)) && Math.abs(stage.robot.pos.x - 0.16) < 0.01
  })
  assert.ok(saves)
  assert.deepEqual(errors, [])
  console.log('Window title, responsive header, greeting, four rooms and independent approaches passed.')
} finally {
  await browser.close()
}
