import * as T from 'three'
import { createGarden } from './garden.js'
import { createBridges } from './bridges.js'
import { Craft, paintProp } from './voyage-art.js'
import { tide, ocean } from './voyage-ocean.js'
import { rand, surfaceMaterial, islandMesh, roadMesh } from './voyage-land.js'

const { PI, sin, cos, hypot, min, max } = Math
const tau = PI * 2
const sets = {
  beach: ['ship', 'falls', 'cliffs', 'whale'],
  coral: ['pearl', 'coral', 'reef', 'cliffs'],
  wreck: ['wreck', 'reef', 'arch', 'wreck'],
  arch: ['reef', 'arch', 'cliffs', 'ship'],
  falls: ['falls', 'whale', 'cliffs', 'falls'],
  sky: ['cliffs', 'arch', 'falls', 'cliffs'],
  lava: ['volcano', 'reef', 'cliffs', 'volcano'],
  crater: ['volcano', 'volcano', 'reef', 'arch'],
  lagoon: ['falls', 'pearl', 'whale', 'reef'],
  plaza: ['village', 'ship', 'tower', 'village'],
  port: ['tower', 'village', 'ship', 'reef'],
  gold: ['arch', 'pearl', 'ship', 'chest'],
}
const place = (group, obj, x, y, z, s = 1, yaw = 0) => {
  group.add(obj)
  obj.position.set(x, y, z)
  obj.scale.setScalar(s)
  obj.rotation.y = yaw
  return obj
}
const distance = (a, b) => hypot(a.x - b.x, a.z - b.z)
const pathDist = (p, b) => {
  const x = b.x2 - b.x1,
    z = b.z2 - b.z1
  const k = max(0, min(1, ((p.x - b.x1) * x + (p.z - b.z1) * z) / (x * x + z * z)))
  return hypot(p.x - b.x1 - k * x, p.z - b.z1 - k * z) - b.width * 0.5
}
export function oceanStage(scene, time, sunset, map) {
  const sea = ocean(scene, time, sunset),
    random = rand(1419),
    garden = createGarden()
  const land = surfaceMaterial(),
    propMat = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.81 })
  const white = new T.MeshBasicMaterial({ vertexColors: true, fog: false })
  const peaks = new T.MeshBasicMaterial({ vertexColors: true, fog: false })
  const props = new Map(),
    pieces = [],
    nearby = [],
    floating = [],
    clouds = [],
    locators = [],
    horizon = [],
    gates = []
  const part = (key, k = 0) => {
    const id = key + k
    if (!props.has(id))
      props.set(id, paintProp(key, k, key === 'cloud' ? white : key === 'horizon' ? peaks : propMat))
    return props.get(id).clone()
  }
  const chunk = (obj, x, y, z, r = 111, a = 0) => {
    place(scene, obj, x, y, z, 1, a)
    obj.visible = false
    pieces.push({ obj, x, z, r })
    return obj
  }
  // Terrain holds the bulk of the vertex data. Keep only nearby geometry resident,
  // with a second radius for eviction so a turn at a boundary doesn't thrash.
  const terrain = []
  function section(make, x, y, z, r = 111, a = 0) {
    const group = chunk(new T.Group(), x, y, z, r, a)
    terrain.push({ group, make, x, z, mesh: null, far: (r + 37) ** 2 })
    return group
  }
  const pier = createBridges(
    scene,
    map.bridges.filter((b) => b.type === 'pier'),
  )
  for (const obj of pier.children) pieces.push({ obj, x: obj.position.x, z: obj.position.z, r: 123 })
  for (const [i, b] of map.bridges.entries()) {
    if (b.type === 'pier') continue
    const a = Math.atan2(b.x1 - b.x2, b.z1 - b.z2)
    const mesh = section(() => roadMesh(b, land, i), b.x1, b.y1, b.z1, 131, a)
    if (b.type === 'grass' || b.type === 'coral' || b.type === 'sand') {
      const l = hypot(b.x2 - b.x1, b.z2 - b.z1)
      for (let j = 0; j < 7; j++) {
        const side = j % 2 ? 1 : -1,
          t = (j + 1) / 8
        const x = (b.width * 0.5 - 0.82) * side
        const plant =
          b.type === 'coral' ? part('coral', j % 4) : j % 3 === 2 ? garden.fern(i + j) : garden.flower(j)
        place(mesh, plant, x, t * (b.y2 - b.y1), -t * l, b.type === 'coral' ? 0.46 : 0.94, random() * tau)
      }
    }
    if (!b.branch && ['tile', 'planks', 'sand'].includes(b.type) && ![1, 4].includes(i % 5)) {
      const d = hypot(b.x2 - b.x1, b.z2 - b.z1)
      const festoon = place(
        mesh,
        part('festoon'),
        0,
        (b.y2 - b.y1) * 0.5,
        -d * 0.5,
        min(1.1, (b.width - 0.65) / 11.4),
      )
      festoon.castShadow = false
    }
    if (b.arch) {
      const d = hypot(b.x2 - b.x1, b.z2 - b.z1)
      const arc = place(mesh, part('tideArch'), 0, (b.y2 - b.y1) * 0.5, -d * 0.5)
      arc.scale.x = b.arch
      arc.rotation.x = Math.atan2(b.y2 - b.y1, d)
      gates.push({ arc, x: (b.x1 + b.x2) / 2, z: (b.z1 + b.z2) / 2, a })
    }
  }
  for (const o of map.islands) {
    const g = section(() => islandMesh(o, land), o.x, o.y, o.z)
    const detail = new T.Group()
    g.add(detail)
    const group = { detail, x: o.x, z: o.z, trees: [] }
    nearby.push(group)
    for (const p of o.dress) {
      const x = p.x - o.x,
        z = p.z - o.z
      const palm = p.type === 'palm',
        hot = ['crater', 'lava'].includes(o.zone)
      const model = palm ? garden.palm(p.v) : part(hot && p.v !== 1 ? 'crystals' : p.type, p.v)
      place(g, model, x, 0, z, p.s, palm ? p.a : p.a * -1)
      group.trees.push({ obj: model, x: p.x, z: p.z, r: palm ? 2.64 : 1.7, palm })
      if (!hot) {
        place(detail, garden.brush(p.v), x, 0.03, z, p.s * 0.97, p.a)
        place(detail, garden.flower(p.v), x * 0.87, 0.032, z * 0.87, p.s * 1.15, p.a)
        if (p.s > 1) place(detail, garden.fern(p.v), x + 1.1, 0.012, z - 1, p.s * 0.78, -p.a)
      }
    }
    if (o.kind === 'detour') {
      const [{ h: a }, { h: b }] = o.trails
      const heading = Math.atan2(sin(b) + sin(a), cos(b) + cos(a))
      place(g, part('chest'), -sin(heading) * 4.8, 0, cos(heading) * 4.8, 1.55, PI - heading)
    }
  }

  const outcrop = (g, y, s, k) => {
    const m = new Craft()
    m.cone(0x437b81, 0, -1, 0, s, s * 0.94, y + 1, 11)
    m.cone(0xf7b766, 0, y - 0.63, 0, s * 0.93, s, 0.6, 15)
    for (let i = 0; i < 14; i++) {
      const a = (i * tau) / 14,
        x = sin(a) * s,
        z = cos(a) * s
      const col = k === 'volcano' ? 0x68324d : 0x467d85
      m.rock(col, x * 0.9, y * 0.38, z * 0.9, s * 0.24, y * (0.51 + 0.08 * random()), s * 0.26, 0.14, a)
      m.ball(0xc7ffff, x, 0, z, s * 0.37, 0.077, s * 0.29, 0, a)
    }
    place(g, m.fin(propMat), 0, 0, 0)
  }
  function landmark(x, z, key, s, yaw, altitude) {
    const g = chunk(new T.Group(), x, tide, z, 125, yaw)
    g.name = key
    g.scale.setScalar(s)
    const height = (altitude - tide) / s
    const raised =
      key === 'tower' || key === 'village' || key === 'chest' || key === 'pearl' || key === 'coral'
    if (raised) {
      const size = key === 'village' ? 12 : key === 'coral' ? 4.8 : 6.3
      const h = max(1.8, height - 1.2)
      outcrop(g, h, size, key)
      if (key === 'village') {
        for (let i = -1; i <= 1; i++)
          place(g, part('cabin', i + 1), i * 7.27, h, i === 0 ? -3 : 1, i === 0 ? 1.2 : 0.91, -i * 0.25)
        for (const i of [-1, 1]) place(g, garden.palm(i + 1), i * 6, h, 6, 1.47, 2 * i)
      } else {
        place(g, part(key), 0, h, 0, key === 'chest' ? 3.1 : key === 'coral' ? 2.53 : 1)
        if (key === 'tower') place(g, garden.palm(3), 3.8, h, 1.9, 0.96, 0.2)
        for (const i of [-1, 1]) place(g, garden.brush(i + 1), i * 3.51, h, 2.56, 1.86, i)
      }
    } else if (key === 'whale' || key === 'ship' || key === 'wreck') {
      const ship = place(g, part(key), 0, key === 'whale' ? 0.12 : -0.98, 0)
      if (key === 'wreck') {
        ship.rotation.z = -0.38
        const m = new Craft()
        for (let i = 0; i < 11; i++)
          m.rock(0x4f7882, 7 * cos(i * 1.15), -0.31, 3.41 * sin(i * 1.15), 1.8, random() * 3.1 + 0.4, 1.5, i)
        g.add(m.fin(propMat))
        for (let i = 0; i < 4; i++) place(g, part('coral', i), i * 3.55 - 5.4, 0, 3.5, 0.71, i)
      } else floating.push({ g, ship, y: ship.position.y, k: floating.length })
    } else if (key === 'volcano') {
      g.add(part('volcano'))
      const plume = place(g, part('steam'), 0, 31, 0)
      floating.push({ g, ship: plume, y: 31, k: floating.length })
    } else if (key === 'reef') {
      const m = new Craft()
      for (let i = 0; i < 9; i++)
        m.rock(0x477386, 2.54 * i - 10, -1, cos(i * 26) * 2.9, 2.97, 2 + 5 * random(), 2.8, 0.28 * sin(i))
      g.add(m.fin(propMat))
      for (let i = 0; i < 3; i++) place(g, part('coral', i), 5 * i - 5, 0, 4.3, 1.13 + 0.8 * random(), i)
    } else {
      const drop = key === 'falls',
        arch = key === 'arch'
      g.add(part(arch ? 'arch' : 'cliffs'))
      if (drop) {
        const m = new Craft()
        const sheet = place(g, sea.falls(), 0, 6.22, 5.36)
        sheet.castShadow = false
        for (let j = 0; j < 28; j++)
          m.ball(
            0xeaffff,
            4.85 * random() - 2.43,
            0.42 * random(),
            5.5 + random(),
            0.63,
            0.31 + random() * 0.46,
            0.84,
          )
        m.ball(0xd8ffff, 0, 0.04, 5.74, 4.2, 0.08, 2.4)
        g.add(m.fin(propMat))
      }
      for (let k of [-1, 1]) {
        place(g, garden.palm(k + 1), k * 7, 1, 5, 1.34, 0.55 * k)
        place(g, garden.palm(k + 2), k * 11, 2, 3, 0.94, 0.85 * k)
      }
    }
  }
  // Keep silhouettes off the track. Walk the available angles when an outer cove
  // is already occupied by the previous landmark, a turn or a treasure loop.
  function locate(o, dir, k, scale, far) {
    const radius =
      {
        tower: 8,
        village: 14,
        ship: 10,
        pearl: 7,
        coral: 6,
        whale: 11,
        reef: 12,
        volcano: 21,
        falls: 15,
        cliffs: 15,
        wreck: 11,
        arch: 16,
        chest: 8,
      }[k] * scale
    for (const adjust of [0, 0.37, -0.37, 0.76, -0.76, 1.21, -1.21, PI, -PI + 0.47, PI - 0.47]) {
      const a = dir + adjust,
        d = o.r + radius + far
      const p = { x: o.x + sin(a) * d, z: o.z - cos(a) * d }
      if (map.islands.some((b) => distance(b, p) < radius + b.r + 1.5)) continue
      if (map.bridges.some((b) => pathDist(p, b) < radius + 1)) continue
      if (locators.some((b) => distance(p, b) < radius + b.radius)) continue
      locators.push({ ...p, radius })
      const tilt = k === 'wreck' || k === 'ship' ? 0.46 : 0.05
      landmark(p.x, p.z, k, scale, -a + tilt, o.y)
      return
    }
  }
  landmark(-24, -32, 'falls', 1.4, 0.43, 0)
  landmark(23, -25, 'ship', 1.15, -0.28, 0)
  locators.push({ x: -24, z: -32, radius: 18 }, { x: 23, z: -25, radius: 12 })
  for (const o of map.islands) {
    if (o.kind === 'detour' || o.index === 0) continue
    const i = o.index,
      a = o.trails.at(-1).h
    if (['sky', 'falls', 'crater', 'lava', 'lagoon'].includes(o.zone)) {
      const side = i % 2 ? -1 : 1
      const h = a + side * (0.46 + 0.49 * random()),
        d = 39 + 21 * random()
      const x = o.x + sin(h) * d,
        z = o.z - cos(h) * d
      const nest = chunk(new T.Group(), x, o.y + 7 + 9 * random(), z, 107)
      const size = 0.96 + random() * 0.55
      const p = { x, z }
      if (
        map.islands.every((b) => distance(p, b) > b.r + 16 * size) &&
        map.bridges.every((b) => pathDist(p, b) > 14 * size)
      ) {
        const low = place(nest, part('cloud'), 0, -6, 0, size, h)
        low.castShadow = false
      }
      if (i % 3 !== 1) {
        const balloon = place(nest, part('balloon', i % 4), 0, -2.1, 0, 0.61 + random() * 0.59, h)
        balloon.castShadow = false
        floating.push({ g: nest, ship: balloon, y: -2.1, k: i })
      }
    }
    for (const j of [0, 1]) {
      const key = j === 0 ? sets[o.zone][i % 4] : i % 3 === 0 ? 'reef' : 'cliffs'
      const high = ['falls', 'cliffs', 'arch', 'volcano', 'reef'].includes(key)
      const scale = high
        ? max(0.85 + random() * 0.58, (o.y + 14) / (key === 'volcano' ? 28 : 17))
        : 1.06 + random() * 0.61
      const angle = a + (i % 2 === j ? 1 : -1) * (1.21 + random() * 0.48)
      locate(o, angle, key, scale, j === 0 ? 4 : 12)
    }
  }
  for (let i = 0; i < 13; i++) {
    const cloud = place(scene, part('cloud'), 0, 0, 0, 0.87 + random() * 1.27, (i * tau) / 13)
    cloud.castShadow = cloud.receiveShadow = false
    clouds.push({ cloud, a: (i * tau) / 13, h: 3 + random() * 14 })
  }
  for (let i = 0; i < 16; i++) {
    const a = (i * tau) / 16
    const range = place(scene, part('horizon', i % 4), 0, 0, 0, 1, a)
    range.scale.set(1.25, 1 + random(), 1)
    range.castShadow = range.receiveShadow = false
    horizon.push({ range, x: sin(a) * 111, z: cos(a) * 111 })
  }
  const evening = new T.Color(0xffbea9),
    violet = new T.Color(0xef97ca)
  return (camera, run, t) => {
    const c = camera.position
    sea.update(c)
    white.color.set(0xffffff).lerp(evening, sunset.value)
    peaks.color.set(0xffffff).lerp(violet, sunset.value)
    for (const { range, x, z } of horizon) range.position.set(c.x + x, tide - 3.85, c.z + z)
    for (const { obj, x, z, r } of pieces) obj.visible = (x - c.x) ** 2 + (z - c.z) ** 2 < r * r
    for (const chunk of terrain) {
      if (chunk.group.visible && !chunk.mesh) {
        chunk.mesh = chunk.make()
        chunk.group.add(chunk.mesh)
      } else if (chunk.mesh && (chunk.x - c.x) ** 2 + (chunk.z - c.z) ** 2 > chunk.far) {
        chunk.group.remove(chunk.mesh)
        chunk.mesh.geometry.dispose()
        chunk.mesh = null
      }
    }
    for (const { detail, x, z, trees } of nearby) {
      const d = (x - c.x) ** 2 + (z - c.z) ** 2
      detail.visible = d < 60 ** 2
      if (d > 53 ** 2) continue
      const dx = c.x - run.x,
        dz = c.z - run.z
      for (const o of trees) {
        const u = min(1, max(0, ((o.x - run.x) * dx + (o.z - run.z) * dz) / (dx * dx + dz * dz || 1)))
        const extra = o.palm ? max(0, u - 0.38) * 4.6 : 0
        o.obj.visible = u < 0.09 || hypot(o.x - run.x - u * dx, o.z - run.z - u * dz) > o.r + extra
      }
    }
    for (const { arc, x, z, a } of gates) {
      const along = (c.x - x) * sin(a) + (c.z - z) * cos(a)
      arc.visible = Math.abs(along) > 2.7 || Math.abs((c.x - x) * cos(a) - (c.z - z) * sin(a)) < 3.45
    }
    for (const { cloud, a, h } of clouds) {
      const dir = a + t * 0.0022
      cloud.position.set(c.x + 104 * sin(dir), c.y + h, c.z + 104 * cos(dir))
    }
    for (const { g, ship, y, k } of floating)
      if (g.visible) {
        ship.position.y = y + 0.29 * sin(t * 1.79 + k)
        ship.rotation.z = 0.047 * cos(t * 1.4 + k)
      }
  }
}
