// Offline recording of the three interactions, using the simulation scene and its own camera.
import { chromium } from 'playwright-core'
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import fs from 'node:fs'
const drinks = process.argv.includes('--drinks')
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
  await page.evaluate(
    async ({ preview, drinks }) => {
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
      c.height = drinks ? 2160 : 1440
      let i = 0
      window.sheet = () => c.toDataURL('image/jpeg', 0.96).split(',')[1]
      function* frames() {
        const bed = s.house.beds[0],
          wc = s.house.toilets[0]
        const tick = () => {
          p.tick(1 / 60)
          p.tick(1 / 60)
          if (p.ask) throw Error(p.ask.message)
        }
        const wait = function* (n) {
          for (let k = 0; k < n; k++) {
            tick()
            yield
          }
        }
        bed.view(s)
        yield* wait(21)
        p.start(['bedMain'])
        while (p.busy && !p.detail.includes('查看床尾')) tick()
        bed.workView(s)
        while (p.busy) {
          tick()
          yield
        }
        if (!bed.made) throw Error('bed')
        bed.view(s)
        yield* wait(27)
        wc.view(s)
        yield* wait(12)
        wc.set('lid', true)
        yield* wait(35)
        wc.set('seat', true)
        yield* wait(38)
        wc.set('lid', false)
        yield* wait(64)
        box.restore(saved)
        const cup = q.items.find((a) => a.key === 'coffee').mesh
        p.start(['coffeeDesk'])
        let held = 0
        while (p.busy) {
          tick()
          if (!(/对准杯把|穿指握住杯把|平稳抬起|收拢手臂|翻掌托底/.test(p.detail) || b.support)) continue
          const center = cup.position.clone().add(V(0, 0.067, 0))
          const v = V(0.17, 0.098, -0.49).applyAxisAngle(V(0, 1, 0), q.cupYaw)
          s.detail('杯把', center.clone().add(v), center, 39)
          yield
          if (b.support === 1 && ++held > 26) break
        }
        if (!held) throw Error('handle')
      }
      function* serve() {
        const tap = s.house.dispenser,
          m = q.cup.mug
        const wide = () => s.detail('厨房', V(-5.637, 1.726, -2.833), V(-4.462, 1.119, -4.123), 48)
        const work = () => s.detail('取饮品', V(-4.181, 1.487, -4.038), V(-5.19, 1.239, -4.15), 55)
        const counter = () => s.detail('厨房台面', V(-4.67, 1.69, -2.94), V(-4.51, 1.042, -4.442), 39)
        const desk = () => s.detail('送到书房', V(-5.917, 1.528, 3.608), V(-4.451, 1.117, 3.775), 49)
        const step = (n = 2) => {
          for (let i = 0; i < n; i++) p.tick(1 / 60)
          if (p.ask) throw Error(p.ask.message)
        }
        const still = function* (n) {
          for (let i = 0; i < n; i++) {
            step()
            yield
          }
        }
        counter()
        yield* still(29)

        p.start(interpret('请给书房送一杯橙汁').tasks)
        let prev = '',
          zoom = false,
          travel = 0
        const look = (name, fn) => {
          if (prev !== name) fn()
          prev = name
        }
        while (p.busy) {
          step()
          if (!prev && !p.detail.includes('伸手拿取')) continue
          if ((!q.held && !q.cup.ml) || (q.held && p.detail === '平稳抬起')) {
            look('pick', () => s.detail('握住杯把', V(-4.376, 1.315, -4.009), V(-3.742, 1.037, -4.29), 36))
          } else if (!q.cup.ml && !/出水口|接取|确认杯口/.test(p.detail)) {
            look('carry', wide)
          } else if (/出水口|接取|确认杯口|停止出水|已接好/.test(p.detail)) {
            if (q.cup.ml >= 60 && !p.detail.includes('已接好')) look('pour', () => tap.view(s, true))
            else look('station', work)
          } else if (p.detail === '送往书桌') {
            if (++travel < 7 || b.pos.z < 0.48) continue
            if (b.pos.z < 2.912)
              look('study', () => s.detail('进入书房', V(-5.926, 1.811, 3.551), V(-4.504, 1.039, 2.089), 62))
            if (b.pos.z < 2.912) step(1)
            else look('desk', desk)
          } else if (q.cup.ml) {
            if (p.detail === '轻轻放下' || p.detail === '松开手指') zoom = true
            if (!zoom) look('desk', desk)
            else look('done', () => s.detail('橙汁', V(-4.994, 1.159, 4.146), V(-4.5, 0.939, 4.219), 39))
          }
          yield
        }
        if (!q.supported('mug', '书桌') || q.cup.flavor !== 'orange') throw Error('Drink not served')
        const center = m.position.clone().add(V(0, 0.079, 0))
        s.detail('送达', center.clone().add(V(0.228, 0.3, -0.41)), center, 37)
        yield* still(37)
      }
      const { interpret } = await import('/src/intent.ts')
      const reel = drinks ? serve() : frames()
      window.nextFrame = () => {
        for (;;) {
          const next = reel.next()
          if (next.done) return null
          s.step(1 / 30, p.target, false, false)
          if (preview && i++ % 11) continue
          s.finish.draw(s.scene, s.camera)
          if (preview) {
            const j = Math.floor((i - 1) / 11)
            ctx.drawImage(s.render.domElement, (j % 5) * 256, Math.floor(j / 5) * 144, 256, 144)
          } else return s.render.domElement.toDataURL('image/jpeg', 0.95).split(',')[1]
        }
      }
    },
    { preview, drinks },
  )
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
        drinks ? '验收截图/接橙汁送到书房-2.10.mp4' : '验收截图/整理床铺-马桶盖-握杯把-2.9.mp4',
      ],
      { windowsHide: true, stdio: ['pipe', 'ignore', 'inherit'] },
    )
  }
  {
    let n = 0
    for (;;) {
      const jpg = await page.evaluate(() => window.nextFrame())
      if (!jpg) break
      if (!movie.stdin.write(Buffer.from(jpg, 'base64'))) await once(movie.stdin, 'drain')
      n++
    }
    console.log('frames', n)
  }
  if (movie) {
    const closed = once(movie, 'close')
    movie.stdin.end()
    if ((await closed)[0] !== 0) throw Error('video encoding failed')
  } else
    fs.writeFileSync(
      drinks ? '.test/drink-sheet.jpg' : '.test/home-sheet.jpg',
      Buffer.from(await page.evaluate(() => window.sheet()), 'base64'),
    )
} finally {
  movie?.stdin.end()
  await browser.close()
}
