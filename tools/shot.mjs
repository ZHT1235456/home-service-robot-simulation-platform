import { chromium } from 'playwright-core'
import fs from 'node:fs'
fs.mkdirSync('.test', { recursive: true })
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--disable-background-timer-throttling'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1360, height: 800 } })
  page.on('pageerror', (e) => console.log('ERR', e.stack))
  page.on('console', (m) => {
    if (m.type() !== 'warning' || !m.text().includes('GPU stall'))
      console.log(m.type(), m.text().slice(0, 330))
  })
  await page.goto('http://127.0.0.1:5173/')
  await page.waitForFunction(() => window.ready, undefined, { timeout: 40000 })
  await page.waitForTimeout(600)
  await page.screenshot({ path: '.test/room.png' })
  console.log(
    await page.evaluate(() => [
      window.lab.stage.render.info.render.calls,
      window.lab.stage.render.info.render.triangles,
      document.body.innerText.slice(0, 120),
    ]),
  )
} finally {
  await browser.close()
}
