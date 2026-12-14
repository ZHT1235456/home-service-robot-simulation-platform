import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import fs from 'node:fs'
fs.mkdirSync('.test', { recursive: true })
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const p = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 300))
  })
  const key = (k) => p.keyboard.press(k)
  const click = (k) => p.locator('[data-do="' + k + '"]').click()
  const shot = async (k) => {
    await p.waitForTimeout(300)
    await p.screenshot({ path: '.test/gallery-' + k + '.jpg', quality: 92 })
  }
  const expect = (title) =>
    p.waitForFunction(
      (title) =>
        document.querySelector('#artTitle').textContent === title &&
        !document.querySelector('#artBar').hidden,
      title,
    )
  const close = () => p.waitForSelector('#address:visible')
  const pose = () =>
    p.evaluate(() => {
      const { stage: s } = window.lab,
        c = s.camera
      return [s.mode, s.view, ...c.position.toArray(), ...c.quaternion.toArray(), c.fov]
    })
  for (const house of ['court', 'loft', 'garden', 'villa']) {
    await p.goto('http://127.0.0.1:5173/')
    await p.evaluate((h) => localStorage.setItem('oriel.residence', h), house)
    await p.reload()
    await p.waitForFunction(() => window.ready)
    const names = await p.evaluate(() => window.lab.stage.house.gallery.map((w) => w.title))
    const first = await pose()
    if (house === 'court') {
      const pt = await p.evaluate(() => {
        const s = window.lab.stage
        const pos = s.house.gallery[0].center.clone().project(s.camera)
        return [((pos.x + 1) * innerWidth) / 2, ((1 - pos.y) * innerHeight) / 2]
      })
      await p.mouse.move(...pt)
      await p.waitForSelector('#hover:not(:empty)')
      assert.match(await p.locator('#hover').innerText(), /鹤影流金/)
      await p.mouse.click(...pt)
    } else if (house === 'villa') {
      await p.locator('#camera').click()
      await click('gallery')
    } else await key('g')
    await expect(names[0])
    await shot(house)
    await click('art-prev')
    await expect(names.at(-1))
    await click('art-next')
    await expect(names[0])
    for (let i = 1; i < names.length; i++) {
      await key(i % 2 ? 'ArrowRight' : 'g')
      await expect(names[i])
      if (names[i] === '云岭行舟' || names[i] === '弦上独白') await shot(house + '-detail')
    }
    await key('Escape')
    await close()
    assert.deepEqual(await pose(), first)
    await key('g')
    await expect(names[0])
    await key('ArrowLeft')
    await expect(names.at(-1))
    await click('art-back')
    await close()
    assert.deepEqual(await pose(), first)
    if (house === 'court') {
      await key('2')
      assert.match(await p.locator('#toast').textContent(), /跟随视角/)
      await key('g')
      await expect(names[0])
      assert.equal(await p.locator('#toast').textContent(), '')
      await key('Escape')
      await close()
      assert.equal((await pose())[0], 'follow')
      await key('g')
      await expect(names[0])
      await key('3')
      await close()
      assert.equal((await pose())[0], 'eye')
    }
    console.log(house, names.length, 'controls and return OK')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
