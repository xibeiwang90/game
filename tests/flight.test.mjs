import test from 'node:test'
import assert from 'node:assert/strict'
import { Run, ground, SPRINT } from '../src/course.js'
import { canSoar, pointAtRing } from '../src/soar.js'
import { rangeOf } from '../src/ranges.js'
import { worlds } from '../src/worlds.js'
import { destination } from '../src/journeys.js'
import { sprintCup, timed } from '../src/trials.js'
import { birds } from '../src/roster.js'
import { hitWood, woodIndex } from '../src/timber-collision.js'
const dt = 1 / 120
const ranges = worlds.map(rangeOf)
const make = (map, bird = 'macaw') => new Run(() => {}, map, { bird, food: 'seed' })
function step(r, n, input = {}) {
  for (let i = 0; i < n; i++) r.tick(dt, input)
}
for (const w of ranges) {
  const map = w.map
  test(w.id + ' has a large connected district with reachable ground loot, flight and landing', () => {
    assert.ok(map.rings.length >= 40 && w.distance >= 2500)
    assert.ok(map.islands.length >= 20 && map.bridges.length >= 25)
    assert.equal(ground(0, 2.8, map).y, 0)
    assert.ok(map.seeds.length >= 250)
    for (const p of map.seeds) {
      const floor = ground(p.x, p.z, map)
      assert.ok(floor && Math.abs(floor.y + 1.53 - p.y) < 0.8, w.id + ' seed ' + p.id)
    }
    for (const id in birds) {
      const r = make(map, id)
      assert.ok(r.ride && canSoar(r))
      r.press('fly')
      step(r, 216, { z: -1, limit: 8 })
      assert.equal(r.rings.size, 1, id)
      assert.ok(r.wing && r.air)
      step(r, 60)
      const before = r.y
      step(r, 90, { ascend: 1 })
      assert.ok(r.y > before + 4)
      const high = r.y
      step(r, 66, { descend: 1 })
      assert.ok(r.y < high - 1 && r.vy <= -8, id + ' dives after climbing')
      r.press('fly')
      step(r, 275)
      assert.ok(!r.wing && !r.air && r.land && !r.crash)
      assert.equal(r.y, r.land.y)
      r.press('jump')
      assert.ok(r.air)
      step(r, 172)
      r.press('roll')
      assert.ok(r.spin)
      assert.ok(!canSoar(r))
    }
  })
  test(w.id + ' every sky gate can be reached in flight from the previous gate', () => {
    const grid = woodIndex(map)
    for (const [i, p] of map.rings.entries()) {
      assert.ok(!hitWood(grid, p.x, p.y - 2.29, p.z))
      const prev = map.rings[i - 1] ?? { x: 0, y: 2.29, z: 2.8 }
      const r = make(map)
      r.press('fly')
      Object.assign(r, { x: prev.x, y: prev.y - 2.29, z: prev.z, focus: i })
      pointAtRing(r, { align() {} })
      for (let j = 0; j < 3000 && !r.rings.has(i) && r.wing; j++) {
        const dx = p.x - r.x,
          dz = p.z - r.z,
          d = Math.max(6, Math.hypot(dx, dz))
        r.tick(dt, { x: dx / d, z: dz / d, limit: 8 })
      }
      assert.ok(r.rings.has(i), 'gate ' + i)
      assert.equal(r.crash, null)
    }
  })
}
test('sustained sharp turns tip the seed, recovery permits flight, a brief turn can be corrected', () => {
  const r = make(ranges[1].map)
  const stick = (x, z, n) => step(r, n, { x, z, limit: SPRINT })
  stick(0, -1, 72)
  stick(0, 1, 18)
  assert.ok(r.ride.grace > 0)
  stick(0, 0, 165)
  assert.equal(r.ride.spills, 0)
  stick(0, -1, 72)
  stick(0.866, 0.5, 63)
  stick(-0.866, 0.5, 96)
  assert.equal(r.ride.spills, 1)
  assert.ok(r.ride.down && !canSoar(r))
  step(r, 216)
  assert.ok(!r.ride.down && canSoar(r))
})
test('all four long adventures support flight from ordinary ground, including after a checkpoint reload', () => {
  for (const w of worlds) {
    const { map } = destination(w, true)
    const r = make(map)
    assert.ok(canSoar(r), w.id)
    r.press('fly')
    step(r, 8 * 120)
    assert.ok(r.wing && !r.wing.landing && r.y > 3, w.id)
    assert.equal(r.trip.next, 1)
    const save = r.trip.saved
    const resumed = make(map)
    assert.ok(resumed.trip.restore(save, ground))
    assert.equal(resumed.stamina, r.stamina)
    assert.ok(resumed.land && !resumed.wing && canSoar(resumed))
    resumed.press('fly')
    step(resumed, 120)
    assert.ok(resumed.wing && resumed.y > 3)
    resumed.press('fly')
    step(resumed, 150)
    assert.ok(resumed.land && !resumed.air && !resumed.crash)
  }
})
test('trials, dodge challenges and the short courses keep their original movement rules', () => {
  for (const w of worlds) {
    const race = sprintCup.find((entry) => entry.world === w.id)
    for (const mode of [w, destination(w, true, true), timed(destination(w, true), race)]) {
      const r = make(mode.map)
      assert.ok(!canSoar(r))
      r.press('fly')
      assert.ok(!r.air && !r.wing)
    }
  }
})
test('climbing through the house corridors stays below both door frames', () => {
  const { map } = destination(worlds.find((w) => w.id === 'home'), true)
  for (const { p, q } of map.transfers) {
    for (const [from, to] of [[p, q], [q, p]]) {
      const r = make(map)
      const length = Math.hypot(to.x - from.x, to.z - from.z)
      const x = (to.x - from.x) / length
      const z = (to.z - from.z) / length
      Object.assign(r, { x: from.x, y: from.y, z: from.z, land: ground(from.x, from.z, map) })
      r.press('fly')
      step(r, 160, { ascend: 1 })
      assert.ok(r.y > from.y + 6 && r.y < from.y + 7)
      step(r, Math.ceil(((length + 3) / SPRINT) * 120), { x, z, ascend: 1, limit: SPRINT })
      assert.ok(r.wing && !r.crash && r.land)
      assert.ok((r.x - to.x) * x + (r.z - to.z) * z > 0)
    }
  }
})
test('flying through a long-route hoop advances the quest without forcing a landing', () => {
  let tally = 0
  for (const base of worlds) {
    const w = destination(base, true),
      m = w.map
    for (const [i, p] of m.route.entries()) {
      if (p.kind !== 'jump') continue
      const r = make(m)
      r.trip.next = i
      const q = m.route[i - 1],
        angle = Math.atan2(p.x - q.x, q.z - p.z)
      const d = Math.min(15, Math.hypot(q.x - p.x, q.z - p.z) * 0.68)
      const x = Math.sin(angle),
        z = -Math.cos(angle)
      r.x = p.x - d * x
      r.z = p.z - d * z
      r.land = ground(r.x, r.z, m)
      assert.ok(r.land, base.id + ' floor ' + i)
      r.y = r.lastFloor = r.land.y
      assert.ok(canSoar(r))
      r.press('fly')
      for (let n = 0; n < 440 && r.wing && r.trip.next === i; n++) r.tick(dt, { x, z, limit: 8 })
      assert.ok(r.trip.next > i, base.id + ' jump ' + i)
      step(r, 120)
      assert.ok(r.wing && !r.wing.landing, base.id + ' keep flying ' + i)
      r.press('fly')
      step(r, 220)
      assert.ok(!r.wing && !r.crash && !r.air && r.land, base.id + ' landing ' + i)
      tally++
    }
  }
  assert.ok(tally >= 10)
})
test('new species change climb, descent, cornering and sprint independently', () => {
  const runs = {}
  for (const bird of ['macaw', 'galah', 'lorikeet', 'eclectus', 'hyacinth']) {
    const r = make(ranges[1].map, bird)
    r.press('fly')
    step(r, 132)
    step(r, 120, { ascend: 1, z: -1, limit: SPRINT })
    const { y, speed } = r
    step(r, 40, { x: 1, descend: 1, limit: SPRINT })
    runs[bird] = { y, speed, turn: r.vx, down: y - r.y }
  }
  const { galah, macaw, lorikeet, eclectus, hyacinth } = runs
  assert.ok(galah.down > macaw.down)
  assert.ok(eclectus.y > macaw.y)
  assert.ok(lorikeet.turn > macaw.turn)
  assert.ok(hyacinth.speed > macaw.speed)
})
