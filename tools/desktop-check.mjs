import { chromium } from 'playwright-core'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const final = process.argv.includes('--final')
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const width = final ? 1600 : 1280,
    height = (width * 9) / 16
  const page = await browser.newPage({ viewport: { width, height } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const homes = (process.env.HOMES || 'court,loft,garden,villa').split(',')
  for (const home of homes) {
    await page.goto('http://127.0.0.1:5173/?test&house=' + home)
    await page.waitForFunction(() => window.ready, null, { timeout: 120000 })
    const { heights, shots } = await page.evaluate(
      async ({ home, width, height }) => {
        const { stage: s, policy: p } = window.lab,
          h = s.house,
          d = h.desktop
        const { V } = await import('/src/form.ts')
        const { Sandbox } = await import('/src/interaction.ts')
        const { officeDX } = await import('/src/residence.ts')
        const ray = new Sandbox(
          p,
          () => {},
          () => {},
          () => {},
        ).ray
        const shots = {}
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        function shot(name) {
          s.step(0.033, p.target, false, false)
          s.finish.draw(s.scene, s.camera)
          if (home !== 'court') return
          ctx.drawImage(s.render.domElement, 0, 0, width, height)
          shots[name] = canvas.toDataURL('image/jpeg', 0.968).split(',')[1]
        }
        const expect = (ok, msg) => {
          if (!ok) throw Error(home + ' ' + msg)
        }
        const uv = (x, y) => ({ x: x / 1600, y: 1 - y / 900 })
        const click = (x, y, name) => {
          const at = uv(x, y)
          const got = d.label(at)
          expect(got === name, name + ' at ' + x + ',' + y + ' got ' + got)
          d.click(s, at)
        }
        const screen = () => d.screen.parent.visible
        const power = () => h.power.use('书房显示器')
        const plug = () => h.power.use('书房显示器', true)
        s.detail('书桌', V(officeDX - 4.8, 1.67, 3.14), V(-5.59 + officeDX, 1.105, 4.51), 41)
        shot('书桌布局')
        const heights = [4.65, 4.55, 4.45, 4.22].map((z) => {
          ray.set(V(-5.78 + officeDX, 0.96, z), V(0, -1, 0))
          ray.far = 0.3
          return +ray
            .intersectObjects(s.scene.children, true)
            .find((o) => o.object.visible)
            .point.y.toFixed(5)
        })
        expect(screen() && !d.at(s), 'screen initial state')
        d.click(s, uv(800, 420))
        expect(d.at(s), 'focus')
        function checkVision() {
          const v = window.lab.vision
          const centre = d.screen.getWorldPosition(V())
          expect(d.onGlass(centre) && !d.onGlass(centre.clone().add(V(0, 0, -0.01))), 'plane tolerance')
          for (const dx of [-0.21, 0.48, 1.29]) {
            v.clear()
            v.cam.position.copy(centre).add(V(dx, 0.11, -1.08))
            v.cam.lookAt(centre)
            v.cam.updateMatrixWorld()
            const seen = v.scan(p.time, true)
            for (const [k, a] of seen) {
              expect(
                Math.abs(a.p.z - centre.z) > 0.005 || Math.abs(a.p.x - centre.x) > 0.49 || a.p.y < 1,
                'false screen detection ' + k,
              )
            }
            expect(
              [...v.occupancy.values()].some(
                (m) => Math.abs(m.z - centre.z) < 0.06 && Math.abs(m.x - centre.x) < 0.45,
              ),
              'lost obstacle',
            )
          }
        }
        shot('Windows11')
        checkVision()
        click(605, 864, '开始')
        shot('开始菜单')
        checkVision()
        click(1075, 775, '关闭显示器')
        expect(!screen(), 'power down')
        power()
        expect(screen(), 'restart')
        plug()
        power()
        expect(!screen(), 'unplugged')
        plug()
        expect(!screen(), 'still off')
        power()
        expect(screen(), 'plugged and on')
        click(605, 864, '开始')
        click(1028, 330, '计算器')
        // Read what the calculator actually paints on the screen.
        const surface = d.screen.material.map.image.getContext('2d')
        const drawText = surface.fillText
        let result = ''
        surface.fillText = function (text, ...args) {
          if (this.font.includes('49px')) result = text
          return drawText.call(this, text, ...args)
        }
        click(744, 586, '2')
        click(953, 501, '+')
        click(847, 586, '3')
        click(955, 586, '=')
        surface.fillText = drawText
        expect(result === '5', 'calculator painted ' + result)
        click(941, 133, '最大化')
        click(1460, 51, '还原')
        click(876, 133, '最小化')
        click(865, 866, '计算器')
        click(1000, 133, '关闭')
        click(670, 866, '文件资源管理器')
        click(644, 345, '此电脑')
        click(640, 344, '照片')
        click(1266, 134, '关闭')
        click(800, 866, '记事本')
        click(1266, 134, '关闭')
        click(995, 866, '设置')
        click(1111, 395, '切换背景')
        click(1111, 510, '时钟秒数')
        checkVision()
        click(1266, 134, '关闭')
        click(1533, 860, '时钟')
        click(1591, 860, '显示桌面')
        click(63, 186, '回收站')
        return { heights, shots }
      },
      { home, width, height },
    )
    console.log(home, heights, 'desktop, launcher, calculator, windows, power OK')
    assert.deepEqual(heights, [0.815, 0.79, 0.796, 0.832])
    for (const [name, data] of Object.entries(shots))
      fs.writeFileSync(
        (final ? '验收截图/' : '.test/') + 'Ⅰ-' + name + '-2.8.jpg',
        Buffer.from(data, 'base64'),
      )
  }
  if (homes.includes('court')) {
    await page.goto('http://127.0.0.1:5173/?house=court')
    await page.waitForFunction(() => window.ready, null, { timeout: 120000 })
    await page.keyboard.press('p')
    await page.waitForFunction(() => document.querySelector('#app').classList.contains('pc-view'))
    const mouseClick = async (x, y) => {
      const pt = await page.evaluate(
        ([x, y]) => {
          const s = window.lab.stage,
            c = s.camera
          c.updateMatrixWorld()
          const v = s.house.desktop.screen
            .localToWorld(c.position.clone().set((x / 1600 - 0.5) * 0.96, (0.5 - y / 900) * 0.54, 0))
            .project(c)
          return [((v.x + 1) * innerWidth) / 2, ((1 - v.y) * innerHeight) / 2]
        },
        [x, y],
      )
      await page.mouse.click(pt[0], pt[1])
    }
    await mouseClick(605, 866)
    await page.waitForFunction(
      () => window.lab.stage.house.desktop.label({ x: 1075 / 1600, y: 1 - 775 / 900 }) === '关闭显示器',
    )
    await page.screenshot({ path: '.test/pc-live.jpg', quality: 94 })
    await mouseClick(1075, 775)
    await page.waitForFunction(() => !window.lab.stage.house.desktop.screen.parent.visible)
    await mouseClick(800, 450)
    await page.waitForFunction(() => window.lab.stage.house.desktop.screen.parent.visible)
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => document.querySelector('#roomName').innerText === '书房')
    await page.keyboard.press('j')
    await page.locator('[aria-label="查看书房显示器"]').click()
    await page.waitForFunction(() => document.querySelector('#app').classList.contains('pc-view'))
    await page.locator('#pcView').click()
    await page.waitForFunction(() => !document.querySelector('#app').classList.contains('pc-view'))
    console.log('keyboard, click-through 3D, on/off, J controls OK')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
