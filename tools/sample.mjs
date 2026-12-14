// Synthetic training only. No class masks or renderer handles are sent to the policy.
import { chromium } from 'playwright-core'
import { writeFileSync, mkdirSync } from 'node:fs'
mkdirSync('.test', { recursive: true })
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await b.newPage()
  page.on('pageerror', (e) => console.log(e.message))
  await page.goto('http://127.0.0.1:5173/?test')
  await page.waitForFunction(() => window.ready)
  const samples = await page.evaluate(async () => {
    // Reuse the exact Three.js and color pipeline of the running simulator.
    const { stage, vision: v, physics } = window.lab
    const C = stage.camera.constructor,
      Scene = stage.scene.constructor
    const cam = new C(44, 1, 0.016, 5),
      solo = new Scene()
    const r = stage.render,
      rt = v.rt
    rt.setSize(320, 240)
    const arr = new Uint8Array(320 * 240 * 4)
    const data = []
    const draw = (scene, camera) => {
      r.setRenderTarget(rt)
      r.render(scene, camera)
      r.readRenderTargetPixels(rt, 0, 0, 320, 240, arr)
      r.setRenderTarget(null)
    }
    const sample = (label, stride, split) => {
      for (let i = (split % 11) * 4; i < arr.length; i += stride * 4) {
        const a = arr[i],
          b = arr[i + 1],
          c = arr[i + 2],
          chroma = Math.max(a, b, c) - Math.min(a, b, c)
        if (!label || chroma > 58) data.push((label << 24) | (a << 16) | (b << 8) | c)
      }
    }
    const xz = [
      [-1.7, 0.87, -2.3],
      [3.2, 1, -3.5],
      [-6.2, 1, -2.4],
      [4.87, 0.8, 0.74],
      [-5, 0.8, 4.3],
      [-2.3, 0.73, 4.5],
      [5.3, 0.84, 4.4],
    ]
    r.shadowMap.autoUpdate = false
    for (const ob of physics.items) ob.mesh.visible = false
    for (let j = 0; j < 36; j++) {
      const target = stage.eye.clone().set(...xz[j % xz.length])
      stage.setLight(j % 3)
      v.cam.position
        .copy(target)
        .add(stage.eye.clone().set(Math.sin(j * 0.71) * 1.41, 0.56, Math.cos(j * 0.71) * 1.37))
      v.cam.lookAt(target)
      draw(stage.scene, v.cam)
      sample(0, 37, j)
    }
    let label = 0
    for (const ob of physics.items) {
      label++
      const clone = ob.mesh.clone()
      solo.add(clone)
      clone.visible = true
      clone.position.set(0, 0, 0)
      for (let j = 0; j < 40; j++) {
        const a = j * 2.4
        cam.position.set(Math.cos(a) * 0.34, 0.175 + (0.33 * (j % 8)) / 8, Math.sin(a) * 0.34)
        cam.lookAt(0, 0.051, 0)
        draw(solo, cam)
        sample(label, 43, j)
      }
      solo.remove(clone)
    }
    return data
  })
  writeFileSync('.test/samples.bin', Buffer.from(new Uint32Array(samples).buffer))
  console.log('rendered samples', samples.length)
} finally {
  await b.close()
}
