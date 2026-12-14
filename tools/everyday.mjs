// Full command-to-motion checks. Use a fresh loopback Vite server and a temporary
// Chromium profile so no real household save or remote model is involved.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const version = JSON.parse(fs.readFileSync('package.json', 'utf8')).version
const server = await createServer({
  logLevel: 'error',
  cacheDir: '.test/vite-everyday',
  optimizeDeps: { entries: ['index.html'] },
  server: { host: '127.0.0.1', port: 0, strictPort: false, watch: null, hmr: false, open: false },
})
const homes = { court: 'Ⅰ', loft: 'Ⅱ', garden: 'Ⅲ', villa: 'Ⅳ' }
const errors = [],
  results = []
let browser
try {
  await server.listen()
  browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader'],
  })
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(120000)
  for (const id of Object.keys(homes)) {
    await page.goto(server.resolvedUrls.local[0] + '?test&house=' + id)
    await page.waitForFunction(() => window.ready)
    const report = await page.evaluate(async (id) => {
      const { stage, policy: p, physics: q } = window.lab
      const { everydayCases, compareResponses } = await import('/tools/everyday-cases.mjs')
      const { interpret } = await import('/src/intent.ts')
      const { locate } = await import('/src/house.ts')
      const { Sandbox } = await import('/src/interaction.ts')
      const rows = everydayCases(id)
      for (const model of [false, true]) {
        const errors = compareResponses(interpret, rows, model)
        if (errors.length) throw Error(JSON.stringify({ id, model, errors }))
      }
      const bot = p.bot,
        box = new Sandbox(
          p,
          () => {},
          () => {},
          () => {},
        )
      const ticks = (n = 1) => {
        for (let i = 0; i < n; i++) p.tick(1 / 60)
      }
      ticks(60)
      const results = [],
        furn = (name) => q.blocks.find((b) => b.name === name)
      const gaps = (a, b) =>
        Math.hypot(Math.max(0, Math.abs(a.x - b.x) - b.w / 2), Math.max(0, Math.abs(a.z - b.z) - b.d / 2))
      const check = (bool, why) => {
        if (!bool) throw Error(JSON.stringify([id, why, p.justFinished, p.ask, p.history.slice(-7), bot.pos]))
      }
      const state = () => {
        const { bot, yaw, items, lift, mugYaw, cupYaw, ...rest } = JSON.parse(box.snapshot())
        return JSON.stringify(rest)
      }
      const wait = (text, room, near = '', same = false) => {
        const plan = interpret(text)
        check(plan.tasks.length === 1 && !plan.confirm && plan.tasks[0].startsWith('wait'), 'intent ' + text)
        const before = state(),
          items = q.items.map((o) => o.mesh.position.clone())
        const last = bot.pos.clone(),
          start = last.clone()
        let moved = 0,
          steps = 0,
          paused = false,
          worst = 0
        const inspect = () => {
          check(!q.held && !p.subject && !p.pad.visible && !bot.grip && !bot.reach, 'unexpected hand use')
          const delta = bot.pos.distanceTo(last)
          check(delta < 0.04, 'jump ' + delta)
          moved += delta
          last.copy(bot.pos)
          q.items.forEach((o, i) => {
            worst = Math.max(worst, items[i].distanceTo(o.mesh.position))
          })
          check(worst < 0.003, 'prop changed ' + worst)
          if (!stage.house.lift?.active && bot.pos.y === 0)
            check(!q.blocks.some((b) => gaps(bot.pos, b) < 0.299), 'base crossed a solid')
        }
        p.start(plan.tasks)
        while (p.busy && steps++ < 8500) {
          ticks()
          check(!p.ask, 'unexpected prompt ' + text)
          inspect()
          if (!paused && p.drive && moved > 0.4) {
            p.paused = true
            ticks(60)
            check(last.equals(bot.pos), 'pause')
            p.paused = false
            paused = true
          }
        }
        check(!p.busy && p.doneCount === 1 && p.justFinished.startsWith('我在'), 'completion ' + text)
        const landed = bot.pos.clone()
        check(locate(landed).replace('挑空客厅', '客厅') === room, 'wrong room ' + text)
        if (near) check(gaps(landed, furn(near)) < 1.42, 'too far from ' + near)
        if (same) check(start.equals(landed) && moved === 0, 'moved on repeated command')
        if (!same && room === '客厅' && !near) check(gaps(landed, furn('茶几')) < 1.95, 'near lounge')
        for (let i = 0; i < 600; i++) {
          ticks()
          inspect()
          check(landed.equals(bot.pos) && !p.busy, 'did not stay')
        }
        check(state() === before, 'other household state changed')
        results.push({
          text,
          room,
          steps,
          meters: +moved.toFixed(3),
          maxMM: +(worst * 1000).toFixed(3),
          xz: [landed.x, landed.z].map((x) => +x.toFixed(3)),
        })
      }
      wait('麻烦你来书房等我', '书房')
      wait('我想让他去客厅呆着', '客厅')
      wait('就在客厅别动', '客厅', '', true)
      wait('你在这等我一下', '客厅', '', true)
      wait('去厨房，什么也不用做', '厨房')
      wait('你先去客厅待着吧', '客厅')
      wait('去玄关等我回来', '玄关')
      wait('停在沙发旁边', '客厅', '沙发')
      wait('先来餐厅等我', '餐厅', '餐桌')
      wait('你到茶几边等一下', '客厅', '茶几')
      wait('去主卧待命', '主卧')
      wait('到书房书桌旁边站好', '书房', '书桌')
      for (const room of { court: ['次卧'], loft: [], garden: ['儿童房', '长辈房'], villa: ['客卧'] }[id])
        wait('去' + room + '等我', room)
      // Stop in transit, leave idle for a while, then accept a fresh request.
      p.start(interpret('去客厅呆着').tasks)
      for (let i = 0; i < 600 && !p.drive; i++) ticks()
      check(p.drive, 'expected a drive')
      ticks(10)
      p.stop()
      const halted = bot.pos.clone()
      ticks(120)
      check(!p.busy && halted.equals(bot.pos) && !q.held, 'cancel')
      // Block the previously measured parking spot with an actual movable chair.
      const [x, z] = results[1].xz,
        chair = furn('餐椅'),
        old = [chair.x, chair.z]
      q.furniture(chair, x, z)
      wait('去客厅，别碰茶几上的书', '客厅')
      check(gaps(bot.pos, chair) > 0.34, 'stopped inside chair')
      q.furniture(chair, ...old)
      const save = box.snapshot(),
        at = bot.pos.clone()
      wait('到厨房等着', '厨房')
      check(box.restore(save), 'restore')
      ticks(120)
      check(at.distanceTo(bot.pos) < 0.001 && !p.busy, 'restored waiting position')
      // A real new job must still work on the same robot after waiting.
      const order = interpret('把书放到书架上，再去客厅等我')
      check(order.confirm && order.tasks.join() === 'bookShelf,waitLounge', 'book, then wait')
      p.start(order.tasks)
      let held = false
      for (let i = 0; i < 9500 && p.busy; i++) {
        ticks()
        check(!p.ask && (!q.held || q.held.key === 'book'), 'unexpected pick')
        held ||= !!q.held
      }
      ticks(90)
      check(
        !p.busy &&
          held &&
          p.doneCount === 2 &&
          q.supported('book', '书架') &&
          p.justFinished === '我在客厅等你',
        'next job',
      )
      if (id === 'villa') {
        p.start(['upstairs'])
        for (let i = 0; i < 9200 && p.busy && !p.ask; i++) ticks()
        check(!p.busy && bot.pos.y > 2, 'upper floor')
        wait('原地等我', '二层茶室', '', true)
        wait('回到客厅等我', '客厅')
        check(bot.pos.y === 0, 'return downstairs')
      }
      return { id, rows, results }
    }, id)
    results.push(report)
    console.log(
      id,
      report.rows.length,
      'x 2 language,',
      report.results.length,
      'waits, cancel, restore and book then wait OK',
    )
  }
  assert.deepEqual(errors, [])
  fs.mkdirSync('.test', { recursive: true })
  fs.writeFileSync('.test/everyday.json', JSON.stringify({ version, results }, null, 2))
  const total = results.reduce((n, r) => n + 2 * r.rows.length, 0),
    moves = results.flatMap((r) => r.results)
  const message = [
    '# 日常口语和等候测试 · ' + version,
    '',
    '四套住宅在本地规则和本地小模型下完成 ' +
      total +
      ' 次指令检查，另有 ' +
      moves.length +
      ' 次实际等候测试。下表的行走距离来自仿真底盘逐步位移，物品偏移取八件物品中最大的三维位移。',
    '',
    '每次到位后继续仿真 10 秒，检查没有自行走开、开始家务或抓取物品。每户还测了途中取消、把餐椅移到原停靠点、读档恢复、等候后接收新指令并把书送上书架再回客厅。Ⅳ 另测在二楼原地等候和乘梯返回客厅。',
    '',
    '| 住宅 | 指令 | 实际区域 | 行走距离（米） | 落点 X、Z（米） | 物品偏移（毫米） |',
    '| --- | --- | --- | ---: | --- | ---: |',
    ...results.flatMap((r) =>
      r.results.map(
        (t) => '| ' + [homes[r.id], t.text, t.room, t.meters, t.xz.join('，'), t.maxMM].join(' | ') + ' |',
      ),
    ),
    '',
    '## 指令明细',
    '',
    '每套住宅中两种模式均与下列预期一致。表内是任务编号或待选状态。只测文字输入，不含语音识别。这是手写样例和组合表达的回归测试，不能据此推算任意口语的识别率。',
    '',
    '| 分类 | 输入 | Ⅰ | Ⅱ | Ⅲ | Ⅳ |',
    '| --- | --- | --- | --- | --- | --- |',
    ...results[0].rows.map(({ text, group }, i) => {
      const cells = results.map((r) => {
        const t = r.rows[i]
        const label = {
          choose: '选位置或动作',
          target: '选放置位置',
          review: '先确认',
          execute: '执行',
          none: '无动作',
        }[t.response]
        return label + (t.plan ? ' ' + t.plan.replaceAll(',', ' → ') : '')
      })
      return '| ' + [group, text, ...cells].join(' | ') + ' |'
    }),
    '',
    '在项目根目录运行 `npm.cmd run test:everyday` 可重新测试。需已安装项目依赖和本机 Chrome。结果保存在 `.test/everyday.json`。',
    '',
  ]
  fs.mkdirSync('测试报告', { recursive: true })
  fs.writeFileSync('测试报告/日常口语与等候-' + version + '.md', message.join('\n'))
  console.log(total, 'language;', moves.length, 'standby checks passed')
} finally {
  await browser?.close()
  await server.close()
}
