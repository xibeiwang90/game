import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Scene, Vector3 } from 'three'
import { worlds } from '../src/worlds.js'
import { destination } from '../src/journeys.js'
import { rangeOf } from '../src/ranges.js'
import { Run, ground, WALK, CRUISE, SPRINT } from '../src/course.js'
import { barrierAt, obstacleDistance, routeDoor } from '../src/barriers.js'
import { markers } from '../src/markers.js'
import { themedProps } from '../src/themes.js'

const dt = 1 / 120
const home = worlds.find((w) => w.id === 'home')
const position = (o, along, side = 0) => ({
  x: o.x + along * Math.cos(o.angle) + side * Math.sin(o.angle),
  z: o.z - along * Math.sin(o.angle) + side * Math.cos(o.angle),
  y: o.y,
})
function approach(map, o, speed, distance, sign = 1, side = 0) {
  const x = Math.cos(o.angle) * sign, z = -Math.sin(o.angle) * sign
  const r = new Run(() => {}, map)
  Object.assign(r, position(o, -sign * distance, side), {
    speed, vx: x * speed, vz: z * speed, heading: Math.atan2(x, -z), lastFloor: o.y,
  })
  r.land = ground(r.x, r.z, map)
  return { r, move: { x, z, limit: speed }, progress: () => obstacleDistance(r, o).along * sign }
}

// The forest's curved limbs have their own per-vertex and traversal suite.
for (const base of worlds.filter((w) => w.id !== 'forest')) {
  test(base.id + ': ride into or clear every real barrier both ways, from walking pace to sprint', () => {
    for (const { map } of [base, rangeOf(base), destination(base, true)]) {
      for (const o of new Run(() => {}, map).barriers) {
        if (o.kind === 'finish') continue
        const roll = o.kind === 'gate'
        for (const speed of [WALK, CRUISE, SPRINT])
          for (const sign of [-1, 1])
            for (const act of [false, true]) {
              const distance = roll ? 2.9 : speed === WALK ? 2 : speed * 0.4
              const { r, move, progress } = approach(map, o, speed, distance, sign)
              if (act) r.press(roll ? 'roll' : 'jump', speed === WALK ? 1 : 0)
              for (let i = 0; i < 250 && !r.crash && !r.blocked && progress() < 1.5; i++) r.tick(dt, move)
              const label = [o.kind, o.x, o.z, speed, sign, act].join(' ')
              if (act) assert.ok(progress() >= 1.5 && !r.crash, label)
              else assert.ok(progress() < 0 && (r.crash?.kind === 'solid' || r.blocked === o.kind), label)
            }
      }
    }
  })
}

test('toy gate covers the gold end cap, blocks lateral entry and lets a fully tucked roll through', () => {
  const o = home.map.obstacles.find((a) => a.kind === 'gate')
  const mesh = themedProps('home').gate()
  const tip = new Box3().setFromObject(mesh, true).max.z * o.scale
  const { r, move, progress } = approach(home.map, o, WALK, 2, 1, tip)
  for (let i = 0; i < 120; i++) r.tick(dt, move)
  assert.equal(r.blocked, 'gate')
  assert.ok(progress() < -0.9)
  r.press('roll')
  r.tick(dt, move)
  assert.equal(r.blocked, 'gate')
  for (let i = 0; i < 65; i++) r.tick(dt, move)
  assert.ok(progress() > 1 && !r.crash)
  Object.assign(r, position(o, 0, tip + 0.58), { spin: 0, vx: -1, vz: 0 })
  r.collide(dt, r.x + dt, r.y, r.z)
  assert.ok(obstacleDistance(r, o).side > tip + 0.6)
  assert.ok(Math.abs(progress()) < 1e-6)
  assert.ok(!barrierAt(position(o, 0, tip + 0.7), o))
})

