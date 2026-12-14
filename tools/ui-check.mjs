import fs from 'node:fs'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
fs.mkdirSync('.test', { recursive: true })
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await b.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  const local = 'http://127.0.0.1:5173/'
  await page.route('**/*', (r) => (r.request().url().startsWith(local) ? r.continue() : r.abort()))
  page.setDefaultTimeout(30000)
  await page.goto(local)
  await page.waitForFunction(() => window.ready)
  const button = (s) => page.locator(/^[#.]/.test(s) ? s : '[data-do="' + s + '"]').click()
  const value = (s) => page.locator(s).innerText()
  const shot = (name) => page.screenshot({ path: '.test/' + name + '.png' })
  const data = () =>
    page.evaluate(() => {
      const { stage: s, policy: p, physics: ph } = window.lab
      return {
        mode: s.mode,
        door: p.door,
        active: p.busy,
        count: p.doneCount,
        paused: p.paused,
        items: ph.items.map((ob) => [ob.key, ob.mesh.position.x, ob.mesh.position.z]),
        light: s.lightMode,
      }
    })
  const point = (i, offset = 0) =>
    page.evaluate(
      ([i, offset]) => {
        const { stage: s, physics: ph } = window.lab
        const pos = ph.items[i].mesh.position.clone()
        pos.y += offset
        pos.project(s.camera)
        return [((pos.x + 1) * innerWidth) / 2, ((1 - pos.y) * innerHeight) / 2]
      },
      [i, offset],
    )
  assert.equal(await value('#connection'), '本地小模型')
  await button('#edit')
  const from = await point(1, 0.026),
    to = await point(2, 0.03)
  await page.mouse.move(...from)
  await page.mouse.down()
  await page.mouse.move(to[0] - 46, to[1] + 8, { steps: 8 })
  await page.mouse.up()
  const moved = await data()
  assert.ok(Math.abs(moved.items[1][1] - 2.112) > 0.12, 'move')
  await button('#edit')
  await button('#settings')
  await button('save')
  await button('#settings')
  await button('reset')
  await button('yes')
  assert.ok(Math.abs((await data()).items[1][1] - 2.112) < 0.01)
  await button('#settings')
  await button('load')
  assert.ok(Math.abs((await data()).items[1][1] - moved.items[1][1]) < 0.01)
  await page.mouse.click(...(await point(3, 0.076)))
  await page.locator('[data-do=run-toy]').waitFor()
  await button('direct-toy')
  await button('place-toy-餐桌')
  assert.ok((await data()).items[3][1] < 0)
  console.log('moved, saved, restored, object selection and cross-room placement OK')
  for (let i = 1; i < 10; i++) {
    await button('#room')
    await button('room-' + i)
    await page.waitForTimeout(450)
    console.log('room', i, await value('#roomName'))
    if ([1, 3, 4, 6].includes(i)) await shot('view' + i)
  }
  await button('#settings')
  await button('fridge')
  assert.equal((await data()).door, 1)
  await button('#settings')
  await button('fridge')
  await button('#camera')
  await button('cam-eye')
  await page.waitForTimeout(1000)
  assert.equal((await data()).mode, 'eye')
  await page.keyboard.press('c')
  await button('#light')
  assert.equal((await data()).light, 1)
  await button('compose')
  await page.fill('#command', '帮我把客厅收拾一下，再拿瓶水到书房')
  await button('#send')
  await button('accept')
  await button('pause')
  assert.equal((await data()).paused, true)
  await button('stop')
  assert.equal((await data()).active, false)
  await button('#settings')
  await button('reset')
  await button('yes')
  await page.keyboard.press('Enter')
  await page.fill('#command', '帮我整理一下餐桌')
  await button('#send')
  await button('rate')
  await button('rate')
  await page.locator('[data-do=answer-0]').waitFor({ timeout: 50000 })
  await page.waitForFunction(() => window.lab.policy.ask && window.lab.stage.robot.head.rotation.z > 0.15)
  console.log('Head tilt while awaiting a decision OK')
  await shot('question')
  await button('answer-0')
  await page.locator('#card').waitFor({ state: 'hidden' })
  assert.equal((await data()).count, 1)
  await page.reload()
  await page.waitForFunction(() => window.ready)
  assert.ok((await data()).items[4][1] < -4)
  assert.deepEqual(errors, [])
  console.log('UI, offline, task, auto save and reload OK')
} finally {
  await b.close()
}
