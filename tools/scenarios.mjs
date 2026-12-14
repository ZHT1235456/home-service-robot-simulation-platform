import { chromium } from 'playwright-core'
import fs from 'node:fs'
fs.mkdirSync('.test', { recursive: true })
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--disable-background-timer-throttling'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 640 } })
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.stack)
  })
  page.setDefaultTimeout(50000)
  const url = process.env.TEST_URL || 'http://127.0.0.1:5173/?test'
  await page.goto(url)
  await page.waitForFunction(() => window.ready)
  const residence = await page.evaluate(() => {
    const { house } = window.lab.stage
    const x = (name) => house.blocks.find((b) => b.name === name).x
    return {
      id: house.residence.id,
      l: x('茶几') - 2.648,
      dining: x('餐桌') + 1.37,
      tv: x('电视柜') - 4.829,
      desk: x('书桌') + 5.323,
    }
  })
  console.log(residence)
  await page.evaluate(async () => {
    window.parseCommand = (await import('/src/intent.ts')).interpret
  })
  const runs = []
  for (let i = Number(process.env.FROM || 0); i < Number(process.env.COUNT || 20); i++)
    for (const task of process.argv.length > 2 ? process.argv.slice(2) : ['water', 'meal', 'tidy']) {
      const result = await page.evaluate(
        ([task, i, config]) => {
          const { stage, physics, vision, policy: p } = window.lab
          const vec = (v) => [v.x, v.y, v.z].map((n) => +n.toFixed(3))
          if (!window.base)
            window.base = {
              items: physics.items.map((ob) => ob.mesh.position.clone()),
              furniture: stage.house.blocks.map((b) => [b.x, b.z]),
            }
          const home = window.base
          p.stop()
          p.setDoor(0)
          vision.clear()
          vision.memory.clear()
          p.stains.visible = true
          p.stains.scale.setScalar(1)
          p.bot.pos.set(
            (config.id === 'garden' ? 0.377 : 4.005 + config.l) + 0.1 * Math.sin(i * 0.85),
            0,
            (config.id === 'garden' ? -1.46 : -1.811) + 0.32 * Math.cos(i * 1.5),
          )
          p.bot.root.rotation.y = -0.58
          stage.setLight(i % 3)
          stage.house.blocks.forEach((b, j) => {
            if (b.move) physics.furniture(b, ...home.furniture[j])
          })
          const chair = stage.house.blocks.find((b) => b.name === '餐椅')
          if (i % 3 !== 0)
            physics.furniture(chair, (i % 6) * 0.22 - 0.68 + config.dining, -0.42 + (i % 4) * 0.27)
          const phase = i * 1.785
          physics.items.forEach((ob, j) => {
            const pt = home.items[j].clone()
            if (ob.key === 'water') {
              const dx = 0.044 * Math.sin(phase),
                dz = 0.117 * Math.cos(phase)
              const rotated = window.lab.stage.house.residence.id === 'villa'
              pt.x += rotated ? dz : dx
              pt.z += rotated ? -dx : dz
            } else if (ob.key === 'plate') {
              pt.x += 0.156 * Math.sin(phase)
              pt.z += 0.083 * Math.cos(phase)
            } else if (['book', 'toy', 'remote'].includes(ob.key)) {
              pt.x += 0.089 * Math.sin(phase + j)
              pt.z += 0.092 * Math.cos(phase + j)
            }
            physics.move(ob, pt)
          })
          for (let j = 0; j < 40; j++) p.tick(1 / 60)
          const targets = {
            water: [[-4.722, 0.79, 4.261]],
            meal: [[-4.511, 0.814, -4.507]],
            tidy: [
              [4.194, 0.555, 0.673],
              [-6.623 + config.desk, 0.8645, 2.795],
              [5.352, 0.555, 0.683],
            ],
          }
          targets.water[0][0] += config.desk
          for (const j of [0, 2]) targets.tidy[j][0] += config.tv
          // Exercise the language entry point as well as the skill graph. Keep the
          // expected target positions above independent of the production planner.
          const prompts = {
            water: ['给我送水到书房', '从冰箱拿一瓶水送到书房', '口渴了，拿瓶水', '帮我拿瓶饮用水'],
            meal: ['饭后收拾餐桌', '整理餐桌', '收空盘擦桌子', '餐盘收一下'],
            tidy: ['收拾一下客厅', '客厅收纳', '整理茶几', '把客厅里的三样都整理好'],
          }
          const text = prompts[task][i % 4]
          const cup = task === 'water' && i % 4 === 0
          if (cup) targets.water[0] = [-4.483 + config.desk, 0.79, 4.263]
          physics.cup.set()
          const parsed = window.parseCommand(text)
          if (parsed.tasks.join() !== (cup ? 'pureDesk' : task) || parsed.confirm)
            return { i, task, text, ok: false, parsed }
          p.start(parsed.tasks)
          const n = vision.frames
          const positions = []
          let ask = '',
            reason = ''
          for (let step = 0; step < 10500 && p.busy; step++) {
            p.tick(1 / 60)
            if (p.detail !== positions.at(-1)?.[0])
              positions.push([p.detail, ...vec(p.bot.pos), vision.occupancy.size])
            if (p.ask && p.ask.answer === undefined) {
              ask = p.ask.message
              if (ask.startsWith('桌上')) p.answer(0)
              else {
                reason = ask
                break
              }
            }
          }
          const keys = { water: [cup ? 'mug' : 'water'], meal: ['plate'], tidy: ['remote', 'book', 'toy'] }[
            task
          ]
          const err = keys.map((k, j) =>
            physics.items
              .find((ob) => ob.key === k)
              .mesh.position.distanceTo(p.bot.pos.clone().set(...targets[task][j])),
          )
          const untouched = physics.items
            .filter((ob) => ['file', 'coffee'].includes(ob.key))
            .every((ob) => ob.mesh.position.distanceTo(home.items[physics.items.indexOf(ob)]) < 0.018)
          const ok =
            !p.busy &&
            p.justFinished === '家务已完成' &&
            err.every((v) => v < 0.075) &&
            keys.every((k) => physics.supported(k)) &&
            untouched &&
            (task !== 'meal' || (ask.includes('咖啡') && ask.includes('文件') && !p.stains.visible)) &&
            (!cup ||
              (physics.cup.flavor === 'pure' &&
                physics.cup.ml === 400 &&
                p.history.some((a) => a.includes('接取')) &&
                !p.history.some((a) => a.includes('冰箱')))) &&
            (task !== 'water' || p.door === 0)
          return {
            i,
            task,
            text,
            ok,
            frames: vision.frames - n,
            err: err.map((x) => +x.toFixed(3)),
            reason,
            detours: p.history.filter((t) => t.includes('障碍')).length,
            ...(!ok
              ? {
                  end: vec(p.bot.pos),
                  node: p.node,
                  tail: p.history.slice(-9),
                  positions,
                  handGap: +p.bot.palm.distanceTo(p.bot.focus).toFixed(4),
                  observed: [...vision.seen].map(([k, h]) => [k, vec(h.p)]),
                }
              : {}),
          }
        },
        [task, i, residence],
      )
      runs.push(result)
      fs.writeFileSync('.test/scenarios-' + residence.id + '.json', JSON.stringify(runs, null, 1))
      if (!result.ok) console.log(result)
      if (runs.length % 6 === 0) console.log('cases', runs.length, 'passed', runs.filter((r) => r.ok).length)
    }
  if (errors.length || !runs.length || runs.some((r) => !r.ok)) process.exitCode = 1
} finally {
  await browser.close()
}
