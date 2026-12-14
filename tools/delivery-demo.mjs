// Optional offline capture. Each image comes directly from the production Three.js scene.
import { chromium } from 'playwright-core'
import { spawn, execFileSync } from 'node:child_process'
import fs from 'node:fs'
import { once } from 'node:events'
const ffmpeg =
  process.env.FFMPEG ||
  execFileSync('python', ['-c', 'import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())'], {
    encoding: 'utf8',
  }).trim()
const output = '验收截图/栖栖-连续送水.mp4'
const preview = process.argv.includes('--preview')
fs.mkdirSync('验收截图', { recursive: true })
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
let encoder
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  p.on('pageerror', (e) => console.error(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text())
  })
  await p.goto('http://127.0.0.1:5173/?test&house=court')
  await p.waitForFunction(() => window.ready)
  await p.evaluate((preview) => {
    const { stage: s, policy: p } = window.lab
    const contact = document.createElement('canvas')
    contact.width = 1280
    contact.height = 900
    const ctx = contact.getContext('2d')
    s.following()
    p.start(['water'])
    window.capture = (i) => {
      for (let n = 0; n < 2; n++) p.tick(1 / 60)
      if (p.ask) throw Error(p.ask.message)
      s.house.devices.step(1 / 30)
      s.step(1 / 30, p.target, p.busy)
      if (!preview || i % 45 === 21) {
        s.finish.draw(s.scene, s.camera)
        if (preview) {
          const index = Math.floor(i / 45)
          ctx.drawImage(s.render.domElement, (index % 4) * 320, Math.floor(index / 4) * 180, 320, 180)
        } else return s.render.domElement.toDataURL('image/jpeg', 0.962).split(',')[1]
      }
    }
    window.summary = () => ({ end: p.justFinished, sheet: contact.toDataURL('image/png').split(',')[1] })
  }, preview)
  if (preview) {
    const result = await p.evaluate(() => {
      for (let i = 0; i < 930; i++) window.capture(i)
      return window.summary()
    })
    fs.writeFileSync('.test/delivery-check.png', Buffer.from(result.sheet, 'base64'))
    console.log(result.end)
  } else {
    encoder = spawn(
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
        output,
      ],
      { windowsHide: true, stdio: ['pipe', 'ignore', 'inherit'] },
    )
    const exit = once(encoder, 'exit')
    for (let i = 0; i < 930; i++) {
      const frame = await p.evaluate((i) => window.capture(i), i)
      if (!encoder.stdin.write(Buffer.from(frame, 'base64'))) await once(encoder.stdin, 'drain')
      if (i % 60 === 59) console.log('frame', i + 1)
    }
    encoder.stdin.end()
    if ((await exit)[0] !== 0) throw Error('encoder failed')
    console.log(output, fs.statSync(output).size)
    const task = await p.evaluate(() => window.lab.policy.justFinished)
    if (task !== '家务已完成') throw Error('Incomplete water task')
  }
} finally {
  if (encoder?.exitCode === null) encoder.kill()
  await browser.close()
}
