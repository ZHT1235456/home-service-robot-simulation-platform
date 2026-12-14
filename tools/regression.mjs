// Launch an isolated local server and run two browser workers at most.
// All test expectations live in the test files, outside the desktop bundle.
import fs from 'node:fs'
import { spawn } from 'node:child_process'
import { createServer } from 'vite'
import { labels, furniture } from './delivery-cases.mjs'

const version = JSON.parse(fs.readFileSync('package.json', 'utf8')).version
const homes = { court: 'Ⅰ', loft: 'Ⅱ', garden: 'Ⅲ', villa: 'Ⅳ' }
const server = await createServer({
  logLevel: 'error',
  // Restrict the initial scan to the app entry. The workspace can contain
  // thousands of files from Rust builds, recordings and WebView2 test profiles.
  optimizeDeps: { entries: ['index.html'] },
  cacheDir: '.test/vite-regression',
  // Let the OS pick a free loopback port on each run. Workers take the
  // resolved URL below, so a reserved Windows port cannot block a rerun.
  server: { host: '127.0.0.1', port: 0, strictPort: false, watch: null, hmr: false, open: false },
})
const dir = '.test'
fs.mkdirSync(dir, { recursive: true })
const read = (name) => JSON.parse(fs.readFileSync(dir + '/' + name + '.json', 'utf8'))
const results = []
const run = async (name, home) => {
  const matrix = name === 'delivery-matrix'
  const tag = matrix ? 'matrix-' + home : home ? 'scenarios-' + home : name
  const origin = server.resolvedUrls.local[0].replace(/\/$/, '')
  const env = {
    ...process.env,
    TEST_ORIGIN: origin,
    TEST_URL: origin + '/?test&house=' + home,
    FROM: '0',
    COUNT: '20',
  }
  delete env.HOMES
  delete env.ONLY
  if (name === 'delivery-menu') fs.rmSync(dir + '/delivery-menu.json', { force: true })
  if (matrix) {
    delete env.MATRIX_ONLY
    env.MATRIX_MODE = home
    for (const id of Object.keys(homes)) fs.rmSync(dir + '/' + tag + '-' + id + '.json', { force: true })
  }
  // A crash must never turn an earlier green report into the current result.
  console.log('开始', tag)
  const log = dir + '/regression-' + tag + '.log'
  const fd = fs.openSync(log, 'w')
  let code
  try {
    code = await new Promise((resolve, reject) => {
      const child = spawn(process.execPath, ['tools/' + name + '.mjs'], {
        env,
        stdio: ['ignore', fd, fd],
        windowsHide: true,
      })
      child.once('error', reject)
      child.once('close', resolve)
    })
  } finally {
    fs.closeSync(fd)
  }
  const record = { tag, code, log }
  results.push(record)
  console.log(code === 0 ? '通过' : '失败', tag, log)
}
try {
  await server.listen()
  await server.warmupRequest('/src/main.ts')
  await server.waitForRequestsIdle()
  const jobs = [
    ['intent-check'],
    ['placement-language'],
    ['delivery-matrix', 'fresh'],
    ['delivery-matrix', 'chain'],
    ['delivery-matrix', 'extras'],
    ['placement-check'],
    ['delivery-menu'],
    ...Object.keys(homes).map((h) => ['scenarios', h]),
  ]
  const worker = async () => {
    while (jobs.length) await run(...jobs.shift())
  }
  await Promise.all([worker(), worker()])
  const failed = results.filter((r) => r.code !== 0)
  fs.writeFileSync(dir + '/last-regression.json', JSON.stringify({ version, results }, null, 2))
  if (failed.length) throw Error('测试未通过。请查看 ' + failed.map((r) => r.log).join('、'))
  const language = read('placement-language')
  const menu = read('delivery-menu')
  const records = Object.keys(homes).map((id) => {
    const basic = read('scenarios-' + id),
      book = read('placement-' + id),
      fresh = read('matrix-fresh-' + id),
      chain = read('matrix-chain-' + id),
      extras = read('matrix-extras-' + id)
    const ids = Object.keys(labels).flatMap((k) => Object.keys(furniture).map((site) => k + site))
    const buttons = menu.filter((row) => row.home === id)
    if (
      buttons.length !== ids.length ||
      ids.some((key) => !buttons.some((row) => row.id === key && row.robot && row.sandbox))
    )
      throw Error('物品面板记录不完整 ' + id)
    for (const pass of [fresh, chain]) {
      if (
        pass.length !== ids.length ||
        pass.some(
          (row, i) =>
            !row.ok ||
            row.id !== ids[i] ||
            row.frames <= 0 ||
            row.position?.length !== 3 ||
            row.from?.length !== 3,
        )
      )
        throw Error('指定搬运记录缺失或落点有误 ' + id)
    }
    if (extras.length < 12 || extras.some((r) => !r.ok)) throw Error('组合指令测试不完整 ' + id)
    const parsed = language.runs.filter((run) => run.home === id)
    if (
      parsed.length !== 2 ||
      parsed.some((r) => r.errors.length || r.total !== language.distinct) ||
      basic.length !== 60 ||
      book.length < 24 ||
      [...basic, ...book].some((r) => !r.ok)
    )
      throw Error('结果缺失或与预期不符 ' + id)
    const sample = book.find((r) => r.index === 0)
    if (sample?.room !== '书房' || !(sample.maxGapMM < 1)) throw Error('书架复核失败 ' + id)
    return {
      id,
      name: homes[id],
      book,
      basic,
      sample,
      fresh,
      chain,
      extras,
      language: parsed.reduce((n, r) => n + r.total, 0),
    }
  })
  const count = (k) => records.reduce((n, r) => n + r[k].length, 0)
  const checks = records.reduce((n, r) => n + r.language, 0)
  const totals =
    '共 ' +
    language.distinct +
    ' 条不同中文指令，四套住宅、两种本地模式累计完成 ' +
    checks +
    ' 次解析检查。另有 ' +
    count('book') +
    ' 组送书相关场景和 ' +
    count('basic') +
    ' 组日常家务场景，全部通过。'
  const moves = count('fresh') + count('chain')
  const csvName = '搬运明细-' + version + '.csv'
  const csv = [
    [
      '住宅',
      '场景',
      '物品',
      '目标',
      '输入',
      '起点X (m)',
      '起点Y (m)',
      '起点Z (m)',
      '落点X (m)',
      '落点Y (m)',
      '落点Z (m)',
      '视觉帧数',
      '仿真步数',
      '结果',
    ],
  ]
  for (const r of records)
    for (const mode of ['fresh', 'chain'])
      for (const row of r[mode]) {
        const k = Object.keys(labels).find((k) => row.id.startsWith(k))
        csv.push([
          r.name,
          mode === 'fresh' ? '独立搬运' : '连续换位',
          labels[k],
          row.target,
          row.request,
          ...row.from,
          ...row.position,
          row.frames,
          row.ticks,
          '通过',
        ])
      }
  const headline =
    Object.keys(labels).length +
    ' 件物品 × ' +
    Object.keys(furniture).length +
    ' 个位置 × ' +
    records.length +
    ' 套住宅，共 ' +
    count('fresh') +
    ' 个组合。两轮机器人搬运 ' +
    moves +
    ' 次全部通过。另有 ' +
    count('fresh') +
    ' 次直接摆放和读档复核，以及 ' +
    count('extras') +
    ' 组复合指令、占位和读档后取物测试，全部通过。'
  const message = [
    '# 中文指令与实际落点 · ' + version,
    '',
    headline,
    '',
    '[下载逐次搬运明细](./' + csvName + ')，含中文指令、起止坐标、视觉帧数和仿真步数。',
    '',
    '## 逐件核对',
    '',
    '每格是通过次数与应测次数。每套住宅各跑一次独立搬运和一次连续换位。',
    '',
    '| 物品 | ' + Object.values(furniture).join(' | ') + ' |',
    '| --- | ' + '---: | '.repeat(Object.keys(furniture).length),
    ...Object.entries(labels).map(
      ([k, name]) =>
        '| ' +
        name +
        ' | ' +
        Object.keys(furniture)
          .map((site) => {
            const trials = records
              .flatMap((r) => [...r.fresh, ...r.chain])
              .filter((row) => row.id === k + site)
            return trials.filter((row) => row.ok).length + '/' + 2 * records.length
          })
          .join(' | ') +
        ' |',
    ),
    '',
    '| 住宅 | 独立搬运 | 连续换位 | 直接摆放与读档 | 复合与异常场景 |',
    '| --- | ---: | ---: | ---: | ---: |',
    ...records.map(
      (r) =>
        '| ' + [r.name, r.fresh.length, r.chain.length, r.fresh.length, r.extras.length].join(' | ') + ' |',
    ),
    '',
    '- 独立搬运每次还原初始住宅。物品已在目标处时，先移到另一处，要求机器人必须抓取。连续换位让同一件物品按表头顺序依次经过八个位置。',
    '- 指令经本地解析进入任务图。在浏览器中以每秒 60 步推进仿真，检查实际抓取的物品、底面范围、高度、静止状态、物理接触和可见模型支撑。实体面测五点，镂空沥水架测中心并查物理接触。检查冰箱关门、桌面污迹保留及其余物品没有被移动。',
    '- 另在完整浏览器界面从点选回调打开物品面板，检查 ' +
      menu.length +
      ' 个机器人按钮是否启动对应任务，以及 ' +
      menu.length +
      ' 个沙盒按钮是否把物品放稳。按钮检查不计为完整搬运。',
    '- 每个组合另测沙盒直接摆放和存档还原。书架指定书房可用格，冰箱指定冷藏层。结果针对仿真中的七件可抓取物品和八个命名位置，不涵盖任意坐标、所有摆设或所有拥挤状态。',
    '',
    '## 复合指令、占位和读档后取物',
    '',
    '| 指令 | 测试准备 | 预期 | 通过住宅数 |',
    '| --- | --- | --- | ---: |',
    ...records[0].extras.map((c, i) => {
      const setup =
        Object.entries(c.setup ?? {})
          .map(([k, target]) => labels[k] + '在' + target + '，读档')
          .join('、') || '初始住宅'
      const expected = c.blocked
        ? '提示占位，取消后原样保留'
        : c.steps.map(([k, site]) => labels[k] + '到' + furniture[site]).join(' → ') || '不搬动'
      return (
        '| ' +
        [
          c.request,
          setup,
          expected,
          records.filter((r) => r.extras[i]?.ok && r.extras[i].request === c.request).length + '/4',
        ].join(' | ') +
        ' |'
      )
    }),
    '',
    '## 其他回归检查',
    '',
    totals,
    '',
    '## 原始问题复测',
    '',
    '从各住宅的初始状态输入「把书放到书架上」。验收程序独立检查书房内书柜的左侧第三层，记录书的底面和搁板之间的最大绝对偏差。位置按米记录，三个数依次为 X、Y、Z。',
    '',
    '| 住宅 | 解析检查 | 送书相关 | 日常家务 | 物品底面中心 | 五点最大偏差 |',
    '| --- | ---: | ---: | ---: | --- | ---: |',
    ...records.map(
      (r) =>
        '| ' +
        r.name +
        ' | ' +
        r.language +
        ' | ' +
        r.book.length +
        ' | ' +
        r.basic.length +
        ' | ' +
        r.sample.room +
        ' · ' +
        r.sample.actual.join('，') +
        ' | ' +
        r.sample.maxGapMM +
        ' mm |',
    ),
    '',
    '## 这些数字怎样理解',
    '',
    '- 中文指令包括模板组合和手写样例，按原文去重。相同指令在各套住宅的本地规则模式和本地小模型模式各跑一次。指令覆盖的功能相同，两种模式共用部分规则。结果仅代表此测试集。',
    '- 解析测试只检查任务、顺序、否定和澄清分支，不计为机器人搬运。送书场景从文本进入任务图，涉及确认时由测试按预期接受或取消。另用界面脚本验证混合模式的本地处理和断网回退，实验室连接在测试中使用模拟响应。',
    '- 送书检查包括茶几、电视柜、餐桌、厨房台面、书桌和书架起点，实际物体保持稳定，接触承托面，其他物品保持原位。书架额外检查画面中的书底中心与四角。占位后拒绝放手、取消、重复请求和不应执行的指令也算场景，不能将全部场景视为成功搬运次数。',
    '- 日常家务在每套住宅运行送水、整理餐桌和客厅收纳各 20 次，改变起点、照明、物品位置和餐椅位置。检查指定物品落点、物理支撑、私人物品位置以及各任务收尾状态。',
    '',
    '## 中文指令分类',
    '',
    ...Object.entries(language.groups).map(([key, n]) => '- ' + key + '　' + n + ' 条'),
    '',
    '## 送书场景逐项核对',
    '',
    '| 序号 | 输入 | 起点 | 预期 | 通过住宅数 |',
    '| ---: | --- | --- | --- | ---: |',
    ...records[0].book.map((c, i) => {
      const label =
        {
          already: '留在原位',
          occupied: '占位，取消并留在原位',
          retry: '腾空后放到书架',
          late: '途中占位，腾空后放到书架',
          cancel: '中途取消，恢复原位',
          negative: '否定，不执行',
          clarify: '询问，不执行',
          chain: '放到书架再回充',
          oldSave: '旧存档的书归架',
          moved: '移动后的茶几',
          exclude: '放到书架，保留小熊',
        }[c.variant] ?? c.expected
      return (
        '| ' +
        (i + 1) +
        ' | ' +
        c.text +
        ' | ' +
        c.source +
        ' | ' +
        label +
        ' | ' +
        records.filter((r) => r.book[i]?.ok).length +
        ' / 4 |'
      )
    }),
    '',
    '## 复测',
    '',
    '在项目根目录运行 npm.cmd run test:regression。需要项目依赖和本机 Chrome。测试会启动临时本地服务，完成后关闭。每次运行的状态记录在 .test/last-regression.json，各项日志名以 regression- 开头。失败时命令返回非零状态，本报告保留最近一次完整通过的结果。',
    '',
  ].join('\n')
  fs.mkdirSync('测试报告', { recursive: true })
  const path = '测试报告/指令与落点-' + version + '.md'
  fs.writeFileSync('测试报告/' + csvName, '\ufeff' + csv.map((row) => row.join(',')).join('\r\n') + '\r\n')
  fs.writeFileSync(path, message)
  console.log(headline)
  console.log(totals, path)
} finally {
  await server.close()
}
