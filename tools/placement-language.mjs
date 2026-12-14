// The expected task names are written here, not derived from the app's parser.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import fs from 'node:fs'

const cases = new Map()
function test(category, text, expected, issue) {
  const sample = { category, text, tasks: expected ? expected.split(',') : [], issue }
  if (cases.has(text)) assert.deepEqual(cases.get(text).tasks, sample.tasks)
  else cases.set(text, sample)
}
const destinations = {
  bookShelf: ['书架上', '书柜里', '书房的书架上', '书房书橱里'],
  bookDesk: ['书桌上', '写字台上', '书房的书桌上'],
  bookMedia: ['电视柜上', '客厅的电视柜上'],
  bookLounge: ['茶几上', '客厅的茶几上'],
  bookDining: ['餐桌上', '饭桌上', '餐厅的餐桌上'],
}
for (const [task, names] of Object.entries(destinations)) {
  for (const dest of names) {
    for (const what of [
      '书',
      '这本书',
      '精装书',
      '茶几上的书',
      '电视柜上的那本书',
      '书桌上的书籍',
      '书架上的书',
      '客厅里的课本',
    ]) {
      for (const verb of ['放到', '放回', '送到', '摆在', '拿到', '搁在']) {
        for (const prefix of ['把', '请帮我把', '麻烦你将'])
          test('指定落点', prefix + what + verb + dest, task)
      }
      for (const prefix of ['不要把', '请别把', '别再把']) test('禁止搬动', prefix + what + '放到' + dest, '')
    }
    for (const suffix of ['，再去充电', '，然后返回充电座'])
      test('先后顺序', '把书放到' + dest + suffix, task + ',dock')
    test('先后顺序', '先收遥控器，然后把书送到' + dest, 'remote,' + task)
    test('排除对象', '别碰书，把书放到' + dest, '')
    test('排除对象', '把书放到' + dest + '，不要碰小熊', task)
  }
}
for (const [text, goal] of [
  ['把书放到书架上', 'bookShelf'],
  ['帮我把书收好', 'book'],
  ['请把 客厅的书 放到 书房 的书架上。', 'bookShelf'],
  ['书放书架上', 'bookShelf'],
  ['将书本摆回书柜', 'bookShelf'],
  ['把书归还到书架', 'bookShelf'],
  ['把这本书放上书架吧', 'bookShelf'],
  ['把书拿起来，然后放到书架上', 'bookShelf'],
  ['把书拿起来，然后放到书桌上', 'bookDesk'],
  ['把书从书架上拿下来放回电视柜', 'bookMedia'],
  ['把书放好，然后去充电', 'book,dock'],
  ['把书送去书房', 'book'],
  ['别把书放在客厅，放到书架上', 'bookShelf'],
  ['不要把书放在电视柜上，改放书桌上', 'bookDesk'],
  ['把那本小说从茶几挪到书房写字台上', 'bookDesk'],
  ['在书桌上放一本书', 'bookDesk'],
  ['在书桌上放水瓶', 'waterDesk'],
  ['咖啡和文件都不要动，把咖啡放到书桌上', ''],
  ['水瓶和盘子都不要动，把水瓶送到书架上', ''],
  ['把餐桌上的书放进书架', 'bookShelf'],
  ['收拾客厅，但别动书', 'remote,toy'],
  ['别碰玩具和书，收拾客厅', 'remote'],
  ['除了书以外，整理客厅', 'remote,toy'],
  ['把书放在餐桌上，然后把遥控器收好', 'bookDining,remote'],
  ['给我送水到书房', 'pureDesk'],
  ['给我拿点水', 'pureDesk'],
  ['给书房送点水', 'pureDesk'],
  ['给客厅送些水', 'pureLounge'],
  ['从饮水机接水，送到餐厅', 'pureDining'],
  ['给餐厅送瓶水', 'waterDining'],
  ['给客厅送一瓶矿泉水', 'waterLounge'],
  ['从冰箱拿一瓶水送到餐厅', 'waterDining'],
  ['给客厅送瓶水，放到电视柜上', 'waterMedia'],
  ['不要给客厅送瓶水', ''],
  ['给书房送一杯橙汁', 'orangeDesk'],
  ['拿杯子去饮水机接水，再送到书房', 'pureDesk'],
  ['不要矿泉水，给书房接杯水', 'pureDesk'],
  ['送杯柠檬茶到客厅茶几上', 'lemonLounge'],
  ['给餐厅送杯饮料', 'choiceDining'],
  ['从冰箱拿水送到书房', 'water'],
  ['别从冰箱拿水，去饮水机接一杯水送到书房', 'pureDesk'],
  ['先接一杯橙汁，然后送到书房', 'orangeDesk'],
  ['不要给书房送饮料', ''],
  ['拿杯橙汁送到书桌再去充电', 'orangeDesk,dock'],
  ['请把遥控器放到电视柜上', 'remoteMedia'],
  ['把水瓶放到茶几上', 'waterLounge'],
  ['把玩具放进书柜', 'toyShelf'],
  ['把遥控器放到书桌上', 'remoteDesk'],
  ['把盘子放到书架上', 'plateShelf'],
  ['把茶几上的遥控器放在厨房台面上', 'remoteCounter'],
  ['把咖啡和文件都放到书桌上', 'coffeeDesk,fileDesk'],
  ['先把文件放到书桌上，然后把小熊放到电视柜上', 'fileDesk,toyMedia'],
  ['先把遥控器放到茶几上，再放到电视柜上', 'remoteLounge,remoteMedia'],
  ['把小熊放到茶几上，再把小熊放到电视柜上，再把小熊放到茶几上', 'toyLounge,toyMedia,toyLounge'],
  ['把水瓶放到餐桌上，别碰文件', 'waterDining'],
  ['别动咖啡，帮我把咖啡放到书桌上', ''],
  ['不要动文件，把文件放到餐桌上', ''],
  ['不要把盘子放到茶几上', ''],
  ['把冰箱里的水拿到茶几上', 'waterLounge'],
  ['把书放到书架，把盘子送到水槽里的沥水架', 'bookShelf,plateRack'],
  ['别把玩具放到电视柜上，改放到书桌上', 'toyDesk'],
  ['帮我把空盘放回沥水架', 'plateRack'],
  ['请把遥控器、咖啡和小熊一起放到餐桌上', 'remoteDining,coffeeDining,toyDining'],
  ['把文件拿起来，然后把它放进冰箱里', 'fileCold'],
  ['把水瓶放到茶几上，然后把它送到书桌上', 'waterLounge,waterDesk'],
  ['别把咖啡和文件放到茶几上', ''],
  ['把花瓶放到餐桌上', ''],
  ['把咖啡拿到餐桌上，别把咖啡拿到餐桌上', ''],
  ['整理茶几', 'tidy'],
  ['帮我整理餐桌', 'meal'],
  ['收空盘擦桌子', 'meal'],
  ['收餐盘擦餐桌', 'meal'],
  ['帮我把盘子收了擦一下桌子', 'meal'],
  ['把餐盘放回餐桌上', 'plateDining'],
  ['把餐盘收到书桌上', 'plateDesk'],
])
  test('手写指令', text, goal)
