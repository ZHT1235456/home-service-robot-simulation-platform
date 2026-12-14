import fs from 'node:fs'
import { createServer } from 'vite'
import { chromium } from 'playwright-core'
const all = [],
  errors = []
const server = await createServer({
  logLevel: 'error',
  cacheDir: '.test/vite-clearance',
  optimizeDeps: { entries: ['index.html'] },
  server: { host: '127.0.0.1', port: 0, strictPort: false, watch: null, hmr: false, open: false },
})
let browser
try {
  await server.listen()
  browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader'],
  })
  const page = await browser.newPage({ viewport: { width: 1152, height: 720 } })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'log') console.log(m.text())
  })
  page.setDefaultTimeout(120000)
  for (const home of (process.env.HOMES || 'court,loft,garden,villa').split(',')) {
    await page.goto(server.resolvedUrls.local[0] + '?test&house=' + home)
    await page.waitForFunction(() => window.ready)
    const rows = await page.evaluate(
      async ({ home, mode }) => {
        const { policy: p, physics: q } = window.lab,
          b = p.bot
        const { Sandbox } = await import('/src/interaction.ts')
        const { itemSpec } = await import('/src/objects.ts')
        const { V } = await import('/src/form.ts')
        const box = new Sandbox(
          p,
          () => {},
          () => {},
          () => {},
        )
        const tick = (n = 1) => {
          while (n-- > 0) p.tick(1 / 60)
        }
        const item = (k) => q.items.find((o) => o.key === k)
        tick(66)
        const orig = box.snapshot()
        const reset = () => {
          if (p.busy) p.stop()
          if (!box.restore(orig)) throw Error('restoring')
          tick(60)
        }
        const { diningRoom } = await import('/src/residence.ts')
        const { places } = await import('/src/delivery.ts')
        const { paired } = await import('/src/grasp.ts')
        const side = diningRoom.side
        const cases = [
          ['书侧有高瓶', 'book', 'Desk', -0.19, 0],
          ['前臂路径有高瓶', 'book', 'Desk', home === 'loft' ? 0.21 : 0.27, home === 'loft' ? -0.04 : -0.1],
          [
            '收书时瓶子挡路',
            'book',
            'Desk',
            home === 'loft' ? 0.162 : 0.2,
            home === 'loft' ? -0.128 : -0.162,
          ],
          ['盘前有高瓶', 'plate', 'Rack', 0, 0.198 * side],
          ['拿起后临时加瓶', 'plate', 'Rack', 0, 0.198 * side, 'late'],
          ['遥控器前有高瓶', 'remote', 'Desk', 0, 0.175],
          ['托文件时避让', 'file', 'Shelf', 0, 0.24 * side],
          ['到达前书桌变拥挤', 'book', 'Desk', -0.19, 0, 'newSlot'],
          ['杯把被堵后重试', 'coffee', 'Desk', 0.166, 0, 'blocked'],
        ]
        const rows = []
        for (const [name, key, site, dx, dz, kind] of cases) {
          if (mode && !mode.split(',').includes(key)) continue
          reset()
          const target = item(key),
            blocker = item('water')
          const old = target.mesh.position.clone(),
            drop = q.destination(key, places[site])
          const anchors = new Map(q.items.map((o) => [o, o.mesh.position.clone()]))
          const add = (point) => {
            const surface = q.support(point.x, point.z)
            if (!q.placeOn(blocker, surface, point.x + dx, point.z + dz)) throw Error('setup ' + name)
            anchors.set(blocker, blocker.mesh.position.clone())
          }
          const inserted = kind === 'late' || kind === 'newSlot'
          if (!inserted) {
            add(old)
            tick(35)
          }
          p.start([key + site])
          const id = p.current.id
          let drift = 0,
            closest = Infinity,
            held = 0,
            changed = false,
            retried = false,
            peak = 0,
            last,
            fail
          const check = (ok, message) => {
            if (!ok) throw Error(message)
          }
          try {
            for (let t = 0; t < 12000 && p.busy; t++) {
              if (
                !changed &&
                ((kind === 'late' && p.detail === '平稳抬起' && p.elapsed > 0.12) ||
                  (kind === 'newSlot' && p.drive && q.held))
              ) {
                add(kind === 'late' ? old : drop)
                changed = true
              }
              tick()
              if (p.ask && p.ask.answer === undefined) {
                check(
                  kind === 'blocked' && !retried && p.ask.message.includes('可能碰到瓶装水'),
                  'unexpected ' + p.ask.message,
                )
                const before = b.pos.clone()
                tick(45)
                check(
                  !q.held && b.pos.equals(before) && target.mesh.position.distanceTo(old) < 0.003,
                  'moved while blocked',
                )
                check(box.place('water', '冰箱冷藏层'), 'could not clear')
                anchors.set(blocker, blocker.mesh.position.clone())
                tick(35)
                p.answer(0)
                retried = true
              }
              if (p.busy) check(p.current?.id === id, 'job replaced')
              if (q.held) {
                check(q.held === target, 'wrong grasp')
                if (last) peak = Math.max(peak, b.palm.distanceTo(last))
                last = b.palm.clone()
                held++
                check(q.held.body.collider(0).collisionGroups() !== 0, 'held collider off')
              }
              for (const [other, original] of anchors) {
                if (other === target) continue
                drift = Math.max(drift, other.mesh.position.distanceTo(original))
                if (other.mesh.position.distanceTo(b.pos) > 1.75) continue
                const col = other.body.collider(0)
                if (q.held) {
                  const contact = col.contactCollider(q.held.body.collider(0), 0.1)
                  if (contact) closest = Math.min(closest, contact.distance)
                  check(
                    !contact || contact.distance >= 0,
                    'payload intersected ' + other.key + ' in ' + p.detail,
                  )
                }
                if (b.tool !== key || !b.reach) continue
                for (const arm of b.arms) {
                  if (arm.side !== b.primary && !paired(key) && !b.support && !b.otherReach) continue
                  if (arm.hand.getWorldPosition(V()).distanceTo(other.mesh.position) > 0.74) continue
                  const test = (v, r) => {
                    const proj = col.projectPoint(v, false)
                    const d = v.distanceTo(proj.point) - r
                    check(!proj.isInside && d >= -0.0001, 'hand/arm hit ' + other.key + ' at ' + p.detail)
                  }
                  for (const pad of [...arm.digits.pads, arm.digits.thumbPad])
                    test(pad.getWorldPosition(V()), 0.009)
                  const wrist = arm.hand.localToWorld(V(0, 0.109, 0)),
                    elbow = arm.elbow.getWorldPosition(V())
                  for (let j = -1; j <= 1; j++) test(arm.hand.localToWorld(V(0.025 * j, 0.033, 0)), 0.031)
                  for (let j = 0; j <= 8; j++) test(elbow.clone().lerp(wrist, j / 8), 0.044)
                }
              }
            }
            tick(36)
            check(p.doneCount === 1 && !p.busy && held && q.supported(key, places[site]), 'did not land')
            check(drift < 0.0035 && peak < 0.048, 'jump or moved neighbour ' + drift + ' ' + peak)
            if (inserted) check(changed, 'did not insert')
            if (kind === 'late') check(p.history.includes('附近物品移动，重新检查'), 'no live recheck')
            if (kind === 'newSlot')
              check(
                target.mesh.position.distanceTo(drop) > 0.12 && p.history.some((m) => m.includes('换个落点')),
                'no new slot',
              )
            if (kind === 'blocked') check(retried, 'no pause')
          } catch (e) {
            fail = e.message
          }
          const action = p.history.filter((m) => /避开|换个落点|附近物品|等待你的选择/.test(m))
          const row = {
            home,
            name,
            action,
            held,
            drift: +(drift * 1000).toFixed(2),
            gap: Number.isFinite(closest) ? +(closest * 1000).toFixed(2) : null,
            peak: +(peak * 1000).toFixed(2),
            fail,
          }
          // A flat load turned for a shallow shelf must still be retrievable
          // after saving the scene. Check the return leg independently.
          if (key === 'file' && !fail) {
            const saved = box.snapshot()
            if (!box.restore(saved)) row.fail = 'Cannot restore shelf placement'
            tick(60)
            p.start(['fileDesk'])
            let frames = 0
            while (p.busy && !p.ask && frames++ < 9500) {
              tick()
              const pos = b.pos
              if (q.parts.body(pos.x, pos.y, pos.z) || (b.tool && b.reach > 0 && p.arms.hit([], 0)))
                row.fail = 'Contact on return leg'
            }
            tick(40)
            if (p.busy || !q.supported(key, '书桌')) row.fail = p.ask?.message || 'Return leg failed'
            row.returnFrames = frames
            fail = row.fail
          }
          rows.push(row)
          console.log(
            home,
            name,
            fail ? JSON.stringify([fail, p.history.slice(-8)]) : 'ok',
            row.drift,
            row.gap,
            row.peak,
            action.join('/'),
          )
        }
        return rows
      },
      { home, mode: process.env.CASES || '' },
    )
    all.push(...rows)
    fs.writeFileSync('.test/clearance-' + home + '.json', JSON.stringify(rows ?? null, null, 2))
  }
} finally {
  await browser?.close()
  await server.close()
}
if (errors.length) throw Error(errors.join('\n'))
if (all.some((r) => r.fail)) process.exitCode = 1
else if (!process.env.HOMES && !process.env.CASES) await import('./clearance-report.mjs')
