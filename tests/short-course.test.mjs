import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Run, SPRINT, dist, ground } from '../src/course.js'
import { destination } from '../src/journeys.js'
import { storage } from '../src/profile.js'
import { plan, stages } from './routes.mjs'

for (const long of stages) {
  const w = destination(long, false)
  test(w.name + ' short course has three reachable stops and an independent finish', () => {
    const { map, metrics } = w
    assert.ok(map.short && !map.region && !map.dodge && !map.race)
    assert.ok(metrics.length < long.metrics.length)
    assert.equal(map.route.at(-1), map.exit)
    assert.equal(map.exit.kind, 'end')
    assert.ok(dist(map.exit, long.map.exit) > 5)
    assert.equal(map.route.filter((p) => p.kind === 'launch').length, map.transfers.length)
    const stops = map.route.filter((p) => p.kind.startsWith('friend'))
    assert.deepEqual(stops.map((p) => p.kind), ['friend1', 'friend2', 'friend0'])
    for (const p of stops) {
      const f = map.feathers[Number(p.kind.at(-1))]
      assert.equal(dist(p, f), 0)
      const floor = ground(p.x, p.z, map)
      assert.ok(!floor.bridge && floor.id === f.id && floor.y === f.y)
    }
    // Visiting a later feather early must not make its task impossible to finish.
    const r = new Run(() => {}, map, { story: false })
    const { x, y, z } = stops.at(-1)
    Object.assign(r, { x, y, z })
    r.collect()
    assert.equal(r.feathers.size, 0)
  })

  test(w.name + ' stays above two minutes of sprinting even without transfers or puzzle time', () => {
    for (const story of [false, true]) {
      const { r, seconds, steps, travelled } = plan(w, 'conure', 'seed', true, 8642, 'normal', story)
      assert.ok(travelled >= SPRINT * 120, travelled + ' m on foot')
      assert.ok(seconds >= 120, seconds + ' s')
      assert.equal(steps.filter(([key]) => key === 'help').length, story ? 3 : 0)
      assert.deepEqual(r.party, [1, 2, 0])
      assert.equal(r.ride.spills, 0)
      assert.equal(r.done, true)
    }
  })
}

test('starting, pausing and finishing a short course leave the long checkpoint intact', async (t) => {
  globalThis.matchMedia = () => ({ matches: false })
  t.after(() => delete globalThis.matchMedia)
  const { saveRoute, resumeData } = await import('../src/atlas.js')
  const data = new Map()
  t.mock.method(storage, 'setItem', (key, value) => data.set(key, value))
  t.mock.method(storage, 'getItem', (key) => data.get(key))
  t.mock.method(storage, 'removeItem', (key) => data.delete(key))
  for (const long of stages) {
    const original = new Run(() => {}, long.map)
    original.trip.next = 5
    saveRoute(long, original)
    const before = resumeData(long)
    assert.equal(before.next, 5)
    const short = destination(long, false)
    assert.equal(resumeData(short), undefined)
    saveRoute(short, new Run(() => {}, short.map))
    assert.deepEqual(resumeData(long), before)
    saveRoute(short)
    assert.deepEqual(resumeData(long), before)
  }
})
