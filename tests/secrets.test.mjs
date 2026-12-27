import assert from 'node:assert/strict'
import test from 'node:test'
import { PerspectiveCamera, Scene } from 'three'
import { Run, ground } from '../src/course.js'
import { rangeOf } from '../src/ranges.js'
import { makeSecretArt } from '../src/secret-art.js'
import { nearSecretHint, secretCatalog } from '../src/secrets.js'
import { worlds } from '../src/worlds.js'

const maps = Object.fromEntries(worlds.map((w) => [w.id, rangeOf(w).map]))
const advance = (r, seconds, input = {}) => {
  for (let n = 0; n < Math.round(seconds * 120); n++) r.tick(1 / 120, input)
}

test('Each world has distinct, named treasures on genuine terrain', () => {
  const ids = new Set()
  for (const [world, map] of Object.entries(maps)) {
    assert.deepEqual(new Set(map.secrets.map((s) => s.kind)), new Set(['jump', 'roll', 'fly']))
    for (const p of map.secrets) {
      assert.ok(!ids.has(p.id), p.id)
      ids.add(p.id)
      assert.equal(p.world, world)
      assert.equal(ground(p.x, p.z, map)?.name, p.zone)
      assert.ok(p.clue.includes(p.zone) && p.points > 0)
    }
  }
  assert.deepEqual(ids, new Set(secretCatalog.map((p) => p.id)))
  assert.equal(ids.size, secretCatalog.length)
})

test('The first living room prize is reachable directly from spawn and cannot be farmed', () => {
  const found = []
  const r = new Run(
    (e, p) => {
      if (e === 'secret') found.push(p.id)
    },
    maps.home,
    { bird: 'lorikeet', food: 'pancake' },
  )
  advance(r, 1.23, { x: -1, z: 0, side: -1, limit: 8 })
  advance(r, 0.35)
  assert.match(nearSecretHint(r), /紫印/)
  r.press('jump')
  advance(r, 1.25)
  assert.equal(found.length, 0)
  for (let i = 0; i < 2; i++) {
    r.beginJump()
    advance(r, 0.85)
    r.releaseJump()
    advance(r, 1.65)
  }
  assert.deepEqual(found, ['home-button'])
  assert.ok(!nearSecretHint(r).includes('紫印'))
})

// Approach each exit from both sides with actual controls, not synthetic
// hitbox contacts. Jump and dive challenges start from the marked floor.
for (const [id, map] of Object.entries(maps)) {
  test(id + ' treasures can be won and exited safely with movement, roll, jump and flight', () => {
    for (const p of map.secrets) {
      for (const direction of p.kind === 'jump' || p.dive ? [1] : [1, -1]) {
        const awards = []
        const r = new Run(
          (e, item) => {
            assert.ok(!['spill', 'crash', 'fail'].includes(e), p.id + ' ' + e)
            if (e === 'secret') awards.push(item.id)
          },
          map,
          { bird: direction > 0 ? 'lorikeet' : 'macaw', food: 'seed' },
        )
        const dx = (p.nx ?? 0) * direction,
          dz = (p.nz ?? 0) * direction
        const distance = p.kind === 'roll' ? 2.45 : p.dive ? 0 : 10
        r.x = p.x - distance * dx
        r.z = p.z - distance * dz
        r.land = ground(r.x, r.z, map)
        r.y = r.lastFloor = r.land.y
        r.heading = Math.atan2(dx, -dz)
        const drive = { x: dx, z: dz, limit: 8 }
        if (p.kind === 'roll') {
          r.press('roll')
          advance(r, 0.68, drive)
        } else if (p.kind === 'jump') {
          r.beginJump()
          advance(r, 0.85)
          r.releaseJump()
          advance(r, 1.7)
        } else {
          r.press('fly')
          advance(r, 1.5)
          if (p.dive) {
            advance(r, 0.8, { ascend: true })
            advance(r, 0.2)
            assert.equal(awards.length, 0, 'climbing through the wreath must not count')
            advance(r, 1, { descend: true })
          } else advance(r, 1.45, drive)
        }
        assert.deepEqual(awards, [p.id])
        assert.ok(r.foundSecrets.has(p.id))
      }
    }
  })
}

test('Taking off inside a window and hovering does not count as passing through', () => {
  const r = new Run(undefined, maps.home)
  const p = maps.home.secrets.find((o) => o.id === 'home-watch')
  r.x = p.x
  r.z = p.z
  r.press('fly')
  advance(r, 2)
  assert.ok(r.wing)
  assert.equal(r.foundSecrets.size, 0)
})

test('Secret models stay hidden until nearby, clear the camera and disappear once claimed', () => {
  const scene = new Scene(),
    r = new Run(undefined, maps.home)
  const art = makeSecretArt(scene, maps.home)
  art.update(r, 0, false)
  assert.ok(scene.children.every((o) => !o.visible))
  art.update(r, 1, true)
  const prize = scene.getObjectByName('Treasure home-button')
  assert.ok(prize.visible)
  assert.ok(!scene.getObjectByName('Treasure home-wish').visible)
  const camera = new PerspectiveCamera()
  const reward = prize.children.find((o) => o.isGroup)
  camera.position.set(-18, 8.99, 2.8)
  art.update(r, 1.1, true, camera)
  assert.ok(!reward.visible)
  camera.position.set(12, 8.99, 2.8)
  art.update(r, 1.2, true, camera)
  assert.ok(reward.visible)
  r.foundSecrets.add('home-button')
  art.update(r, 2, true)
  assert.ok(!prize.visible)
})
