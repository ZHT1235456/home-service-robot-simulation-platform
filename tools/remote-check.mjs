import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
mkdirSync('.test', { recursive: true })
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(30000)
  await page.goto(process.env.REMOTE_URL || 'http://127.0.0.1:5173/')
  await page.waitForSelector('#dial')
  const debug = await page.evaluate(() => !!window.lab)
  const press = (key) => page.keyboard.press(key)
  const click = (s) => page.locator(s[0] === '#' ? s : '#dock [data-do=' + s + ']').click()
  const view = async (mode) => {
    const label = { room: '自由', follow: '跟随', eye: '第一视角' }[mode]
    await page.waitForSelector('#dial[aria-label$="' + label + '"]')
    if (debug) assert.equal(await page.evaluate(() => window.lab.stage.mode), mode)
  }
  const shot = async (title) => {
    await page.waitForTimeout(400)
    await page.screenshot({ path: '.test/remote-' + title + '.jpg', quality: 92 })
  }
  async function fit(width) {
    const misses = await page.evaluate(() => {
      const rect = document.querySelector('#handset').getBoundingClientRect()
      // The dial pointer rotates beyond the button box, inside the engraved ring.
      const check = document.querySelectorAll(
        '#handset button,#utilities button,#display .readout,#card .readout',
      )
      const result = []
      for (const el of check) {
        const r = el.getBoundingClientRect()
        if (!r.width) continue
        if (
          r.left < rect.left ||
          r.right > rect.right ||
          r.top < 0 ||
          r.bottom > innerHeight ||
          (el.id !== 'dial' && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1))
        )
          result.push([
            el.id || el.innerText,
            el.clientWidth,
            el.scrollWidth,
            el.clientHeight,
            el.scrollHeight,
          ])
      }
      for (const el of document.querySelectorAll('footer button')) {
        const r = el.getBoundingClientRect()
        if (r.width && r.right > rect.left && r.left < rect.right && r.bottom > rect.top) result.push(el.id)
      }
      return result
    })
    assert.deepEqual(misses, [], 'Overflow at width ' + width + ' ' + JSON.stringify(misses))
  }
  const sizes = [
    [1920, 1080],
    [1366, 768],
    [970, 640],
    [760, 600],
    [600, 540],
    [1280, 720],
  ]
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height })
    await fit(width)
  }
  console.log(
    'Remote and footer fit',
    sizes.map((x) => x[0]),
  )
  await click('#display')
  await page.waitForSelector('#dock.mini')
  await press('u')
  await page.waitForSelector('#shortcuts:visible')
  await click('#dial')
  await view('follow')
  await page.locator('#dial').hover()
  await page.mouse.wheel(0, 105)
  await view('eye')
  const dial = await page.locator('#dial').boundingBox()
  const x = dial.x + dial.width / 2,
    y = dial.y + dial.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - 66, y, { steps: 6 })
  await page.mouse.up()
  await view('room')
  await page.locator('#dial').focus()
  await press('ArrowRight')
  await view('follow')
  await press('ArrowLeft')
  await view('room')
  console.log('Display, U, view dial click, wheel, drag and arrows OK')
  await click('compose')
  assert.ok(await page.locator('#command').evaluate((e) => e === document.activeElement))
  await shot('command')
  for (const key of ['lamp', 'television', 'fridge']) {
    const selector = '#utilities [data-do=extra-' + key + ']'
    const before = await page.getAttribute(selector, 'aria-pressed')
    await click(selector)
    assert.notEqual(await page.getAttribute(selector, 'aria-pressed'), before)
    await click(selector)
    assert.equal(await page.getAttribute(selector, 'aria-pressed'), before)
  }
  await press('Escape')
  assert.ok(await page.locator('#extension').isHidden())
  await press('Enter')
  await page.fill('#command', '未知的操作')
  await press('Enter')
  assert.equal(await page.inputValue('#command'), '未知的操作')
  assert.ok(await page.locator('#command').isVisible())
  await page.fill('#command', '帮我把客厅收拾一下，再拿瓶水到书房')
  await press('Enter')
  await page.waitForSelector('#dock[data-mode=pending]')
  await shot('plan')
  await click('accept')
  await click('pause')
  assert.equal(await page.innerText('#card [data-do=pause]'), '继续')
  if (debug) assert.ok(await page.evaluate(() => window.lab.policy.paused))
  await click('rate')
  assert.equal(await page.innerText('#card [data-do=rate] b'), '2×')
  if (debug) assert.equal(await page.evaluate(() => window.lab.policy.speed), 2)
  await click('trace')
  assert.match(await page.innerText('#panel'), /动作记录/)
  await press('Escape')
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height })
    await fit(width)
  }
  await press('Space')
  assert.equal(await page.innerText('#card [data-do=pause]'), '暂停')
  if (debug) assert.ok(!(await page.evaluate(() => window.lab.policy.paused)))
  await click('stop')
  await page.waitForSelector('#shortcuts:visible')
  assert.equal(await page.getAttribute('#dock', 'data-mode'), 'idle')
  if (debug) assert.ok(!(await page.evaluate(() => window.lab.policy.busy)))
  console.log(
    'Appliances, drawer, keyboard submission, plan, pause, speed, history, resume and cancellation OK',
  )
  await click('run-patrol')
  await page.waitForSelector('#dock[data-mode=busy]')
  await click('stop')
  await page.waitForSelector('#shortcuts:visible')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
