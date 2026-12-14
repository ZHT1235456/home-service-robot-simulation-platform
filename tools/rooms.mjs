// Record the live renderer in all four residence configurations.
import fs from 'node:fs'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const final = process.argv.includes('--final')
const path = final ? '验收截图/' : '.test/'
const w = final ? 1440 : 832,
  h = final ? 810 : 468
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
const homes = ['court', 'loft', 'garden', 'villa']
const errors = []
const names = ['客厅', '餐厅', '厨房', '绿植']
const numbers = ['Ⅰ', 'Ⅱ', 'Ⅲ', 'Ⅳ']
const captions = {
  客厅: ['木作横厅', '弧形沙发与临窗长凳', '客厅与餐厅分居采光庭两侧', '沙发朝向壁炉与泳池'],
  餐厅: ['长虹玻璃旁的餐桌', '纵向餐厨与临窗卡座', '枫树与钢琴之间的餐厅', '岛台旁的长餐桌'],
  厨房: ['半开放厨房', '双排橱柜与独立烤箱', '带展示柜的玻璃隔断', '石材岛台与线形吊灯'],
  绿植: ['琴叶榕', '天堂鸟', '红枫与蕨类', '橄榄树'],
}
const sheets = Object.fromEntries(names.map((n) => [n, []]))
fs.mkdirSync(path, { recursive: true })
async function contactSheet(page, room) {
  const data = await page.evaluate(
    async ({ room, photos, numbers, captions }) => {
      const tile = 1152,
        h = 648,
        gap = 34,
        margin = 48,
        head = 118,
        foot = 76
      const c = document.createElement('canvas')
      c.width = margin * 2 + 2 * tile + gap
      c.height = head + 2 * (h + foot) + gap + 18
      const g = c.getContext('2d')
      g.fillStyle = '#f7f4ed'
      g.fillRect(0, 0, c.width, c.height)
      const label = (text, x, y, size, color, weight = 400, align = 'left') => {
        g.font = weight + ' ' + size + 'px "Microsoft YaHei",sans-serif'
        g.textAlign = align
        g.fillStyle = color
        g.fillText(text, x, y)
      }
      label(room === '绿植' ? '四宅植物近景' : '四套住宅的' + room, margin, 77, 43, '#302b24', 600)
      label('家庭服务机器人仿真平台   /   2.5.0', c.width - margin, 73, 25, '#7f6c55', 400, 'right')
      for (const [i, src] of photos.entries()) {
        const img = new Image()
        img.src = 'data:image/jpeg;base64,' + src
        await img.decode()
        const x = margin + (i % 2) * (tile + gap),
          y = head + Math.floor(i / 2) * (h + foot + gap)
        g.drawImage(img, x, y, tile, h)
        const bottom = y + h
        label(numbers[i], x + 5, bottom + 50, 31, '#855e36', 600, 'left')
        g.fillStyle = '#ba9974'
        g.fillRect(x + 55, bottom + 24, 2, 31)
        label(captions[i], x + 80, bottom + 50, 30, '#393129', 500)
        label([140, 124, 168, 310][i] + ' ㎡', x + tile - 3, bottom + 48, 25, '#785f46', 400, 'right')
      }
      return c.toDataURL('image/jpeg', 0.956).split(',')[1]
    },
    { room, photos: sheets[room], numbers, captions: captions[room] },
  )
  fs.writeFileSync(path + '四宅' + room + '-2.5.jpg', Buffer.from(data, 'base64'))
}
try {
  const page = await browser.newPage({ viewport: { width: w, height: h } })
  page.on('pageerror', (e) => errors.push(String(e)))
  page.setDefaultTimeout(90000)
  for (const [index, home] of homes.entries()) {
    await page.goto((process.env.TEST_ORIGIN || 'http://127.0.0.1:5173') + '/?test&house=' + home)
    await page.waitForFunction(() => window.ready)
    const imgs = await page.evaluate(
      async ({ w, h }) => {
        const { stage: s, policy: p } = window.lab
        const { viewList } = await import('/src/house.ts')
        const c = document.createElement('canvas')
        c.width = w
        c.height = h
        const draw = c.getContext('2d')
        for (let i = 0; i < 45; i++) p.tick(1 / 60)
        const images = []
        for (let j = 0; j < 4; j++) {
          const k = j === 3 ? viewList.findIndex((v) => v[0] === '绿植') : j
          if (k < 0) throw new Error('绿植视角缺失')
          s.jump(k)
          s.resize()
          s.step(0.1, undefined, false, false)
          s.finish.draw(s.scene, s.camera)
          draw.drawImage(s.render.domElement, 0, 0, w, h)
          images.push({
            data: c.toDataURL('image/jpeg', 0.94).split(',')[1],
            view: viewList[k][0],
          })
        }
        return images
      },
      { w, h },
    )
    assert.equal(imgs.length, 4)
    for (const [i, r] of imgs.entries()) {
      assert.ok(r.data.length > 8000)
      if (final) sheets[names[i]].push(r.data)
      fs.writeFileSync(path + numbers[index] + '-' + names[i] + '-2.5.jpg', Buffer.from(r.data, 'base64'))
    }
    console.log(
      home,
      imgs.map((i) => i.view),
    )
  }
  if (final) for (const name of names) await contactSheet(page, name)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
