import * as T from 'three'
import { WINDOW_TUBE, spokeCount } from './ring-collision.js'
import { Craft } from './voyage-art.js'
import { chest as chestHeight } from './soar.js'

const plum = 0x5c248e,
  violet = 0xae50ff,
  orchid = 0xf890ff,
  ivory = 0xfffbde,
  gold = 0xffb222,
  honey = 0xffe486
const { sin, cos, PI } = Math,
  tau = 2 * PI
const enamel = { home: 0xf04a74, forest: 0x1ad190, snow: 0x64dbff, island: 0xff764f }
const circle = new T.TorusGeometry(1, WINDOW_TUBE, 6, 44)
const sliver = new T.OctahedronGeometry(1)
function mesh(craft, material) {
  const m = craft.fin(material)
  m.castShadow = m.receiveShadow = false
  return m
}

// Enamel lockbox with a ribbed lid, two bands and a keyhole on either side.
// Use one coloured mesh per box, including all the fittings.
function lockbox(world, material) {
  const b = new Craft()
  b.soft(plum, 0, -0.22, 0, 1.48, 0.82, 1.01)
  b.soft(enamel[world], 0, 0.26, 0, 1.58, 0.49, 1.06)
  b.soft(violet, 0, 0.51, 0, 1.44, 0.26, 0.85)
  b.soft(gold, 0, 0.08, 0, 1.61, 0.13, 1.14)
  for (const side of [-1, 1]) {
    b.soft(gold, 0.57 * side, -0.14, 0, 0.17, 1, 1.08)
    b.soft(honey, 0.57 * side, 0.35, 0, 0.17, 0.58, 1.13)
    b.soft(honey, 0, 0.01, 0.59 * side, 0.43, 0.45, 0.11)
    b.ball(plum, 0, 0.058, 0.656 * side, 0.094, 0.094, 0.042)
    b.box(plum, 0, -0.045, 0.656 * side, 0.083, 0.17, 0.028)
    for (const sign of [-1, 1]) b.ball(ivory, 0.57 * sign, -0.39, 0.55 * side, 0.041, 0.041, 0.032)
  }
  b.soft(gold, 0, -0.59, 0, 1.53, 0.14, 1.08)
  return mesh(b, material)
}

// The floor inlay is exactly the diameter of the action area. A folded
// chevron distinguishes a spring jump from the curled arrow under a gate.
function inlay(p, material) {
  const b = new Craft(),
    jump = p.kind === 'jump'
  b.draw(circle, plum, 0, 0, 0, 1, 1, 0.44)
  b.draw(circle, orchid, 0, 0, 0.032, 0.966, 0.966, 0.3)
  b.draw(circle, honey, 0, 0, 0.036, 0.809, 0.809, 0.22)
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4
    b.draw(sliver, i % 2 ? ivory : gold, cos(a) * 0.98, sin(a) * 0.98, 0.055, 0.147, 0.076, 0.062, a)
  }
  if (jump) {
    for (const s of [-1, 1])
      for (const y of [-0.16, 0.21]) {
        b.bar(plum, 0.102, 0, y + 0.21, 0, 0.37 * s, y - 0.11, 0)
        b.bar(ivory, 0.057, 0, y + 0.21, 0.065, 0.37 * s, y - 0.11, 0.065)
      }
  } else {
    for (let i = 0; i < 14; i++) {
      const a = 0.4 * i,
        t = 0.4 * (i + 1),
        r = 0.53 - i * 0.018
      b.bar(ivory, 0.075, r * cos(a), r * sin(a), 0.08, (r - 0.018) * cos(t), (r - 0.018) * sin(t), 0.08)
    }
    b.draw(sliver, gold, 0.53, 0, 0.08, 0.12, 0.26, 0.085)
  }
  const ink = mesh(b, material)
  ink.scale.set(p.radius, p.radius, 1)
  ink.rotation.x = -PI / 2
  ink.position.y = 0.145
  return ink
}

function star(b, x, y, scale) {
  for (let i = 0; i < 5; i++) {
    const a = (i * tau) / 5 + PI / 2
    b.draw(
      sliver,
      honey,
      x + 0.36 * scale * cos(a),
      y + 0.36 * scale * sin(a),
      0,
      scale * 0.64,
      scale * 0.3,
      0.16,
      a,
    )
  }
  b.rock(orchid, x, y, 0, 0.39 * scale, 0.39 * scale, 0.2)
}

