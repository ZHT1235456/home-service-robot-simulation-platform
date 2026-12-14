import fs from 'node:fs'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const final = process.argv.includes('--final')
const dir = final ? '验收截图/' : '.test/'
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
const errs = []
try {
  const width = final ? 1600 : 960,
    height = (width * 9) / 16
  const page = await browser.newPage({ viewport: { width, height } })
  page.on('pageerror', (e) => {
    console.error(e.message)
    errs.push(e.message)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 140))
  })
  for (const home of (process.env.HOMES || 'court,loft,garden,villa').split(',')) {
    await page.goto('http://127.0.0.1:5173/?test&house=' + home)
    await page.waitForFunction(() => window.ready, null, { timeout: 120000 })
    const { stats, shots } = await page.evaluate(
      async ({ home, width, height }) => {
        const { stage: s, policy: p, physics: q } = window.lab,
          b = p.bot,
          h = s.house
        const { V } = await import('/src/form.ts')
        const { Sandbox } = await import('/src/interaction.ts')
        const box = new Sandbox(
          p,
          () => {},
          () => {},
          () => {},
        )
        const expect = (ok, str) => {
          if (!ok) throw Error(home + ' ' + str + ' ' + p.detail)
        }
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        const shots = {},
          stats = []
        const shot = (name) => {
          s.step(0.05, p.target, false, false)
          s.finish.draw(s.scene, s.camera)
          ctx.drawImage(s.render.domElement, 0, 0, width, height)
          shots[name] = canvas.toDataURL('image/jpeg', 0.965).split(',')[1]
        }
        for (let i = 0; i < 60; i++) p.tick(1 / 60)
        const original = box.snapshot()
        for (const w of h.toilets) {
          const advance = (seconds) => {
            for (let i = 0; i < 60 * seconds; i++) w.step(1 / 60)
          }
          expect(!w.open && !w.raised, w.name + ' initial')
          w.view(s)
          if (home === 'court' && w.index === 0) shot('马桶合盖')
          box.toilet(w.index, 'lid')
          advance(1)
          expect(w.lid.rotation.x < -1.58 && w.seat.rotation.x === 0, 'lid')
          shot(w.name + '开盖')
          box.ray.set(w.base.localToWorld(V(0, 0.936, 0.422)), V(0, -1, 0))
          const surface = box.ray
            .intersectObjects(s.scene.children, true)
            .find((x) => x.object.visible && !x.object.material.transparent)
          expect(Math.abs(surface.point.y - w.height - 0.241) < 0.004, 'hidden fixed lid ' + surface.point.y)
          box.toilet(w.index, 'seat')
          advance(1)
          expect(w.seat.rotation.x < -1.46, 'seat')
          if (home === 'court' && w.index === 0) shot('掀起座圈')
          const saved = box.snapshot()
          box.toilet(w.index, 'lid')
          advance(0.45)
          expect(w.lid.rotation.x < -1.58 && w.seat.rotation.x < 0, 'seat first')
          advance(2)
          expect(!w.open && !w.raised && !w.lid.rotation.x && !w.seat.rotation.x, 'closed')
          box.restore(saved)
          expect(w.lid.rotation.x < -1.58 && w.seat.rotation.x < -1.46, 'restore')
          box.restore(original)
          box.toilet(w.index, 'seat')
          advance(0.33)
          expect(w.lid.rotation.x < 0 && !w.seat.rotation.x, 'lid first')
          box.toilet(w.index, 'lid')
          advance(2)
          expect(!w.open && !w.raised && !w.lid.rotation.x && !w.seat.rotation.x, 'reverse')
          stats.push(w.name)
        }
        return { stats, shots }
      },
      { home, width, height },
    )
    const numeral = { court: 'Ⅰ', loft: 'Ⅱ', garden: 'Ⅲ', villa: 'Ⅳ' }[home]
    for (const [key, jpg] of Object.entries(shots))
      fs.writeFileSync(dir + numeral + '-' + key + '-2.9.jpg', Buffer.from(jpg, 'base64'))
    console.log(home, JSON.stringify(stats))
  }
  assert.deepEqual(errs, [])
} finally {
  await browser.close()
}
