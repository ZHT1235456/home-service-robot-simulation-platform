import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { createServer } from 'vite'
const server = await createServer({
  logLevel: 'error',
  cacheDir: '.test/vite-queue-ui',
  optimizeDeps: { entries: ['index.html'] },
  server: { host: '127.0.0.1', port: 0, strictPort: false, watch: null, hmr: false, open: false },
})
let browser
const final = process.argv.includes('--final')
try {
  await server.listen()
  browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader'],
  })
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.setDefaultTimeout(90000)
  const wait = (fn) => p.waitForFunction(fn, null, { timeout: 125000 })
  const hit = (k) => p.locator('[data-do="' + k + '"]').click({ timeout: 12000 })
  const send = async (text) => {
    if (!(await p.isVisible('#command'))) await p.keyboard.press('Enter')
    await p.fill('#command', text, { timeout: 11000 })
    await p.keyboard.press('Enter')
  }
  const shot = async (name) => {
    await p.mouse.move(14, 120)
    await p.waitForTimeout(470)
    await p.screenshot({ path: (final ? '验收截图/Ⅰ-' : '.test/') + name + '-2.12.jpg', quality: 95 })
  }
  const tasks = () => p.evaluate(() => window.lab.policy.pending.map((j) => j.task))
  const bounds = async () => {
    const bad = await p.evaluate(() =>
      Array.from(document.querySelectorAll('#dock button,#dock input'))
        .filter((n) => {
          const b = n.getBoundingClientRect()
          return (
            b.width && (b.left < 0 || b.right > innerWidth + 1 || b.top < 0 || b.bottom > innerHeight + 1)
          )
        })
        .map((n) => n.outerHTML.slice(0, 90)),
    )
    assert.deepEqual(bad, [])
  }
  await p.goto(server.resolvedUrls.local[0])
  await wait(() => window.ready)
  await p.evaluate(() => (window.lab.policy.speed = 4))
  await send('等我吃完饭再收拾餐桌，最后去客厅等我')
  assert.match(await p.innerText('#action-detail'), /等你吃完饭.*整理餐桌.*客厅等候/s)
  await hit('accept')
  await wait(() => window.lab.policy.waitingFor === 'afterDinner')
  await shot('饭后再整理')
  await hit('agenda')
  await send('去书房等我')
  await hit('agenda-add')
  assert.deepEqual(await tasks(), ['meal', 'waitLounge', 'waitStudy'])
  await send('优先把书放到书架上')
  await bounds()
  await shot('调整任务清单')
  await p.setViewportSize({ width: 1024, height: 600 })
  await bounds()
  await shot('小窗任务清单')
  await p.setViewportSize({ width: 1440, height: 900 })
  await hit('agenda-now')
  await wait(() => window.lab.policy.task === 'bookShelf')
  await hit('pause')
  assert.equal(await p.evaluate(() => window.lab.policy.paused), true)
  const ids = await p.evaluate(() => window.lab.policy.pending.map((j) => j.id))
  await hit('job-up-' + ids[2])
  assert.deepEqual(await tasks(), ['meal', 'waitStudy', 'waitLounge'])
  await hit('job-remove-' + ids[2])
  assert.deepEqual(await tasks(), ['meal', 'waitLounge'])
  await shot('优先送书')
  await p.keyboard.press('Escape')
  await hit('pause')
  await wait(() => window.lab.policy.waitingFor === 'afterDinner')
  assert.ok(
    await p.evaluate(
      () => window.lab.physics.supported('book', '书架') && window.lab.physics.supported('plate', '餐桌'),
    ),
  )
  console.log('Confirmed insertion, paused reordering, removal and return to condition OK')
  await send('我回来了')
  assert.deepEqual(await tasks(), ['meal', 'waitLounge'])
  await send('我吃完了')
  await wait(() => window.lab.policy.ask?.message.startsWith('桌上还有') || !window.lab.policy.busy)
  if (await p.isVisible('#response [data-do=answer-0]')) await hit('answer-0')
  await wait(() => !window.lab.policy.busy)
  assert.deepEqual(
    await p.evaluate(() => [
      window.lab.policy.doneCount,
      window.lab.policy.justFinished,
      window.lab.physics.supported('plate', '沥水架'),
    ]),
    [3, '我在客厅等你', true],
  )
  await send('等我说开始再去书房等我')
  await hit('accept')
  await p.locator('#response [data-do^=signal-]').click()
  await wait(() => !window.lab.policy.busy)
  assert.equal(await p.evaluate(() => window.lab.policy.justFinished), '我在书房等你')
  console.log('Typed signal, manual signal and final destinations OK')
  await send('等我回家再去客厅等我')
  await hit('accept')
  await p.locator('#response [data-do^=job-remove-]').click()
  await wait(() => !window.lab.policy.busy)
  assert.equal(await p.evaluate(() => window.lab.policy.doneCount), 0)
  await p.keyboard.press('j')
  const circuit = (label) => p.locator('#panel button[aria-label="' + label + '"]').click()
  await circuit('拔下饮水机插头')
  await p.keyboard.press('Escape')
  await send('等饮水机通电后再给书房送杯橙汁')
  await hit('accept')
  await p.locator('#response [data-do=fixtures]').click()
  await circuit('接上饮水机插头')
  assert.equal(await p.evaluate(() => window.lab.policy.waitingFor), 'afterPower')
  await circuit('开启饮水机')
  await p.keyboard.press('Escape')
  await wait(() => window.lab.policy.task === 'orangeDesk')
  await wait(() => !window.lab.policy.busy)
  assert.deepEqual(
    await p.evaluate(() => {
      const q = window.lab.physics
      return [q.cup.flavor, q.cup.ml, q.supported('mug', '书桌')]
    }),
    ['orange', 400, true],
  )
  assert.deepEqual(errors, [])
  console.log('Skip, reconnect outlet and resume from the power panel OK')
} finally {
  await browser?.close()
  await server.close()
}
