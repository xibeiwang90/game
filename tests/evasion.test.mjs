import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { Run, CRUISE, SPRINT } from '../src/course.js'
import { trials, dash } from './dodge-plan.mjs'

const forest = trials.find((w) => w.id === 'forest')
const reset = () => new Run(() => {}, forest.map, { bird: 'macaw', food: 'seed', story: true })
function advance(r, n, input = {}) {
  for (let i = 0; i < n; i++) r.tick(1 / 120, input)
}
test('A hit stops movement, keeps the pickups and does not award a feather', () => {
  const r = reset()
  r.picked.add(1)
  r.ride.start('eagle')
  advance(r, 250)
  assert.equal(r.ride.down.reason, 'eagle')
  r.press('jump')
  advance(r, 50, { x: 1 })
  assert.equal(r.speed, 0)
  assert.equal(r.air, false)
  assert.equal(r.feathers.size, 0)
  advance(r, 155)
  assert.equal(r.ride.down, null)
  assert.ok(r.picked.has(1))
  assert.equal(r.ride.hits, 1)
})
test('A hand target stops tracking when locked, unlike a moving bird', () => {
  const r = reset()
  r.ride.start('hand')
  advance(r, 125, { z: -1 })
  const a = r.ride.attack,
    position = a.z
  assert.equal(a.locked, true)
  advance(r, 125)
  assert.equal(a.z, position)
  assert.equal(r.ride.avoided, 1)
  assert.equal(r.ride.hits, 0)
})
test('Three clean dodges open the gate only after the last wave, with extra chances for misses', () => {
  const r = reset(),
    q = r.ride
  q.count = q.waves.length
  q.avoided = 2
  r.trip.next = r.trip.route.length - 1
  r.x = r.map.exit.x
  r.y = r.map.exit.y
  r.z = r.map.exit.z + 2
  r.feathers = new Set([0, 1])
  r.started = true
  r.tick(1 / 120)
  assert.equal(r.done, false)
  assert.ok(q.active)
  assert.equal(q.attack.type, 'eagle')
  advance(r, Math.floor((q.attack.duration - 0.3) * 120))
  r.press('roll')
  advance(r, 40)
  assert.equal(q.count, q.waves.length + 1)
  assert.ok(q.passed)
  assert.ok(r.done)
})
test('A straight sprint is stable. Timely braking after a sharp turn prevents a spill', () => {
  function turn(brake) {
    const r = reset()
    r.ride.waves = []
    advance(r, 72, { z: -1, limit: 14 })
    assert.equal(r.ride.strain, 0)
    advance(r, 63, { x: 0.866, z: 0.5, limit: 14 })
    advance(r, 27, { x: -0.866, z: 0.5, limit: 14 })
    assert.ok(r.ride.grace > 0)
    advance(r, 81, brake ? { x: -0.866, z: 0.5, limit: 3.1 } : { x: -0.866, z: 0.5, limit: 14 })
    return r.ride
  }
  assert.equal(turn(true).spills, 0)
  assert.equal(turn(false).down.reason, 'balance')
})
for (const w of trials) {
  test(w.id + ' has attacks throughout the run and room to transfer safely', () => {
    const waves = w.map.dodge.waves
    assert.deepEqual(new Set(waves.map((a) => a.type)), new Set(['eagle', 'hand', 'monster']))
    assert.ok(waves.at(-1).metres > w.metrics.length - 100)
    for (let i = 1; i < waves.length; i++)
      assert.ok(waves[i].metres - waves[i - 1].metres <= 120)
    w.map.route.forEach((p, i) => {
      if (p.kind !== 'launch' && p.kind !== 'end') return
      const start = w.metrics.metres[i]
      const end = p.kind === 'launch' ? w.metrics.metres[i + 1] : start
      assert.ok(waves.every((a) => a.metres <= start - 40 || a.metres > end))
    })
  })
  test(w.id + ' takes at least two minutes without a hit or fall, even sprinting', () => {
    for (const limit of [CRUISE, SPRINT]) {
      const { r, seconds } = dash(w, 'macaw', 'seed', limit)
      assert.equal(r.ride.avoided, w.map.dodge.waves.length)
      assert.ok(seconds >= 120)
    }
  })
}
