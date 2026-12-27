import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { forestMap } from '../src/forest.js'
import { wildMap } from '../src/wilds.js'
import { Brush } from '../src/forest-woodland.js'
import { drawOak, forestOcclusion } from '../src/forest-timber.js'
import { walkwayTrees, clearingTrees } from '../src/wilds-timber.js'
import { ground } from '../src/course.js'
import { woodIndex, hitWood } from '../src/timber-collision.js'

// Sample the actual vertex rings, including the bark ridges, with foliage removed.
class Bark extends Brush {
  ball() {}
  branch(a, b, r, s, ...rest) {
    if (Math.max(r, s) >= 0.08) super.branch(a, b, r, s, ...rest)
  }
}

function nearWood(map) {
  const cells = new Map()
  for (const o of map.trees) {
    const x = o.x ?? o.ax,
      z = o.z ?? o.az,
      b = o.bx ?? x,
      d = o.bz ?? z
    for (
      let i = Math.floor((Math.min(x, b) - o.r - 1) / 8);
      i <= Math.floor((Math.max(x, b) + o.r + 1) / 8);
      i++
    )
      for (
        let j = Math.floor((Math.min(z, d) - o.r - 1) / 8);
        j <= Math.floor((Math.max(z, d) + o.r + 1) / 8);
        j++
      ) {
        const key = i * 256 + j
        if (!cells.has(key)) cells.set(key, [])
        cells.get(key).push(o)
      }
  }
  return (x, z) => cells.get(Math.floor(x / 8) * 256 + Math.floor(z / 8)) ?? []
}

function separation(o, x, y, z) {
  if ('h' in o) {
    const side = Math.max(0, Math.hypot(o.x - x, o.z - z) - o.r)
    return Math.hypot(side, Math.max(0, o.y - y, y - o.y - o.h))
  }
  const dx = o.bx - o.ax,
    dy = o.by - o.ay,
    dz = o.bz - o.az
  const a = x - o.ax,
    b = y - o.ay,
    c = z - o.az
  const t = Math.max(0, Math.min(1, (dx * a + dy * b + dz * c) / (dx * dx + dy * dy + dz * dz)))
  return Math.max(0, Math.hypot(a - t * dx, b - t * dy, c - t * dz) - o.r)
}

const bark = [0, 1, 2, 3].map((v) => {
  const b = new Bark()
  drawOak(v, b)
  return b.pos
})
for (const [name, map] of [
  ['woodland', forestMap],
  ['valley', wildMap],
]) {
  test(name + ' has solid, correctly transformed trunks, roots and branches before rendering', () => {
    const nearby = nearWood(map)
    assert.ok(map.trees.length > 0)
    for (const o of map.trees) {
      assert.ok(Object.values(o).every(Number.isFinite))
      assert.ok(o.r > 0)
      if ('h' in o) assert.ok(o.h > 0)
      else assert.ok(Math.hypot(o.ax - o.bx, o.ay - o.by, o.az - o.bz) > 0)
    }
    let most = 0,
      problem
    function check(x, y, z) {
      let min = Infinity
      for (const o of nearby(x, z)) {
        min = Math.min(min, separation(o, x, y, z))
        if (min === 0) break
      }
      if (min > most) {
        most = min
        problem = { x, y, z, most }
      }
    }
    function tree({ x, y, z, angle, s, variant }) {
      const mat = new T.Matrix4()
        .makeRotationY(angle)
        .scale(new T.Vector3(s, s, s))
        .setPosition(x, y, z)
      const pt = new T.Vector3(),
        data = bark[variant]
      for (let i = 0; i < data.length; i += 3) {
        pt.fromArray(data, i).applyMatrix4(mat)
        check(pt.x, pt.y, pt.z)
      }
    }
    for (const p of map.palms) tree({ ...p, s: p.s / 2.79, variant: p.v })
    if (map === wildMap) {
      const b = new Bark()
      for (const n of map.nodes) clearingTrees(n, b, tree)
      for (const e of map.bridges) walkwayTrees(map, e, b, tree)
      for (let i = 0; i < b.pos.length; i += 3) check(b.pos[i], b.pos[i + 1], b.pos[i + 2])
    }
    assert.ok(most < 0.17, JSON.stringify(problem))
  })
  test(name + ' painted paths, including shortcuts, keep a full rider clear of wood', () => {
    const nearby = nearWood(map)
    for (const { points } of map.paths) {
      for (let i = 1; i < points.length; i++) {
        const [a, b] = points[i - 1],
          [c, d] = points[i]
        const n = Math.ceil(Math.hypot(c - a, d - b) * 4)
        for (let j = 0; j <= n; j++) {
          const x = a + ((c - a) * j) / n,
            z = b + ((d - b) * j) / n
          const floor = ground(x, z, map)
          if (!floor) continue
          for (const o of nearby(x, z))
            for (let y = 0.15; y < 3.75; y += 0.46) {
              if (separation(o, x, floor.y + y, z) < 1)
                assert.fail(name + ' path obstruction at ' + [x, floor.y + y, z])
            }
        }
      }
    }
  })
}

