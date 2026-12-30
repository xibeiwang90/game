import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { Run, ground, dist } from '../src/course.js'
import { stages, plan } from './routes.mjs'

const fresh = (w) => new Run(() => {}, w.map, { bird: 'cockatiel', food: 'cheese', story: true, long: true })
const byId = (id) => stages.find((w) => w.id === id)
const place = (r, p) => {
  r.x = p.x
  r.y = p.y
  r.z = p.z
  r.land = ground(r.x, r.z, r.map)
}
const step = 1 / 120

test('Every region has a path and its own timed route, encounters and transfers', () => {
  const expected = {
    forest: [4274, 12, 7, 'swarm', 'lamp'],
    home: [2445, 23, 6, 'key', 'wind'],
    snow: [2829, 13, 6, 'parcel', 'post'],
    island: [3055, 12, 5, 'shell', 'beacon'],
  }
  for (const w of stages) {
    const [length, regions, n, take, drop] = expected[w.id]
    const { metrics, map } = w
    const events = map.route.map((p) => p.kind)
    assert.equal(Math.round(metrics.length), length)
    assert.equal(metrics.chapters.length, regions)
    assert.equal(metrics.total, n)
    assert.deepEqual(
      events.filter((k) => k === take || k === drop),
      Array.from({ length: n }, () => [take, drop]).flat(),
    )
    assert.equal(events.filter((k) => k === 'launch').length, map.transfers.length)
    for (const [i, p] of map.route.entries()) {
      assert.ok(ground(p.x, p.z, map), w.id + ' point ' + i)
      if (p.kind === 'launch') assert.equal(events[i + 1], 'land')
    }
    assert.equal(events.at(-1), 'end')
    assert.equal(dist(map.exit, map.route.at(-1)), 0)
  }
})

test('Each route checkpoint restores inventory, progress and a safe floor, even if restored twice', () => {
  for (const w of stages) {
    const r = fresh(w),
      q = r.trip
    r.age = 18.125
    r.picked.add(3)
    r.deaths = 1
    for (let i = 1; i < w.map.route.length; i++) {
      const sample = JSON.parse(JSON.stringify(q.saved)),
        copy = fresh(w)
      for (let trial = 0; trial < 2; trial++) {
        assert.equal(copy.trip.restore(sample, ground), true)
        assert.equal(copy.trip.next, i)
        assert.equal(copy.trip.delivered, q.delivered)
        assert.equal(copy.trip.ice, q.ice)
        assert.equal(copy.trip.carry, q.carry)
        assert.deepEqual(copy.trip.won, q.won)
        assert.deepEqual(copy.trip.saved, sample)
        assert.deepEqual(copy.feathers, r.feathers)
        assert.equal(copy.y, ground(copy.x, copy.z, copy.map).y)
        assert.equal(dist(copy, copy.trip.current), 0)
      }
      if (q.done) break
      if (q.goal.kind === 'launch') r.transfers++
      if (q.goal.kind.startsWith('friend')) r.award(w.map.feathers[Number(q.goal.kind.at(-1))])
      else q.advance()
    }
  }
})

test('Two collected fireflies survive a reload, which places the bird inside the clearing', () => {
  const w = byId('forest'),
    r = fresh(w)
  for (let i = 0; i < 2; i++) {
    place(r, r.trip.aim)
    r.trip.step(step)
  }
  const b = fresh(w)
  assert.ok(b.trip.restore(r.trip.saved, ground))
  assert.equal(b.trip.parts, 2)
  assert.ok(dist(b, b.trip.aim) < 9)
  place(b, b.trip.aim)
  b.trip.step(step)
  assert.equal(b.trip.carry, '萤火虫')
  assert.equal(b.trip.parts, 0)
  assert.ok(!b.trip.restore({ next: 0 }, ground))
})

test('Reaching a story prop does not skip its required input or any earlier objective', () => {
  const w = byId('snow'),
    r = fresh(w)
  const mailbox = w.map.route.find((p) => p.kind === 'post')
  place(r, mailbox)
  r.trip.interact()
  assert.equal(r.trip.delivered, 0)
  r.trip.next = w.map.route.indexOf(mailbox)
  r.speed = 6
  r.trip.interact()
  assert.equal(r.trip.delivered, 0)
  r.speed = 0
  r.trip.interact()
  assert.equal(r.trip.delivered, 1)
  const home = fresh(byId('home'))
  home.trip.next = home.map.route.findIndex((p) => p.kind === 'wind')
  place(home, home.trip.goal)
  home.trip.step(step)
  assert.equal(home.trip.delivered, 0)
  home.press('roll')
  home.trip.step(step)
  assert.equal(home.trip.delivered, 1)
  place(home, home.map.exit)
  home.feathers = new Set([0, 1, 2])
  home.collect()
  assert.equal(home.done, false)
})

test('flying above a ground objective or the finish leaves it available for landing', () => {
  for (const w of stages) {
    const r = fresh(w)
    const q = r.trip
    q.next = q.route.findIndex((p) => ['key', 'swarm', 'parcel', 'shell'].includes(p.kind))
    const next = q.next
    const item = q.aim
    place(r, item)
    r.press('fly')
    assert.ok(r.wing)
    r.y += 5
    q.step(step)
    assert.equal(q.next, next)
    assert.equal(q.parts, 0)
    r.press('fly')
    for (let i = 0; i < 150 && r.wing; i++) r.tick(step)
    assert.ok(!r.wing && !r.crash, w.id)
    assert.ok(q.next > next || q.parts === 1, w.id)
    q.next = q.route.length - 1
    r.feathers = new Set([0, 1, 2])
    place(r, r.map.exit)
    r.press('fly')
    assert.ok(r.wing)
    r.y += 5
    r.collect()
    assert.equal(r.done, false)
    // Land in front of the solid arch, then go through it on foot.
    r.z += 3
    r.press('fly')
    for (let i = 0; i < 150 && r.wing; i++) r.tick(step)
    assert.ok(!r.wing && !r.crash && !r.done, w.id)
    for (let i = 0; i < 100 && !r.done; i++) r.tick(step, { z: -1 })
    assert.ok(r.done && !r.wing, w.id)
  }
})

test('Forest at cruise pace is close to ten minutes, without counting puzzle time', () => {
  const { seconds, r } = plan(byId('forest'))
  assert.ok(seconds > 510 && seconds < 630)
  assert.equal(r.trip.covered, r.trip.info.length)
  assert.equal(r.transfers, 7)
  assert.equal(r.trip.delivered, 7)
  assert.equal(r.deaths, 0)
})
