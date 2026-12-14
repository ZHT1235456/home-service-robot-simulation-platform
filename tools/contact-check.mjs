// Check the rendered support geometry separately from the rigid body heights.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 600 } })
  page.setDefaultTimeout(135000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  for (const id of (process.env.HOMES || 'court,loft,garden,villa').split(',')) {
    await page.goto((process.env.TEST_ORIGIN || 'http://127.0.0.1:5173') + '/?test&house=' + id)
    await page.waitForFunction(() => window.ready)
    const result = await page.evaluate(async () => {
      const { stage: s, physics: q, policy: p } = window.lab,
        bot = p.bot
      const { itemSpec, destinations } = await import('/src/objects.ts')
      const { Sandbox } = await import('/src/interaction.ts')
      const { V } = await import('/src/form.ts')
      const edit = new Sandbox(
        p,
        () => {},
        () => {},
        () => {},
      )
      const ray = edit.ray,
        steps = (n) => {
          for (let j = 0; j < n; j++) p.tick(1 / 60)
        }
      const support = () => {
        s.scene.updateMatrixWorld(true)
        const surfaces = []
        const collect = (node) => {
          if (!node.visible || node === bot.root || node.userData.kind) return
          if (node.isMesh && !node.material.transparent) surfaces.push(node)
          for (const child of node.children) collect(child)
        }
        collect(s.scene)
        ray.far = 0.08
        return q.items.map((ob) => {
          const pos = ob.mesh.position
          ray.set(pos.clone().add(V(0, 0.033, 0)), V(0, -1, 0))
          const hit = ray.intersectObjects(surfaces, false)[0]?.point.y ?? -5
          let pairs = 0
          q.world.contactPairsWith(ob.body.collider(0), () => pairs++)
          return { k: ob.key, gap: +((pos.y - hit) * 1000).toFixed(2), y: +pos.y.toFixed(4), pairs }
        })
      }
      steps(80)
      const before = support()
      const grasps = [],
        warnings = []
      const item = (k) => q.items.find((a) => a.key === k)
      let maxError = 0,
        maxSlip = 0
      const detail = {}
      const orig = q.contact.bind(q)
      q.contact = (r, k) => {
        const group = r.contacts
        // Identical item centre with a reversed hand, an open grasp or a missing
        // support hand must never be enough to acquire an object.
        const check = (contacts, grip = 1) => orig({ tool: k, grip, palm: r.palm, contacts }, k)
        if (check(group.map((c) => ({ ...c, face: c.face.clone().negate() }))))
          throw Error('backwards palm ' + k)
        if (check(group, 0)) throw Error('open fingers ' + k)
        if (check(group.map((c) => ({ ...c, fingers: [] })))) throw Error('missing fingers ' + k)
        if (group.length === 2 && check(group.slice(1))) throw Error('one-sided hold ' + k)
        if (!orig(r, k)) return false
        const center = V().copy(item(k).body.translation())
        grasps.push([k, group.length, group.map((c) => +c.face.dot(center.clone().sub(c.origin)).toFixed(3))])
        return true
      }
      let alternateFile = false
      for (const name of ['water', 'meal', 'tidy']) {
        p.start([name])
        let last = ''
        for (let i = 0; i < 12000 && p.busy; i++) {
          p.tick(1 / 60)
          if (p.ask && p.ask.answer === undefined) {
            if (p.ask.message.startsWith('桌上')) p.answer(p.ask.choices.length - 1)
            else {
              warnings.push(p.ask.message)
              break
            }
          }
          if (q.held) {
            const k = q.held.key
            maxError = Math.max(maxError, bot.palm.distanceTo(bot.focus))
            const actual = q.held.mesh.position.clone().add(V(0, itemSpec[k].h / 2, 0))
            maxSlip = Math.max(maxSlip, actual.distanceTo(bot.palm))
            if (k !== last) {
              const f = bot.contacts
              detail[k] = f.map((c) =>
                [c.thumb, ...c.fingers].map((v) =>
                  v
                    .sub(actual)
                    .toArray()
                    .map((a) => Math.round(1000 * a)),
                ),
              )
              last = k
            }
          }
        }
        if (name === 'meal' && p.history.includes('书桌上换个落点')) {
          // The bottle occupies the withdrawal path beside the old file anchor.
          if (!q.supported('water', '书桌') || !q.supported('file', '书桌'))
            throw Error('missing desk support')
          alternateFile = true
        }
        if (p.busy || p.doneCount !== 1) {
          warnings.push([name, p.justFinished, p.history.slice(-7)])
          break
        }
      }
      steps(90)
      const after = support()
      const desk = q.blocks.find((b) => b.name === '书桌')
      const expected = { ...destinations }
      // Check the exact clear desk slot, not just that the file is somewhere on the desk.
      if (alternateFile) expected.file = [desk.x + 0.993, desk.h, desk.z - 0.221]
      const delta = q.items.map(
        (i) =>
          +V(...expected[i.key])
            .distanceTo(i.mesh.position)
            .toFixed(5),
      )
      const current = edit.snapshot()
      if (!edit.restore(current)) throw Error('current save rejected')
      steps(80)
      for (const ob of q.items)
        if (!q.supported(ob.key) || ob.mesh.position.distanceTo(V(...expected[ob.key])) > 0.003)
          throw Error('current save lost the selected slot ' + ob.key)
      const saved = JSON.parse(current)
      for (const it of saved.items) {
        if (it[0] === 'plate') it.splice(1, 3, -4.412, 0.897, -4.381)
        if (it[0] === 'coffee') it.splice(1, 3, -4.741, 0.897, -4.425)
        // This fixture predates alternate slots. Restore all three legacy coordinates.
        if (it[0] === 'file') it.splice(1, 3, desk.x + 0.104, desk.h, 4.298)
      }
      if (!edit.restore(JSON.stringify(saved))) throw Error('old save rejected')
      steps(80)
      for (const ob of q.items)
        if (!q.supported(ob.key) || ob.mesh.position.distanceTo(V(...destinations[ob.key])) > 0.003)
          throw Error('unsupported after load ' + ob.key)
      const table = q.blocks.find((b) => b.name === '厨房台面')
      const aperture = q.landing(table, -4.82, -4.54, 'remote') === undefined
      const rack = q.landing(table, -4.511, -4.507, 'plate')
      const plate = item('plate')
      q.move(plate, V(q.blocks.find((b) => b.name === '餐桌').x, 0.78, -2.251))
      if (!q.placeOn(item('remote'), table, -4.511, -4.507)) throw Error('could not prepare occupied rack')
      if (q.destination('plate') || q.placeOn(plate, table, -4.511, -4.507))
        throw Error('occupied rack accepted')
      q.move(item('remote'), V(...destinations.remote))
      q.move(plate, V(-4.511, 0.955, -4.507))
      steps(110)
      const settled = plate.mesh.position.y
      // Move a small item off the grate, over the left aperture. It must fall to the steel bottom.
      const ob = item('remote')
      q.move(ob, V(-4.79, 0.956, -4.547))
      steps(100)
      const floor = ob.mesh.position.y
      return {
        before,
        after,
        delta,
        alternateFile,
        grasps,
        aperture,
        rack,
        settled,
        floor,
        warnings,
        maxError,
        maxSlip,
        detail,
      }
    })
    const { detail, ...summary } = result
    fs.writeFileSync('.test/contact-' + id + '.json', JSON.stringify(result, null, 2))
    console.log(id, JSON.stringify(summary))
    assert.deepEqual(result.warnings, [])
    assert.deepEqual(result.grasps.map((g) => g[0]).sort(), [
      'book',
      'coffee',
      'file',
      'plate',
      'remote',
      'toy',
      'water',
    ])
    for (const [key, hands, dots] of result.grasps) {
      assert.equal(hands, ['plate', 'book', 'file', 'toy'].includes(key) ? 2 : 1)
      assert.ok(dots.every((d) => d > 0.01))
    }
    assert.ok(result.maxSlip < 0.0001 && result.maxError < 0.004)
    assert.ok(result.before.concat(result.after).every((v) => Math.abs(v.gap) < 0.5 && v.pairs > 0))
    assert.ok(result.delta.every((v) => v < 0.003))
    assert.ok(result.aperture && Math.abs(result.rack - 0.814) < 0.0001)
    assert.ok(Math.abs(result.floor - 0.726) < 0.002 && Math.abs(result.settled - 0.814) < 0.002)
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
