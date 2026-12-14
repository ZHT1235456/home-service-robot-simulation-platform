import { chromium } from 'playwright-core'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const errors = []
  const page = await browser.newPage({ viewport: { width: 996, height: 676 } })
  page.on('console', (x) => {
    if (x.type() === 'error') {
      console.log(x.text().slice(0, 340))
      errors.push(x.text())
    }
  })
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.log(e.message)
  })
  await page.goto('http://127.0.0.1:5173/?test&house=court')
  await page.waitForFunction(() => window.ready, null, { timeout: 18000 })
  const pics = await page.evaluate(async () => {
    const { stage: s, policy: p } = window.lab
    const { V } = await import('/src/form.ts')
    const data = {}
    for (const [name, x, y, z, tx, ty, tz, fov, t] of [
      ['pet', -5.958, 0.684, -1.749, -6.63, 0.28, -1.552, 49, 0.016],
      ['close', -6.158, 0.542, -1.478, -6.486, 0.452, -1.237, 25, 0.02],
      ['front', -5.63, 0.434, -1.29, -6.625, 0.319, -1.247, 30, 0.17],
      ['side', -6.23, 0.42, -1.018, -6.61, 0.303, -1.182, 61, 0.1],
      ['blink', -6.158, 0.542, -1.478, -6.486, 0.452, -1.237, 25, 1.664],
      ['bowl', -5.958, 0.684, -1.749, -6.63, 0.28, -1.366, 49, 0.01],
    ]) {
      if (name === 'bowl') {
        p.family.pouring = true
        for (let k = 0; k < 14; k++) p.family.step(0.08, p.bot.pos)
      }
      s.detail('cat', V(x, y, z), V(tx, ty, tz), fov)
      s.step(t)
      s.finish.draw(s.scene, s.camera)
      data[name] = s.render.domElement.toDataURL().split(',')[1]
    }
    return data
  })
  for (const [name, val] of Object.entries(pics))
    fs.writeFileSync('.test/tabby-' + name + '.png', Buffer.from(val, 'base64'))
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
