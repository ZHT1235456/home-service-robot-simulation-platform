import fs from 'node:fs'
import { build, preview } from 'vite'
import { chromium } from 'playwright-core'
const dir = '.test/soak-app'
const runtime = Number(process.env.SOAK_SECONDS || 1800)
await build({ logLevel: 'error', build: { outDir: dir } })
const server = await preview({
  preview: { port: 4422, host: '127.0.0.1', strictPort: true },
  build: { outDir: dir },
})
const browser = await chromium.launch({
  headless: true,
  channel: 'chrome',
  args: ['--disable-background-timer-throttling', '--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1152, height: 720 } })
  const record = { runtime, seconds: 0, completed: 0, errors: [], cycles: 0 }
  const save = () => fs.writeFileSync('.test/soak.json', JSON.stringify(record))
  page.on('pageerror', (e) => record.errors.push(e.message))
  page.on('crash', () => record.errors.push('crash'))
  await page.goto('http://127.0.0.1:4422/')
  await page.locator('#exit').waitFor({ timeout: 45000 })
  const start = Date.now()
  while (record.seconds < runtime) {
    if (await page.locator('#card').isVisible()) {
      if (await page.locator('[data-do=answer-0]').isVisible()) {
        const msg = await page.locator('#response p').innerText()
        if (!msg.startsWith('桌上')) throw new Error(msg)
        await page.locator('[data-do=answer-0]').click()
      }
    } else {
      if (record.cycles > 0) record.completed++
      if (record.cycles && record.cycles % 3 === 0) {
        for (const key of ['#settings', '[data-do=reset]', '[data-do=yes]', '#light'])
          await page.locator(key).click()
      }
      const name = ['water', 'meal', 'tidy'][record.cycles % 3]
      await page.locator('[data-do=run-' + name + ']').click()
      record.cycles++
    }
    await page.waitForTimeout(1900)
    record.seconds = Math.round((Date.now() - start) / 1000)
    save()
    if (record.errors.length) throw new Error(record.errors[0])
  }
  console.log(JSON.stringify(record))
} finally {
  await browser.close()
  server.httpServer.close()
}
