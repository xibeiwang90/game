import * as T from 'three'
import { borders, atmosphere } from './open-grove-air.js'
import { groveLayout, grovePost } from './open-rails.js'
import { Batch, V, random, materials, star, tube, coin, firCone, round } from './alpine-shapes.js'
import { catalog } from './alpine-models.js'
import { Brush, mushroom, oldOak } from './forest-woodland.js'
import { forestOcclusion, drawOak, timberBrush } from './forest-timber.js'

const { sin, cos, PI, sqrt, floor, abs, hypot, min, max } = Math,
  TAU = 2 * PI
const clamp = (t) => min(1, max(0, t))

function clearance(g, x, z) {
  let d = hypot(x, z)
  for (const [u, v] of g.rays) if (x * u + z * v > 0) d = min(d, abs(x * v - z * u))
  return d
}
export function archipelago(snow, title, plots, shortcuts) {
  const islands = plots.map(([x, z, y, r, name, biome], index) => ({
    id: index ? 'hill' + index : 'start',
    x,
    z,
    y,
    r,
    name,
    biome,
    index,
    rays: [],
    props: [],
  }))
  const map = {
    title,
    snow,
    islands,
    seeds: [],
    bridges: [],
    rings: [],
    solids: [],
    boxes: [],
    obstacles: [],
    palms: [],
    transfers: [],
    paths: [],
  }
  if (!snow) map.trees = []
  const { bridges, seeds, rings, obstacles } = map
  const aprons = []
  for (const [i, j] of [...islands.slice(1).map((_, i) => [i, i + 1]), ...shortcuts]) {
    const a = islands[i],
      b = islands[j],
      dx = b.x - a.x,
      dz = b.z - a.z,
      L = hypot(dx, dz),
      u = dx / L,
      v = dz / L,
      path = j === i + 1,
      wide = (i + j * 3) % 5 !== 0 && (path ? i % 3 === 1 : i % 2 === 0),
      width = wide ? 21 + (i % 4) * 1.8 : path ? 13 : 10,
      start = a.r - 0.18,
      end = L - b.r + 0.18
    a.rays.push([u, v])
    b.rays.push([-u, -v])
    const at = (d, h) => ({
      x: a.x + d * u,
      z: a.z + d * v,
      y: a.y + (b.y - a.y) * clamp((d - start) / (end - start)) + h,
    })
    const name = wide ? (snow ? '白雪坡道' : '青草坡道') : snow ? '雪橇栈道' : '藤木长桥'
    bridges.push({
      a: a.id,
      b: b.id,
      name,
      width,
      x1: a.x + u * start,
      z1: a.z + v * start,
      y1: a.y,
      x2: a.x + u * end,
      z2: a.z + v * end,
      y2: b.y,
      wide,
      ux: u,
      uz: v,
    })
    // At the sides of a broad bridge the round shore recedes. The end
    // planks in crossing() continue level for three metres. Their two
    // little rectangular floors close this gap without steepening the ramp.
    for (const [p, d, sign] of [
      [a, start, -1],
      [b, end, 1],
    ]) {
      if (p.r - Math.sqrt(p.r ** 2 - (width * 0.5 + 0.04) ** 2) < 0.17) continue
      const edge = at(d - sign * 0.01, 0),
        inland = at(d + sign * 3, 0)
      aprons.push({
        a: a.id,
        b: b.id,
        name,
        width,
        apron: true,
        x1: edge.x,
        z1: edge.z,
        y1: p.y,
        x2: inland.x,
        z2: inland.z,
        y2: p.y,
      })
    }
    map.paths.push({
      points: [
        [a.x, a.z],
        [b.x, b.z],
      ],
      width: 7,
    })
    if (path) {
      if (i === 0) rings.push({ ...at(-4, 8), name: a.name }, at(43, 12), at(93, 13))
      else rings.push(at(L * 0.5, 9 + 8 * (1 + sin(i * 1.71))))
      rings.push({ ...at(L, 11 + 5 * sin(j * 2.42)), name: b.name })
    }
    const obstacle = path || i % 3 === 0,
      loc = i === 0 && path ? 13 : a.r * 0.62
    if (obstacle)
      obstacles.push({
        kind: (i + j * 2) % 4 === 2 ? 'gate' : 'log',
        ...at(loc, 0),
        scale: 1.85,
        angle: Math.atan2(-v, u),
        forest: !snow,
      })
    const n = Math.round(L / (path ? 12.5 : 22))
    for (let k = 1; k < n; k++) {
      let d = (k * L) / n
      if (obstacle && abs(d - loc) < 4) continue
      const p = at(d, 1.53)
      if (seeds.every((o) => (o.x - p.x) ** 2 + (o.z - p.z) ** 2 > 9)) seeds.push({ ...p, id: seeds.length })
    }
  }
  bridges.push(...aprons)
  seeds.push(
    { id: seeds.length, x: 0, y: 1.53, z: -4 },
    { id: seeds.length + 1, x: 0, y: 1.53, z: -11 },
    { id: seeds.length + 2, x: 0, y: 1.53, z: -18 },
    { id: seeds.length + 3, x: 0, y: 1.53, z: -25 },
  )
  for (const g of islands) populate(map, g)
  return map
}

