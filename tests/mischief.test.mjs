import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Run, ground, WALK, CRUISE, SPRINT } from '../src/course.js'
import { Mischief } from '../src/mischief.js'
import { propAt } from '../src/prop-impact.js'
import { hitWood } from '../src/timber-collision.js'
import { barrierAt } from '../src/barriers.js'
import { worlds } from '../src/worlds.js'
import { rangeOf } from '../src/ranges.js'
import { destination } from '../src/journeys.js'
import { sprintCup, timed } from '../src/trials.js'

const dt = 1 / 120
const types = { home: 'mouse', forest: 'ants', snow: 'hare', island: 'crab' }
const north = { z: -1 }
function session(world) {
  const events = []
  const r = new Run((name, data) => {
    if (name === 'mischief') events.push(data)
    if (name === 'shield') events.push({ kind: name })
  }, world.map, { variant: 8642 })
  const m = (r.mischief = new Mischief(world.id))
  return { r, m, events }
}
function until(r, ready, input, seconds = 8) {
  for (let i = 0; i < seconds / dt; i++) {
    if (ready()) return
    r.tick(dt, input)
  }
  assert.fail('Timed out at ' + [r.x, r.y, r.z, r.age])
}

for (const base of worlds) {
  const { id } = base
  const open = rangeOf(base)
  test(id + ' starts a visible, unobstructed crossing on the opening straight', () => {
    for (const limit of [WALK, CRUISE, SPRINT]) {
      const { r, m, events } = session(open)
      const input = { z: -1, limit }
      until(r, () => m.event, input, 3.2)
      assert.ok(r.age >= (limit === SPRINT ? 1.5 : 2.4))
      const e = m.event
      assert.equal(e.type, types[id])
      assert.equal(e.members.length, id === 'forest' ? 5 : 1)
      assert.ok(e.eta > 1 && e.when === e.eta)
      const sign = Math.sign(e.x)
      assert.equal(e.from, sign === -1 ? 'left' : 'right')
      assert.equal(events[0].from, e.from)
      const at = { x: e.tx, y: e.ty, z: e.tz }
      for (let i = 0; i < 320 && !e.resolved; i++) {
        for (const p of e.members) {
          const floor = ground(p.x, p.z, r.map)
          assert.ok(floor && !floor.bridge && floor.y === p.groundY)
          assert.ok(!propAt(r, p.x, p.y, p.z))
          assert.ok(!hitWood(r.wood, p.x, p.y, p.z))
          assert.ok(!r.barriers.some((o) => barrierAt(p, o)))
        }
        r.tick(dt, input)
      }
      assert.ok(sign * e.x < 1.6)
      assert.deepEqual({ x: e.tx, y: e.ty, z: e.tz }, at)
      assert.equal(e.outcome, 'shield')
      assert.deepEqual(events.map((v) => v.kind), ['warning', 'shield'])
      assert.ok(!m.shield && m.charge === 0 && m.jam === 0 && m.flash > 0)
      assert.ok(Math.abs(r.speed - limit) < 0.001 && !r.crash && !r.ride.down)
    }
  })
  test(id + ' awards exactly three coins for a timed dodge on foot, at cruise and at sprint', () => {
    for (const limit of [WALK, CRUISE, SPRINT]) {
      const { r, m, events } = session(open)
      const input = { z: -1, limit }
      const rabbit = id === 'snow'
      until(r, () => m.event?.eta <= (rabbit ? 0.38 : 0.47), input)
      const e = m.event
      r.press(rabbit ? 'roll' : 'jump')
      until(r, () => e.eta <= 0, input)
      if (rabbit) assert.ok(e.y > e.ty + 3 && r.spin)
      else assert.ok(r.y > e.y + 1.3 && r.air)
      until(r, () => e.resolved, input)
      assert.equal(e.outcome, 'clear')
      assert.equal(events[1].coins, 3)
      // The actor crosses the second half of its path at the same pace.
      for (let i = 0; i < Math.ceil(e.when / dt) + 1; i++) r.tick(dt)
      assert.equal(m.event, null)
      assert.deepEqual(events.map((v) => v.kind), ['warning', 'clear'])
      assert.ok(m.shield && !m.jam)
    }
  })
  test(id + ' keeps encounters spaced on repeated out-and-back runs in the opening clearing', () => {
    const { r, m } = session(open)
    const waves = []
    let z = -1,
      braking = false
    for (let i = 0; i < 60 / dt; i++) {
      if ((z < 0 && r.z < -32) || (z > 0 && r.z > 3)) braking = true
      if (braking && !r.speed) {
        z = -z
        braking = false
      }
      r.tick(dt, braking ? {} : { z })
      assert.ok(!r.crash && !r.fall && !r.ride.down)
      const e = m.event
      if (e?.age !== 0) continue
      if (waves.length) assert.ok(r.age - waves.at(-1).time >= 7 - dt)
      if (waves.length >= 2 && waves.at(-1).from === waves.at(-2).from)
        assert.notEqual(e.from, waves.at(-1).from)
      assert.ok(e.when >= 1 && e.when <= 1.5)
      waves.push({ time: r.age, from: e.from })
    }
    assert.ok(waves.length >= 4 && waves.length <= 9)
  })
  test(id + ' can show a warning in the opening clearing of the classic course', () => {
    const { r, m } = session(base)
    if (id === 'forest') {
      until(r, () => r.z < -4.1, north)
      r.press('jump')
      until(r, () => m.event, north)
    } else {
      const input = id === 'home' ? { x: -1 } : id === 'island' ? { x: -0.8, z: -0.6 } : north
      until(r, () => m.event, input)
    }
    assert.ok(r.age < 3.2)
    assert.equal(m.event.type, types[id])
    assert.ok(!r.crash && !r.blocked && !r.land.bridge)
  })
}

