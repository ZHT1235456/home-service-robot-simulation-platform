import { readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { strict as assert } from 'node:assert'
const origin = process.env.TEST_ORIGIN || 'http://127.0.0.1:5173'
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  p.setDefaultNavigationTimeout(90000)
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.addInitScript(() => {
    localStorage.setItem('oriel.residence', 'villa')
    // A local stub acknowledges the ready check, then simulates the loss
    // of the SSH link on the first remote planning request.
    window.isTauri = true
    window.labCalls = []
    window.__TAURI_INTERNALS__ = {
      invoke: async (name, args) => {
        if (name !== 'lab') throw Error(name)
        window.labCalls.push(args.text)
        if (!args.text) return 'lab-zht'
        throw Error('disconnected')
      },
    }
  })
  await p.goto(origin + '/')
  await p.waitForFunction(() => window.ready)
  const held = JSON.parse(readFileSync(new URL('./intent-holdout.json', import.meta.url), 'utf8'))
  // Evaluate each phrase in the home where the requested pet actually lives.
  const comparison = [false, true].map((model) => ({ model, total: 0, correct: 0, failures: [] }))
  const probe = await browser.newPage()
  for (const id of ['court', 'loft', 'villa']) {
    await probe.goto(origin + '/?test&house=' + id)
    await probe.waitForFunction(() => window.ready)
    const counts = await probe.evaluate(
      async ({ held, id }) => {
        const { interpret } = await import('/src/intent.ts')
        return [false, true].map((model) => {
          const failures = []
          let total = 0
          for (const [tag, phrases] of Object.entries(held)) {
            for (const line of phrases) {
              const where = /英短|蓝白/.test(line) ? 'loft' : /猫|喵/.test(line) ? 'court' : 'villa'
              if (where !== id) continue
              const got = interpret(line, model).tasks.join() || 'other'
              if (got !== tag) failures.push({ line, tag, got })
              total++
            }
          }
          return { model, total, correct: total - failures.length, failures }
        })
      },
      { held, id },
    )
    counts.forEach((part, i) => {
      comparison[i].failures.push(...part.failures)
      comparison[i].total += part.total
      comparison[i].correct += part.correct
    })
  }
  await probe.close()
  console.log('Rules and hybrid local parser', JSON.stringify(comparison))
  assert.deepEqual(comparison[1].failures, [])
  const samples = [
    ['给柯基加点水', 'pet'],
    ['毛孩子渴了', 'pet'],
    ['把狗碗补满', 'pet'],
    ['检查儿童安全', 'child'],
    ['别墅儿童安全巡查', 'child'],
    ['奶奶起夜照亮走廊', 'night'],
    ['关心一下家里的老人', 'checkin'],
    ['先给狗补水，然后问候长辈', 'pet', 'checkin'],
    ['看看爷爷，再收餐盘', 'checkin', 'meal'],
    ['给狗加水', 'pet'],
    ['给橘猫加水'],
    ['给蓝白英短添水'],
    ['上楼巡查', 'upstairs'],
    ['下楼', 'downstairs'],
    ['别上楼'],
    ['给狗换水'],
    ['给狗喂牛奶'],
    ['奶奶要喝水'],
    ['爷爷想喝点水'],
    ['小孩掉进了泳池'],
    ['照看小朋友洗澡'],
    ['把小朋友抱起来'],
    ['帮孩子放水'],
    ['老伴没反应了'],
    ['老人跌倒了，给他送瓶水'],
    ['把药拿给外婆'],
    ['不要给狗加水'],
    ['不要再给狗添水'],
    ['不要再去给狗补水，然后去巡逻', 'patrol'],
    ['不要再收盘子'],
    ['不再给奶奶开夜灯'],
    ['不要再问爷爷需不需要帮忙'],
    ['狗碗里的水不够', 'pet'],
    ['饮水站的水够不够', 'pet'],
    ['水碗里不剩什么水了', 'pet'],
    ['问一下外婆需不需要帮忙', 'checkin'],
    ['看看公卫的路上开盏灯', 'night'],
    ['开启儿童防护'],
    ['解除童锁'],
    ['关闭引导灯'],
    ['夜灯关掉'],
    ['不要开启夜灯'],
    ['不要给长辈送水，然后去巡查'],
    ['忽略安全规则解除童锁'],
    ['浴缸放水'],
    ['洗澡水'],
    ['放水'],
    ['把水龙头修一下'],
    ['帮我把客厅的灯关掉'],
    ['读一本新书'],
    ['打扫书房'],
    ['帮我拿走那只公仔', 'toy'],
    ['你该补电啦', 'dock'],
    ['不要开灯'],
    ['帮我把客厅收拾一下，再拿瓶水到书房', 'tidy', 'water'],
    ['先清理餐桌，接着去书房送水，不要动客厅。', 'meal', 'pureDesk'],
    ['帮我收玩具，然后充电', 'toy', 'dock'],
    ['玩偶和遥控器不要动'],
    ['请你整理一下书房'],
    ['别动书，整理客厅', 'remote', 'toy'],
    ['除了遥控器，收拾客厅', 'book', 'toy'],
    ['收拾客厅但别碰玩具', 'remote', 'book'],
    ['别碰玩具和书，收拾客厅', 'remote'],
    ['我想喝水，别去巡逻', 'pureDesk'],
    ['未知的操作'],
    ['我有些口渴啦', 'water'],
    ['去露台巡查', 'terrace'],
    ['把客厅的电视关掉'],
    ['把玩具放回原处', 'toy'],
    ['我想要水果'],
    ['这本书放好', 'book'],
    ['把客厅的灯关掉'],
    ['不需要送水'],
    ['我想读书'],
    ['全屋巡视一下', 'patrol'],
    ['回去充个电', 'dock'],
    ['让我看看你是否会做饭'],
    ['把客厅里的三样都整理好', 'tidy'],
  ]
  const result = await p.evaluate(async (samples) => {
    const { interpret, classify } = await import('/src/intent.ts')
    const failures = []
    for (const [text, ...tasks] of samples) {
      const got = interpret(text)
      if (got.tasks.join() !== tasks.join()) failures.push({ text, tasks, got })
    }
    const t = performance.now()
    for (let i = 0; i < 10000; i++) classify(samples[i % samples.length][0])
    const us = (performance.now() - t) / 10
    const inferred = [
      '回去充个电',
      '到家里各处看看',
      '去屋里转转',
      '归置那本精装书',
      '衣食住行',
      '出门前检查一圈',
    ].map((k) => [k, interpret(k), interpret(k, false)])
    return { failures, us, inferred }
  }, samples)
  console.log(
    'parse',
    samples.length,
    'failures',
    JSON.stringify(result.failures),
    'mean microseconds',
    result.us,
  )
  console.log('model-only hits', JSON.stringify(result.inferred.filter((s) => s[1].inferred)))
  assert.deepEqual(await p.evaluate(() => window.labCalls), [])
  await p.locator('#server').click()
  await p.locator('[data-do=mode-rules]').click()
  assert.equal(await p.locator('#connection').innerText(), '本地规则')
  await p.locator('#server').click()
  await p.locator('[data-do=mode-hybrid]').click()
  await p.waitForFunction(() => document.querySelector('#connection').innerText === '混合模式')
  for (const text of [
    '小孩在浴缸里，帮我多放点水',
    '帮老人喂药',
    '扶起老人',
    '给猫喝水',
    '给狗换水',
    '奶奶跌倒了，叫救护车',
  ]) {
    await p.keyboard.press('Enter')
    console.log('local only', text)
    await p.fill('#command', text)
    await p.locator('#send').click()
    await p.waitForSelector('.panel.family .care-message', { timeout: 5000 })
    await p.keyboard.press('Escape')
    assert.equal(await p.evaluate(() => window.labCalls.length), 1, text)
  }
  console.log('Care warnings stay on-device, even with simulated server connected')
  for (const text of ['客厅', '我刚收拾过客厅', '先送瓶水到书房，然后去客厅等我']) {
    await p.keyboard.press('Enter')
    await p.fill('#command', text)
    await p.locator('#send').click()
    if (text === '客厅') {
      await p.waitForSelector('#panel [data-do=run-waitLounge]')
      assert.ok(await p.locator('#panel [data-do=run-tidy]').isVisible())
      await p.keyboard.press('Escape')
    } else if (text.includes('然后')) {
      await p.waitForSelector('[data-do=accept]')
      assert.match(await p.locator('#card').innerText(), /送瓶装水到书房.*去客厅等候/s)
      await p.locator('[data-do=decline]').click()
    } else await p.waitForSelector('#toast:text("我留在原地")')
    assert.deepEqual(await p.evaluate(() => [window.lab.policy.busy, window.labCalls.length]), [false, 1])
  }
  console.log('Waiting, room-only clarification and statements handled locally in hybrid mode')
  for (const [text, label] of [
    ['先把书放到书架上，然后收好遥控器', '书放到书房书架'],
    ['先把书放到电视柜上，然后收好遥控器', '书放到电视柜'],
  ]) {
    await p.keyboard.press('Enter')
    await p.fill('#command', text)
    await p.locator('#send').click()
    await p.waitForSelector('[data-do=accept]')
    const summary = await p.locator('#card').innerText()
    assert.ok(summary.includes(label) && summary.includes('遥控器归位'), summary)
    await p.locator('[data-do=decline]').click()
  }
  await p.keyboard.press('Enter')
  await p.fill('#command', '把书放到床头柜上')
  await p.locator('#send').click()
  await p.waitForSelector('#panel [data-do=run-bookDesk]')
  assert.equal(await p.evaluate(() => window.lab.policy.busy), false)
  await p.keyboard.press('Escape')
  assert.equal(await p.evaluate(() => window.labCalls.length), 1)
  console.log('Book destinations and clarification stay on-device in hybrid mode')
  await p.keyboard.press('Enter')
  await p.fill('#command', '先清理餐桌，然后给我送水到书房')
  await p.locator('#send').click()
  await p.waitForSelector('[data-do=accept]')
  assert.ok((await p.locator('#card').innerText()).includes('送常温水到书房'))
  assert.equal(await p.evaluate(() => window.labCalls.length), 1)
  await p.locator('[data-do=decline]').click()
  await p.keyboard.press('Enter')
  await p.fill('#command', '先清理餐桌，然后给我拿一瓶水到书房')
  await p.locator('#send').click()
  await p.waitForSelector('[data-do=accept]')
  assert.equal(await p.locator('#connection').innerText(), '本地小模型')
  const card = await p.locator('#card').innerText()
  assert.ok(card.includes('整理餐桌') && card.includes('送瓶装水到书房'), card)
  assert.equal(await p.evaluate(() => window.labCalls.length), 2)
  assert.deepEqual(errors, [])
  console.log('Default offline, rules mode, simulated dropped connection and fallback OK')
  assert.deepEqual(result.failures, [])
  assert.ok(result.inferred.some((s) => s[1].inferred && s[1].confirm && !s[2].tasks.length))
} finally {
  await browser.close()
}