// The same immutable placements are used for rendering, shadowing and physics.
const profile = {
  oak: [6.2, 14],
  tree: [3.9, 12.8],
  fir: [2.8, 11.8],
  mill: [5, 19],
  hut: [5.8, 12.4],
  mushroom: [3.2, 6.3],
  crystal: [3.3, 8.4],
  chalet: [4.5, 10],
  stall: [3.1, 5],
  snowman: [1.75, 4.2],
  sleigh: [2.6, 3.48],
  lantern: [0.6, 5.2],
  bell: [5.6, 23.5],
}
function populate(map, g) {
  const { snow } = map,
    rng = random(5678 + g.index * 458),
    b = g.biome
  function add(type, u, v, s, tone = 0, rot = Math.atan2(-u, -v), entrance = false) {
    const [w, h] = profile[type],
      r = w * s,
      x = g.x + u,
      z = g.z + v,
      y = g.y
    if (
      !entrance &&
      (clearance(g, u, v) < r + 6.6 ||
        hypot(u, v) + r > g.r - 1 ||
        g.props.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < (p.r + r + 0.7) ** 2))
    )
      return false
    const p = { type, x, y, z, s, tone, rot, r }
    g.props.push(p)
    const impact = ['hut', 'mill', 'bell'].includes(type) ? 'building' : 'solid'
    const solid = (k, dy = 0, high = h - dy) =>
      map.solids.push({ x, z, r: k * s + 0.53, y: y + dy * s, h: high * s, impact })
    if (type === 'oak') {
      drawOak(tone, timberBrush(map.trees, p, s, rot))
      map.trees.push(
        { x, z, r: 5.24 * s, y: y + 7.69 * s, h: 4.14 * s },
        { x, z, r: 3.13 * s, y: y + 11.83 * s, h: 1.55 * s },
      )
    } else if (type === 'tree') {
      map.trees.push(
        { x, z, r: 0.84 * s, y, h: s * 8.8 },
        { x, z, r: 3.3 * s, y: y + 6 * s, h: 5 * s },
        { x, z, r: 2.1 * s, y: y + 11 * s, h: s * 1.9 },
      )
    } else if (type === 'fir') {
      solid(0.63, 0, 2.3)
      solid(2.35, 2.3, 4)
      solid(1.6, 6.3, 3.7)
      solid(0.78, 10)
    } else if (type === 'mushroom' || type === 'hut') {
      solid(type === 'hut' ? 3.3 : 1.1, 0, h * 0.51)
      solid(w * 0.96, h * 0.51, h * 0.34)
      solid(w * 0.64, h * 0.85)
    } else if (type === 'chalet' || type === 'stall') {
      const tall = type === 'chalet',
        axis = Math.round(rot / (PI / 2))
      p.rot = (axis * PI) / 2
      const d = (tall ? 6.9 : 3.82) * s,
        l = (tall ? 7.95 : 5.7) * s
      map.boxes.push({
        x,
        z,
        w: axis % 2 ? d : l,
        d: axis % 2 ? l : d,
        y,
        h: s * (tall ? (tone === 3 ? 10.85 : 8.3) : 5),
      })
    } else solid(type === 'crystal' ? 2.3 : type === 'snowman' ? 1.21 : w * 0.84)
    return true
  }
  if (!g.index) {
    const start = (type, x, z, s, c = 0, a = 0) => add(type, x, z - g.z, s, c, a, true)
    if (snow) {
      start('chalet', 16, -14, 1.78, 3, -PI / 2)
      start('stall', -11, -9, 1.43, 0, 0.63)
      start('snowman', -7, 1, 0.93)
      start('sleigh', 8, -4, 1.13, 0, -0.7)
      start('fir', -18, -14, 2.48, 1)
      start('bell', -18, -44, 1.72, 1, 0.22)
      start('chalet', 21, -44, 1.69, 1, -0.38)
      for (const u of [-1, 1]) for (const v of [-8, -19, -47]) start('lantern', u * 6.4, v, 1.18)
    } else {
      start('oak', -12, -9, 1.33, 2)
      start('hut', 14, -14, 1.32, 0, -0.66)
      start('mushroom', 7.9, -4, 0.65, 2)
      start('mushroom', -6.38, -2, 0.54)
      start('oak', 21, -46, 2.6, 1)
      start('mill', -18, -43, 1.57, 0, 0.26)
      start('tree', -11, -36, 1.35, 7)
    }
  }
  const main = snow
    ? ['bell', 'stall', 'mill', 'chalet', 'sleigh', 'crystal', 'crystal', 'snowman']
    : ['hut', 'oak', 'mushroom', 'mill', 'oak', 'crystal', 'hut', 'tree']
  for (let i = 0; i < 600; i++) {
    const a = rng() * TAU,
      d = sqrt(rng()) * g.r
    const u = d * cos(a),
      v = d * sin(a),
      k = rng()
    let type,
      s,
      tone = floor(rng() * 4)
    if (i < 96 && g.props.length < 4) {
      type = main[b]
      s = 1.45 + rng() * 0.68
      if (['snowman', 'mushroom', 'crystal'].includes(type)) s *= 1.72
      if (type === 'tree') tone = b
    } else if (i < 180 && g.props.length < 10) {
      type = snow
        ? ['chalet', 'snowman', 'stall', 'crystal', 'sleigh'][floor(k * 5)]
        : ['hut', 'mushroom', 'oak', 'mushroom', 'crystal'][floor(k * 5)]
      s = 0.79 + rng() * 0.74
    } else if (i < 272 && g.props.length < 15) {
      type = snow ? 'lantern' : k > 0.68 ? 'mushroom' : 'tree'
      s = 0.5 + rng() * 0.57
      if (type === 'tree') tone = b
    } else {
      type = snow ? 'fir' : 'tree'
      s = 0.77 + rng() * (snow ? 1.6 : 1.13)
      tone = snow ? tone : b
    }
    if (!g.index && (abs(u) < 9 || (abs(u) < 24 && v > 12))) continue
    add(type, u, v, s, tone)
  }
}

