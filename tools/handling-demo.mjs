// Film the pickup and placement ends of two real deliveries, omitting the long walk.
import { chromium } from 'playwright-core'
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import fs from 'node:fs'
const preview = process.argv.includes('--preview')
const width = 1280,
  height = 720
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
let movie
try {
  const page = await browser.newPage({ viewport: { width, height } })
  await page.goto('http://127.0.0.1:5173/?test&house=court')
  await page.waitForFunction(() => window.ready, null, { timeout: 100000 })
  await page.evaluate(async (preview) => {
    const { stage: s, policy: p, physics: q } = window.lab,
      b = p.bot
    const { Sandbox } = await import('/src/interaction.ts')
    const { V } = await import('/src/form.ts')
    const box = new Sandbox(
      p,
      () => {},
      () => {},
      () => {},
    )
    for (let i = 0; i < 60; i++) p.tick(1 / 60)
    const saved = box.snapshot()
    const c = document.createElement('canvas'),
      ctx = c.getContext('2d')
    c.width = 1280
    c.height = 1152
    let i = 0
    window.sheet = () => c.toDataURL('image/jpeg', 0.96).split(',')[1]
    window.startDemo = (k) => {
      box.restore(saved)
      p.start([k + 'Desk'])
      const item = q.items.find((a) => a.key === k).mesh
      let frames = 0,
        walk = 0,
        seat = false
      window.nextFrame = () => {
        while (p.busy) {
          for (let j = 0; j < 2; j++) p.tick(1 / 60)
          if (p.ask) throw Error(p.ask.message)
          if (p.detail.startsWith('撤出托手')) seat = true
          if (
            !(
              /两侧合拢|合拢手指|平稳抬起|收拢手臂|翻掌托底|撤出托手|对准放置位置|轻轻放下|松开手指|抬手/.test(
                p.detail,
              ) ||
              (b.support === 1 && !seat && walk++ < 27)
            )
          )
            continue
          if (preview && frames++ % 10) continue
          const look = item.position.clone().add(V(0, k === 'coffee' ? 0.085 : 0.052, 0))
          const offset = V(k === 'coffee' ? -0.25 : 0.47, 0.105, 0.565).applyAxisAngle(
            V(0, 1, 0),
            b.root.rotation.y,
          )
          s.detail('手部特写', look.clone().add(offset), look, 35)
          s.step(1 / 30, p.target, false, false)
          s.finish.draw(s.scene, s.camera)
          if (preview) {
            ctx.drawImage(s.render.domElement, (i % 5) * 256, Math.floor(i / 5) * 144, 256, 144)
            i++
          } else return s.render.domElement.toDataURL('image/jpeg', 0.961).split(',')[1]
        }
        if (p.justFinished !== '家务已完成') throw Error(p.justFinished)
        return null
      }
    }
  }, preview)
  if (!preview) {
    const ffmpeg =
      process.env.FFMPEG ||
      execFileSync('python', ['-c', 'import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())'], {
        encoding: 'utf8',
      }).trim()
    movie = spawn(
      ffmpeg,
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
        '16',
        '-preset',
        'fast',
        '-pix_fmt',
        'yuv420p',
        '-movflags',
        '+faststart',
        '验收截图/托底搬运-2.8.mp4',
      ],
      { windowsHide: true, stdio: ['pipe', 'ignore', 'inherit'] },
    )
  }
  for (const item of ['coffee', 'book']) {
    await page.evaluate((k) => window.startDemo(k), item)
    let n = 0
    for (;;) {
      const jpg = await page.evaluate(() => window.nextFrame())
      if (!jpg) break
      if (!movie.stdin.write(Buffer.from(jpg, 'base64'))) await once(movie.stdin, 'drain')
      n++
    }
    console.log(item, n)
  }
  if (movie) {
    const closed = once(movie, 'close')
    movie.stdin.end()
    if ((await closed)[0] !== 0) throw Error('video encoding failed')
  } else
    fs.writeFileSync(
      '.test/carry-sheet.jpg',
      Buffer.from(await page.evaluate(() => window.sheet()), 'base64'),
    )
} finally {
  movie?.stdin.end()
  await browser.close()
}
