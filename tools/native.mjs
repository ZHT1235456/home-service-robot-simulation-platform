// Launch the built app in a fresh directory with an isolated WebView2 profile.
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { chromium } from 'playwright-core'
import { setTimeout as sleep } from 'node:timers/promises'
import { createServer } from 'node:net'
const listener = createServer()
await new Promise((ok) => listener.listen(0, '127.0.0.1', ok))
const port = listener.address().port
await new Promise((ok) => listener.close(ok))
const out = path.resolve('.test/native-' + Date.now()),
  exe = path.join(out, '家庭服务机器人仿真平台.exe')
fs.mkdirSync(out, { recursive: true })
fs.copyFileSync('家庭服务机器人仿真平台.exe', exe)
const app = spawn(exe, [], {
  cwd: out,
  windowsHide: true,
  env: {
    ...process.env,
    WEBVIEW2_USER_DATA_FOLDER: out + '/data',
    WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:
      '--remote-debugging-port=' + port + ' --remote-debugging-address=127.0.0.1',
  },
})
const exited = new Promise((ok) => app.once('exit', (c) => ok('closed ' + c)))
let b, page
const log = (...v) => {
  console.log(...v)
  fs.appendFileSync('.test/native.log', v.join(' ') + '\n')
}
try {
  for (let i = 0; i < 60 && !b; i++) {
    await sleep(400)
    try {
      const url = 'http://127.0.0.1:' + port
      if ((await fetch(url + '/json/list')).ok) b = await chromium.connectOverCDP(url, { timeout: 3000 })
    } catch {}
  }
  if (!b) throw Error('WebView2 test endpoint unavailable. ' + app.exitCode)
  for (let i = 0; i < 40 && !page; i++) {
    page = b.contexts().flatMap((c) => c.pages())[0]
    if (!page) await sleep(400)
  }
  page.on('pageerror', (err) => log('ERR', err.message))
  page.on('console', (m) => {
    if (m.type() === 'error') log(m.text().slice(0, 265))
  })
  page.setDefaultTimeout(18000)
  await page.waitForSelector('#exit')
  const act = (key) => page.locator('[data-do="' + key + '"]').click()
  const command = async (text) => {
    await act('compose')
    await page.locator('#command').fill(text)
    await page.locator('#send').click()
  }
  if (process.env.ONLY_DELIVERY !== '1') {
    const checkDisplay = async (selector, shot) => {
      const display = page.locator(selector)
      await page.mouse.move(12, 12)
      const background = () => display.evaluate((el) => getComputedStyle(el).backgroundImage)
      const normal = await background()
      await display.hover()
      await sleep(325)
      if (normal === 'none' || (await background()) !== normal) throw Error('Lost display contrast on hover')
      await display.screenshot({ path: '.test/native-hover-' + shot + '.png' })
      await page.mouse.move(12, 12)
      log('LCD hover', shot, 'OK')
    }
    await checkDisplay('#display', 'idle')
    const dimensions = await page.evaluate(() => [innerWidth, innerHeight, screen.width, screen.height])
    log('fullscreen', JSON.stringify(dimensions))
    await sleep(2200)
    await page.screenshot({ path: '.test/windows.png' })
    log('home', (await page.locator('body').innerText()).slice(0, 140))
    await page.keyboard.press('4')
    await page.locator('#camera').click()
    await page.locator('[data-do=cam-portrait]').waitFor()
    await page.keyboard.press('Escape')
    await page.waitForSelector('#panel', { state: 'hidden' })
    await sleep(600)
    await page.screenshot({ path: '.test/native-portrait.png' })
    await page.keyboard.press('1')
    log('portrait', 'H01 camera entry and shortcuts')
    await page.locator('[data-do=compose]').click()
    await page.waitForSelector('#command:visible')
    await page.keyboard.press('Escape')
    await page.waitForSelector('#extension', { state: 'hidden' })
    log('remote', 'drawer opened and closed')
    async function tour(id, name) {
      await page.locator('#homes').click()
      await page.locator('[data-do=home-' + id + ']').click()
      await page.waitForFunction(
        (name) => document.querySelector('#homes span')?.textContent === name,
        name,
        {
          timeout: 40000,
        },
      )
      await sleep(850)
      log('loaded', name)
      await page.screenshot({ path: '.test/native-' + id + '.png' })
    }
    const inspectEntry = async (id, pet) => {
      const [first, count] = {
        court: ['鹤影流金', 6],
        loft: ['潮眼', 4],
        garden: ['铜管引子', 9],
        villa: ['迎风松', 12],
      }[id]
      await page.keyboard.press('g')
      await page.waitForFunction(
        (name) =>
          document.querySelector('#artTitle')?.textContent === name &&
          !document.querySelector('#artBar').hidden,
        first,
      )
      await page.screenshot({ path: '.test/native-art-' + id + '.png' })
      await page.keyboard.press('ArrowLeft')
      await page.waitForFunction(
        (n) => document.querySelector('#artIndex').textContent.endsWith(n + ' / ' + n),
        count,
      )
      await page.keyboard.press('Escape')
      await page.waitForSelector('#address:visible')
      log('Art on wall', id, count, first, 'OK')
      const views = id === 'garden' ? ['采光庭', '绿植'] : ['绿植']
      for (const view of views) {
        await page.keyboard.press('m')
        await page.locator('[data-do^="room-"]').filter({ hasText: view }).click()
        await page.waitForFunction((v) => document.querySelector('#roomName')?.textContent === v, view)
        await sleep(550)
        await page.screenshot({ path: '.test/native-' + id + '-' + view + '.png' })
        log('Room in EXE', id, view, 'OK')
      }
      if (id === 'loft') {
        await page.keyboard.press('m')
        await act('fridgeView')
      } else await page.keyboard.press('f')
      await page.waitForFunction(() => document.querySelector('#roomName')?.textContent === '冰箱内部')
      await sleep(450)
      await page.screenshot({ path: '.test/native-' + id + '-冷藏.png' })
      await page.keyboard.press(id === 'loft' ? 'Escape' : 'f')
      await page.waitForFunction(() => document.querySelector('#roomName')?.textContent === '厨房')
      log('Fridge inspection and return', id, 'OK')
      await page.keyboard.press('j')
      await act('fix-tab-0')
      const heater = page.locator('#panel button[aria-label="开启电热水壶"]')
      await heater.click()
      await page.locator('#panel button[aria-label="关闭电热水壶"]').click()
      await page.locator('#panel button[aria-label="拔下电热水壶插头"]').click()
      await page.locator('#panel button[aria-label="接上电热水壶插头"]').click()
      await act('fix-tab-1')
      const firstCabinet = page.locator('[data-do^="fix-leaf-"]').nth(1)
      await firstCabinet.click()
      if ((await firstCabinet.getAttribute('aria-pressed')) !== 'true') throw Error('Cabinet not opened')
      await sleep(600)
      await page.screenshot({ path: '.test/native-' + id + '-cabinet.jpg' })
      await act('fix-shut')
      await act('fix-tab-2')
      for (let i = 0; i < (id === 'loft' ? 1 : 2); i++) {
        await act('fix-lid-' + i)
        await page.waitForSelector('[data-do="fix-lid-' + i + '"][aria-pressed=true]')
        await act('fix-seat-' + i)
        await page.waitForSelector('[data-do="fix-seat-' + i + '"][aria-pressed=true]')
        await act('fix-lid-' + i)
        await page.waitForSelector('[data-do="fix-seat-' + i + '"][aria-pressed=false]')
      }
      log('Lid and seat buttons in EXE', id, 'OK')
      await act('fix-mirror-' + (id === 'loft' ? 0 : 1))
      await page.keyboard.press('Escape')
      await page.waitForFunction(() => document.querySelector('#roomName')?.textContent.endsWith('镜前'))
      await sleep(350)
      await page.screenshot({ path: '.test/native-' + id + '-mirror.jpg' })
      log('Power, cabinet and mirror in EXE', id, 'OK')
      await page.keyboard.press('p')
      await page.waitForFunction(() => document.querySelector('#roomName')?.textContent === '书房电脑')
      await sleep(360)
      await page.screenshot({ path: '.test/native-' + id + '-PC.jpg' })
      await page.keyboard.press('Escape')
      await page.waitForFunction(() => document.querySelector('#roomName')?.textContent === '书房')
      log('PC focus and return in EXE', id, 'OK')
      await page.keyboard.press('9')
      await page.waitForFunction(() => document.querySelector('#roomName')?.textContent === '玄关')
      await sleep(1170)
      await page.screenshot({ path: '.test/native-door-' + id + '.png' })
      await page.keyboard.press('6')
      if (pet) {
        await page.locator('[data-do=family-pet]').click()
        await page.waitForFunction(
          (name) => document.querySelector('#roomName')?.textContent === name,
          pet === '柯基' ? '柯基生活区' : pet + '饮水站',
        )
        await page.screenshot({ path: '.test/native-pet-' + id + '.png' })
        if (pet === '柯基') {
          if (!(await page.locator('#panel').innerText()).includes('4.61 L'))
            throw Error('Missing dog bowl volume')
          for (const [key, title] of [
            ['bed', '柯基软窝'],
            ['bowl', '柯基水碗'],
            ['visit', '柯基生活区'],
          ]) {
            await page.locator('[data-do=family-' + key + ']').click()
            await page.waitForFunction(
              (name) => document.querySelector('#roomName')?.textContent === name,
              title,
            )
            await page.keyboard.press('6')
          }
          log('Corgi corner, bed and bowls OK')
        } else if (await page.locator('[data-do=family-bed],[data-do=family-bowl]').count())
          throw Error('Dog controls on cat tab')
      } else if (await page.locator('[data-do=family-pet]').count()) throw Error('Unexpected pet')
      await page.keyboard.press('Escape')
      await page.keyboard.press('m')
      if (!!(await page.locator('[data-do=bowlView]').count()) !== !!pet)
        throw Error('Incorrect bowl shortcut')
      await page.keyboard.press('Escape')
      log('Entrance and pet menu', id, pet || 'none')
    }
    await page.keyboard.press('r')
    await page.waitForSelector('.homes-list')
    await page.screenshot({ path: '.test/native-homes.png' })
    await page.keyboard.press('Escape')
    await inspectEntry('court', '橘猫')
    await tour('loft', 'Ⅱ')
    await inspectEntry('loft', '蓝白英短')
    await tour('garden', 'Ⅲ')
    await inspectEntry('garden', null)
    await tour('villa', 'Ⅳ')
    await inspectEntry('villa', '柯基')
    await page.keyboard.press('5')
    await page.waitForSelector('#bathBar:visible')
    await page.locator('#bath-fill').click()
    await page.waitForFunction(() => parseFloat(document.querySelector('#bathLevel').innerText) > 29)
    await page.locator('#bath-rate').click()
    await page.locator('#bath-ball').click()
    await sleep(385)
    await page.screenshot({ path: '.test/native-bath-impact.png' })
    await sleep(1340)
    await page.screenshot({ path: '.test/native-bath.png' })
    const stats = await page.evaluate(
      () =>
        new Promise((resolve) => {
          let n = 0,
            begin = performance.now()
          const check = (t) => {
            n++
            if (t - begin >= 2500) resolve(((n * 1000) / (t - begin)).toFixed(1))
            else requestAnimationFrame(check)
          }
          requestAnimationFrame(check)
        }),
    )
    log('bath FPS', stats, await page.locator('#bathLevel').innerText())
    await page.locator('#bath-drain').click()
    await page.waitForFunction(
      () => document.querySelector('#bath-drain').getAttribute('aria-pressed') === 'true',
    )
    await page.locator('#bath-reset').click()
    await page.waitForFunction(() => document.querySelector('#bathLevel').innerText.includes('26.6 cm'))
    log('villa bath valves, speed, ball and reset OK')
    for (const [index, name] of [
      [16, '别墅外景'],
      [12, '二层书廊'],
      [0, '挑空客厅'],
    ]) {
      await page.locator('#room').click()
      await page.locator('[data-do=room-' + index + ']').click()
      await page.waitForFunction((name) => document.querySelector('#roomName')?.textContent === name, name)
      log('villa view', await page.innerText('#roomName'))
    }
    await page.locator('#room').click()
    await page.locator('[data-do=run-terrace]').click()
    await page.waitForSelector('#dock[data-mode=busy]')
    await page.locator('[data-do=rate]').click()
    await page.locator('[data-do=rate]').click()
    await page.locator('#card').waitFor({ state: 'hidden', timeout: 55000 })
    if (!(await page.innerText('#toast')).includes('家务已完成')) throw Error('Terrace tour failed')
    log('villa terrace', 'OK')
    for (const [command, message] of [
      ['upstairs', '二楼待命'],
      ['downstairs', '已在一楼'],
    ]) {
      await page.keyboard.press('m')
      await page.locator('[data-do=run-' + command + ']').click()
      await page.waitForSelector('#dock[data-mode=busy]')
      await page.locator('#card').waitFor({ state: 'hidden', timeout: 55000 })
      const text = await page.innerText('#toast')
      log(command, text)
      if (!text.includes(message)) throw Error('Lift trip failed')
      await page.screenshot({ path: '.test/native-' + command + '.png' })
    }
    await page.locator('#settings').click()
    await page.locator('#panel [data-do=rate]').click()
    await page.locator('#room').click()
    await page.locator('[data-do=room-2]').click()
    await page.locator('#toast').waitFor({ state: 'hidden' })
    await sleep(450)
    await page.screenshot({ path: '.test/kitchen.png' })
    await act('drinks')
    await act('run-water')
    await checkDisplay('button.task-display', 'active')
    await page.locator('[data-do=pause]').click()
    await checkDisplay('button.task-display', 'paused')
    await page.locator('#card').getByText(/暂停/).first().waitFor()
    await page.waitForSelector('#thought[data-cue=pause]:visible')
    log('thought', await page.locator('#thought').innerText())
    await page.locator('[data-do=rate]').click()
    await page.locator('[data-do=rate]').click()
    await page.locator('[data-do=pause]').click()
    const fps = await page.evaluate(
      () =>
        new Promise((resolve) => {
          let frames = 0,
            start = performance.now(),
            previous = start,
            stalls = 0
          function frame(t) {
            frames++
            if (t - previous > 80) stalls++
            previous = t
            if (t - start < 8400) requestAnimationFrame(frame)
            else resolve([Math.round((frames * 10000) / (t - start)) / 10, stalls])
          }
          requestAnimationFrame(frame)
        }),
    )
    log('fps, stalls', JSON.stringify(fps))
    await page.locator('#card').waitFor({ state: 'hidden', timeout: 70000 })
    const result = await page.locator('#toast').innerText()
    log('ending', result)
    await page.screenshot({ path: '.test/finish.png' })
    if (!result.includes('家务已完成')) throw Error('Native water task incomplete')
    await tour('court', 'Ⅰ')
    const care = async (tab) => {
      await page.keyboard.press('6')
      await act('family-' + tab)
    }
    await page.keyboard.press('7')
    await page.waitForFunction(() => document.querySelector('#roomName')?.textContent === '厨房水槽')
    await sleep(350)
    await page.screenshot({ path: '.test/native-sink-empty.png' })
    await act('run-meal')
    await page.waitForSelector('#dock[data-mode=busy]')
    await page.waitForSelector('[data-do=answer-0]', { timeout: 65000 })
    await act('answer-0')
    await page.locator('#card').waitFor({ state: 'hidden' })
    await page.keyboard.press('7')
    await page.waitForFunction(() => document.querySelector('#roomName')?.textContent === '厨房水槽')
    await page.locator('#toast').waitFor({ state: 'hidden' })
    await page.screenshot({ path: '.test/native-sink.png' })
    log('sink closeup and plate return OK')
    await care('pet')
    await sleep(1050)
    await page.screenshot({ path: '.test/native-care.png' })
    await act('family-run-pet')
    await page.waitForSelector('#dock[data-mode=busy]')
    await page.keyboard.press('x')
    await page.waitForSelector('[data-do=family-clear]')
    log('stop', await page.locator('#careAlert').innerText())
    await act('family-clear')
    await page.waitForFunction(
      () => document.querySelector('#action-detail')?.textContent?.includes('饮水机正在补水'),
      null,
      { timeout: 55000 },
    )
    await page.keyboard.press('8')
    await page.waitForFunction(() => document.querySelector('#roomName')?.textContent === '橘猫水碗')
    await sleep(860)
    await page.screenshot({ path: '.test/native-bowl.png' })
    log('bowl closeup during refill OK')
    await page.locator('#card').waitFor({ state: 'hidden', timeout: 55000 })
    const drink = await page.locator('#toast').innerText()
    log('station', drink)
    if (!drink.includes('91%')) throw Error('Water level mismatch')
    await care('elder')
    await act('family-run-night')
    await page.waitForSelector('#dock[data-mode=busy]')
    await page.locator('#card').waitFor({ state: 'hidden' })
    const guide = await page.locator('#toast').innerText()
    log('guide', guide)
    if (!guide.includes('模拟通道可达')) throw Error('Path was unexpectedly blocked')
    await page.keyboard.press('6')
    await act('family-viewnight')
    await sleep(1950)
    await page.keyboard.press('6')
    await page.screenshot({ path: '.test/native-guide.png' })
    await act('family-run-checkin')
    await page.waitForSelector('[data-do=answer-1]', { timeout: 55000 })
    await sleep(800)
    await page.screenshot({ path: '.test/native-greeting.png' })
    await act('answer-1')
    await page.waitForSelector('[data-do=family-ack]')
    log('request', await page.locator('#careAlert').innerText())
    await act('family-ack')
    await care('child')
    await act('family-on')
    await page.keyboard.press('Escape')
    await tour('villa', 'Ⅳ')
    await page.keyboard.press('5')
    await page.waitForSelector('#bathBar:visible')
    if (!(await page.locator('#bath-fill').isDisabled())) throw Error('Guard lost on home change')
    await page.keyboard.press('6')
    await act('family-unlock')
    await act('family-off')
    await page.keyboard.press('Escape')
    await page.waitForSelector('#bathBar:visible #bath-fill:enabled')
    await page.locator('#bath-fill').click()
    await page.waitForSelector('#bath-fill[aria-pressed=true]')
    await page.locator('#bath-fill').click()
    await page.waitForSelector('#bath-fill[aria-pressed=false]')
    log('child mode transfer and explicit unlock OK')
    await tour('court', 'Ⅰ')
    await command('水碗里不剩什么水了')
    await page.waitForSelector('[data-do=accept]')
    if (!(await page.locator('#card').innerText()).includes('橘猫饮水'))
      throw Error('Station was not recognized')
    await act('decline')
    await command('不要再给猫补水')
    await page.waitForSelector('.panel.family .care-message')
    if (await page.locator('[data-do=accept]').isVisible()) throw Error('Negation ignored')
    await page.keyboard.press('Escape')
    log('on-device water request and negation OK')
  }
  await command('收空盘擦桌子')
  await page.waitForSelector('#dock[data-mode=busy]')
  if (!(await page.innerText('#action-title')).includes('整理餐桌')) throw Error('Cleanup became placement')
  await act('stop')
  await page.waitForSelector('#dock[data-mode=idle]')
  log('Explicit plate cleanup remains a full meal task OK')
  await command('把书放到卧室里')
  await page.waitForSelector('#panel [data-do=run-bookDesk]')
  if (await page.locator('#dock[data-mode=busy]').isVisible()) throw Error('Ambiguity started a transfer')
  await page.keyboard.press('Escape')
  await command('把书放到书架上')
  await page.waitForSelector('#dock[data-mode=busy]')
  if (!(await page.innerText('#action-title')).includes('书房书架')) throw Error('Lost requested destination')
  await page.waitForSelector('#dock[data-mode=idle]', { timeout: 75000 })
  if (!(await page.innerText('#toast')).includes('家务已完成')) throw Error('Book transfer failed')
  await page.keyboard.press('0')
  await page.waitForSelector('#toast:empty', { state: 'attached' })
  await sleep(500)
  await page.screenshot({ path: '.test/native-book.png' })
  // A real pointer hit on the transferred book at the centre of the shelf close-up.
  const size = await page.evaluate(() => [innerWidth, innerHeight])
  await page.mouse.click(size[0] * 0.5, size[1] * 0.61)
  await page.waitForSelector('#panel [data-do="run-bookDesk"]', { timeout: 4500 })
  const support = page.locator('#panel [data-do=careful-book]')
  await support.waitFor()
  if (!(await support.innerText()).includes('已开启')) throw Error('Missing default book support')
  await support.click()
  if (!(await support.innerText()).includes('已关闭')) throw Error('Cannot disable book support')
  await support.click()
  if (!(await support.innerText()).includes('已开启')) throw Error('Cannot enable book support')
  log('Book support toggle in EXE OK')
  await page.screenshot({ path: '.test/native-targets.png' })
  await act('direct-book')
  await page.waitForSelector('#panel [data-do="place-book-书架"]', { timeout: 4500 })
  if ((await page.locator('#panel .targets button').count()) !== 8)
    throw Error('Sandbox target list is incomplete')
  await act('send-book')
  if ((await page.locator('#panel .targets button').count()) !== 8)
    throw Error('Robot target list is incomplete')
  await act('run-bookDesk')
  await page.waitForSelector('#dock[data-mode=busy]')
  if (!(await page.innerText('#action-title')).includes('书桌'))
    throw Error('Clicked desk did not start transfer')
  await act('rate')
  await act('rate')
  await page.waitForSelector('#dock[data-mode=idle]', { timeout: 75000 })
  if (!(await page.innerText('#toast')).includes('家务已完成')) throw Error('Shelf to desk failed')
  log('Book request, clarification, picking and assigning a destination OK')
  await command('把书放到茶几上')
  await page.waitForSelector('#dock[data-mode=busy]')
  await act('rate')
  await page.waitForFunction(
    () => /换个落点|避开/.test(document.querySelector('#action-detail')?.textContent || ''),
    null,
    { timeout: 75000 },
  )
  await page.screenshot({ path: '.test/native-avoid.jpg', quality: 95 })
  await page.waitForSelector('#dock[data-mode=idle]', { timeout: 65000 })
  if (!(await page.innerText('#toast')).includes('家务已完成')) throw Error('Cluttered table delivery failed')
  log('Avoided a neighbouring item and finished on the requested table in EXE OK')
  await command('把小熊放到书架上')
  await page.waitForSelector('#dock[data-mode=busy]')
  await act('rate')
  await act('rate')
  if (!(await page.innerText('#action-title')).includes('小熊放到书房书架'))
    throw Error('Lost toy destination')
  await page.waitForSelector('#dock[data-mode=idle]', { timeout: 75000 })
  if (!(await page.innerText('#toast')).includes('家务已完成')) throw Error('Toy transfer failed')
  await page.keyboard.press('0')
  await page.waitForSelector('#toast:empty', { state: 'attached' })
  await sleep(520)
  await page.screenshot({ path: '.test/native-shelf-toy.png' })
  await command('把文件放到书架上')
  await page.waitForSelector('[data-do=answer-1]', { timeout: 10000 })
  if (!(await page.innerText('#response')).includes('书架的放置位置被占用'))
    throw Error('Shelf was not protected')
  await page.screenshot({ path: '.test/native-shelf-blocked.png' })
  await act('answer-1')
  await page.waitForSelector('#dock[data-mode=idle]')
  log('Toy on shelf and refusing to overwrite it with a file OK')
  await page.keyboard.press('n')
  await act('inspect-bedMain')
  await act('rumple-bedMain')
  await act('run-bedMain')
  await page.waitForSelector('#dock[data-mode=busy]')
  await page.waitForFunction(() => document.querySelector('#roomName')?.innerText === '主卧整理特写', null, {
    timeout: 85000,
  })
  await sleep(650)
  await page.screenshot({ path: '.test/native-bedmaking.jpg' })
  await page.waitForSelector('#dock[data-mode=idle]', { timeout: 40000 })
  await page.keyboard.press('n')
  if (!(await page.locator('[data-do=inspect-bedMain]').innerText()).includes('已整理'))
    throw Error('bed not marked made')
  await page.keyboard.press('Escape')
  log('Bed making, closeup and room status in EXE OK')
  await page.keyboard.press('y')
  await page.waitForSelector('.drink-menu')
  await act('drinkView')
  await page.waitForFunction(() => document.querySelector('#roomName')?.innerText === '饮水机')
  await act('drinks')
  await act('run-orangeDesk')
  await page.waitForSelector('#dock[data-mode=busy]')
  await page.waitForFunction(() => document.querySelector('#roomName')?.innerText === '饮水机特写', null, {
    timeout: 75000,
  })
  const drinkPhase = (label) =>
    page.waitForFunction(
      (text) => document.querySelector('#action-detail')?.textContent?.includes(text),
      label,
      { timeout: 12000 },
    )
  await drinkPhase('杯口对准出水口')
  await drinkPhase('接取橙汁')
  await sleep(430)
  await page.screenshot({ path: '.test/native-drink.jpg' })
  await drinkPhase('水平取出随行杯')
  await page.waitForSelector('#dock[data-mode=idle]', { timeout: 75000 })
  await act('drinks')
  const serving = await page.innerText('.drink-line')
  if (!serving.includes('橙汁') || !serving.includes('书桌')) throw Error('Orange juice not delivered')
  await page.waitForSelector('[data-do=run-emptyMug]')
  await page.screenshot({ path: '.test/native-cup-menu.jpg' })
  await act('run-rinseMug')
  await page.waitForSelector('#dock[data-mode=busy]')
  await page.waitForFunction(
    () => document.querySelector('#action-detail')?.textContent?.includes('倒掉剩余饮料'),
    null,
    { timeout: 75000 },
  )
  await sleep(410)
  await page.screenshot({ path: '.test/native-pour.jpg' })
  await drinkPhase('感应出水')
  await sleep(390)
  await page.screenshot({ path: '.test/native-rinse.jpg' })
  await drinkPhase('倒净冲洗水')
  await page.waitForSelector('#dock[data-mode=idle]', { timeout: 75000 })
  await act('drinks')
  const clean = await page.innerText('.drink-line')
  if (!clean.includes('空杯') || !clean.includes('已冲洗')) throw Error('Cup is not rinsed: ' + clean)
  await page.keyboard.press('Escape')
  log('Dispenser closeup, entry, orange juice, withdrawal, drop-off and rinsing in EXE OK')
  await command('客厅')
  await page.waitForSelector('#panel [data-do=run-waitLounge]')
  if (
    !(await page.isVisible('#panel [data-do=run-tidy]')) ||
    !(await page.isVisible('#dock[data-mode=idle]'))
  )
    throw Error('Room mention must offer a choice before moving')
  await sleep(420)
  await page.screenshot({ path: '.test/native-wait-choice.jpg', quality: 95 })
  await page.keyboard.press('Escape')
  await command('我想让他去客厅呆着')
  await page.waitForSelector('#dock[data-mode=busy]')
  if ((await page.innerText('#action-title')) !== '去客厅等候') throw Error('Movement became a chore')
  await page.waitForSelector('#dock[data-mode=idle]', { timeout: 75000 })
  await page.waitForFunction(
    () =>
      document.querySelector('#statusTitle')?.textContent === '客厅 · 待命' &&
      document.querySelector('#toast')?.textContent === '我在客厅等你',
  )
  await sleep(290)
  await page.screenshot({ path: '.test/native-wait.jpg', quality: 95 })
  await command('我刚收拾过客厅')
  await page.waitForSelector('#toast:text("我留在原地")')
  if (!(await page.isVisible('#dock[data-mode=idle]'))) throw Error('Narrative started a chore')
  log('Room choice, wait in lounge after desk delivery, stay idle on a statement in EXE OK')
  await command('等我回家再去书房等我')
  await act('accept')
  await page.waitForSelector('#response [data-do^=signal-]')
  await act('agenda')
  await page.fill('#command', '去客厅等我')
  await page.click('#send')
  await act('agenda-add')
  await page.waitForSelector('#agenda-rows .agenda-row:nth-child(2)')
  if (!(await page.innerText('#agenda-rows')).match(/等你回家.*去书房等候.*去客厅等候/s))
    throw Error('Task order changed in native app')
  await page.mouse.move(25, 125)
  await sleep(400)
  await page.screenshot({ path: '.test/native-queue.jpg', quality: 95 })
  await page.keyboard.press('Escape')
  await page.locator('#response [data-do^=signal-]').click()
  await page.waitForSelector('#action-title:text("去书房等候")')
  await page.waitForSelector('#dock[data-mode=idle]', { timeout: 85000 })
  await page.waitForFunction(
    () =>
      document.querySelector('#toast')?.textContent === '我在客厅等你' &&
      document.querySelector('#statusTitle')?.textContent === '客厅 · 待命',
  )
  log('Conditional wait, append, acknowledge and both destinations in EXE OK')
  if (process.env.LAB_TEST === 'probe') {
    await page.locator('#server').click()
    await page.locator('[data-do=mode-hybrid]').click()
    await page.waitForFunction(() => document.querySelector('#connection')?.textContent !== '正在连接实验室')
    log('optional SSH readiness', await page.locator('#connection').innerText())
    await page.locator('#server').click()
    await page.locator('[data-do=mode-tiny]').click()
    await page.waitForFunction(() => document.querySelector('#connection')?.textContent === '本地小模型')
  }
  if (process.env.LAB_TEST === '1') {
    await page.locator('#server').click()
    await page.locator('[data-do=mode-hybrid]').click()
    await page.waitForFunction(() => document.querySelector('#connection')?.textContent === '混合模式')
    await page.locator('[data-do=compose]').click()
    await page.locator('#command').fill('先清理餐桌，接着去书房送水，不要动客厅。')
    await page.locator('#send').click()
    await page.locator('[data-do=accept]').waitFor({ timeout: 20000 })
    log('lab plan', await page.locator('#card').innerText())
    const text = await page.locator('#card').innerText()
    if (!text.includes('整理餐桌　→　送常温水到书房')) throw Error('Unexpected lab plan')
    await page.locator('[data-do=decline]').click()
  }
  await page
    .locator('#exit')
    .click({ noWaitAfter: true })
    .catch(() => {})
  log(await Promise.race([exited, sleep(3500).then(() => 'still running')]))
} catch (err) {
  log('failure', err.message)
  if (page)
    log(
      await page
        .locator('body')
        .innerText({ timeout: 3000 })
        .catch(() => '-'),
    )
  process.exitCode = 1
} finally {
  if (b) await b.close().catch(() => {})
  if (app.exitCode === null) app.kill()
}