const grass = ['#80c536', '#8bc548', '#9fc936', '#b4cb38', '#75c164', '#66c380', '#d5ba43', '#9ecb50']
// World-scale flecks, petals and a soft contact shadow under every trunk are
// baked just once. The path ends are exactly aligned with their bridge axes.
function floorTile(g, snow, rng) {
  const cv = document.createElement('canvas')
  cv.width = cv.height = 640
  const c = cv.getContext('2d'),
    r = g.r,
    ice = snow && g.biome === 6
  c.translate(320, 320)
  c.scale(320 / r, 320 / r)
  c.fillStyle = snow ? (ice ? '#80dcef' : '#e6f4ff') : grass[g.biome]
  c.fillRect(-r, -r, r * 2, r * 2)
  const spot = (x, z, d, color) => {
    const grad = c.createRadialGradient(x, z, 0, x, z, d)
    grad.addColorStop(0, color)
    grad.addColorStop(1, color.slice(0, 7) + '00')
    c.fillStyle = grad
    c.fillRect(x - d, z - d, d * 2, d * 2)
  }
  for (let i = 0; i < 120; i++)
    spot(
      (rng() * 2 - 1) * r,
      (rng() * 2 - 1) * r,
      3 + rng() * 12,
      snow ? (i % 2 ? '#60a8ff42' : '#ffffffa0') : i % 2 ? '#03945092' : '#f6dc418e',
    )
  c.lineCap = 'round'
  for (const [w, color] of snow
    ? [
        [11, '#81bafa35'],
        [9, '#aadaff'],
        [7, '#c6e4ff'],
      ]
    : [
        [10, '#b6cf4577'],
        [8.6, '#e2be5f'],
        [7.6, '#ffd782'],
      ]) {
    c.lineWidth = w
    c.strokeStyle = color
    for (const [u, v] of g.rays) {
      c.beginPath()
      c.moveTo(0, 0)
      for (let j = 1; j <= 15; j++) {
        const d = (j * r) / 14,
          drift = 0.31 * sin(j * 1.14 + v * 9)
        c.lineTo(u * d + v * drift, v * d - u * drift)
      }
      c.stroke()
    }
  }
  for (let j = 0; j < 4100; j++) {
    const x = (rng() * 2 - 1) * r,
      z = (rng() * 2 - 1) * r,
      w = rng() ** 2 * 0.64 + 0.09
    c.fillStyle = j % 2 ? '#ffffff4a' : snow ? '#5a9be830' : '#82521726'
    c.beginPath()
    c.ellipse(x, z, w, w * 0.41, z, 0, TAU)
    c.fill()
  }
  for (const p of g.props) {
    const x = p.x - g.x,
      z = p.z - g.z
    spot(x, z, p.r * 1.86, snow ? '#3656c5bb' : '#0b5024c7')
    spot(x, z, p.r * 0.96, snow ? '#29469194' : '#29380bd8')
  }
  const texture = new T.CanvasTexture(cv)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  const geo = new T.CircleGeometry(r, 98)
  geo.rotateX(-PI / 2)
  const tile = new T.Mesh(geo, new T.MeshStandardMaterial({ map: texture, roughness: ice ? 0.32 : 0.86 }))
  tile.position.set(g.x, g.y, g.z)
  tile.receiveShadow = true
  return tile
}

