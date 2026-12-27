import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { Challenge, stories } from '../src/tasks.js'
import { Run, SPRINT } from '../src/course.js'
import { worlds } from '../src/worlds.js'
const home = worlds[0].map
const make = (bird = 'conure', food = 'seed') => new Run(() => {}, home, { bird, food, story: true })
function advance(run, n, input) {
  for (let i = 0; i < n; i++) run.tick(1 / 120, input)
}
test('Birds change air control, jump height, seed reach and sprint acceleration', () => {
  const cockatiel = make('cockatiel'),
    macaw = make('macaw')
  for (const r of [cockatiel, macaw]) {
    r.press('jump')
    advance(r, 12, { x: 1 })
  }
  assert.ok(cockatiel.vx > macaw.vx)
  assert.ok(macaw.y > cockatiel.y)
  const wide = make('lovebird'),
    fast = make()
  for (const r of [wide, fast]) {
    r.map = { ...home, seeds: [{ x: 2.2, z: 2.8, y: 1.6, id: 0 }] }
    r.collect()
  }
  assert.equal(wide.picked.size, 1)
  assert.equal(fast.picked.size, 0)
  for (const r of [wide, fast]) advance(r, 32, { z: -1, limit: SPRINT })
  assert.ok(fast.speed > wide.speed)
  for (const r of [wide, fast]) advance(r, 30, { z: -1, limit: SPRINT })
  assert.equal(wide.speed, SPRINT)
  assert.equal(fast.speed, SPRINT)
})
test('Cheese stops first, seed turns faster and pancake rebounds on request', () => {
  const cheese = make('macaw', 'cheese'),
    seed = make('macaw', 'seed')
  for (const r of [cheese, seed]) {
    advance(r, 31, { x: 1 })
    advance(r, 7, { z: -1 })
  }
  assert.ok(-seed.vz > -cheese.vz)
  for (const r of [cheese, seed]) {
    advance(r, 44, { x: 1 })
    advance(r, 10)
  }
  assert.ok(cheese.speed < seed.speed)
  const pancake = make('conure', 'pancake')
  pancake.press('jump')
  advance(pancake, 30)
  pancake.press('jump')
  assert.ok(pancake.bounce)
  advance(pancake, 90)
  assert.ok(!pancake.bounce && pancake.air && pancake.vy > 10)
  advance(pancake, 150)
  assert.equal(pancake.air, false)
  assert.equal(pancake.y, 0)
})
test('A marker alone gives no story reward, award is unique, recovery preserves the party and reset clears it', () => {
  const r = make()
  const f = home.feathers[0]
  Object.assign(r, { x: f.x, y: f.y, z: f.z })
  r.collect()
  assert.equal(r.feathers.size, 0)
  assert.equal(r.nearby, f)
  r.air = true
  assert.equal(r.nearby, undefined)
  r.air = false
  r.award(f)
  r.award(f)
  assert.equal(r.nearby, undefined)
  r.visits.set(0, new Challenge('home', 0))
  r.respawn()
  assert.deepEqual(r.party, [0])
  assert.equal(r.feathers.size, 1)
  assert.equal(r.visits.size, 1)
  r.reset()
  assert.equal(r.visits.size, 0)
  assert.equal(r.feathers.size, 0)
  assert.deepEqual(r.party, [])
})
test('All four worlds have three challenges, independent of visit order', () => {
  const kinds = new Set()
  for (const w of worlds) {
    const story = stories[w.id]
    assert.equal(story.tasks.length, 3)
    const r = new Run(() => {}, w.map, { story: true })
    for (const i of [2, 0, 1]) {
      const task = new Challenge(w.id, i)
      assert.ok(task.title && task.name && task.thanks)
      assert.equal(task.act(-1), 'skip')
      assert.equal(task.act(task.size), 'skip')
      const f = w.map.feathers[i]
      Object.assign(r, { x: f.x, y: f.y, z: f.z })
      assert.equal(r.nearby, f)
      r.award(f)
      kinds.add(task.kind)
    }
    assert.equal(r.target, w.map.exit)
  }
  assert.equal(kinds.size, 7)
})
test('Any reachable light pattern can be solved with suggestions', () => {
  for (const [id, index] of [
    ['island', 1],
    ['forest', 2],
  ])
    for (let bits = 0; bits < 64; bits++) {
      const c = new Challenge(id, index)
      for (let i = 0; i < 6; i++) if (bits & (1 << i)) c.act(i)
      for (let i = 0; !c.done && i < 6; i++) {
        c.suggest()
        c.act(c.hint)
      }
      assert.equal(c.lights, 63)
      assert.equal(c.done, true)
      assert.equal(c.act(2), 'skip')
    }
})
test('Missing a shot keeps progress and makes the next attempt more forgiving', () => {
  const c = new Challenge('snow', 1)
  while (Math.abs(c.pointer - c.targets[0]) > 0.08) c.tick(1 / 60)
  assert.equal(c.act(0), 'ok')
  const old = c.tolerance
  assert.equal(c.act(0), 'oops')
  assert.equal(c.score, 1)
  assert.ok(c.tolerance > old)
})
test('Echo playback, retry and incorrect choices have no real-time dependencies', () => {
  const c = new Challenge('island', 2)
  const seq = [...c.sequence]
  assert.equal(c.act(seq[0]), 'skip')
  c.tick(6)
  assert.equal(c.act(seq[0]), 'ok')
  assert.equal(c.act((seq[1] + 1) % 3), 'oops')
  assert.equal(c.hint, seq[1])
  c.replay()
  c.tick(6)
  assert.equal(c.score, 0)
  for (const n of seq) c.act(n)
  assert.equal(c.done, true)
})
