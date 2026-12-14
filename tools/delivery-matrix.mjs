// Exercise the public Chinese planner + fixed-step simulation. The expected support
// is measured from the independent scene fixtures, not the app's destination map.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { labels, furniture } from './delivery-cases.mjs'
const origin = process.env.TEST_ORIGIN || 'http://127.0.0.1:5173'
const homes = (process.env.HOMES || 'court,loft,garden,villa').split(',')
const mode = process.env.MATRIX_MODE || 'fresh'
assert.ok(['fresh', 'chain', 'extras'].includes(mode))
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
const errors = []
const select = process.env.MATRIX_ONLY?.split(',')
fs.mkdirSync('.test', { recursive: true })
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 640 } })
  page.setDefaultTimeout(150000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 200))
  })
  for (const home of homes) {
    await page.goto(origin + '/?test&house=' + home)
    await page.waitForFunction(() => window.ready)
    const shapes = await page.evaluate(async () => {
      const { stage: s, physics: ph, policy: p } = window.lab
      const { Sandbox } = await import('/src/interaction.ts')
      const { interpret } = await import('/src/intent.ts')
      const { itemSpec } = await import('/src/objects.ts')
      const { places } = await import('/src/delivery.ts')
      const { V } = await import('/src/form.ts')
      const edit = new Sandbox(
        p,
        () => {},
        () => {},
        () => {},
      )
      const step = (n = 1) => {
        for (let i = 0; i < n; i++) p.tick(1 / 60)
      }
      step(70)
      const initial = edit.snapshot()
      const fixture = (name) => ph.blocks.find((b) => b.name === name)
      // Test the actual position, full footprint and support height independently.
      const matches = (ob, where) => {
        const { x, y, z } = ob.mesh.position,
          { w, d } = itemSpec[ob.key]
        const zone = (cx, cz, width, depth, top) =>
          Math.abs(x - cx) + w / 2 <= width / 2 + 0.001 &&
          Math.abs(z - cz) + d / 2 <= depth / 2 + 0.001 &&
          Math.abs(y - top) < 0.001
        if (where === '书架') return zone(fixture('书柜').x + 0.041, 2.795, 0.298, 0.466, 0.8645)
        if (where === '沥水架') return zone(-4.511, -4.507, 0.312, 0.318, 0.814)
        if (where === '冰箱冷藏层') {
          const f = fixture('冰箱')
          return s.house.residence.id === 'villa'
            ? zone(f.x, f.z - 0.038, 1.018, 0.69, 0.862)
            : zone(f.x + (s.house.residence.id === 'loft' ? -0.038 : 0.038), f.z, 0.69, 1.018, 0.862)
        }
        const f = fixture(where)
        if (
          where === '厨房台面' &&
          Math.abs(x + 4.588) < 0.374 + w / 2 &&
          Math.abs(z + 4.545) < 0.222 + d / 2
        )
          return false
        return zone(f.x, f.z, f.w, f.d, f.h)
      }
      const surfaces = []
      const collect = (node) => {
        if (!node.visible || node === p.bot.root || node.userData.kind || node === p.stains) return
        if (node.isMesh && !node.material.transparent) surfaces.push(node)
        for (const child of node.children) collect(child)
      }
      collect(s.scene)
      const verify = (ob, target) => {
        if (!matches(ob, target)) return 'wrong landing'
        if (ob.body.linvel().y ** 2 > 0.0001 || ph.held) return 'not at rest'
        let pairs = 0
        ph.world.contactPairsWith(ob.body.collider(0), (col) => {
          if (!col.parent()) pairs++
        })
        if (!pairs) return 'no rigid support'
        s.scene.updateMatrixWorld(true)
        const ray = edit.ray
        ray.far = 0.065
        const spec = itemSpec[ob.key]
        const points =
          target === '沥水架'
            ? [[0, 0]]
            : [
                [0, 0],
                [0.43, 0],
                [-0.43, 0],
                [0, 0.43],
                [0, -0.43],
              ]
        for (const [dx, dz] of points) {
          const o = ob.mesh.position.clone().add(V(dx * spec.w, 0.032, dz * spec.d))
          ray.set(o, V(0, -1, 0))
          const hit = ray.intersectObjects(surfaces, false)[0]
          if (!hit || Math.abs(hit.distance - 0.032) > 0.0015)
            return 'visible gap ' + JSON.stringify([dx, dz, hit?.distance])
        }
      }
      window.matrix = { initial, edit, step, interpret, verify, matches }
      return {
        kinds: ph.items.map((i) => i.key),
        places: Object.values(places),
        surfaces: ph.surfaces.map((b) => b.name),
        home: s.house.residence.id,
      }
    })
    assert.equal(shapes.home, home)
    assert.deepEqual(shapes.kinds.sort(), Object.keys(labels).sort())
    assert.deepEqual(shapes.places.sort(), Object.values(furniture).sort())
    // The rack is modelled by individual bars in the cutout of the worktop.
    assert.deepEqual(
      shapes.surfaces.sort(),
      Object.values(furniture)
        .filter((t) => t !== furniture.Rack)
        .sort(),
    )
    const results = []
    if (mode === 'extras') {
      const cases = [
        {
          request: '把咖啡和文件都放到书桌上',
          steps: [
            ['coffee', 'Desk'],
            ['file', 'Desk'],
          ],
        },
        {
          request: '先把遥控器放到茶几上，再放到电视柜上',
          setup: { remote: '餐桌' },
          steps: [
            ['remote', 'Lounge'],
            ['remote', 'Media'],
          ],
        },
        {
          request: '把小熊放到茶几上，再把小熊放到电视柜上，再把小熊放到茶几上',
          setup: { toy: '书桌' },
          steps: [
            ['toy', 'Lounge'],
            ['toy', 'Media'],
            ['toy', 'Lounge'],
          ],
        },
        { request: '别把玩具放到电视柜上，改放到书桌上', steps: [['toy', 'Desk']] },
        { request: '别动咖啡，帮我把咖啡放到书桌上', steps: [] },
        { request: '不要动文件，把文件放到餐桌上', steps: [] },
        { request: '把小熊放到书架上', setup: { file: '书架' }, steps: [['toy', 'Shelf']], blocked: true },
        {
          request: '把餐盘放到沥水架上',
          setup: { book: '沥水架' },
          steps: [['plate', 'Rack']],
          blocked: true,
        },
        { request: '把冰箱里的文件送到书桌上', setup: { file: '冰箱冷藏层' }, steps: [['file', 'Desk']] },
        { request: '把书架上的水瓶放到厨房台面上', setup: { water: '书架' }, steps: [['water', 'Counter']] },
        { request: '把沥水架上的遥控器放到冰箱里', setup: { remote: '沥水架' }, steps: [['remote', 'Cold']] },
        {
          request: '把厨房台面上的盘子放到餐桌上',
          setup: { plate: '厨房台面' },
          steps: [['plate', 'Dining']],
        },
      ]
      for (const c of cases) {
        const r = await page.evaluate(
          ({ c, furniture }) => {
            const { policy: p, physics: ph } = window.lab
            const { initial, edit, step, interpret, verify } = window.matrix
            const check = (ok, msg) => {
              if (!ok) throw Error(msg)
            }
            const obj = (k) => ph.items.find((o) => o.key === k)
            const { request, steps, setup, blocked } = c
            const record = { ...c, ok: false }
            try {
              check(edit.restore(initial), 'restore')
              step(50)
              if (setup) {
                for (const [key, target] of Object.entries(setup)) {
                  check(edit.place(key, target), 'setup')
                  step(50)
                }
                check(edit.restore(edit.snapshot()), 'reload')
                step(50)
              }
              const initialPos = ph.items.map((o) => o.mesh.position.clone())
              if (blocked) check(!edit.place(steps[0][0], furniture[steps[0][1]]), 'overwrote another prop')
              const plan = interpret(request)
              check(
                plan.tasks.join() === steps.map(([k, site]) => k + site).join(),
                'plan ' + JSON.stringify(plan),
              )
              p.start(plan.tasks)
              let done = 0,
                asked = false,
                picked = false
              for (let tick = 0; tick < 36000 && p.busy; tick++) {
                step()
                if (p.ask && !asked) {
                  check(
                    blocked &&
                      p.ask.message.includes(furniture[steps[0][1]]) &&
                      p.ask.message.includes('占用'),
                    p.ask.message,
                  )
                  p.answer(1)
                  asked = true
                }
                if (ph.held) {
                  check(!blocked && ph.held.key === steps[done][0], 'incorrect pickup')
                  picked = true
                }
                if (p.doneCount > done) {
                  check(picked, 'skipped pickup')
                  const [k, site] = steps[done++]
                  const issue = verify(obj(k), furniture[site])
                  check(!issue, issue + ' at step ' + done)
                  picked = false
                }
              }
              check(!p.busy && (blocked ? asked && !done : done === steps.length), 'incomplete')
              step(56)
              for (const [i, o] of ph.items.entries()) {
                const last = steps.findLast(([k]) => k === o.key)
                if (!blocked && last) {
                  const issue = verify(o, furniture[last[1]])
                  check(!issue, issue)
                } else check(o.mesh.position.distanceTo(initialPos[i]) < 0.004, 'moved ' + o.key)
              }
              check(p.door < 0.01 && p.stains.visible, 'changed room')
              record.ok = true
            } catch (err) {
              Object.assign(record, { failure: err.message, tail: p.history.slice(-9) })
              p.stop()
            }
            return record
          },
          { c, furniture },
        )
        if (!r.ok) console.log(home, JSON.stringify(r))
        results.push(r)
        fs.writeFileSync('.test/matrix-extras-' + home + '.json', JSON.stringify(results, null, 2))
      }
      console.log(home, mode, results.filter((r) => r.ok).length, '/', results.length)
      if (results.some((r) => !r.ok)) process.exitCode = 1
      continue
    }
    for (const [k, label] of Object.entries(labels)) {
      let reset = true
      for (const [site, target] of Object.entries(furniture)) {
        const id = k + site
        if (select && !select.includes(id)) continue
        const request = '把' + label + '放到' + target + (site === 'Cold' ? '里' : '上')
        const r = await page.evaluate(
          ({ k, target, request, id, reset, mode, n }) => {
            const { policy: p, stage: s, physics: ph, vision: v } = window.lab
            const { initial, edit, step, interpret, verify, matches } = window.matrix
            const ob = ph.items.find((o) => o.key === k),
              pos = ob.mesh.position
            const vec = (a) => a.toArray().map((x) => +x.toFixed(4))
            const record = {
              id,
              request,
              target,
              ok: false,
              parts: ph.parts.parts.length,
              audited: 0,
              overlaps: 0,
              bodyFrames: 0,
              bodyHits: 0,
            }
            const check = (ok, reason) => {
              if (!ok) throw Error(reason)
            }
            try {
              if (reset) {
                check(edit.restore(initial), 'reset')
                step(46)
              }
              if (matches(ob, target)) {
                check(edit.place(k, target === '冰箱冷藏层' ? '书桌' : '电视柜'), 'source setup')
                step(56)
                p.vision.memory.clear()
              }
              check(!matches(ob, target), 'precondition')
              record.from = vec(pos)
              const state = edit.snapshot()
              if (mode === 'fresh') {
                check(edit.place(k, target), 'direct placement refused')
                step(52)
                const problem = verify(ob, target)
                check(!problem, 'direct ' + problem)
                check(edit.restore(edit.snapshot()), 'reload')
                step(60)
                const issue = verify(ob, target)
                check(!issue, 'restore ' + issue)
                check(edit.restore(state), 'reset for robot')
                step(44)
              }
              s.setLight(n % 3)
              const baseline = ph.items.map((o) => o.mesh.position.clone())
              const plan = interpret(request)
              check(plan.tasks.join() === id && !plan.confirm, 'plan ' + JSON.stringify(plan))
              const frames = v.frames
              let held = 0,
                walk = 0
              const stains = p.stains.visible
              p.start(plan.tasks)
              for (; walk < 13000 && p.busy; walk++) {
                step()
                if (p.ask) throw Error(p.ask.message)
                const pos = p.bot.pos
                record.bodyFrames++
                const body = ph.parts.body(pos.x, pos.y, pos.z)
                if (body) {
                  record.bodyHits++
                  record.bodyFirst ??= [p.detail, body.part.name, body.part.id, pos.toArray(), body.distance]
                }
                if ((p.bot.tool === k || p.bot.tool === 'handle') && p.bot.reach > 0) {
                  record.audited++
                  const collision = p.arms.hit([], 0)
                  if (collision) {
                    record.overlaps++
                    record.first ??= [
                      p.detail,
                      collision.part,
                      collision.key,
                      vec(p.bot.pos),
                      vec(p.bot.palm),
                    ]
                  }
                }
                if (ph.held) {
                  check(ph.held === ob, 'picked another prop')
                  held++
                }
              }
              check(
                !p.busy && p.doneCount === 1 && p.justFinished === '家务已完成',
                'incomplete ' + p.justFinished,
              )
              check(held > 0, 'no pickup')
              step(60)
              const issue = verify(ob, target)
              check(!issue, issue)
              check(p.door < 0.01, 'left open')
              check(p.stains.visible === stains, 'wiped table')
              for (const [i, o] of ph.items.entries())
                if (o !== ob) check(o.mesh.position.distanceTo(baseline[i]) < 0.004, 'moved ' + o.key)
              record.position = vec(pos)
              record.frames = v.frames - frames
              record.ticks = walk
              check(!record.overlaps, 'contact ' + JSON.stringify(record.first))
              check(!record.bodyHits, 'body ' + JSON.stringify(record.bodyFirst))
              record.ok = true
            } catch (err) {
              Object.assign(record, {
                failure: err.message,
                position: vec(pos),
                at: vec(p.bot.pos),
                step: p.node,
                observed: v.seen.get(k) && vec(v.seen.get(k).p),
                tail: p.history.slice(-8),
              })
            }
            return record
          },
          { k, target, id, request, reset: mode === 'fresh' || reset, mode, n: results.length },
        )
        if (!r.ok) console.log(home, JSON.stringify(r))
        results.push(r)
        reset = !r.ok
        fs.writeFileSync('.test/matrix-' + mode + '-' + home + '.json', JSON.stringify(results, null, 2))
      }
      console.log(home, k, results.filter((r) => r.ok).length, '/', results.length)
    }
    if (!select) assert.equal(results.length, Object.keys(labels).length * Object.keys(furniture).length)
    if (!results.length || results.some((r) => !r.ok)) process.exitCode = 1
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