function crag(g, snow, rng) {
  const b = new Brush(),
    { x, y, z, r } = g,
    n = 98
  const rows = snow
    ? [
        [-18, 1.11, 0x5975ba],
        [-3, 1.05, 0x7ecdf6],
        [-4, 1.012, 0x4188c5],
        [-1.2, 1.002, 0x87deff],
        [-0.66, 1.007, 0xc6eaff],
        [-0.12, 1.003, 0xffffff],
        [0, 1, 0xe2f3ff],
      ]
    : [
        [-18, 1.12, 0x275761],
        [-3, 1.06, 0x3f887d],
        [-5, 1.014, 0x905039],
        [-2.7, 1.005, 0xd68250],
        [-1.2, 1.009, 0xad663a],
        [-0.82, 1.007, 0x46853e],
        [-0.2, 1.004, 0x7bb927],
        [0, 1, parseInt(grass[g.biome].slice(1), 16)],
      ]
  let last
  for (let j = 0; j < rows.length; j++) {
    const row = [],
      [h, m, c] = rows[j]
    for (let i = 0; i < n; i++) {
      const a = (TAU * i) / n,
        k = sin(a * 22) + cos(a * 8 + g.index),
        d = r * m + (rows.length - 1 - j) * 0.15 * k
      const Y = j < 2 ? h : y + h + min(1.4, max(0, -h * 0.14)) * k * 0.55
      row.push(b.pt(x + d * cos(a), Y, z + d * sin(a), c, 0.9 + 0.08 * k))
    }
    if (last) b.link(last, row)
    last = row
  }
  for (let i = 0; i < 47; i++) {
    const a = TAU * rng(),
      u = r * cos(a),
      v = r * sin(a),
      s = 1.6 + rng() * 5
    if (clearance(g, u, v) < 14) continue
    b.ball(x + u, y - 1 - s, z + v, s, s, s, snow ? 0x77b9e4 : 0xa47253, 0, a)
    b.ball(x + u, y - 1 - s * 0.61, z + v, s * 1.04, s * 0.54, s, snow ? 0xf0fbff : 0x549543, 0, a)
  }
  return b.mesh('Layered cliffs')
}

