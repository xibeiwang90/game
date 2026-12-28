import assert from 'node:assert/strict'
import test from 'node:test'
import { Run, ground } from '../src/course.js'
import { destination } from '../src/journeys.js'
import { storage } from '../src/profile.js'
import { rangeOf } from '../src/ranges.js'
import { worlds } from '../src/worlds.js'

const run = (w) => new Run(() => {}, w.map, { bird: 'macaw', food: 'seed' })
const step = 1 / 120
test('long-route saves restore the recorded stamina; pre-stamina checkpoints resume full', () => {
  for (const world of worlds) {
    const w = destination(world, true)
    const r = run(w)
    r.stamina = 34.75
    const data = JSON.parse(JSON.stringify(r.trip.saved))
    for (const [value, expected] of [
      [data.stamina, 34.75],
      [undefined, 100],
      [0, 0],
      [143, 100],
      [-1, 0],
      ['', 100],
    ]) {
      const restored = run(w)
      assert.ok(restored.trip.restore({ ...data, stamina: value }, ground))
      assert.equal(restored.stamina, expected)
    }
  }
})

test('sky saves retain the energy, landing intent and remaining time to steer clear of water', async (t) => {
  const previous = globalThis.matchMedia
  globalThis.matchMedia = () => ({ matches: false })
  t.after(() => {
    if (previous) globalThis.matchMedia = previous
    else delete globalThis.matchMedia
  })
  const { saveSky, resumeSky } = await import('../src/sky-ui.js')
  const w = rangeOf(worlds[0])
  let state
  t.mock.method(storage, 'getItem', () => JSON.stringify(state))
  t.mock.method(storage, 'setItem', (key, s) => {
    state = JSON.parse(s)
  })
  const r = run(w)
  r.press('fly')
  for (let i = 0; i < 300; i++) r.tick(step)
  r.press('fly')
  saveSky(w, r)
  const midway = run(w)
  assert.ok(resumeSky(w, midway))
  assert.ok(midway.wing?.landing)
  assert.equal(midway.stamina, r.stamina)
  delete state.stamina
  const legacy = run(w)
  assert.ok(resumeSky(w, legacy))
  assert.equal(legacy.stamina, 100)
  Object.assign(r, { x: -70, z: -70, y: 0.2, stamina: 0.01, land: null })
  assert.equal(ground(r.x, r.z, w.map), null)
  for (let i = 0; i < 240; i++) r.tick(step)
  assert.ok(r.wing?.exhausted && r.wing.stalled > 1.9)
  saveSky(w, r)
  const resumed = run(w)
  assert.ok(resumeSky(w, resumed))
  assert.ok(resumed.wing?.exhausted)
  assert.equal(resumed.stamina, 0)
  assert.equal(resumed.wing.stalled, r.wing.stalled)
  for (let i = 0; i < 80; i++) resumed.tick(step, { ascend: true })
  assert.ok(!resumed.wing && !resumed.air && resumed.land)
  assert.equal(resumed.deaths, 0)
  assert.equal(resumed.stamina, 0)
})
