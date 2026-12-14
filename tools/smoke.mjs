import { chromium } from 'playwright-core'
import fs from 'node:fs'
fs.mkdirSync('.test', { recursive: true })
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--disable-background-timer-throttling'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1060, height: 700 } })
  page.on('pageerror', (e) => console.log('ERR', e.stack))
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(m.type(), m.text().slice(0, 260))
  })
  page.setDefaultTimeout(45000)
  const jobs = process.argv.slice(2)
  const id = process.env.HOUSE_ID || 'court'
  if (!['court', 'garden', 'loft', 'villa'].includes(id)) throw Error('Unknown residence')
  for (const job of jobs.length ? jobs : ['water', 'meal', 'tidy']) {
    await page.goto((process.env.PREVIEW_ORIGIN || 'http://127.0.0.1:5173') + '/?test&house=' + id)
    await page.waitForFunction(() => window.ready)
    const result = await page.evaluate((job) => {
      const { stage, physics, vision, policy: p } = window.lab
      let trace = [],
        t = 0,
        last = '',
        asked = ''
      const vec = (v) => [v.x, v.y, v.z].map((n) => +n.toFixed(3))
      for (let i = 0; i < 36; i++) p.tick(1 / 60)
      const [jobName, option] = job.split('.')
      if (option === 'obstacle') {
        const b = stage.house.blocks.find((b) => b.name === '餐椅')
        physics.furniture(b, 0.25, -0.39)
      }
      if (option === 'moved') {
        const ob = physics.items.find((o) => o.key === jobName)
        physics.move(ob, ob.mesh.position.clone().set(-1.07, 0.78, -2.38))
      }
      p.start(jobName.split('+'))
      let moved = false
      const report = () => [
        Math.round(p.time * 10) / 10,
        p.node,
        p.detail,
        vec(p.bot.pos),
        vec(p.bot.palm),
        [...vision.seen].map(([k, h]) => [k, ...vec(h.p)]),
        physics.held?.key,
      ]
      for (; t < 18000 && p.busy; t++) {
        p.tick(1 / 60)
        stage.house.privacy.update(1 / 60, p.bot.pos)
        if (option === 'change' && !moved && p.detail.startsWith('伸手拿取')) {
          moved = true
          const ob = physics.items.find((o) => o.key === jobName)
          physics.move(ob, ob.mesh.position.clone().set(2.29, 0.47, -2.74))
        }
        if (p.detail !== last) {
          trace.push(report())
          last = p.detail
        }
        if (p.ask && p.ask.answer === undefined) {
          asked = p.ask.message
          if (asked.startsWith('桌上')) p.answer(option === 'all' ? p.ask.choices.length - 1 : 0)
          else break
        }
      }
      stage.render.render(stage.scene, stage.camera)
      return {
        job,
        ok: !p.busy && p.justFinished === '家务已完成',
        last: report(),
        trace,
        asked,
        frames: vision.frames,
        items: physics.items.map((o) => [o.key, ...vec(o.mesh.position)]),
      }
    }, job)
    const { trace, ...brief } = result
    fs.writeFileSync('.test/' + id + '-' + job + '.json', JSON.stringify(result, null, 1))
    console.log(
      JSON.stringify(brief.ok ? { job, ok: brief.ok, asked: brief.asked, seconds: brief.last[0] } : brief),
      trace.slice(-4).map((v) => v[2]),
    )
    if (!brief.ok) process.exitCode = 1
  }
} finally {
  await browser.close()
}
