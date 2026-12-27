import * as T from 'three'
import { ground, clamp, smooth, RADIUS } from './course.js'
import { makeRaptor } from './raptor.js'
import { makeLocal } from './locals.js'
import { regions } from './waves.js'
import { makeHand } from './grabber.js'
const { sin, cos, PI, abs } = Math
const v = (...a) => new T.Vector3(...a)
const mix = T.MathUtils.lerp
function beast() {
  const root = new T.Group(),
    tuft = new T.Group(),
    sphere = new T.SphereGeometry(1, 24, 14),
    thorn = new T.ConeGeometry(1, 1, 10)
  const paints = new Map()
  function put(g, geo, color, x, y, z, w, h, d) {
    if (!paints.has(color)) paints.set(color, new T.MeshStandardMaterial({ color, roughness: 0.76 }))
    const m = new T.Mesh(geo, paints.get(color))
    m.position.set(x, y, z)
    m.scale.set(w, h, d)
    m.castShadow = true
    m.receiveShadow = true
    g.add(m)
    return m
  }
  const oval = (col, ...p) => put(root, sphere, col, ...p)
  root.add(tuft)
  oval(0x563085, 0, 0, 0, 1.45, 1.18, 1.12)
  for (let i = 0; i < 30; i++) {
    const a = 2.4 * i,
      z = -0.88 + (1.36 * i) / 30,
      s = Math.sqrt(1 - z * z),
      u = v(cos(a) * s, sin(a) * s, z)
    const q = put(
      tuft,
      thorn,
      i % 3 === 1 ? 0xf783a5 : 0xb662ed,
      u.x * 1.46,
      u.y * 1.2,
      u.z * 1.18,
      0.36,
      0.97,
      0.36,
    )
    q.quaternion.setFromUnitVectors(v(0, 1, 0), u)
  }
  oval(0x2a1345, 0, -0.4, 1, 0.64, 0.33, 0.16)
  for (const k of [-1, 1]) {
    oval(0xffe35b, k * 0.54, 0.16, 1.01, 0.415, 0.45, 0.204)
    oval(0x301641, k * 0.42, 0.15, 1.19, 0.173, 0.22, 0.085)
    oval(0xffffff, k * 0.4, 0.24, 1.256, 0.057, 0.06, 0.045)
    oval(0x311646, k * 0.52, 0.53, 1.16, 0.57, 0.137, 0.164).rotation.z = k * 0.37
    oval(0xff548b, k * 0.98, -0.26, 0.84, 0.18, 0.12, 0.08)
    put(root, thorn, 0xfff1d4, k * 0.34, -0.399, 1.151, 0.147, 0.39, 0.135).rotation.z = PI
    oval(0x392158, k * 1.04, -0.93, 0.33, 0.49, 0.33, 0.54)
  }
  return {
    root,
    pose(t) {
      tuft.rotation.z = t * 4.4
      root.rotation.z = 0.09 * sin(10 * t)
    },
  }
}
// A segmented warning stripe follows the ground under it, including sloped bridges.
function indicator(group) {
  const plain = (color, opacity = 1) =>
    new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: T.DoubleSide })
  const circle = new T.Group(),
    line = new T.Group()
  group.add(circle, line)
  const aura = plain(0xff1743, 0.38),
    bright = plain(0xffe58f),
    scarlet = plain(0xfa1737)
  function ring(inner, outer, mat, y) {
    const mesh = new T.Mesh(new T.RingGeometry(inner, outer, 64), mat)
    mesh.rotation.x = -PI * 0.5
    mesh.position.y = y
    circle.add(mesh)
    return mesh
  }
  ring(0, 1, aura, 0.09)
  ring(0.945, 1.02, scarlet, 0.11)
  const closing = ring(0.947, 1, bright, 0.14)
  const n = 26,
    grid = new T.BufferGeometry(),
    pos = new T.BufferAttribute(new Float32Array(3 * 4 * (n + 1)), 3)
  grid.setAttribute('position', pos)
  const idx = []
  for (let k = 0; k < n; k++)
    for (let i = 0; i < 3; i++) {
      const j = k * 4 + i
      idx.push(j, j + 4, j + 1, j + 1, j + 4, j + 5)
      grid.addGroup(idx.length - 6, 6, i === 1 ? 0 : 1)
    }
  grid.setIndex(idx)
  const band = new T.Mesh(grid, [aura, bright])
  band.frustumCulled = false
  line.add(band)
  const chevrons = []
  for (let i = 0; i < 5; i++)
    for (const sign of [-1, 1]) {
      const m = new T.Mesh(new T.PlaneGeometry(1.26, 0.21), bright)
      line.add(m)
      chevrons.push({ m, i, sign })
    }
  return (a, r, left) => {
    const h = (x, z) => ground(x, z, r.map)?.y ?? a.y
    circle.visible = a.style === 'hand'
    line.visible = !circle.visible
    aura.opacity = 0.29 + 0.07 * sin(14 * left) + (left < 0.48 ? 0.16 : 0)
    bright.color.set(left < 0.45 ? 0xfffbca : 0xff664b)
    if (circle.visible) {
      circle.position.set(a.x, h(a.x, a.z), a.z)
      circle.scale.set(a.radius, 1, a.radius)
      const b = ground(a.x, a.z, r.map)?.bridge
      if (b) {
        const dx = b.x2 - b.x1,
          dz = b.z2 - b.z1,
          s = (b.y2 - b.y1) / (dx * dx + dz * dz)
        circle.quaternion.setFromUnitVectors(v(0, 1, 0), v(-dx * s, 1, -dz * s).normalize())
      } else circle.quaternion.identity()
      closing.scale.setScalar(1 + 0.75 * clamp(left / 1.04))
    } else {
      const pt = (f, d) => [a.x + a.ux * f + a.uz * d, a.z + a.uz * f - a.ux * d]
      const w = a.radius
      for (let i = 0; i <= n; i++) {
        const f = -5 + (24 * i) / n
        for (const [j, d] of [-w, 0.15 - w, w - 0.15, w].entries()) {
          const [x, z] = pt(f, d)
          pos.setXYZ(i * 4 + j, x, h(x, z) + 0.095, z)
        }
      }
      pos.needsUpdate = true
      for (const { m, i, sign } of chevrons) {
        const [x, z] = pt(3.7 * i + ((left * 4) % 3.7), 0.48 * sign)
        m.position.set(x, h(x, z) + 0.155, z)
        m.rotation.set(-PI / 2, Math.atan2(-a.ux, -a.uz) + sign * 0.58, 0, 'YXZ')
      }
    }
  }
}
function lift(t) {
  return 1.66 * smooth((t - 0.11) / 0.31) * (1 - smooth((t - 0.48) / 0.41))
}
export function hunters(scene, region) {
  const models = {},
    mark = new T.Group()
  for (const type of regions[region] ?? ['hand', 'monster', 'eagle']) {
    const model =
      type === 'hand'
        ? makeHand()
        : type === 'eagle'
          ? makeRaptor()
          : type === 'monster'
            ? beast()
            : makeLocal(type)
    models[type] = model
    scene.add(model.root)
  }
  scene.add(mark)
  const outline = indicator(mark)
  return (r, playing) => {
    for (const model of Object.values(models)) model.root.visible = false
    mark.visible = false
    const a = r.ride?.attack
    if (!a || !playing) return
    const left = a.duration - a.time,
      t = a.time
    mark.visible = !a.resolved
    if (mark.visible) outline(a, r, left)
    const face = Math.atan2(-a.ux, -a.uz)
    const height = (x, z) => ground(x, z, r.map)?.y ?? a.y
    const model = models[a.type],
      m = model.root
    if (a.style === 'hand') {
      m.visible = left > -0.92
      const reach = smooth((0.31 - left) / 0.34),
        back = smooth((-left - 0.49) / 0.45)
      const grasp = smooth((0.12 - left) / 0.27) * (1 - back)
      const f = a.hit ? smooth(-left / 0.112) : 0
      const x = mix(a.x, r.x, f),
        z = mix(a.z, r.z, f)
      m.position.set(
        x,
        height(x, z) +
          (1 - reach) * (4 + 0.3 * sin(t * 5) + 10 * (1 - smooth(t / 0.33))) +
          back * 11 +
          (a.hit ? lift(-left) : 0),
        z,
      )
      m.rotation.y = face - 0.12 - 0.93 * smooth((-left - 0.02) / 0.34)
      if (a.type === 'hand') model.pose(grasp, t)
      else model.pose(t, grasp)
    } else {
      const eagle = a.style === 'eagle'
      m.visible = left > -0.69
      const pull = smooth(-left / 0.48),
        ahead = left > 0 ? left * (eagle ? 8.4 : 11.3) : left * (eagle ? 21 : 19)
      const s = eagle ? pull * 8 : 0
      const x = a.x + a.ux * ahead - a.uz * s,
        z = a.z + a.uz * ahead + a.ux * s
      m.position.set(
        x,
        height(x, z) +
          (eagle
            ? 1.67 + 1.43 * smooth(left / 1.12) + pull * 8.6 + 0.15 * sin(t * 7)
            : a.type === 'monster'
              ? 1.12 + 0.13 * abs(sin(t * 8))
              : a.type === 'fox'
                ? 0.42 * Math.sin(PI * clamp(left / 0.7))
                : 0),
        z,
      )
      m.rotation.y = face + (eagle ? pull * 1.1 : 0)
      if (eagle) {
        m.rotation.z = 0.16 * sin(t * 3.9) - 0.5 * pull
        const action = smooth(1 - left / 1.1)
        if (a.type === 'eagle') model.pose(action, t)
        else model.pose(t, action)
      } else model.pose(t, smooth(1 - left / 0.82))
    }
  }
}

