import assert from 'node:assert/strict'
import test from 'node:test'
import { Line3, Vector3 } from 'three'
import { forestMap } from '../src/forest.js'
import { wildMap } from '../src/wilds.js'
import { forestLimbs } from '../src/limbs.js'
import { createProps } from '../src/obstacles.js'
import { ground, Run, CRUISE, SPRINT } from '../src/course.js'
import { birds, foods } from '../src/roster.js'
import { hitWood, woodIndex } from '../src/timber-collision.js'

const props = createProps(true)

for (const [name, map] of [
  ['clearing', forestMap],
  ['journey', wildMap],
]) {
  test(name + ': the visible bark and collision paths agree at every crossing', () => {
    const parts = forestLimbs(map)
    assert.ok(parts.length)
    for (const o of map.obstacles) {
      const gate = o.kind === 'gate'
      const group = props[o.kind](o)
      // Same transforms as the renderer, including non-axial forest turns.
      group.position.set(o.x, o.y, o.z)
      group.rotation.y = o.angle
      group.scale.z = o.scale
      group.updateMatrixWorld()
      const capsules = parts
        .filter((p) => p.obstacle === o)
        .map((p) => ({
          ...p,
          axis: new Line3(new Vector3(p.ax, p.ay, p.az), new Vector3(p.bx, p.by, p.bz)),
        }))
      const crossing = capsules.filter((p) => p.kind === o.kind)
      assert.ok(crossing.length)
      assert.equal(
        capsules.some((p) => p.kind === 'trunk'),
        gate,
      )
      if (gate) {
        const foot = capsules.find((p) => p.kind === 'trunk')
        const hit = hitWood(woodIndex(map), foot.ax, o.y, foot.az, 2.77)
        assert.equal(hit?.kind, 'trunk', 'a roll cannot pass through the supporting tree')
      }
      const positions = group.children[0].geometry.attributes.position
      const point = new Vector3(),
        closest = new Vector3()
      const heights = []
      let samples = 0
      for (let i = 0; i < positions.count; i++) {
        point.fromBufferAttribute(positions, i)
        const central = Math.abs(point.z * o.scale) < 0.7
        if (central) heights.push(point.y)
        // Sample the underside, jump surface and trunk. Leaves stay soft.
        const trunk = gate && point.y > 0.65 && point.y < 2.55
        if (!trunk && !(central && (gate ? point.y < 3.06 : point.y > 0.1))) continue
        point.applyMatrix4(group.matrixWorld)
        const gap = Math.min(
          ...capsules.map(
            ({ axis, r }) => axis.closestPointToPoint(point, true, closest).distanceTo(point) - r,
          ),
        )
        assert.ok(Math.abs(gap) < 0.085, o.kind + ' bark offset ' + gap)
        samples++
      }
      assert.ok(samples > 60)
      if (gate) {
        const bottom = Math.min(...heights)
        const contact = Math.min(...crossing.map((p) => Math.min(p.ay, p.by) - p.r)) - o.y
        assert.ok(bottom > 2.8 && bottom < 2.95, 'a roll fits but a standing bird cannot')
        assert.ok(Math.abs(bottom - contact) < 0.05)
      } else {
        const top = group.children[0].geometry.boundingBox.max.y
        const contact = Math.max(...crossing.map((p) => Math.max(p.ay, p.by) + p.r)) - o.y
        assert.ok(top > 0.9 && top < 1.05, 'jump clears wraps, leaf tips and cut twig')
        assert.ok(Math.abs(top - contact) < 0.05)
      }
    }
  })

  test(name + ': cross both ways on every mount, or crash if the rider misses the cue', () => {
    // Keep terrain and all collision volumes. Suppress story events so every
    // combination gets the same straight approach from 2.8 metres away.
    const course = { ...map, route: null }
    for (const o of map.obstacles) {
      for (const side of [-1, 1]) {
        const x = Math.cos(o.angle) * side,
          z = -Math.sin(o.angle) * side
        const distance = (r) => (r.x - o.x) * x + (r.z - o.z) * z
        function cross(bird, food, limit, act) {
          const speed = limit
          const r = new Run(() => {}, course, { bird, food })
          Object.assign(r, {
            x: o.x - x * 2.8,
            y: o.y,
            z: o.z - z * 2.8,
            lastFloor: o.y,
            vx: x * speed,
            vz: z * speed,
            speed,
            heading: Math.atan2(x, -z),
          })
          r.land = ground(r.x, r.z, course)
          if (act) r.press(o.kind === 'gate' ? 'roll' : 'jump')
          for (let i = 0; i < 120 && !r.crash && distance(r) < 1.6; i++) r.tick(1 / 120, { x, z, limit })
          const label = [bird, food, limit, o.kind, o.x, o.z, side].join(' ')
          if (act) assert.ok(!r.crash && distance(r) >= 1.6, label)
          else assert.equal(r.crash?.kind, o.kind, label)
        }
        for (const bird of Object.keys(birds)) {
          for (const food of Object.keys(foods)) {
            for (const limit of [CRUISE, SPRINT]) {
              cross(bird, food, limit, true)
              cross(bird, food, limit, false)
            }
          }
        }
      }
    }
  })
}

test('other worlds leave room for a 2.77 m tucked rider and keep their original log size', () => {
  const common = createProps()
  const pos = common.gate().children[0].geometry.attributes.position
  let bottom = Infinity
  for (let i = 0; i < pos.count; i++) {
    if (Math.abs(pos.getZ(i)) < 0.8) bottom = Math.min(bottom, pos.getY(i))
  }
  assert.ok(Math.abs(bottom - 2.9) < 0.001)
  assert.ok(Math.abs(common.log().children[0].geometry.boundingBox.max.y - 1.25) < 0.01)
  assert.deepEqual(forestLimbs({ obstacles: [{ kind: 'finish' }] }), [])
})
