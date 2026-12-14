import { SinkFlow, capacity, sinkFront, sinkStand, spillPoint, rinsePoint } from './sink-flow'
import {
  drinkId,
  drinkTasks,
  cupJobs,
  isCupJob,
  type CupJob,
  isDrink,
  orderFor,
  servings,
  servingML,
  fountain,
  cupHome,
  type Flavor,
} from './drinks'
import { bedTasks, isBedTask, type BedTask } from './bed-tasks'
import { isWait, waitTitles, waitPlaces, stops, type WaitTask } from './standby'
import { gateNames, packJobs, type Gate, type Job } from './schedule'
import { waitingSpots } from './waiting-spots'
import { bookReturn } from './bookcase'
import { deliveryFor, deliveryNames, isDelivery, places, type Place } from './delivery'
import { shaft } from './lift'
import { Refill } from './bowl-flow'
import { ArmGuard, obstacleName, armPose, setPose, interpolate, type Obstruction } from './clearance'
import { paired, aligned } from './grasp'
import { seniorX, seniorRoom, type PauseReason } from './care'
import { cold, hinge, fridgeYaw, home, diningRoom, officeDX, villa } from './residence'
import * as T from 'three'
import { group, V, clamp, rng, box, ball, cloth, batch, PI } from './form'
import { Stage } from './stage'
import { Point, locate } from './house'
import { Vision } from './vision'
import { itemSpec, kinds, Kind, Physics } from './objects'
import { trajectory } from './motion'
import { dist, hits, turn, heading, plan } from './path'

export const tasks = {
  ...gateNames,
  ...deliveryNames,
  ...bedTasks,
  ...drinkTasks,
  ...cupJobs,
  ...waitTitles,
  water: '送瓶装水到书房',
  mug: '随行杯放回厨房',
  meal: '整理餐桌',
  tidy: '客厅收纳',
  remote: '遥控器归位',
  book: '书放到书房书架',
  toy: '玩具归位',
  dock: '返回充电座',
  coffee: '收走咖啡',
  file: '文件送到书房',
  patrol: '管家巡查',
  terrace: '巡看露台',
  upstairs: '上楼巡查',
  downstairs: '乘梯下楼',
  child: '儿童安全巡查',
  pet: (home.pet ?? '宠物') + '饮水补给',
  night: '点亮起夜路线',
  checkin: '问候长辈',
}
export type Task = keyof typeof tasks
const smooth = (u: number) => u * u * (3 - 2 * u)

type Step = {
  walking?: boolean
  title: string
  duration: number
  frame?: (ratio: number, dt: number) => boolean | void
}
type Flow<T = void> = Generator<Step, T, void>
type Ask = { message: string; choices: string[]; answer?: number }
const spot = (x: number, y: number, z: number) => V(x, y, z)
const cabinet = spot(4.784 + home.media, 0.63, 0.735),
  table = spot(diningRoom.x + 0.03, 0.86, diningRoom.z + 0.205 * diningRoom.side),
  lounge = spot(2.67 + home.lounge, 0.549, -2.32)
const bookshelf = V(...bookReturn).add(V(0, itemSpec.book.h / 2, 0))
const atShelf = (p: Point) => dist(p, bookshelf) < 0.26
const shelfStand = V(bookshelf.x + 0.703, 0, bookshelf.z)
const mugShelf = V(...cupHome).add(V(0, itemSpec.mug.h / 2, 0))
const counter = spot(-4.58, 0.97, -4.44),
  desk = spot(-4.775 + officeDX, 0.861, 4.37),
  fridge = spot(...cold(-0.049, 1.05, 0.251))
