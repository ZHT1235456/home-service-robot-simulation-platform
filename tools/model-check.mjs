import { chromium } from 'playwright-core'
import { strict as assert } from 'node:assert'
import fs from 'node:fs'
fs.mkdirSync('.test', { recursive: true })
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 990 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text())
  })
  await page.goto('http://127.0.0.1:5173/?test&house=' + (process.env.HOUSE_ID || 'court'))
  await page.waitForFunction(() => window.ready, undefined, { timeout: 40000 })
  const stats = await page.evaluate(() => {
    const { stage: s } = window.lab,
      r = s.robot
    // Measure along the head's own axes, independent of the yaw in each home.
    const low = r.pos.clone().setScalar(Infinity),
      high = r.pos.clone().setScalar(-Infinity)
    r.head.traverse((obj) => {
      if (!obj.isMesh) return
      obj.geometry.computeBoundingBox()
      low.min(obj.geometry.boundingBox.min)
      high.max(obj.geometry.boundingBox.max)
    })
    const size = high.sub(low)
    const point = (x, y, z) => r.root.localToWorld(r.pos.clone().set(x, y, z))
    const view = (yaw, h, d, target, fov = 29) => {
      const c = s.camera
      c.position.copy(point(d * Math.sin(yaw), h, d * Math.cos(yaw)))
      c.fov = fov
      c.updateProjectionMatrix()
      c.lookAt(point(0, target, 0))
      s.finish.draw(s.scene, c)
      return s.render.domElement.toDataURL('image/png').split(',')[1]
    }
    window.testModel = (mode) => {
      if (mode === 'front') return view(0.11, 1.4, 1.48, 1.3, 27)
      if (mode === 'near') return view(0.56, 1.46, 1.41, 1.33, 26)
      if (mode === 'side') return view(1.42, 1.48, 1.41, 1.35, 25)
      if (mode === 'back') return view(2.84, 1.44, 1.49, 1.22, 33)
      if (mode === 'body') return view(0.44, 1.4, 2.85, 0.86, 38)
      if (mode === 'wave') {
        r.greet(0)
        for (let i = 0; i < 66; i++) r.update(i / 60)
        return view(0.25, 1.54, 1.96, 1.16, 34)
      }
      if (mode === 'work') {
        r.focus.copy(point(-0.21, 0.913, 0.539))
        r.otherFocus.copy(point(0.248, 0.819, 0.383))
        r.reach = r.otherReach = 1
        r.grip = 0.58
        for (let i = 0; i < 60; i++) r.update(3 + i / 60, true)
        return view(0.24, 1.44, 2.25, 1.16, 31)
      }
      if (mode === 'bottle') {
        const water = window.lab.physics.items.find((o) => o.key === 'water')
        r.focus.copy(point(-0.21, 0.946, 0.475))
        r.reach = r.grip = 1
        r.otherReach = 0
        for (let i = 0; i < 60; i++) r.update(5 + i / 60, true, false, 0.0465)
        if (r.palm.distanceTo(r.focus) > 0.002) throw new Error('Grip target drift')
        water.mesh.position.copy(r.palm)
        water.mesh.position.y -= 0.1275
        return view(-0.56, 1.38, 2.52, 1.16, 26)
      }
      if (mode === 'night') {
        s.setLight(2)
        return view(0.61, 1.42, 1.57, 1.37, 27)
      }
    }
    return size.toArray()
  })
  console.log('Head size (m)', stats)
  assert.ok(stats[0] > 0.234 && stats[0] < 0.255 && stats[1] > 0.27 && stats[1] < 0.283)
  const shots = process.argv.slice(2)
  for (const mode of shots.length
    ? shots
    : ['front', 'near', 'side', 'back', 'body', 'wave', 'work', 'bottle', 'night']) {
    const photo = await page.evaluate((mode) => window.testModel(mode), mode)
    fs.writeFileSync('.test/h01-' + mode + '.png', Buffer.from(photo, 'base64'))
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
