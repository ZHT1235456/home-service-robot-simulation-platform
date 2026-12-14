import fs from 'node:fs'
import { createServer } from 'vite'
import { chromium } from 'playwright-core'
const server = await createServer({
  logLevel: 'error',
  cacheDir: '.test/vite-home-parts',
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
        const { policy: p, physics: q, stage: s } = window.lab
        const { V } = await import('/src/form.ts')
        const tick = (n = 1) => {
          while (n-- > 0) p.tick(1 / 60)
        }
        const vec = (v) =>
          v
            .toArray()
            .map((a) => +a.toFixed(3))
            .join(' ')
        tick(66)

        const layout = s.house,
          space = q.parts
        const ball = space.parts.find((t) => t.shape.type === 0 && !t.box.isEmpty()).shape
        const probe = new ball.constructor(0.0025)
        const failures = []
        let samples = 0
        const live = space.parts.filter((t) => t.cells.length)
        const check = (ok, msg) => {
          if (!ok && failures.length < 24) failures.push(msg)
        }
        const test = (part, pt, inside, where) => {
          const found = space.hit(probe, pt, part.q, 0, undefined, part)
          samples++
          check(
            !!found === inside,
            where + ' ' + part.name + ' #' + part.id + ' ' + vec(part.p) + ' ' + vec(part.half),
          )
        }
        function sweep(parts, where) {
          for (const part of parts) {
            if (!part.cells.length) continue
            const radius = part.shape.radius ?? part.half.x
            const axis = V(1, 0, 0).applyQuaternion(part.q)
            // At each solid, cross both sides. Restrict the query to this ID so a
            // nearby screw, shelf or shared back plate cannot mask an absent collider.
            for (const side of [-1, 1]) {
              test(
                part,
                part.p.clone().addScaledVector(axis, side * (radius + 0.001)),
                true,
                where + ' inside',
              )
              test(
                part,
                part.p.clone().addScaledVector(axis, side * (radius + 0.006)),
                false,
                where + ' outside',
              )
            }
          }
        }
        const states = []
        const change = (name, apply, min = 1) => {
          const prev = space.parts.map((t) => t.p.clone())
          apply()
          space.sync()
          const moved = space.parts.filter((t) => t.p.distanceTo(prev[t.id]) > 0.00001)
          check(moved.length >= min, name + ' has ' + moved.length + ' moving parts')
          for (const part of moved) {
            for (const key of part.cells)
              check(space.grid.get(key)?.has(part), name + ' missing grid membership ' + part.id)
          }
          sweep(moved, name)
          states.push([name, moved.length])
        }
        const barriers = live.filter((t) => t.enabledBy)
        for (const item of barriers) item.enabledBy.visible = false
        for (const item of barriers) test(item, item.p, false, 'guard inactive')
        for (const item of barriers) item.enabledBy.visible = true
        sweep(live, 'initial')
        for (const item of barriers) item.enabledBy.visible = false
        const parked = []
        for (const ob of q.items) {
          const c = ob.body.collider(0)
          const at = V().copy(c.translation())
          const hit = space.hit(c.shape, at, ob.mesh.quaternion, -0.00065)
          if (hit)
            parked.push([
              ob.key,
              hit.part.id,
              hit.part.name,
              vec(hit.part.p),
              vec(hit.part.half),
              hit.distance,
            ])
        }
        const leaves = layout.storage.leaves
        const owners = new Set(space.owners.map((r) => r.node))
        for (const l of leaves) {
          check(owners.has(l.pivot), 'missing pivot ' + l.name + ' #' + l.id)
          if (l.tray) check(owners.has(l.tray), 'missing tray ' + l.name + ' #' + l.id)
        }
        for (const l of leaves) l.open = true
        for (let j = 1; j <= 4; j++) change('cabinet ' + j, () => layout.storage.step(0.14))
        change('cabinet shut', () => layout.storage.restore([]), leaves.length)
        for (const isOpen of [true, false])
          change('kitchen drawer ' + isOpen, () => {
            layout.devices.pulled = isOpen
            layout.devices.step(2)
          })
        for (const gate of layout.privacy.gates) {
          change('sliding ' + gate.d.x, () => layout.privacy.update(1, gate.d))
          change('closed ' + gate.d.x, () => layout.privacy.update(1, V(-30, 0, -30)))
        }
        for (let j = 1; j <= 6; j++) change('fridge ' + j, () => p.setDoor(j / 6))
        for (let j = 0; j < 3; j++) {
          change('drawer ' + j, () => layout.refrigerator.restore([0, 1, 2].map((x) => x === j)))
          change('drawer shut ' + j, () => layout.refrigerator.restore([]))
        }
        change('fridge shut', () => p.setDoor(0))
        change('lid', () => layout.toilets.forEach((a) => a.restore([true, false])))
        change('seat', () => layout.toilets.forEach((a) => a.restore([true, true])))
        change('toilet shut', () => layout.toilets.forEach((a) => a.restore([])))
        const { power } = layout,
          initial = power.save()
        change('power', () =>
          power.restore(Object.fromEntries(power.circuits.map((c) => [c.name, [!c.on, !c.plugged]]))),
        )
        change('power reset', () => power.restore(initial))
        change('front door', () => {
          layout.entrance.toggle()
          layout.entrance.approach(2, V(0, 0, 0))
          layout.entrance.step(2, s.camera, false, true)
        })
        change('front door shut', () => {
          layout.entrance.toggle()
          layout.entrance.approach(2, V(0, 0, 0))
          layout.entrance.step(2, s.camera, false, true)
        })
        if (layout.lift) {
          change('gate', () => layout.lift.sync(0, 0.71, 0))
          change('lift', () => layout.lift.sync(1.57, 0, 0))
          change('lift return', () => layout.lift.sync(0, 0, 0))
        }
        for (const block of q.blocks.filter((r) => r.move)) {
          const { x, z } = block
          // Every movable assembly must be prevented from crossing the outside wall.
          check(!space.canSlide(block.move, V(-7.3 - x, 0, 0)), block.name + ' crossed wall')
          if (block.name === '茶几' || block.name === '餐桌')
            check(space.canSlide(block.move, V(0.001, 0, 0)), block.name + ' cannot clear its own parts')
          change(block.name, () => q.furniture(block, x + 0.067, z - 0.053))
          change(block.name + '归位', () => q.furniture(block, x, z))
        }
        let stale = 0
        for (const [key, bin] of space.grid) for (const part of bin) if (!part.cells.includes(key)) stale++
        check(!stale, stale + ' stale cells')
        const dispenser = q.dispenserParts
        for (const c of dispenser) {
          const a = c.translation(),
            r = c.rotation()
          const hit = probe.contactShape(a, r, c.shape, a, r, 0)
          samples++
          check(hit?.distance < 0, 'dispenser ' + vec(V().copy(a)))
        }
        console.log(
          home,
          live.length,
          samples,
          JSON.stringify(failures.slice(0, 4)),
          JSON.stringify(parked.slice(0, 4)),
        )
        return {
          home,
          parts: space.parts.length,
          indexed: live.length,
          dispenser: dispenser.length,
          leaves: leaves.length,
          drawers: leaves.filter((l) => l.drawer).length,
          samples,
          states,
          stale,
          failures,
          parked,
        }
      },
      { home },
    )
    if (rows.failures.length || rows.parked?.length) failed = true
    fs.writeFileSync('.test/home-parts-' + home + '.json', JSON.stringify(rows ?? null, null, 2))
  }
} finally {
  await browser?.close()
  await server.close()
}
if (failed) process.exitCode = 1
