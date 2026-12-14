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
const output = '验收截图/云麓主卫-水面演示.mp4'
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
  await p.goto('http://127.0.0.1:5173/?test&house=villa')
  await p.waitForFunction(() => window.ready)
  await p.evaluate(() => {
    const s = window.lab.stage,
      b = s.house.tub
    s.jump(17)
    s.resize()
    b.flow.reset(0.237)
    window.capture = (frame) => {
      const t = frame / 30
      if (frame === 10) b.control('fill')
      if (frame === 66) b.control('ball')
      if (frame === 140) b.control('stop')
      if (frame === 229) b.control('drain')
      if (frame === 322) b.control('stop')
      if (frame >= 174 && frame < 201) {
        const u = (frame - 174) / 27
        b.flow.ripple(0.47 - u * 0.844, -0.124 + 0.06 * Math.sin(u * 5), 0.013)
      }
      // Smooth close-up, using only camera position and normal physical controls.
      const travel = 0.5 - 0.5 * Math.cos((Math.PI * 2 * frame) / 360)
      s.camera.position.set(3.055 - 0.44 * travel, 1.808 - 0.35 * travel, 2.85 + 0.36 * travel)
      s.camera.lookAt(2.49 - 0.063 * travel, 0.603 - 0.146 * travel, 4.13)
      s.step(1 / 30, undefined, false)
      s.finish.draw(s.scene, s.camera)
      return s.render.domElement.toDataURL('image/jpeg', 0.973).split(',')[1]
    }
  })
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
  for (let i = 0; i < 360; i++) {
    const frame = await p.evaluate((i) => window.capture(i), i)
    if (!encoder.stdin.write(Buffer.from(frame, 'base64'))) await once(encoder.stdin, 'drain')
    if (i % 60 === 59) console.log('frame', i + 1)
  }
  encoder.stdin.end()
  if ((await exit)[0] !== 0) throw Error('encoder failed')
  console.log(output, fs.statSync(output).size)
} finally {
  if (encoder?.exitCode === null) encoder.kill()
  await browser.close()
}