for (const text of [
  '读一本书',
  '看看书架上有什么书',
  '书架在哪里',
  '整理书架',
  '把书柜搬去客厅',
  '把书包放到书架上',
  '把书签放在茶几上',
  '打扫书房',
  '不要再收书',
  '书和玩具都不要动',
  '别碰书架上的书',
  '给我讲个故事',
  '帮我修一下冰箱',
])
  test('拒绝误执行', text, '')
for (const dest of [
  '卧室',
  '卧室的床头柜',
  '客厅',
  '客厅书架',
  '二楼书廊的书架上',
  '茶室',
  '厨房',
  '阳台',
  '桌上',
  '沙发上',
  '架子上',
  '书架的最上层',
  '书架第一层',
  '书柜旁边',
  '抽屉里',
  '地上',
  '窗台',
  '书桌或茶几上',
]) {
  for (const item of ['书', '精装书', '茶几上的书'])
    test('需要澄清', '帮我把' + item + '放到' + dest, '', 'book')
}
// A destination that 2.3 refused is a positive case for every movable prop now.
const items = {
  book: ['书', '精装书'],
  remote: ['遥控器', '电视遥控器'],
  toy: ['小熊', '玩具'],
  water: ['水瓶', '瓶装水'],
  file: ['文件', '私人文件'],
  plate: ['餐盘', '盘子'],
  coffee: ['咖啡', '半杯咖啡'],
  mug: ['随行杯', '紫色杯子'],
}
const targets = {
  Desk: ['书桌上', '写字台上'],
  Media: ['电视柜上', '客厅的电视柜上'],
  Dining: ['餐桌上', '饭桌上'],
  Lounge: ['茶几上', '客厅茶几上'],
  Shelf: ['书架上', '书柜里'],
  Counter: ['厨房台面上', '料理台上'],
  Rack: ['沥水架上', '水槽里的沥水架上'],
  Cold: ['冰箱里', '冰箱冷藏层'],
}
for (const [k, names] of Object.entries(items))
  for (const noun of names) {
    for (const [site, addresses] of Object.entries(targets))
      for (const target of addresses) {
        for (const action of ['放到', '摆在', '拿到', '送到', '放回'])
          test('指定落点', '把' + noun + action + target, k + site)
        test('禁止搬动', '别把' + noun + '放到' + target, '')
        test('先后顺序', '请把' + noun + '放到' + target + '，然后去充电', k + site + ',dock')
      }
    for (const destination of ['卧室', '客厅', '沙发上', '桌子上', '卧室的书桌', '冰箱顶部', '书桌或茶几上'])
      test('需要澄清', '把' + noun + '放到' + destination, '', k)
  }
