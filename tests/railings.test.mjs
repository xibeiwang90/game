import test from 'node:test'
import assert from 'node:assert/strict'
import { Run, ground, SPRINT } from '../src/course.js'
import { timberLayout, postAt } from '../src/bridge-rails.js'
import { hitWood, woodIndex, crashCheck } from '../src/timber-collision.js'
import { worlds } from '../src/worlds.js'

function crossing(b, brook, side) {
  const { length, dx, dz, span, bays } = timberLayout(b)
  // Aim at the lowest point of a sagging span, not at the wide posts.
  const d = brook ? 0.5 : postAt(Math.floor((bays - 1) / 2) + 0.5, span) / length
  return {
    x: b.x1 + dx * d,
    y: b.y1 + (b.y2 - b.y1) * d,
    z: b.z1 + dz * d,
    nx: (-side * dz) / length,
    nz: (side * dx) / length,
    edge: b.width / 2 - (brook ? 0.21 : 0.23),
  }
}
function sideways(map, p) {
  const run = new Run(() => {}, map, { bird: 'lorikeet', food: 'seed', balance: true })
  run.x = p.x
  run.z = p.z
  run.y = run.lastFloor = p.y
  run.land = ground(p.x, p.z, map)
  run.speed = SPRINT
  run.vx = SPRINT * p.nx
  run.vz = SPRINT * p.nz
  run.heading = Math.atan2(p.nx, -p.nz)
  return run
}
for (const { map, id } of worlds.filter((w) => w.map.bridgeStyle)) {
  test(id + ' | every bridge blocks a sprint and roll at either rope, recovers and allows a jump', () => {
    const grid = woodIndex(map)
    for (const b of map.bridges)
      for (const side of [-1, 1]) {
        const p = crossing(b, map.bridgeStyle === 'brook', side)
        const { x, y, z, edge, nx, nz } = p
        const input = { x: nx, z: nz, limit: SPRINT }
        const hit = (offset, h) => hitWood(grid, x + offset * nx, y + h, z + offset * nz)
        assert.equal(hit(0, 0), null)
        assert.equal(hit(edge, 0)?.kind, 'rail')
        assert.equal(hit(edge, 0.45), null)
        for (const move of ['sprint', 'roll', 'jump']) {
          const run = sideways(map, p)
          if (move !== 'sprint') run.press(move)
          const progress = () => nx * (run.x - x) + nz * (run.z - z)
          for (let i = 0; i < 50 && !run.crash && progress() < edge + 0.85; i++) run.tick(1 / 120, input)
          if (move === 'jump') {
            assert.ok(!run.crash && progress() > edge + 0.8)
            assert.equal(run.ride.spills, 0)
            continue
          }
          assert.equal(run.crash?.kind, 'rail')
          assert.ok(progress() > 0 && progress() < edge)
          assert.equal(run.speed, 0)
          for (let i = 0; i < 191; i++) run.tick(1 / 120, {})
          assert.equal(run.crash, null)
          assert.equal(run.ride.spills, 1)
          assert.equal(run.deaths, 0)
          assert.equal(run.land?.bridge, b)
          assert.equal(hitWood(grid, run.x, run.y, run.z), null)
        }
      }
  })
}
test('fast movement checks the entire path through a narrow rope and catches a descending rider', () => {
  const map = worlds.find((w) => w.id === 'island').map
  const p = crossing(map.bridges[0], false, 1)
  const r = sideways(map, p)
  r.x = p.x + p.edge + 1
  assert.equal(hitWood(r.wood, r.x, r.y, r.z), null)
  assert.ok(crashCheck(r, ground, p.x, p.y, p.z))
  assert.equal(r.crash.kind, 'rail')
  const falling = sideways(map, p)
  falling.x = p.x + p.edge
  falling.air = true
  assert.ok(crashCheck(falling, ground, falling.x, p.y + 1, p.z))
  assert.equal(falling.crash.kind, 'rail')
})

test('glancing touches follow a continuous rail over its curved rope and post joints', () => {
  for (const limit of [3.1, 8, 14]) {
    const r = new Run(() => {}, undefined, { food: 'seed', bird: 'lorikeet', balance: true })
    r.z = -18.85
    r.x = 2.46
    r.land = ground(r.x, r.z)
    r.y = r.lastFloor = r.land.y
    r.vz = -limit
    r.speed = limit
    for (let i = 0; i < Math.floor((120 * 9) / limit); i++) {
      r.tick(1 / 120, { x: 0.2, z: -0.98, limit })
      assert.ok(!r.crash && r.land?.bridge)
      assert.ok(!hitWood(r.wood, r.x, r.y, r.z))
    }
    assert.ok(r.z < -26.9, 'continues along the deck')
    assert.equal(r.ride.spills, 0)
  }
})
test('steering into the same rail just after remount cannot cause a second knockdown or phase through', () => {
  const map = worlds.find((w) => w.id === 'island').map
  const p = crossing(map.bridges[0], false, 1)
  const r = sideways(map, p)
  for (let i = 0; i < 365; i++) r.tick(1 / 120, { x: 1, limit: SPRINT })
  assert.equal(r.ride.spills, 1)
  assert.ok(!r.crash && r.x < p.edge && r.x > p.edge - 1)
  assert.equal(hitWood(r.wood, r.x, r.y, r.z), null)
  for (let i = 0; i < 44; i++) r.tick(1 / 120, { x: -1 })
  assert.ok(r.x < 1)
})
