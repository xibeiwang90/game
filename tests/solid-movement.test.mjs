import test from 'node:test'
import { destination } from '../src/journeys.js'
import { hitWood, occupied } from '../src/timber-collision.js'
import assert from 'node:assert/strict'
import { Run, ground } from '../src/course.js'
import { worlds } from '../src/worlds.js'
import { rangeOf } from '../src/ranges.js'
import { WIND } from '../src/ring-collision.js'
import { chest } from '../src/soar.js'

const forest = rangeOf(worlds.find((w) => w.id === 'forest'))
const dt = 1 / 120
function route(map) {
  return new Run(() => {}, map, { bird: 'cockatiel', food: 'seed' })
}

test('an overhead beam stops a jump from below without pushing the rider to the far edge', () => {
  const beam = { x: 0, z: 2.8, w: 10, d: 10, y: 4.5, h: 0.25 }
  const r = route({ ...forest.map, boxes: [beam] })
  r.press('jump', 1)
  for (let i = 0; i < 90 && !r.crash; i++) r.tick(dt)
  assert.equal(r.crash?.kind, 'building')
  assert.ok(r.y + 3.4 < beam.y && r.y > 0.9)
  assert.deepEqual([r.x, r.z], [0, 2.8])
})

test('a beam above the bird does not mask the top of a lower box when descending', () => {
  const boxes = [0, 10].map((y) => ({ x: 0, z: 2.8, w: 9, d: 9, y, h: 2 }))
  const r = route({ ...forest.map, boxes })
  r.y = 5.8
  r.air = true
  r.wing = { age: 1, landing: true, lift: 0, trim: null, base: 0 }
  for (let i = 0; i < 90; i++) r.tick(dt)
  assert.equal(r.y, 2)
  assert.equal(r.crash, null)
  assert.ok(r.wing && !r.wing.landing)
})

test('scripted seed transfers cannot cross a solid wall even without a forest index', () => {
  const map = worlds.find((w) => w.id === 'island').map
  const { p, q } = map.transfers[0]
  const wall = { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2, w: 1, d: 0.12, y: 0, h: 20 }
  const r = route({ ...map, boxes: [wall] })
  Object.assign(r, p)
  r.land = ground(p.x, p.z, map)
  r.press('jump')
  assert.ok(r.flight)
  for (let i = 0; i < 120 && r.flight; i++) r.tick(dt)
  assert.ok(r.crash || r.recovery)
  assert.equal(r.transfers, 0)
  assert.ok(r.z > wall.z)
})

test('an old mid-flight save cannot put the player inside a rim, below a ramp or inside a new post', async (t) => {
  const original = globalThis.matchMedia
  globalThis.matchMedia = () => ({ matches: false })
  t.after(() => {
    if (original) globalThis.matchMedia = original
    else delete globalThis.matchMedia
  })
  const { resumeSky } = await import('../src/sky-ui.js')
  const { storage } = await import('../src/profile.js')
  const p = forest.map.rings[0]
  const rim = { x: p.x + WIND.radius, z: p.z, y: p.y - chest, wing: true, heading: 0 }
  const b = forest.map.bridges[0]
  const under = {
    x: (b.x1 + b.x2) / 2,
    z: (b.z1 + b.z2) / 2,
    y: (b.y1 + b.y2) / 2 - 1,
    wing: true,
    heading: 0,
  }
  const post = { x: 4, z: 0, y: 0, r: 1, h: 8 }
  const w = { ...forest, map: { ...forest.map, solids: [post] } }
  let data
  t.mock.method(storage, 'getItem', () => JSON.stringify(data))
  for (const at of [rim, under, { ...post, heading: 0 }]) {
    const r = route(w.map)
    r.beginAdventure(w.id)
    const start = r.checkpoint
    data = { at, checkpoint: { ...post, heading: 0 }, picked: [0], rings: [1] }
    assert.ok(resumeSky(w, r))
    assert.deepEqual([r.x, r.y, r.z], [start.x, start.y, start.z])
    assert.equal(r.wing, null)
    assert.ok(r.picked.has(0) && r.rings.has(1))
  }
  data = { at: rim, picked: [0], rings: [0] }
  const r = route(w.map)
  r.beginAdventure(w.id)
  assert.ok(resumeSky(w, r))
  assert.ok(r.wing)
  assert.deepEqual([r.x, r.y, r.z], [rim.x, rim.y, rim.z])
})

test('every long-route recovery point fits the rider with the prior jump hoop cleared', () => {
  for (const w of worlds) {
    const { map } = destination(w, true)
    const r = route(map)
    for (let i = 1; i < map.route.length; i++) {
      r.trip.next = i
      assert.ok(r.trip.returnToTrail(ground))
      assert.equal(r.y, ground(r.x, r.z, map).y)
      assert.ok(!hitWood(r.wood, r.x, r.y, r.z) && !occupied(r, r.x, r.y, r.z), w.id + ' checkpoint ' + i)
    }
  }
})
