import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Run, ground } from '../src/course.js'
import { worlds } from '../src/worlds.js'
import { destination } from '../src/journeys.js'
import { rangeOf } from '../src/ranges.js'
import { propAt } from '../src/prop-impact.js'
import { barrierAt } from '../src/barriers.js'
import { hitWood } from '../src/timber-collision.js'
import { STAR_CAP, RECOVERY, KNOCKOUT } from '../src/vitals.js'
import { forecast } from '../src/hazards.js'
import { sprintCup, timed } from '../src/trials.js'

const dt = 1 / 120
function play(w, events = [], bird = 'cockatiel') {
  const r = new Run((n, p) => events.push([n, p]), w.map, { bird, food: 'cheese', variant: 8642 })
  r.beginAdventure(w.id)
  return r
}
for (const w of worlds) {
  test(w.id + ' has stable, reachable star supplies in each terrain', () => {
    for (const scene of [w, rangeOf(w), destination(w, true)]) {
      const r = play(scene)
      const { items } = r.vitals
      assert.ok(items.length >= 4)
      assert.equal(new Set(items.map((p) => p.id)).size, items.length)
      const again = play(scene)
      assert.deepEqual(again.vitals.items, items)
      for (const p of items) {
        const area = ground(p.x, p.z, r.map)
        assert.ok(area && !area.bridge)
        assert.equal(p.y, area.y + 1.5)
        assert.ok(!hitWood(r.wood, p.x, area.y, p.z))
        assert.ok(!r.barriers.some((o) => barrierAt(p, o)))
        assert.ok(!propAt(r, p.x, area.y, p.z))
      }
      const collect = (p) => {
        r.x = p.x
        r.y = p.y - 1.5
        r.z = p.z
        r.collect()
      }
      collect(items[0])
      assert.equal(r.vitals.stars, STAR_CAP)
      collect(items[1])
      assert.equal(r.vitals.taken.size, 1)
      r.vitals.damage(r, 'balance')
      collect(items[0])
      assert.equal(r.vitals.stars, 3)
      collect(items[1])
      assert.equal(r.vitals.stars, 4)
    }
  })

  test(w.id + ' first obstacle allows the indicated action at cruising and sprint speeds', () => {
    for (const limit of [8, 14]) {
      const r = play(rangeOf(w))
      let seen = false,
        acted = false
      for (let i = 0; i < 1000 && r.z > -44; i++) {
        if (i % 9 === 0) {
          const h = forecast(r, ground)
          if (h && !acted) {
            seen = true
            if (h.urgent) {
              assert.ok(['jump', 'roll'].includes(h.action))
              r.press(h.action)
              acted = true
            }
          }
        }
        r.tick(dt, { z: -1, limit })
      }
      assert.ok(seen && acted)
      assert.ok(r.z < -43, w.id + ' ' + limit + ' stopped at ' + r.z)
      assert.equal(r.vitals.stars, 4)
    }
  })
}

test('one animal consumes one shield and no life, a second costs exactly one star', () => {
  const r = play(rangeOf(worlds[1]))
  for (let i = 0; i < 480; i++) r.tick(dt, { z: -1 })
  assert.equal(r.vitals.stars, 4)
  assert.equal(r.mischief.charge, 0)
  r.vitals.damage(r, 'ants')
  assert.equal(r.vitals.stars, 3)
  r.vitals.damage(r, 'rail')
  r.vitals.damage(r, 'fall')
  assert.equal(r.vitals.stars, 3)
  assert.equal(r.vitals.cause, 'ants')
  r.vitals.step(RECOVERY + dt)
  r.vitals.damage(r, 'balance')
  assert.equal(r.vitals.stars, 2)
})

