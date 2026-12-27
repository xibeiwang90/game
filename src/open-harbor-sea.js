import * as T from 'three'
import { ocean, tide } from './voyage-ocean.js'
import { surfaceMaterial, islandMesh, roadMesh, rand } from './voyage-land.js'
import { Craft, paintProp } from './voyage-art.js'
import { createGarden } from './garden.js'
import { reefFlags } from './open-rails.js'

const { sin, cos, hypot } = Math
// At a distance keep the coastline, trail colours and silhouettes. The near
// meshes add beach finds, painted shadows, flowers and individual pier boards.
const colors = {
  beach: [0xffd787, 0xa2d74c, 0xe39d59],
  coral: [0xffd6a0, 0xff9a86, 0xbd738d],
  arch: [0xd7c5a0, 0x7ba8a5, 0x407588],
  lava: [0xa17b74, 0x5e455f, 0x543550],
  falls: [0xf0c375, 0x7bce39, 0x58895b],
  plaza: [0xffca80, 0x5fcaaa, 0x4e7992],
  wreck: [0xf7c879, 0xb99c69, 0x79594b],
  sky: [0xffdb82, 0xafd955, 0x7ca04b],
  planks: [0xe4a254, 0xe4a254, 0x975428],
}
function palette(type) {
  return colors[
    {
      gold: 'beach',
      sand: 'beach',
      crater: 'lava',
      rock: 'arch',
      lagoon: 'falls',
      grass: 'falls',
      tile: 'plaza',
      port: 'plaza',
    }[type] || type
  ]
}
function lowIsland(o, mat) {
  const [lane, top, wall] = palette(o.zone),
    m = new Craft()
  m.cone(wall, 0, tide - o.y, 0, o.r + 0.35, o.r, o.y - tide - 0.4, 42)
  m.cone(top, 0, -0.4, 0, o.r, o.r, 0.4, 42)
  for (const [j, t] of o.trails.entries()) {
    const d = o.r - 0.16
    m.box(lane, 0.5 * d * sin(t.h), 0.014 + j * 0.011, -0.5 * d * cos(t.h), t.width, 0.02, d, 0, -t.h)
  }
  m.cone(lane, 0, 0.035, 0, 4, 4, 0.06, 12)
  return m.fin(mat)
}
function lowBridge(b, mat) {
  const [lane, top, wall] = palette(b.type),
    m = new Craft()
  const dy = b.y2 - b.y1,
    l = hypot(b.x2 - b.x1, b.z2 - b.z1),
    d = hypot(dy, l),
    q = Math.atan2(dy, l)
  const raised = b.type === 'planks' || b.type === 'tile'
  const h = raised ? 0.58 : Math.max(b.y1, b.y2) - tide
  m.box(wall, 0, dy / 2 - 0.21 - h / 2, -l / 2, b.width, h, d, 0, 0, q)
  m.box(top, 0, dy / 2 - 0.08, -l / 2, b.width, 0.26, d, 0, 0, q)
  m.box(lane, 0, dy / 2 + 0.071, -l / 2, Math.min(7, b.width * 0.68), 0.027, d, 0, 0, q)
  if (raised)
    for (let j = 1; j < l; j += 4.2) {
      const ht = b.y1 + (dy * j) / l - tide
      for (const s of [-1, 1]) m.box(wall, s * (b.width / 2 - 0.7), tide - b.y1 + ht / 2, -j, 0.9, ht, 0.9)
    }
  return m.fin(mat)
}
export function reef(scene, time, sunset, map) {
  const start = scene.children.length
  const sea = ocean(scene, time, sunset)
  const [sky, water] = scene.children.slice(start)
  water.scale.setScalar(2.6)
  // Let the waves keep their colour over the longer sight lines between reefs.
  water.material.fragmentShader = water.material.fragmentShader.replace(
    'smoothstep(41.,108.,dist)',
    'smoothstep(88.,262.,dist)',
  )
  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.83, side: T.DoubleSide })
  const garden = createGarden(),
    cache = new Map(),
    ground = surfaceMaterial()
  const terrain = [],
    scenery = [],
    moving = []
  function figure(type, k) {
    if (garden[type]) return garden[type](k)
    const id = type + k
    if (!cache.has(id)) cache.set(id, paintProp(type, k, mat))
    return cache.get(id).clone()
  }
  function place(type, k, x, y, z, s, a, range) {
    const obj = figure(type, k)
    obj.position.set(x, y, z)
    obj.scale.setScalar(s)
    obj.rotation.y = a
    scene.add(obj)
    scenery.push({ obj, x, z, range: range * range })
    return obj
  }
  for (const o of map.islands) {
    terrain.push({ far: lowIsland(o, mat), make: () => islandMesh(o, ground), x: o.x, z: o.z, y: o.y, a: 0 })
    const random = rand(1841 * o.index + 494)
    const hot = ['lava', 'crater'].includes(o.zone)
    for (const p of o.dress) {
      const { key, k, x, z, s, a } = p
      place(
        key,
        k,
        x,
        o.y,
        z,
        s,
        a,
        s > 2 || key === 'tower' || key === 'ship' || key === 'volcano' ? 257 : 162,
      )
      if (key === 'volcano') place('steam', 0, x, o.y + s * 28, z, s, 0, 249)
      const flags = reefFlags(p, o.y)
      if (flags) place('festoon', 0, ...flags, 155)
      if (hot) continue
      for (let j = 0; j < 3; j++) {
        const dir = a + 1.8 * (j - 1)
        const u = x + (p.space + 0.6) * sin(dir),
          v = z + (p.space + 0.6) * cos(dir)
        place(['flower', 'brush', 'fern'][j], k, u, o.y, v, 1 + random() * 0.73, dir, 78)
      }
    }
    if (o.zone === 'falls' || o.zone === 'sky' || o.zone === 'lagoon') {
      for (const a of [1, 2.6, 4.3]) {
        const ribbon = sea.falls(),
          h = o.y - tide
        ribbon.position.set(o.x + (o.r + 0.5) * sin(a), o.y - h / 2, o.z + (o.r + 0.5) * cos(a))
        ribbon.rotation.y = a
        ribbon.scale.set(2.36, h / 12.4, 1)
        scene.add(ribbon)
      }
    }
  }
  for (const [i, b] of map.bridges.entries()) {
    const a = Math.atan2(b.x1 - b.x2, b.z1 - b.z2)
    terrain.push({
      far: lowBridge(b, mat),
      make: () => roadMesh(b, ground, i),
      x: b.x1,
      z: b.z1,
      y: b.y1,
      a,
      u: (b.x1 + b.x2) / 2,
      v: (b.z1 + b.z2) / 2,
    })
  }
  for (const s of terrain) {
    s.far.position.set(s.x, s.y, s.z)
    s.far.rotation.y = s.a
    s.far.castShadow = s.far.receiveShadow = false
    scene.add(s.far)
  }
  for (let i = 0; i < 42; i++) {
    const a = i * 2.4,
      d = 427 + (i % 5) * 12
    const x = d * sin(a),
      z = d * cos(a)
    const type = ['whale', 'ship', 'cliffs', 'arch', 'horizon', 'volcano'][i % 6]
    const obj = place(type, i % 4, x, tide - 0.5, z, 1.4 + (i % 3) * 0.36, -a, 297)
    if (i % 6 < 2) moving.push(obj)
  }
  return (camera, run, t) => {
    const p = camera.position
    sky.scale.setScalar((camera.far * 0.96) / 148)
    sea.update(p)
    // Generate the adjacent coastlines once, shortly before they enter the fog.
    for (const s of terrain) {
      const d = hypot(p.x - (s.u ?? s.x), p.z - (s.v ?? s.z))
      if (!s.mesh && d < 108) {
        s.mesh = s.make()
        s.mesh.position.set(s.x, s.y, s.z)
        s.mesh.rotation.y = s.a
        scene.add(s.mesh)
      }
      s.far.visible = d >= 104 && d < 310
      if (s.mesh) s.mesh.visible = d < 104
    }
    for (const s of scenery) s.obj.visible = (p.x - s.x) ** 2 + (p.z - s.z) ** 2 < s.range
    for (const obj of moving) obj.position.y = tide - 0.5 + 0.54 * sin(t * 1.2 + obj.position.x)
  }
}
