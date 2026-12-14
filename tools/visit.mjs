// Record real WebGL frames. The entrance walkthrough, refill and lift run on the normal 60 Hz clock.
import fs from 'node:fs'
import { once } from 'node:events'
import { execFileSync, spawn } from 'node:child_process'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const full = process.argv.includes('--film')
const out = '验收截图/住宅与宠物-2.1.mp4'
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
let pipe, exit
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  if (full) {
    const exe =
      process.env.FFMPEG ||
      execFileSync('python', ['-c', 'import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())'], {
        encoding: 'utf8',
      }).trim()
    pipe = spawn(
      exe,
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
        '-c:v',
        'libx264',
        '-threads',
        '5',
        '-crf',
        '16',
        '-preset',
        'fast',
        '-pix_fmt',
        'yuv420p',
        '-movflags',
        '+faststart',
        out,
      ],
      { windowsHide: true, stdio: ['pipe', 'ignore', 'inherit'] },
    )
    exit = once(pipe, 'exit')
  }
  for (const id of ['court', 'loft', 'garden', 'villa']) {
    await p.goto('http://127.0.0.1:5173/?test&house=' + id)
    await p.waitForFunction(() => window.ready)
    const info = await p.evaluate(async (full) => {
      const { policy: q, stage: s } = window.lab,
        { home } = await import('/src/residence.ts'),
        { petView } = await import('/src/pet-views.ts')
      const { viewList } = await import('/src/house.ts')
      const entry = s.house.entrance
      const c = document.createElement('canvas'),
        sheet = document.createElement('canvas')
      c.width = 1280
      c.height = 720
      sheet.width = 960
      sheet.height = 540
      const ctx = c.getContext('2d'),
        sc = sheet.getContext('2d')
      let last = '',
        frames = 0
      function run(n) {
        for (let i = 0; i < n; i++) {
          q.tick(1 / 60)
          s.step(1 / 60, q.target, q.busy)
          if (q.ask) throw Error(q.ask.message)
        }
      }
      let caption = ''
      window.visiting = async (mode, i, count) => {
        if (mode !== last) {
          if (mode === 'entry') {
            s.jump(viewList.findIndex((v) => v[0] === '玄关'))
            s.resize()
            entry.begin()
            caption = {
              court: '西侧木作玄关',
              loft: '东侧水岸客厅',
              garden: '双扇门与琴厅',
              villa: '庭院与挑空门厅',
            }[home.id]
          } else if (mode === 'pet') {
            q.start(['pet'])
            for (let j = 0; j < 5000 && q.detail !== '读取饮水站水位'; j++) run(1)
            if (q.detail !== '读取饮水站水位') throw Error(q.detail)
            petView(s, 'overview')
            caption = s.detailName
          } else {
            while (q.busy) run(1)
            q.start(['upstairs'])
            s.following()
            for (let j = 0; j < 5500 && !s.house.lift.active; j++) run(1)
            if (!s.house.lift.active) throw Error(q.detail)
          }
          last = mode
          sc.clearRect(0, 0, 960, 540)
        }
        run(mode === 'lift' ? 5 : mode === 'entry' ? 3 : 2)
        if (mode === 'lift') caption = q.bot.pos.y === 3.16 ? '二楼  ·  书廊与茶室' : '机器人乘梯上楼'
        const sample = Math.floor((i * 9) / count)
        const still =
          mode === 'pet'
            ? i === 22
            : mode === 'lift'
              ? q.detail === '查看茶桌' && q.elapsed > 0.65 && q.elapsed < 0.75
              : i === count - 2
        const thumb = i === Math.floor(((sample + 0.46) * count) / 9)
        if (!full && !thumb && !still) return
        s.finish.draw(s.scene, s.camera)
        const img = s.render.domElement
        ctx.drawImage(img, 0, 0, c.width, c.height)
        const photo = still ? c.toDataURL().split(',')[1] : null
        const fade = ctx.createLinearGradient(0, 572, 0, 720)
        fade.addColorStop(0, 'rgba(33,23,16,0)')
        fade.addColorStop(1, 'rgba(33,23,16,.61)')
        ctx.fillStyle = fade
        ctx.fillRect(0, 572, 1280, 148)
        ctx.textAlign = 'center'
        ctx.fillStyle = '#fff4db'
        ctx.font = '38px Georgia'
        ctx.fillText(home.name, 66, 676)
        ctx.fillStyle = '#eeb778'
        ctx.fillRect(104, 645, 2, 33)
        ctx.textAlign = 'left'
        ctx.fillStyle = '#fff8ed'
        ctx.font = 'bold 23px Microsoft YaHei'
        ctx.fillText(caption, 126, 671)
        if (thumb) sc.drawImage(c, (sample % 3) * 320, Math.floor(sample / 3) * 180, 320, 180)
        frames++
        return { film: full ? c.toDataURL('image/jpeg', 0.968).split(',')[1] : null, photo }
      }
      window.summary = () => ({
        sheet: sheet.toDataURL().split(',')[1],
        frames,
        status: q.detail,
        done: !q.busy,
        fraction: entry.fraction,
        touring: entry.touring,
      })
      return { pet: home.pet, number: home.name }
    }, full)
    for (const [mode, count] of [
      ['entry', id === 'garden' ? 148 : 124],
      ...(info.pet ? [['pet', 93]] : []),
      ...(id === 'villa' ? [['lift', 450]] : []),
    ]) {
      for (let i = 0; i < count; i++) {
        const frame = await p.evaluate((args) => window.visiting(...args), [mode, i, count])
        if (frame?.photo)
          fs.writeFileSync(
            '验收截图/' +
              info.number +
              '-' +
              (mode === 'entry' ? '入户' : mode === 'lift' ? '二楼巡查' : info.pet) +
              '.png',
            Buffer.from(frame.photo, 'base64'),
          )
        if (frame?.film && !pipe.stdin.write(Buffer.from(frame.film, 'base64')))
          await once(pipe.stdin, 'drain')
      }
      const { sheet, ...metrics } = await p.evaluate(() => window.summary())
      console.log(id, mode, metrics)
      assert.equal(metrics.touring, false)
      if (mode === 'lift') assert.equal(metrics.done, true)
      fs.writeFileSync('.test/visit-' + id + '-' + mode + '.png', Buffer.from(sheet, 'base64'))
    }
  }
  assert.deepEqual(errors, [])
  if (pipe) {
    pipe.stdin.end()
    assert.equal((await exit)[0], 0)
  }
} finally {
  if (pipe?.exitCode === null) pipe.kill()
  await browser.close()
}
