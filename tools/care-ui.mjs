import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import fs from 'node:fs'
fs.mkdirSync('.test', { recursive: true })
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 870 } })
  p.setDefaultTimeout(18000)
  const errors = []
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message)
  })
  p.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(m.text())
      console.error(m.text().slice(0, 220))
    }
  })
  await p.addInitScript(() => localStorage.setItem('oriel.residence', 'villa'))
  await p.goto('http://127.0.0.1:5173/')
  const ready = () => p.waitForFunction(() => window.ready)
  await ready()
  const key = (k) => p.keyboard.press(k)
  const act = (a) => p.locator('[data-do="' + a + '"]').click()
  const snap = async (name) => {
    await p.waitForTimeout(500)
    await p.screenshot({ path: '.test/care-' + name + '.png' })
  }
  const cmd = async (text) => {
    await key('Enter')
    await p.fill('#command', text)
    await p.locator('#send').click()
  }
  const state = () =>
    p.evaluate(() => {
      const { policy: p, stage: s } = window.lab,
        c = p.family
      return {
        child: c.protected,
        hold: c.hold,
        water: c.level,
        alert: c.handoff,
        busy: p.busy,
        x: p.bot.pos.x,
        z: p.bot.pos.z,
        pouring: c.pouring,
        bath: c.bath.flow.depth,
        fill: c.bath.flow.filling,
        draining: c.bath.flow.draining,
        lit: c.lit,
        open: c.routeOpen,
        title: s.detailName,
      }
    })
  await key('6')
  await act('family-pet')
  await snap('pet')
  assert.equal((await state()).title, '柯基生活区')
  assert.match(await p.locator('#panel').innerText(), /4\.61 L/)
  for (const [action, title] of [
    ['bed', '柯基软窝'],
    ['bowl', '柯基水碗'],
    ['visit', '柯基生活区'],
  ]) {
    await act('family-' + action)
    assert.equal((await state()).title, title)
    await snap('dog-' + action)
    await key('6')
  }
  await act('family-low')
  await act('family-run-pet')
  await act('rate')
  await act('rate')
  await key('x')
  const before = await state()
  assert.equal(before.hold, '手动停机')
  await key('Space')
  await p.waitForTimeout(500)
  const after = await state()
  assert.equal(after.x, before.x)
  assert.equal(after.z, before.z)
  await act('family-clear')
  await p.waitForFunction(() => window.lab.policy.family.pouring)
  await p.screenshot({ path: '.test/care-pour.png' })
  await p.waitForFunction(() => !window.lab.policy.busy)
  assert.ok((await state()).water >= 0.9)
  console.log('Corgi dispenser, stop and resume OK')
  await key('5')
  await p.locator('#toast').waitFor({ state: 'hidden' })
  await p.locator('#bath-fill').click()
  await key('6')
  await act('family-child')
  await act('family-on')
  let s = await state()
  assert.ok(!s.fill && s.draining && s.child)
  await snap('child')
  await key('Escape')
  await p.waitForSelector('#bathBar:visible')
  assert.ok(await p.locator('#bath-fill').isDisabled())
  const blocked = await p.evaluate(() => {
    const { stage: s, ui } = window.lab,
      c = s.house.care
    c.devices.toggle('厨柜抽屉')
    const ok = ['reset', 'fill', 'ball', 'stop'].every((k) => c.bath.control(k) === false)
    return { ok, open: c.devices.pulled }
  })
  assert.deepEqual(blocked, { ok: true, open: false })
  await cmd('打开浴缸龙头放水')
  assert.ok(!(await state()).fill)
  await p.waitForFunction(() => window.lab.stage.house.tub.flow.depth === 0)
  await p.reload()
  await ready()
  assert.ok((await state()).child)
  await key('6')
  await act('family-pool')
  await snap('pool')
  await key('6')
  await act('family-unlock')
  assert.ok((await state()).child)
  await act('family-off')
  assert.ok(!(await state()).child)
  console.log('Child locks, typed instructions, empty cutoff, reload and adult confirmation OK')
  await cmd('奶奶想喝点水')
  assert.ok(!(await state()).busy)
  assert.ok((await p.locator('#panel').innerText()).includes('家人'))
  await key('Escape')
  await cmd('给狗加水')
  await p.waitForSelector('[data-do=accept]')
  assert.match(await p.locator('#card').innerText(), /柯基饮水/)
  await act('decline')
  await key('6')
  await act('family-elder')
  await act('family-run-night')
  await p.waitForFunction(() => !window.lab.policy.busy)
  assert.ok((await state()).lit && (await state()).open)
  await key('6')
  await act('family-viewnight')
  await snap('night')
  await cmd('关闭引导灯')
  assert.ok(!(await state()).lit)
  await key('6')
  await act('family-run-night')
  await p.waitForFunction(() => !window.lab.policy.busy)
  assert.ok((await state()).lit)
  await key('6')
  await p.locator('#toast').waitFor({ state: 'hidden' })
  await snap('elder')
  await act('family-run-checkin')
  await act('rate')
  await act('rate')
  await p.waitForSelector('[data-do=answer-1]', { timeout: 45000 })
  await snap('greeting')
  await act('answer-1')
  await p.waitForFunction(() => window.lab.policy.family.handoff)
  await p.reload()
  await ready()
  assert.ok((await state()).alert)
  await act('drinks')
  await act('run-water')
  assert.ok(!(await state()).busy)
  await act('family-ack')
  await key('6')
  await act('family-near')
  assert.equal((await state()).hold, '儿童靠近')
  await act('family-clear')
  await key('6')
  await act('family-pet')
  await act('family-pet-near')
  assert.equal((await state()).hold, '宠物靠近')
  await act('family-clear')
  assert.ok(!(await state()).alert)
  const previous = await p.evaluate(() => {
    const { stage, physics } = window.lab
    const c = stage.house.care
    c.setLight(true)
    const seat = physics.blocks.find((o) => o.name === '餐椅')
    const point = [seat.x, seat.z]
    physics.furniture(seat, -2.81, 1.04)
    return point
  })
  await p.waitForFunction(() => document.getElementById('careAlert').textContent.includes('起夜通道可能受阻'))
  assert.equal((await state()).open, false)
  await p.evaluate((pos) => {
    const { physics } = window.lab
    const seat = physics.blocks.find((o) => o.name === '餐椅')
    physics.furniture(seat, ...pos)
  }, previous)
  await p.waitForFunction(
    () => window.lab.policy.family.routeOpen && !document.getElementById('careAlert').textContent.trim(),
  )
  console.log('Night route, real chair obstruction, greeting, handoff persistence and clearance OK')
  for (const [width, height] of [
    [1366, 768],
    [1024, 768],
    [800, 600],
    [730, 540],
    [600, 540],
  ]) {
    await p.setViewportSize({ width, height })
    await key('6')
    await p.waitForSelector('.panel.family')
    const fit = await p.evaluate(() => {
      const get = (s) => document.querySelector(s).getBoundingClientRect()
      const a = get('.brand'),
        b = get('.switcher'),
        c = get('.bar'),
        q = get('.panel.family')
      return {
        width: innerWidth,
        gap: b.x - a.right,
        end: c.x - b.right,
        bottom: innerHeight - q.bottom,
        scroll: q.width,
      }
    })
    assert.ok(fit.gap >= 0 && fit.end >= 0 && fit.bottom >= 0, JSON.stringify(fit))
    await key('Escape')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
