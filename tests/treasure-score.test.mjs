import test from 'node:test'
import assert from 'node:assert/strict'
import { claimTreasure, treasureStats } from '../src/score.js'
import { secretCatalog } from '../src/secrets.js'
import { Run, SPRINT } from '../src/course.js'
import { rangeOf } from '../src/ranges.js'
import { worlds } from '../src/worlds.js'

test('only distinct, known treasures count after a reload or a replay', () => {
  const key = 'parrot-treasure-v1'
  const values = new Map()
  const store = {
    getItem: (k) => values.get(k),
    setItem: (k, v) => values.set(k, v),
  }
  const first = secretCatalog[0]
  values.set(key, JSON.stringify({ found: [first.id, first.id, 'not-a-prize'], points: 9999999 }))
  assert.equal(claimTreasure(first.id, store), 0)
  assert.equal(claimTreasure('not-a-prize', store), 0)
  assert.equal(treasureStats(store).points, first.points)
  assert.equal(treasureStats(store).found, 1)
  for (const item of secretCatalog.slice(1)) {
    assert.equal(claimTreasure(item.id, store), item.points)
    assert.equal(claimTreasure(item.id, store), 0)
  }
  assert.equal(
    treasureStats(store).points,
    secretCatalog.reduce((sum, p) => sum + p.points, 0),
  )
  assert.equal(treasureStats(store).found, secretCatalog.length)
  assert.deepEqual([...values.keys()], [key])
})

const home = rangeOf(worlds[0]).map
const sprint = { z: -1, limit: SPRINT }
test('ground speed builds smoothly through 5 m/s and caps at 14 even on a running landing', () => {
  const r = new Run(undefined, home, { food: 'seed', bird: 'lorikeet' })
  assert.equal(r.speed, 0)
  for (let i = 0; i < 80; i++) {
    const v = r.speed
    r.tick(1 / 120, sprint)
    assert.ok(r.speed >= v && r.speed - v < 0.3 && r.speed <= SPRINT)
    if (i === 17) assert.ok(Math.abs(r.speed - 5) < 0.2)
  }
  assert.equal(r.speed, 14)
  r.reset()
  r.press('fly')
  for (let i = 0; i < 91; i++) r.tick(1 / 120, sprint)
  assert.ok(r.speed > SPRINT)
  r.press('fly')
  for (let i = 0; i < 180 && r.wing; i++) r.tick(1 / 120, sprint)
  assert.ok(!r.wing && !r.air && !r.crash)
  assert.equal(r.speed, 14)
  assert.equal(Math.hypot(r.vx, r.vz), r.speed)
})
