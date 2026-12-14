// Test the object menu with its real UI handlers enabled. The separate
// delivery matrix is responsible for full robot motion and physical checks.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { labels, furniture } from './delivery-cases.mjs'
const origin = process.env.TEST_ORIGIN || 'http://127.0.0.1:5173'
const browser = await chromium.launch({
  headless: true,
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
const errors = [],
  results = []
try {
  fs.mkdirSync('.test', { recursive: true })
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  page.setDefaultTimeout(90000)
  page.on('pageerror', (e) => errors.push(e.message))
  for (const home of ['court', 'loft', 'garden', 'villa']) {
    await page.goto(origin + '/?menu=' + home)
    await page.waitForFunction(() => window.ready)
    if ((await page.evaluate(() => window.lab.stage.house.residence.id)) !== home) {
      await page.evaluate((id) => localStorage.setItem('oriel.residence', id), home)
      await page.reload()
      await page.waitForFunction(() => window.ready)
    }
    const rows = await page.evaluate(
      ({ labels, furniture, home }) => {
        const {
          policy: p,
          physics: ph,
          stage: s,
          ui: { box },
        } = window.lab
        const check = (ok, reason) => {
          if (!ok) throw Error(reason)
        }
        const tick = (n = 1) => {
          for (let i = 0; i < n; i++) p.tick(1 / 60)
        }
        check(home === s.house.residence.id, 'wrong home')
        tick(60)
        const start = box.snapshot(),
          rows = []
        const defaults = ['book', 'coffee', 'file', 'mug', 'remote']
        for (const kind of Object.keys(labels)) {
          const original = defaults.includes(kind)
          const button = () => document.querySelector('#panel [data-do="careful-' + kind + '"]')
          box.choose(kind)
          check(button()?.innerText.includes(original ? '已开启' : '已关闭'), 'initial handling ' + kind)
          button().click()
          check(p.careful.has(kind) !== original, 'toggle handling ' + kind)
          const saved = box.snapshot()
          check(box.restore(start) && p.careful.has(kind) === original, 'default restore ' + kind)
          check(box.restore(saved) && p.careful.has(kind) !== original, 'modified restore ' + kind)
          check(box.restore(start), 'restore initial state')
          tick(2)
        }
        const old = JSON.parse(start)
        delete old.careful
        check(
          box.restore(JSON.stringify(old)) && [...p.careful].sort().join() === defaults.join(),
          'earlier save',
        )
        const buttons = () => [...document.querySelectorAll('#panel .targets button')]
        const targetButton = (label) => buttons().find((el) => el.innerText === label)
        for (const [kind, label] of Object.entries(labels))
          for (const [site, target] of Object.entries(furniture)) {
            const id = kind + site
            const ob = ph.items.find((item) => item.key === kind)
            const open = () => {
              box.choose(kind)
              check(document.querySelector('#panel h2')?.innerText.includes(label), 'title ' + id)
              check(
                buttons().length === 8 && buttons().every((el) => el.offsetWidth > 0 && !el.disabled),
                'list ' + id,
              )
              check(targetButton(target)?.dataset.do === 'run-' + id, 'robot button ' + id)
            }
            open()
            targetButton(target).click()
            check(
              p.task === id && document.getElementById('action-title').innerText.includes(target),
              'first frame title ' + id,
            )
            tick(2)
            check(p.busy && p.task === id, 'robot task ' + id + ' got ' + p.task)
            p.stop()
            check(box.restore(start), 'robot reset')
            tick(26)
            open()
            document.querySelector('#panel [data-do="direct-' + kind + '"]').click()
            check(
              buttons().length === 8 && targetButton(target)?.dataset.do === 'place-' + kind + '-' + target,
              'sandbox button ' + id,
            )
            targetButton(target).click()
            tick(50)
            check(!p.busy && ph.supported(kind, target), 'sandbox placement ' + id)
            check(ph.placeAt(ob.mesh.position.x, ob.mesh.position.z) === target, 'wrong support ' + id)
            rows.push({ home, id, label, target, robot: true, sandbox: true })
            check(box.restore(start), 'sandbox reset')
            tick(26)
          }
        return rows
      },
      { labels, furniture, home },
    )
    assert.equal(rows.length, Object.keys(labels).length * Object.keys(furniture).length)
    results.push(...rows)
    console.log(home, rows.length, 'robot buttons and sandbox buttons OK')
  }
  assert.deepEqual(errors, [])
  fs.writeFileSync('.test/delivery-menu.json', JSON.stringify(results, null, 2))
} finally {
  await browser.close()
}
