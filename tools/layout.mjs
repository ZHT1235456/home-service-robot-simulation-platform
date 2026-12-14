// Development-only geometric checks, independent from the RGB-D task runs.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 880, height: 560 } })
  for (const id of ['court', 'loft', 'garden', 'villa']) {
    await page.goto('http://127.0.0.1:5173/?test&house=' + id)
    await page.waitForFunction(() => window.ready)
    const metrics = await page.evaluate(async () => {
      const { house: h, robot: r } = window.lab.stage
      const { plan, hits } = await import('/src/path.ts')
      const { viewList, locate } = await import('/src/house.ts')
      const occupied = h.blocks.filter((b) => !['墙', '窗框', '厨柜抽屉'].includes(b.name)),
        overlaps = []
      occupied.forEach((b, j) => {
        for (const q of occupied.slice(j + 1)) {
          if (Math.abs(b.x - q.x) < (b.w + q.w) / 2 - 0.014 && Math.abs(b.z - q.z) < (b.d + q.d) / 2 - 0.014)
            overlaps.push([b.name, q.name])
        }
      })
      const scene = h.blocks.map((q) => ({ ...q, fixed: true }))
      const unreachable = []
      for (const a of h.residence.wing) {
        let x = a.entry ?? 2.051
        if (a.label === '公卫') x = -2.64
        const route = plan(r.pos, { x, z: a.label === '餐厅' ? 1.353 : 2.136 }, scene, [], false)
        if (!route?.length || locate(route.at(-1)) !== a.label) unreachable.push(a.label)
        if (a.label === '主卫' && !route?.some((p) => locate(p) === '主卧'))
          unreachable.push('主卫缺少主卧路径')
      }
      if (h.residence.id === 'loft') {
        const route = plan(r.pos, { x: -2.23, z: -2.46 }, scene, [], false)
        if (!route?.length || locate(route.at(-1)) !== '家务间') unreachable.push('家务间')
      }
      const desk = scene.find((b) => b.name === '书桌')
      const { cold } = await import('/src/residence.ts')
      const [x, , z] = cold(-0.429, 0, 1.027)
      const path = plan({ x, z }, { x: desk.x + 0.601, z: 4.261 }, scene, [], true)
      const length = path?.reduce(
        (l, v, i) => l + Math.hypot(v.x - (path[i - 1]?.x ?? x), v.z - (path[i - 1]?.z ?? z)),
        0,
      )
      return {
        rooms: viewList.length,
        unreachable,
        overlaps,
        deskDistance: length && +length.toFixed(2),
        privateDetours: path?.map(locate).filter((n) => /卧|长辈|儿童/.test(n)),
        robotCollision: occupied.filter((b) => hits(r.pos.x, r.pos.z, b)).map((b) => b.name),
        cameraCollision: viewList.flatMap(([name, x, y, z]) =>
          occupied.filter((b) => b.h >= y && hits(x, z, b, 0.08)).map((b) => name + b.name),
        ),
      }
    })
    console.log(id, metrics)
    for (const item of ['overlaps', 'unreachable', 'robotCollision', 'privateDetours', 'cameraCollision'])
      assert.deepEqual(metrics[item], [])
    assert.ok(metrics.deskDistance > 4)
  }
} finally {
  await browser.close()
}
