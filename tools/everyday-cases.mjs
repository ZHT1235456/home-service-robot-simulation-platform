// The expectations below describe what a resident asked for. Keep them independent
// of the grammar, the learned classifier and the room definitions in the application.
const destinations = {
  waitLounge: '客厅',
  waitDining: '餐厅',
  waitStudy: '书房',
  waitKitchen: '厨房',
  waitEntry: '玄关',
  waitMain: '主卧',
  waitSofa: '沙发旁',
  waitTable: '茶几旁',
  waitDesk: '书桌旁',
}
export function everydayCases(home) {
  const rows = []
  function add(group, response, plan, ...examples) {
    for (const text of examples) rows.push({ group, text, response, plan })
  }
  const move = (task, ...examples) => add('等候和移动', 'execute', task, ...examples)
  move(
    'waitLounge',
    '我想让他去客厅呆着',
    '去客厅呆着',
    '你先去客厅待着吧',
    '麻烦你去客厅等我回来',
    '去客厅，别碰茶几上的书',
    '去客厅，什么也不用做',
    '先别收纳，到客厅等我回来',
    '能不能去客厅待一小会儿？',
    '请到客厅来一下',
    '回客厅吧',
    '我希望你去客厅待命',
    '客厅等我',
    '回到客厅',
    '就在客厅别动',
    '在客厅等我下班回来',
    '去客厅陪陪我',
    '去客厅，先别收东西',
    '先去一下客厅',
    '机器人，到客厅去。',
    '从书房回到客厅待命',
    '你去客厅歇一歇',
    '去客厅待着不收拾',
    '去客厅待着就好，其他什么都不要做',
    '来起居室陪我',
    '你在客厅等我好吗？',
    '去客厅等我吧，东西不用动',
    '让机器人去客厅呆一会儿',
  )
  move(
    'waitHere',
    '你先别动',
    '原地待命',
    '在这里等我回来',
    '你在这等我一下',
    '站住',
    '现在原地等我',
    '就留在这里',
  )
  move('waitDining', '去餐厅待着', '先来餐厅等我', '你到餐桌边上等一会儿', '停在饭桌旁边', '站在餐厅等着')
  move('waitKitchen', '你先去厨房待着', '厨房等我一下', '去厨房，什么都不要动')
  move('waitEntry', '到门口等我', '你去玄关站着', '去家门口等我回来')
  move('waitStudy', '来书房陪我', '你去书房休息一下吧', '麻烦回书房等着', '请去书房，别动东西')
  move('waitSofa', '在沙发旁边等我', '去客厅的沙发边上待着', '请停在沙发旁边')
  move('waitTable', '你到茶几边等一下', '去客厅茶几旁待着')
  move('waitDesk', '到书房书桌旁边站好', '在办公桌边等我')
  move('waitMain', '你先去主卧待着', '去主卧等我，不用整理床铺')
  add(
    '明确安排家务',
    'execute',
    'tidy',
    '收拾客厅',
    '客厅收纳',
    '整理一下茶几',
    '把客厅收拾一下',
    '去客厅整理一下',
  )
  add('明确安排家务', 'execute', 'meal', '去餐厅收拾一下餐桌', '饭后收桌', '帮我把餐桌擦一下')
  add('明确安排家务', 'execute', 'bookShelf', '去客厅把茶几上的书放到书架上', '请把书放到书架上')
  add('明确安排家务', 'execute', 'pureLounge', '给客厅送点水', '拿杯水送到客厅')
  add('明确安排家务', 'execute', 'orangeDesk', '接杯橙汁送到书房')
  add('明确安排家务', 'execute', 'waterDining', '去餐厅送瓶水')
  add('明确安排家务', 'execute', 'bedMain', '去主卧整理床铺')
  add('明确安排家务', 'execute', 'dock', '回去充电')
  add('明确安排家务', 'execute', 'remoteMedia', '把茶几上的遥控器放到电视柜上')
  add(
    '只描述现状或提问',
    'none',
    '',
    '我在客厅',
    '我去客厅看电视',
    '你怎么又去收拾客厅了',
    '客厅收拾好了吗',
    '客厅里有什么',
    '遥控器还在客厅吗',
    '谁把客厅收拾了',
    '我刚收拾过客厅',
    '客厅我自己收拾',
    '我去客厅收拾一下',
    '客厅已经收拾好了',
    '我没让你收拾客厅',
    '我正在书房喝水',
    '厨房在哪里',
    '我在客厅等你',
    '客厅的书我还在看',
    '餐桌上有什么',
    '餐桌上还有人吃饭',
    '我在餐厅吃饭',
    '客厅有人在休息',
    '沙发在客厅吗',
    '我想去客厅',
    '客厅的东西都在原地吗',
    '你现在在客厅吗',
    '客厅的东西都挺整齐的',
    '我在书房办公',
    '书房里还有杯水吗',
    '去客厅看看',
  )
  add(
    '明确禁止',
    'none',
    '',
    '别去客厅',
    '别去收拾客厅',
    '客厅不用收拾',
    '客厅的东西不要碰',
    '客厅什么都别动',
    '别动茶几上的书',
    '不需要整理餐桌',
    '不用等我',
    '先不要去厨房',
    '不要给客厅送水',
    '别拿遥控器',
    '你不用去客厅了',
    '我没有叫你去收拾客厅',
    '别去书房等我',
  )
  add(
    '信息不足',
    'choose',
    '',
    '客厅',
    '餐桌',
    '茶几',
    '书房',
    '厨房',
    '沙发旁边',
    '来找我',
    '过来一下',
    '到阳台等我',
    '去客厅还是书房等我',
    '去客厅坐一会儿',
  )
  add('信息不足', 'target', '', '把书送到客厅', '把水瓶放到客厅')
  add('先核对安排', 'review', 'tidy', '客厅看着太乱', '茶几上有点乱')
  add('先核对安排', 'review', 'meal', '餐桌上有点脏')
  add('先核对安排', 'review', 'waitStudy', '别去客厅，去书房等我', '我在客厅，你去书房等我')
  add('先核对安排', 'review', 'waitLounge', '我在书房办公，你去客厅呆着')
  add('先核对安排', 'review', 'meal,waitLounge', '清理完餐桌就去客厅等我', '收拾餐桌，然后去客厅待命')
  add('先核对安排', 'review', 'bookShelf,waitLounge', '把书放到书架上，再去客厅待着')
  add('先核对安排', 'review', 'pureDesk,waitLounge', '先给书房送水，然后去客厅等我')
  add('先核对安排', 'review', 'waitLounge,waitStudy,waitLounge', '先去客厅，然后回书房，再去客厅')
  add('先核对安排', 'review', 'remote,toy', '收拾客厅，但别动书')
  add('先核对安排', 'review', 'waitLounge,dock', '先去客厅，再去充电')
  add('户型差异', home === 'loft' ? 'execute' : 'choose', home === 'loft' ? 'waitMain' : '', '去卧室等我')
  for (const [id, label, wanted] of [
    ['court', '次卧', 'waitSecond'],
    ['villa', '客卧', 'waitGuest'],
    ['garden', '儿童房', 'waitChild'],
    ['garden', '长辈房', 'waitElder'],
  ])
    add('户型差异', home === id ? 'execute' : 'choose', home === id ? wanted : '', '去' + label + '等我')
  for (const [task, room] of Object.entries(destinations))
    for (const prefix of ['去', '麻烦你到', '请你先去', '你先回到'])
      for (const suffix of ['呆着', '等我', '待命', '待一会儿吧', '等我回来，什么也别动'])
        if (!rows.some((row) => row.text === prefix + room + suffix))
          add('改换地点和语气', 'execute', task, prefix + room + suffix)
  const unique = new Set(rows.map((row) => row.text))
  if (unique.size !== rows.length) throw Error('重复测试句')
  return rows
}
export function compareResponses(interpret, rows, model) {
  const failures = []
  for (const row of rows) {
    const got = interpret(row.text, model)
    const response =
      typeof got.movement === 'object'
        ? 'choose'
        : typeof got.issue === 'object'
          ? 'target'
          : !got.tasks.length
            ? 'none'
            : got.confirm
              ? 'review'
              : 'execute'
    if (got.tasks.join() !== row.plan || response !== row.response)
      failures.push({ ...row, actual: got.tasks.join(), reply: response })
  }
  return failures
}
