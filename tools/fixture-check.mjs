import { chromium } from 'playwright-core'
import { strict as assert } from 'node:assert'
import fs from 'node:fs'
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
const shots = {
  counter: [-4.106, 1.718, -3.763, -4.822, 0.917, -4.505, 52],
  shower: [-2.755, 1.471, 2.19, -2.881, 1.47, 4.702, 58],
  stairs: [9.146, 2.027, -3.859, 10.728, 1.199, -1.859, 57],
  desk: [-5.068, 1.461, 3.587, -5.609, 1.036, 4.535, 43],
  bed: [4.975, 1.386, 1.631, 6.911, 0.939, 3.482, 56],
  wash: [-4.871, 1.113, 2.767, -4.525, 0.884, 4.113, 57],
  night: [3.055, 1.808, 2.85, 2.49, 0.667, 4.13, 48],
}
try {
  const p = await browser.newPage({ viewport: { width: 1152, height: 648 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text())
  })
  await p.goto('http://127.0.0.1:5173/?test&house=villa')
  await p.waitForFunction(() => window.ready)
  let current = ''
  for (const [key, pos] of Object.entries(shots)) {
    const [near, total, image] = await p.evaluate(
      ([key, pose]) => {
        const s = window.lab.stage,
          c = s.camera
        if (key === 'desk') {
          pose[0] += 14.62
          pose[3] += 14.62
        }
        const [x, y, z, u, v, w, fov] = pose
        c.position.set(x, y, z)
        c.lookAt(u, v, w)
        c.fov = fov
        c.updateProjectionMatrix()
        if (key === 'night') {
          s.setLight(2)
          s.house.tub.flow.filling = true
        }
        for (let i = 0; i < 15; i++) s.step(0.04)
        s.finish.draw(s.scene, c)
        const groups = s.scene.children.filter((a) => a.isLOD)
        return [
          groups.filter((a) => a.getCurrentLevel() === 0).length,
          groups.length,
          s.render.domElement.toDataURL('image/png').split(',')[1],
        ]
      },
      [key, pos],
    )
    assert.ok(total > near && total > 4)
    current += key + ' ' + near + '/' + total + '  '
    fs.writeFileSync('.test/fixture-' + key + '.png', Buffer.from(image, 'base64'))
  }
  assert.deepEqual(errors, [])
  console.log('Close detail groups', current)
} finally {
  await browser.close()
}