const house = rangeOf(worlds.find((w) => w.id === 'home'))
test('a crossing must leave enough room for landing before the next hurdle', () => {
  const { r, m, events } = session(house)
  r.barriers.push({ kind: 'log', angle: Math.PI / 2, scale: 1.43, x: 0, y: 0, z: -29 })
  until(r, () => r.crash, north)
  assert.equal(m.event, null)
  assert.equal(events.length, 0)
})

test('the landing corridor stays clear of transfer pads, even before the takeoff prompt', () => {
  const { r, m, events } = session(house)
  r.pads.push({ at: { x: 0, y: 0, z: -31 }, to: { x: 0, y: 0, z: -50 } })
  until(r, () => r.launchPad, north)
  assert.equal(m.event, null)
  assert.equal(events.length, 0)
})

test('bridge travel counts towards a crossing, but warnings only appear on safe ground', () => {
  const { r, m, events } = session(house)
  const floor = r.land
  Object.assign(r, { started: true, speed: CRUISE, vz: -CRUISE, land: { ...floor, bridge: true } })
  for (let i = 0; i < 2.6 / dt; i++) {
    r.z -= CRUISE * dt
    m.step(r, dt, ground)
  }
  assert.equal(events.length, 0)
  r.land = floor
  r.z -= CRUISE * dt
  m.step(r, dt, ground)
  assert.equal(events[0].kind, 'warning')
})

test('a star-based hit is delivered once without locking pickups, and grace and game over suppress encounters', () => {
  const { r, events } = session(house)
  r.beginAdventure(house.id)
  const m = r.mischief
  until(r, () => m.event, north)
  const before = r.vitals.stars
  m.charge = 0
  for (let i = 0; i < 1.5 / dt; i++) r.tick(dt, north)
  assert.deepEqual(events.map((v) => v.kind), ['warning', 'hit'])
  assert.equal(r.vitals.stars, before - 1)
  assert.equal(r.vitals.cause, 'mouse')
  assert.equal(m.jam, 0)
  for (const stars of [1, 0]) {
    r.vitals.stars = stars
    r.vitals.grace = stars ? 1 : 0
    m.event = null
    m.wait = m.metres = 0
    r.z = -8
    for (let i = 0; i < 30; i++) r.tick(dt, north)
    assert.equal(m.event, null)
  }
  assert.equal(events.length, 2)
})

