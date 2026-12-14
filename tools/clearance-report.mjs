// Produce a summary from the four completed runs, without averaging away failures.
import fs from 'node:fs'
import assert from 'node:assert/strict'
const version = JSON.parse(fs.readFileSync('package.json', 'utf8')).version
const homes = { court: 'Ⅰ', loft: 'Ⅱ', garden: 'Ⅲ', villa: 'Ⅳ' }
const rows = Object.keys(homes).flatMap((id) => {
  const list = JSON.parse(fs.readFileSync('.test/clearance-' + id + '.json', 'utf8'))
  assert.equal(list.length, 9)
  for (const r of list) assert.ok(r.home === id && !r.fail && r.held > 0)
  return list
})
const minimum = Math.min(...rows.filter((r) => r.gap !== null).map((r) => r.gap))
const maximum = Math.max(...rows.map((r) => r.drift))
const lines = [
  '# 抓取与搬运避碰测试 · ' + version,
  '',
  '四套住宅每套测试 9 种摆放方式，共 ' +
    rows.length +
    ' 组通过。机器人必须把指定物品放稳在指定家具上，不能靠推开旁边的物品完成任务。',
  '',
  '## 怎样复现',
  '',
  '按 B 进入布置模式。可以把瓶装水放到餐桌上，再拖到餐盘和机器人之间，给盘子边缘留一小段空隙。按 B 退出布置，点选餐盘，选择「机器人搬运」和「沥水架」。另一个例子是把水瓶放在咖啡杯把外侧，等机器人指出受阻位置后挪走水瓶，点「重新检查」。',
  '',
  '## 观察结果',
  '',
  '- 抬餐盘时临时放入高瓶，机器人重新检查路径并抬高餐盘。书桌落点旁临时加瓶，机器人改用书桌上的其他位置。咖啡杯把被堵时，机器人在抓取前停下，等住户挪开水瓶后继续原任务。',
  '- 在每秒 60 步的物理仿真中，手持物与其他可搬物品的刚体之间，测得的最小间距为 ' +
    minimum.toFixed(2) +
    ' 毫米。未测到重叠。其他物品最大位移为 ' +
    maximum.toFixed(2) +
    ' 毫米，包括物品放稳时的微小下沉。人为移动高瓶后从新的位置起算。',
  '',
  '## 逐项记录',
  '',
  '| 住宅 | 场景 | 动作记录 | 最小物品间距（毫米） | 旁物最大位移（毫米） |',
  '| --- | --- | --- | ---: | ---: |',
  ...rows.map(
    (r) =>
      '| ' +
      [
        homes[r.home],
        r.name,
        r.action.map((x) => (x === '等待你的选择' ? '停下询问，移开后重试' : x)).join(' → ') || '直接通过',
        r.gap === null ? '超过 100' : r.gap.toFixed(2),
        r.drift.toFixed(2),
      ].join(' | ') +
      ' |',
  ),
  '',
  '间距按 Rapier 中的手持物刚体与邻近刚体逐步计算，查询上限为 100 毫米。另用指垫、掌面和前臂采样点检查活动手臂，确认碰撞组在搬运时仍开启。程序规划时对杯把单独留出空间。数字不代表可见网格上每个顶点的间距，也没有覆盖所有装饰品。',
  '',
  '运行 `npm.cmd run test:clearance` 可以重做这组测试。详见[脚本](../tools/clearance-check.mjs)。',
  '',
]
fs.mkdirSync('测试报告', { recursive: true })
fs.writeFileSync('测试报告/抓取与搬运避碰-' + version + '.md', lines.join('\n'))
