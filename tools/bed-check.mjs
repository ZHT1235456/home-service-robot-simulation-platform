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
        const { stage: s, policy: p } = window.lab,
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
        const { interpret } = await import('/src/intent.ts')

        for (const bed of h.beds) {
          box.restore(original)
          const name = bed.name
          bed.view(s)
          shot(name + '整理前')
          const cmd = interpret('帮我整理' + name + '的床铺')
          expect(cmd.tasks[0] === bed.task, 'command ' + JSON.stringify(cmd))
          p.start(cmd.tasks)
          let maxError = 0,
            steps = 0,
            paused = false
          for (let i = 0; p.busy && i < 9000; i++) {
            p.tick(1 / 60)
            if (p.ask) {
              console.log('blocked', name, b.pos.toArray(), p.detail)
              break
            }
            if (b.tool === 'linen' && b.reach === 1 && /提起被沿|拉齐被子|抚平/.test(p.detail)) {
              for (const arm of b.arms) {
                const pad = arm.hand.localToWorld(V(0, 0.023, 0.028))
                maxError = Math.max(maxError, pad.distanceTo(arm.side < 0 ? b.focus : b.otherFocus))
              }
              steps++
              if (bed.lift > 0.94 && !paused) {
                p.paused = true
                const pos = bed.progress,
                  t = bed.lift
                for (let j = 0; j < 60; j++) p.tick(1 / 60)
                expect(bed.progress === pos && bed.lift === t, 'pause')
                p.paused = false
                paused = true
                bed.workView(s)
                shot(name + '拉被')
              }
            }
          }
          const done = !p.busy && p.doneCount === 1 && bed.made && steps > 140
          stats.push([
            name,
            done,
            b.pos.toArray().map((n) => +n.toFixed(3)),
            steps,
            +(maxError * 1000).toFixed(3),
            p.detail,
          ])
          expect(done && maxError < 0.003 && paused, 'did not make ' + name + ' ' + JSON.stringify(stats))
          const state = box.snapshot()
          bed.set(0)
          box.restore(state)
          expect(bed.made, 'restore')
          box.restore(original)
          bed.set(1)
          bed.view(s)
          shot(name + '整理后')
        }
        box.restore(original)
        const all = interpret('请整理所有床铺').tasks
        expect(all.length === h.beds.length && !interpret('不要整理床铺').tasks.length, 'all / negative')
        p.start([...all, 'dock'])
        for (let i = 0; p.busy && !p.ask && i < 20000; i++) {
          p.tick(1 / 60)
          if (i % 4 === 0) h.privacy.update(4 / 60, b.pos)
        }
        expect(!p.busy && p.doneCount === all.length + 1 && h.beds.every((x) => x.made), 'chain ' + p.task)
        stats.push(['all+dock', p.doneCount, p.task, p.detail, b.pos.toArray(), p.ask?.message])
        box.restore(original)
        p.start(['bedMain'])
        for (let i = 0; i < 9000 && p.busy && h.beds[0].lift < 0.6; i++) p.tick(1 / 60)
        expect(h.beds[0].lift >= 0.6, 'missed lift')
        p.stop()
        expect(
          !h.beds[0].lift && !b.tool && !b.reach && !b.otherReach && !h.beds[0].made,
          'cancel during lift',
        )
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
