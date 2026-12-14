// Verify the physical hand transform, not just the policy flag.
import { chromium } from 'playwright-core'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const final = process.argv.includes('--final')
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const width = final ? 1600 : 896,
    height = (width * 9) / 16
  const page = await browser.newPage({ viewport: { width, height } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 180))
  })
  for (const home of (process.env.HOMES || 'court,loft,garden,villa').split(',')) {
    await page.goto('http://127.0.0.1:5173/?test&house=' + home)
    await page.waitForFunction(() => window.ready, null, { timeout: 120000 })
    const result = await page.evaluate(
      async ({ home, width, height }) => {
        const { stage: s, policy: p, physics: q } = window.lab,
          b = p.bot
        const { V } = await import('/src/form.ts')
        const { Sandbox } = await import('/src/interaction.ts')
        const { kinds, itemSpec } = await import('/src/objects.ts')
        const { places } = await import('/src/delivery.ts')
        const box = new Sandbox(
          p,
          () => {},
          () => {},
          () => {},
        )
        for (let i = 0; i < 60; i++) p.tick(1 / 60)
        const original = box.snapshot()
        const shots = {},
          stats = []
        const expect = (ok, msg) => {
          if (!ok) throw Error(home + ' ' + msg + ' ' + p.detail)
        }
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        const shot = (k) => {
          const center = b.palm.clone().add(V(0, 0.02, 0))
          const offset = V(
            k === 'coffee' ? -0.459 : k === 'toy' ? 0.172 : 0.466,
            0.044,
            0.532,
          ).applyAxisAngle(V(0, 1, 0), b.root.rotation.y)
          s.detail('托底', center.clone().add(offset), center, 37)
          s.step(0.08, p.target, false, false)
          s.finish.draw(s.scene, s.camera)
          ctx.drawImage(s.render.domElement, 0, 0, width, height)
          shots[itemSpec[k].name] = canvas.toDataURL('image/jpeg', 0.96).split(',')[1]
        }
        for (const k of [...kinds, 'off']) {
          box.restore(original)
          const key = k === 'off' ? 'remote' : k
          if (k === 'off') p.careful.delete(key)
          else p.careful.add(key)
          const site = key === 'file' ? 'Shelf' : 'Desk'
          let hand
          let frames = 0,
            walk = 0,
            worst = 0,
            peak = 0,
            prior,
            before = 0
          p.start([key + site])
          for (let i = 0; i < 12000 && p.busy; i++) {
            p.tick(1 / 60)
            expect(!p.ask || p.ask.answer !== undefined, k + ' unexpected question ' + p.ask?.message)
            if (b.support > 0 || before > 0) {
              hand = b.arms.find((a) => a.side !== b.primary).hand
              const now = hand.getWorldPosition(V())
              if (prior) peak = Math.max(peak, now.distanceTo(prior))
              prior = now
              expect(q.held?.key === key && b.otherReach === 0, k + ' hand conflict')
            }
            before = b.support
            if (b.support !== 1) continue
            const pad = hand.localToWorld(V(0, 0.032, 0.028)),
              face = V(0, 0, 1).transformDirection(hand.matrixWorld)
            const obj = q.held.mesh.position
            worst = Math.max(worst, Math.abs(pad.y - obj.y))
            expect(
              face.y > 0.999 &&
                Math.hypot(pad.x - obj.x, pad.z - obj.z) < Math.min(itemSpec[key].w, itemSpec[key].d) * 0.5,
              key + ' missed underside',
            )
            frames++
            if (p.drive) walk++
            if (home === 'court' && frames === (key === 'water' ? 217 : 5)) shot(key)
          }
          expect(!p.busy && p.doneCount === 1 && q.supported(key, places[site]), key + ' delivery failed')
          expect(
            k === 'off' ? !frames : frames > 8 && walk > 0,
            k + ' missing support ' + frames + '/' + walk,
          )
          expect(!b.support && !q.held && worst < 0.003, key + ' nonzero residual or pad gap ' + worst)
          stats.push([k, frames, +(worst * 1000).toFixed(3), +(peak * 1000).toFixed(2)])
        }
        box.restore(original)
        expect(!p.careful.has('water') && p.careful.has('file'), 'defaults')
        p.start(['remoteDesk'])
        for (let i = 0; i < 7500 && p.busy && b.support !== 1; i++) p.tick(1 / 60)
        expect(b.support === 1, 'no support stage')
        const pos = q.held.mesh.position.clone()
        p.paused = true
        for (let i = 0; i < 120; i++) p.tick(1 / 60)
        expect(q.held.mesh.position.equals(pos) && b.support === 1, 'drift on pause')
        p.stop()
        expect(b.support === 0 && !q.held, 'cancel')
        return { shots, stats }
      },
      { home, width, height },
    )
    console.log(home, JSON.stringify(result.stats))
    for (const [name, data] of Object.entries(result.shots))
      fs.writeFileSync(
        (final ? '验收截图/' : '.test/') + 'Ⅰ-托底-' + name + '-2.8.jpg',
        Buffer.from(data, 'base64'),
      )
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