// Each world has a distinct silhouette and a clear through-line from either side.
function windowFrame(p, material) {
  const b = new Craft(),
    r = p.radius
  b.draw(circle, plum, 0, 0, 0, r, r, r)
  for (const s of [-1, 1]) {
    b.draw(circle, violet, 0, 0, s * 0.087, r, r, r * 0.54)
    b.draw(circle, ivory, 0, 0, s * 0.15, 0.967 * r, 0.967 * r, 0.28)
  }
  const count = spokeCount(p)
  for (let i = 0; i < count; i++) {
    const a = PI / 2 + (i * tau) / count,
      c = cos(a),
      s = sin(a),
      x = r * c,
      y = r * s
    if (p.dive || p.world === 'forest') {
      const turn = p.dive ? 0 : 0.45
      const col = p.dive ? (i % 2 ? ivory : enamel.home) : i % 2 ? 0x64ffb7 : enamel.forest
      b.ball(col, 1.16 * x, 1.16 * y, 0, 0.64, 0.245, 0.115, a + turn)
      b.bar(honey, 0.035, x, y, 0.11, 1.25 * x - 0.14 * s, 1.25 * y + 0.14 * c, 0.11)
    } else if (p.world === 'snow') {
      b.draw(sliver, enamel.snow, 1.13 * x, 1.13 * y, 0, 0.69, 0.13, 0.125, a)
      for (const side of [-1, 1]) {
        b.bar(ivory, 0.056, 1.11 * x, 1.11 * y, 0, 1.27 * x - 0.26 * s * side, 1.27 * y + 0.26 * c * side, 0)
      }
    } else if (p.world === 'island') {
      b.bar(gold, 0.124, x, y, 0, x + 0.49 * c, y + 0.49 * s, 0)
      b.ball(enamel.island, x + 0.46 * c, y + 0.46 * s, 0, 0.19, 0.19, 0.19)
    } else star(b, x * 1.13, y * 1.13, 0.53)
    b.ball(gold, x, y, 0, 0.2, 0.2, 0.2)
  }
  return mesh(b, material)
}
function flecks(p, material) {
  const b = new Craft(),
    fly = p.kind === 'fly'
  for (let i = 0; i < 16; i++) {
    const t = (i * tau) / 16,
      r = (fly ? p.radius : 1) * (0.73 + 0.18 * (i % 2))
    b.draw(sliver, i % 3 ? ivory : orchid, r * cos(t), r * sin(t), 0.2 * sin(t * 4), 0.055, 0.135, 0.055, t)
  }
  return mesh(b, material)
}

// A missed prize may pass between the camera and the bird. Pull its
// silhouette in around the true reward position while keeping the ground mark.
function clearSight(p, run, camera) {
  if (!camera) return 1
  const eye = camera.position
  const x = eye.x - run.x,
    y = eye.y - run.y - chestHeight,
    z = eye.z - run.z
  const length = Math.hypot(x, y, z)
  if (!length) return 1
  const dx = p.x - run.x,
    dy = p.y - run.y - chestHeight,
    dz = p.z - run.z
  const t = (dx * x + dy * y + dz * z) / (length * length)
  if (t <= 0) return 1
  const reach = p.kind === 'fly' ? p.radius + 1 : 1
  const gap = Math.hypot(dx - t * x, dy - t * y, dz - t * z)
  return (
    1 -
    T.MathUtils.smoothstep(t * length, 0.15, 2.9) *
      (1 - T.MathUtils.smoothstep(gap, reach + 0.7, reach + 2.2))
  )
}

export function makeSecretArt(scene, map) {
  if (!map.secrets?.length) return
  const lit = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.12 })
  const glow = new T.MeshBasicMaterial({ vertexColors: true })
  const groups = map.secrets.map((p) => {
    const root = new T.Group()
    root.name = 'Treasure ' + p.id
    root.position.set(p.x, p.base, p.z)
    if (p.kind !== 'jump') root.rotation.y = Math.atan2(p.nx, p.nz)
    const fly = p.kind === 'fly'
    const stamp = fly ? null : inlay(p, glow)
    if (stamp) root.add(stamp)
    const reward = new T.Group()
    reward.position.y = p.y - p.base
    if (p.dive) reward.rotation.x = -PI / 2
    const spark = flecks(p, glow),
      box = lockbox(p.world, lit)
    if (fly) reward.add(windowFrame(p, glow))
    reward.add(box, spark)
    root.add(reward)
    scene.add(root)
    root.visible = false
    return { p, root, reward, stamp, spark, box }
  })
  return {
    update(run, t, playing = true, camera) {
      for (const { p, root, reward, stamp, spark, box } of groups) {
        const distance = Math.hypot(run.x - p.x, run.z - p.z, run.y + chestHeight - p.y)
        root.visible = playing && !run.foundSecrets.has(p.id) && distance < 51
        if (!root.visible) continue
        const reveal = T.MathUtils.smoothstep(51 - distance, 0, 14)
        if (stamp) stamp.scale.set(p.radius * reveal, p.radius * reveal, 1)
        // Never shrink an active solid frame away from its collision shape.
        const size = p.kind === 'fly' ? reveal : reveal * clearSight(p, run, camera)
        reward.visible = size > 0.01
        if (!reward.visible) continue
        reward.scale.setScalar(size)
        box.rotation.y = t * 1.34
        box.position.y = 0.13 * sin(3 * t)
        box.rotation.z = 0.08 * sin(t * 1.64)
        const zoom = p.kind === 'roll' ? 0.69 : 0.94
        // When lining up to fly through, the opening itself stays clear.
        box.scale.setScalar(zoom * (p.kind === 'fly' ? T.MathUtils.smoothstep(distance, 3.2, 9) : 1))
        spark.rotation.z = t * (p.kind === 'fly' ? 0.55 : 1.17)
        spark.scale.setScalar(1 + 0.045 * sin(t * 4))
      }
    },
  }
}
