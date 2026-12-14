import fs from 'node:fs'
import assert from 'node:assert/strict'
const version = JSON.parse(fs.readFileSync('package.json', 'utf8')).version
const id = '全屋避碰与洗杯-' + version
const homes = { court: 'Ⅰ', loft: 'Ⅱ', garden: 'Ⅲ', villa: 'Ⅳ' }
const read = (stem) => JSON.parse(fs.readFileSync('.test/' + stem + '.json', 'utf8'))
const results = [],
  coverage = [],
  cups = [],
  info = [],
  states = []
const digits = (n) => n.toLocaleString('en-US')
const sum = (rows, key) => rows.reduce((v, r) => v + r[key], 0)
const drink = read('drink-summary')
const labels = {
  empty: '书桌满杯倒空、暂停再继续',
  rinse: '余饮 257 mL 后冲洗',
  rinseDry: '空杯冲洗',
  rinseBlocked: '餐桌满杯、沥水架被占用',
  alreadyEmpty: '空杯直接倒空',
  cancelPour: '倾倒中取消',
  cancelRinse: '冲洗中取消',
  switch: '换口味前冲洗后接柠檬茶',
}
for (const [key, name] of Object.entries(homes)) {
  const house = read('home-parts-' + key),
    matrix = read('matrix-fresh-' + key),
    cup = read('cup-check-' + key)
  const clearance = read('clearance-' + key)
  const orders = drink.find((r) => r.id === key).rows
  const { parts, indexed, dispenser, leaves, drawers, samples, stale } = house
  assert.equal(stale, 0)
  assert.equal(parts, indexed)
  assert.deepEqual(house.parked, [])
  assert.deepEqual(house.failures, [])
  assert.deepEqual(cup.failures, [])
  assert.equal(cup.results.length, 8)
  assert.equal(cup.language.length, 19)
  assert.equal(clearance.length, 9)
  assert.ok(clearance.some((r) => r.returnFrames > 0))
  assert.ok(clearance.every((r) => !r.fail))
  assert.equal(orders.length, 8)
  assert.equal(new Set(matrix.map((r) => r.id)).size, 64)
  assert.equal(matrix.length, 64)
  for (const r of matrix) {
    assert.equal(r.parts, parts)
    assert.ok(r.ok && r.audited > 0 && r.bodyFrames > 0 && !r.bodyHits && !r.overlaps, JSON.stringify(r))
    results.push([
      name,
      r.id,
      r.request,
      r.target,
      r.bodyFrames,
      r.audited,
      r.bodyHits,
      r.overlaps,
      r.frames,
      ...r.position,
      '通过',
    ])
  }
  for (const [kind, count] of house.states) states.push([name, kind, count])
  for (const r of cup.results) {
    assert.equal(r.overlaps, 0)
    cups.push([
      name,
      labels[r.name],
      r.bodyFrames,
      r.audit,
      r.overlaps,
      r.drink,
      r.faucet,
      r.gray,
      ((r.peak * 180) / Math.PI).toFixed(1),
      r.ml.toFixed(2),
      r.rinsed ? '是' : '否',
      '通过',
    ])
  }
  const body = sum(matrix, 'bodyFrames'),
    arms = sum(matrix, 'audited')
  info.push({ parts, samples, leaves, drawers, body, arms, dispenser })
  coverage.push(
    '| ' +
      [
        name,
        digits(parts),
        dispenser,
        leaves,
        drawers,
        digits(samples),
        '64/64',
        digits(body),
        digits(arms),
        '0',
      ].join(' | ') +
      ' |',
  )
}
const output = '测试报告/'
fs.mkdirSync(output, { recursive: true })
function csv(name, title, rows) {
  const text = [title, ...rows]
    .map((row) => row.map((value) => '"' + String(value).replaceAll('"', '""') + '"').join(','))
    .join('\r\n')
  fs.writeFileSync(output + name + '.csv', '\uFEFF' + text + '\r\n')
}
csv(
  id,
  [
    '住宅',
    '任务',
    '指令',
    '支撑面',
    '机身检测帧',
    '手臂与持物检测帧',
    '机身穿入帧',
    '手臂与持物穿入帧',
    '视觉帧',
    '落点 X (m)',
    '落点 Y (m)',
    '落点 Z (m)',
    '结果',
  ],
  results,
)
csv(
  '倒饮料与冲洗-' + version,
  [
    '住宅',
    '情境',
    '机身帧',
    '操作帧',
    '穿入帧',
    '饮料排放帧',
    '注水帧',
    '冲洗水排放帧',
    '最大倾角 (°)',
    '结束余量 (mL)',
    '已冲洗标记',
    '结果',
  ],
  cups,
)
const n = (k) => digits(sum(info, k))
const lines = [
  '# 全屋碰撞与随行杯验收 · ' + version,
  '',
  '2026 年 12 月 14 日，Windows 本机 Chrome，仿真步长 1/60 秒。四套住宅共完成 256 组取放，另完成 36 组拥挤场景、32 组饮水机接水和 32 组随行杯任务。以上检查均通过。',
  '',
  '## 模型覆盖与取放结果',
  '',
  '| 住宅 | 零件碰撞体 | 饮水机专用形体 | 柜门及抽屉 | 其中抽屉 | 探测次数 | 取放 | 机身检测帧 | 操作检测帧 | 非预期穿入帧 |',
  '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
  ...coverage,
  '| 合计 | ' +
    ['parts', 'dispenser', 'leaves', 'drawers', 'samples'].map(n).join(' | ') +
    ' | 256/256 | ' +
    n('body') +
    ' | ' +
    n('arms') +
    ' | 0 |',
  '',
  '机身和手臂在同一帧可以各接受一次检查，两列不能相加当作模拟时长。零件数按碰撞体计，曲管等零件会拆成多段。柜门及抽屉列统计整屋储物柜，冰箱抽屉和独立厨柜抽屉另做开合测试。',
  '',
  '### 检查内容',
  '',
  '- **取放**　每户从相同初始布置分别执行 8 件物品 × 8 个位置。覆盖瓶装水、遥控器、精装书、小熊玩具、空餐盘、半杯咖啡、私人文件和随行杯。目的地包括书桌、电视柜、厨房台面、书架、餐桌、冰箱冷藏层、沥水架、茶几。校验中文指令、真实取起、视觉观测、最终支撑、冰箱关门和其他物品的位移。[逐项记录](./' +
    id +
    '.csv)。',
  '- **零件**　从局部 X 轴两侧，用半径 2.5 毫米的小球探测每个形体的近点与外侧间隙。只接受指定零件的命中。重复检查活动部件移动后的位置和旧索引清理，覆盖储物柜、冰箱门和抽屉、室内移门、入户门、马桶盖与座圈、开关、插头、可拖家具、别墅升降平台。饮水机另用固定刚体做中心探测和实际接水轨迹检查。探测次数是形体查询次数，并非家务次数。',
  '- **拥挤场景**　检查瓶子挡手、拿起后增加障碍、接近时目的地被占、杯把受阻、停下等待并重新规划。四户均在文件夹转向入架后存档、读档并再次取出送到书桌。[高瓶与抓取间距](./抓取与搬运避碰-' +
    version +
    '.md)。',
  '- **饮品**　各户检查 8 组接水和 8 组倒饮料、冲洗、换饮品或中途停止。输入 19 种命令与反例，含否定句。确认倾倒位置、水流启停、杯内余量、暂停、取消、读档、沥水架占用和最后放稳。[逐项记录](./倒饮料与冲洗-' +
    version +
    '.csv)。',
  '',
  '### 这轮修正',
  '',
  '- 关冰箱时沿门扇自由端移动，抓把手的那只手允许指掌贴住握杆，门板和置物架仍参与检查。别墅额外为宠物饮水站留出退路。',
  '- 文件夹旁有高瓶时，先从可接近的一侧握住，必要时转向后居中送入书架。别墅厨房放下物品时给收肘预留岛台侧间隙。',
  '- 室内移门、开关、插头和抽屉跟随活动件刷新。排除提示光圈、不可见点击框等显示辅助物，按弧度细分大地毯的绣线，避免误拦底盘。',
  '- 中途停止时关水、复位杯子并清除残余角速度。正在倒掉的饮料保留实际余量，冲洗到一半不会标成已经洗好。',
  '',
  '### 如何理解零穿入',
  '',
  '机身用分段圆柱，手臂与指节用关节胶囊，手中物使用物理形体和独立杯把轮廓。环境采用定向包围盒、圆柱、球体和分段胶囊。操作帧检查任务使用的手臂、手掌、手指和持物。接触容差为持物 0.65 毫米、机身 1 毫米、手臂和手部 1.5 毫米。正常承托和抓握接触允许存在。杯内余量随倾角变化，水流以动画呈现，未模拟完整流体动力学或实际去污效果。',
  '',
  '结果只覆盖上述取放、扰动和零件位置，不包含任意两件固定装饰之间的全排列、所有手工改造的户型、每个三角面的连续碰撞或软体变形。',
  '',
  '## 本机复测',
  '',
  '在项目目录运行 npm.cmd run test:home、npm.cmd run test:matrix、npm.cmd run test:clearance、npm.cmd run test:dispenser 和 npm.cmd run test:cup。需要本机 Chrome 与已安装的项目依赖。全部通过后运行 node tools/house-report.mjs 汇总。',
  '',
]
fs.writeFileSync(output + id + '.md', lines.join('\n'))
console.log(JSON.stringify(info), n('body'), n('arms'))
