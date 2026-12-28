import test from 'node:test'
import assert from 'node:assert/strict'
import { DoubleSide, MeshBasicMaterial, Raycaster, Vector3 } from 'three'
import { CRUISE, Run, SPRINT, WALK, ground } from '../src/course.js'
import { destination } from '../src/journeys.js'
import { crossing } from '../src/open-grove-world.js'
import { rangeOf } from '../src/ranges.js'
import { roadMesh } from '../src/voyage-land.js'
import { worlds } from '../src/worlds.js'

const step = 1 / 120
const length = (b) => Math.hypot(b.x2 - b.x1, b.z2 - b.z1)
const grade = (b) => Math.abs(b.y2 - b.y1) / length(b)
const steepest = (map) => map.bridges.filter((b) => b.y1 !== b.y2).sort((a, b) => grade(b) - grade(a))[0]

function rider(map, b, t, direction, limit, across = false) {
  const events = []
  const run = new Run((name) => events.push(name), map, { bird: 'cockatiel', food: 'seed', variant: 8642 })
  const dx = (direction * (b.x2 - b.x1)) / length(b)
  const dz = (direction * (b.z2 - b.z1)) / length(b)
  const input = across ? { x: dz, z: -dx, limit } : { x: dx, z: dz, limit }
  run.x = b.x1 + (b.x2 - b.x1) * t
  run.z = b.z1 + (b.z2 - b.z1) * t
  run.land = ground(run.x, run.z, map)
  assert.ok(run.land?.bridge === b, 'the rider must launch from the chosen bridge')
  run.lastFloor = run.y = run.land.y
  run.speed = limit
  run.vx = input.x * limit
  run.vz = input.z * limit
  run.heading = Math.atan2(input.x, -input.z)
  return { run, input, events }
}

function land({ run, input, events }, power, context) {
  run.press('jump', power)
  assert.ok(run.air && !run.flight, context)
  for (let i = 0; i < 3 / step && run.air; i++) {
    run.tick(step, input)
    const floor = ground(run.x, run.z, run.map)
    assert.ok(floor && run.y >= floor.y - 1e-6, context + ' passed below the surface')
    assert.ok(!run.fall && !run.crash && !run.ride?.down, context + ' fell in mid-air')
  }
  assert.equal(events.filter((e) => e === 'land').length, 1, context)
  assert.equal(run.deaths, 0, context)
  assert.equal(run.vy, 0, context)
  assert.equal(run.y, run.land.y, context)
  assert.equal(run.lastFloor, run.land.y, context)
  return run
}

for (const w of worlds) {
  const open = rangeOf(w).map
  const route = destination(w, true).map
  // The steepest forest and snow ramps rise faster than a tapped jump near
  // its apex. Downhill the same jumper descends >5 m before reaching the deck.
  test(w.id + ' ramps catch both sprint jumps and charged jumps in either direction', () => {
    for (const [map, speed] of [
      [open, SPRINT],
      [route, CRUISE],
      [w.map, WALK],
    ]) {
      if (!map.bridges.length) continue
      const b = steepest(map)
      for (const direction of [-1, 1]) {
        const t = direction === 1 ? 0.2 : 0.8
        for (const power of [0, 1]) {
          const label = [w.id, b.name, speed, direction, power].join(' / ')
          const run = land(rider(map, b, t, direction, speed), power, label)
          assert.ok(run.land.bridge === b || run.land.id === (direction === 1 ? b.b : b.a), label)
        }
      }
    }
  })

  test(w.id + ' jumps across the bridge-to-shore seam settle on the expected bank', () => {
    for (const map of [open, route, w.map]) {
      if (!map.bridges.length) continue
      const b = steepest(map)
      for (const direction of [-1, 1]) {
        const near = 3 / length(b)
        const t = direction === 1 ? 1 - near : near
        const run = land(rider(map, b, t, direction, 5), 0, w.id + ' / ' + b.name)
        assert.equal(run.land.id, direction === 1 ? b.b : b.a)
      }
    }
  })
}

test('standing on the steepest ramps agrees with the rendered slats away from decorative seams', () => {
  const material = new MeshBasicMaterial({ side: DoubleSide })
  for (const w of worlds.filter((w) => w.id !== 'home')) {
    const map = rangeOf(w).map
    const b = steepest(map)
    let mesh
    if (w.id === 'island') {
      mesh = roadMesh(b, material, map.bridges.indexOf(b))
      mesh.position.set(b.x1, b.y1, b.z1)
      mesh.rotation.y = Math.atan2(b.x1 - b.x2, b.z1 - b.z2)
    } else mesh = crossing(b, map.snow, { paint: material })
    mesh.updateMatrixWorld()
    for (const t of [0.213, 0.397, 0.603, 0.787]) {
      const x = b.x1 + t * (b.x2 - b.x1)
      const z = b.z1 + t * (b.z2 - b.z1)
      const ray = new Raycaster(new Vector3(x, Math.max(b.y1, b.y2) + 5, z), new Vector3(0, -1, 0))
      const top = ray.intersectObject(mesh)[0].point.y
      assert.ok(Math.abs(top - ground(x, z, map).y) < 0.08, w.id + ' ramp at ' + t)
    }
    mesh.geometry.dispose()
  }
  material.dispose()
})

