import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
const final = process.argv.includes('--final')
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.setDefaultTimeout(90000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text())
  })
  const wait = (fn) => page.waitForFunction(fn, null, { timeout: 130000 })
  const button = (k) => page.locator('[data-do="' + k + '"]')
  const act = (k) => button(k).click()
  const type = async (text) => {
    await act('compose')
    await page.fill('#command', text)
    await page.click('#send')
  }
  const shot = async (label) => {
    await page.waitForTimeout(400)
    await page.screenshot({
      path: final ? '验收截图/Ⅰ-' + label + '-2.10.jpg' : '.test/30-' + label + '.jpg',
      quality: 95,
    })
  }
  await page.goto(process.env.TEST_ORIGIN ?? 'http://127.0.0.1:5173/')
  await wait(() => window.ready)
  await page.evaluate(() => (window.lab.policy.speed = 3))
  await act('drinks')
  await act('serveAt-Dining')
  assert.equal(await button('run-lemonDining').count(), 1)
  await act('serveAt-Lounge')
  assert.equal(await button('run-waterLounge').count(), 1)
  await act('serveAt-Desk')
  await act('drinkView')
  await wait(() => window.lab.stage.detailName === '饮水机')
  await page.mouse.click(715, 431)
  await page.waitForSelector('.drink-menu')
  await button('run-orangeDesk').hover()
  await shot('送饮品面板')
  console.log('handset, stops and machine clicks OK')
  await act('run-orangeDesk')
  await wait(() => window.lab.stage.detailName === '饮水机特写' && window.lab.physics.cup.ml >= 150)
  await page.evaluate(() => {
    window.lab.policy.speed = 1
  })
  await shot('接橙汁界面')
  await page.evaluate(() => (window.lab.policy.speed = 4))
  await wait(() => !window.lab.policy.busy || !!window.lab.policy.ask)
  assert.ok(
    await page.evaluate(
      () => window.lab.physics.supported('mug', '书桌') && window.lab.physics.cup.flavor === 'orange',
    ),
  )
  await page.keyboard.press('y')
  assert.match(await page.innerText('.drink-line'), /橙汁.*书桌/s)
  await page.keyboard.press('Escape')
  await page.reload()
  await wait(() => window.ready)
  assert.ok(
    await page.evaluate(
      () => window.lab.physics.cup.ml === 400 && window.lab.physics.cup.flavor === 'orange',
    ),
  )
  console.log('pour, support, status and reload OK')
  await page.evaluate(() => (window.lab.policy.speed = 4))
  await type('把一杯饮料送到餐厅')
  await act('answer-1')
  await wait(() => window.lab.policy.ask?.message.includes('喝完'))
  await act('answer-1')
  await wait(() => !window.lab.policy.busy)
  assert.equal(await page.evaluate(() => window.lab.physics.cup.flavor), 'orange')
  await page.keyboard.press('y')
  await act('finishDrink')
  assert.match(await page.innerText('.drink-line'), /空杯/)
  await page.keyboard.press('Escape')
  await type('接一杯柠檬茶送到客厅茶几上')
  await wait(() => !window.lab.policy.busy || !!window.lab.policy.ask)
  const state = await page.evaluate(() => {
    const { physics: q, policy: p } = window.lab
    return [q.supported('mug', '茶几'), q.cup.flavor, p.justFinished, p.ask?.message, p.history.slice(-6)]
  })
  console.log(state)
  assert.deepEqual(state.slice(0, 3), [true, 'lemon', '家务已完成'])
  await page.setViewportSize({ width: 1024, height: 600 })
  await page.keyboard.press('y')
  await shot('小窗点单')
  const menu = await page.locator('.drink-menu').boundingBox()
  assert.ok(menu.x > 0 && menu.y > 0 && menu.x + menu.width <= 1024 && menu.y + menu.height <= 600)
  await page.keyboard.press('Escape')
  await type('不要给书房送橙汁')
  assert.ok(await page.evaluate(() => !window.lab.policy.busy))
  assert.deepEqual(errors, [])
  console.log('drink selection, change confirmation, reuse, narrow screen, prohibition OK')
} finally {
  await browser.close()
}
