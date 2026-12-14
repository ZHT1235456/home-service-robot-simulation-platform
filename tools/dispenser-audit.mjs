// Measure committed poses independently of ArmGuard, using the actual physics world.
import { fountain as f } from '../src/drinks.ts'
import { V } from '../src/form.ts'
import { armPose, setPose } from '../src/clearance.ts'
import { barX, handleRadius } from '../src/mug.ts'

export function watchDispenser(q, b, tap, check) {
  const fixtures = q.dispenserParts.map((col) => {
    const c = col.translation(),
      { halfExtents: box, halfHeight: height, radius } = col.shape
    check(!col.parent() && col.isEnabled(), 'fixture is not fixed')
    return { col, c, box, height, radius }
  })
  check(fixtures.length >= 10, 'incomplete housing')
  const mug = q.cup.mug
  let bodyGap = Infinity,
    armGap = Infinity,
    handleGap = Infinity
  let heldFrames = 0,
    inFrames = 0,
    outFrames = 0,
    last,
    phase = 0
  const sample = (v, r) => {
    let gap = 1
    for (const { c, box, height, radius } of fixtures) {
      const x = Math.abs(v.x - c.x),
        y = Math.abs(v.y - c.y),
        z = Math.abs(v.z - c.z)
      const dy = y - (box ? box.y : height)
      if (dy > r + gap || x > (box ? box.x : radius) + r + gap || z > (box ? box.z : radius) + r + gap)
        continue
      const d = box
        ? Math.hypot(Math.max(0, x - box.x), Math.max(0, dy), Math.max(0, z - box.z))
        : Math.hypot(Math.max(0, Math.hypot(x, z) - radius), Math.max(0, dy))
      gap = Math.min(gap, d - r)
    }
    return gap
  }
  const point = V()
  const segment = (a, z, r) => {
    const n = Math.ceil(a.distanceTo(z) / 0.009) || 1
    for (let j = 0; j <= n; j++) armGap = Math.min(armGap, sample(point.lerpVectors(a, z, j / n), r))
  }
  const mm = (d) => +(d * 1000).toFixed(2)
  return {
    frame() {
      if (q.held?.key !== 'mug') return
      const m = mug.position
      const x = m.x - f.x,
        z = m.z - f.z
      if (Math.hypot(x, z) > 0.85) return
      heldFrames++
      const body = q.held.body.collider(0)
      check(body.isEnabled() && body.collisionGroups() !== 0, 'mug collision off')
      for (const { col } of fixtures) {
        const contact = col.contactCollider(body, 0.09)
        if (contact) bodyGap = Math.min(bodyGap, contact.distance)
      }
      mug.updateWorldMatrix(true, false)
      for (const u of [0.053, 0.077, barX])
        for (const y of [-0.04, -0.02, 0, 0.021, 0.044])
          handleGap = Math.min(
            handleGap,
            sample(point.set(u, 0.062 + y, 0).applyMatrix4(mug.matrixWorld), handleRadius),
          )
      for (const { hand, elbow, shoulder, digits } of b.arms) {
        hand.updateWorldMatrix(true, true)
        const pos = (obj) => V().setFromMatrixPosition(obj.matrixWorld)
        const local = (x, y) => V(x, y, 0).applyMatrix4(hand.matrixWorld)
        const w = local(0, 0.109),
          e = elbow.getWorldPosition(V())
        segment(shoulder.clone().applyMatrix4(b.root.matrixWorld), e, 0.061)
        segment(e, w, 0.049)
        segment(w, local(0, 0.036), 0.036)
        segment(local(-0.026, 0.033), local(0.026, 0.033), 0.033)
        segment(pos(digits.base), pos(digits.tip), 0.014)
        segment(pos(digits.tip), pos(digits.thumbPad), 0.014)
        for (const [i, finger] of digits.fingers.entries()) {
          const [a, b, c] = finger.s.map(pos)
          segment(a, b, 0.011)
          segment(b, c, 0.011)
          segment(c, pos(digits.pads[i]), 0.012)
        }
      }
      check(
        Math.min(bodyGap, armGap, handleGap) > 0.004,
        'insufficient separation ' + [bodyGap, armGap, handleGap].map(mm),
      )
      if (last) check(last.distanceTo(m) < 0.048, 'cup jumped near machine')
      if (Math.abs(x) < 0.18 && z < 0.24) {
        check(
          z >= -0.001 && Math.abs(x) < 0.001 && Math.abs(m.y + 0.062 - tap.target.y) < 0.001,
          'non-horizontal entry or exit',
        )
        if (!phase) {
          check(last && last.z - f.z >= 0.24, 'entered from side or top')
          phase = 1
        }
        const dz = m.z - last.z
        if (tap.jet.visible) {
          check((phase === 1 || phase === 2) && Math.abs(dz) < 0.0001, 'moving during flow')
          phase = 2
        } else if (phase === 1) {
          check(dz <= 0.0001, 'reversed during entry')
          if (dz < -0.0001) inFrames++
        } else {
          check(phase === 2 && dz >= -0.0001, 'reversed during withdrawal')
          if (dz > 0.0001) outFrames++
        }
      } else if (phase === 2) {
        check(z >= 0.24, 'did not leave through front')
        phase = 3
      }
      last = m.clone()
    },
    finish() {
      check(phase === 3 && inFrames > 22 && outFrames > 22, 'incomplete passage')
      return {
        heldFrames,
        inFrames,
        outFrames,
        bodyMm: mm(bodyGap),
        handleMm: mm(handleGap),
        armMm: mm(armGap),
      }
    },
  }
}

// Try the user's failure case without committing any trial pose to the world.
export function rejectTopEntry(p, check) {
  const b = p.bot,
    save = armPose(b)
  const list = p.arms.nearby('mug')
  const at = (y) => {
    b.focus.y = f.y + y
    b.previewArms(p.time)
    return p.arms.hit(list, 0)
  }
  try {
    for (const [part, height] of [
      ['drip tray', 0.065],
      ['spout', 0.266],
      ['head', 0.421],
    ]) {
      const hit = at(height)
      check(hit?.key === 'dispenser' && hit.part === '手中物品', 'unprotected ' + part)
    }
    check(!at(0.72) && b.palm.y - f.y > 0.65, 'unclear starting pose above machine')
    const route = p.arms.plan('mug', save, 1, p.time, 'straight')
    check(!route.legs && route.conflict?.key === 'dispenser', 'allowed descent through machine')
  } finally {
    setPose(b, save)
    b.previewArms(p.time)
  }
}
