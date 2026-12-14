// Run the actual planner and physics, starting each scenario in a fresh simulated home.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createServer } from 'vite'
import { chromium } from 'playwright-core'
const server = await createServer({
  logLevel: 'error',
  cacheDir: '.test/vite-queue',
  optimizeDeps: { entries: ['index.html'] },
  server: { host: '127.0.0.1', port: 0, strictPort: false, watch: null, hmr: false, open: false },
})
const reports = [],
  errors = []
let browser
try {
  await server.listen()
  browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader'],
  })
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  page.setDefaultTimeout(120000)
  page.on('pageerror', (e) => errors.push(e.message))
  for (const id of ['court', 'loft', 'garden', 'villa']) {
    await page.goto(server.resolvedUrls.local[0] + '?test&house=' + id)
    await page.waitForFunction(() => window.ready)
    const rows = await page.evaluate(async (id) => {
      const { policy: p, physics: q, stage: s } = window.lab
      const { interpret } = await import('/src/intent.ts')
      const { Sandbox } = await import('/src/interaction.ts')
      const { locate } = await import('/src/house.ts')
      const { power } = s.house
      const box = new Sandbox(
        p,
        () => {},
        () => {},
        () => {},
      )
      const result = []
      let steps = 0,
        order = []
      const check = (ok, what) => {
        if (!ok)
          throw Error(
            JSON.stringify([
              id,
              what,
              p.task,
              p.ask?.message,
              p.detail,
              p.history.slice(-6),
              order,
              p.doneCount,
              p.total,
              p.pending,
            ]),
          )
      }
      for (const model of [true, false]) {
        for (const [text, gate] of [
          ['开始', 'afterReady'],
          ['我回来了', 'afterReturn'],
          ['我吃完饭啦', 'afterDinner'],
        ]) {
          check(interpret(text, model).signal === gate, 'missing signal ' + text)
        }
        for (const text of [
          '等我吃完饭再',
          '等我睡醒后再收拾餐桌',
          '等电视关闭后再收拾餐桌',
          '等五分钟后再收拾餐桌',
          '明天再收拾餐桌',
          '不要等我吃完饭再收拾餐桌',
          '等我吃完饭不要收拾餐桌',
        ]) {
          const plan = interpret(text, model)
          check(plan.scheduleError && !plan.tasks.length && !plan.signal, 'unexpected start ' + text)
        }
        for (const text of ['我还没吃完饭', '还没回家', '不要开始']) {
          check(!interpret(text, model).signal, 'false confirmation ' + text)
        }
        const multi = interpret('先给书房送水，等我吃完饭再收拾餐桌，最后去充电', model)
        check(
          multi.confirm && !multi.unknown && multi.tasks.join() === 'pureDesk,afterDinner,meal,dock',
          'mixed plan',
        )
      }
      const tick = (n = 1) => {
        while (n-- > 0) {
          const done = p.doneCount,
            task = p.current?.task
          p.tick(1 / 60)
          steps++
          if (p.doneCount > done) order.push(task)
        }
      }
      tick(60)
      const initial = box.snapshot()
      const reset = () => {
        if (p.busy) p.stop()
        check(box.restore(initial), 'reset')
        tick(60)
        steps = 0
        order = []
      }
      const until = (f) => {
        for (let i = 0; p.busy && !f() && i < 26000; i++) {
          if (p.ask && p.ask.answer === undefined) {
            check(p.ask.message.startsWith('桌上还有'), 'unexpected question')
            p.answer(0)
          }
          tick()
        }
        check(f(), 'did not reach requested state')
      }
      const start = (text, expected) => {
        for (const model of [true, false]) {
          const plan = interpret(text, model)
          check(!plan.unknown && plan.tasks.join() === expected, 'intent ' + text + JSON.stringify(plan))
          if (plan.tasks.length > 1) check(plan.confirm, 'missing review')
        }
        p.start(interpret(text).tasks)
        check(p.busy, 'start')
      }
      const finish = (name, expected) => {
        until(() => !p.busy)
        tick(30)
        check(
          !p.waitingFor &&
            !q.held &&
            !p.current &&
            !p.pending.length &&
            order.join() === expected &&
            p.total === order.length &&
            p.doneCount === p.total,
          'completion ' + name,
        )
        result.push({ name, order: order.slice(), steps })
      }
      reset()
      start('等我吃完饭再收拾餐桌，最后去客厅等我', 'afterDinner,meal,waitLounge')
      const before = p.bot.pos.clone()
      const a = q.items.map((o) => o.mesh.position.clone())
      tick(1200)
      check(
        !p.signal('afterReturn') &&
          p.waitingFor === 'afterDinner' &&
          p.bot.pos.equals(before) &&
          !p.doneCount &&
          q.items.every((o, i) => o.mesh.position.distanceTo(a[i]) < 0.003),
        'early cleanup',
      )
      const mealID = p.pending[0].id
      check(p.enqueue(['bookShelf'], true) === 'now', 'use waiting time')
      until(() => p.waitingFor === 'afterDinner')
      check(
        q.supported('book', '书架') &&
          p.stains.visible &&
          q.supported('plate', '餐桌') &&
          p.pending[0].id === mealID,
        'lost dinner trigger',
      )
      p.hold('手动停机')
      check(!p.signal('afterDinner') && !p.adjust(mealID, 'remove') && !p.enqueue(['dock'], true), 'lock')
      p.hold('')
      check(p.signal('afterDinner', mealID) && !p.signal('afterDinner', mealID), 'signal')
      finish('饭后清理与等待期间插队', 'bookShelf,meal,waitLounge')
      check(
        !p.stains.visible && q.supported('plate', '沥水架') && locate(p.bot.pos).includes('客厅'),
        'meal outcome',
      )
      reset()
      start('去书房等我，再去餐厅等我', 'waitStudy,waitDining')
      until(() => p.drive && p.bot.speed > 0.14)
      const startID = p.current.id,
        at = p.bot.pos.clone()
      check(
        p.enqueue(['waitKitchen'], true) === 'now' &&
          p.task === 'waitKitchen' &&
          p.pending[0].id === startID &&
          p.pending[0].resume,
        'priority in motion',
      )
      check(at.equals(p.bot.pos), 'jump on preemption')
      p.paused = true
      check(p.enqueue(['waitMain', 'waitEntry']) === 'added', 'append')
      const entry = p.pending.at(-1).id
      p.adjust(entry, 'up')
      p.adjust(entry, 'up')
      const unwanted = p.pending.at(-1).id
      check(p.adjust(unwanted, 'remove') === 'removed' && !p.adjust(unwanted, 'remove'), 'stable IDs')
      tick(120)
      check(
        at.equals(p.bot.pos) &&
          p.paused &&
          p.pending.map((j) => j.task).join() === 'waitStudy,waitEntry,waitDining',
        'pause or edits',
      )
      p.paused = false
      finish('空手优先、恢复、暂停中编辑', 'waitKitchen,waitStudy,waitEntry,waitDining')
      reset()
      start('先给书房送水，然后去客厅等我', 'pureDesk,waitLounge')
      until(() => q.cup.ml > 115 && q.cup.ml < 160)
      const mug = q.held
      check(
        p.enqueue(['bookShelf'], true) === 'next' && q.held === mug && mug?.key === 'mug',
        'interrupt while pouring',
      )
      until(() => p.task === 'bookShelf')
      check(q.cup.ml === 400 && !q.held && q.supported('mug', '书桌'), 'must finish drink first')
      finish('接水中插队', 'pureDesk,bookShelf,waitLounge')
      check(
        q.supported('book', '书架') && q.supported('mug', '书桌') && locate(p.bot.pos).includes('客厅'),
        'final positions',
      )
      reset()
      power.use('饮水机', true)
      start('等饮水机通电后再给书房送杯橙汁', 'afterPower,orangeDesk')
      tick(600)
      check(
        p.waitingFor === 'afterPower' && !p.signal('afterPower') && !q.held && !q.cup.ml,
        'manual power bypass',
      )
      power.use('饮水机', true)
      power.use('饮水机')
      finish('通电后自动接橙汁', 'orangeDesk')
      check(q.cup.flavor === 'orange' && q.cup.ml === 400 && q.supported('mug', '书桌'), 'juice')
      reset()
      start('等我回家再去门口等我，然后等我说开始再去主卧待命', 'afterReturn,waitEntry,afterReady,waitMain')
      const ids = p.pending.map((j) => j.id)
      p.adjust(ids[0], 'down')
      check(p.waitingFor === 'afterReady' && !p.signal('afterReady', ids[0]), 'condition moved')
      p.signal('afterReady')
      until(() => p.waitingFor === 'afterReturn')
      check(locate(p.bot.pos) === '主卧', 'ready action')
      check(p.signal('afterReturn'), 'home signal')
      finish('多条件调序', 'waitMain,waitEntry')
      reset()
      start('等我吃完饭再收拾餐桌', 'afterDinner,meal')
      p.enqueue(['waitDining'])
      p.adjust(p.pending[1].id, 'first')
      until(() => p.waitingFor === 'afterDinner')
      check(
        p.adjust(p.pending[0].id, 'remove') === 'removed' && !p.busy && p.stains.visible,
        'remove waiting',
      )
      finish('待办提优与跳过', 'waitDining')
      reset()
      start('先去餐厅，再去厨房，最后去客厅等我', 'waitDining,waitKitchen,waitLounge')
      p.enqueue(['afterReady', 'meal'])
      tick(20)
      p.stop()
      const stopped = p.bot.pos.clone()
      tick(300)
      check(
        !p.busy && !p.pending.length && !p.signal('afterReady') && !q.held && p.bot.pos.equals(stopped),
        'stop clears all',
      )
      result.push({ name: '取消整组', order, steps })
      reset()
      start('等我说开始再去书房等我，等我说开始再去客厅等我', 'afterReady,waitStudy,afterReady,waitLounge')
      const first = p.pending[0].id
      p.enqueue(['waitKitchen'], true)
      until(() => p.drive)
      check(
        p.signal('afterReady') && !p.signal('afterReady', first) && p.pending[1]?.gate === 'afterReady',
        'signal consumed more than once',
      )
      until(() => p.waitingFor === 'afterReady')
      check(p.doneCount === 2 && locate(p.bot.pos).includes('书房'), 'duplicate gate skipped')
      check(p.signal('afterReady'), 'second signal')
      finish('提前确认与重复条件', 'waitKitchen,waitStudy,waitLounge')
      return result
    }, id)
    reports.push({ id, rows })
    console.log(id, rows.length, 'passed', rows.map((r) => r.steps).join(','))
  }
  assert.deepEqual(errors, [])
  fs.mkdirSync('.test', { recursive: true })
  fs.writeFileSync('.test/queue-summary.json', JSON.stringify(reports, null, 2))
  const version = JSON.parse(fs.readFileSync('package.json', 'utf8')).version
  const labels = {
    bookShelf: '书归书架',
    meal: '整理餐桌',
    waitLounge: '客厅',
    waitStudy: '书房',
    waitMain: '主卧',
    waitKitchen: '厨房',
    waitDining: '餐厅',
    waitEntry: '玄关',
    pureDesk: '送水到书桌',
    orangeDesk: '送橙汁到书桌',
  }
  const lines = [
    '# 任务调度测试 · ' + version,
    '',
    '在四套住宅分别运行 ' +
      reports[0].rows.length +
      ' 组仿真，合计 ' +
      reports.flatMap((r) => r.rows).length +
      ' 组通过。每组先还原住宅，随后在浏览器中运行任务控制、移动和物理仿真。下表列出实际完成顺序和各户使用的仿真步数。每步为 1/60 秒，包含为验证条件等待而刻意停留的时间，不代表实际运行耗时。',
    '',
    '| 场景 | 完成顺序 | Ⅰ | Ⅱ | Ⅲ | Ⅳ |',
    '| --- | --- | ---: | ---: | ---: | ---: |',
    ...reports[0].rows.map((r, i) => {
      for (const report of reports) assert.deepEqual(report.rows[i].order, r.order)
      return (
        '| ' +
        [
          r.name,
          r.order.map((k) => labels[k] || k).join(' → ') || '取消，未完成任何任务',
          ...reports.map((x) => x.rows[i].steps),
        ].join(' | ') +
        ' |'
      )
    }),
    '',
    '## 检验内容',
    '',
    '- 等饭后整理时先停留 20 秒，确认机器人和物品位置没有改变。插入送书，检查书到了书架、餐盘仍在餐桌，随后核对停机拦截、饭后确认和最终落点。',
    '- 空手改道时检查坐标连续。暂停中追加、上移和删除任务，确保机器人静止，恢复后按修改后的顺序执行。',
    '- 水杯接到 115 至 160 mL 之间时插入送书，确认杯子接满 400 mL 且放稳在书桌上才开始下一项。',
    '- 饮水机断电时等待 10 秒，拒绝手动越过条件。接电并打开开关后，检查橙汁种类、400 mL 容量和落点。',
    '- 调换两项有不同条件的任务，检查旧按钮不会误触。还验证了把已有待办提到最前、跳过等待项，以及取消后不会被迟到的确认重启。',
    '- 两次要求等到说开始。先插入去厨房，在路上提前确认一次，到书房后仍须等第二次确认。',
    '- 各户都用本地小模型与关键词规则核对条件组合、简短确认、否定句和暂不支持的延时指令。',
    '',
    '用 npm.cmd run test:queue 可重新运行[仿真脚本](../tools/queue-check.mjs)和[遥控器操作测试](../tools/queue-ui.mjs)。本表由仿真脚本生成。',
    '',
  ]
  fs.mkdirSync('测试报告', { recursive: true })
  fs.writeFileSync('测试报告/任务调度-' + version + '.md', lines.join('\n'))
} finally {
  await browser?.close()
  await server.close()
}
