import fs from 'node:fs'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
fs.mkdirSync('.test', { recursive: true })
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
const select = async (action) => page.locator('[data-do="' + action + '"]').click()
const shot = (name) => page.screenshot({ path: '.test/' + name + '.jpg', quality: 86 })
try {
  page.setDefaultTimeout(35000)
  await page.goto('http://127.0.0.1:5173/')
  await page.waitForFunction(() => window.ready)
  const state = () => page.evaluate(() => JSON.parse(window.lab.ui.box.snapshot()))
  async function change(id) {
    await page.locator('#homes').click()
    assert.equal(await page.locator('.residence').count(), 4)
    if (id === 'loft') await shot('picker')
    await select('home-' + id)
    await page.waitForFunction((id) => window.ready && window.lab.stage.house.residence.id === id, id)
    await page.waitForTimeout(450)
    assert.equal((await state()).residence, id)
    assert.ok(!(await page.locator('#toast').innerText()).includes('无法'))
    await shot(id + '-live')
  }
  const home = await state()
  assert.equal(home.residence, 'court')
  await page.keyboard.press('l')
  await page.locator('#settings').click()
  await select('save')
  await change('loft')
  assert.equal((await state()).light, 0)
  assert.equal(await page.evaluate((str) => window.lab.ui.box.restore(str), JSON.stringify(home)), false)
  await page.keyboard.press('l')
  await page.keyboard.press('l')
  await change('garden')
  assert.equal((await state()).light, 0)
  await page.keyboard.press('m')
  assert.equal(await page.locator('[data-do^=room-]').count(), 14)
  await select('room-11')
  await page.waitForFunction(() => document.querySelector('#roomName').textContent === '琴区')
  await change('villa')
  assert.equal((await state()).light, 0)
  await page.keyboard.press('m')
  assert.equal(await page.locator('[data-do^=room-]').count(), 19)
  await select('room-11')
  const walk = async (key, up) => {
    await page.keyboard.down(key)
    try {
      await page.waitForFunction(
        (up) => (up ? window.lab.stage.camera.position.z > 1.43 : window.lab.stage.camera.position.z < -3.78),
        up,
        { timeout: 15000 },
      )
    } finally {
      await page.keyboard.up(key)
    }
    const y = await page.evaluate(() => window.lab.stage.camera.position.y)
    assert.ok(Math.abs(y - (up ? 4.671 : 1.511)) < 0.015)
  }
  await walk('w', true)
  await walk('s', false)
  for (const index of [12, 13, 14, 15, 16, 0]) {
    await page.keyboard.press('m')
    await select('room-' + index)
    assert.equal(await page.evaluate(() => window.lab.stage.view), index)
  }
  await page.keyboard.press('m')
  await select('run-terrace')
  await select('rate')
  await select('rate')
  await page.waitForFunction(() => window.lab.policy.bot.pos.z < -5.4)
  await page.waitForFunction(() => !window.lab.policy.busy)
  assert.ok(
    await page.evaluate(
      () => window.lab.policy.bot.pos.z > -2 && window.lab.policy.justFinished === '家务已完成',
    ),
  )
  await page.keyboard.press('l')
  await page.reload()
  await page.waitForFunction(() => window.ready)
  assert.equal((await state()).residence, 'villa')
  assert.equal((await state()).light, 1)
  console.log('Villa steps in both directions, gallery, deck patrol and saved villa OK')
  await page.keyboard.press('r')
  await select('home-loft')
  await page.waitForFunction(() => window.ready && window.lab.stage.house.residence.id === 'loft')
  assert.equal((await state()).light, 2)
  await change('court')
  assert.equal((await state()).light, 1)
  await page.keyboard.press('l')
  await page.locator('#settings').click()
  await select('load')
  assert.equal((await state()).light, 1)
  console.log('All residences, room menu, automatic and manual slots OK')
  await select('drinks')
  await select('run-water')
  await page.waitForFunction(() => document.querySelector('#thought[data-cue=scan]:not([hidden])'))
  await page.waitForTimeout(840)
  await shot('follow-thought')
  await select('pause')
  await page.waitForSelector('#thought[data-cue=pause]:visible')
  await page.keyboard.press('r')
  await select('home-garden')
  assert.equal((await state()).residence, 'court')
  assert.equal(await page.evaluate(() => window.lab.policy.paused), true)
  await page.keyboard.press('t')
  await page.waitForSelector('#thought[hidden]', { state: 'attached' })
  await page.keyboard.press('t')
  await page.waitForSelector('#thought:visible')
  await page.keyboard.press('3')
  await page.waitForSelector('#thought[hidden]', { state: 'attached' })
  await page.keyboard.press('2')
  await page.waitForSelector('#thought:visible')
  await select('stop')
  await page.waitForSelector('#thought[hidden]', { state: 'attached' })
  assert.deepEqual(errors, [])
  console.log('Task animation, switching guard, pause, cancellation, T and eye camera OK')
} finally {
  await browser.close()
}
