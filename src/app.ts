import { loadArt } from './gallery'
import { loadPet } from './tabby'
import { loadBodywork } from './bodywork'
import { Stage } from './stage'
import { loadFabrics } from './softgoods'
import { Vision } from './vision'
import { Physics } from './objects'
import { Policy } from './policy'
import { attachUI } from './ui'
import RAPIER from '@dimforge/rapier3d-compat'
async function launch() {
  await Promise.all([RAPIER.init(), loadFabrics(), loadBodywork(), loadPet(), loadArt()])
  const stage = new Stage(),
    physics = new Physics(stage.scene, stage.house.blocks, stage.parts),
    vision = new Vision(stage),
    policy = new Policy(stage, physics, vision)
  vision.aim()
  stage.render.render(stage.scene, stage.camera)
  const test = location.search.includes('test') && location.hostname === '127.0.0.1'
  const ui = test ? null : attachUI(policy)
  document.getElementById('boot')?.remove()
  if (import.meta.env.DEV || test)
    Object.assign(window, { ready: true, lab: { stage, physics, vision, policy, ui } })
  if (test) return
  let previous = performance.now(),
    accumulator = 0,
    fps = 0,
    count = 0,
    start = previous
  const loop = (t: number) => {
    const dt = Math.min(0.12, Math.max(0, (t - previous) * 0.001))
    previous = t
    accumulator += dt * policy.speed
    while (accumulator >= 1 / 60) {
      policy.tick(1 / 60)
      accumulator -= 1 / 60
    }
    if (!policy.family.hold) stage.house.devices.step(dt)
    stage.step(
      dt,
      policy.target,
      policy.busy || stage.walking || !!ui?.box.edit || stage.keys.size > 0,
      policy.paused,
    )
    stage.finish.draw(stage.scene, stage.camera)
    count++
    if (t - start > 1000) {
      fps = (count * 1000) / (t - start)
      start = t
      count = 0
    }
    ui?.update(fps, t * 0.001)
    requestAnimationFrame(loop)
  }
  requestAnimationFrame(loop)
}
launch().catch((error) => {
  const boot = document.getElementById('boot')
  if (boot) boot.textContent = '启动失败，请检查 WebView2 与图形加速。 ' + String(error)
  console.error(error)
})
