import test from 'node:test'
import assert from 'node:assert/strict'
import { Run, ground, SPRINT } from '../src/course.js'
import { regions, patrols, contracts } from '../src/waves.js'
import { stages, plan } from './routes.mjs'
import { timed, sprintCup, podium } from '../src/trials.js'
import { birds, foods } from '../src/roster.js'

const make = (w, variant = 831, pace = 'normal', bird = 'macaw') =>
  new Run(() => {}, w.map, { story: true, long: true, bird, food: 'seed', variant, pace })

test('Long routes mix local encounters without displacing quest items or friends', () => {
  for (const w of stages) {
    const { r } = plan(w)
    assert.ok(r.ride.avoided >= 6)
    assert.equal(r.ride.avoided, r.ride.count)
    assert.deepEqual(Object.keys(r.ride.byType).sort(), [...regions[w.id]].sort())
    assert.deepEqual([...r.feathers].sort(), [0, 1, 2])
    assert.equal(r.trip.delivered, w.metrics.total)
    assert.equal(r.ride.best, r.ride.count)
  }
})
test('New runs vary, checkpoints keep the pattern and cannot farm a completed wave', () => {
  for (const w of stages) {
    const r = make(w, 835, 'hard')
    const q = r.trip,
      a = r.ride
    assert.notDeepEqual(a.waves, make(w, 836, 'hard').ride.waves)
    assert.ok(a.waves.length > make(w, 835, 'easy').ride.waves.length)
    const event = a.waves[0]
    q.next = event.i
    a.start(event.type)
    a.lastPoint = q.next
    const b = make(w)
    b.trip.restore(q.saved, ground)
    assert.ok(b.ride.lastPoint < event.i)
    a.attack.x += 10
    a.strike(a.attack)
    assert.equal(a.avoided, 1)
    assert.equal(r.feathers.size, 0)
    assert.equal(q.delivered, 0)
    b.trip.restore(q.saved, ground)
    assert.deepEqual(b.ride.waves, a.waves)
    assert.deepEqual(b.ride.snapshot(), a.snapshot())
    assert.equal(b.ride.lastPoint, event.i)
    assert.deepEqual(contracts(b), contracts(r))
    const legacy = q.saved
    delete legacy.ride
    assert.ok(make(w).trip.restore(legacy, ground))
    for (let i = 0; i < 30; i++) {
      const waves = patrols(q, w.id, i, 'hard')
      assert.equal(waves[0].type, regions[w.id][0])
      for (const trigger of waves) {
        assert.ok(regions[w.id].includes(trigger.type))
        assert.ok(q.info.metres[trigger.i] - trigger.metres >= 30)
        assert.ok(!['launch', 'land', 'end'].includes(q.route[trigger.i].kind))
      }
    }
  }
})
test('Evasion and balance skills differ across four birds in long mode', () => {
  const w = stages[1]
  const bird = (id) => make(w, 75, 'normal', id)
  const normal = bird('macaw'),
    grey = bird('grey'),
    small = bird('budgie'),
    steady = bird('cockatoo'),
    roll = bird('bluegold')
  for (const r of [normal, grey, small]) r.ride.start('eagle')
  assert.ok(grey.ride.attack.duration > normal.ride.attack.duration + 0.44)
  assert.ok(small.ride.attack.radius < normal.ride.attack.radius)
  roll.press('roll')
  for (let i = 0; i < 90; i++) roll.tick(1 / 120)
  assert.ok(roll.spin)
  normal.ride.clear()
  for (const r of [normal, steady]) {
    for (let i = 0; i < 80; i++) r.tick(1 / 120, { z: -1, limit: 14 })
    for (let i = 0; i < 40; i++) r.tick(1 / 120, { z: 1, limit: 14 })
  }
  assert.ok(steady.ride.strain < normal.ride.strain)
  for (let i = 0; i < 45; i++) normal.tick(1 / 120, { z: 1, limit: 14 })
  assert.equal(normal.ride.spills, 1)
  assert.equal(normal.ride.down.reason, 'balance')
})
test('Every trial lasts at least two minutes at sprint speed and can earn three stars', () => {
  assert.equal(Object.keys(birds).length * Object.keys(foods).length, 36)
  const pairs = { key: 'wind', swarm: 'lamp', parcel: 'post', shell: 'beacon' }
  for (const spec of sprintCup) {
    const w = timed(
      stages.find((s) => s.id === spec.world),
      spec,
    )
    assert.ok(!w.map.route.some((p) => p.kind.startsWith('friend')), spec.name)
    const errands = w.map.route
      .map((p) => p.kind)
      .filter((kind) => pairs[kind] || Object.values(pairs).includes(kind))
    for (let i = 0; i < errands.length; i += 2) {
      assert.ok(pairs[errands[i]], spec.name)
      assert.equal(errands[i + 1], pairs[errands[i]], spec.name)
    }
    let best = 0
    for (const sprint of [false, true]) {
      const { r, travelled } = plan(w, 'cockatiel', 'cheese', sprint)
      assert.ok(travelled >= 120 * SPRINT, spec.name + ' ' + travelled)
      assert.ok(r.age >= 120, spec.name + ' ' + r.age)
      assert.ok(r.ride.count > 0)
      assert.equal(r.trip.carry, '')
      assert.ok(r.done)
      best = Math.max(best, podium(r).stars)
    }
    if (best < 3) {
      const { r, travelled } = plan(w, 'cockatoo', 'seed', true)
      assert.ok(travelled >= 120 * SPRINT, spec.name + ' ' + travelled)
      assert.ok(r.age >= 120, spec.name + ' ' + r.age)
      best = Math.max(best, podium(r).stars)
    }
    assert.equal(best, 3, spec.name)
  }
})
