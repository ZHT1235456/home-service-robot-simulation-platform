// Check the assembled moving meshes in cabinet coordinates, including the
// contents of the three bins, independently of the nominal door angle.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-swiftshader'] })
fs.mkdirSync('.test', { recursive: true })
const origin = process.env.TEST_ORIGIN || 'http://127.0.0.1:5173'
const all = []
try {
  const page = await b.newPage({ viewport: { width: 1280, height: 720 } })
  page.setDefaultTimeout(80000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  for (const home of (process.env.HOMES || 'loft,court,garden,villa').split(',')) {
    await page.goto(origin + '/?test&house=' + home)
    await page.waitForFunction(() => window.ready)
    const data = await page.evaluate(async () => {
      const { stage: s, policy: p, physics: ph } = window.lab
      const { door, interior, innerDoor } = s.house.refrigerator
      const { V } = await import('/src/form.ts')
      const { hits } = await import('/src/path.ts')
      const { Sandbox } = await import('/src/interaction.ts')
      const { inspectFridge } = await import('/src/refrigerator.ts')
      const { locate } = await import('/src/house.ts')
      const noop = () => {}
      const box = new Sandbox(p, noop, noop, noop)
      for (let i = 0; i < 60; i++) p.tick(1 / 60)
      const covered = s.house.blocks.filter(
        (o) => ['盆栽', '绿植'].includes(o.name) && locate(o).endsWith('卫'),
      )
      if (covered.length) throw Error('Bathroom plant collision')
      for (const angle of [0, 1, 0.3]) {
        p.setDoor(angle)
        if (!p.beginFridgeView() || p.door !== 1 || !innerDoor.visible || !interior.visible)
          throw Error('Opening failed')
        if (JSON.parse(box.snapshot()).door !== angle) throw Error('Saved a temporary view')
        p.endFridgeView()
        if (p.door !== angle) throw Error('Did not restore previous hinge state')
      }
      p.setDoor(0)
      s.scene.updateMatrixWorld(true)
      const inv = interior.matrixWorld.clone().invert()
      let low = Infinity,
        middle = Infinity,
        high = Infinity,
        side = Infinity,
        eggTop = 0,
        upperBottom = Infinity
      const v = V()
      let samples = 0
      for (let i = 0; i <= 90; i++) {
        p.setDoor(i / 90)
        door.updateWorldMatrix(true, true)
        innerDoor.traverse((m) => {
          if (!m.isMesh) return
          const transform = inv.clone().multiply(m.matrixWorld)
          const verts = m.geometry.attributes.position
          for (let j = 0; j < verts.count; j++) {
            v.fromBufferAttribute(verts, j).applyMatrix4(transform)
            if (v.z < 0.38) side = Math.min(side, 0.484 - Math.abs(v.x))
            // Bins and groceries must remain forward of the measured fixed
            // drawer face, the working deck and both short shelf edges.
            if (v.y < 0.825) low = Math.min(low, v.z - 0.206)
            else if (v.y < 1.311) middle = Math.min(middle, v.z - 0.3935)
            else high = Math.min(high, v.z - 0.201)
            if (v.z < 0.36) {
              if (v.y < 0.825) eggTop = Math.max(eggTop, v.y)
              else upperBottom = Math.min(upperBottom, v.y)
            }
            samples++
          }
        })
      }
      if (!(samples > 0 && eggTop > 0.7 && upperBottom < 1.38)) throw Error('Bins not measured')
      if (!ph.supported('water', '冰箱冷藏层')) throw Error('Bottle lost support')
      inspectFridge(s)
      const lens = s.camera.position
      const blocked = s.house.blocks
        .filter((o) => o.h >= lens.y && hits(lens.x, lens.z, o, 0.085))
        .map((o) => o.name)
      p.setDoor(0)
      if (innerDoor.visible || interior.visible) throw Error('Closed detail not culled')
      p.beginFridgeView()
      p.start(['water'])
      if (!p.busy || p.door !== 0 || p.beginFridgeView()) throw Error('Task lost control of door')
      p.stop()
      const mm = (n) => Math.round(n * 10000) / 10
      return {
        blocked,
        angles: 91,
        clearanceMM: [low, middle, high, side].map(mm),
        eggsMM: mm(eggTop),
        upperMM: mm(upperBottom),
      }
    })
    console.log(home, data)
    assert.deepEqual(data.blocked, [])
    assert.ok(data.clearanceMM.every((n) => n > 0))
    assert.ok(data.eggsMM < 828 && data.upperMM > 1320)
    all.push({ home, ...data })
  }
  assert.deepEqual(errors, [])
  fs.writeFileSync('.test/fridge-check.json', JSON.stringify(all, null, 2))
} finally {
  await b.close()
}