test('braking for a mouse works, but rolling into the ground swarm or jumping into the hare does not', () => {
  const { r, m } = session(house)
  until(r, () => m.event?.eta < 0.55, north)
  const crossing = m.event
  until(r, () => crossing.resolved, {})
  assert.ok(crossing.outcome === 'clear' && m.shield)
  for (const base of worlds.filter((w) => w.id === 'forest' || w.id === 'snow')) {
    const trial = session(rangeOf(base))
    until(trial.r, () => trial.m.event?.eta < 0.4, north)
    const e = trial.m.event
    trial.r.press(base.id === 'forest' ? 'roll' : 'jump')
    until(trial.r, () => e.resolved, north)
    assert.equal(e.outcome, 'shield')
    assert.ok(!trial.m.shield)
  }
})

test('an unshielded collision briefly pauses only new seed pickups and preserves previous rewards', () => {
  const { r, m, events } = session({ ...house, map: { ...house.map, seeds: [] } })
  r.picked.add(92)
  r.foundSecrets.add('home-button')
  m.charge = 3
  until(r, () => m.jam > 0, north)
  assert.deepEqual(events.map((v) => v.kind), ['warning', 'hit'])
  assert.ok(m.jam === 2 && r.speed === CRUISE && !r.crash)
  r.map.seeds.push({ x: r.x, y: r.y + 1.7, z: r.z - 0.6, id: 93 })
  for (let i = 0; i < 225; i++) r.tick(dt)
  assert.deepEqual([...r.picked], [92])
  assert.deepEqual([...r.foundSecrets], ['home-button'])
  assert.equal(m.charge, 3)
  for (let i = 0; i < 22; i++) r.tick(dt)
  assert.equal(m.jam, 0)
  assert.deepEqual([...r.picked], [92, 93])
  assert.equal(m.charge, 4)
})

test('a shield is shared with large enemies, absorbs one hit and needs eight new seeds to refill', () => {
  const { r, m, events } = session(house)
  assert.ok(m.shield && m.block(r))
  assert.equal(m.charge, 0)
  for (let i = 0; i < 8; i++) {
    assert.equal(m.charge, i)
    assert.ok(!m.block(r))
    m.pickup()
  }
  m.pickup()
  assert.equal(m.charge, 8)
  assert.ok(m.shield && m.block(r) && !m.block(r))
  assert.deepEqual(events.map((v) => v.kind), ['shield', 'shield'])
})

test('waiting at spawn, stopping immediately or already facing a larger enemy cannot farm a reward', () => {
  const { r, m, events } = session(house)
  for (let i = 0; i < 500; i++) r.tick(dt)
  assert.equal(events.length, 0)
  until(r, () => m.event, north)
  for (let i = 0; i < 3200; i++) r.tick(dt)
  assert.deepEqual(events.map((v) => v.kind), ['warning'])
  assert.ok(!m.event && m.shield)
  const trip = session(destination(worlds.find((w) => w.id === 'home'), true))
  until(trip.r, () => trip.r.z <= -10, north)
  trip.r.press('jump')
  until(trip.r, () => trip.m.event, north)
  trip.r.ride.start('hand')
  trip.r.tick(dt, north)
  assert.ok(!trip.m.event && trip.m.shield)
  assert.deepEqual(trip.events.map((v) => v.kind), ['warning'])
})

test('time trials and dedicated dodge courses have no ambient enemies or free shield', () => {
  for (const base of worlds) {
    const race = timed(destination(base, true), sprintCup.find((p) => p.world === base.id))
    for (const challenge of [race, destination(base, true, true)]) {
      const { r, m, events } = session(challenge)
      assert.ok(!m.block(r))
      for (let i = 0; i < 600; i++) r.tick(dt, north)
      assert.equal(m.event, null)
      assert.equal(events.length, 0)
    }
  }
})
