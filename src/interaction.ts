import { fountain } from './drinks'
import { fridgeTitle } from './refrigerator'
import { places, type Place } from './delivery'
import { dishReturn, cupReturn, cutsSink } from './washing'
import { cold, dog, home, diningRoom } from './residence'
import { identifyArt, type Hanging } from './gallery'
import { cornerName } from './pet-views'
import * as T from 'three'
import { V, clamp } from './form'
import { kinds, itemSpec, Kind, Item, Physics, inside } from './objects'
import { Policy, Task } from './policy'
import { Solid } from './house'
import { hits, dist } from './path'
export class Sandbox {
  private layout: number[][]
  edit = false
  hover = document.querySelector('#hover') as HTMLElement
  ray = new T.Raycaster()
  undo?: string
  constructor(
    public policy: Policy,
    public notice: (s: string) => void,
    public choose: (k: Kind) => void,
    public close: () => void,
    public visitPet?: () => void,
    public visitArt?: (painting: Hanging) => void,
    public visitBed?: (task: string) => void,
    public visitDrinks?: () => void,
  ) {
    this.layout = policy.physics.blocks.filter((b) => b.move).map((b) => [b.x, b.z])
    const { stage, physics, bot } = policy
    this.ray.layers.enable(3)
    const canvas = stage.render.domElement,
      mouse = new T.Vector2()
    const target = (e: PointerEvent) => {
      mouse.set((2 * e.clientX) / innerWidth - 1, 1 - (2 * e.clientY) / innerHeight)
      stage.camera.updateMatrixWorld()
      this.ray.setFromCamera(mouse, stage.camera)
      const hit = this.ray.intersectObjects(stage.scene.children, true).find((h) => {
        let o: T.Object3D | null = h.object
        while (o) {
          if (!o.visible) return false
          o = o.parent
        }
        return (
          h.object.parent?.userData.coldDrawer !== undefined ||
          h.object.userData.facades ||
          h.object.parent?.userData.leaf !== undefined ||
          h.object.userData.frontDoor ||
          h.object.userData.bath ||
          h.object.userData.device ||
          !((h.object as T.Mesh).material as T.Material)?.transparent
        )
      })
      if (hit && !this.edit) {
        const work = identifyArt(hit, stage.house.gallery)
        if (work && !stage.picture) return { work, label: '《' + work.title + '》 · 赏画' }
      }
      let obj = hit?.object as T.Object3D | null
      while (obj) {
        const data = obj.userData
        if (data.dispenser) return { dispenser: true, label: '饮水机 · 选择饮品' }
        if (data.bedTask) return { bedTask: data.bedTask as string, label: '床铺 · 查看与整理' }
        if (data.toilet !== undefined) {
          const toilet = stage.house.toilets[data.toilet],
            part = data.part as 'lid' | 'seat'
          const raised = part === 'lid' ? toilet.open : toilet.raised
          return {
            toilet,
            part,
            label: toilet.name + (part === 'lid' ? '马桶盖' : '马桶座圈') + (raised ? ' · 放下' : ' · 掀起'),
          }
        }
        if (data.coldDrawer !== undefined) {
          const coldDrawer = data.coldDrawer as number,
            d = stage.house.refrigerator.drawers[coldDrawer]
          return { coldDrawer, label: d.name + (d.open ? ' · 关闭' : ' · 打开') }
        }
        if (data.mirror !== undefined)
          return { mirror: data.mirror as number, label: stage.mirrors[data.mirror].name + ' · 查看' }
        if (data.desktop && hit?.uv) {
          const pc = stage.house.desktop
          return { computer: hit.uv, label: pc.at(stage) ? pc.label(hit.uv) : '书房电脑 · 查看桌面' }
        }
        if (data.circuit)
          return {
            circuit: data.circuit as string,
            plug: !!data.plug,
            label: data.circuit + (data.plug ? ' · 插拔电源' : ' · 开关'),
          }
        const leaf = data.facades
          ? stage.house.storage.hit(hit!.point)
          : stage.house.storage.leaves[data.leaf]
        if (leaf) return { leaf, label: leaf.name + (leaf.open ? ' · 关闭' : ' · 打开') }
        if (obj.userData.frontDoor) return { entrance: true, label: '入户门 · 开合' }
        if (obj.userData.pet) return { pet: true, label: cornerName }
        if (obj.userData.bath)
          return { bath: obj.userData.bath as string, label: obj.userData.label as string, point: hit!.point }
        if (obj === stage.house.door) return { door: true, label: '冰箱门' }
        if (obj.userData.device) return { device: true, label: obj.userData.device as string }
        if (obj === stage.robot.root)
          return { robot: true, label: policy.busy ? '机器人 · 跟随' : '和机器人打个招呼' }
        if (obj.userData.kind) {
          const k = obj.userData.kind as Kind
          return { item: physics.items.find((o) => o.key === k), label: itemSpec[k].name }
        }
        if (obj.userData.furniture) {
          const f: Solid = obj.userData.furniture
          return { f, label: f.name }
        }
        obj = obj.parent
      }
      return undefined
    }
    let down = false,
      moved = false,
      lastX = 0,
      lastY = 0,
      dx = 0,
      dy = 0,
      active: ReturnType<typeof target>
    let lastHover = 0,
      lastPoke = 0
    canvas.addEventListener('pointerdown', (e) => {
      if (down) return
      this.close()
      down = true
      moved = false
      lastX = e.clientX
      lastY = e.clientY
      dx = dy = 0
      active = e.button === 0 ? target(e) : undefined
      if (active?.bath === 'surface') stage.house.tub?.poke(active.point!)
      this.hover.innerText = ''
      if (this.edit && active) this.undo = this.snapshot()
      canvas.setPointerCapture(e.pointerId)
    })
    canvas.addEventListener('pointermove', (e) => {
      if (!down) {
        if (performance.now() - lastHover < 65) return
        lastHover = performance.now()
        const h = target(e),
          show = h && (!h.f || this.edit)
        stage.house.desktop.hover(stage.house.desktop.at(stage) ? h?.computer : undefined)
        this.hover.innerText =
          show && !(h.computer && stage.house.desktop.at(stage))
            ? h.label + (this.edit && (h.f || h.item) ? ' · 拖动' : '')
            : ''
        this.hover.style.left = Math.min(e.clientX + 16, innerWidth - 148) + 'px'
        this.hover.style.top = e.clientY + 15 + 'px'
        canvas.style.cursor = show ? (this.edit ? 'move' : 'pointer') : 'grab'
        return
      }
      const x = e.clientX - lastX,
        y = e.clientY - lastY
      lastX = e.clientX
      lastY = e.clientY
      dx += x
      dy += y
      if (Math.hypot(dx, dy) > 4) moved = true
      if (!moved) return
      if (active?.bath === 'surface' && stage.house.tub) {
        if (performance.now() - lastPoke < 23) return
        lastPoke = performance.now()
        mouse.set((e.clientX * 2) / innerWidth - 1, 1 - (2 * e.clientY) / innerHeight)
        this.ray.setFromCamera(mouse, stage.camera)
        const point = this.ray.ray.intersectPlane(new T.Plane(V(0, 1, 0), -stage.house.tub.level), V())
        if (point) stage.house.tub.poke(point, 0.012)
        return
      }
      if (this.edit && (active?.item || active?.f)) {
        const { item: ob, f } = active
        if (ob && ob === physics.held) return
        mouse.set((e.clientX * 2) / innerWidth - 1, 1 - (2 * e.clientY) / innerHeight)
        this.ray.setFromCamera(mouse, stage.camera)
        const pt = (h: number) => this.ray.ray.intersectPlane(new T.Plane(V(0, 1, 0), -h), V())
        if (ob) {
          for (const b of physics.surfaces) {
            const a = pt(b.h)
            if (a && inside(a.x, a.z, b)) {
              const spec = itemSpec[ob.key]
              const u = (b.w - spec.w) / 2 - 0.018,
                v = (b.d - spec.d) / 2 - 0.018
              a.x = clamp(a.x, b.x - u, b.x + u)
              a.z = clamp(a.z, b.z - v, b.z + v)
              physics.placeOn(ob, b, a.x, a.z)
              break
            }
          }
        }
        if (f) {
          const a = pt(f.h * 0.47)
          if (!a) return
          if (a.x - f.w / 2 < -6.89 || a.x + f.w / 2 > home.right - 0.11 || Math.abs(a.z) + f.d / 2 > 4.9)
            return
          const rect = { ...f, x: a.x, z: a.z }
          if (hits(bot.pos.x, bot.pos.z, rect, 0.37)) return
          if (
            physics.blocks.some(
              (b) =>
                b !== f &&
                Math.abs(b.x - a.x) < (b.w + f.w) / 2 + 0.015 &&
                Math.abs(b.z - a.z) < (b.d + f.d) / 2 + 0.015,
            )
          )
            return
          const delta = V(a.x - f.x, 0, a.z - f.z)
          if (!f.move || !physics.parts.canSlide(f.move, delta)) return
          if (f.name === '餐桌') policy.stains.position.add(delta)
          physics.furniture(f, a.x, a.z)
        }
        return
      }
      stage.drag(x, y)
    })
    canvas.addEventListener('pointerup', (e) => {
      if (!down) return
      down = false
      if (!moved && active) {
        if (policy.family.hold) this.notice('停机中 · 请先确认周围已清空')
        else if (active.dispenser) this.visitDrinks?.()
        else if (active.bedTask) this.visitBed?.(active.bedTask)
        else if (active.toilet) this.toilet(active.toilet.index, active.part!)
        else if (active.computer) {
          const info = stage.house.desktop.click(stage, active.computer)
          if (info) this.notice(info)
        } else if (active.mirror !== undefined) stage.mirrors[active.mirror].view()
        else if (active.coldDrawer !== undefined) this.coldDrawer(active.coldDrawer)
        else if (active.leaf) this.operate(active.leaf.id)
        else if (active.circuit) this.power(active.circuit, active.plug)
        else if (active.work) this.visitArt?.(active.work)
        else if (active.entrance) stage.house.entrance.toggle()
        else if (active.pet) this.visitPet?.()
        else if (active.bath) {
          if (stage.house.tub?.locked) this.notice('儿童防护中 · 浴缸已锁定')
          else if (active.bath !== 'surface' && !stage.house.tub?.control(active.bath))
            this.notice('已停机，请先确认现场')
        } else if (active.device) {
          if (active.label === '厨柜抽屉') this.operate(-1)
          else this.power(active.label)
        } else if (active.door) {
          if (policy.busy) this.notice('任务进行中，暂时由机器人操作冰箱')
          else policy.setDoor(policy.door < 0.5 ? 1 : 0)
        } else if (active.item) this.choose(active.item.key)
        else if (active.robot) {
          if (!policy.busy) {
            bot.greet(policy.time)
            const angle = Math.atan2(stage.camera.position.x - bot.pos.x, stage.camera.position.z - bot.pos.z)
            if (Math.cos(angle - bot.root.rotation.y) < 0.3) {
              stage.following()
              stage.orbit = bot.root.rotation.y + 0.15
              stage.pitch = 0.175
              stage.radius = 2.68
            }
          } else {
            stage.following()
            this.notice('跟随视角 · 拖动旋转，滚轮缩放')
          }
        } else if (active.f && this.edit) this.notice('按住并拖动' + active.label)
      }
      if (moved && this.edit && active?.f) policy.vision.clear()
      active = undefined
    })
    canvas.addEventListener('pointercancel', () => {
      down = false
      active = undefined
    })
    canvas.addEventListener('pointerleave', () => {
      stage.house.desktop.hover()
      this.hover.innerText = ''
    })
    canvas.addEventListener('contextmenu', (e) => e.preventDefault())
    canvas.addEventListener('wheel', (e) => {
      if (stage.mode === 'follow') stage.radius = clamp(stage.radius + e.deltaY * 0.002, 0.79, 4.7)
      else {
        stage.camera.fov = clamp(stage.camera.fov + e.deltaY * 0.016, 30, stage.picture ? 125 : 79)
        stage.camera.updateProjectionMatrix()
      }
    })
  }
  place(k: Kind, name: string) {
    if (!Object.values(places).some((value) => value === name)) return false
    const { physics } = this.policy,
      place = name as Place
    const ob = physics.items.find((v) => v.key === k)
    const b = physics.surfaceFor(place)
    if (!ob || !b || ob === physics.held) return false
    if (physics.supported(k, place)) return true
    const point = physics.destination(k, place)
    if (!point) return false
    const before = this.snapshot()
    if (!physics.placeOn(ob, b, point.x, point.z)) return false
    this.undo = before
    return true
  }
  power(name: string, plug = false) {
    const p = this.policy
    if (p.family.hold || p.family.handoff) return this.notice('请先确认现场')
    const { devices, power } = p.stage.house
    if (name === '室内灯') {
      power.all(!devices.on)
      this.notice(devices.on ? '室内灯已开启' : '室内灯已关闭')
    } else this.notice(power.use(name, plug))
  }
  toilet(i: number, part: 'lid' | 'seat', value?: boolean) {
    const p = this.policy,
      wc = p.stage.house.toilets[i]
    if (!wc) return
    if (p.family.hold || p.family.handoff) return this.notice('请先确认现场')
    const on = value ?? !(part === 'seat' ? wc.raised : wc.open)
    wc.set(part, on)
    this.notice(wc.name + (part === 'seat' ? '马桶座圈' : '马桶盖') + (on ? ' · 掀起' : ' · 放下'))
  }
  coldDrawer(i: number, inspect = false) {
    const p = this.policy,
      s = p.stage,
      d = s.house.refrigerator.drawers[i]
    if (p.family.hold || p.family.handoff) return this.notice('请先确认现场')
    if (p.busy) return this.notice('任务进行中，请稍后操作冰箱')
    if (!d.open && s.house.devices.drawerLocked) return this.notice('儿童防护中 · 已锁定')
    const y = i ? 0.72 : 0.35,
      x = i === 1 ? -0.239 : i === 2 ? 0.239 : 0
    if (!d.open && dist(p.bot.pos, V(...cold(x, 0, 0.82))) < (i ? 0.41 : 0.67))
      return this.notice('机器人靠得太近了')
    if (i && p.door < 0.999) {
      if (!inspect) return this.notice('请完全打开冷藏门')
      p.beginFridgeView()
    }
    if (inspect)
      s.detail(
        i ? fridgeTitle : d.name,
        V(...cold(i ? 0 : -0.24, i ? y + 0.42 : 1.397, i ? 1.53 : 1.293)),
        V(...cold(x, y, i ? 0.47 : 0.6)),
        53,
      )
    d.open = !d.open
    this.notice((d.open ? '正在打开 · ' : '正在关闭 · ') + d.name)
  }
  operate(id: number) {
    const p = this.policy
    const { devices, storage } = p.stage.house
    if (p.family.hold || p.family.handoff) return this.notice('请先确认现场')
    if (p.busy) return this.notice('请等当前任务完成后再开合柜门')
    if (id === -2) {
      storage.shut()
      p.stage.house.refrigerator.shut()
      devices.pulled = false
      return this.notice('正在收起所有柜门和抽屉')
    }
    const l = storage.leaves[id]
    const open = l ? l.open : devices.pulled
    if (!open && devices.drawerLocked && (!l || l.center.y - l.height / 2 < 1.32 || l.name.includes('烤箱')))
      return this.notice('儿童防护中 · 已锁定')
    if (!open) {
      const delta = l && p.bot.pos.clone().sub(l.center)
      if (
        l && delta
          ? Math.abs(delta.y + l.height / 2) < 1.72 &&
            delta.dot(l.normal) > -0.08 &&
            delta.dot(l.normal) < l.travel + 0.32 &&
            Math.abs(delta.x * l.normal.z - delta.z * l.normal.x) < l.width / 2 + 0.32
          : dist(p.bot.pos, { x: -3.82, z: -3.905 }) < 0.61
      )
        return this.notice('机器人靠得太近了')
    }
    if (l) l.open = !l.open
    else devices.toggle('厨柜抽屉')
    this.notice((open ? '正在关闭 · ' : '正在打开 · ') + (l?.name ?? '厨柜抽屉'))
  }
  snapshot() {
    const { stage: s, physics: ph, bot, savedDoor, stains } = this.policy
    const dev = s.house.devices
    return JSON.stringify({
      ver: 5,
      drink: ph.cup.state,
      mugYaw: ph.cup.mug.rotation.y,
      cupYaw: ph.cupYaw,
      sideways: { book: ph.sideways('book'), file: ph.sideways('file') },
      beds: Object.fromEntries(s.house.beds.map((b) => [b.task, b.progress])),
      toilets: s.house.toilets.map((w) => [w.open, w.raised]),
      careful: [...this.policy.careful],
      residence: home.id,
      lift: s.house.lift?.save(),
      light: s.lightMode,
      bathDepth: s.house.tub?.flow.depth,
      family: { water: home.pet ? s.house.care.level : undefined, lights: s.house.care.lit },
      door: savedDoor,
      devices: [dev.watch, dev.pulled, dev.on],
      coldDrawers: s.house.refrigerator.drawers.map((d, i) => d.open && (!i || savedDoor >= 0.999)),
      openLeaves: s.house.storage.leaves.filter((l) => l.open).map((l) => l.id),
      power: s.house.power.save(),
      stains: stains.visible,
      bot: bot.pos.toArray(),
      yaw: bot.root.rotation.y,
      blocks: ph.blocks.filter((b) => b.move).map((b) => [b.x, b.z]),
      items: ph.items.map((o) => [o.key, ...o.mesh.position.toArray()]),
    })
  }
  // Keep items attached to their previous tabletop when an old save uses the
  // east lounge or the former laundry. Fixed surfaces have their own anchors.
  private upgradeRooms(state: { blocks: number[][]; items: [Kind, number, number, number][] }) {
    const movable = this.policy.physics.blocks.filter((b) => b.move)
    const routes = movable.map((b, i) => {
      const [x, z] = state.blocks[i]
      const meal = b.name === '餐桌' || b.name === '餐椅'
      const lounge = b.name === '沙发' || b.name === '茶几'
      const change =
        (home.id === 'garden' && (lounge || meal)) ||
        (home.id === 'loft' && meal) ||
        (home.id === 'villa' && b.name === '沙发')
      const anchor = this.layout[i]
      if (change) state.blocks[i] = [...anchor]
      return { b, x, z, change, anchor }
    })
    for (const it of state.items) {
      const [, x, y, z] = it
      const route = routes.find(
        (r) =>
          r.change &&
          r.b.top &&
          Math.abs(y - r.b.h) < 0.02 &&
          Math.abs(x - r.x) < r.b.w / 2 &&
          Math.abs(z - r.z) < r.b.d / 2,
      )
      if (route) {
        it[1] = route.anchor[0] + x - route.x
        it[3] = route.anchor[1] + (z - route.z) * (route.b.name === '餐桌' ? diningRoom.side : 1)
      }
      if (
        home.id === 'loft' &&
        Math.abs(y - 0.862) < 0.01 &&
        Math.abs(z + 3.15) < 0.52 &&
        Math.abs(x + 6.486) < 0.36
      )
        it.splice(1, 3, ...cold(-3.15 - z, 0.862, x + 6.531))
      if (
        home.id === 'garden' &&
        Math.abs(y - 0.555) < 0.01 &&
        Math.abs(z - 0.773) < 0.27 &&
        Math.abs(x - 5.291) < 1
      )
        it[1] += home.media - 0.462
    }
  }
  restore(str: string) {
    const p = this.policy,
      { stage: s, physics: ph } = p
    try {
      const state = JSON.parse(str)
      if (
        ![1, 2, 3, 4, 5].includes(state.ver) ||
        (state.residence ?? 'court') !== home.id ||
        !Array.isArray(state.items) ||
        state.items.length !== new Set(state.items.map(([key]: [Kind]) => key)).size ||
        !kinds.every(
          (key) => (key === 'mug' && state.ver < 5) || state.items.some(([k]: [Kind]) => key === k),
        ) ||
        state.items.some(([k]: [Kind]) => !kinds.includes(k)) ||
        state.blocks.length !== ph.blocks.filter((b) => b.move).length
      )
        return false
      if (state.ver === 1) {
        // Translate legacy room-local coordinates with the relocated guest bath and bedroom.
        const relocate = (x: number, z: number) => {
          if (z <= 1.1 || x < -3.65 || x >= 1) return x
          return x < -0.54 ? x + 1.54 : x - 3.11
        }
        state.bot[0] = relocate(state.bot[0], state.bot[2])
        for (const b of state.blocks) b[0] = relocate(b[0], b[1])
        for (const it of state.items) it[1] = relocate(it[1], it[3])
      }
      if (state.ver < 3) {
        ph.blocks
          .filter((b) => b.move)
          .forEach((b, i) => {
            const old = state.blocks[i]
            if (b.name === '沙发' && Math.abs(old[0] - (2.955 + home.lounge)) < 0.01) old[0] = b.x
          })
        for (const item of state.items) {
          const [, x, y, z] = item
          if (x >= -6.829 && x <= -6.08 && y >= 0.84 && y <= 1.25 && Math.abs(z + 2.444) < 0.53)
            item.splice(1, 3, ...cold(-2.444 - z, y, x + 6.531))
        }
      }
      if (state.ver < 4) {
        this.upgradeRooms(state)
        if (home.id === 'garden' && Math.hypot(state.bot[0] - 5.762, state.bot[2] + 1.826) < 0.01) {
          state.bot = [0.377, 0, -1.488]
          state.yaw = 0.518
        }
      }
      p.stop('已恢复住宅')
      for (const bed of s.house.beds) {
        const value = state.beds?.[bed.task]
        bed.set(Number.isFinite(value) ? value : 0)
      }
      s.house.toilets.forEach((w, i) => w.restore(state.toilets?.[i]))
      p.setCareful(state.ver < 5 && Array.isArray(state.careful) ? [...state.careful, 'mug'] : state.careful)
      s.setLight(state.light ?? 0)
      s.house.tub?.restore(Number.isFinite(state.bathDepth) ? state.bathDepth : undefined)
      s.house.care.level = Number.isFinite(state.family?.water) ? clamp(state.family.water, 0, 1) : 0.26
      s.house.care.setLight(state.family?.lights === true)
      s.house.devices.set(
        state.devices?.[0] ?? false,
        state.devices?.[1] ?? false,
        state.devices?.[2] ?? true,
      )
      s.house.power.restore(state.power)
      s.house.storage.restore(s.house.devices.drawerLocked ? [] : state.openLeaves)
      p.setDoor(state.door)
      s.house.refrigerator.restore(s.house.devices.drawerLocked ? undefined : state.coldDrawers)
      p.bot.pos.fromArray(state.bot)
      s.house.lift?.restore(state.lift)
      p.bot.root.rotation.y = state.yaw
      ph.blocks
        .filter((b) => b.move)
        .forEach((b, i) => ph.furniture(b, state.blocks[i][0], state.blocks[i][1]))
      // Old furniture layouts and the larger ground-floor dog corner can occupy a saved pose.
      const oldLayout = state.ver < 4 || !state.residence || (s.house.tub && state.bathDepth === undefined)
      if (
        ph.blocks.some(
          (b) =>
            (oldLayout || (dog && p.bot.pos.y === 0 && b.name === '宠物饮水站')) &&
            hits(p.bot.pos.x, p.bot.pos.z, b, 0.305),
        )
      ) {
        let best = Infinity,
          next = p.bot.pos.clone()
        for (let i = -65; i <= 65; i++)
          for (let j = -45; j <= 45; j++) {
            const x = i / 10,
              z = j / 10,
              delta = dist(p.bot.pos, { x, z })
            if (delta >= best || ph.blocks.some((b) => hits(x, z, b, 0.322))) continue
            best = delta
            next.set(x, 0, z)
          }
        p.bot.pos.copy(next)
      }
      const table = ph.blocks.find((b) => b.name === '餐桌')!
      p.stains.visible = state.stains
      p.stains.position.set(table.x + 0.101, 0.784, table.z + 0.365 * diningRoom.side)
      p.stains.scale.setScalar(1)
      const displaced: Item[] = []
      for (const [kind, x, y, z] of state.items) {
        const ob = ph.items.find((b) => b.key === kind)
        if (!ob) continue
        const b = ph.support(x, z)
        const spec = itemSpec[ob.key]
        if (b?.name === '厨房台面' && fountain.overlaps(x, z, spec.w, spec.d)) {
          displaced.push(ob)
          continue
        }
        // Re-seat existing saves from the old solid counter and the occupied keyboard area.
        if (
          b?.name === '厨房台面' &&
          cutsSink(x, z, itemSpec[ob.key].w, itemSpec[ob.key].d) &&
          ph.landing(b, x, z, ob.key) === undefined
        ) {
          const point = kind === 'plate' ? dishReturn : kind === 'coffee' ? cupReturn : [-5.183, b.h, -4.273]
          ph.move(ob, V(...point))
        } else if (kind === 'file' && b?.name === '书桌' && Math.abs(x - b.x - 0.104) < 0.035)
          ph.move(ob, V(b.x + 0.333, b.h, z))
        else
          ph.move(
            ob,
            V(x, b ? (ph.landing(b, x, z, ob.key) ?? y) : y, z),
            kind === 'mug' && Number.isFinite(state.mugYaw)
              ? state.mugYaw
              : kind === 'coffee' && Number.isFinite(state.cupYaw)
                ? state.cupYaw
                : (kind === 'book' || kind === 'file') && state.sideways?.[kind] === true
                  ? Math.PI / 2
                  : 0,
          )
      }
      // Fit legacy objects around the new machine before assigning the extra cup.
      if (!state.items.some(([k]: [Kind]) => k === 'mug'))
        displaced.push(ph.items.find((o) => o.key === 'mug')!)
      for (const ob of displaced) {
        const slot =
          (ob.key === 'mug' ? ph.destination('mug') : undefined) ??
          ph.destination(ob.key, '厨房台面') ??
          ph.destination(ob.key, '餐桌') ??
          ph.destination(ob.key, '茶几')
        if (slot) ph.move(ob, slot.add(V(0, -itemSpec[ob.key].h / 2, 0)))
      }
      ph.cup.restore(state.drink)
      s.house.care.checkPath()
      p.vision.clear()
      p.vision.memory.clear()
      return true
    } catch {
      return false
    }
  }
}
