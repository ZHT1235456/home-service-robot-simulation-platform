import * as T from 'three'
import { Reflector } from 'three/examples/jsm/objects/Reflector.js'
import { PI, V, group, box, glow, gold, batch } from './form'
import { bathCenters } from './wing'
import { villa } from './residence'
import type { Stage } from './stage'

export function installMirrors(s: Stage) {
  // Only the observer sees a rendered reflection. The secondary camera
  // and the robot's depth passes see the backing, never a nested reflector.
  const layer = 3
  s.camera.layers.enable(layer)
  const mirrors = bathCenters.map((x, i) => ({
    name: (i ? '主卫' : '公卫') + '镜前',
    center: V(x - 0.645, 1.411, 2.123),
    round: false,
  }))
  if (villa) mirrors.push({ name: '主卫镜前', center: V(1.19, 1.677, 1.915), round: true })
  return mirrors.map(({ name, center, round }, i) => {
    const frame = group(s.scene, center.x, center.y, center.z, PI / 2)
    if (!round) {
      for (const sign of [-1, 1]) {
        box(frame, gold, sign * 0.42, 0, -0.002, 0.012, 1.003, 0.012, 0.003)
        box(frame, glow, sign * 0.438, 0, -0.012, 0.017, 0.952, 0.012, 0.005)
        box(frame, gold, 0, sign * 0.496, -0.002, 0.84, 0.012, 0.012, 0.003)
      }
      batch(frame)
    }
    const mirror = new Reflector(round ? new T.CircleGeometry(0.444, 96) : new T.PlaneGeometry(0.83, 0.981), {
      color: 0xb7babb,
      textureWidth: 1024,
      textureHeight: 768,
      clipBias: 0.001,
      multisample: 0,
    })
    mirror.layers.set(layer)
    mirror.userData.mirror = i
    const reflect = mirror.onBeforeRender

    mirror.onBeforeRender = function (renderer, scene, camera, ...rest) {
      if (camera !== s.camera) return
      const visible = s.robot.root.visible
      s.robot.root.visible = true
      try {
        reflect.call(this, renderer, scene, camera, ...rest)
      } finally {
        s.robot.root.visible = visible
      }
    }
    frame.add(mirror)
    const view = () =>
      s.detail(
        name,
        center.clone().add(V(round ? 1.4 : 1.12, 0.089, 0.219)),
        center.clone().add(V(0, -0.124, 0)),
        58,
      )
    const update = (eye: T.Vector3) => {
      const dx = eye.x - center.x
      mirror.visible =
        dx > 0 && dx < (round ? 3.88 : 1.6) && Math.abs(eye.z - center.z) < 3.17 && eye.y < 3.05
    }
    update(s.camera.position)
    return { name, center, mirror, view, update }
  })
}