// Rotate the wheel about its contact point. A falling bird separates from the
// mount, gets its feet underneath it and hops back on, all in world space.
export function leanRide(r, root, seed, feet, wheel) {
  const ride = r.ride
  if (!ride || r.flight || r.done) return
  const d = ride.down,
    t = d?.age || 0,
    grip = d?.reason === 'hand' || d?.reason === 'tentacle'
  const side = d?.side || ride.side
  const rise = smooth((t - 1.02) / 0.58)
  const knock = d ? smooth((t - (grip ? 0.51 : 0)) / 0.41) * (1 - rise) : 0
  const rock = d ? side * 1.48 * knock : ride.lean
  const u = cos(r.heading),
    v = sin(r.heading)
  const move = (o, l) => {
    o.position.x += u * l
    o.position.z += v * l
  }
  if (wheel) seed.rotation.x = rock
  else if (d) seed.rotation.set(rock * 0.41, PI / 2 - r.heading, knock * 2, 'YXZ')
  const offset = sin(rock) * RADIUS
  const up = grip ? lift(t) : 0
  move(seed, offset - 0.89 * side * knock)
  seed.position.y += up - (wheel ? 0.38 : 0.02) * knock
  move(root, offset * 1.75 + side * knock * 1.24)
  root.position.y += up - (1.02 * knock + 0.17 * (1 - cos(rock))) + 0.63 * sin(PI * rise)
  root.rotation.x += d ? side * 1.26 * knock : rock * 0.76
  root.rotation.y += knock * 0.48 * side
  feet.visible = !d && abs(rock) < 0.35
  move(feet, 1.7 * offset)
}
