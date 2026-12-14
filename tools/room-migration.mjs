// Fixtures were saved by the 2.4.0 renderer with a fresh household in each home.
import fs from 'node:fs'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const states = JSON.parse(fs.readFileSync(new URL('./rooms-v3.json', import.meta.url), 'utf8'))
assert.deepEqual(
  states.map((s) => s.residence),
  ['court', 'loft', 'garden', 'villa'],
)
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 920, height: 568 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(90000)
  for (const state of states) {
    const id = state.residence
    await page.goto((process.env.TEST_ORIGIN || 'http://127.0.0.1:5173') + '/?test&house=' + id)
    await page.waitForFunction(() => window.ready)
    const result = await page.evaluate(async (state) => {
      const { policy: p, physics: ph } = window.lab
      const { Sandbox } = await import('/src/interaction.ts')
      const { hits } = await import('/src/path.ts')
      const noop = () => {}
      const box = new Sandbox(p, noop, noop, noop)
      const expected = JSON.parse(box.snapshot())
      const restore = () => {
        if (!box.restore(JSON.stringify(state))) throw Error('旧存档恢复失败')
        for (let i = 0; i < 90; i++) p.tick(1 / 60)
        const migrated = JSON.parse(box.snapshot())
        if (migrated.ver !== 5 || migrated.residence !== state.residence) throw Error('住宅版本与预期不符')
        if (ph.blocks.some((b) => hits(p.bot.pos.x, p.bot.pos.z, b, 0.305))) throw Error('旧站位与新家具冲突')
        return migrated
      }
      const next = restore()
      const mismatch = []
      const places = {
        water: '冰箱冷藏层',
        plate: '餐桌',
        coffee: '餐桌',
        mug: '厨房台面',
        file: '餐桌',
        book: '茶几',
        toy: '茶几',
        remote: '茶几',
      }
      for (const [key, x, y, z] of next.items) {
        const [, u, v, w] = expected.items.find((item) => item[0] === key)
        if (Math.hypot(x - u, y - v, z - w) > 0.008 || !ph.supported(key, places[key]))
          mismatch.push({ key, expected: [u, v, w], actual: [x, y, z] })
      }
      if (Math.hypot(...next.bot.map((n, i) => n - expected.bot[i])) > 0.01) mismatch.push('初始站位')
      if (state.residence === 'garden') {
        const remote = state.items.find((o) => o[0] === 'remote')
        remote.splice(1, 3, 5.291, 0.555, 0.728)
        restore()
        if (!ph.supported('remote', '电视柜')) mismatch.push('电视柜')
      }
      return { checked: next.items.length, mismatch }
    }, state)
    console.log(id, result)
    assert.equal(result.checked, 8)
    assert.deepEqual(result.mismatch, [])
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
