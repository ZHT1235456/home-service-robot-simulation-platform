// The oracle uses the room, furniture bounds, rendered surface and Rapier contacts,
// never the planner's desired destination or an on-screen success message alone.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const residences = (process.env.HOMES || 'court,loft,garden,villa').split(',')
const commands = [
  ['把书放到书架上', '茶几', '书架'],
  ['把电视柜上的书放回书柜里', '电视柜', '书架', 'oldSave'],
  ['请将书桌上的书放回书架', '书桌', '书架'],
  ['把餐桌上的那本书拿到书房的书架上', '餐桌', '书架'],
  ['帮我把书收好', '茶几', '书架', 'night'],
  ['把书放在书柜里', '厨房台面', '书架'],
  ['请把书架上的书拿到书桌上', '书架', '书桌'],
  ['把书放到书桌上', '茶几', '书桌'],
  ['把书拿回来放到客厅的电视柜上', '书架', '电视柜'],
  ['将书送到电视柜上', '茶几', '电视柜'],
  ['把书架上的书放回茶几上', '书架', '茶几'],
  ['把电视柜上的书放在茶几上', '电视柜', '茶几', 'moved'],
  ['把书放到餐桌上', '茶几', '餐桌'],
  ['把书送到饭桌上', '书架', '餐桌'],
  ['把书放回书架', '书架', '书架', 'already'],
  ['把书放到书架上', '茶几', '书架', 'occupied'],
  ['把书放到书架上', '电视柜', '书架', 'retry'],
  ['把书放到书架上', '茶几', '书架', 'late'],
  ['把书放到书架上', '茶几', '书架', 'cancel'],
  ['把书放到书架上，然后去充电', '茶几', '书架', 'chain'],
  ['别把书放在客厅，放到书架上', '茶几', '书架', 'correction'],
  ['别碰小熊，把书放到书架上', '茶几', '书架', 'exclude'],
  ['不要把书放在书架上', '茶几', '茶几', 'negative'],
  ['把书放到卧室里', '电视柜', '电视柜', 'clarify'],
]
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
fs.mkdirSync('.test', { recursive: true })
const failures = [],
  errors = []
