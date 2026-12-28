import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { PerspectiveCamera, Scene, Vector3 } from 'three'
import { Run, ground } from '../src/course.js'
import { worlds } from '../src/worlds.js'
import { destination } from '../src/journeys.js'
import { markers } from '../src/markers.js'
import { flagOffset, markerPose, detourChest } from '../src/scenery-bodies.js'
import { propAt } from '../src/prop-impact.js'
import { hitWood } from '../src/timber-collision.js'

const routes = worlds.map((w) => destination(w, true))
const mapFor = (id) => routes.find((w) => w.id === id).map

test('Rendered course posts and both flag poles block riders while the waypoint remains clear', () => {
  const kinds = new Set()
  for (const w of routes) {
    const { map } = w
    const scene = new Scene(),
      camera = new PerspectiveCamera(),
      r = new Run(() => {}, map)
    const update = markers(scene, w, null)
    r.started = true
    for (const [i, p] of map.route.entries()) {
      const flags = ['slalom', 'ice', 'snow'].includes(p.kind)
      if (!flags && !['lamp', 'post', 'beacon'].includes(p.kind)) continue
      kinds.add(p.kind)
      const pose = markerPose(map, i)
      const object = scene.children.find((o) => o.position.equals(new Vector3(pose.x, pose.y, pose.z)))
      assert.ok(object, p.kind)
      assert.ok(!propAt(r, p.x, p.y, p.z), p.kind)
      r.x = p.x
      r.z = p.z
      r.trip.next = i + 1
      update(r, camera, 0, false)
      assert.equal(object.visible, true, p.kind + ' during pursuit')
      const posts = flags ? object.children.filter((c) => Math.abs(c.position.x) === flagOffset) : [object]
      if (flags) assert.equal(posts.length, 4) // poles and their finials
      for (const post of posts) {
        const { x, y, z } = post.getWorldPosition(new Vector3())
        assert.ok(ground(x, z, map))
        assert.ok(propAt(r, x, y, z), p.kind)
      }
    }
  }
  assert.deepEqual([...kinds].sort(), ['beacon', 'ice', 'lamp', 'post', 'slalom', 'snow'])
})

test('Doorways stay open at floor height and have solid upper trim in both house modes', () => {
  for (const map of [worlds.find((w) => w.id === 'home').map, mapFor('home')]) {
    const r = new Run(() => {}, map)
    const doors =
      map.lintels ??
      map.islands.flatMap((room) =>
        (room.doors ?? []).map(([sx, sz]) => ({
          x: room.x + sx * (room.w / 2 - 0.51),
          z: room.z + sz * (room.d / 2 - 0.51),
          y: room.y + 10.86,
        })),
      )
    assert.ok(doors.length)
    for (const { x, y, z } of doors) {
      assert.ok(!propAt(r, x, ground(x, z, map).y, z))
      assert.ok(propAt(r, x, y - 2, z))
    }
  }
})

test('Detour chests and the stone arch crowns are solid and leave a navigable approach', () => {
  const map = mapFor('island'),
    r = new Run(() => {}, map)
  const treasure = map.islands.filter((p) => p.kind === 'detour' && p.trails)
  const arches = map.bridges.filter((b) => b.arch)
  assert.ok(treasure.length && arches.length)
  for (const land of treasure) {
    const chest = detourChest(land)
    assert.ok(propAt(r, land.x + chest.x, land.y, land.z + chest.z))
    assert.ok(!propAt(r, land.x, land.y, land.z))
  }
  for (const b of arches) {
    const x = (b.x1 + b.x2) / 2,
      z = (b.z1 + b.z2) / 2,
      y = (b.y1 + b.y2) / 2
    assert.ok(!propAt(r, x, y, z))
    assert.ok(propAt(r, x, y + 8, z))
  }
})

test('Forest rocks, mushrooms and crystals enter the spatial index before scenery is rendered', () => {
  const map = mapFor('forest'),
    r = new Run(() => {}, map)
  for (const owners of [map.nodes, map.bridges]) {
    const landmarks = owners.flatMap((owner) => owner.landmarks)
    assert.deepEqual([...new Set(landmarks.map((p) => p.type))].sort(), ['crystal', 'mushroom', 'rock'])
    for (const { x, y, z, type } of landmarks) assert.ok(hitWood(r.wood, x, y, z), type)
  }
})

test('Forest scenery leaves enough space to turn from one objective to the next', () => {
  const map = mapFor('forest')
  const r = new Run(() => {}, map)
  // A cockatiel following the arrow used to hit a mushroom after waypoint 26.
  assert.ok(!hitWood(r.wood, -201.31, 17, -580.04))
  // Return from the last firefly at the wetland while sprinting on a pancake.
  assert.ok(!hitWood(r.wood, -74.23, 12, -1196.15))
  for (const [i, point] of map.route.entries()) {
    if (!i) continue
    const prev = map.route[i - 1]
    const dx = point.x - prev.x,
      dz = point.z - prev.z
    const length = Math.hypot(dx, dz)
    for (const p of map.sceneryCapsules) {
      const along = ((p.x - prev.x) * dx + (p.z - prev.z) * dz) / length
      if (along < 0 || along > length) continue
      const side = ((p.x - prev.x) * dz - (p.z - prev.z) * dx) / length
      assert.ok(Math.abs(side) - p.r >= 4, 'insufficient space on approach to waypoint ' + i)
    }
  }
})