test('需要澄清', '把水瓶放在冰箱上面', '', 'water')
test('需要澄清', '把矿泉水送到客厅', '', 'water')
const samples = [...cases.values()]
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
const runs = []
try {
  const page = await browser.newPage()
  page.setDefaultNavigationTimeout(90000)
  for (const home of ['court', 'loft', 'garden', 'villa']) {
    await page.goto((process.env.TEST_ORIGIN || 'http://127.0.0.1:5173') + '/?test&house=' + home)
    await page.waitForFunction(() => window.ready)
    const results = await page.evaluate(async (samples) => {
      const { interpret } = await import('/src/intent.ts')
      return [false, true].map((model) => {
        const errors = []
        for (const { category, text, tasks, issue } of samples) {
          const plan = interpret(text, model)
          if (
            plan.tasks.join() !== tasks.join() ||
            (issue && plan.issue?.clarify !== issue) ||
            (category === '指定落点' && (plan.confirm || plan.unknown)) ||
            (tasks.length > 1 && !plan.confirm)
          )
            errors.push({ text, tasks, issue, plan })
        }
        return { model, total: samples.length, errors }
      })
    }, samples)
    for (const r of results) {
      runs.push({ home, ...r })
      console.log(home, r.model ? 'local' : 'rules', r.total - r.errors.length, '/', r.total)
      if (r.errors.length) console.log(JSON.stringify(r.errors.slice(0, 4)))
    }
  }
  const groups = {}
  for (const r of samples) groups[r.category] = (groups[r.category] ?? 0) + 1
  fs.mkdirSync('.test', { recursive: true })
  fs.writeFileSync(
    '.test/placement-language.json',
    JSON.stringify({ distinct: samples.length, groups, runs }, null, 2),
  )
  console.log(groups)
  assert.ok(
    runs.every((r) => !r.errors.length),
    'See .test/placement-language.json',
  )
} finally {
  await browser.close()
}
