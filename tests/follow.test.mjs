import assert from 'node:assert/strict'
import test from 'node:test'
import { PerspectiveCamera, Vector3 } from 'three'
import { FollowLook, chaseAngle, chasePitch } from '../src/chase.js'
import { Run, SPRINT, ground } from '../src/course.js'
import { wildMap } from '../src/wilds.js'
import { forestMap } from '../src/forest.js'
import { crashCheck, hitWood, woodIndex } from '../src/timber-collision.js'

const dt = 1 / 120
const close = (x, y) => assert.ok(Math.abs(x - y) < 1e-6, `${x} != ${y}`)

test('the camera eases round each held left or right turn once, through the angle seam', () => {
  for (const sign of [-1, 1])
    for (const forward of [0, 1]) {
      const c = new FollowLook()
      const yaw = sign * 3.04
      c.align(yaw)
      const end = yaw + Math.atan2(sign, forward)
      for (let i = 0; i < 420; i++) {
        const before = c.yaw
        close(c.drive(dt, sign, forward, true), yaw)
        assert.ok((c.yaw - before) * sign >= -1e-8 && Math.abs(c.yaw - before) <= 3 * dt + 1e-8)
      }
      close(c.yaw, end)
      for (const next of [1, 0, -1]) close(c.drive(dt, 0, next, true), end)
      close(c.yaw, end)
    }
})

test('a short turn changes course a little and manual orbit takes priority', () => {
  const c = new FollowLook()
  for (let i = 0; i < 6; i++) c.drive(dt, -1, 1, true)
  assert.ok(c.yaw > -0.2 && c.yaw < 0)
  const held = c.yaw
  for (let i = 0; i < 180; i++) close(c.drive(dt, 0, 1, true), held)
  c.orbit(0.5, 0.24)
  for (let i = 0; i < 40; i++) close(c.drive(dt, 1, 0, true), held + 0.5)
  for (let i = 0; i < 180; i++) close(c.drive(dt, 1, 0, false), held + 0.5)
  close(c.pitch, chasePitch + 0.24)
  c.align(1.6)
  close(c.pitch, chasePitch)
  close(c.drive(dt, 0, 1, true), 1.6)
})

test('centred on the body during a turn, a jump or a roll even with pitch and bank', () => {
  for (const aspect of [16 / 9, 390 / 844])
    for (const pitch of [0.16, chasePitch, 1.23]) {
      const camera = new PerspectiveCamera(57, aspect, 0.1, 300)
      for (const yaw of [-3.27, -0.74, 0, 1.55, 3.1])
        for (const lift of [0, -0.31, 1, 3.2]) {
          const target = new Vector3(28, 10 + lift, -112)
          const back = 11 * Math.cos(pitch)
          const eye = 10 + 11 * Math.sin(pitch)
          camera.position.set(target.x - back * Math.sin(yaw), eye, target.z + back * Math.cos(yaw))
          camera.rotation.set(-chaseAngle(eye, target.y, back), -yaw, 0.03, 'YXZ')
          camera.updateMatrixWorld()
          const point = target.project(camera)
          close(point.x, 0)
          close(point.y, 0)
          assert.ok(point.z < 1)
        }
    }
})

test('a tree impact interrupts movement once, remounts on clear ground and keeps progress', () => {
  const events = []
  const r = new Run(
    (name) => events.push(name),
    { ...wildMap, region: 'forest' },
    { bird: 'macaw', food: 'seed', variant: 4971 },
  )
  r.party.push('pal')
  r.picked.add(9)
  const next = r.trip.next
  for (let i = 0; i < 150 && !r.crash; i++) r.tick(dt, { x: 1, z: 0, limit: SPRINT })
  assert.equal(r.crash?.kind, 'trunk')
  assert.ok(r.x < 9.6 && r.x > 3)
  assert.equal(r.speed, 0)
  const impact = r.x
  for (let i = 0; i < 65; i++) {
    r.press('jump')
    r.tick(dt, { x: 1 })
  }
  assert.equal(r.air, false)
  assert.ok(r.crash.tumble > 0.9 && r.x < impact)
  for (let i = 0; i < 180; i++) r.tick(dt)
  assert.equal(r.crash, null)
  assert.equal(r.ride.spills, 1)
  assert.equal(events.filter((e) => e === 'crash').length, 1)
  assert.equal(events.filter((e) => e === 'remount').length, 1)
  assert.equal(hitWood(r.wood, r.x, r.y, r.z), null)
  close(r.y, ground(r.x, r.z, r.map).y)
  assert.ok(r.picked.has(9))
  assert.deepEqual(r.party, ['pal'])
  assert.equal(r.trip.next, next)
  r.press('jump')
  assert.equal(r.air, true)
})

test('forest boughs leave headroom below them and prevent jumping or tunnelling through', () => {
  for (const [map, x, z] of [
    [wildMap, 6.5, 2.3],
    [forestMap, -4.2, -5.3],
  ]) {
    const grid = woodIndex(map)
    assert.equal(hitWood(grid, x, 0, z), null)
    assert.ok(hitWood(grid, x, 2.34, z))
  }
  const r = new Run(() => {}, wildMap, { bird: 'conure', food: 'seed' })
  r.x = 13.5
  r.vx = 16
  r.spin = 0.5
  assert.equal(crashCheck(r, ground, 5, 0, 2.8), true)
  assert.equal(r.crash.kind, 'trunk')
  close(r.x, 5)
})
