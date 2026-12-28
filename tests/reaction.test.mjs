import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { reaction, lift, moveRider } from '../src/reaction.js'
import { leanRide } from '../src/hunters.js'
import { KNOCKOUT } from '../src/vitals.js'

const crash = (kind, age, side = 1) => ({ crash: { kind, age, side }, y: 0 })
const spill = (reason, age) => ({ ride: { down: { reason, age, side: 1 }, lean: 0.72 }, y: 0 })
const final = (cause, deadAge = KNOCKOUT) => ({ out: true, deadAge, hurtTime: 0, cause })
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' vs ' + b)

test('a critter hit is brief, leaves movement and camera free and never unseats the bird', () => {
  assert.equal(reaction({}), null)
  for (const cause of ['mouse', 'ants', 'crab', 'hare']) {
    const vitals = { cause, hurtTime: 0.15 }
    const pose = reaction({ vitals })
    assert.ok(pose.nod > 0 && pose.blink > 0 && pose.wing > 0)
    assert.equal(pose.weight + pose.focus + Math.abs(pose.slide), 0)
    vitals.hurtTime = 0.52
    assert.equal(reaction({ vitals }), null)
  }
})

test('low branches tuck, front impacts recoil, rails and loss of balance tip sideways', () => {
  assert.ok(reaction(crash('gate', 0.23)).pitch < 0)
  assert.ok(reaction(crash('building', 0.23)).pitch > 0)
  assert.ok(reaction(crash('rail', 0.5)).roll > 2 * reaction(crash('building', 0.5)).roll)
  assert.ok(reaction(spill('balance', 0.43)).wing > 0)
  assert.ok(reaction(spill('balance', 0.43)).roll < reaction(crash('rail', 0.43)).roll)
})

test('the grip and rider ascend together, and the camera ignores the rebound', () => {
  for (const reason of ['hand', 'tentacle']) {
    for (const t of [0, 0.12, 0.22, 0.39, 0.47]) {
      const pose = reaction(spill(reason, t))
      near(pose.height, lift(t))
      near(pose.bounce, lift(t))
      near(pose.slide, 0)
    }
  }
  const p = reaction(crash('trunk', 0.49)),
    b = reaction(crash('trunk', 0.58))
  assert.ok(b.height > p.height)
  near(b.focus, p.focus)
})

test('real Three.js transforms separate bird and mount on either side, then return without stale tilt', () => {
  for (const wheel of [false, true])
    for (const side of [-1, 1]) {
      const r = { ...spill('balance', 0.84), heading: Math.PI / 2 }
      r.ride.down.side = side
      const before = structuredClone(r)
      const rig = () => ({
        root: new T.Group(),
        pivot: new T.Group(),
        seed: new T.Group(),
        feet: new T.Group(),
        axis: new T.Vector3(),
        roll: new T.Quaternion(),
      })
      const frame = () => {
        const objects = rig(),
          p = reaction(r)
        leanRide(r, objects.root, objects.seed, objects.feet, wheel, p.weight)
        moveRider(r, p, objects, wheel)
        return objects
      }
      const { root, seed, feet } = frame()
      assert.equal(feet.visible, false)
      assert.ok(root.position.z * side > 0.4)
      assert.ok(seed.position.z * side < -1)
      near(root.position.x, 0)
      near(seed.quaternion.length(), 1)
      assert.deepEqual(r, before)
      r.ride.down.age = 1.65
      const end = frame()
      for (const o of [end.root, end.pivot, end.seed]) {
        near(o.position.length(), 0)
        near(o.quaternion.w, 1)
        near(o.scale.y, 1)
      }
    }
})

test('zero stars advance a frozen impact into a held slump, even in mid-air or water', () => {
  for (const r of [crash('rail', 0), spill('hand', 0), { y: 3, land: { y: 0 } }]) {
    r.vitals = final(r.crash?.kind ?? r.ride?.down.reason ?? 'mouse')
    const p = reaction(r)
    near(p.blink, 1)
    assert.ok(r.y + p.height < -0.9 && Math.abs(p.slide) > 1)
    r.vitals.deadAge += 1
    assert.deepEqual(reaction(r), p)
  }
  const r = { y: -5.1, fall: 0.001, vitals: final('fall') }
  near(r.y + reaction(r).height, -3.24)
})

test('reduced motion attenuates the impulse without skipping the fall', () => {
  const hit = crash('rail', 0.29)
  const pose = reaction(hit),
    reduced = reaction(hit, true)
  assert.ok(reduced.wing < pose.wing && reduced.roll < pose.roll)
  assert.ok(reaction(crash('rail', 0.63), true).height < -0.9)
})

test('a fatal impact visibly clears the wall without moving the saved simulation', () => {
  const r = {
    x: 0,
    y: 0,
    z: 0,
    heading: 0,
    vitals: final('building'),
    crash: { kind: 'building', age: 0, side: 1, end: { x: 0, y: 0, z: 3.34 } },
  }
  const rider = {
    root: new T.Group(),
    pivot: new T.Group(),
    seed: new T.Group(),
    feet: new T.Group(),
    axis: new T.Vector3(),
    roll: new T.Quaternion(),
  }
  moveRider(r, reaction(r), rider, false)
  near(rider.root.position.z, 1.4)
  near(rider.seed.position.z, 1.4)
  near(r.z, 0)
})
