// Exercise the public interpreter, vision, grasp, dispenser, liquid and real support contacts.
import { createServer } from 'vite'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const final = process.argv.includes('--final')
const server = process.env.TEST_ORIGIN
  ? undefined
  : await createServer({
      logLevel: 'error',
      cacheDir: '.test/vite-dispenser',
      optimizeDeps: { entries: ['index.html'] },
      server: { host: '127.0.0.1', port: 0, strictPort: false, watch: null, hmr: false, open: false },
    })
const errors = [],
  summary = []
let browser
try {
  await server?.listen()
  const origin = process.env.TEST_ORIGIN ?? server.resolvedUrls.local[0].replace(/\/$/, '')
  browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader'],
  })
  const page = await browser.newPage({ viewport: { width: final ? 1440 : 1024, height: final ? 810 : 576 } })
  page.setDefaultNavigationTimeout(120000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  for (const id of (process.env.HOMES ?? 'court,loft,garden,villa').split(',')) {
    await page.goto(origin + '/?test&house=' + id)
    await page.waitForFunction(() => window.ready, null, { timeout: 100000 })
    const result = await page.evaluate(async (id) => {
      const { stage: s, physics: q, policy: p } = window.lab
      const { Sandbox } = await import('/src/interaction.ts')
      const { V } = await import('/src/form.ts')
      const { interpret } = await import('/src/intent.ts')
      const { watchDispenser, rejectTopEntry } = await import('/tools/dispenser-audit.mjs')
      const { spawn } = await import('/src/objects.ts')
      const { dishReturn } = await import('/src/washing.ts')
      const { fountain: f } = await import('/src/drinks.ts')
      const { cupGrip } = await import('/src/mug.ts')
      const box = new Sandbox(
        p,
        () => {},
        () => {},
        () => {},
      )
      const { dispenser: tap, power } = s.house,
        b = p.bot,
        cup = q.cup,
        m = cup.mug
      const tick = (n = 1) => {
        for (let i = 0; i < n; i++) p.tick(1 / 60)
      }
      const check = (ok, note) => {
        if (!ok)
          throw Error(
            JSON.stringify([
              id,
              note,
              p.task,
              p.detail,
              p.justFinished,
              p.ask?.message,
              p.history.slice(-12),
              m.position,
              cup.state,
            ]),
          )
      }
      const shots = {},
        stats = []
      const shot = (name) => {
        if (id !== 'court') return
        s.step(1 / 30, p.target, false, false)
        s.finish.draw(s.scene, s.camera)
        shots[name] = s.render.domElement.toDataURL('image/jpeg', 0.968).split(',')[1]
      }
      tick(60)
      const start = box.snapshot()
      const reset = (source = start) => {
        check(box.restore(source), 'restore')
        tick(60)
      }
      const spot = m.position.clone()
      const water = q.items.find((o) => o.key === 'water')
      const top = q.surfaceFor('厨房台面')
      const legacy = JSON.parse(start)
      legacy.ver = 4
      legacy.items = legacy.items.filter((a) => a[0] !== 'mug')
      legacy.careful = legacy.careful.filter((k) => k !== 'mug')
      delete legacy.drink
      delete legacy.mugYaw
      legacy.items.find((a) => a[0] === 'coffee').splice(1, 3, -5.183, 0.897, -4.412)
      reset(JSON.stringify(legacy))
      check(
        q.supported('mug', '厨房台面') &&
          q.supported('coffee', '厨房台面') &&
          p.careful.has('mug') &&
          !cup.ml,
        '2.9 migration',
      )
      reset()
      check(q.landing(q.surfaceFor('厨房台面'), -5.183, -4.412, 'mug') === undefined, 'reserved tray')
      tap.view(s)
      shot('饮水机')
      s.detail('全景', V(-4.67, 1.69, -2.94), V(-4.51, 1.042, -4.442), 39)
      shot('厨房饮水区')
      const serve = (text, flavor, place, choice = false, change = false, variant = '') => {
        const plan = interpret(text)
        check(!plan.confirm && plan.tasks.length === 1, 'intent ' + JSON.stringify([text, plan]))
        if (variant === 'raised') {
          check(q.placeOn(water, top, dishReturn[0] - 0.085, dishReturn[2] + 0.081), 'bottle setup')
          tick(54)
          check(q.supported('water', '沥水架'), 'bottle on rack')
        }
        const baseline = q.items.map((o) => o.mesh.position.clone())
        let inserted = false,
          resumed = false,
          high = false
        const audit = watchDispenser(q, b, tap, check)
        p.start(plan.tasks)
        let alignment = 0,
          flow = 0,
          held = 0,
          last = 0,
          pause = false,
          seen = false,
          agreed = false
        for (let i = 0; i < 12500 && p.busy; i++) {
          tick()
          audit.frame()
          if (p.detail === '在饮水机前调整杯高') {
            if (m.position.y + 0.062 > f.y + f.nozzle + 0.06) high = true
            if (variant === 'blocked' && !inserted) {
              check(q.placeOn(water, top, f.x + 0.01, f.z + 0.21), 'cannot insert obstacle')
              inserted = true
            }
          }
          if (p.ask && p.ask.answer === undefined) {
            if (variant === 'blocked' && inserted && !resumed) {
              check(
                p.ask.message.includes('瓶装水') && !tap.jet.visible && m.position.z > f.z + 0.24,
                'unsafe stop',
              )
              const point = m.position.clone()
              for (let j = 0; j < 48; j++) {
                tick()
                check(
                  !tap.jet.visible && !cup.ml && point.distanceTo(m.position) < 0.0001,
                  'moved while blocked',
                )
                audit.frame()
              }
              check(
                water.body.collider(0).contactCollider(q.held.body.collider(0), 0.5)?.distance > 0.007,
                'touched obstacle',
              )
              q.move(water, V(...spawn.water))
              tick(36)
              p.answer(0)
              resumed = true
            } else if (choice && p.ask.message.includes('哪种饮品')) p.answer(1)
            else if (change && p.ask.message.includes('喝完')) {
              agreed = true
              p.answer(0)
            } else check(false, 'unexpected prompt')
          }
          if (!q.held && p.vision.seen.has('mug')) seen = true
          if (q.held) {
            check(q.held.key === 'mug' && seen, 'unseen or wrong pickup')
            const arm = b.arms.find((a) => a.side === b.primary)
            const grip =
              b.contacts[b.arms.filter((a) => a.side === b.primary || b.support === 1).indexOf(arm)]
            const center = m.position.clone().add(V(0, 0.062, 0))
            check(
              cupGrip(center, m.rotation.y, grip.origin, grip.face, grip.fingers, grip.thumb),
              'handle slipped',
            )
            held++
          }
          check(!p.door, 'opened refrigerator')
          if (
            id === 'court' &&
            flavor === 'pure' &&
            m.position.z - f.z > 0.123 &&
            m.position.z - f.z < 0.14 &&
            (p.detail === '杯口对准出水口' || p.detail === '水平取出随行杯') &&
            !shots[p.detail]
          ) {
            tap.view(s, true)
            shot(p.detail)
          }
          if (!tap.jet.visible) continue
          if (!flow && !variant && flavor === 'pure') rejectTopEntry(p, check)
          const err = Math.hypot(m.position.x - f.x, m.position.z - f.z)
          alignment = Math.max(alignment, err)
          check(
            q.held?.key === 'mug' &&
              (variant === 'single'
                ? b.support === 0
                : b.support === 1 && Math.abs(b.supportPad.y - m.position.y) < 0.003),
            'unsupported fill',
          )
          const gap = f.y + f.nozzle - 0.0015 - (m.position.y + 0.124)
          check(err < 0.006 && gap > 0.02 && gap < 0.065, 'stream outside mug')
          check(cup.ml >= last && cup.ml <= 400 && (!cup.ml || cup.flavor === flavor), 'cross fill')
          last = cup.ml
          flow++
          if (!pause && cup.ml > 305) {
            p.paused = true
            const before = m.position.clone()
            tick(90)
            check(before.equals(m.position) && cup.ml === last, 'drift while paused')
            tap.view(s, true)
            const name = { pure: '常温水', orange: '橙汁', lemon: '柠檬茶' }[flavor]
            if (!shots['接取' + name]) shot('接取' + name)
            if (flavor === 'orange') {
              s.detail('操作', V(-4.28, 1.54, -4.082), V(-5.18, 1.208, -4.145), 56)
              shot('双手接橙汁')
            }
            p.paused = false
            pause = true
          }
        }
        tick(30)
        check(
          !p.busy &&
            p.doneCount === 1 &&
            p.justFinished === '家务已完成' &&
            seen &&
            pause &&
            flow > 230 &&
            last > 398 &&
            (!change || agreed),
          'incomplete',
        )
        check(
          cup.flavor === flavor && cup.ml === 400 && !tap.jet.visible && q.supported('mug', place),
          'placement',
        )
        check(
          q.items.every((o, i) => o.key === 'mug' || o.mesh.position.distanceTo(baseline[i]) < 0.003),
          'moved another item',
        )
        if (flavor === 'orange' && place === '书桌') {
          const c = m.position.clone().add(V(0, 0.077, 0))
          s.detail('橙汁', c.clone().add(V(0.282, 0.36, -0.44)), c, 37)
          shot('橙汁送达')
        }
        if (variant === 'raised') check(high, 'test did not carry above the spout')
        if (variant === 'blocked')
          check(resumed && p.history.includes('附近物品移动，重新检查'), 'no obstacle recheck')
        const saved = box.snapshot(),
          yaw = m.rotation.y
        cup.set()
        reset(saved)
        check(
          cup.ml === 400 &&
            cup.flavor === flavor &&
            q.supported('mug', place) &&
            Math.abs(m.rotation.y - yaw) < 1e-5,
          'drink save',
        )
        stats.push([
          text,
          flavor,
          place,
          held,
          flow,
          Math.round(alignment * 1e6) / 1e3,
          audit.finish(),
          variant,
        ])
      }
      for (const [text, flavor] of [
        [id === 'court' ? '给我拿点水' : '给我送水到书房', 'pure'],
        ['接一杯橙汁送去书房', 'orange'],
        ['送杯柠檬茶到书房', 'lemon'],
      ]) {
        reset()
        serve(text, flavor, '书桌')
      }
      // Multiple orders without resetting the cup or its placement.
      serve('送一杯橙汁到客厅', 'orange', '茶几', false, true)
      serve('给餐厅送杯饮料', 'lemon', '餐桌', true, true)
      // Bottled orders keep the full mug in place and use the refrigerator.
      const beforeBottle = m.position.clone()
      const bottleOrder = interpret('给餐厅送瓶水')
      check(!bottleOrder.confirm && bottleOrder.tasks.join() === 'waterDining', 'bottle intent')
      p.start(bottleOrder.tasks)
      let opened = false
      for (let i = 0; i < 12500 && p.busy; i++) {
        tick()
        if (p.door > 0.5) opened = true
        check(!tap.jet.visible && (!q.held || q.held.key === 'water'), 'wrong container')
        check(!p.ask, 'bottle prompt')
      }
      tick(30)
      check(
        !p.busy &&
          opened &&
          !p.door &&
          q.supported('water', '餐桌') &&
          cup.flavor === 'lemon' &&
          cup.ml === 400 &&
          m.position.distanceTo(beforeBottle) < 0.003,
        'bottle placement',
      )
      for (const variant of ['single', 'raised', 'blocked']) {
        reset()
        if (variant === 'single') p.careful.delete('mug')
        serve('接杯水到书房', 'pure', '书桌', false, false, variant)
      }
      reset()
      power.use('饮水机', true)
      p.start(['pureDesk'])
      tick(16)
      check(p.ask?.message.includes('未通电') && !q.held && !tap.jet.visible, 'no power')
      power.use('饮水机', true)
      power.use('饮水机')
      p.answer(0)
      const partial = () => {
        for (let i = 0; p.busy && i < 9500 && cup.ml < 118; i++) tick()
        check(cup.ml > 100 && cup.ml < 140 && tap.jet.visible, 'no fill')
      }
      partial()
      power.use('饮水机', true)
      tick(3)
      check(
        !p.busy &&
          !p.doneCount &&
          !tap.jet.visible &&
          !cup.ml &&
          !q.held &&
          m.position.distanceTo(spot) < 0.004,
        'unplug',
      )
      reset()
      p.start(['orangeDesk'])
      partial()
      p.stop()
      tick(50)
      check(
        !p.busy &&
          !p.doneCount &&
          !tap.jet.visible &&
          !cup.ml &&
          !q.held &&
          m.position.distanceTo(spot) < 0.004,
        'cancel',
      )
      return { stats, shots }
    }, id)
    for (const [label, jpg] of Object.entries(result.shots))
      fs.writeFileSync(
        (final ? '验收截图/Ⅰ-' : '.test/34-') + label + '-2.14.jpg',
        Buffer.from(jpg, 'base64'),
      )
    summary.push({ id, rows: result.stats })
    console.log(id, JSON.stringify(result.stats))
  }
  assert.deepEqual(errors, [])
  fs.writeFileSync('.test/drink-summary.json', JSON.stringify(summary, null, 2))
} finally {
  await browser?.close()
  await server?.close()
}