test('long forest gates and logs sit before the bend, facing the approach', () => {
  assert.ok(forestMap.obstacles.every((o) => o.forest))
  const route = wildMap.route
  let count = 0
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1],
      b = route[i]
    if (!['jump', 'duck'].includes(b.kind)) continue
    const o = wildMap.obstacles[count++]
    assert.equal(o.forest, true)
    assert.equal(o.kind, b.kind === 'jump' ? 'log' : 'gate')
    const length = Math.hypot(b.x - a.x, b.z - a.z)
    assert.ok(Math.abs(o.x - b.x + (1.55 * (b.x - a.x)) / length) < 1e-7)
    assert.ok(Math.abs(o.z - b.z + (1.55 * (b.z - a.z)) / length) < 1e-7)
    assert.ok(Math.abs(Math.cos(o.angle) - (b.x - a.x) / length) < 1e-7)
    assert.ok(Math.abs(Math.sin(o.angle) + (b.z - a.z) / length) < 1e-7)
  }
  assert.equal(count, wildMap.obstacles.length)
})

test('orbit occlusion follows the camera while preserving wood beyond the rider', () => {
  const mask = forestOcclusion(),
    camera = new T.PerspectiveCamera()
  const shader = { uniforms: {}, fragmentShader: '#include <clipping_planes_fragment>' }
  mask.material.onBeforeCompile(shader)
  const { parrotView, towardLens } = shader.uniforms
  for (const dx of [-1, 1]) {
    camera.position.set(10 * dx, 7, -5)
    camera.lookAt(0, 1.82, -5)
    mask.update(camera, { x: 0, y: 0, z: -5 })
    const at = (x) =>
      new T.Vector3(x, 3, -5)
        .applyMatrix4(camera.matrixWorldInverse)
        .sub(parrotView.value)
        .dot(towardLens.value)
    assert.ok(at(dx * 4) > 3.99)
    assert.ok(at(-dx * 2) < -1.99)
  }
})

test('raised boughs let a grounded bird through but stop a jump', () => {
  for (const [map, x, z] of [
    [wildMap, 6.5, 2.3],
    [forestMap, -4.2, -5.3],
  ]) {
    const index = woodIndex(map)
    assert.equal(hitWood(index, x, 0, z), null)
    const contact = hitWood(index, x, 2.34, z)
    assert.ok(contact && contact.by > contact.ay && contact.ay > 4)
  }
})

test('the starting trees and the first long walkway have physical bark', () => {
  for (const [map, x, z] of [
    [wildMap, 9.6, 2.8],
    [wildMap, 11.77, -47.15],
    [forestMap, -5.45, -3],
  ]) {
    const contact = hitWood(woodIndex(map), x, ground(x, z, map).y, z)
    assert.ok(contact && contact.h > 0)
  }
})
