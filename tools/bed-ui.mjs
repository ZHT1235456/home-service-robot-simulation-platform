import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await b.newPage({ viewport: { width: 1366, height: 768 } })
  page.setDefaultTimeout(75000)
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.log(e.message)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text(), m.location())
  })
  const click = (k) => page.locator('[data-do="' + k + '"]').click()
  const key = (k) => page.keyboard.press(k)
  const wait = (fn) => page.waitForFunction(fn, null, { timeout: 120000 })
  const ready = async () => {
    await wait(() => window.ready || document.querySelector('#boot')?.textContent.includes('启动失败'))
    assert.equal(await page.evaluate(() => document.querySelector('#boot')?.textContent), undefined)
  }
  const shot = async (name) => {
    await page.waitForTimeout(400)
    await page.screenshot({ path: '.test/29-ui-' + name + '.jpg', quality: 93 })
  }
  const command = async (text) => {
    await click('compose')
    await page.locator('#command').fill(text)
    await page.locator('#send').click()
  }
  await page.goto('http://127.0.0.1:5173/')
  await ready()
  await click('compose')
  await shot('keys')
  await click('beds')
  await shot('select')
  await click('inspect-bedMain')
  await click('rumple-bedMain')
  await key('Escape')
  await page.mouse.click(683, 410)
  await page.waitForSelector('[data-do="run-bedMain"]')
  await page.evaluate(() => (window.lab.policy.speed = 3))
  await click('run-bedMain')
  await wait(() => window.lab.policy.bot.tool === 'linen')
  await page.evaluate(() => (window.lab.policy.paused = true))
  await shot('motion')
  await page.evaluate(() => (window.lab.policy.paused = false))
  await wait(() => !window.lab.policy.busy)
  assert.ok(await page.evaluate(() => window.lab.stage.house.beds[0].made))
  await key('n')
  await click('inspect-bedMain')
  await shot('made')
  await key('Escape')
  await key('j')
  await click('fix-tab-2')
  await click('fix-lid-0')
  await wait(() => window.lab.stage.house.toilets[0].lid.rotation.x < -1.59)
  await shot('panel')
  await click('fix-seat-0')
  await wait(() => window.lab.stage.house.toilets[0].seat.rotation.x < -1.48)
  await key('Escape')
  await command('合上公卫马桶盖')
  await wait(() => !window.lab.stage.house.toilets[0].lid.rotation.x)
  const pt = await page.evaluate(() => {
    const s = window.lab.stage,
      cam = s.camera,
      m = s.house.toilets[0].lid
    cam.updateMatrixWorld()
    const v = m.localToWorld(cam.position.clone().set(0, 0.018, 0.218)).project(cam)
    return [((v.x + 1) * innerWidth) / 2, ((1 - v.y) * innerHeight) / 2]
  })
  await page.mouse.click(...pt)
  await wait(() => window.lab.stage.house.toilets[0].open)
  await page.evaluate(() => window.lab.ui.save(true))
  await page.reload()
  await ready()
  assert.ok(
    await page.evaluate(() => {
      const h = window.lab.stage.house
      return h.beds[0].made && h.toilets[0].open && !h.toilets[0].raised
    }),
  )
  await command('去整理次卧的床铺')
  await wait(() => window.lab.policy.task === 'bedSecond')
  await click('stop')
  assert.deepEqual(errors, [])
  console.log('real clicks, remote, N/J, lid, seat, auto closeup, commands, reload OK')
} finally {
  await b.close()
}
