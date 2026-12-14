// Film the live scene at a fixed 60 Hz simulation, at 30 fps.
import { chromium } from 'playwright-core'
import { spawn, execFileSync } from 'node:child_process'
import { once } from 'node:events'
import fs from 'node:fs'
const preview = process.argv.includes('--preview')
const binary =
  process.env.FFMPEG ||
  execFileSync('python', ['-c', 'import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())'], {
    encoding: 'utf8',
  }).trim()
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
let proc
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  page.on('pageerror', (e) => console.error(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text())
  })
  const selection = process.argv.slice(2).filter((x) => !x.startsWith('--'))
  for (const mode of selection.length ? selection : ['meal', 'pet']) {
    const dog = mode === 'dog'
    const frames = dog ? 540 : mode === 'meal' ? 186 : 354
    const output = dog
      ? '验收截图/Ⅳ-柯基补水.mp4'
      : mode === 'meal'
        ? '验收截图/栖栖-双手端盘.mp4'
        : '验收截图/饮水站-水流与涟漪.mp4'
    await page.goto('http://127.0.0.1:5173/?test&house=' + (dog ? 'villa' : 'court'))
    await page.waitForFunction(() => window.ready)
    await page.evaluate(
      async ({ mode, preview, frames }) => {
        const { policy: p, stage: s, physics: q } = window.lab
        const { V } = await import('/src/form.ts')
        const { petView } = await import('/src/pet-views.ts')
        const dog = mode === 'dog'
        const r = p.bot,
          f = p.family
        const contact = document.createElement('canvas')
        contact.width = 1152
        contact.height = 648
        const ctx = contact.getContext('2d')
        const step = () => {
          p.tick(1 / 60)
          if (p.ask) throw Error(p.ask.message)
        }
        const until = (fn) => {
          for (let i = 0; i < 4800; i++) {
            if (fn()) return
            step()
          }
          throw Error(p.detail)
        }
        f.level = 0.15
        const dish = mode === 'meal'
        function arrive() {
          p.start([dog ? 'pet' : mode])
          until(() => p.detail === (dish ? '复核目标位置' : '读取饮水站水位'))
        }
        if (!dog) arrive()
        const local = (...a) => r.root.localToWorld(V(...a))
        const aim = (pos, look, fov) => {
          s.detail('inspect', pos, look, fov)
        }
        if (dish) aim(local(-0.542, 1.19, 1.035), local(0, 0.924, 0.547), 38)
        else if (dog) petView(s, 'overview')
        else aim(V(-5.834, 0.564, -1.486), V(-6.6, 0.292, -1.44), 41)
        const framesOfInterest = dog
          ? [21, 92, 185, 296, 395, 508]
          : dish
            ? [42, 53, 62, 74, 114, 137, 163]
            : [44, 93, 160, 233, 274, 337]
        window.capture = (i) => {
          if (dish && i === 86) {
            until(() => p.detail === '对准放置位置')
            aim(V(-3.708, 1.648, -4.02), V(-4.563, 0.96, -4.539), 39)
          }
          if (dog) {
            if (i === 60) petView(s, 'bed')
            if (i === 120) {
              arrive()
              petView(s, 'overview')
            }
            if (i === 210) petView(s, 'bowl')
            if (i === 484) petView(s, 'overview')
          }
          if (mode === 'pet' && i === 65) aim(V(-6.077, 0.551, -1.754), V(-6.553, 0.221, -1.607), 36)
          step()
          step()
          s.house.devices.step(1 / 30)
          s.step(1 / 30, p.target, p.busy)
          if (dog) {
            const surface = s.scene.getObjectByName('waterSurface'),
              jet = s.scene.getObjectByName('waterJet')
            const { x, z, bowlX, bowlZ, profile } = f.station
            const gauge = s.scene.getObjectByName('dogWaterGauge')
            if (
              Math.abs(gauge.position.y + gauge.scale.y / 2 - (0.105 + f.level * 0.132)) > 1e-6 ||
              Math.abs(gauge.position.y - gauge.scale.y / 2 - 0.103) > 1e-6
            )
              throw Error('water gauge is outside the dial')
            const level = profile.bottom + profile.depthAt(f.level)
            const water = surface.getWorldPosition(V()),
              tip = jet.getWorldPosition(V())
            if (
              water.distanceTo(V(x + bowlZ, level, z - bowlX)) > 1e-6 ||
              tip.distanceTo(V(water.x + profile.jetZ, profile.spout, water.z)) > 1e-6
            )
              throw Error('misaligned spout or water height')
            if (
              i === 296 &&
              (!jet.visible ||
                f.level <= 0.15 ||
                f.level >= 0.91 ||
                !s.scene.getObjectByName('splash').visible)
            )
              throw Error('missing running water')
            if (i === 508 && (f.pouring || jet.visible || f.level !== 0.91)) throw Error('valve still active')
            if (i === frames - 1 && p.busy) throw Error(p.detail)
          }
          const n = Math.floor((i * 16) / frames)
          const sample = i === Math.floor(((n + 0.5) * frames) / 16)
          if (!preview || sample || framesOfInterest.includes(i)) {
            s.finish.draw(s.scene, s.camera)
            const el = s.render.domElement
            if (sample) ctx.drawImage(el, (n % 4) * 288, Math.floor(n / 4) * 162, 288, 162)
            return {
              frame: preview ? null : el.toDataURL('image/jpeg', 0.967).split(',')[1],
              still: framesOfInterest.includes(i) ? el.toDataURL().split(',')[1] : null,
            }
          }
        }
        window.report = () => ({
          sheet: contact.toDataURL().split(',')[1],
          success: dish ? q.supported('plate') && !q.held : f.level === 0.91 && !f.pouring,
          detail: p.detail,
        })
      },
      { mode, preview, frames },
    )
    let exit
    if (!preview) {
      proc = spawn(
        binary,
        [
          '-y',
          '-loglevel',
          'error',
          '-f',
          'image2pipe',
          '-vcodec',
          'mjpeg',
          '-framerate',
          '30',
          '-i',
          'pipe:0',
          '-an',
          '-vcodec',
          'libx264',
          '-threads',
          '4',
          '-crf',
          '15',
          '-preset',
          'fast',
          '-pix_fmt',
          'yuv420p',
          '-movflags',
          '+faststart',
          output,
        ],
        { windowsHide: true, stdio: ['pipe', 'ignore', 'inherit'] },
      )
      exit = once(proc, 'exit')
    }
    for (let i = 0; i < frames; i++) {
      const data = await page.evaluate((i) => window.capture(i), i)
      if (data?.still)
        fs.writeFileSync('.test/inspect-' + mode + '-' + i + '.png', Buffer.from(data.still, 'base64'))
      if (dog && data?.still && !preview && (i === 21 || i === 296))
        fs.writeFileSync(
          '验收截图/Ⅳ-' + (i === 21 ? '柯基生活区' : '双碗补水') + '.png',
          Buffer.from(data.still, 'base64'),
        )
      if (data?.frame && !proc.stdin.write(Buffer.from(data.frame, 'base64'))) await once(proc.stdin, 'drain')
    }
    if (!preview) {
      proc.stdin.end()
      if ((await exit)[0] !== 0) throw Error('encoder error')
    }
    const info = await page.evaluate(() => window.report())
    fs.writeFileSync('.test/inspect-' + mode + '.png', Buffer.from(info.sheet, 'base64'))
    console.log(mode, frames, info.detail, info.success)
    if (!info.success) throw Error('incomplete ' + mode)
  }
} finally {
  if (proc?.exitCode === null) proc.kill()
  await browser.close()
}
