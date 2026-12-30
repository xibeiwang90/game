import test from 'node:test'
import assert from 'node:assert/strict'
import { Run, ground } from '../src/course.js'
import { destination } from '../src/journeys.js'
import { rangeOf } from '../src/ranges.js'
import { pointAtRing } from '../src/soar.js'
import { worlds } from '../src/worlds.js'

const dt = 1 / 120
const ranges = worlds.map(rangeOf)
const make = (map = ranges[1].map, emit) => new Run(emit, map, { bird: 'cockatiel', food: 'seed' })
function step(run, frames, input = {}) {
  for (let i = 0; i < frames; i++) run.tick(dt, input)
}
const near = (value, expected, tolerance = 1e-6) =>
  assert.ok(Math.abs(value - expected) <= tolerance, value + ' should be close to ' + expected)

for (const { id, map } of ranges) {
  test(id + ' starts full, requires 20 to launch and drains continuously even while hovering', () => {
    const r = make(map)
    assert.equal(r.stamina, 100)
    r.stamina = 19.9
    r.press('fly')
    assert.ok(!r.wing && !r.air)
    r.stamina = 20
    r.press('fly')
    assert.ok(r.wing && r.air)
    assert.equal(r.stamina, 20)
    step(r, 240)
    near(r.stamina, 10)
    step(r, 241)
    assert.equal(r.stamina, 0)
    assert.ok(r.wing?.exhausted)
    r.reset()
    assert.equal(r.stamina, 100)
    assert.equal(r.wing, null)
  })
}

test('walking and running recharge faster than standing still, up to 100', () => {
  for (const [speed, gain] of [
    [0, 3],
    [3.1, 10],
    [14, 10],
  ]) {
    const r = make({ ...ranges[1].map, seeds: [] })
    r.stamina = 10
    const input = speed ? { z: -1, limit: speed } : {}
    step(r, 120, input)
    assert.equal(r.picked.size, 0)
    near(r.stamina, 10 + gain, 0.15)
    r.stamina = 99
    step(r, 60, input)
    assert.equal(r.stamina, 100)
  }
})

test('low-stamina warning and the automatic glide each fire once in a full twenty-second flight', () => {
  const events = []
  const r = make(ranges[1].map, (name) => events.push(name))
  r.press('fly')
  step(r, 15 * 120)
  near(r.stamina, 25)
  assert.equal(events.filter((name) => name === 'lowEnergy').length, 1)
  step(r, 5 * 120)
  assert.equal(r.stamina, 0)
  assert.ok(r.wing?.exhausted)
  step(r, 60)
  assert.equal(events.filter((name) => name === 'lowEnergy').length, 1)
  assert.equal(events.filter((name) => name === 'glide').length, 1)
})

test('a seed picked up just before touchdown restores powered flight and steering', () => {
  const map = { ...ranges[1].map, seeds: [{ id: 0, x: 3, y: 1.53, z: 2.8 }] }
  const r = make(map)
  r.press('fly')
  step(r, 240)
  r.x = 3
  r.stamina = 0.01
  step(r, 1)
  assert.ok(r.wing?.exhausted)
  for (let i = 0; i < 360 && !r.picked.size; i++) r.tick(dt)
  assert.equal(r.stamina, 25)
  assert.ok(r.wing && !r.wing.exhausted && !r.wing.landing)
  const low = r.y
  step(r, 36, { ascend: true })
  assert.ok(r.y > low && r.wing && r.stamina < 25)
})

test('long-route flights end on exhaustion, with no separate time limit at hoops', () => {
  for (const w of worlds) {
    const map = { ...destination(w, true).map, seeds: [] }
    const i = map.route.findIndex((p) => p.kind === 'jump')
    if (i === -1) continue
    const r = make(map)
    const p = map.route[i],
      prev = map.route[i - 1]
    const dist = Math.hypot(p.x - prev.x, p.z - prev.z)
    r.x = p.x + (10 * (prev.x - p.x)) / dist
    r.z = p.z + (10 * (prev.z - p.z)) / dist
    r.land = ground(r.x, r.z, map)
    r.y = r.lastFloor = r.land.y
    r.trip.next = i
    r.stamina = 17
    r.press('fly')
    assert.ok(!r.wing, w.id)
    r.stamina = 100
    r.press('fly')
    step(r, 120)
    assert.ok(r.wing, w.id)
    near(r.stamina, 95)
    step(r, 720)
    assert.ok(r.wing && !r.wing.landing, w.id)
    near(r.stamina, 65)
    step(r, 13 * 120)
    assert.ok(r.wing?.exhausted, w.id)
    near(r.stamina, 0)
    step(r, 180)
    assert.ok(!r.wing && r.land && !r.crash, w.id)
    assert.ok(r.stamina > 0 && r.stamina < 20, w.id)
  }
})

