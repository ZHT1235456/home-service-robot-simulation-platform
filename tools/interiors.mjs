// Photograph each built scene, including both sides of the privacy wall.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const final = process.argv.includes('--final')
const width = final ? 1600 : 864,
  height = (width * 9) / 16
const path = final ? '验收截图/' : '.test/'
fs.mkdirSync(path, { recursive: true })
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await b.newPage({ viewport: { width, height } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(90000)
  for (const home of (process.env.HOMES || 'court,loft,garden,villa').split(',')) {
    await page.goto((process.env.TEST_ORIGIN || 'http://127.0.0.1:5173') + '/?test&house=' + home)
    await page.waitForFunction(() => window.ready)
    const shots = await page.evaluate(
      async ({ width, height }) => {
        const { policy: p, stage: s } = window.lab
        const { viewList } = await import('/src/house.ts')
        const c = document.createElement('canvas')
        c.width = width
        c.height = height
        const ctx = c.getContext('2d')
        for (let i = 0; i < 48; i++) p.tick(1 / 60)
        const shots = {}
        const capture = (name) => {
          s.resize()
          s.step(0.1, undefined, false, false)
          s.finish.draw(s.scene, s.camera)
          ctx.drawImage(s.render.domElement, 0, 0, width, height)
          shots[s.house.residence.name + '-' + name] = c.toDataURL('image/jpeg', 0.952).split(',')[1]
        }
        for (const name of ['公卫', '主卫', '浴缸水景']) {
          const i = viewList.findIndex((v) => v[0] === name)
          if (i === -1) continue
          s.jump(i)
          capture(name)
        }
        const { inspectFridge } = await import('/src/refrigerator.ts')
        p.setDoor(1)
        inspectFridge(s)
        capture('冰箱内部')
        s.setLight(2)
        capture('冷藏夜景')
        p.setDoor(0)
        return shots
      },
      { width, height },
    )
    for (const [name, data] of Object.entries(shots)) {
      assert.ok(data.length > 20000)
      fs.writeFileSync(path + name + '-2.6.jpg', Buffer.from(data, 'base64'))
    }
    console.log(home, Object.keys(shots))
  }
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
