import test from 'node:test'
import assert from 'node:assert/strict'
import { MeshBasicMaterial, Vector3 } from 'three'
import { worlds } from '../src/worlds.js'
import { Run, ground } from '../src/course.js'
import { woodIndex, hitWood } from '../src/timber-collision.js'
import { rangeOf } from '../src/ranges.js'
import { openRails, reefRails, reefFlags, festoonRails } from '../src/open-rails.js'
import { crossing } from '../src/open-grove-world.js'
import { roadMesh } from '../src/voyage-land.js'
import { paintProp } from '../src/voyage-art.js'

const maps = Object.fromEntries(worlds.map((w) => [w.id, rangeOf(w).map]))
const material = new MeshBasicMaterial()

// Check against the real transformed model tops, not a second copy of
// the bridge spacing formula. Sphere caps have vertices at their poles.
function checkTops(mesh, segments) {
  assert.ok(segments.length > 0)
  mesh.updateMatrixWorld()
  const vertices = mesh.geometry.getAttribute('position')
  const p = new Vector3()
  const unmatched = new Set(segments)
  for (let i = 0; i < vertices.count && unmatched.size; i++) {
    p.fromBufferAttribute(vertices, i).applyMatrix4(mesh.matrixWorld)
    for (const s of unmatched) {
      if (
        Math.abs(p.x - s.x2) < 0.0001 &&
        Math.abs(p.y - s.y2 - s.r) < 0.0001 &&
        Math.abs(p.z - s.z2) < 0.0001
      )
        unmatched.delete(s)
    }
  }
  assert.equal(unmatched.size, 0)
  mesh.geometry.dispose()
}

test('Open bridge collision ends at the painted cap on real sloping decks', () => {
  for (const map of [maps.forest, maps.snow]) {
    const b = map.bridges.find((b) => !b.apron && !b.wide && b.y1 !== b.y2)
    checkTops(
      crossing(b, map.snow, { paint: material }),
      openRails({ open: true, bridges: [b], islands: [] }),
    )
  }
  for (const type of ['planks', 'tile']) {
    const b = maps.island.bridges.find((b) => b.type === type && b.y1 !== b.y2)
    const mesh = roadMesh(b, material, 0)
    mesh.position.set(b.x1, b.y1, b.z1)
    mesh.rotation.y = Math.atan2(b.x1 - b.x2, b.z1 - b.z2)
    checkTops(mesh, reefRails(b))
  }
})

test('Open paths with curbs, grass, ice or no posts have no invisible bars', () => {
  assert.deepEqual(openRails(maps.home), [])
  for (const m of [maps.forest, maps.snow, maps.island]) {
    const bridges = m.bridges.filter(
      (b) => b.apron || b.wide || ['sand', 'coral', 'rock', 'grass'].includes(b.type),
    )
    assert.ok(bridges.length)
    assert.deepEqual(openRails({ open: true, bridges, islands: [] }), [])
    const posts = openRails(m)
    const grid = woodIndex(m)
    assert.ok(posts.length)
    for (const p of posts) {
      assert.equal(p.x1, p.x2)
      assert.equal(p.z1, p.z2)
      assert.ok(p.y1 < p.y2 && p.r > 0)
      assert.equal(hitWood(grid, p.x1, p.y1 - p.r, p.z1)?.kind, 'rail')
      assert.ok(m.seeds.every((s) => Math.hypot(s.x - p.x1, s.z - p.z1) > p.r + 0.68))
    }
  }
})

function rider(map, p, nx, nz) {
  const r = new Run(undefined, map)
  r.x = p.x1 - 3 * nx
  r.z = p.z1 - 3 * nz
  r.heading = Math.atan2(nx, -nz)
  r.land = ground(r.x, r.z, map)
  r.y = r.lastFloor = r.land.y
  return r
}

test('Side impacts and roll impacts remount safely on each bridge while flight clears the posts', () => {
  for (const [map, filter] of [
    [maps.forest, (b) => b.wide === false],
    [maps.snow, (b) => b.wide === false],
    [maps.island, (b) => b.type === 'planks'],
    [maps.island, (b) => b.type === 'tile'],
  ]) {
    const b = map.bridges.find((b) => filter(b) && b.y1 !== b.y2)
    const posts = openRails({ open: true, bridges: [b], islands: [] })
    const post = posts[0],
      other = posts[1]
    const width = Math.hypot(post.x1 - other.x1, post.z1 - other.z1)
    const x = (post.x1 - other.x1) / width,
      z = (post.z1 - other.z1) / width
    for (const mode of ['sprint', 'roll', 'fly']) {
      const r = rider(map, post, x, z)
      if (mode === 'roll') r.press('roll')
      if (mode === 'fly') {
        r.press('fly')
        for (let i = 0; i < 150; i++) r.tick(1 / 120)
      }
      for (let i = 0; i < 80 && !r.crash; i++) r.tick(1 / 120, { x, z, limit: 14 })
      if (mode === 'fly') {
        assert.ok(r.wing && !r.crash)
        assert.ok((r.x - post.x1) * x + (r.z - post.z1) * z > 0)
      } else {
        assert.equal(r.crash?.kind, 'rail')
        for (let i = 0; i < 240; i++) r.tick(1 / 120)
        assert.ok(!r.crash && !r.fall && r.land)
        assert.equal(r.ride.spills, 1)
        assert.ok(!hitWood(r.wood, r.x, r.y, r.z))
      }
    }
  }
})

test('A flagpole blocks a low flight but leaves the air above its cap free', () => {
  const land = maps.island.islands[0]
  const [pole] = festoonRails(
    ...reefFlags(
      land.dress.find((p) => p.key === 'tower'),
      land.y,
    ),
  )
  for (const high of [false, true]) {
    const r = rider(maps.island, pole, 1, 0)
    r.press('fly')
    for (let i = 0; i < 145; i++) r.tick(1 / 120, { ascend: high })
    for (let i = 0; i < 150 && !r.crash && r.x < pole.x1 + 0.13; i++)
      r.tick(1 / 120, { x: 1, z: 0, limit: 3.1 })
    if (high) assert.ok(!r.crash && r.x > pole.x1)
    else assert.equal(r.crash?.kind, 'rail')
    for (let i = 0; i < 240; i++) r.tick(1 / 120)
    assert.equal(r.ride.spills, high ? 0 : 1)
    assert.ok(!r.crash && !r.fall && r.land)
  }
})

test('Reef flagpoles match scaled scenery and leave the secret window clear', () => {
  const land = maps.island.islands[0]
  const [x, y, z, s, a] = reefFlags(
    land.dress.find((p) => p.key === 'tower'),
    land.y,
  )
  const mesh = paintProp('festoon', 0, material)
  mesh.position.set(x, y, z)
  mesh.scale.setScalar(s)
  mesh.rotation.y = a
  const poles = festoonRails(x, y, z, s, a)
  checkTops(
    mesh,
    poles.filter((p) => p.y2 - p.y1 > 2),
  )
  const gate = maps.island.secrets.find((s) => s.id === 'island-compass')
  for (const p of poles) assert.ok(Math.abs(gate.z - p.z1) > p.r + 0.68)
})