test('each seed replenishes 25 once, before the same pickup credits points and updates the save', () => {
  for (const airborne of [false, true]) {
    const events = []
    const map = { ...ranges[1].map, seeds: [{ id: 0, x: 0, y: 1.53, z: 2.8 }] }
    const r = make(map, (name) => {
      if (name === 'pickup') events.push([r.stamina, r.picked.size, r.mischief.charge])
    })
    r.beginAdventure('forest')
    r.stamina = 30
    r.mischief.charge = 2
    if (airborne) r.press('fly')
    r.collect()
    r.collect()
    assert.deepEqual(events, [[55, 1, 3]])
    assert.equal(r.stamina, 55)
    r.reset()
    r.stamina = 95
    r.beginAdventure('forest')
    r.collect()
    assert.equal(r.stamina, 100)
  }
})

test('jumps do not recharge in the air and rolling does not spend flight stamina', () => {
  const r = make()
  r.stamina = 12
  r.press('jump', 1)
  step(r, 60)
  assert.ok(r.air && !r.wing)
  assert.equal(r.stamina, 12)
  step(r, 120)
  assert.ok(!r.air)
  const start = r.stamina
  r.press('roll')
  step(r, 36)
  assert.ok(r.spin)
  assert.ok(r.stamina >= start)
})

test('a required transfer still works below the launch threshold and does not drain stamina', () => {
  const map = destination(
    worlds.find((w) => w.id === 'island'),
    true,
  ).map
  const { p, q } = map.transfers[0]
  const r = make(map)
  Object.assign(r, p)
  r.land = ground(r.x, r.z, map)
  r.stamina = 1
  r.press('jump')
  assert.ok(r.flight && !r.wing)
  step(r, 40)
  assert.ok(r.flight)
  assert.equal(r.stamina, 1)
  step(r, 100)
  assert.equal(r.transfers, 1)
  near(r.x, q.x)
  near(r.z, q.z)
})

test('empty flight allows steering but rejects climb, navigation lift and a landing toggle', () => {
  const r = make()
  r.beginAdventure('forest')
  const initialStars = r.vitals.stars
  r.press('fly')
  step(r, 240)
  const high = r.y
  r.stamina = 0.02
  step(r, 2)
  assert.ok(r.wing?.exhausted)
  r.press('fly')
  pointAtRing(r, { align() {} })
  step(r, 36, { x: 0.5, ascend: true })
  assert.ok(r.wing?.exhausted && r.y < high && r.x > 0.2)
  assert.equal(r.stamina, 0)
  for (let i = 0; i < 1200 && r.wing; i++) r.tick(dt, { ascend: true })
  assert.ok(!r.wing && !r.air && !r.crash && r.land)
  assert.equal(r.y, r.land.y)
  assert.equal(r.vitals.stars, initialStars)
  assert.equal(r.deaths, 0)
  r.press('fly')
  assert.ok(!r.wing)
  step(r, 300, { z: -1, limit: 3.1 })
  r.press('fly')
  assert.ok(r.wing && !r.wing.exhausted)
})

for (const roof of [false, true]) {
  test('a depleted bird over ' + (roof ? 'a roof' : 'water') + ' cannot hover indefinitely', () => {
    const map = { ...ranges[0].map, boxes: roof ? [{ x: 6, z: 2.8, w: 3, d: 3, y: 0, h: 2 }] : [] }
    const r = make(map)
    r.beginAdventure('home')
    const initialStars = r.vitals.stars
    r.press('fly')
    step(r, 240)
    r.x = roof ? 6 : -70
    r.z = roof ? 2.8 : -70
    r.land = ground(r.x, r.z, map)
    assert.equal(!!r.land, roof)
    r.y = roof ? 2.05 : (map.waterline ?? 0) + 0.25
    r.stamina = 0.01
    step(r, 60)
    assert.ok(r.wing?.exhausted)
    for (let i = 0; i < 480 && r.wing; i++) r.tick(dt, { ascend: true })
    assert.ok(!r.wing && !r.air && !r.fall && !r.crash)
    assert.ok(r.land && r.land.y === r.y)
    assert.equal(r.vitals.stars, initialStars)
    assert.equal(r.deaths, 0)
  })
}
