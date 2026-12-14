import { chromium } from 'playwright-core'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const final = process.argv.includes('--final'),
  width = final ? 1600 : 880,
  height = (width * 9) / 16
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-swiftshader'] })
const errors = []
try {
  const page = await b.newPage({ viewport: { width, height } })
  page.setDefaultTimeout(120000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text().slice(0, 230))
  })
  let totals = [0, 0, 0, 0]
  for (const home of (process.env.HOMES || 'court,loft,garden,villa').split(',')) {
    await page.goto((process.env.TEST_ORIGIN || 'http://127.0.0.1:5173') + '/?test&house=' + home)
    await page.waitForFunction(() => window.ready)
    const results = await page.evaluate(
      async ({ home, width, height, photos }) => {
        const { stage: s, policy: p } = window.lab,
          h = s.house,
          { power, storage } = h
        const { Sandbox } = await import('/src/interaction.ts')
        const { V } = await import('/src/form.ts')
        const expect = (val, msg) => {
          if (!val) throw Error(msg)
        }
        const box = new Sandbox(
          p,
          () => {},
          () => {},
          () => {},
        )
        const blocked = [],
          shots = {},
          l = storage.leaves
        const ray = box.ray
        function front(eye, target) {
          ray.set(eye, target.clone().sub(eye).normalize())
          ray.far = eye.distanceTo(target) + 0.03
          return ray.intersectObjects(s.scene.children, true).find((hit) => {
            for (let n = hit.object; n; n = n.parent) if (!n.visible) return false
            return hit.object.userData.facades || !hit.object.material?.transparent
          })
        }
        for (const a of l) {
          const { eye } = storage.view(a.id)
          const hit = front(eye, a.center)
          if (!hit?.object.userData.facades || storage.hit(hit.point) !== a)
            blocked.push(a.name + a.id + ' ' + hit?.distance.toFixed(2))
          for (const offset of [-0.4, 0, 0.4]) {
            const side = V(a.normal.z, 0, -a.normal.x)
            const start = a.center
              .clone()
              .addScaledVector(side, a.width * offset)
              .addScaledVector(a.normal, 0.05)
            const distance = a.drawer
              ? a.travel
              : Math.sqrt(a.travel ** 2 - (a.width * (offset - a.side * 0.5)) ** 2)
            const obstacle = front(start, start.clone().addScaledVector(a.normal, distance - 0.061))
            if (obstacle) blocked.push(a.name + a.id + ' sweep ' + offset)
          }
          box.operate(a.id)
          storage.step(0.2)
          expect(a.fraction > 0 && a.fraction < 1 && a.inside.visible, a.name + ' refuses to open ' + a.id)
          storage.step(0.5)
          expect(a.drawer ? a.pivot.position.z > 0.1 : Math.abs(a.pivot.rotation.y) > 1.4, a.name + ' travel')
          box.operate(a.id)
          storage.step(0.65)
          expect(!a.fraction && !a.inside.visible && !a.pivot.visible, a.name + ' close')
        }
        box.operate(-1)
        h.devices.step(1)
        expect(h.devices.pulled && h.devices.drawer.position.z > -4.015, 'cutlery')
        box.operate(-2)
        h.devices.step(1)
        for (const c of power.circuits) {
          for (const part of [c.rocker, c.plug])
            if (part) {
              const pos = part.getWorldPosition(V())
              const hit = front(
                pos.clone().addScaledVector(V(0, 0, 1).transformDirection(part.matrixWorld), 0.407),
                pos,
              )
              let n = hit?.object
              while (n && n.userData.circuit !== c.name) n = n.parent
              if (!n) blocked.push(c.name + (part === c.plug ? '插头' : '开关'))
            }
          box.power(c.name)
          expect(c.on !== c.initial, c.name + ' switch')
          box.power(c.name)
          if (c.plug) {
            box.power(c.name, true)
            box.power(c.name)
            expect(!c.plugged && !c.on, c.name + ' unplug')
            box.power(c.name, true)
            expect(c.plugged && !c.on, c.name + ' restart')
            if (c.initial) box.power(c.name)
          }
        }
        power.all(false)
        expect(
          !h.devices.lamp.intensity && !h.devices.light.intensity && !h.devices.counter.intensity,
          'master',
        )
        power.all(true)
        box.power('咖啡机')
        h.care.setChild(true, false)
        power.step(s.camera.position, 1 / 60)
        expect(!power.circuits.find((c) => c.name === '咖啡机').on, 'child cut-off')
        const low = l.find((a) => a.center.y < 0.8)
        box.operate(low.id)
        box.power('电热水壶')
        box.power('电热水壶', true)
        expect(
          !low.open &&
            !power.circuits.find((c) => c.name === '电热水壶').on &&
            power.circuits.find((c) => c.name === '电热水壶').plugged,
          'child interlock',
        )
        h.care.setChild(false, false)
        box.operate(low.id)
        box.power('厨房灯')
        box.power('电视', true)
        const saved = box.snapshot()
        storage.restore([])
        power.all(true)
        box.power('电视', true)
        expect(
          box.restore(saved) &&
            low.fraction === 1 &&
            !h.devices.counter.intensity &&
            !power.circuits.find((c) => c.name === '电视').plugged,
          'restore',
        )
        const previous = JSON.parse(saved)
        for (const key of ['power', 'coldDrawers', 'openLeaves']) delete previous[key]
        expect(
          box.restore(JSON.stringify(previous)) && !low.fraction && power.circuits.every((c) => c.plugged),
          'legacy v4 defaults',
        )
        expect(box.restore(saved), 'restore after legacy v4')
        power.restore()
        p.start(['patrol'])
        expect(!low.open, 'automatic closure')
        for (let i = 0; i < 33; i++) p.tick(1 / 60)
        expect(!low.fraction, 'closure complete')
        p.stop()
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        function shot(name) {
          s.step(0.08, undefined, false, false)
          s.finish.draw(s.scene, s.camera)
          ctx.drawImage(s.render.domElement, 0, 0, width, height)
          shots[h.residence.name + '-' + name] = canvas.toDataURL('image/jpeg', 0.955).split(',')[1]
        }
        const fridge = h.refrigerator
        box.coldDrawer(1)
        expect(!fridge.drawers[1].open, 'closed door interlock')
        for (const [i, d] of fridge.drawers.entries()) {
          box.coldDrawer(i, true)
          fridge.advance(0.14)
          expect(d.open && d.amount > 0 && d.amount < 1, 'cold drawer ' + i)
          fridge.advance(0.5)
          expect(d.amount === 1, 'cold drawer travel')
          if (photos && home === 'court' && i === 0) shot('冷冻抽屉')
        }
        if (photos && home === 'court') shot('果蔬抽屉')
        s.scene.updateMatrixWorld(true)
        const local = fridge.interior.matrixWorld.clone().invert()
        let limit = Infinity
        const v = V()
        fridge.innerDoor.traverse((o) => {
          if (!o.isMesh) return
          const pos = o.geometry.getAttribute('position')
          for (let j = 0; j < pos.count; j++) {
            v.fromBufferAttribute(pos, j).applyMatrix4(o.matrixWorld).applyMatrix4(local)
            if (v.x < 0.476 && v.y <= 0.812) limit = Math.min(limit, v.z)
          }
        })
        const margin = limit - (fridge.drawers[2].model.position.z + 0.2)
        expect(Number.isFinite(margin) && margin > 0, 'egg bin intrusion ' + margin)
        p.setDoor(0)
        expect(
          fridge.drawers.slice(1).every((d) => !d.open && !d.amount),
          'retract before closing',
        )
        const savedCold = box.snapshot()
        box.operate(-2)
        fridge.advance(0.6)
        expect(
          !fridge.drawers[0].open && box.restore(savedCold) && fridge.drawers[0].amount === 1,
          'freezer save',
        )
        fridge.restore()
        if (photos) {
          if (home === 'court') {
            s.detail('布艺', V(3.088, 1.069, -2.837), V(3.951, 0.693, -3.91), 42)
            shot('沙发织物与滚边')
            s.detail('茶几', V(3.642, 0.81, -1.488), V(2.864, 0.361, -2.475), 42)
            shot('石材与木饰面')
            power.use('电热水壶')
            power.step(s.camera.position, 3)
            s.detail('水壶', V(-4.061, 1.256, -4.022), V(-3.781, 1.038, -4.688), 37)
            shot('插座与电热水壶')
            s.detail('书房', V(-4.76, 1.277, 3.902), V(-5.141, 1.01, 4.716), 43)
            shot('书桌电源')
            const a = l.filter((a) => a.name === '衣柜')
            a[0].open = a[1].open = true
            storage.step(1)
            const v = a[0].center.clone().lerp(a[1].center, 0.5)
            s.detail('衣柜', v.clone().add(V(0.36, 0.03, 2.266)), v, 65)
            shot('衣柜')
            storage.restore([])
            const k = l.filter((a) => a.name === '锅具柜')
            k[1].open = k[2].open = true
            storage.step(1)
            s.detail('橱柜', V(-5.389, 1.261, -3.184), V(-6.073, 0.447, -4.119), 47)
            shot('橱柜')
            storage.restore([])
          }
          if (home === 'garden') {
            const a = l.filter((a) => a.name === '茶室餐边柜')
            a[0].open = a[1].open = true
            storage.step(1)
            const v = a[1].center.clone()
            s.detail('餐边柜', v.clone().add(V(0.003, 0.364, 0.78)), v, 50)
            shot('餐边柜')
            storage.restore([])
          }
          if (home === 'villa') {
            const k = l.filter((a) => a.name === '玻璃酒柜')
            k[0].open = true
            storage.step(1)
            s.detail(
              '酒柜',
              k[0].center.clone().add(V(0.755, -0.23, 1.35)),
              k[0].center.clone().add(V(0.28, 0, 0)),
              62,
            )
            shot('玻璃酒柜')
            storage.restore([])
          }
          for (const m of s.mirrors) {
            m.view()
            const before = m.mirror.camera.matrixWorld.clone()
            shot(m.name)
            expect(!m.mirror.camera.matrixWorld.equals(before), m.name + ' missing reflection')
            // All vanities face +X. A change in eye position normal to the
            // glass must move the reflected eye by the same amount in -X.
            const virtual = m.mirror.camera.position.clone()
            s.camera.position.x += 0.096
            s.step(0.08, undefined, false, false)
            s.finish.draw(s.scene, s.camera)
            expect(Math.abs(virtual.x - m.mirror.camera.position.x - 0.096) < 1e-5, m.name + ' parallax')
            expect(
              Math.abs(s.camera.position.x + m.mirror.camera.position.x - 2 * m.center.x) < 1e-5,
              m.name + ' plane',
            )
            if (
              (home === 'villa' && m.name.startsWith('主')) ||
              (home === 'court' && m.name.startsWith('公'))
            ) {
              const c = m.center,
                original = p.bot.pos.clone(),
                angle = p.bot.root.rotation.y
              p.bot.pos.set(c.x + 0.876, 0, c.z - 0.158)
              p.bot.root.rotation.y = -Math.PI / 2
              p.bot.update(1)
              s.detail(
                m.name,
                c.clone().add(V(home === 'villa' ? 1.185 : 1.053, 0.027, 0.508)),
                c.clone().add(V(0, -0.14, 0)),
                57,
              )
              shot('机器人照镜')
              p.bot.pos.copy(original)
              p.bot.root.rotation.y = angle
            }
          }
        }
        return {
          counts: [
            l.length + 1 + fridge.drawers.length,
            power.circuits.length,
            power.circuits.filter((c) => c.plug).length,
            s.mirrors.length,
          ],
          clearance: Math.round(margin * 10000) / 10,
          blocked,
          shots,
        }
      },
      { home, width, height, photos: !process.argv.includes('--quick') },
    )
    for (const [name, data] of Object.entries(results.shots))
      fs.writeFileSync((final ? '验收截图/' : '.test/') + name + '-2.7.jpg', Buffer.from(data, 'base64'))
    console.log(home, results.counts, 'egg bin mm', results.clearance, 'occluded', results.blocked)
    if (results.blocked.length) errors.push(...results.blocked)
    totals = totals.map((v, i) => v + results.counts[i])
  }
  console.log('Cabinet leaves including cutlery, circuits, plugs, mirrors', totals)
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
