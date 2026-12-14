// Start Vite first. Each tile below is photographed on the wall, after scene batching.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const output = process.argv.includes('--export')
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
const errors = [],
  all = [],
  images = []
const url = 'http://127.0.0.1:5173/'
fs.mkdirSync('.test', { recursive: true })
try {
  const page = await browser.newPage({ viewport: { width: output ? 1440 : 864, height: output ? 810 : 486 } })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 300))
  })
  const rooms = {
    court: [2.15, 1.505, -0.542, 2.85, 1.4, -4.2, 44],
    loft: [2.261, 1.52, -0.916, 2.604, 1.421, -4.375, 51],
    garden: [1.827, 1.599, -0.482, 3.18, 1.413, -4.33, 45],
    villa: [-0.12, 4.77, 1.42, -2.812, 4.709, 2.318, 53],
  }
  for (const [house, cam] of Object.entries(rooms)) {
    await page.goto(url + '?test&house=' + house)
    await page.waitForFunction(() => window.ready)
    const results = await page.evaluate(async (cam) => {
      const { stage: s, policy: p } = window.lab
      const { V } = await import('/src/form.ts')
      const { home } = await import('/src/residence.ts')
      const { identifyArt } = await import('/src/gallery.ts')
      const works = s.house.gallery,
        c = s.camera
      const draw = () => {
        s.step(1 / 60, p.target, p.busy)
        s.finish.draw(s.scene, c)
        return s.render.domElement
      }
      // Test the object under the cursor after all static pieces have been merged.
      const ray = new (await import('/node_modules/three/build/three.module.js')).Raycaster()
      const photos = []
      const thumb = document.createElement('canvas')
      const ctx = thumb.getContext('2d')
      const at = c.position.clone()
      for (const work of works) {
        s.showPicture(work)
        const frame = draw()
        const pixels =
          (frame.height * c.projectionMatrix.elements[5]) /
          (2 * c.position.clone().sub(work.center).dot(work.normal))
        const center = work.center.clone().project(c)
        const w = work.width * pixels,
          h = work.height * pixels
        const sx = (center.x + 1) * frame.width * 0.5 - w * 0.5,
          sy = (1 - center.y) * frame.height * 0.5 - h * 0.5
        thumb.height = 360
        thumb.width = Math.round((360 * w) / h)
        if (work.finish === 'round') {
          ctx.beginPath()
          ctx.arc(180, 180, 179, 0, Math.PI * 2)
          ctx.clip()
        }
        ctx.drawImage(frame, sx, sy, w, h, 0, 0, thumb.width, thumb.height)
        const blocked = []
        const lateral = V(0, 1, 0).cross(work.normal)
        for (const [a, b] of [
          [0, 0],
          [-0.27, 0.27],
          [0.27, 0.27],
          [-0.27, -0.27],
          [0.27, -0.27],
          [-0.465, 0],
          [0.465, 0],
          [0, 0.465],
          [0, -0.465],
        ]) {
          const point = work.center.clone().addScaledVector(lateral, a * work.paintWidth)
          point.y += b * work.paintHeight
          ray.set(c.position, point.clone().sub(c.position).normalize())
          ray.far = c.position.distanceTo(point) + 0.001
          const hit = ray
            .intersectObjects(s.scene.children, true)
            .find((h) => h.object.visible && !h.object.material?.transparent)
          if (!hit || identifyArt(hit, works) !== work)
            blocked.push([
              a,
              b,
              hit?.object.material?.name ?? 'missing',
              hit?.point.toArray().map((v) => v.toFixed(2)),
            ])
        }
        photos.push({
          title: work.title,
          house: home.name,
          room: work.room,
          key: work.plate + '-' + work.index,
          slot: work.slot,
          blocked,
          aspect: w / h,
          src: thumb.toDataURL(),
        })
      }
      s.leavePicture()
      if (at.distanceTo(c.position) > 1e-6) throw Error('return camera')
      const view = (v) => {
        const [x, y, z, u, w, q, f] = v
        s.detail('展览', V(x, y, z), V(u, w, q), f)
        return draw().toDataURL('image/jpeg', 0.97)
      }
      const wide = view(cam)
      const tea = home.id === 'villa' ? view([10.562, 4.433, 1.406, 8.985, 4.541, 4.633, 51]) : null
      return { wide, tea, photos }
    }, cam)
    const { wide, tea, photos } = results
    images.push(wide)
    fs.writeFileSync('.test/art-' + house + '.jpg', Buffer.from(wide.split(',')[1], 'base64'))
    if (tea) fs.writeFileSync('.test/art-tea.jpg', Buffer.from(tea.split(',')[1], 'base64'))
    all.push(...photos)
    console.log(
      house,
      photos.length,
      photos.map((a) => a.title).join(' '),
      JSON.stringify(photos.filter((a) => a.blocked.length).map((a) => [a.slot, a.blocked])),
    )
  }
  const sheets = await page.evaluate(
    async ({ all, images }) => {
      const paint = async (src, ctx, x, y, w, h) => {
        const image = new Image()
        image.src = src
        await image.decode()
        ctx.drawImage(image, x, y, w, h)
      }
      const paper = (w, h) => {
        const c = document.createElement('canvas')
        c.width = w
        c.height = h
        const ctx = c.getContext('2d')
        ctx.fillStyle = '#f4eee2'
        ctx.fillRect(0, 0, w, h)
        return ctx
      }
      const table = paper(2256, 2748)
      const text = (str, x, y, size, bold = false, color = '#382c23', align = 'left') => {
        table.fillStyle = color
        table.font = (bold ? '600 ' : '') + size + 'px "Microsoft YaHei"'
        table.textAlign = align
        table.fillText(str, x, y)
      }
      text('四宅藏画', 62, 89, 46, true)
      text('家庭服务机器人仿真平台     /     31 幅室内实拍', 2192, 85, 24, false, '#866344', 'right')
      const groups = [
        [0, 6, '木色与花鸟'],
        [6, 10, '海岸蓝调'],
        [10, 15, '琴房与花园'],
        [15, 19, ''],
        [19, 24, '庭院与书廊'],
        [24, 31, ''],
      ]
      for (const [j, [start, end, label]] of groups.entries()) {
        const y = 137 + 432 * j
        table.fillStyle = label ? '#bba083' : '#e1d4c5'
        table.fillRect(label ? 64 : 294, y, label ? 2128 : 1898, 2)
        const row = all.slice(start, end)
        if (label) {
          text(row[0].house, 58, y + 166, 69, false, '#82562d')
          text(label, 66, y + 220, 26, true)
          text(all.filter((t) => t.house === row[0].house).length + ' 幅', 67, y + 267, 23, false, '#866344')
        }
        const gap = 52
        const sum = row.reduce((v, p) => v + p.aspect, 0)
        const high = Math.min(292, (1898 - gap * (row.length - 1)) / sum)
        const space = (1898 - high * sum) / (row.length - 1)
        let x = 294
        for (const shot of row) {
          const w = high * shot.aspect
          table.save()
          table.shadowColor = '#4d2d134d'
          table.shadowBlur = 13
          table.shadowOffsetY = 8
          await paint(shot.src, table, x, y + 180 - high * 0.5, w, high)
          table.restore()
          text(shot.title, x + w / 2, y + 360, 22, true, '#3d2d21', 'center')
          text(shot.room, x + w / 2, y + 395, 20, false, '#866344', 'center')
          x += w + space
        }
      }
      const wall = paper(1960, 1208)
      for (const [i, src] of images.entries()) {
        const x = 24 + (i % 2) * 968,
          y = 24 + Math.floor(i / 2) * 593
        await paint(src, wall, x, y, 944, 531)
        wall.fillStyle = '#453122'
        wall.font = '600 24px "Microsoft YaHei"'
        wall.fillText(
          ['Ⅰ     鹤影流金', 'Ⅱ     潮眼', 'Ⅲ     铜管、弦乐与打击乐', 'Ⅳ     书廊四季'][i],
          x,
          y + 569,
        )
      }
      const small = paper(1128, 1374)
      small.drawImage(table.canvas, 0, 0, 1128, 1374)
      return [table, wall, small].map((x) => x.canvas.toDataURL('image/jpeg', 0.96).split(',')[1])
    },
    { all, images },
  )
  for (const [i, key] of ['画作总览', '四宅挂画', '总览小样'].entries())
    fs.writeFileSync(
      (output && i < 2 ? '验收截图/' : '.test/') + key + '-2.2.jpg',
      Buffer.from(sheets[i], 'base64'),
    )
  assert.deepEqual(errors, [])
  assert.equal(all.length, 31)
  assert.equal(new Set(all.map((x) => x.title)).size, 31)
  assert.equal(new Set(all.map((x) => x.key)).size, 31)
  assert.equal(new Set(all.map((x) => x.src)).size, 31)
  assert.ok(
    all.every((x) => !x.blocked.length),
    'occluded art',
  )
} finally {
  await browser.close()
}
