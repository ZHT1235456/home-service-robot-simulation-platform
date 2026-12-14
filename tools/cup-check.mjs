import fs from 'node:fs'
import { createServer } from 'vite'
import { chromium } from 'playwright-core'
const server = await createServer({
  logLevel: 'error',
  cacheDir: '.test/vite-cup-check',
  optimizeDeps: { entries: ['index.html'] },
  server: { host: '127.0.0.1', port: 0, strictPort: false, watch: null, hmr: false, open: false },
})
let browser
fs.mkdirSync('.test', { recursive: true })
let failed = false
try {
  await server.listen()
  browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader'],
  })
  const page = await browser.newPage({ viewport: { width: 1152, height: 720 } })
  page.on('pageerror', (e) => {
    failed = true
    console.error(e)
  })
  page.on('console', (m) => {
    if (m.type() === 'log') console.log(m.text())
  })
  page.setDefaultTimeout(120000)
  for (const home of (process.env.HOMES || 'court,loft,garden,villa').split(',')) {
    await page.goto(server.resolvedUrls.local[0] + '?test&house=' + home)
    await page.waitForFunction(() => window.ready)
    const rows = await page.evaluate(
      async ({ home }) => {
        const { policy: p, physics: q, stage: s } = window.lab,
          b = p.bot
        const { Sandbox } = await import('/src/interaction.ts')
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
        const vec = (v) =>
          v
            .toArray()
            .map((a) => +a.toFixed(3))
            .join(' ')
        tick(66)
        const orig = box.snapshot()
        const reset = () => {
          if (p.busy) p.stop()
          if (!box.restore(orig)) throw Error('restoring')
          tick(60)
        }
        const { interpret } = await import('/src/intent.ts')
        const { rinsePoint, spillPoint } = await import('/src/sink-flow.ts')
        const failures = [],
          results = [],
          shots = {},
          language = []
        const check = (ok, msg) => {
          if (!ok && failures.length < 26 && !failures.includes(msg)) failures.push(msg)
        }
        for (const [text, want] of [
          ['把饮料倒了', 'emptyMug'],
          ['倒掉杯里的橙汁', 'emptyMug'],
          ['把杯子里的水倒掉', 'emptyMug'],
          ['把杯子倒空', 'emptyMug'],
          ['把剩下的水倒进水槽', 'emptyMug'],
          ['洗一下杯子', 'rinseMug'],
          ['洗杯子', 'rinseMug'],
          ['清洗随行杯', 'rinseMug'],
          ['帮我把杯子冲一下', 'rinseMug'],
          ['把饮料倒掉再洗一下杯子', 'rinseMug'],
          ['别倒掉饮料', ''],
          ['不用洗杯子', ''],
          ['别把饮料倒掉再洗杯子', ''],
          ['给我倒一杯橙汁', ''],
          ['给书房送水', ''],
          ['别动猫的水碗', ''],
          ['清洗水瓶', ''],
          ['把橙汁倒到杯子里', ''],
          ['帮我洗一下杯子，然后去客厅待着', 'rinseMug'],
        ]) {
          const got = interpret(text)
            .tasks.filter((a) => ['emptyMug', 'rinseMug'].includes(a))
            .join()
          check(got === want, 'intent ' + text + ' ' + got + ' / ' + want)
          language.push([text, got])
        }
        const { cup } = q,
          mug = item('mug')
        const shot = (name) => {
          if (home !== 'court' || shots[name]) return
          p.sinkFlow.view(s)
          s.step(1 / 30, p.target, false, false)
          s.finish.draw(s.scene, s.camera)
          shots[name] = s.render.domElement.toDataURL('image/jpeg', 0.96).split(',')[1]
        }
        const run = (name, text, ml, option = {}) => {
          reset()
          const rinse = name.startsWith('rinse') || !!option.refill
          const request = option.refill ? ['lemonDesk'] : interpret(text).tasks
          if (option.from) check(box.place('mug', option.from), name + ' place mug')
          if (option.plate) check(box.place('plate', '沥水架'), name + ' plate')
          tick(45)
          p.vision.memory.clear()
          const origin = mug.mesh.position.clone()
          cup.set('orange', ml)
          let drink = 0,
            faucet = 0,
            gray = 0,
            peak = 0,
            pause = false,
            stopped = false,
            answered = 0,
            audit = 0,
            bodyFrames = 0
          let i = 0,
            overlaps = 0,
            last = ml
          p.start(request)
          for (; i < 12000 && p.busy; i++) {
            tick()
            if (p.ask && p.ask.answer === undefined) {
              if (!option.refill || answered || !p.ask.choices[2]?.includes('冲洗')) {
                check(false, name + ' ' + p.ask.message)
                break
              }
              p.answer(2)
              answered++
            }
            if (b.reach > 0 && b.tool === 'mug') {
              audit++
              const hit = p.arms.hit([], 0)
              if (hit) {
                overlaps++
                check(false, name + ' arm ' + p.detail + ' ' + JSON.stringify(hit))
              }
            }
            bodyFrames++
            const body = q.parts.body(b.pos.x, b.pos.y, b.pos.z)
            if (body) {
              overlaps++
              check(false, name + ' body ' + p.detail + ' ' + body.part.id + ' ' + body.part.name)
            }
            if (b.tipCup > 0.001) {
              check(q.held === mug && b.palm.distanceTo(spillPoint) < 0.004, name + ' tip outside bowl')
              const axis = V(0, 1, 0).applyQuaternion(mug.mesh.quaternion)
              check(Math.abs(axis.y - Math.cos(b.tipCup)) < 0.0001, name + ' mismatched mug tilt')
              peak = Math.max(peak, b.tipCup)
            }
            if (p.sinkFlow.active) {
              check(q.held === mug, name + ' flowing without cup')
              if (p.detail.includes('感应出水')) {
                check(
                  b.palm.distanceTo(rinsePoint) < 0.004 &&
                    cup.flavor === 'pure' &&
                    cup.ml >= last - 0.01 &&
                    b.tipCup === 0,
                  name + ' faucet',
                )
                faucet++
                if (faucet === 68) shot('rinse')
              } else {
                check(b.tipCup > 0 && cup.ml <= last + 0.001 && cup.ml >= 0, name + ' spill volume')
                if (cup.flavor === 'orange') {
                  drink++
                  if (drink === 26) shot('pour')
                } else if (cup.flavor === 'pure') gray++
                else check(false, name + ' wrong liquid')
              }
              if (option.pause && !pause && drink === 21) {
                p.paused = true
                const state = JSON.stringify([p.time, cup.state, b.tipCup, vec(mug.mesh.position)])
                tick(60)
                check(
                  state === JSON.stringify([p.time, cup.state, b.tipCup, vec(mug.mesh.position)]),
                  name + ' pause drift',
                )
                p.paused = false
                pause = true
              }
              if (option.cancel && (option.cancel === 'pour' ? drink === 24 : faucet === 34)) {
                const remaining = cup.ml
                p.stop()
                tick(64)
                stopped = true
                check(
                  !q.held && !p.sinkFlow.active && !b.tipCup && mug.mesh.position.distanceTo(origin) < 0.005,
                  name + ' cancel reset ' + vec(origin) + '->' + vec(mug.mesh.position),
                )
                check(
                  option.cancel === 'pour'
                    ? cup.ml === remaining && remaining > 0 && remaining < ml
                    : !cup.ml,
                  name + ' cancel contents',
                )
                check(!cup.rinsed && !cup.surface.visible, name + ' stale rinse')
                break
              }
            }
            last = cup.ml
          }
          if (!option.cancel) {
            check(
              (p.justFinished === '家务已完成' ||
                (name === 'alreadyEmpty' && p.justFinished.includes('已经空了'))) &&
                !p.busy,
              name + ' finish ' + p.justFinished,
            )
            tick(45)
            const target = option.refill ? '书桌' : rinse && !option.plate ? '沥水架' : '厨房台面'
            check(
              !p.sinkFlow.active && !b.tipCup && q.supported('mug', target),
              name + ' landing ' + target + ' ' + vec(mug.mesh.position),
            )
            check(
              option.refill
                ? cup.ml === 400 && cup.flavor === 'lemon' && answered === 1
                : !cup.ml && cup.rinsed === rinse,
              name + ' final contents ' + JSON.stringify(cup.state),
            )
            check(
              ml > 0 === drink > 0 && (rinse ? faucet > 100 && gray > 0 : !gray && !faucet),
              name + ' streams',
            )
            check(ml || rinse ? peak > Math.PI / 2 : peak === 0, name + ' full tilt')
            if (option.pause) check(pause, name + ' did not pause')
            if (rinse && !option.refill) {
              const saved = box.snapshot()
              cup.set('orange', 75)
              check(box.restore(saved) && cup.rinsed && cup.ml === 0, name + ' persistence')
            }
          } else check(stopped, name + ' no cancel')
          results.push({
            name,
            frames: i,
            drink,
            faucet,
            gray,
            peak,
            audit,
            bodyFrames,
            overlaps,
            ml: cup.ml,
            rinsed: cup.rinsed,
          })
          console.log(home, name, i, drink, faucet, gray, JSON.stringify(failures.slice(-2)))
        }
        run('empty', '把饮料倒了', 400, { from: '书桌', pause: true })
        run('rinse', '洗一下杯子', 257)
        run('rinseDry', '清洗随行杯', 0)
        run('rinseBlocked', '把饮料倒掉再洗一下杯子', 400, { plate: true, from: '餐桌' })
        run('alreadyEmpty', '把杯子倒空', 0)
        run('cancelPour', '把饮料倒了', 400, { cancel: 'pour' })
        run('cancelRinse', '洗杯子', 0, { cancel: 'faucet' })
        run('switch', '', 400, { refill: true })
        return { home, results, language, failures, shots }
      },
      { home },
    )
    for (const [label, data] of Object.entries(rows.shots))
      fs.writeFileSync('.test/cup-' + label + '.jpg', Buffer.from(data, 'base64'))
    delete rows.shots
    if (rows.failures.length || rows.parked?.length) failed = true
    fs.writeFileSync('.test/cup-check-' + home + '.json', JSON.stringify(rows ?? null, null, 2))
  }
} finally {
  await browser?.close()
  await server.close()
}
if (failed) process.exitCode = 1
