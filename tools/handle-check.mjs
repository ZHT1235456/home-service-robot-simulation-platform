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
          b = p.bot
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
        const cup = q.items.find((x) => x.key === 'coffee')
        const { cupGrip } = await import('/src/mug.ts')
        const { itemSpec } = await import('/src/objects.ts')
        const size = itemSpec.coffee
        const up = V(0, 1, 0)
        const position = cup.mesh.position.clone()
        function inspect() {
          const arm = b.arms.find((a) => a.side === b.primary)
          const grip = b.contacts[b.arms.filter((a) => a.side === b.primary || b.support === 1).indexOf(arm)]
          const center = cup.mesh.position.clone().add(V(0, size.h / 2, 0))
          const local = (point) => point.clone().sub(center).applyAxisAngle(up, -q.cupYaw)
          const { origin, face, fingers, thumb } = grip
          const pads = fingers.map(local)
          return {
            ok: cupGrip(center, q.cupYaw, origin, face, fingers, thumb),
            wrong: cupGrip(center, q.cupYaw + Math.PI, origin, face, fingers, thumb),
            pads: [...pads, local(thumb)].map((v) => v.toArray().map((t) => Math.round(1000 * t))),
          }
        }
        for (const [j, angle] of [
          0,
          Math.PI / 2,
          Math.PI,
          -Math.PI / 2,
          Math.PI * 0.25,
          -Math.PI * 0.75,
        ].entries()) {
          box.restore(original)
          q.move(cup, position, angle)
          for (let i = 0; i < 25; i++) p.tick(1 / 60)
          const loaded = box.snapshot()
          box.restore(original)
          box.restore(loaded)
          expect(Math.abs(q.cupYaw - angle) < 0.0001, 'rotation not restored')
          if (j === 5) p.careful.delete('coffee')
          let support = false,
            checks = 0,
            failed = 0,
            side = 0
          p.start(['coffeeDesk'])
          for (let i = 0; p.busy && i < 10000; i++) {
            p.tick(1 / 60)
            if (p.ask) {
              stats.push([
                j,
                'ASK',
                p.ask.message,
                b.palm.distanceTo(b.focus),
                p.history.slice(-6),
                b.primary,
                inspect().pads,
              ])
              break
            }
            if (q.held?.key !== 'coffee') continue
            side = b.primary
            const frame = inspect()
            if (!frame.ok || frame.wrong) failed++
            checks++
            if (b.support === 1) support = true
            if (
              (b.support === 1 || !p.careful.has('coffee')) &&
              home === 'court' &&
              j === 0 &&
              checks % 11 === 0 &&
              !shots['杯把握持']
            ) {
              const center = cup.mesh.position.clone().add(V(0, 0.066, 0))
              const eye = center.clone().add(V(0.347, 0.112, side * 0.397).applyAxisAngle(up, q.cupYaw))
              s.detail('握住杯把', eye, center, 35)
              shot('杯把握持')
              s.detail(
                '掌心',
                center.clone().add(V(0.158, 0.085, side * 0.453).applyAxisAngle(up, q.cupYaw)),
                center,
                34,
              )
              shot('杯把内侧')
            }
          }
          expect(
            checks >= 170 && failed === 0 && support === (j !== 5) && !p.busy && p.doneCount === 1,
            'handle pose ' + j + ' ' + JSON.stringify(stats),
          )
          expect(q.supported('coffee', '书桌'), 'cup did not settle on the desk ' + j)
          stats.push([j, side, checks, failed, support, p.doneCount])
        }
        expect(new Set(stats.map((row) => row[1])).size === 2, 'hand did not follow handle')
        box.restore(original)
        const yaw = -Math.PI / 2
        q.move(cup, position, yaw)
        for (let i = 0; i < 25; i++) p.tick(1 / 60)
        p.start(['coffeeDesk'])
        for (let i = 0; p.busy && !p.ask && i < 10000 && b.support !== 1; i++) p.tick(1 / 60)
        expect(q.held === cup && b.support === 1, 'expected supported cup before cancellation')
        p.stop()
        expect(!q.held && Math.abs(q.cupYaw - yaw) < 1e-6, 'cancel yaw')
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
