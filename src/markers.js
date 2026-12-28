import * as T from 'three'
import { hoops, JUMP } from './ring-collision.js'
import { orbit } from './expedition.js'
import { doors } from './barriers.js'
import { flagOffset, flagRadius, flagHeight, markerPose } from './scenery-bodies.js'
import { makePrize } from './friends.js'
const { PI, sin, cos, hypot } = Math
const tau = PI * 2
const v = (...a) => new T.Vector3(...a)
const colors = [0xffce24, 0x26ebeb, 0xff86b6]
const group = () => new T.Group()
// Each model is built once per environment. Reuse its geometry at every encounter.
export function markers(scene, world, mask) {
  const mats = new Map(),
    shapes = new Map()
  const mat = (c, lit = false) => {
    const k = String(c) + lit
    if (!mats.has(k))
      mats.set(
        k,
        lit
          ? new T.MeshBasicMaterial({ color: c, side: T.DoubleSide })
          : new T.MeshStandardMaterial({ color: c, roughness: 0.6 }),
      )
    return mats.get(k)
  }
  function piece(g, shape, c, x, y, z, sx = 1, sy = 1, sz = 1, lit = false) {
    const m = new T.Mesh(shape, mat(c, lit))
    m.scale.set(sx, sy, sz)
    m.position.set(x, y, z)
    m.castShadow = !lit
    m.receiveShadow = !lit
    g.add(m)
    return m
  }
  function geo(id, make) {
    if (!shapes.has(id)) shapes.set(id, make())
    return shapes.get(id)
  }
  const ball = (g, c, ...a) =>
    piece(
      g,
      geo('ball', () => new T.SphereGeometry(1, 16, 10)),
      c,
      ...a,
    )
  const block = (g, c, ...a) =>
    piece(
      g,
      geo('block', () => new T.BoxGeometry(1, 1, 1)),
      c,
      ...a,
    )
  const drum = (g, c, ...a) =>
    piece(
      g,
      geo('cyl', () => new T.CylinderGeometry(1, 1, 1, 24)),
      c,
      ...a,
    )
  const hoop = (g, c, x, y, z, r, w, flat = false, lit = false) => {
    const m = piece(
      g,
      geo(r + '/' + w, () => new T.TorusGeometry(r, w, 9, 40)),
      c,
      x,
      y,
      z,
      1,
      1,
      1,
      lit,
    )
    if (flat) m.rotation.x = -PI * 0.5
    return m
  }
  function glow(g, c, x, y, z, r) {
    const gl = new T.Sprite(
      new T.SpriteMaterial({
        color: c,
        map: mask,
        blending: T.AdditiveBlending,
        depthWrite: false,
        opacity: 0.79,
      }),
    )
    gl.scale.set(r, r, 1)
    gl.position.set(x, y, z)
    g.add(gl)
  }
  function bug(index) {
    const g = group()
    ball(g, 0x60382b, 0, 0, 0, 0.44, 0.39, 0.52)
    ball(g, 0xffed43, 0, -0.04, -0.45, 0.45, 0.38, 0.53, true)
    for (const s of [-1, 1]) {
      ball(g, 0xd4fffb, s * 0.51, 0.39, -0.25, 0.54, 0.12, 0.31).rotation.z = s * 0.48
      ball(g, 0xffffff, s * 0.165, 0.063, 0.437, 0.121, 0.127, 0.08)
      ball(g, 0x392552, s * 0.165, 0.06, 0.5, 0.058, 0.069, 0.044)
      block(g, 0x60382b, s * 0.198, 0.38, 0.13, 0.04, 0.36, 0.045).rotation.z = -s * 0.34
      ball(g, colors[index], s * 0.25, 0.55, 0.13, 0.08, 0.08, 0.08, true)
    }
    glow(g, 0xffc400, 0, 0, -0.55, 4.3)
    return g
  }
  function bloom(i) {
    const g = group()
    for (let j = 0; j < 8; j++) {
      const t = (j / 8) * tau
      ball(g, colors[i], 1.1 * sin(t), 0.24, 1.1 * cos(t), 0.61, 0.24, 1.03).rotation.y = t
    }
    ball(g, 0xffb01c, 0, 0.32, 0, 1, 0.41, 1)
    ball(g, 0xffec67, 0, 0.52, 0, 0.8, 0.28, 0.8)
    return g
  }
  function flag(g, x, color) {
    drum(g, 0xfffbdb, x, flagHeight / 2, 0, flagRadius, flagHeight, flagRadius)
    ball(g, 0xf9d225, x, 3.6, 0, 0.19, 0.19, 0.19)
    const direction = Math.sign(x)
    block(g, color, x + 0.61 * direction, 2.96, 0, 1.22, 0.9, 0.08)
    block(g, 0xfff6de, x + 0.62 * direction, 2.97, 0.045, 0.99, 0.155, 0.044)
  }
  function icon(k) {
    const g = group()
    if (k === 'key') {
      hoop(g, 0xffad00, 0, 2.93, 0, 0.59, 0.18)
      block(g, 0xffae00, 0, 1.66, 0, 0.3, 1.72, 0.32)
      for (const y of [1.02, 1.54]) block(g, 0xffc932, 0.28, y, 0, 0.6, 0.28, 0.32)
      glow(g, 0xffdb19, 0, 2, 0, 6)
    } else if (k === 'wind') {
      const { post, radius, beam } = doors.wind
      for (const x of [-post, post]) {
        drum(g, 0xea6054, x, 1.7, 0, radius, 3.4, radius)
        ball(g, 0x2ececd, x, 3.29, 0, 0.47, 0.47, 0.47)
      }
      block(g, 0x168b9e, 0, beam, 0, 5.7, 0.44, 0.43)
      const gear = group()
      gear.name = 'gear'
      gear.position.y = doors.wind.gear
      g.add(gear)
      hoop(gear, 0xffb827, 0, 0, 0, 0.73, 0.27)
      for (let j = 0; j < 9; j++) {
        const a = (j * tau) / 9
        block(gear, 0xffb312, sin(a), cos(a), 0, 0.34, 0.42, 0.31).rotation.z = -a
      }
      ball(gear, 0xb43e1b, 0, 0, 0, 0.44, 0.44, 0.32)
    } else if (k === 'parcel') {
      const gift = makePrize('snow')
      gift.position.y = 0.43
      gift.scale.setScalar(1.2)
      g.add(gift)
    } else if (k === 'post') {
      drum(g, 0x79522f, 0, 0.91, 0, 0.21, 1.82, 0.21)
      block(g, 0xd72742, 0, 2.03, 0, 1.85, 1.15, 1.08)
      ball(g, 0xff4229, 0, 2.56, 0, 0.938, 0.7, 0.58)
      block(g, 0xffe576, 0, 2.15, 0.56, 1.49, 0.39, 0.12)
      block(g, 0x591b29, 0, 2.15, 0.63, 1.17, 0.14, 0.12)
      block(g, 0xffdf7c, 1.04, 2.69, 0, 0.09, 1.46, 0.12)
      block(g, 0xffad00, 1.34, 3.27, 0, 0.68, 0.53, 0.11)
    } else if (k === 'lamp') {
      const lamp = makePrize('forest')
      lamp.scale.setScalar(1.53)
      g.add(lamp)
    } else if (k === 'shell') {
      for (let j = -4; j <= 4; j++) {
        const a = j * 0.317
        ball(
          g,
          j % 2 ? 0xff9063 : 0xffcc96,
          0.82 * sin(a),
          1.18 + 0.82 * cos(a),
          0,
          0.29,
          0.98,
          0.4,
        ).rotation.z = -a
      }
      ball(g, 0xf6ffff, 0, 1.39, 0.48, 0.45, 0.45, 0.45)
      glow(g, 0xffd65e, 0, 1.65, 0.4, 4.9)
    } else if (k === 'beacon') {
      for (let j = 0; j < 5; j++)
        drum(g, j % 2 ? 0xfff7dc : 0xde3937, 0, 0.28 + j * 0.56, 0, 0.95 - j * 0.092, 0.58, 0.95 - j * 0.092)
      drum(g, 0x3c607b, 0, 2.95, 0, 0.91, 0.27, 0.91)
      drum(g, 0xffc72f, 0, 3.42, 0, 0.5, 0.72, 0.5)
      ball(g, 0xe23b29, 0, 3.83, 0, 0.73, 0.29, 0.73)
    } else if (k === 'gust') {
      for (let j = 0; j < 3; j++)
        for (const s of [-1, 1])
          block(g, 0x75ffff, s * 0.57, 0.13, j * 1.37 - 1.27, 1.52, 0.11, 0.35, true).rotation.y = -s * 0.64
    } else if (k === 'bounce') {
      drum(g, 0xffe7af, 0, 0.23, 0, 0.94, 0.45, 0.94)
      ball(g, 0xff583b, 0, 0.54, 0, 2.33, 0.54, 2.33)
      for (let i = 0; i < 9; i++)
        ball(g, 0xfff3d6, sin((tau * i) / 9) * 1.52, 0.94, cos((tau * i) / 9) * 1.52, 0.24, 0.085, 0.24)
    } else if (k === 'jump') {
      hoop(g, 0xffb810, 0, JUMP.height, 0, JUMP.radius, JUMP.tube)
      hoop(g, 0xffed78, 0, JUMP.height, 0, JUMP.radius, 0.076, false, true)
    } else if (k === 'duck') {
      const { post, radius, beam } = doors.duck
      for (const x of [-post, post]) drum(g, 0x164a68, x, beam / 2, 0, radius, beam, radius)
      for (let j = -4; j <= 4; j++) block(g, j % 2 ? 0xfff0b0 : 0xf86432, j * 0.64, beam, 0, 0.66, 0.44, 0.44)
    } else if (['slalom', 'ice', 'snow'].includes(k)) {
      for (const s of [-1, 1]) flag(g, s * flagOffset, k === 'slalom' ? 0xf73e51 : 0x2fb7da)
    }
    return g
  }
  const points = world.map.route,
    objects = []
  const flower = points.some((p) => p.kind === 'bloom' || p.kind === 'swarm')
  const goals = flower
    ? [0, 1, 2].map((i) => {
        const wing = bug(i),
          plant = bloom(i),
          ring = hoop(scene, 0xffec7c, 0, 0, 0, 2.54, 0.107, true, true)
        scene.add(wing, plant)
        return { wing, plant, ring }
      })
    : []
  for (const [i, p] of points.entries()) {
    if (
      ['start', 'end', 'path', 'land', 'launch', 'swarm', 'bloom'].includes(p.kind) ||
      p.kind.startsWith('friend') ||
      (world.id === 'forest' && p.kind === 'duck')
    )
      continue
    const thing = icon(p.kind)
    const { x, y, z, standing, face } = markerPose(world.map, i)
    thing.rotation.y = p.kind === 'jump' ? hoops(world.map).jumps.get(i).angle : face
    const base = v(x, y, z)
    thing.position.copy(base)
    const light = group()
    if (standing) glow(light, 0xffdd4e, 0, p.kind === 'beacon' ? 3.51 : 1.59, 0, 8)
    thing.add(light)
    scene.add(thing)
    objects.push({ thing, light, i, p, standing, face, base, gear: thing.getObjectByName('gear') })
  }
  const beacon = group()
  const rim = hoop(beacon, 0xfff697, 0, 0.113, 0, 3.17, 0.093, true, true)
  hoop(beacon, 0xffb200, 0, 0.094, 0, 3.35, 0.048, true, true)
  const arrow = group()
  for (const s of [-1, 1])
    block(arrow, 0xffd01e, s * 0.396, 0, 0, 1.18, 0.34, 0.38, true).rotation.z = s * 0.72
  beacon.add(arrow)
  scene.add(beacon)
  const lights = points.map((p) =>
    p.kind === 'path' ? hoop(scene, 0xffdd77, p.x, p.y + 0.064, p.z, 1.56, 0.069, true, true) : null,
  )
  const carried = ['forest', 'snow', 'island', 'home'].indexOf(world.id)
  const baggage = carried > 0 ? icon(['', 'parcel', 'shell', 'key'][carried]) : null
  if (baggage) {
    baggage.scale.setScalar(0.38)
    scene.add(baggage)
  }
  return (r, camera, t, active) => {
    const trip = r.trip,
      p = trip.goal
    const near = (o) => hypot(r.x - o.x, r.z - o.z)
    for (const { thing, light, i, p, standing, face, base, gear } of objects) {
      const d = near(p)
      // Chases hide the objective UI, but physical obstacles remain in play.
      const fixed = standing || gear || ['slalom', 'ice', 'snow', 'duck'].includes(p.kind)
      thing.visible =
        (active || ((fixed || p.kind === 'jump') && r.started && !r.done)) &&
        d < 78 &&
        (i >= trip.next || fixed || p.kind === 'bounce')
      if (!thing.visible) continue
      if (gear) gear.rotation.z = i < trip.next ? t * 4 : t * 0.44
      light.visible = trip.won.has(i)
      if (['parcel', 'shell', 'key'].includes(p.kind)) {
        thing.rotation.y = t * 1.51
        thing.position.y = base.y + 0.14 * sin(t * 3)
      }
      if (standing) thing.rotation.y = face
    }
    if (baggage) {
      baggage.visible = active && !!trip.carry
      baggage.position.set(
        r.x + cos(r.heading) * 1.34,
        r.y + 1.49 + 0.09 * sin(t * 3.18),
        r.z + sin(r.heading) * 1.34,
      )
      baggage.rotation.y = t
    }
    for (const [i, h] of lights.entries()) if (h) h.visible = active && i >= trip.next && near(points[i]) < 63
    for (const [i, { wing, plant, ring }] of goals.entries()) {
      const past = i < trip.parts
      const getting = trip.multi && near(p) < 62 && active
      plant.visible = getting && p.kind === 'bloom'
      wing.visible = active && (!!trip.carry || (getting && p.kind === 'swarm'))
      ring.visible = getting && trip.parts === i
      const q = orbit(p, i, r.age)
      if (plant.visible) {
        plant.position.set(q.x, p.y, q.z)
        plant.scale.setScalar(past ? 0.55 : 1)
      }
      if (wing.visible) {
        const aboard = trip.carry || past
        wing.position.set(
          aboard ? r.x + sin(t * 1.5 + 2.1 * i) * 1.77 : q.x,
          (aboard ? r.y + 3.55 : p.y + 1.68) + sin(t * 3 + i) * 0.23,
          aboard ? r.z + cos(t * 1.5 + 2.1 * i) * 1.77 : q.z,
        )
        wing.rotation.y = Math.atan2(camera.position.x - wing.position.x, camera.position.z - wing.position.z)
        wing.rotation.z = 0.1 * sin(t * 6)
      }
      if (ring.visible) ring.position.set(q.x, p.y + 0.13, q.z)
    }
    const target = trip.aim
    beacon.visible =
      active && near(target) < 85 && !p.kind.startsWith('friend') && !['launch', 'end'].includes(p.kind)
    if (!beacon.visible) return
    beacon.position.set(target.x, target.y, target.z)
    rim.scale.setScalar(1 + 0.053 * sin(4 * t))
    arrow.position.y = (p.kind === 'jump' ? JUMP.height + JUMP.radius + 0.75 : 4.46) + 0.22 * sin(t * 4)
    arrow.quaternion.copy(camera.quaternion)
    arrow.visible = near(target) > 4
  }
}