test('journey doors match their 3D markers, have solid posts and only advance past the crossbar', () => {
  const w = destination(home, true)
  const scene = new Scene()
  markers(scene, w, null)
  let count = 0
  for (const [i, p] of w.map.route.entries()) {
    if (!['wind', 'duck'].includes(p.kind)) continue
    count++
    const o = routeDoor(w.map, i)
    const centre = new Vector3(o.x, o.y, o.z)
    const object = scene.children.find((node) => node.position.distanceTo(centre) < 0.001)
    assert.ok(object && object.rotation.y === o.face)
    const { r, move, progress } = approach(w.map, o, CRUISE, 3, 1, 1.45)
    r.trip.next = i
    r.press('roll')
    r.tick(dt, move)
    assert.equal(r.trip.next, i)
    for (let j = 0; j < 70 && r.trip.next === i; j++) r.tick(dt, move)
    assert.equal(r.trip.next, i + 1)
    assert.ok(progress() > 0 && !r.crash)
    assert.ok(r.trip.returnToTrail(ground))
    assert.ok(!barrierAt(r, o))
    for (const post of object.children.filter((m) => m.geometry?.type === 'CylinderGeometry')) {
      const trial = approach(w.map, o, CRUISE, 3, 1, post.position.x)
      trial.r.press('roll')
      for (let j = 0; j < 60 && !trial.r.crash; j++) trial.r.tick(dt, trial.move)
      assert.equal(trial.r.crash?.kind, 'solid')
    }
  }
  assert.equal(count, 10)
})

test('a full jump clears a low gate, a mistimed landing and an unfinished roll hit the bar', () => {
  const o = home.map.obstacles.find((a) => a.kind === 'gate')
  const { r, move, progress } = approach(home.map, o, CRUISE, 5)
  r.press('jump', 1)
  for (let i = 0; i < 120; i++) r.tick(dt, move)
  assert.ok(progress() > 2 && !r.crash)
  for (const jump of [false, true]) {
    const a = approach(home.map, o, CRUISE, 0.2)
    if (jump) Object.assign(a.r, { y: barrierAt(o, o).high + 0.01, air: true, vy: -4 })
    else a.r.spin = 0.953
    a.r.tick(dt, a.move)
    assert.equal(a.r.crash?.kind, 'solid')
    assert.ok(a.progress() < 0)
  }
})

test('free flight descends onto the real gate top and remains free to take off again', () => {
  const map = rangeOf(home).map
  const o = map.obstacles.find((a) => a.kind === 'gate')
  const { r } = approach(map, o, 0, 0)
  const top = barrierAt(o, o).high
  r.press('fly')
  Object.assign(r, { y: top + 0.02, vy: -8 })
  r.wing.landing = true
  r.tick(dt)
  assert.equal(r.y, top)
  assert.ok(!r.wing.landing && !r.crash)
  for (let i = 0; i < 50; i++) r.tick(dt, { ascend: true })
  assert.ok(r.y > top + 1)
})

test('the finish arch has a clear centre lane, a solid curved roof and solid columns', () => {
  for (const { map } of worlds) {
    const o = new Run(() => {}, map).barriers.find((b) => b.kind === 'finish')
    const crown = barrierAt(o, o)
    assert.ok(crown.low > o.y + 6.4 && crown.low < o.y + 6.8)
    assert.ok(barrierAt(position(o, 0, 2.3), o).low < crown.low - 1)
    for (const raised of [false, true]) {
      const { r } = approach(map, o, CRUISE, 1.18)
      if (raised) r.y += 4
      r.collide(dt, r.x, r.y, r.z + CRUISE * dt)
      assert.equal(r.blocked, raised ? 'finish' : null)
    }
    for (const side of [-1, 1]) {
      const { r } = approach(map, o, CRUISE, 1.42, 1, o.arch.span * side)
      r.collide(dt, r.x, r.y, r.z + CRUISE * dt)
      assert.equal(r.crash?.kind, 'solid')
    }
  }
})