try {
  const pg = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  // Loading the villa can include disposal of the previous home's WebGL resources.
  pg.setDefaultNavigationTimeout(90000)
  pg.on('pageerror', (e) => errors.push(e.message))
  for (const id of residences) {
    await pg.goto((process.env.TEST_ORIGIN || 'http://127.0.0.1:5173') + '/?test&house=' + id)
    await pg.waitForFunction(() => window.ready)
    await pg.evaluate(async () => {
      const { policy: p } = window.lab
      const { Sandbox } = await import('/src/interaction.ts')
      const { interpret } = await import('/src/intent.ts')
      const { locate } = await import('/src/house.ts')
      const { V } = await import('/src/form.ts')
      const edit = new Sandbox(
        p,
        () => {},
        () => {},
        () => {},
      )
      const steps = (count) => {
        for (let i = 0; i < count; i++) p.tick(1 / 60)
      }
      steps(70)
      const original = edit.snapshot()
      window.fixture = { edit, steps, original, interpret, locate, V }
    })
    const results = []
    for (const [index, command] of commands.entries()) {
      if (process.env.ONLY && !process.env.ONLY.split(',').includes(String(index))) continue
      const r = await pg.evaluate(
        ([text, source, expected, variant = 'transfer', index]) => {
          const { policy: p, physics: ph, vision, stage: s } = window.lab
          const { edit, steps, original, interpret, locate, V } = window.fixture
          const item = (k) => ph.items.find((o) => o.key === k)
          const book = item('book'),
            toy = item('toy')
          const fixture = (name) => ph.blocks.find((b) => b.name === name)
          const cabinet = fixture('书柜')
          // Independent physical definition of the reserved left-hand opening.
          const bay = V(cabinet.x + 0.068, 0.8645, cabinet.z + 0.45)
          const within = (name, pos) => {
            if (name === '书架')
              return (
                locate(pos) === '书房' &&
                Math.abs(pos.x - bay.x) < 0.035 &&
                Math.abs(pos.z - bay.z) < 0.095 &&
                Math.abs(pos.y - bay.y) < 0.001
              )
            const b = fixture(name)
            return (
              Math.abs(pos.x - b.x) + 0.095 <= b.w / 2 &&
              Math.abs(pos.z - b.z) + 0.122 <= b.d / 2 &&
              Math.abs(pos.y - b.h) < 0.001
            )
          }
          const result = { index, text, source, expected, variant, ok: false }
          const check = (condition, reason) => {
            if (!condition) throw Error(reason)
          }
          const vec = (pos) => pos.toArray().map((n) => +n.toFixed(4))
          const pos = book.mesh.position
          try {
            check(edit.restore(original), 'reset')
            if (source !== '茶几') check(edit.place('book', source), 'could not set up source')
            if (variant === 'oldSave') {
              const saved = JSON.parse(edit.snapshot())
              saved.items
                .find((it) => it[0] === 'book')
                .splice(1, 3, fixture('电视柜').x - 0.063, 0.555, 0.728)
              check(edit.restore(JSON.stringify(saved)), '2.2 save restore')
            }
            if (variant === 'moved') {
              const table = fixture('茶几')
              ph.furniture(table, table.x + 0.21, table.z + 0.08)
            }
            if (variant === 'already') check(edit.restore(edit.snapshot()), 'reload shelf')
            const block = () => ph.move(toy, bay)
            if (variant === 'occupied' || variant === 'retry') block()
            s.setLight(variant === 'night' ? 2 : index % 3)
            steps(50)
            check(within(source, pos), 'wrong source ' + vec(pos))
            const start = pos.clone(),
              others = ph.items.map((o) => o.mesh.position.clone())
            const before = vision.frames
            const plan = interpret(text)
            result.plan = plan.tasks
            let ask = 0,
              held = 0,
              late = false,
              ticks = 0
            const blocked = ['negative', 'clarify'].includes(variant)
            if (blocked) {
              check(
                !plan.tasks.length && (variant !== 'clarify' || plan.issue?.clarify === 'book'),
                'expected no action',
              )
            } else {
              check(plan.tasks.length === (variant === 'chain' ? 2 : 1), 'wrong task count')
              if (variant === 'chain' || variant === 'exclude') check(plan.confirm, 'missing confirmation')
              p.start(plan.tasks)
              check(p.busy, 'start')
            }
            for (; p.busy && ticks < 12000; ticks++) {
              steps(1)
              if (ph.held) {
                check(ph.held === book, 'picked another item')
                held++
                if (late && !ask) check(pos.distanceTo(bay) > 0.16, 'book entered blocked bay')
                if (variant === 'cancel' && p.detail.includes('送往')) p.stop()
                if (variant === 'late' && p.node === 'carry' && !late) {
                  block()
                  late = true
                }
              }
              if (p.ask && p.ask.answer === undefined) {
                ask++
                check(ask === 1 && ['occupied', 'retry', 'late'].includes(variant), p.ask.message)
                check(p.ask.message.includes('位置') && !p.doneCount, 'premature completion')
                if (variant === 'late') check(ph.held === book, 'dropped on occupied shelf')
                else check(!held && pos.distanceTo(start) < 0.002, 'picked up when occupied')
                if (variant === 'occupied') p.answer(1)
                else {
                  const home = JSON.parse(original).items.find((o) => o[0] === 'toy')
                  ph.move(toy, V(...home.slice(1)))
                  p.answer(0)
                }
              }
            }
            check(!p.busy, 'timeout')
            check(!ph.held, 'still in hand')
            check(ask === Number(['occupied', 'retry', 'late'].includes(variant)), 'missing obstacle check')
            const cancelled = ['occupied', 'cancel'].includes(variant)
            const target = cancelled ? source : expected
            if (cancelled) check(p.justFinished === '已取消任务' && !p.doneCount, 'cancel counted as success')
            else if (!blocked)
              check(p.doneCount === plan.tasks.length && p.justFinished === '家务已完成', 'incomplete')
            if (variant === 'already' || blocked || variant === 'occupied') check(!held, 'unnecessary pickup')
            else check(held > 0, 'missing carry')
            steps(55)
            result.actual = vec(pos)
            result.room = locate(pos)
            result.frames = vision.frames - before
            check(within(target, pos), 'wrong landing')
            if (cancelled || blocked || variant === 'already')
              check(pos.distanceTo(start) < 0.002, 'unexpected movement')
            const moved = ph.items.filter(
              (o, j) => o !== book && o !== toy && o.mesh.position.distanceTo(others[j]) > 0.005,
            )
            check(!moved.length, 'unrelated objects moved ' + moved.map((o) => o.key))
            if (variant !== 'retry' && variant !== 'late')
              check(toy.mesh.position.distanceTo(others[ph.items.indexOf(toy)]) < 0.005, 'toy moved')
            let touched = false
            ph.world.contactPairsWith(book.body.collider(0), (c) => {
              if (!c.parent() && Math.abs(c.translation().y + c.halfExtents().y - pos.y) < 0.001)
                touched = true
            })
            check(touched && book.body.linvel().y ** 2 < 0.0001, 'no stable supporting contact')
            if (target === '书架') {
              // Check the cover centre and four inset corners against the visible shelf.
              s.scene.updateMatrixWorld(true)
              const surfaces = []
              function visit(node) {
                if (!node.visible || node === p.bot.root || node.userData.kind) return
                if (node.isMesh && !node.material.transparent) surfaces.push(node)
                for (const child of node.children) visit(child)
              }
              visit(s.scene)
              const ray = edit.ray
              ray.far = 0.045
              let gap = 0
              for (const [x, z] of [
                [0, 0],
                [-0.09, -0.115],
                [-0.09, 0.115],
                [0.09, -0.115],
                [0.09, 0.115],
              ]) {
                ray.set(pos.clone().add(V(x, 0.025, z)), V(0, -1, 0))
                const hit = ray.intersectObjects(surfaces, false)[0]
                gap = Math.max(gap, Math.abs((hit?.point.y ?? -10) - pos.y))
              }
              result.maxGapMM = +(gap * 1000).toFixed(3)
              check(gap < 0.001, 'rendered gap ' + gap)
              if (index === 0) {
                check(edit.restore(edit.snapshot()), 'save')
                steps(60)
                check(within(target, pos) && ph.supported('book'), 'book lost after reload')
              }
            }
            result.ok = true
          } catch (err) {
            Object.assign(result, {
              failure: err.message,
              position: vec(pos),
              tail: p.history.slice(-9),
              robot: vec(p.bot.pos),
              observed: vision.seen.get('book')?.p?.toArray(),
            })
          }
          return result
        },
        [...command.slice(0, 3), command[3] || 'transfer', index],
      )
      results.push(r)
      if (!r.ok) {
        failures.push({ id, ...r })
        console.log(id, JSON.stringify(r))
      }
      fs.writeFileSync('.test/placement-' + id + '.json', JSON.stringify(results, null, 2))
    }
    console.log(id, results.filter((r) => r.ok).length, '/', results.length)
  }
  assert.deepEqual(errors, [])
  assert.equal(failures.length, 0, 'See .test/placement-<home>.json')
} finally {
  await browser.close()
}
