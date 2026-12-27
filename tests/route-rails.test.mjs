import { strict as assert } from 'node:assert'
import test from 'node:test'
import { worlds } from '../src/worlds.js'
import { destination } from '../src/journeys.js'
import { sprintCup, timed } from '../src/trials.js'
import { Run, ground } from '../src/course.js'
import { routeRails } from '../src/route-rails.js'
import { hitWood, woodIndex } from '../src/timber-collision.js'
import { lakes, alpineMap } from '../src/alpine-route.js'
import { propAt } from '../src/prop-impact.js'

function deck(b, t, offset) {
  const dx = b.x2 - b.x1,
    dz = b.z2 - b.z1
  const length = Math.hypot(dx, dz)
  return {
    x: b.x1 + dx * t + (offset * dz) / length,
    y: b.y1 + (b.y2 - b.y1) * t,
    z: b.z1 + dz * t - (offset * dx) / length,
  }
}

for (const w of worlds) {
  const long = destination(w, true)
  const modes = [
    long,
    destination(w, true, true),
    ...sprintCup.filter((r) => r.world === w.id).map((r) => timed(long, r)),
  ]
  test(w.id + ' keeps the actual railings and a clear lane in every journey mode', () => {
    const expected = routeRails(long.map)
    assert.ok(
      expected.length &&
        expected.every(
          ({ bridge, ...s }) =>
            (!bridge || long.map.bridges.includes(bridge)) &&
            s.r > 0 &&
            Object.values(s).every(Number.isFinite),
        ),
    )
    for (const { map } of modes) {
      assert.deepEqual(routeRails(map), expected)
      const grid = woodIndex(map)
      for (const b of map.bridges) {
        for (let i = 0; i <= 40; i++) {
          const p = deck(b, i / 40, 0)
          assert.notEqual(hitWood(grid, p.x, p.y, p.z)?.kind, 'rail', b.name)
        }
      }
    }
  })
  test(w.id + ' blocks sideways sprints and rolls with each mount, then remounts safely', () => {
    for (const { map } of modes) {
      const b = map.bridges.find((b) => w.id === 'home' || b.wood || b.slopeZone != null || b.type === 'pier')
      for (const food of ['seed', 'cheese', 'pancake'])
        for (const side of [1, -1]) {
          const p = deck(b, 0.5, side * (b.width / 2 - 2))
          const q = deck(b, 0.5, side * (b.width / 2 - 1))
          const x = q.x - p.x,
            z = q.z - p.z
          const r = new Run(() => {}, map, { bird: 'macaw', food, long: true, variant: 123 })
          Object.assign(r, p, {
            land: ground(p.x, p.z, map),
            vx: 14 * x,
            vz: 14 * z,
            speed: 14,
            heading: Math.atan2(x, -z),
            lastFloor: p.y,
          })
          if (side < 0) r.press('roll')
          for (let i = 0; i < 24 && !r.crash; i++) r.tick(1 / 120, { x, z, limit: 14 })
          assert.equal(r.crash?.kind, 'rail')
          assert.ok(Math.hypot(r.x - p.x, r.z - p.z) < 2)
          for (let i = 0; i < 180 && r.crash; i++) r.tick(1 / 120)
          assert.ok(!r.crash && r.land && !hitWood(r.wood, r.x, r.y, r.z))
        }
    }
  })
}

test('Dirt paths, unflagged sand and the short flat ski aprons have no rails', () => {
  for (const w of worlds) {
    const { map } = destination(w, true)
    const bridges = map.bridges.filter(
      (b) => b.wood === false || b.type === 'rock' || (w.id === 'snow' && b.slopeZone == null),
    )
    if (w.id === 'island') bridges.push({ ...map.bridges[0], type: 'sand', branch: true })
    assert.deepEqual(routeRails({ ...map, bridges }), [])
  }
})

test('Both edges of each low railing are solid at ground level and clear overhead', () => {
  for (const w of worlds) {
    const { map } = destination(w, true)
    const grid = woodIndex(map)
    for (const b of map.bridges) {
      const pier = b.type === 'pier'
      if (!pier && !b.wood && b.slopeZone == null) continue
      const inset = pier ? 0.81 / Math.hypot(b.x1 - b.x2, b.z1 - b.z2) : 0
      for (const s of [1, -1]) {
        const offset = s * (b.width / 2 - (pier ? 0.23 : 0.19))
        for (let i = 0; i <= 40; i++) {
          const p = deck(b, inset + ((1 - 2 * inset) * i) / 40, offset)
          assert.equal(hitWood(grid, p.x, p.y, p.z)?.kind, 'rail', b.name)
          assert.notEqual(hitWood(grid, p.x, p.y + 1.7, p.z)?.kind, 'rail', b.name)
        }
      }
    }
  }
})

test('Rink barriers stop the seed up to their snow cap and leave both entrances clear', () => {
  const r = { boxes: alpineMap.boxes, solids: [] }
  assert.equal(r.boxes.length, 6 * lakes.length)
  for (const { x, y, z, w, d } of lakes)
    for (const s of [1, -1]) {
      const edge = x + s * (w / 2 - 0.49)
      assert.ok(!propAt(r, edge, y, z))
      for (const [u, v] of [
        [edge, z + 21],
        [edge, z - 21],
        [x, z + s * (d / 2 - 0.59)],
      ]) {
        assert.ok(propAt(r, u, y, v))
        assert.ok(propAt(r, u, y + 1.07, v))
        assert.ok(!propAt(r, u, y + 1.08, v))
      }
    }
})

test('Clearing a rink barrier over the drop still triggers the usual fall and recovery', () => {
  const map = destination(
    worlds.find((w) => w.id === 'snow'),
    true,
  ).map
  for (const lake of lakes)
    for (const side of [1, -1])
      for (const air of [true, false]) {
        const r = new Run(() => {}, map, { bird: 'macaw', food: 'seed', long: true })
        // Start between crystals, just inside the edge.
        const x = lake.x + (lake.zone === 10 ? 6 : 0)
        const z = lake.z + side * 27.5
        Object.assign(r, {
          x,
          z,
          y: lake.y + (air ? 1.45 : 0),
          air,
          land: ground(x, z, map),
          lastFloor: lake.y,
          heading: side < 0 ? 0 : Math.PI,
          vz: side * 14,
          speed: 14,
          checkpoint: { x, y: lake.y, z: lake.z, heading: 0, id: lake.id },
        })
        assert.ok(!propAt(r, x, r.y, z))
        for (let i = 0; i < 120 && !r.crash && !r.fall; i++) r.tick(1 / 120, { z: side, limit: 14 })
        if (air) assert.ok(r.fall && !r.crash)
        else assert.equal(r.crash?.kind, 'rail')
        for (let i = 0; i < 240; i++) r.tick(1 / 120)
        assert.equal(r.land?.id, lake.id)
        assert.ok(!r.crash && !r.fall)
      }
})
