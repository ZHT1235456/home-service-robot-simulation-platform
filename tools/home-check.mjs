import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1032, height: 655 } })
  for (const [id, number, pet, count] of [
    ['court', 'Ⅰ', '橘猫', 1],
    ['loft', 'Ⅱ', '蓝白英短', 1],
    ['garden', 'Ⅲ', null, 2],
    ['villa', 'Ⅳ', '柯基', 4],
  ]) {
    await page.goto('http://127.0.0.1:5173/?test&house=' + id)
    await page.waitForFunction(() => window.ready)
    const report = await page.evaluate(async () => {
      const { stage: s, policy: p, physics: q } = window.lab
      const { home } = await import('/src/residence.ts')
      const { interpret } = await import('/src/intent.ts')
      const { viewList, locate } = await import('/src/house.ts')
      const { Sandbox } = await import('/src/interaction.ts')
      const { spawn } = await import('/src/objects.ts')
      const box = new Sandbox(
        p,
        () => {},
        () => {},
        () => {},
        () => {},
      )
      const old = JSON.parse(box.snapshot())
      old.ver = 2
      delete old.lift
      old.items.find((i) => i[0] === 'water').splice(1, 3, -6.248, 0.862, -2.278)
      old.bot = [-6.51, 0, 0.287]
      if (!box.restore(JSON.stringify(old))) throw Error('restore')
      const fresh = JSON.parse(box.snapshot())
      const water = fresh.items.find((i) => i[0] === 'water').slice(1)
      const switched = water.every((v, j) => Math.abs(v - spawn.water[j]) < 0.002)
      if (home.pet === '柯基') {
        const { hits } = await import('/src/path.ts')
        const corner = q.blocks.find((b) => b.name === '宠物饮水站')
        const saved = { ...fresh, bot: [-6.11, 0, -1.79] }
        if (!hits(saved.bot[0], saved.bot[2], corner)) throw Error('saved pose must be on the expanded mat')
        if (!box.restore(JSON.stringify(saved)) || hits(p.bot.pos.x, p.bot.pos.z, corner, 0.305))
          throw Error('old pose overlaps dog bed')
        if (!box.restore(JSON.stringify(fresh))) throw Error('restore original')
      }
      const gate = s.house.entrance
      const n = viewList.findIndex((v) => v[0] === '玄关')
      s.jump(n)
      s.resize()
      gate.begin()
      let minOpen = 1,
        through = false
      for (let i = 0; i < 445; i++) {
        p.tick(1 / 60)
        s.step(1 / 60, p.target, p.busy)
        const a = s.camera.position,
          { x, z, yaw } = home.entry
        const d = (a.x - x) * Math.sin(yaw) + (a.z - z) * Math.cos(yaw)
        if (Math.abs(d) < 0.24) {
          through = true
          minOpen = Math.min(gate.fraction, minOpen)
        }
      }
      const requests = [
        '给橘猫补水',
        '给蓝白英短补水',
        '给柯基补水',
        '给宠物加水',
        '给狗狗喂药',
        '给柯基添粮',
        '往慢食盘里加水',
        '给狗碗加水',
        '上楼巡查，然后下楼',
      ]
      const responses = requests.map((line) => interpret(line).tasks.join())
      const station = q.blocks.filter((b) => b.name === '宠物饮水站').length
      const animals = s.scene.children.filter((o) => o.userData.pet).length
      if (!home.pet) {
        p.start(['pet'])
        if (p.busy || fresh.family.water !== undefined) throw Error('unexpected water station')
      }
      return {
        number: home.name,
        pet: home.pet,
        station,
        animals,
        switched,
        leaves: s.scene.children.find((o) => o.userData.frontDoor).children.length,
        through,
        minOpen,
        room: locate(s.camera.position),
        responses,
      }
    })
    console.log(id, report)
    assert.deepEqual(report, {
      number,
      pet,
      station: Number(!!pet),
      animals: Number(!!pet),
      switched: true,
      leaves: count,
      through: true,
      minOpen: 1,
      room: '玄关',
      responses: [
        ...['橘猫', '蓝白英短', '柯基'].map((name) => (pet === name ? 'pet' : '')),
        pet ? 'pet' : '',
        '',
        '',
        '',
        pet === '柯基' ? 'pet' : '',
        id === 'villa' ? 'upstairs,downstairs' : '',
      ],
    })
  }
} finally {
  await browser.close()
}
