import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3 } from 'three'
import { Run, ground, SPRINT } from '../src/course.js'
import { propAt } from '../src/prop-impact.js'
import { worlds } from '../src/worlds.js'
import { rangeOf } from '../src/ranges.js'
import { destination } from '../src/journeys.js'
import { toy } from '../src/estate-toys.js'

const [home, forest, snow, island] = worlds.map((base) => rangeOf(base).map)
const north = { z: -1 }
const step = (r, n, input) => {
  for (let i = 0; i < n; i++) r.tick(1 / 120, input)
}
function start(map, x, z) {
  const events = []
  const r = new Run((name, info) => events.push([name, info]), map, { bird: 'lorikeet', food: 'seed' })
  r.x = x
  r.z = z
  r.land = ground(x, z, map)
  r.lastFloor = r.y = r.land.y
  assert.ok(!propAt(r, x, r.y, z))
  return { r, events }
}
function hit(r, kind) {
  for (let i = 0; i < 360 && !r.crash; i++) r.tick(1 / 120, north)
  assert.equal(r.crash?.kind, kind)
  assert.ok(!r.air && !r.wing && !r.charging && r.speed === 0)
  assert.equal(r.ride.spills, 1)
}

test('the living room table, shelf and toy tower use their scaled 3D model heights', () => {
  for (const type of ['table', 'shelf', 'tower']) {
    const prop = home.islands[0].props.find((p) => p.type === type)
    const model = new Box3().setFromObject(toy(type), true)
    assert.ok(home.boxes.includes(prop.bounds))
    assert.ok(Math.abs(prop.bounds.h - model.max.y * prop.s) < 0.08)
  }
})

test('a frontal collision drops the rider, remounts on open ground and preserves collectibles', () => {
  for (const [map, x, z, kind] of [
    [home, -11, 2.8, 'furniture'], // coffee table
    [home, 40, -24, 'furniture'], // bookshelf
    [home, 25, -37, 'building'], // north wall
    [home, 0, -34, 'solid'], // stack of books
    [destination(worlds[0], true).map, -10.4, -2.5, 'furniture'],
    [forest, 14, 2.8, 'building'],
    [snow, 16, 2.8, 'building'],
    [island, 9.5, 2.8, 'solid'],
  ]) {
    const { r, events } = start(map, x, z)
    r.picked.add(4)
    r.rings.add(1)
    r.beginJump()
    hit(r, kind)
    const position = r.z
    step(r, 72)
    assert.ok(r.crash?.tumble > 0.95)
    step(r, 110)
    assert.ok(!r.crash && r.land && r.z > position)
    assert.ok(!propAt(r, r.x, r.y, r.z, 0.1))
    r.releaseJump()
    step(r, 200)
    assert.ok(!r.air && !r.crash && !r.fall && !r.ride.down)
    assert.equal(events.filter(([name]) => name === 'crash').length, 1)
    assert.equal(events.filter(([name]) => name === 'remount').length, 1)
    assert.ok(r.picked.has(4) && r.rings.has(1))
  }
})

test('grazing the table slides along its edge rather than causing a fall', () => {
  const { r } = start(home, -20, -3.55)
  step(r, 170, { x: 1, z: -0.07 })
  assert.ok(r.x > -11 && r.z > -4.12 && r.z < -4)
  assert.ok(r.speed > 6 && !r.crash && !r.ride.spills)
})

test('a short jump hits the table, a charged jump clears it, and landing on top recoils safely', () => {
  for (const power of [0, 1]) {
    const { r } = start(home, -20, -6.5)
    r.heading = Math.PI / 2
    r.vx = r.speed = SPRINT
    r.press('jump', power)
    step(r, 170, { x: 1, limit: SPRINT })
    if (power) assert.ok(!r.ride.spills && r.x > -1 && !r.air)
    else assert.equal(r.crash?.kind, 'furniture')
  }
  const { r } = start(home, -11, 0.5)
  r.vz = -8
  r.press('jump', 1)
  hit(r, 'furniture')
  assert.ok(r.y > 3.34 && r.z < -5)
  step(r, 190)
  assert.ok(r.land && !r.crash && !propAt(r, r.x, r.y, r.z))
})

test('flight clears the coffee table, stops above its roof and crashes into tall walls', () => {
  const { r } = start(home, -19, -6.5)
  r.press('fly')
  step(r, 160)
  step(r, 42, { x: 1 })
  step(r, 55)
  assert.ok(r.wing && !r.crash && r.x > -14 && r.x < -8)
  r.press('fly')
  step(r, 180)
  assert.ok(r.wing && !r.wing.landing && !r.crash && r.y > 3.34)
  step(r, 72, { x: 1 })
  r.press('fly')
  step(r, 200)
  assert.ok(r.land && !r.air && !r.ride.spills)
  const wall = start(home, 27, -32).r
  wall.press('fly')
  step(wall, 160)
  hit(wall, 'building')
  step(wall, 180)
  assert.ok(wall.land && !wall.crash && !wall.wing && !wall.air)
})