test('leaving the deck sideways still falls into the lake instead of snapping back to the slope', () => {
  const map = rangeOf(worlds.find((w) => w.id === 'forest')).map
  const { run, input, events } = rider(map, steepest(map), 0.5, 1, SPRINT, true)
  run.press('jump')
  for (let i = 0; i < 3 / step && !run.fall; i++) run.tick(step, input)
  assert.equal(run.land, null)
  assert.equal(run.deaths, 1)
  assert.ok(events.includes('fail') && !events.includes('land'))
})

test('forest approach boards span both shoulders of each round bank without closing transfer gaps', () => {
  const map = destination(
    worlds.find((w) => w.id === 'forest'),
    true,
  ).map
  let checked = 0
  for (const b of map.bridges) {
    for (const [id, x, y, z, sign] of [
      [b.a, b.x1, b.y1, b.z1, -1],
      [b.b, b.x2, b.y2, b.z2, 1],
    ]) {
      const bank = map.islands.find((p) => p.id === id)
      const distance = Math.hypot(x - bank.x, z - bank.z)
      if (distance > bank.r) continue // transfer ledge
      // Derive the missing crescent from the actual bank radius. Do not
      // assume the length of the new boards when checking their coverage.
      const side = b.width / 2 - 0.6
      const gap = distance - Math.sqrt(bank.r ** 2 - side ** 2)
      if (gap <= 0) continue
      for (const offset of [-side, side]) {
        for (let i = 0; i <= 10; i++) {
          const d = (sign * gap * i) / 10
          const floor = ground(x + d * b.ux + offset * b.uz, z + d * b.uz - offset * b.ux, map)
          assert.ok(floor && floor.y >= y - 1e-6, id + ' shoulder gap')
        }
      }
      checked++
    }
  }
  assert.ok(checked > 100)
  for (const { p, q } of map.transfers) assert.equal(ground((p.x + q.x) / 2, (p.z + q.z) / 2, map), null)
})

test('a jump can land on a flat approach board outside the original ramp and the island', () => {
  const map = destination(
    worlds.find((w) => w.id === 'forest'),
    true,
  ).map
  const b = map.bridges[0]
  const bank = map.islands.find((p) => p.id === b.b)
  for (const offset of [-7, 7]) {
    const setup = rider(map, b, 1 - 3.9 / length(b), 1, 5)
    setup.run.x += offset * b.uz
    setup.run.z -= offset * b.ux
    const r = land(setup, 0, b.name + ' approach plank')
    assert.ok((r.x - b.x2) * b.ux + (r.z - b.z2) * b.uz > 0)
    assert.ok(Math.hypot(r.x - bank.x, r.z - bank.z) > bank.r)
    assert.ok(r.land.bridge === b)
    assert.equal(r.y, bank.y)
  }
})

test('approaching a tall bridge from beneath its edge never warps a falling rider onto the deck', () => {
  const map = rangeOf(worlds.find((w) => w.id === 'forest')).map
  const b = steepest(map)
  const { run, input, events } = rider(map, b, 0.5, 1, SPRINT, true)
  run.x -= (b.width / 2 + 0.2) * input.x
  run.z -= (b.width / 2 + 0.2) * input.z
  run.y -= 2
  run.air = true
  run.land = ground(run.x, run.z, map)
  assert.equal(run.land, null)
  for (let i = 0; i < 2 / step && !run.fall; i++) {
    run.tick(step, input)
    assert.equal(run.land, null)
  }
  assert.equal(run.deaths, 1)
  assert.ok(!events.includes('land'))
})

test('all open-map bridges support jumps at cruise and sprint in both directions', (t) => {
  let trials = 0,
    contacts = 0
  for (const w of worlds) {
    const { map } = rangeOf(w)
    for (const [i, b] of map.bridges.entries()) {
      if (b.apron) continue // each is the horizontal extension of an existing span
      for (const speed of [CRUISE, SPRINT])
        for (const dir of [-1, 1])
          for (const power of [0, 1]) {
            const msg = [w.id, i, speed, dir, power].join(' / ')
            const { run, input, events } = rider(map, b, dir === 1 ? 0.2 : 0.8, dir, speed)
            run.press('jump', power)
            assert.ok(run.air && !run.flight, msg)
            for (let j = 0; j < 360 && run.air; j++) {
              run.tick(step, input)
              const floor = ground(run.x, run.z, map)
              assert.ok(floor && run.y >= floor.y - 1e-6, msg + ' below the surface')
              assert.ok(!run.deaths && !run.fall, msg + ' fell above a bridge')
            }
            if (run.crash) {
              assert.equal(run.crash.kind, 'ring', msg)
              contacts++
            } else {
              assert.ok(events.includes('land') && !run.air, msg + ' did not land')
              assert.equal(run.y, run.land.y)
            }
            trials++
          }
    }
  }
  assert.ok(trials >= 1600)
  t.diagnostic(trials + ' jumps, ' + contacts + ' legitimate rim impacts')
})
