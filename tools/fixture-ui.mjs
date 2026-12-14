import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(90000)
  await page.goto((process.env.TEST_ORIGIN || 'http://127.0.0.1:5173') + '/?house=court')
  await page.waitForSelector('#fixtures')
  const click = (k) => page.locator('[data-do="fix-' + k + '"]').click()
  const shot = async (name) => {
    await page.screenshot({
      path: (process.argv.includes('--final') ? '验收截图/' : '.test/') + 'Ⅰ-' + name + '-2.7.jpg',
      quality: 94,
    })
  }
  await page.keyboard.press('j')
  const data = await page.evaluate(() => {
    const { power, storage } = window.lab.stage.house
    return {
      k: power.circuits.findIndex((c) => c.name === '电热水壶'),
      l: storage.leaves.findIndex((a) => a.name === '锅具柜' && a.center.y > 0.4),
      t: power.circuits.findIndex((c) => c.name === '厨房灯'),
    }
  })
  const wait = async (predicate) => page.waitForFunction(predicate, data)
  await click('toggle-' + data.k)
  await wait(({ k }) => window.lab.stage.house.power.circuits[k].on)
  await shot('家居控制')
  await click('plug-' + data.k)
  await wait(({ k }) => !window.lab.stage.house.power.circuits[k].plugged)
  await click('plug-' + data.k)
  await click('tab-1')
  await click('leaf-' + (data.l + 1))
  await wait(({ l }) => window.lab.stage.house.storage.leaves[l].fraction === 1)
  await shot('柜门控制')
  await click('cold-1')
  await wait(() => window.lab.stage.house.refrigerator.drawers[1].amount === 1)
  await click('cold-1')
  await wait(() => !window.lab.stage.house.refrigerator.drawers[1].amount)
  await click('leaf-' + (data.l + 1))
  await click('shut')
  await wait(({ l }) => window.lab.stage.house.storage.leaves[l].fraction === 0)
  await page.keyboard.press('Escape')
  // Use the actual pointer picking code on a merged, closed cabinet face.
  async function point(type) {
    return page.evaluate(
      async ({ data, type }) => {
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
        const s = window.lab.stage,
          h = s.house
        s.camera.updateMatrixWorld()
        const pt = (type === 'rocker' ? h.power.circuits[data.t].center : h.storage.leaves[data.l].center)
          .clone()
          .project(s.camera)
        return [((pt.x + 1) * innerWidth) / 2, ((1 - pt.y) * innerHeight) / 2]
      },
      { data, type },
    )
  }
  await page.mouse.click(...(await point('front')))
  await wait(({ l }) => window.lab.stage.house.storage.leaves[l].fraction === 1)
  await page.locator('#fixtures').click()
  await click('tab-0')
  await click('look-' + data.t)
  await page.keyboard.press('Escape')
  const rocker = await point('rocker')
  await page.mouse.move(...rocker)
  await page.waitForFunction(() => document.querySelector('#hover')?.textContent?.includes('厨房灯'), null, {
    timeout: 12000,
  })
  await page.mouse.click(...rocker)
  await wait(({ t }) => !window.lab.stage.house.power.circuits[t].on)
  await page.keyboard.press('j')
  await click('tab-2')
  await click('mirror-0')
  await wait(() => window.lab.stage.detailName === '公卫镜前')
  await page.keyboard.press('Escape')
  await page.keyboard.press('1')
  await page.setViewportSize({ width: 1024, height: 640 })
  await page.keyboard.press('j')
  await click('tab-0')
  await shot('小屏控制')
  assert.deepEqual(errors, [])
  console.log('J, fixture tabs, cabinet, direct 3D picking, rocker, appliance and mirror shortcuts OK')
} catch (error) {
  console.error(errors)
  throw error
} finally {
  await browser.close()
}