function wait(title: string, duration: number, frame?: Step['frame']): Step {
  return { title, duration, frame }
}
export type Node = 'find' | 'approach' | 'confirm' | 'pick' | 'carry' | 'release' | 'check' | 'done'
export const transitions: Record<Exclude<Node, 'done'>, [Node, Node]> = {
  find: ['approach', 'find'],
  approach: ['confirm', 'find'],
  confirm: ['pick', 'find'],
  pick: ['carry', 'confirm'],
  carry: ['release', 'carry'],
  release: ['check', 'check'],
  check: ['done', 'find'],
}
export class Policy {
  active?: Flow
  step?: Step
  elapsed = 0
  time = 0
  speed = 1
  paused = false
  title = '等待指令'
  detail = '准备就绪'
  ask?: Ask
  task?: Task
  subject?: Kind
  target?: T.Vector3
  node: Node = 'done'
  history: string[] = []
  justFinished = ''
  doneCount = 0
  total = 0
  door = 0
  stains: T.Group
  pad: T.Group
  drive = false
  scanning = 0
  onChange = () => {}
  careResult = ''
  replyLeft = 0
  readonly careful = new Set<Kind>()
  setCareful(saved?: unknown) {
    this.careful.clear()
    const keys = Array.isArray(saved) ? saved : ['remote', 'book', 'file', 'coffee', 'mug']
    for (const key of kinds) if (keys.includes(key)) this.careful.add(key)
  }
  private fillingOrder = false
  private waiting = false
  private resumePour = false
  get family() {
    return this.stage.house.care
  }
  hold(reason: PauseReason) {
    if (reason && !this.family.hold) this.resumePour = this.family.pouring
    this.family.setHold(reason)
    if (!reason && this.resumePour && this.busy && this.task === 'pet') this.family.pouring = true
    this.onChange()
  }
  constructor(
    public stage: Stage,
    public physics: Physics,
    public vision: Vision,
  ) {
    this.arms = new ArmGuard(this.bot, physics)
    this.sinkFlow = new SinkFlow(stage.scene)
    const g = (this.stains = group(
        stage.scene,
        diningRoom.x + 0.101,
        0.784,
        diningRoom.z + 0.365 * diningRoom.side,
      )),
      r = rng(781)
    for (let i = 0; i < 25; i++)
      ball(g, 0x935533, r() * 0.386 - 0.15, 0, r() * 0.125 - 0.06, 0.01 + r() * 0.009, 0.002, 0.007)
    batch(g)
    this.pad = group(stage.scene)
    box(this.pad, cloth, 0, 0, 0, 0.184, 0.024, 0.117, 0.009)
    this.setCareful()
    this.pad.visible = false
  }
  get bot() {
    return this.stage.robot
  }
  // A close-up can temporarily open the door. Manual overrides take
  // precedence; autosave and robot tasks use the original hinge state.
  private doorBeforeView?: number
  get savedDoor() {
    return this.doorBeforeView ?? this.door
  }
  beginFridgeView() {
    if (this.busy || this.family.hold || this.family.handoff) return false
    const before = this.savedDoor
    this.setDoor(1)
    this.doorBeforeView = before
    return true
  }
  endFridgeView() {
    if (this.doorBeforeView !== undefined) this.setDoor(this.doorBeforeView)
  }
  setDoor(v: number) {
    this.doorBeforeView = undefined
    this.door = clamp(v, 0, 1)
    this.stage.house.refrigerator.setOpening(this.door)
    this.physics.parts.sync()
  }
  private doorAction = ''
  // Keep each visible intention stable across its individual servo operations.
  get activity() {
    const d = this.detail,
      k = this.subject
    if (this.ask || !this.busy || !k || /通道|障碍|完成|等待|巡视|前往|送往|寻找|巡查/.test(d)) return d
    if (/避开|重新检查|换个角度|换个落点/.test(d)) return d
    if (this.doorAction) return this.doorAction
    if (/水槽|龙头|排水口|倒掉|倒净|杯口|扶正杯子|冲洗|感应水/.test(d)) return d
    if (/杯把|出水口|接取|饮水机|接好|停止出水|水平取出随行杯/.test(d)) return d
    if (d.includes('托底') || d.includes('托手')) return d
    if (d === '收拢手臂') return '拿稳' + itemSpec[k].name
    const what = itemSpec[k].name
    switch (this.node) {
      case 'approach':
      case 'confirm':
        return '靠近并确认' + what
      case 'find':
        return '查看' + what + '的位置'
      case 'pick':
        return '拿稳' + what
      case 'carry':
        return this.target ? '对准放置位置' : '准备送出' + what
      case 'release':
      case 'check':
        return '放好' + what + '并检查'
      default:
        return d
    }
  }
  // Each running action owns its generator. Only actions that have not started
  // handling anything may give up their route to an urgent request.
  private serial = 0
  private upcoming: Job[] = []
  private currentJob?: Job
  get pending(): readonly Job[] {
    return this.upcoming
  }
  get current() {
    return this.currentJob
  }
  get waitingFor() {
    return this.currentJob ? undefined : this.upcoming[0]?.gate
  }
  get busy() {
    return !!this.currentJob || this.upcoming.length > 0
  }
  private jobs(list: Task[]) {
    if (
      !list.length ||
      this.family.hold ||
      this.family.handoff ||
      list.some(
        (k) =>
          !Object.hasOwn(tasks, k) ||
          (isWait(k) && !stops.includes(k)) ||
          (isBedTask(k) && !this.stage.house.beds.some((bed) => bed.task === k)),
      ) ||
      (!home.pet && list.includes('pet')) ||
      (!villa && list.some((k) => ['terrace', 'upstairs', 'downstairs'].includes(k)))
    )
      return []
    return packJobs(list, () => ++this.serial)
  }
  start(list: Task[]) {
    if (this.busy) return
    const jobs = this.jobs(list)
    if (!jobs.length) return
    this.endFridgeView()
    this.upcoming = jobs
    this.paused = false
    this.justFinished = ''
    this.history = []
    this.total = jobs.length
    this.doneCount = 0
    this.vision.clear()
    this.dispatch()
  }
  private dispatch() {
    const head = this.upcoming[0]
    if (!head) {
      this.bot.pleasedAt = this.time
      return this.stop(this.careResult || '家务已完成')
    }
    this.careResult = ''
    this.subject = undefined
    this.target = undefined
    this.node = 'done'
    this.doorAction = ''
    this.step = undefined
    this.elapsed = 0
    if (head.gate === 'afterPower' && this.stage.house.dispenser.ready) head.gate = undefined
    if (head.gate) {
      this.task = head.gate
      this.title = gateNames[head.gate]
      this.detail = '接下来 · ' + tasks[head.task]
      if (this.history.at(-1) !== this.title) this.history.push(this.title)
      this.onChange()
      return
    }
    this.currentJob = this.upcoming.shift()!
    const k = head.task
    if (!isWait(k)) {
      this.stage.house.storage.shut()
      this.stage.house.refrigerator.shut()
      if (k !== 'child') this.stage.house.devices.pulled = false
    }
    this.task = k
    this.title = tasks[k]
    this.detail = head.resume ? '重新规划路线' : '准备执行'
    this.active = this.run(k)
    this.onChange()
  }
  private canYield() {
    const job = this.currentJob
    if (
      !job ||
      job.committed ||
      this.ask ||
      this.physics.held ||
      this.pad.visible ||
      this.bot.tool ||
      this.bot.reach ||
      this.bot.otherReach ||
      this.bot.pos.y !== 0 ||
      this.stage.house.lift?.active ||
      this.door ||
      this.doorAction ||
      this.fillingOrder
    )
      return false
    if (
      ['child', 'night', 'pet', 'checkin', 'patrol', 'upstairs', 'downstairs', 'terrace'].includes(job.task)
    )
      return false
    // Allow a new route before the first step or on an unobstructed empty-handed trip.
    return (
      (!this.step && !this.drive && this.detail === '准备执行') ||
      (!!this.step?.walking &&
        this.drive &&
        !this.physics.blocks.some((b) => hits(this.bot.pos.x, this.bot.pos.z, b, 0.35)))
    )
  }
  private prioritize(n: number) {
    if (!this.currentJob) {
      this.dispatch()
      return 'now'
    }
    if (!this.upcoming[0].gate && this.canYield()) {
      const held = this.currentJob
      held.resume = true
      this.upcoming.splice(n, 0, held)
      this.history.push('稍后继续 · ' + tasks[held.task])
      this.active?.return()
      this.currentJob = undefined
      this.active = undefined
      this.drive = false
      this.bot.speed = 0
      this.bot.primary = -1
      this.bot.support = this.bot.twist = this.bot.handleGrip = 0
      this.vision.clear()
      this.dispatch()
      return 'now'
    }
    this.onChange()
    return 'next'
  }
  enqueue(list: Task[], priority = false) {
    if (!this.busy) return
    const jobs = this.jobs(list)
    if (!jobs.length) return
    this.total += jobs.length
    if (priority) {
      this.upcoming.unshift(...jobs)
      return this.prioritize(jobs.length)
    }
    this.upcoming.push(...jobs)
    this.onChange()
    return 'added'
  }
  adjust(id: number, action: 'up' | 'down' | 'remove' | 'first') {
    if (this.family.hold || this.family.handoff) return
    const i = this.upcoming.findIndex((j) => j.id === id)
    if (i < 0) return
    const to = action === 'up' ? i - 1 : action === 'down' ? i + 1 : 0
    if (to < 0 || to >= this.upcoming.length) return
    const [job] = this.upcoming.splice(i, 1)
    if (action === 'remove') {
      this.total--
      if (!this.currentJob && !this.upcoming.length) {
        this.stop('已移除待办任务')
        return 'removed'
      }
    } else {
      this.upcoming.splice(to, 0, job)
      if (action === 'first') return this.prioritize(1)
    }
    if (!this.currentJob) this.dispatch()
    else this.onChange()
    return action === 'remove' ? 'removed' : 'moved'
  }
  signal(gate: Gate, id?: number) {
    if (this.family.hold || this.family.handoff || gate === 'afterPower') return false
    const entry = this.upcoming.find((j) => j.gate === gate && (id === undefined || id === j.id))
    if (!entry) return false
    entry.gate = undefined
    if (!this.currentJob) this.dispatch()
    else this.onChange()
    return true
  }
  stop(msg = '已取消任务') {
    if (this.waiting && this.ask?.answer !== 0) {
      this.family.reply = this.ask?.answer === 1 ? '请求家人到场' : '未收到回应'
      this.family.setHandoff(true)
    }
    this.waiting = false
    this.replyLeft = 0
    this.resumePour = false
    this.family.pouring = false
    this.family.cycle = undefined
    this.doorAction = ''
    for (const bed of this.stage.house.beds) if (bed.lift) bed.set(bed.progress)
    if (this.physics.held?.key === 'mug') {
      const cup = this.physics.cup
      if (this.fillingOrder) cup.set()
      else if (this.bot.tipCup) cup.restore(cup.state)
    }
    this.fillingOrder = false
    this.stage.house.dispenser.reset()
    this.sinkFlow.reset()
    this.bot.tipCup = 0
    this.physics.cancelHold()
    this.upcoming = []
    this.currentJob = undefined
    this.active = undefined
    this.step = undefined
    this.ask = undefined
    this.task = undefined
    this.subject = undefined
    this.pad.visible = this.drive = this.paused = false
    this.bot.tool = undefined
    this.bot.swivel = 0
    this.bot.across = false
    this.bot.support = this.bot.handleGrip = this.bot.twist = 0
    this.bot.primary = -1
    this.bot.speed = this.bot.grip = this.bot.reach = this.bot.otherReach = 0
    this.target = undefined
    this.node = 'done'
    this.title = '等待指令'
    this.detail = this.justFinished = msg
    this.onChange()
  }
  answer(n: number) {
    if (this.ask && !this.family.hold) {
      this.ask.answer = n
      this.paused = false
    }
  }
  tick(dt: number) {
    if (this.paused || this.family.hold) return
    if (this.waiting && this.ask?.answer === undefined) {
      this.replyLeft -= dt / this.speed
      if (this.replyLeft <= 0) this.answer(2)
    }
    this.time += dt
    this.stage.house.entrance.approach(dt, this.bot.pos)
    this.stage.stepDoors(dt)
    const coldMoving = this.stage.house.refrigerator.advance(dt)
    const moving = this.stage.house.storage.step(dt) || coldMoving
    this.physics.parts.sync()
    if (this.waitingFor === 'afterPower' && this.stage.house.dispenser.ready) this.dispatch()
    if (this.active && !moving && (!this.ask?.choices.length || this.ask.answer !== undefined)) {
      const lastDoor = this.door
      const before = this.doorAction ? this.bot.pos.clone() : undefined
      this.advance(dt)
      if (this.doorAction && this.bot.reach > 0 && (this.bot.tool === 'handle' || this.physics.held)) {
        this.bot.previewArms(this.time)
        const hit = this.arms.hit(this.physics.held ? this.arms.nearby(this.physics.held.key) : [], 0)
        if (hit) {
          if (before) this.bot.pos.copy(before)
          this.setDoor(lastDoor)
          this.stop('冰箱门附近的空间不足 · ' + hit.part + '靠近' + obstacleName(hit.key) + '，已停止')
        }
      }
    }
    this.vision.carried = this.physics.held?.mesh
    if (
      this.currentJob &&
      (this.physics.held ||
        this.ask ||
        this.bot.reach ||
        this.bot.otherReach ||
        this.bot.tool ||
        this.door ||
        this.pad.visible ||
        this.node === 'pick' ||
        this.node === 'check')
    )
      this.currentJob.committed = true
    this.bot.update(this.time, !!this.currentJob, !!this.ask)
    this.physics.tick(this.bot.palm, this.bot.root.rotation.y + this.bot.twist, this.bot.tipCup)
    if (this.pad.visible) this.pad.position.copy(this.bot.palm)
    this.vision.aim(this.target)
    if (this.drive && this.time - this.scanning >= 0.2 * this.speed - 1e-5) {
      this.scanning = this.time
      this.vision.scan(this.time, true)
    }
  }
  advance(dt: number) {
    try {
      if (!this.active) return
      if (!this.step) {
        const item = this.active.next()
        if (item.done) {
          this.active = undefined
          this.currentJob = undefined
          if (this.family.handoff) return this.stop(this.careResult || '请家人确认')
          this.doneCount++
          this.dispatch()
          return
        }
        this.step = item.value
        this.elapsed = 0
        this.detail = this.step.title
        if (this.history.at(-1) !== this.detail) this.history.push(this.detail)
        this.onChange()
      }
      const f = this.step
      const slow = f.walking && (this.family.protected || this.task === 'checkin' || this.task === 'pet')
      this.elapsed += slow ? dt * (0.66 / 1.28) : f.walking && this.bot.support === 1 ? dt * 0.82 : dt
      const u = clamp(this.elapsed / f.duration, 0, 1)
      if (f.frame?.(u, dt) || u >= 1) this.step = undefined
    } catch (err) {
      if (err instanceof Error && err.message === 'interrupted pour')
        this.stop('已停止出水 · 随行杯已放回原位')
      else if (
        err instanceof Error &&
        ['route cancelled', 'missing', 'retry cancelled'].includes(err.message)
      )
        this.stop()
      else {
        console.error(err)
        this.stop('动作中断，可重试')
      }
    }
  }
  *question(message: string, choices: string[]): Flow<number> {
    const ask = (this.ask = { message, choices, answer: undefined as number | undefined })
    yield wait('等待你的选择', 1e6, () => ask.answer !== undefined)
    this.ask = undefined
    return ask.answer ?? 0
  }
  *face(p: Point, offset = 0): Flow {
    const a = this.bot.root.rotation.y,
      d = turn(heading(this.bot.pos, p) + offset - a)
    if (Math.abs(d) < 0.022) return
    yield wait('调整朝向', Math.max(0.18, Math.sqrt(Math.abs(d) * 0.4), Math.abs(d) / 2.04), (u) => {
      this.bot.root.rotation.y = a + d * smooth(u)
    })
  }
  scan(p: T.Vector3, nav = false) {
    this.target = p
    this.vision.aim(p)
    return this.vision.scan(this.time, nav)
  }
  *travel(p: T.Vector3, name: string, close = true): Flow<boolean> {
    const bot = this.bot,
      blocks = this.stage.house.blocks
    const loaded = !!this.physics.held
    const routeBlocks = loaded
      ? blocks.map((b) => {
          if (!b.fixed || b.h < 1.01 || hits(bot.pos.x, bot.pos.z, b, 0.425)) return b
          const extra = b.name === '冰箱' && this.door < 0.05 ? 0.34 : 0.14
          return { ...b, w: b.w + extra, d: b.d + extra }
        })
      : [...blocks]
    // Open appliances extend outside their footprint.
    if (this.door > 0.99 && !this.doorAction) {
      const panel = this.physics.parts.parts.find((row) => row.name === '冰箱门' && row.half.y > 0.8)
      if (panel) {
        const { min: a, max: z } = panel.box
        routeBlocks.push({
          x: panel.p.x,
          z: panel.p.z,
          w: z.x - a.x + (loaded ? 0.26 : 0.13),
          d: z.z - a.z + (loaded ? 0.26 : 0.13),
          h: z.y,
          name: '冰箱门',
          fixed: true,
          top: false,
        })
      }
    }
    this.target = undefined
    const map = this.vision.occupancy
    let fails = 0,
      angular = 0,
      nextCheck = 0,
      hardStops = 0
    let bypass: ReturnType<typeof trajectory>
    for (let attempt = 0; attempt < 16; attempt++) {
      if (!bypass && dist(bot.pos, p) < (close ? 0.62 : 0.105)) return true
      const path = bypass
        ? []
        : (plan(bot.pos, p, routeBlocks, map.values(), close) ??
          plan(bot.pos, p, blocks, map.values(), close))
      if (!path) {
        if (++fails < 2) {
          // Drop stale obstacle samples at the edge of a table before giving up.
          for (const [key, hit] of map) if (this.time - hit.t > 1.8) map.delete(key)
          this.vision.aim()
          this.vision.scan(this.time, true)
          yield wait('检查通道', 0.24)
          continue
        }
        return false
      }
      const moving = !!bypass
      const route: ReturnType<typeof trajectory> =
        bypass ?? trajectory(bot.pos, path, routeBlocks, map.values())
      bypass = undefined
      if (!route) return true
      if (!moving && hardStops === 1) yield wait('发现障碍，重新规划', 0.18)
      let blockedAt: T.Vector3 | undefined
      const yaw0 = bot.root.rotation.y,
        delta = turn(route.yaw - yaw0)
      // Short repositioning uses the wheeled base without turning away from the work surface.
      const strafe = !moving && route.length < 1.24 && Math.abs(delta) > 0.89
      if (!moving && !strafe && Math.abs(delta) > 0.94) {
        const d = delta - Math.sign(delta) * 0.26
        yield wait(name, Math.max(Math.sqrt(0.39 * Math.abs(d)), Math.abs(d) / 2.02), (u) => {
          bot.root.rotation.y = yaw0 + d * smooth(u)
        })
      }
      this.drive = true
      let frame = this.vision.frames
      const walk = wait(name, route.duration, (q, dt) => {
        const { pos: a, speed, yaw } = route.sample(q)
        const dir = bot.root.rotation.y
        const want = strafe ? 0 : clamp(turn(yaw - dir) * 6, -2.72, 2.72)
        angular += clamp(want - angular, -dt * 10, dt * 10)
        bot.root.rotation.y += angular * dt
        bot.speed = speed / 1.28
        // Safety takes priority over the planned speed and route.
        let measured: Point | undefined
        for (const obs of map.values()) {
          const d = dist(a, obs)
          if (d < 0.302 && d < dist(bot.pos, obs) - 0.000001) {
            measured = obs
            break
          }
        }
        const contact = blocks.find((b) => hits(a.x, a.z, b, 0.305) && !hits(bot.pos.x, bot.pos.z, b, 0.304))
        const obstacle = this.physics.parts.body(a.x, bot.pos.y, a.z)
        if (obstacle && !contact && !measured) {
          const old = this.physics.parts.body(bot.pos.x, bot.pos.y, bot.pos.z)
          if (old?.part !== obstacle.part || obstacle.distance < old.distance - 0.00001)
            measured = V(obstacle.point.x, 0, obstacle.point.z)
        }
        if (measured || contact) {
          hardStops++
          angular = 0
          // A glancing bumper hit gives one point on the near surface. The
          // direction of travel can miss the actual obstacle by a wide angle.
          const x = contact ? clamp(a.x, contact.x - contact.w / 2, contact.x + contact.w / 2) : measured!.x
          const z = contact ? clamp(a.z, contact.z - contact.d / 2, contact.z + contact.d / 2) : measured!.z
          map.set(-50 - attempt, { x, z, t: this.time })
          blockedAt = V(x, 0.38, z)
          bot.speed = 0
          return true
        }
        bot.pos.copy(a)
        if (this.vision.frames !== frame && this.time >= nextCheck && attempt < 10) {
          frame = this.vision.frames
          // Keep the same task and preserve speed when a fresh depth sample
          // reveals a clear detour ahead. A blocked approach still stops.
          if (route.blockedAhead(map.values())) {
            nextCheck = this.time + 0.54
            const alt =
              plan(bot.pos, p, routeBlocks, map.values(), close) ??
              plan(bot.pos, p, blocks, map.values(), close)
            if (alt?.length) {
              const path = trajectory(bot.pos, alt, routeBlocks, map.values(), speed)
              if (path && Math.abs(turn(path.yaw - yaw)) < 0.8) {
                bypass = path
                return true
              }
            }
          }
        }
      })
      walk.walking = true
      yield walk
      this.drive = false
      if (bypass) continue
      bot.speed = 0
      if (!blockedAt) return true
      // Tilt the RGB-D view toward the base before planning another approach.
      const hit: T.Vector3 = blockedAt
      this.target = hit
      yield wait('查看近处的障碍', 0.26)
      this.scan(hit, true)
      // The padded A* grid can close around the current cell. Move only
      // along the outward contact normal and only if that space stays free.
      if (!plan(bot.pos, p, blocks, map.values(), close)) {
        const origin = bot.pos.clone(),
          away = origin.clone().sub(hit).setY(0).normalize()
        // A chair beside a doorway can point the contact normal straight into
        // the jamb. Only back out along a clear segment that reconnects to the route.
        const exit = origin.clone()
        for (const angle of [0, 0.65, -0.65, 1.21, -1.21, 1.54, -1.54]) {
          const dir = away.clone().applyAxisAngle(V(0, 1, 0), angle)
          let clear = true
          for (let j = 1; j <= 8; j++) {
            const probe = origin.clone().addScaledVector(dir, 0.032 * j)
            if (
              blocks.some((b) => hits(probe.x, probe.z, b, 0.305)) ||
              this.physics.parts.body(probe.x, probe.y, probe.z)
            )
              clear = false
            for (const obs of map.values())
              if (dist(probe, obs) < Math.min(0.302, dist(origin, obs)) - 0.000001) clear = false
            if (!clear) break
          }
          if (!clear) continue
          const end = origin.clone().addScaledVector(dir, 0.256)
          if (plan(end, p, blocks, map.values(), close)) {
            exit.copy(end)
            break
          }
        }
        if (dist(exit, origin) < 0.001) exit.addScaledVector(away, 0.174)
        yield wait('沿障碍边缘退让', 0.68, (u) => {
          const next = origin.clone().lerp(exit, smooth(u))
          if (this.physics.parts.body(next.x, next.y, next.z)) return true
          for (const b of blocks)
            if (hits(next.x, next.z, b, 0.305) && !hits(bot.pos.x, bot.pos.z, b, 0.304)) return true
          for (const b of map.values())
            if (dist(next, b) < 0.302 && dist(next, b) < dist(bot.pos, b) - 0.000001) return true
          bot.pos.copy(next)
        })
      }
      this.target = undefined
    }
    this.drive = false
    return false
  }
  *moveRequired(p: T.Vector3, name: string, close = true): Flow {
    while (!(yield* this.travel(p, name, close))) {
      const ans = yield* this.question('目前没有可通过的路线。可以挪开挡路的家具，再让我试一次。', [
        '重新找路',
        '结束任务',
      ])
      if (ans) throw new Error('route cancelled')
      this.vision.clear()
    }
  }
  private arms: ArmGuard
  private *obstructed(hit: Obstruction): Flow {
    const answer = yield* this.question(
      hit.key === 'dispenser' || hit.key.startsWith('home:')
        ? hit.part + '离' + obstacleName(hit.key) + '太近，动作已暂停。请检查周围的空间。'
        : hit.part + '可能碰到' + obstacleName(hit.key) + '。请按 B 把它挪开，再让我试一次。',
      ['重新检查', '结束任务'],
    )
    if (answer) throw new Error('retry cancelled')
  }
  private *armMove(
    goal: ReturnType<typeof armPose>,
    title: string,
    seconds: number,
    straight = false,
    update?: () => void,
  ): Flow {
    const k = this.subject!,
      b = this.bot
    let replans = 0
    for (;;) {
      const restricted = (pt: T.Vector3) => atShelf(pt) || dist(pt, fridge) < 0.44
      const route = this.arms.plan(
        k,
        goal,
        seconds,
        this.time,
        straight ? 'straight' : restricted(goal.focus) || restricted(b.focus) ? 'limited' : 'free',
      )
      if (!route.legs) {
        yield* this.obstructed(route.conflict!)
        replans = 0
        continue
      }
      let interrupted: Obstruction | undefined,
        changed = false
      const label = route.conflict
        ? (route.side ? '侧移避开' : '抬高避开') + obstacleName(route.conflict.key)
        : title
      for (const leg of route.legs) {
        yield wait(label, leg.seconds, (u) => {
          if (this.arms.changed(k, route.list)) {
            changed = true
            return true
          }
          const safe = armPose(b)
          interpolate(b, leg.from, leg.to, smooth(u))
          {
            b.previewArms(this.time)
            interrupted = this.arms.hit(route.list)
            if (interrupted) {
              setPose(b, safe)
              return true
            }
            update?.()
          }
        })
        if (changed || interrupted) break
      }
      if (!changed && !interrupted) return
      if (interrupted && ++replans > 1) {
        yield* this.obstructed(interrupted)
        replans = 0
      } else yield wait('附近物品移动，重新检查', 0.14)
    }
  }
  private *adjustGrip(change: { grip?: number; support?: number }, title: string, seconds: number): Flow {
    yield* this.armMove({ ...armPose(this.bot), ...change }, title, seconds)
  }
  *reach(p: T.Vector3, n: number, name: string, seconds = 0.44, twist = this.bot.twist): Flow {
    if (this.subject && this.bot.tool === this.subject) {
      yield* this.armMove({ ...armPose(this.bot), focus: p.clone(), reach: n, twist }, name, seconds)
      return
    }
    const startTwist = this.bot.twist
    const bot = this.bot,
      from = bot.focus.clone(),
      prev = bot.reach
    if (prev < 0.02) from.copy(p)
    yield wait(name, seconds, (u) => {
      const y = smooth(u)
      bot.twist = startTwist + (twist - startTwist) * y
      bot.focus.lerpVectors(from, p, y)
      bot.reach = prev + (n - prev) * y
    })
  }
  *hinge(open: boolean): Flow {
    const a = this.door,
      b = Number(open)
    if (Math.abs(a - b) < 0.01) return
    const handle = (v: number) =>
      V(
        ...cold(
          hinge.x - Math.cos(hinge.angle * v) * hinge.gripX + Math.sin(hinge.angle * v) * hinge.gripZ,
          1.2,
          hinge.z + Math.sin(hinge.angle * v) * hinge.gripX + Math.cos(hinge.angle * v) * hinge.gripZ,
        ),
      )
    const bot = this.bot
    // Follow the free edge. Walking through the chord would put the closing
    // forearm on the wrong side of the moving panel.
    const stance = (v: number) => {
      const t = hinge.angle * v,
        length = 1.72 - (villa ? 0.25 : 0) * v,
        front = 0.54 - 1.13 * v
      return V(
        ...cold(
          hinge.x - length * Math.cos(t) + front * Math.sin(t),
          0,
          hinge.z + length * Math.sin(t) + front * Math.cos(t),
        ),
      )
    }
    const full = !!this.physics.held
    const hold = () =>
      V(-0.065, 1.146, 0.32)
        .applyAxisAngle(V(0, 1, 0), bot.root.rotation.y)
        .add(bot.pos)
    const support = function* (program: Flow): Flow {
      for (const step of program) {
        const fn = step.frame
        yield {
          ...step,
          frame: (u, dt) => {
            const r = fn?.(u, dt)
            if (full) bot.focus.copy(hold())
            return r
          },
        }
      }
    }
    this.doorAction = open ? '前往冰箱' : '关好冰箱'
    yield* support(this.moveRequired(stance(a), open ? '靠近冰箱' : '为关门留出空间', false))
    if (open) this.doorAction = '打开冰箱'
    this.target = handle(a)
    const bias = full ? (villa ? -0.15 : -0.39) : 0.39
    yield* support(this.face(handle(a), bias))
    if (full) {
      bot.otherFocus.copy(handle(a))
      yield wait('另一只手握住把手', 0.54, (u) => {
        bot.otherReach = smooth(Math.min(1, u * 1.3))
        bot.handleGrip = smooth(clamp((u - 0.73) / 0.27, 0, 1))
      })
    } else {
      bot.tool = 'handle'
      yield* this.reach(handle(a), 1, '握住冰箱把手')
      yield wait('握住冰箱把手', 0.15, (u) => {
        bot.grip = smooth(u)
      })
    }
    const delta = bot.pos.clone().sub(stance(a))
    yield wait(open ? '打开冰箱' : '关好冰箱', 1.65, (u) => {
      const v = a + (b - a) * smooth(u)
      const next = stance(v).addScaledVector(delta, 1 - smooth(u))
      this.setDoor(v)
      bot.pos.copy(next)
      const point = handle(v)
      this.target = point
      bot.root.rotation.y += turn(heading(next, point) + bias - bot.root.rotation.y)
      if (full) {
        bot.otherFocus.copy(point)
        bot.focus.copy(hold())
      } else bot.focus.copy(point)
    })
    if (full)
      yield wait('松开把手', 0.42, (u) => {
        bot.handleGrip = 1 - smooth(Math.min(1, u * 3.5))
        bot.otherReach = 1 - smooth(clamp((u - 0.28) / 0.72, 0, 1))
      })
    else {
      yield wait('松开把手', 0.13, (u) => {
        bot.grip = 1 - smooth(u)
      })
      yield* this.reach(handle(b), 0, '松开把手')
      bot.tool = undefined
    }
    this.doorAction = ''
    this.vision.clear()
  }
  *see(k: Kind, p: T.Vector3): Flow<T.Vector3 | undefined> {
    this.target = p
    yield* this.face(p)
    yield wait('观察' + itemSpec[k].name, 0.3)
    let found = this.scan(p, true).get(k)
    if (!found) {
      for (const dx of [-0.35, 0.35]) {
        const next = p.clone().add(V(dx, 0, dx))
        this.target = next
        yield wait('换个角度查看', 0.22)
        found = this.scan(next).get(k)
        if (found) break
      }
    }
    return found?.p.clone()
  }
  *search(k: Kind, goal?: Place): Flow<T.Vector3 | undefined> {
    const memory = this.vision.memory.get(k)
    // The user can drag either table in the sandbox. Aim the search at the
    // current furniture, never at a hidden item's physics coordinates.
    const tea = this.physics.surfaceFor('茶几')!,
      dining = this.physics.surfaceFor('餐桌')!
    const teaProbe = V(tea.x + 0.022, 0.549, tea.z + 0.139)
    const diningProbe = V(dining.x + 0.03, 0.86, dining.z + 0.205 * diningRoom.side)
    const spots =
      k === 'mug'
        ? [mugShelf, counter, desk, diningProbe, teaProbe, cabinet, bookshelf, fridge]
        : k === 'water'
          ? [fridge, desk, diningProbe, teaProbe, counter, cabinet, bookshelf]
          : ['plate', 'coffee', 'file'].includes(k)
            ? [diningProbe, counter, teaProbe, desk, cabinet, bookshelf, fridge]
            : [teaProbe, cabinet, bookshelf, desk, diningProbe, counter, fridge]
    const probes = memory ? [memory.p, ...spots] : [...spots]
    for (let i = 0; i < probes.length; i++) {
      const p = probes[i]
      if (i && memory && dist(p, memory.p) < 0.13) continue
      const inFridge = dist(p, fridge) < 0.5
      const stand =
        p === mugShelf
          ? V(-4.0, 0, -3.8)
          : atShelf(p)
            ? shelfStand
            : inFridge
              ? V(...cold(-0.429, 0, 1.027))
              : p === teaProbe
                ? V(tea.x + 0.072, 0, tea.z + 1.038)
                : p === diningProbe
                  ? V(dining.x + 0.008, 0, dining.z + 1.151 * diningRoom.side)
                  : p
      // Approach the handle directly when the door is closed.
      if (inFridge && this.door < 0.99) yield* this.hinge(true)
      if (!(yield* this.travel(stand, '前往' + locate(p) + '寻找' + itemSpec[k].name, stand === p))) continue
      const hit = yield* this.see(k, p)
      if (hit) return hit
      if (inFridge && goal !== '冰箱冷藏层') yield* this.hinge(false)
    }
  }
  private *holdDuring(action: Flow, carry: () => T.Vector3): Flow {
    const bot = this.bot
    for (const step of action) {
      const fn = step.frame
      let start = 0
      const attemptedSwivels = new Set<number>()
      do {
        let contact: Obstruction | undefined, level: number | undefined, elbow: number | undefined
        const begin = start
        yield {
          ...step,
          duration: step.duration * (1 - begin),
          frame: (u, dt) => {
            const a = begin + (1 - begin) * u
            const pos = bot.pos.clone(),
              yaw = bot.root.rotation.y,
              focus = bot.focus.clone()
            const finished = fn?.(a, dt)
            const next = carry()
            const jump = next.y - focus.y
            if (jump > 0.045) {
              level = next.y
              bot.pos.copy(pos)
              bot.root.rotation.y = yaw
              bot.speed = 0
              return true
            }
            bot.focus.copy(next)
            bot.focus.y = focus.y + clamp(jump, -dt * 0.86, dt * 0.86)
            const list = this.arms.nearby(this.subject!)
            {
              bot.previewArms(this.time)
              contact = this.arms.hit(list)
              if (contact) {
                if (contact.part === '手臂') {
                  const saved = bot.swivel
                  attemptedSwivels.add(saved)
                  for (const swivel of [0, 0.78, 1.38]) {
                    if (attemptedSwivels.has(swivel)) continue
                    if (Math.abs(swivel - saved) < 0.001) continue
                    bot.swivel = swivel
                    bot.previewArms(this.time)
                    if (!this.arms.hit(list, 0.018)) {
                      elbow = swivel
                      break
                    }
                  }
                  bot.swivel = saved
                }
                bot.pos.copy(pos)
                bot.root.rotation.y = yaw
                bot.focus.copy(focus)
                bot.speed = 0
                return true
              }
            }
            start = a
            return finished
          },
        }
        if (level !== undefined) {
          yield* this.reach(bot.focus.clone().setY(level), 1, '抬高避开新出现的物品', 0.47)
        } else if (elbow !== undefined) {
          yield* this.armMove(
            { ...armPose(bot), swivel: elbow },
            '抬肘避开' + obstacleName(contact!.key),
            0.45,
          )
        } else if (contact) yield* this.obstructed(contact)
        else break
      } while (start < 1)
    }
  }
  readonly sinkFlow: SinkFlow
  private *serviceCup(job: CupJob, carry: () => T.Vector3): Flow {
    const cup = this.physics.cup,
      b = this.bot,
      water = this.sinkFlow
    yield* this.holdDuring(this.moveRequired(sinkStand, '前往厨房水槽', false), carry)
    this.target = rinsePoint
    yield* this.holdDuring(this.face(rinsePoint), carry)
    const supported = b.support
    if (supported) yield* this.adjustGrip({ support: 0 }, '握稳杯把，撤出托手', 0.92)
    const twist = turn(PI - b.root.rotation.y)
    yield* this.reach(sinkFront, 1, '在水槽前调整杯口', 0.56, twist)
    yield* this.reach(spillPoint, 1, '移到排水口上方', 0.64)
    if (cup.ml) yield* this.drainCup('倒掉剩余饮料')
    if (job === 'rinseMug') {
      const under = rinsePoint.clone().setZ(spillPoint.z)
      yield* this.reach(under, 1, '在龙头前调低杯口', 0.26)
      yield* this.armMove({ ...armPose(b), focus: rinsePoint.clone() }, '水平送到感应水龙头下', 0.61, true)
      const ready = () =>
        this.physics.held?.key === 'mug' &&
        b.palm.distanceTo(rinsePoint) < 0.004 &&
        !this.arms.hit(this.arms.nearby('mug'))
      if (!ready()) throw Error('interrupted pour')
      this.fillingOrder = true
      yield wait('感应出水 · 冲洗杯壁', 2.45, (u) => {
        if (!ready()) throw Error('interrupted pour')
        cup.set('pure', 240 * u, 1)
        water.fill(cup.ml, u, this.time)
      })
      water.reset()
      cup.set('pure', 240)
      yield wait('关闭感应水流', 0.28)
      yield* this.armMove({ ...armPose(b), focus: under }, '从水龙头下水平取出', 0.6, true)
      yield* this.reach(spillPoint, 1, '移到排水口上方', 0.28)
      yield* this.drainCup('倒净冲洗水')
      cup.rinsed = true
    }
    yield* this.reach(sinkFront, 1, '移出水槽', 0.53)
    yield* this.reach(carry(), 1, '收回随行杯', 0.45, 0)
    if (supported) yield* this.adjustGrip({ support: supported }, '托稳杯底', 0.85)
  }
  private *drainCup(title: string): Flow {
    const b = this.bot,
      q = this.physics,
      cup = q.cup,
      flavor = cup.flavor!,
      start = cup.ml
    const pour = () => {
      const ml = Math.min(start, capacity(b.tipCup))
      cup.set(flavor, ml)
      cup.tilt(b.tipCup, q.heldAngle(b.root.rotation.y + b.twist), start)
      if (ml < start && ml > 0) this.sinkFlow.pour(b.tipCup, flavor, this.time)
      else this.sinkFlow.reset()
    }
    yield* this.armMove({ ...armPose(b), tipCup: 1.86 }, title, 2.36, true, pour)
    this.sinkFlow.reset()
    cup.set()
    this.fillingOrder = false
    yield wait('沥净杯口', 0.45)
    yield* this.armMove({ ...armPose(b), tipCup: 0 }, '扶正杯子', 1.05, true)
  }
  private *fillCup(flavor: Flavor, carry: () => T.Vector3): Flow {
    const tap = this.stage.house.dispenser,
      cup = this.physics.cup
    const stand = V(fountain.x, 0, fountain.z + 0.76)
    const fail = () => {
      throw new Error('interrupted pour')
    }
    yield* this.holdDuring(this.moveRequired(stand, '前往饮水机', false), carry)
    this.target = tap.target
    yield* this.holdDuring(this.face(tap.target), carry)
    // Level outside the housing. Once in the bay a detour over or around
    // an obstruction would not be a valid insertion or withdrawal.
    yield* this.reach(tap.approach, 1, '在饮水机前调整杯高', 0.52, 0)
    const slide = (focus: T.Vector3, label: string) =>
      this.armMove({ ...armPose(this.bot), focus: focus.clone() }, label, 0.83, true)
    yield* slide(tap.target, '杯口对准出水口')
    const ready = () =>
      tap.ready &&
      this.physics.held?.key === 'mug' &&
      tap.aligned(cup) &&
      !this.arms.hit(this.arms.nearby('mug'))
    if (!ready() || cup.ml) fail()
    this.fillingOrder = true
    yield wait('饮水机确认杯口位置', 0.36)
    yield wait('接取' + servings[flavor].name, 4.1, (u) => {
      if (!ready() || !tap.dispense(cup, flavor, u, this.time)) fail()
    })
    yield wait('停止出水 · 检查液面', 0.51)
    if (cup.ml !== servingML || cup.flavor !== flavor) fail()
    tap.reset()
    yield* slide(tap.approach, '水平取出随行杯')
    yield* this.reach(carry(), 1, '已接好' + servings[flavor].name, 0.53)
  }
  private *drink(flavor: Flavor, goal: Place): Flow {
    const tap = this.stage.house.dispenser,
      cup = this.physics.cup
    let wash = false
    if (cup.ml && (cup.flavor !== flavor || cup.ml < servingML)) {
      const answer = yield* this.question('随行杯里还有' + cup.name + '，喝完了吗？也可以让我倒掉并冲洗。', [
        '已喝完，重新接',
        '保留原饮品',
        '倒掉并冲洗后再接',
      ])
      if (answer === 1) throw new Error('retry cancelled')
      if (answer === 2) wash = true
      else cup.set()
    }
    while ((!cup.ml || wash) && !tap.ready) {
      const answer = yield* this.question('饮水机未通电。按 J 在灯与电器里接电并开启后重试。', [
        '重新检查',
        '结束任务',
      ])
      if (answer) throw new Error('retry cancelled')
    }
    yield* this.transfer('mug', goal, flavor, wash ? 'rinseMug' : undefined)
  }
  *transfer(k: Kind, goal?: Place, flavor?: Flavor, service?: CupJob): Flow {
    const closed = this.door < 0.1
    yield* this.deliver(k, goal, flavor, service)
    if ((closed || goal === '冰箱冷藏层') && this.door > 0.1) yield* this.hinge(false)
  }
  private chooseGrasp(k: Kind, p: T.Vector3, side: number, twist: number, shelf = false) {
    const b = this.bot
    const angles =
      k === 'plate'
        ? [0, 0.54, -0.54, 0.95, -0.95, PI / 2]
        : k === 'book' || k === 'file'
          ? shelf || atShelf(p)
            ? [PI / 2, -PI / 2, 0]
            : [0, PI / 2, -PI / 2]
          : k === 'water'
            ? [0, 0.69, -0.69, 1.18, -1.18]
            : [0]
    let first: Obstruction | undefined
    for (const delta of angles) {
      for (const primary of k === 'remote' ? [side, -side] : [side]) {
        for (const swivel of [0, 0.82, 1.36]) {
          b.primary = primary
          b.across = (k === 'book' || k === 'file') && delta !== 0
          b.swivel = swivel
          b.twist = turn(twist + delta)
          const hit = this.arms.pinch(
            k,
            p,
            this.time,
            false,
            b.twist,
            b.swivel,
            atShelf(p) || dist(p, fridge) < 0.55 ? 0.024 : 0.151,
          )
          if (!hit) return { ok: true as const, avoided: first, delta }
          first ??= hit
          if (hit.part !== '手臂') break
        }
      }
    }
    b.primary = side
    b.twist = twist
    b.across = false
    b.swivel = 0
    return { ok: false as const, hit: first! }
  }
  // Try a short sideways approach for a two-handed grasp before asking for help.
  // A candidate is checked with the arm solver, then reached by normal navigation.
  private approachSide(k: Kind, p: T.Vector3) {
    const b = this.bot,
      origin = b.pos.clone(),
      yaw = b.root.rotation.y
    const lateral = V(1, 0, 0).applyAxisAngle(V(0, 1, 0), heading(origin, p))
    const saved = armPose(b)
    try {
      for (const distance of [0.28, -0.28, 0.42, -0.42]) {
        const q = origin.clone().addScaledVector(lateral, distance)
        if (dist(q, p) > 0.87 || this.physics.blocks.some((block) => hits(q.x, q.z, block, 0.36))) continue
        if (!plan(origin, q, this.physics.blocks, this.vision.occupancy.values(), false)) continue
        b.pos.copy(q)
        b.root.rotation.y = heading(q, p)
        const twist = aligned(k) ? Math.round(b.root.rotation.y / PI) * PI - b.root.rotation.y : 0
        if (this.chooseGrasp(k, p, -1, twist).ok) return q
      }
    } finally {
      b.pos.copy(origin)
      b.root.rotation.y = yaw
      b.across = false
      b.primary = -1
      setPose(b, saved)
      b.previewArms(this.time)
    }
  }
  private *deliver(k: Kind, goal?: Place, flavor?: Flavor, service?: CupJob): Flow {
    const handled = k === 'coffee' || k === 'mug'
    const needsFill = () => service || (flavor && !this.physics.cup.ml)
    const yaw = () => (k === 'mug' ? this.physics.cup.mug.rotation.y : this.physics.cupYaw)
    this.subject = k
    const bot = this.bot,
      sp = itemSpec[k]
    const both = paired(k),
      careful = this.careful.has(k)
    const axis = () => Math.round(bot.root.rotation.y / PI) * PI - bot.root.rotation.y
    let side = -1,
      graspShift = 0,
      dropTwist = 0,
      dropSwivel = 0,
      repositioned = false
    // Resolve the actual surface and a free footprint before committing to the pickup.
    let slot = this.physics.destination(k, goal)
    while (!slot) {
      const response = yield* this.question(
        goal
          ? goal + '的放置位置被占用，请先腾出空间。'
          : k === 'plate'
            ? '沥水架上已经有东西了，请留出放餐盘的空间。'
            : sp.name + '的放置位置被占用，请先腾出空间。',
        ['重新检查', '结束任务'],
      )
      if (response) throw new Error('retry cancelled')
      slot = this.physics.destination(k, goal)
    }
    let destination = slot
    const place = goal ?? this.physics.placeAt(slot.x, slot.z)!
    const shelve = place === '书架'
    const refrigerate = place === '冰箱冷藏层'
    const inset = shelve || refrigerate
    const surface = this.physics.surfaceFor(place)!
    const canLand = () => this.physics.fits(k, place, destination.x, destination.y - sp.h / 2, destination.z)
    // Open before pickup: some items need both hands throughout the trip.
    if (refrigerate && this.door < 0.99) yield* this.hinge(true)
    const isPlaced = (seen: T.Vector3) => {
      const actual = this.physics.items.find((ob) => ob.key === k)!.mesh.position
      return (
        seen.distanceTo(destination) < 0.122 &&
        this.physics.support(actual.x, actual.z) === surface &&
        dist(actual, destination) < 0.075 &&
        this.physics.supported(k, place)
      )
    }
    let node: Node = 'find',
      p = V(),
      tries = 0
    while (node !== 'done') {
      this.node = node
      let ok = false
      switch (node) {
        case 'find': {
          const hit = yield* this.search(k, place)
          if (hit) {
            p = hit
            ok = true
            if (!needsFill() && isPlaced(p)) return
            if (!needsFill() && goal && this.physics.supported(k, place) && this.physics.register(k, p))
              return
            if (k === 'book' && this.task === 'tidy' && locate(p) === '书房') return
          } else {
            const choice = yield* this.question(
              '还没找到' + sp.name + '。请检查是否被遮住，或把它放在茶几、餐桌或书桌等可见位置。',
              ['再找一次', '结束任务'],
            )
            if (choice) throw new Error('missing')
            this.vision.clear()
          }
          break
        }
        case 'approach':
          ok = dist(bot.pos, p) < 0.68 || (yield* this.travel(p, '靠近' + sp.name))
          break
        case 'confirm': {
          this.target = p
          if (handled) side = Math.cos(yaw() - heading(bot.pos, p)) >= 0 ? 1 : -1
          yield* this.face(p, both ? 0 : -side * 0.29)
          yield wait('复核目标位置', 0.236)
          let hit = this.scan(p).get(k)
          if (!hit) {
            yield wait('就近复核目标', 0.24)
            hit = this.scan(p.clone().add(V(-0.065, 0, 0.04))).get(k)
          }
          if (hit && dist(bot.pos, hit.p) < 0.93) {
            p = hit.p
            ok = true
          }
          break
        }
        case 'pick': {
          bot.primary = side
          bot.tool = k
          bot.twist = handled
            ? turn(yaw() - bot.root.rotation.y - (side < 0 ? PI : 0))
            : aligned(k)
              ? axis()
              : 0
          const registered = this.physics.register(k, p)
          if ((k === 'book' || k === 'file') && this.physics.sideways(k))
            bot.twist += bot.twist > 0 ? -PI / 2 : PI / 2
          const selection = this.chooseGrasp(
            k,
            registered ?? p,
            side,
            bot.twist,
            shelve || (refrigerate && k === 'file' && villa),
          )
          if (!selection.ok) {
            const shifted =
              !repositioned && both && selection.hit.part === '手臂'
                ? this.approachSide(k, registered ?? p)
                : undefined
            bot.tool = undefined
            if (shifted) {
              repositioned = true
              if (yield* this.travel(shifted, '换个位置避开' + obstacleName(selection.hit.key), false)) {
                node = 'confirm'
                continue
              }
            }
            yield* this.obstructed(selection.hit)
            repositioned = false
            this.vision.clear()
            node = 'find'
            continue
          }
          if (registered) p = registered
          side = bot.primary
          graspShift = selection.delta
          if (shelve && (k === 'book' || k === 'file') && !bot.across) {
            // Both short ends may be blocked at pickup. Keep the valid grip
            // and turn the whole load for the shelf so neither wrist goes
            // between the back plate and the load.
            destination = destination.clone().setX(surface.x)
          }
          if (selection.avoided) yield wait('换个角度避开' + obstacleName(selection.avoided.key), 0.47)
          // Approach a rim from above. The bottle is withdrawn sideways to stay below its shelf.
          const onShelf = atShelf(p),
            inCold = dist(p, fridge) < 0.54
          const height = onShelf || inCold ? 0.024 : k === 'water' ? 0.071 : 0.125
          const above = p.clone().add(V(0, height, 0))
          yield* this.reach(above, 1, '伸手拿取' + sp.name, 0.53)
          const hit = this.scan(p).get(k)
          const fit = hit && hit.p.distanceTo(p) < 0.066 ? this.physics.register(k, hit.p) : undefined
          if (fit) {
            p = fit
            yield* this.reach(p, 1, handled ? '对准杯把' : both ? '双手对齐两侧' : '对准抓取位置', 0.29)
            yield* this.adjustGrip(
              { grip: 1 },
              handled ? '穿指握住杯把' : both ? '两侧合拢' : '合拢手指',
              0.31,
            )
            ok = this.physics.contact(bot, k)
          }
          if (!ok) {
            yield* this.adjustGrip({ grip: 0 }, '重新调整', 0.2)
            yield* this.reach(above, 1, '重新调整', 0.27)
            yield* this.reach(above, 0, '重新调整')
            bot.tool = undefined
            bot.across = false
            bot.swivel = 0
            bot.twist = 0
            bot.primary = -1
            break
          }
          const raised = p.clone().add(V(0, onShelf || inCold ? height : 0.151, 0))
          yield* this.reach(raised, 1, '平稳抬起')
          if (onShelf || inCold)
            yield* this.reach(
              raised
                .clone()
                .add(inCold ? V(0, 0, 0.25).applyAxisAngle(V(0, 1, 0), fridgeYaw) : V(0.25, 0, 0)),
              1,
              '移出层板',
              0.43,
            )
          break
        }
        case 'carry': {
          // Preserve the free hand for the refrigerator until its door is clear.
          const closing = k === 'water' && this.door > 0.1 && !refrigerate
          const hold = V(both ? 0 : side * 0.065, 1.146, both ? 0.342 : 0.32)
          const centre = V(both ? 0 : side * 0.025, 1.161, 0.338)
          if (careful && !closing) hold.copy(centre)
          // Fold a flat load closer to the chest before the first turn out
          // of a shallow shelf. A sideways file can otherwise catch the
          // underside of the board above as the base pivots.
          if (both && atShelf(p)) hold.z = 0.275
          const carry = () => {
            const c = hold
              .clone()
              .applyAxisAngle(V(0, 1, 0), bot.root.rotation.y)
              .add(bot.pos)
            // Start clearing tall neighbours well before the load reaches them.
            for (const other of this.physics.items) {
              if (other.key === k) continue
              const at = other.mesh.position
              const gap = Math.min(dist(c, at), dist(bot.pos, at) - 0.17)
              if (gap > 0.99) continue
              const top = at.y + itemSpec[other.key].h
              const height = Math.min(
                1.34,
                top + sp.h / 2 + (careful ? 0.155 : 0.11) + T.MathUtils.smoothstep(top, 0.94, 1.036) * 0.125,
              )
              c.y = Math.max(
                c.y,
                T.MathUtils.lerp(hold.y, height, 1 - T.MathUtils.smoothstep(gap, 0.46, 0.99)),
              )
            }
            return c
          }
          yield* this.reach(carry(), 1, '收拢手臂', 0.54, 0)
          if (closing) {
            yield* this.hinge(false)
            if (careful) {
              hold.copy(centre)
              yield* this.reach(carry(), 1, '移至身前', 0.42, 0)
            }
          }
          if (careful) {
            yield* this.adjustGrip({ support: 1 }, '翻掌托底 · ' + sp.name, both ? 0.92 : 1.09)
            // Verify the pad after the arm solver has applied its reach limit.
            const pad = bot.supportPad,
              body = this.physics.held?.mesh.position
            if (
              !body ||
              bot.supportNormal.y < 0.995 ||
              Math.abs(pad.y - body.y) > 0.003 ||
              Math.hypot(body.x - pad.x, body.z - pad.z) > Math.min(sp.w, sp.d) / 2
            )
              throw new Error('托底接触不足')
          }
          if (both && bot.swivel > 0 && !this.arms.hit(this.arms.nearby(k))) {
            // A lifted elbow that cleared a bottle at pickup can protrude
            // into a door frame. Sweep back to neutral in free space.
            const neutral = { ...armPose(bot), swivel: 0 }
            if (this.arms.plan(k, neutral, 0.54, this.time, 'straight').legs)
              yield* this.armMove(neutral, '收肘准备通行', 0.54)
          }
          if (service) {
            yield* this.serviceCup(service, carry)
            service = undefined
          }
          if (flavor && needsFill()) yield* this.fillCup(flavor, carry)
          // Keep the held object fixed to the moving hand throughout navigation.
          const label = shelve ? '书房书架' : (goal ?? locate(destination))
          const tried: T.Vector3[] = []
          for (;;) {
            const approach = shelve
              ? shelfStand
              : refrigerate
                ? V(...cold(k === 'file' ? -0.089 : -0.192, 0, 0.957))
                : destination
            // Leave enough room for the elbow to fold back alongside the island.
            const narrow = villa && place === '厨房台面' && destination.x > -4.18
            const stand = narrow ? V(Math.min(-4.24, destination.x), 0, -3.775) : approach
            yield* this.holdDuring(this.moveRequired(stand, '送往' + label, !inset && !narrow), carry)
            this.target = destination
            yield* this.holdDuring(this.face(destination, both || refrigerate ? 0 : -side * 0.31), carry)
            if (shelve && (k === 'book' || k === 'file') && !bot.across)
              graspShift = axis() > 0 ? -PI / 2 : PI / 2
            // A free footprint might still trap a thumb or prevent withdrawal.
            let clash: Obstruction | undefined
            outer: for (const swivel of new Set([bot.swivel, 0.72, 1.26])) {
              for (const angle of sp.round ? [0, 0.53, -0.53, 1.06, -1.06] : [turn(axis() + graspShift)]) {
                dropTwist = angle
                dropSwivel = swivel
                clash = this.arms.pinch(
                  k,
                  destination,
                  this.time,
                  true,
                  angle,
                  swivel,
                  inset ? 0.024 : undefined,
                )
                if (!clash) break outer
              }
            }
            if (!clash && canLand()) {
              if (sp.round && dropTwist !== 0) yield wait('换个角度避开旁边的物品', 0.44)
              break
            }
            tried.push(destination)
            const alt = this.physics.destination(k, place, tried)
            if (alt) {
              destination = alt
              yield wait(place + '上换个落点', 0.54)
              continue
            }
            if (clash) yield* this.obstructed(clash)
            else if (
              yield* this.question(place + '的放置位置已变化，请先腾出空间。', ['重新检查', '结束任务'])
            )
              throw new Error('retry cancelled')
            tried.length = 0
          }
          ok = true
          break
        }
        case 'release': {
          // Recheck before extending into the bay. It may have filled during the trip.
          if (!canLand()) {
            const answer = yield* this.question(place + '的放置位置已变化，请先腾出空间。', [
              '重新检查',
              '结束任务',
            ])
            if (answer) throw new Error('retry cancelled')
            continue
          }
          if (bot.support > 0)
            yield* this.adjustGrip({ support: 0 }, '撤出托手 · ' + sp.name, both ? 0.92 : 1.09)
          if (dropSwivel !== bot.swivel)
            yield* this.armMove({ ...armPose(bot), swivel: dropSwivel }, '抬肘避开旁边的物品', 0.54)
          const above = destination.clone().add(V(0, inset ? 0.024 : k === 'plate' ? 0.181 : 0.136, 0))
          const front = above
            .clone()
            .add(refrigerate ? V(0, 0, 0.273).applyAxisAngle(V(0, 1, 0), fridgeYaw) : V(0.273, 0, 0))
          if (inset) {
            yield* this.reach(front, 1, '对准' + place, 0.48, dropTwist)
            yield* this.reach(above, 1, '平稳送入' + place, 0.56)
          } else yield* this.reach(above, 1, '对准放置位置', 0.54, dropTwist)
          yield* this.reach(destination.clone().add(V(0, 0.0003, 0)), 1, '轻轻放下', 0.49)
          // A blocked landing is not permission to drop from above or onto another prop.
          if (bot.palm.distanceTo(destination) > 0.005 || !canLand()) {
            yield* this.reach(above, 1, '重新检查落点', 0.4)
            const answer = yield* this.question('这个位置暂时放不稳，请先腾出空间。', [
              '重新检查',
              '结束任务',
            ])
            if (answer) throw new Error('retry cancelled')
            continue
          }
          this.physics.release()
          this.fillingOrder = false
          yield* this.adjustGrip({ grip: 0 }, '松开手指', 0.31)
          yield* this.reach(above, 1, '抬手', 0.34)
          if (inset) yield* this.reach(front, 1, '收回手臂', 0.45)
          yield* this.reach(inset ? front : above, 0, '恢复姿态')
          bot.tool = undefined
          bot.across = false
          bot.swivel = 0
          bot.twist = 0
          bot.primary = -1
          ok = true
          break
        }
        case 'check': {
          yield wait('检查是否放稳', 0.3)
          let found = this.scan(destination).get(k)
          if (!found) {
            // A single occluded frame is insufficient reason to start a new search.
            yield wait('再次确认落点', 0.26)
            found = this.scan(destination.clone().add(V(0.053, 0.037, 0))).get(k)
          }
          ok = !!found && isPlaced(found.p)
          break
        }
      }
      if (!ok && ++tries > 3) {
        const ans = yield* this.question(sp.name + '暂时不方便拿取，请把它挪到桌边。', ['重试', '结束任务'])
        if (ans) throw new Error('retry cancelled')
        this.vision.clear()
        tries = 0
        node = 'find'
        continue
      }
      node = transitions[node][ok ? 0 : 1]
    }
  }
  *meal(): Flow {
    yield* this.transfer('plate')
    this.subject = undefined
    const surface = this.physics.surfaceFor('餐桌')!
    const table = V(surface.x + 0.03, 0.86, surface.z + 0.205 * diningRoom.side)
    yield* this.moveRequired(V(surface.x + 0.01, 0, surface.z + 1.144 * diningRoom.side), '返回餐桌', false)
    yield* this.face(table, 0.29)
    this.target = table
    const onTable = this.scan(table)
    const unknown = (['coffee', 'file'] as Kind[]).filter((k) => {
      const seen = onTable.get(k)
      return seen && dist(seen.p, table) < 1.24
    })
    const keep = unknown.map((k) => onTable.get(k)!.p)
    if (this.stains.visible) {
      const center = this.stains.getWorldPosition(V())
      this.bot.tool = 'cloth'
      const p = center.clone().add(V(0, 0.008, 0))
      yield* this.reach(p, 1, '准备清理桌面')
      this.pad.visible = true
      yield wait('擦拭桌面，避开私人物品', 2.6, (u) => {
        const a = p.clone().add(V(Math.sin(u * PI * 6) * 0.211, 0, 0.11 * u - 0.057))
        if (!keep.some((b) => dist(b, a) < 0.235)) this.bot.focus.copy(a)
        this.stains.scale.setScalar(1 - u)
      })
      this.pad.visible = this.stains.visible = false
      yield* this.reach(p, 0, '桌面已清洁')
      this.bot.tool = undefined
    }
    if (unknown.length) {
      const labels = unknown.map((k) => itemSpec[k].name)
      const choice = yield* this.question('桌上还有' + labels.join('和') + '。需要我收走吗？', [
        '保留原位',
        ...labels.map((k) => '收走' + k),
        ...(labels.length > 1 ? ['全部收走'] : []),
      ])
      if (choice)
        for (let j = 0; j < unknown.length; j++)
          if (choice === j + 1 || choice > unknown.length) yield* this.transfer(unknown[j])
    }
  }
  // Kinematic docking and the fixed, level passage along the tea room.
  // No ground-floor A* segment is evaluated while the platform is moving.
  private *roll(x: number, z: number, label: string): Flow {
    const bot = this.bot,
      from = bot.pos.clone(),
      to = V(x, from.y, z),
      d = dist(from, to)
    if (d < 0.001) return
    this.target = undefined
    yield* this.face(to)
    const duration = Math.max(Math.sqrt(d * 2.6), d * (this.stage.house.lift?.active ? 2.05 : 1.33))
    yield {
      ...wait(label, duration, (u) => {
        bot.pos.lerpVectors(from, to, smooth(u))
        bot.speed = (6 * u * (1 - u) * d) / duration / 1.28
      }),
      walking: true,
    }
    bot.speed = 0
  }
  private *gate(open: boolean): Flow {
    const lift = this.stage.house.lift!,
      above = lift.car.position.y === shaft.upper,
      start = 1 - lift.gates[Number(above)].scale.y
    if (Math.abs(start - Number(open)) < 0.003) return
    yield wait(open ? '开启梯门' : '关闭梯门', 0.87, (u) => {
      const a = start + (Number(open) - start) * smooth(u)
      lift.sync(lift.car.position.y, above ? 0 : a, above ? a : 0)
    })
  }
  private *level(up: boolean): Flow {
    const lift = this.stage.house.lift,
      bot = this.bot
    if (!lift) return
    const { x, z, upper, hall, approach } = shaft,
      goal = up ? upper : 0
    if (!lift.active) {
      if (bot.pos.y === goal) return
      if (up) yield* this.moveRequired(V(x, 0, approach), '前往一楼升降梯', false)
      else {
        yield* this.roll(bot.pos.x, hall, '离开茶席')
        yield* this.roll(x, hall, '沿书廊返回升降梯')
      }
      this.vision.clear()
      lift.active = true
      this.target = undefined
      yield* this.face({ x, z })
    }
    // A cancelled ride can start again at either landing or between floors.
    const start = lift.car.position.y
    if (start !== goal) {
      if (start === 0 || start === upper) {
        if (dist(bot.pos, { x, z }) > 0.001) {
          yield* this.gate(true)
          yield* this.roll(x, z, '驶入升降梯')
        }
        yield* this.gate(false)
      }
      yield wait(up ? '乘梯上楼' : '乘梯下楼', Math.max(0.6, (4.9 * Math.abs(goal - start)) / upper), (u) => {
        const h = u === 1 ? goal : start + (goal - start) * smooth(u)
        lift.sync(h, 0, 0)
        bot.pos.y = h
      })
    }
    yield* this.gate(true)
    yield* this.roll(x, up ? hall : approach, up ? '驶入二层书廊' : '返回一楼')
    yield* this.gate(false)
    lift.active = false
    this.vision.clear()
  }
  private *upperTour(): Flow {
    yield* this.level(true)
    const { upper, hall } = shaft
    yield* this.roll(this.bot.pos.x, hall, '进入二层过道')
    for (const [x, z, target, title] of [
      [4.32, hall, V(3.82, upper + 1.48, 4.48), '查看书廊'],
      [8.47, hall, V(8.49, upper + 0.47, 3.32), '查看茶桌'],
    ] as const) {
      yield* this.roll(x, z, '沿二层书廊行驶')
      if (x > 8) yield* this.roll(x, 2.326, '停靠茶室')
      yield* this.face(target)
      this.scan(target, true)
      yield wait(title, 1.72)
      this.target = undefined
    }
    this.careResult = '书廊和茶室巡查完成 · 二楼待命'
  }
  *terrace(): Flow {
    if (!villa) throw new Error('route cancelled')
    yield* this.moveRequired(V(6.94, 0, -4.331), '前往露台入口', false)
    yield* this.moveRequired(V(6.84, 0, -5.874), '穿过落地门', false)
    for (const point of [V(9.023, 0.72, -8.164), V(4.51, 0.29, -8.232)]) {
      yield* this.face(point)
      this.scan(point, true)
      yield wait('观察露台与池畔', 1.13)
    }
    yield* this.moveRequired(V(6.889, 0, -4.216), '沿原路返回室内', false)
    yield* this.moveRequired(V(6.146, 0, -1.536), '回到挑空客厅', false)
    yield* this.face(V(3.414, 0, 0.83))
  }
  *patrol(): Flow {
    const objects = new Set<Kind>()
    let hasPlate = false
    for (const [goal, point] of [
      [V(2.68 + home.lounge, 0, -1.424), lounge],
      [V(table.x, 0, table.z + 0.998 * diningRoom.side), table],
    ]) {
      if (!(yield* this.travel(goal, '巡视' + locate(point), false))) continue
      yield* this.face(point)
      this.target = point
      yield wait('观察桌面上的物品', 0.75)
      const observed = this.scan(point, true)
      for (const [kind, sight] of observed) {
        if (dist(sight.p, point) > 1.21) continue
        if (kind === 'plate' && point === table) hasPlate = true
        if (kind === 'toy' || kind === 'remote' || kind === 'book') objects.add(kind)
      }
    }
    if (!hasPlate && !objects.size) {
      yield wait('在可见区域内没有发现待收物品', 1.61)
      return
    }
    yield wait('根据观察安排家务', 0.55)
    if (hasPlate) {
      this.title = '巡查 · 整理餐桌'
      yield* this.meal()
    }
    for (const k of objects) {
      this.title = '巡查 · 收纳' + itemSpec[k].name
      yield* this.transfer(k)
    }
    this.title = tasks.patrol
  }
  *waterStation(): Flow {
    const care = this.family
    const { x, z, bowlX, bowlZ, profile } = care.station
    const bowl = V(x + bowlZ, profile.bottom + profile.depthAt(care.level), z - bowlX)
    yield* this.moveRequired(V(x + 0.905, 0, z - bowlX + 0.146), '前往' + home.pet + '饮水站', false)
    yield* this.face(bowl)
    this.target = bowl
    yield wait('读取饮水站水位', 0.87)
    if (care.level >= 0.85) {
      this.careResult = '饮水充足 · 未重复加水'
      yield wait(this.careResult, 1.3)
      return
    }
    const cycle = (care.cycle = new Refill(care.level, profile))
    care.pouring = true
    yield wait('饮水机正在补水', cycle.duration, (u) => {
      care.level = cycle.sample(u * cycle.duration)
      bowl.y = profile.bottom + profile.depthAt(care.level)
    })
    care.pouring = false
    care.cycle = undefined
    yield wait('复核水位并关闭出水口', 1.16)
    this.careResult = home.pet + '饮水站 · 已补到 ' + Math.round(care.level * 100) + '%'
  }
  *checkHome(): Flow {
    const c = this.family
    yield* this.moveRequired(V(-3.899, 0, -3.256), '前往厨房查看抽屉', false)
    const target = V(-3.821, 0.73, -4.22)
    yield* this.face(target)
    this.target = target
    yield wait(c.devices.pulled ? '抽屉处于拉开状态' : '查看抽屉与防护开关', 1.28)
    if (villa) yield wait('核对浴缸水位与庭院围栏', 1.35)
    const pending = c.risk
    c.lastReport = pending.length ? pending.join('、') : '未发现已建模的异常'
    this.careResult = pending.length ? '巡查提醒 · ' + c.lastReport : '巡查完成 · 仍需成人看护'
    yield wait(this.careResult, 1.38)
  }
  *makeBed(key: BedTask): Flow {
    const bed = this.stage.house.beds.find((x) => x.task === key)
    if (!bed) throw Error('missing')
    const bot = this.bot
    yield* this.moveRequired(bed.stance, '前往' + bed.name + '床尾', false)
    const middle = bed.local(0, 0.76, 0.67)
    this.target = middle
    yield* this.face(middle)
    yield wait('查看床尾和被面', 0.48)
    this.scan(middle)
    if (dist(bed.stance, bot.pos) > 0.19) {
      const answer = yield* this.question('床尾空间不足，请先移开挡路的家具。', ['重新检查', '结束任务'])
      if (answer) throw Error('route cancelled')
      this.vision.clear()
      return yield* this.makeBed(key)
    }
    bot.primary = -1
    bot.tool = 'linen'
    bot.twist = 0
    const begin = bed.progress
    const reach = (span: number, height: number, amount = 1) => {
      bot.reach = bot.otherReach = amount
      bot.focus.copy(bed.contact(-1, span))
      bot.focus.y += height
      bot.otherFocus.copy(bed.contact(1, span))
      bot.otherFocus.y += height
    }
    yield wait('双手伸向被沿', 0.95, (u) => reach(0, 0.116, smooth(u)))
    yield wait('双手压住床尾巾', 0.53, (u) => {
      reach(0, 0.116 * (1 - smooth(u)))
      bot.grip = smooth(u)
    })
    if (!bed.made) {
      yield wait('提起被沿', 0.65, (u) => {
        bed.set(begin, smooth(u))
        reach(0, 0)
      })
      yield wait('向床尾拉齐被子', 1.27, (u) => {
        const f = smooth(u)
        bed.set(begin + (1 - begin) * 0.8 * f, 1 - smooth(Math.max(0, (u - 0.25) / 0.75)))
        reach(0, 0)
      })
    }
    const spread = bed.progress
    yield wait('向两侧抚平床尾巾', 1.29, (u) => {
      const f = smooth(u)
      bed.set(spread + (1 - spread) * f)
      bot.grip = 1 - f
      reach(f, 0)
    })
    yield wait('抬起双手', 0.45, (u) => reach(1, 0.11 * smooth(u)))
    yield wait('收回手臂', 0.76, (u) => reach(1, 0.11, 1 - smooth(u)))
    bot.tool = undefined
    yield wait('检查整理后的床面', 0.62)
  }
  *lightPath(): Flow {
    const c = this.family
    yield wait('检查' + seniorRoom.label + '至公卫的通道', 0.61)
    c.setLight(true)
    this.careResult = c.routeOpen ? '起夜灯已开 · 模拟通道可达' : '通道可能受阻，请家人查看'
    yield wait(this.careResult, 1.5)
  }
  *greeting(): Flow {
    const c = this.family
    yield* this.moveRequired(V(seniorX, 0, 0.243), '慢行到' + seniorRoom.label + '门外', false)
    const goal = V(seniorX, 1.27, 1.999)
    yield* this.face(goal)
    this.target = goal
    this.bot.greet(this.time)
    yield wait('在门外问候，不进入卧室', 1.5)
    this.replyLeft = 25
    this.waiting = true
    const answer = yield* this.question('模拟问候 · 您还好吗？需要家人过来吗？', [
      '一切都好',
      '需要家人',
      '模拟无应答',
    ])
    this.waiting = false
    this.replyLeft = 0
    c.reply = ['已回应 · 一切都好', '请求家人到场', '未收到回应'][answer]
    if (answer !== 0) {
      c.setHandoff(true)
      this.careResult = c.reply + ' · 请人工确认'
      return
    }
    this.careResult = '问候完成 · 已收到回应'
    yield wait('收到回应，结束问候', 1.01)
  }
  private *standby(k: WaitTask): Flow {
    const place = waitPlaces[k]
    this.target = undefined
    if (k !== 'waitHere') {
      for (;;) {
        const { choices, face, inside } = waitingSpots(k, this.stage.house.blocks)
        let arrived = false
        for (const spot of choices) {
          if (!(yield* this.travel(spot, '前往' + place, false))) continue
          if (!inside(this.bot.pos) || dist(this.bot.pos, spot) > 0.25) continue
          yield* this.face(face)
          arrived = true
          break
        }
        if (arrived) break
        const ans = yield* this.question('去' + place + '的路线或停靠位置被挡住了。', [
          '重新找路',
          '结束任务',
        ])
        if (ans) throw new Error('route cancelled')
        this.vision.clear()
      }
    }
    this.careResult = '我在' + place + '等你'
    yield wait(this.careResult, 0.56)
  }
  private *run(k: Job['task']): Flow {
    this.task = k
    this.subject = undefined
    this.title = tasks[k]
    this.careResult = ''
    if (k !== 'upstairs' && k !== 'waitHere') yield* this.level(false)
    if (isWait(k)) yield* this.standby(k)
    else if (k === 'upstairs') yield* this.upperTour()
    else if (k === 'downstairs') this.careResult = '已在一楼'
    else if (k === 'pet') yield* this.waterStation()
    else if (k === 'child') yield* this.checkHome()
    else if (k === 'night') yield* this.lightPath()
    else if (k === 'checkin') yield* this.greeting()
    else if (k === 'terrace') yield* this.terrace()
    else if (k === 'patrol') yield* this.patrol()
    else if (isBedTask(k)) yield* this.makeBed(k)
    else if (k === 'meal') yield* this.meal()
    else if (k === 'dock') {
      yield* this.moveRequired(V(1.33 + home.charge, 0, 0.073), '返回充电座', false)
      yield* this.face(V(1.33 + home.charge, 0, -1))
      yield wait('已到达充电座', 0.57)
    } else if (k === 'tidy') {
      for (const kind of ['remote', 'toy', 'book'] as const) yield* this.transfer(kind)
    } else if (isCupJob(k)) {
      if (k === 'emptyMug' && !this.physics.cup.ml) {
        this.careResult = '随行杯已经空了'
        yield wait('随行杯已经空了', 0.75)
      } else
        yield* this.transfer(
          'mug',
          k === 'rinseMug' && this.physics.destination('mug', '沥水架') ? '沥水架' : '厨房台面',
          undefined,
          k,
        )
    } else if (isDrink(k)) {
      const { flavor, site } = orderFor(k)
      let selected = flavor
      if (selected === 'choice') {
        const answer = yield* this.question('想喝哪种饮品？', ['橙汁', '柠檬茶', '常温水', '取消'])
        if (answer >= 3) throw new Error('retry cancelled')
        selected = (['orange', 'lemon', 'pure'] as const)[answer]
        this.task = drinkId(selected, site)
        this.title = tasks[this.task]
        if (this.currentJob) this.currentJob.task = this.task
      }
      yield* this.drink(selected, places[site])
    } else if (isDelivery(k)) {
      const { kind, place } = deliveryFor(k)
      yield* this.transfer(kind, place)
    } else yield* this.transfer(k)
    if (this.family.handoff) return
    this.node = 'done'
    if (!isWait(k)) yield wait(this.title + ' · 完成', 0.52)
  }
}