export function crossing(e, snow, mats) {
  const { x1, y1, z1, x2, y2, z2, width: w, ux, uz, wide } = e
  const p = new Batch(),
    l = hypot(x2 - x1, z2 - z1),
    s = hypot(l, y2 - y1),
    N = Math.ceil(s / (wide ? 2.95 : 1.36))
  const angle = Math.atan2(y2 - y1, l),
    wood = snow ? 0xac6650 : 0x995832
  const middle = (y1 + y2) / 2
  function strip(color, y, side, h, d) {
    p.box(color, 0, y, side, s, h, d, angle)
  }
  strip(wide ? (snow ? 0x76b8db : 0x936039) : wood, -0.65, 0, 1.04, w - 0.11)
  if (wide) strip(snow ? 0x87c2f2 : 0x976047, -5.1, 0, 8.2, w - 0.52)
  for (let j = 0; j < N; j++) {
    const u = (j + 0.5) / N - 0.5
    if (wide) {
      p.box(snow ? 0xcbe7ff : 0xffd689, u * l, u * (y2 - y1) - 0.115, 0, s / N + 0.005, 0.24, 8.6, angle)
      for (const dir of [-1, 1])
        p.box(
          snow ? 0xe2f1ff : 0x8ac83d,
          u * l,
          u * (y2 - y1) - 0.116,
          dir * (w + 8.6) * 0.25,
          s / N + 0.005,
          0.24,
          (w - 8.6) * 0.5,
          angle,
        )
    } else {
      p.box(
        (snow ? [0xeb9d62, 0xe58c57, 0xdb8753] : [0xe29852, 0xce7f40, 0xe68a47])[j % 3],
        u * l,
        u * (y2 - y1) - 0.11,
        0,
        s / N - 0.025,
        0.24,
        w,
        angle,
      )
    }
  }
  for (const side of [-1, 1]) {
    p.box(
      wide ? (snow ? 0xe2f1ff : 0x8ac83d) : wood,
      side * (l * 0.5 + 1.44),
      side * (y2 - y1) * 0.5 - 0.245,
      0,
      3.1,
      0.45,
      w,
    )
    const { count, edge } = groveLayout(l, w)
    const z = side * edge
    if (!wide) strip(snow ? 0xb72f3c : 0x71361c, 0.095, z, 0.26, 0.64)
    for (let j = 0; j < count; j++) {
      const t = (j + 0.5) / count - 0.5,
        x = t * l,
        y = t * (y2 - y1)
      const h = y + middle + 9
      if (wide) {
        const span = l / count,
          lip = 1.14 + abs(y2 - y1) / (count * 2),
          height = h - lip
        if (side > 0)
          p.box(snow ? 0x87c2f2 : 0x976047, x, y - height / 2 - lip, 0, span + 0.08, height, w - 0.35)
        p.box(snow ? 0xb9e1ff : 0x719936, x, y - 1.14, z, span / cos(angle) + 0.14, 1.78, 0.75, angle)
        continue
      }
      p.put(tube, wood, x, y - h / 2, z - side * 0.95, 0.52, h, 0.52)
      if (j < count - 1) {
        const next = l / count
        p.beam(
          wood,
          V(x, y - 4.6, z - side * 0.95),
          V(x + next / 2, y + (y2 - y1) / (count * 2) - 0.77, z - side * 0.95),
          0.52,
        )
      }
      p.put(tube, wood, x, y + 0.39, z, grovePost.shaft, 1.55, grovePost.shaft)
      p.put(tube, snow ? 0xffc93a : 0xffd97d, x, y + 1.09, z, 0.274, 0.24, 0.274)
      p.dot(snow ? 0xffffff : 0xffb335, x, y + grovePost.tip, z, grovePost.crown)
    }
  }
  const m = p.mesh(mats.paint)
  m.rotation.y = Math.atan2(-uz, ux)
  m.position.set((x1 + x2) / 2, middle, (z1 + z2) / 2)
  return m
}
export function scenery(scene, time, map, fog) {
  const mats = materials(),
    focus = forestOcclusion(),
    item = catalog(mats),
    memo = {},
    groups = []
  const rng = random(999),
    { snow } = map,
    foliage = borders(scene, map.islands, snow),
    weather = atmosphere(scene, snow, time)
  for (const g of map.islands) {
    scene.add(floorTile(g, snow, rng), crag(g, snow, rng))
    for (const p of g.props) {
      const { type, tone, x, y, z, s, rot } = p,
        key = type + tone
      if (!memo[key]) memo[key] = model(type, tone, item, mats, focus)
      const obj = memo[key].clone()
      obj.position.set(x, y, z)
      obj.rotation.y = rot
      obj.scale.setScalar(s)
      obj.updateMatrix()
      obj.matrixAutoUpdate = false
      obj.visible = false
      scene.add(obj)
      groups.push({ obj, x, z, rot, sails: type === 'mill' ? obj.getObjectByName('Sails') : null })
    }
  }
  for (const e of map.bridges) if (!e.apron) scene.add(crossing(e, snow, mats))
  mats.glacier.vertexColors = false
  mats.glacier.color.setHex(0x6fccea)
  const sea = new T.Mesh(
    new T.PlaneGeometry(1800, 1800),
    snow ? mats.glacier : new T.MeshStandardMaterial({ color: 0x36cbb7 }),
  )
  sea.rotation.x = -PI / 2
  sea.position.y = -8
  scene.add(sea)
  return (camera, run, t) => {
    focus.update(camera, run)
    foliage(run)
    weather(run, camera, t)
    for (const g of groups) {
      g.obj.visible = (g.x - run.x) ** 2 + (g.z - run.z) ** 2 < fog[2] ** 2
      if (g.sails && g.obj.visible) g.sails.rotation.z = t * 0.44 + g.rot
    }
  }
}
function model(type, tone, item, mats, focus) {
  let obj
  if (type === 'oak') obj = oldOak(tone)
  else if (['tree', 'fir', 'hut', 'mushroom', 'mill', 'bell'].includes(type)) obj = landmark(type, tone, mats)
  else obj = item(type, tone)
  obj.traverse((c) => {
    if (c.isMesh && c.material !== mats.glow) c.material = focus.material
  })
  return obj
}
const capColors = [0xf44332, 0x756cff, 0xff9521, 0xf85989]
function landmark(type, tone, mats) {
  const b = new Brush(),
    p = new Batch(),
    l = new Batch(),
    wall = 0xffdda0,
    wood = 0x884326,
    gold = 0xffb819,
    cream = 0xfff8da,
    rng = random(2349 + tone * 133),
    cap = capColors[tone % 4]
  const group = new T.Group()
  if (type === 'tree') {
    const dark = [0x367625, 0x256c3a, 0x417122, 0x38811e, 0x0e6634, 0x11756d, 0xc84710, 0xc33563][tone],
      leaf = [0x6dc737, 0x85b720, 0x9fcd2c, 0xabe43b, 0x4dbb4b, 0x35c8a7, 0xff9d15, 0xff93bd][tone]
    b.shape(
      0,
      0,
      0,
      [
        [-0.18, 1.35, 0x533027],
        [0.8, 0.86, wood],
        [4.5, 0.72, wood],
        [8.6, 0.52, 0x66331e],
      ],
      9,
      0.15,
    )
    for (let j = 0; j < 5; j++) {
      const a = (TAU * j) / 5,
        u = cos(a),
        v = sin(a),
        h = 7.72 + rng() * 1.44
      b.ball(u * 1.7, h, v * 1.7, 2.48, 2.04, 2.42, dark, 0, a, 0.13)
      b.ball(u * 1.97, h + 0.94, v * 1.97, 2.32, 1.98, 2.16, leaf, 0, a, 0.12)
      if (tone === 3 || tone === 7)
        for (let k = 0; k < 4; k++)
          b.ball(
            u * 3.65,
            h + k * 0.27,
            v * 3.65 + (k - 1.7) * 0.46,
            0.38,
            0.4,
            0.38,
            tone === 3 ? 0xff301d : 0xffdbef,
          )
    }
    b.ball(0, 10.4, 0, 3.06, 2.48, 3.21, leaf, 1, 0, 0.14)
  } else if (type === 'fir') {
    const pine = [0x08696a, 0x056571, 0x296562, 0x246891][tone]
    p.put(tube, 0x733326, 0, 2.3, 0, 0.56, 4.6, 0.56)
    for (let i = 0; i < 3; i++) {
      const h = 4.2 + i * 2.45,
        r = 2.85 - i * 0.51
      p.put(firCone, pine, 0, h, 0, r, 4.6, r, 0, i * 1.47, 0, 0.35)
      p.put(firCone, 0xf6fbff, 0, h + 0.88, 0, r * 0.92, 4.5, r * 0.92, 0, i * 1.47, 0, 0.39)
    }
    if (tone === 2)
      for (let i = 0; i < 11; i++) {
        const a = i * 2.3,
          r = 2.71 - i * 0.12
        p.dot(i % 2 ? 0xff3049 : gold, r * cos(a), 2.63 + i * 0.49, r * sin(a), 0.28)
      }
  } else if (type === 'mushroom') mushroom(b, 0, 0, 0, 5, cap, rng)
  else if (type === 'hut') {
    b.shape(
      0,
      0,
      0,
      [
        [-0.05, 3.48, wood],
        [0.56, 3.34, wood],
        [0.57, 3.27, wall],
        [4.7, 3.05, cream],
        [5.91, 3.54, 0xe59654],
        [6.2, 5.35, wall],
        [6.68, 5.74, cream],
        [7.02, 5.76, cap],
        [8.73, 5.18, cap],
        [10.31, 4.09, cap],
        [11.61, 2.41, cap],
        [12.05, 1.2, cap],
        [12.25, 0, cap],
      ],
      26,
      0.033,
    )
    for (let j = 0; j < 11; j++) {
      const a = (j * TAU) / 11,
        r = j % 2 ? 4.18 : 5.2
      b.ball(r * sin(a), j % 2 ? 10.04 : 8.37, r * cos(a), 0.73, 0.71, 0.65, cream, 1, a)
    }
    p.put(round, wood, 0, 1.38, 3.19, 2.46, 2.83, 0.66)
    p.put(coin, wood, 0, 2.77, 3.18, 1.23, 0.67, 1.23, 0, 0, PI / 2)
    p.dot(gold, 0.69, 1.63, 3.56, 0.19)
    l.put(star, gold, 0, 2.81, 3.56, 0.64)
    for (let i = 1; i < 5; i++) {
      const a = (TAU * i) / 5
      for (const [k, r, c, part] of [
        [3.05, 1.03, wood, p],
        [3.21, 0.83, 0xffdd46, l],
      ]) {
        part.put(coin, c, k * sin(a), 2.85, k * cos(a), r, 0.29, r, 0, a, PI / 2)
      }
      p.box(wood, 3.42 * sin(a), 2.85, 3.42 * cos(a), 0.12, 1.85, 0.14, 0, a)
      p.box(wood, 3.42 * sin(a), 2.85, 3.42 * cos(a), 1.8, 0.14, 0.13, 0, a)
    }
    p.put(round, 0xaa432c, 2.2, 10.99, -1.2, 1.22, 3.4, 1.2)
    p.box(wood, 2.2, 12.32, -1.2, 1.44, 0.51, 1.44)
  } else {
    const bell = type === 'bell',
      h = bell ? 15 : 10.95
    b.shape(
      0,
      0,
      0,
      [
        [-0.15, 4.24, wood],
        [0.82, 4.24, wood],
        [0.86, 3.99, wall],
        [h - 1, 3.28, bell ? 0xe4473c : cream],
        [h, 3.6, wood],
        [h + 0.24, 4.81, wood],
        [h + 0.54, 4.83, 0xff3432],
        [h + 1.39, 4.21, bell ? 0xffffff : cap],
        [h + 5.84, 0.14, bell ? 0xf0faff : cap],
      ],
      16,
    )
    for (const a of [0, PI * 0.5, PI, PI * 1.5]) {
      const u = sin(a),
        v = cos(a)
      p.put(round, wood, 3.8 * u, 1.57, 3.8 * v, 2.11, 3.62, 0.56, 0, a)
      l.box(gold, 3.92 * u, 5.51, 3.92 * v, 1.56, 1.83, 0.13, 0, a)
      if (bell) {
        const face = (c, r, k, part) => part.put(coin, c, k * u, h - 3.09, k * v, r, 0.31, r, 0, a, PI / 2)
        face(wood, 2.41, 3.28, p)
        face(gold, 2.14, 3.48, p)
        face(cream, 1.84, 3.7, l)
        for (const j of [-1, 1])
          p.beam(
            wood,
            V(u * 3.99, h - 3.1, v * 3.99),
            V(u * 3.99 + v * j, h - 2.02 + j * 0.3, v * 3.99 - u * j),
            0.23,
          )
      }
    }
    p.dot(gold, 0, h + 5.99, 0, 0.48)
    if (bell) {
      l.put(star, gold, 0, h + 7.47, 0, 1.48)
      l.put(star, gold, 0, h + 7.47, 0, 1.48, 1.48, 1.48, 0, PI)
    } else {
      const f = new Batch()
      for (let i = 0; i < 4; i++) {
        const a = (i * PI) / 2
        f.box(wood, 3.74 * cos(a), 3.74 * sin(a), 0, 7.5, 0.32, 0.32, a)
        f.box(
          i % 2 ? 0xffdb5b : cream,
          4.77 * cos(a) - 0.95 * sin(a),
          4.77 * sin(a) + 0.95 * cos(a),
          0,
          5.37,
          1.61,
          0.21,
          a,
        )
        f.box(0xe95529, 6.88 * cos(a) - 0.95 * sin(a), 6.88 * sin(a) + 0.95 * cos(a), 0, 0.36, 1.61, 0.24, a)
      }
      f.dot(gold, 0, 0, 0.3, 0.96)
      const sails = f.mesh(mats.paint)
      sails.name = 'Sails'
      sails.position.set(0, h - 1.68, 5.35)
      group.add(sails)
    }
  }
  if (p.pos.length) group.add(p.mesh(mats.paint))
  if (b.pos.length) group.add(b.mesh('Grove', true))
  if (l.pos.length) group.add(l.mesh(mats.glow, false))
  return group
}
