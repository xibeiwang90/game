import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { birds } from '../src/roster.js'
import { worlds } from '../src/worlds.js'
import { rangeOf } from '../src/ranges.js'
import { destination } from '../src/journeys.js'
import { Run, ground } from '../src/course.js'
import { chest } from '../src/soar.js'
import { windGates } from '../src/sky-art.js'
import { hitRing, hoops } from '../src/ring-collision.js'
import { crashCheck } from '../src/timber-collision.js'

function rider(map) {
  const hits = []
  const run = new Run(
    (event, p) => {
      if (event === 'crash') hits.push(p)
    },
    map,
    { bird: 'hyacinth', food: 'seed' },
  )
  return { run, hits }
}
function sample(h, side, up, depth = 0) {
  if (h.dive) return { x: h.x + side, y: h.y + depth - chest, z: h.z - up }
  return { x: h.x + side * h.nz + depth * h.nx, y: h.y + up - chest, z: h.z - side * h.nx + depth * h.nz }
}
const hit = (r, p) => hitRing(r, p.x, p.y, p.z)?.hoop

for (const base of worlds) {
  const { map } = rangeOf(base)
  test(base.id + ' wind gate and secret window tubes stay solid all around their open centres', () => {
    const { run: r } = rider(map)
    r.press('fly')
    r.wing.age = 1
    for (const h of hoops(map).all) {
      assert.notEqual(hit(r, sample(h, 0, 0)), h)
      for (let i = 0; i < 18; i++) {
        const a = (i * Math.PI) / 9
        assert.equal(hit(r, sample(h, h.radius * Math.cos(a), h.radius * Math.sin(a))), h)
      }
      if (h.kind === 'wind') r.rings.add(h.index)
      else r.foundSecrets.add(h.id)
      assert.notEqual(hit(r, sample(h, h.radius, 0)), h, 'no invisible collision after collection')
    }
  })

  test(base.id + ' a high-speed off-centre flight strikes the rim and never awards a gate', () => {
    const { run: r, hits } = rider(map)
    r.press('fly')
    const h = hoops(map).wind[0]
    Object.assign(r, sample(h, h.radius, 0, 4), { vy: 0, vz: -32 })
    Object.assign(r.wing, { age: 1, lift: 0 })
    for (let j = 0; j < 30 && !hits.length; j++) r.tick(1 / 120, { z: -1, limit: 14 })
    assert.deepEqual(hits, ['ring'])
    assert.equal(r.rings.size, 0)
    assert.ok(r.z > h.z)
  })

  test(
    base.id +
      ' traversing the diameter, descending and approaching backwards cannot tunnel through a wind rim',
    () => {
      const h = hoops(map).wind[0]
      for (const [source, destination] of [
        [
          [h.radius, 0, -2],
          [h.radius, 0, 2],
        ],
        [
          [0, h.radius + 3],
          [0, 0],
        ],
        [
          [h.radius + 2, 0],
          [0, 0],
        ],
        [
          [0, -h.radius - 2],
          [0, 0],
        ],
      ]) {
        const { run: r, hits } = rider(map)
        r.press('fly')
        r.wing.age = 1
        const previous = sample(h, ...source)
        Object.assign(r, sample(h, ...destination))
        assert.ok(crashCheck(r, ground, previous.x, previous.y, previous.z))
        assert.deepEqual(hits, ['ring'])
      }
    },
  )

  test(base.id + ' a centred sprint flies through the starter hoop at maximum speed', () => {
    const { run: r, hits } = rider(map)
    r.press('fly')
    for (let i = 0; i < 170 && !r.rings.size; i++) r.tick(1 / 120, { z: -1, limit: 14 })
    assert.deepEqual(hits, [])
    assert.ok(r.rings.has(0))
  })

  test(base.id + ' a marked long-route jump has a physical lower bar and an open airborne lane', () => {
    const route = destination(base, true)
    const { run: r } = rider(route.map)
    for (const [i, h] of hoops(route.map).jumps) {
      r.trip.next = i
      const p = route.map.route[i]
      assert.equal(hit(r, p), h)
      assert.notEqual(hit(r, { ...p, y: p.y + 2.48 }), h)
      assert.equal(hit(r, sample(h, -h.radius, 0)), h)
      r.trip.next++
      assert.notEqual(hit(r, p), h)
    }
  })
}

test('an unopened window with a horizontal dive axis stops a vertical miss but admits a centred dive', () => {
  const map = rangeOf(worlds[0]).map
  const h = hoops(map).all.find((q) => q.dive)
  for (const side of [0, h.radius]) {
    const { run: r, hits } = rider(map)
    r.press('fly')
    r.wing.age = 1
    const p = sample(h, side, 0, 3)
    Object.assign(r, sample(h, side, 0, -3))
    crashCheck(r, ground, p.x, p.y, p.z)
    assert.deepEqual(hits, side ? ['ring'] : [])
  }
})

test('the visible wind rim cannot turn away from its collision plane when a player circles behind', () => {
  const map = rangeOf(worlds[2]).map
  const scene = new Scene()
  const draw = windGates(scene, map)
  const { run: r } = rider(map)
  const gates = hoops(map).wind
  const h = gates[2]
  const mesh = scene.children.find((o) => o.position.x === h.x && o.position.z === h.z)
  assert.ok(mesh)
  for (const from of [
    [0, 0, 19],
    [17, 0, 0],
    [0, 0, -21],
  ]) {
    Object.assign(r, sample(h, ...from))
    draw(r, 0, true)
    assert.equal(mesh.rotation.y, h.angle)
    assert.equal(mesh.children[0].geometry.parameters.radius, h.radius)
    assert.equal(mesh.children[0].geometry.parameters.tube, h.tube)
  }
  draw.dispose()
})

test('all birds have room to climb through the first gate from a running take-off', () => {
  for (const base of worlds) {
    const { map } = rangeOf(base)
    const drive = { z: -1, limit: 14 }
    for (const bird of Object.keys(birds)) {
      const r = new Run(() => {}, map, { bird, food: 'seed' })
      for (let i = 0; i < 100 && r.z > -1.9; i++) r.tick(1 / 120, drive)
      r.press('fly')
      for (let i = 0; i < 180 && !r.rings.size; i++) r.tick(1 / 120, drive)
      assert.ok(r.rings.has(0), base.id + ' ' + bird)
    }
  }
})