test('knockout is terminal until restart, and cannot award more items or trigger victory', () => {
  const events = []
  const w = rangeOf(worlds[1])
  const r = play(w, events)
  for (const cause of ['rail', 'building', 'furniture']) {
    r.vitals.damage(r, cause)
    if (!r.vitals.out) r.vitals.step(RECOVERY)
  }
  assert.equal(events.filter(([e]) => e === 'hurt').length, 3)
  assert.equal(r.vitals.stars, 0)
  assert.equal(r.vitals.cause, 'furniture')
  r.beginJump()
  r.press('fly')
  r.press('roll')
  r.collect()
  for (let i = 0; i < 260; i++) r.tick(dt, { z: -1 })
  assert.equal(r.vitals.deadAge, KNOCKOUT)
  assert.equal(r.vitals.stars, 0)
  assert.equal(r.picked.size, 0)
  assert.equal(r.charging, false)
  assert.equal(r.z, 2.8)
  assert.equal(r.age, 0)
  assert.equal(r.done, false)
  r.reset()
  r.beginAdventure(w.id)
  assert.equal(r.vitals.stars, 3)
  assert.equal(r.vitals.taken.size, 0)
  assert.equal(r.mischief.shield, true)
})

test('long route resumes exact life and used supplies, old and invalid saves default to three', () => {
  const w = destination(worlds[0], true)
  const r = play(w)
  for (let i = 0; i < 210; i++) r.tick(dt, { z: -1 })
  r.mischief.charge = 2
  r.vitals.damage(r, 'hand')
  r.vitals.step(3)
  r.vitals.damage(r, 'fall')
  const save = structuredClone(r.trip.saved)
  assert.equal(save.vitality.stars, 2)
  const next = play(w)
  assert.ok(next.trip.restore(save, ground))
  assert.equal(next.vitals.stars, 2)
  assert.equal(next.mischief.charge, 2)
  assert.deepEqual([...next.vitals.taken], [-1])
  for (const vitality of [null, {}, undefined, { stars: 0 }, { stars: 9 }, { stars: 1.5 }]) {
    const clean = play(w)
    assert.ok(clean.trip.restore({ ...save, vitality }, ground))
    assert.equal(clean.vitals.stars, 3)
    assert.equal(clean.vitals.taken.size, 0)
  }
})

test('special modes keep independent scoring and do not mix life with race stars', () => {
  for (const base of worlds) {
    assert.equal(play(destination(base, true, true)).vitals, null)
    const race = sprintCup.find((p) => p.world === base.id)
    if (race) assert.equal(play(timed(destination(base, true), race)).vitals, null)
  }
})

test('a fatal impact far from the checkpoint stays at the obstacle during the animation', () => {
  const events = []
  const r = play(rangeOf(worlds[0]), events)
  for (let i = 0; i < 1080; i++) {
    if (i === 950) {
      r.vitals.stars = 1
      r.press('jump')
    }
    r.tick(dt, { z: -1, limit: 5 })
  }
  assert.equal(r.vitals.stars, 0)
  assert.equal(r.crash.kind, 'solid')
  assert.ok(r.z < -39)
  assert.equal(events.filter(([n]) => n === 'respawn').length, 0)
})

test('slow riders get a detour, and the snow gate allows time to react after the cue', () => {
  const slow = play(rangeOf(worlds[0]))
  let hint
  for (let i = 0; i < 1200 && !hint; i++) {
    slow.tick(dt, { z: -1, limit: 5 })
    if (i % 9 === 0) hint = forecast(slow, ground)
  }
  assert.equal(hint?.kind, 'log')
  assert.equal(hint.action, '')
  for (const limit of [5, 8, 14]) {
    const r = play(rangeOf(worlds[2]))
    let actAt
    for (let i = 0; i < 1450 && r.z > -44; i++) {
      if (i % 9 === 0 && !actAt) {
        const h = forecast(r, ground)
        if (h?.urgent && h.action === 'roll') actAt = i + 24
      }
      if (i === actAt) r.press('roll')
      r.tick(dt, { z: -1, limit })
    }
    assert.ok(actAt)
    assert.ok(r.z < -43)
    assert.equal(r.vitals.stars, 4)
  }
})
