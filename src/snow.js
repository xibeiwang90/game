import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { createBridges } from './bridges.js'

const { sin, cos, PI, hypot } = Math,
  tau = PI * 2
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
const rng = (seed) => () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
const islands = [
  ['start', '雪铃街', 0, -5, 0, 38, 32],
  ['west', '松果坡', -13, -44, 3.4, 21, 24],
  ['east', '暖灯巷', 13, -44, 1.5, 21, 24],
  ['hub', '星灯广场', 0, -74, 4.6, 44, 22],
  ['ice', '冰晶台', 0, -96, 5.3, 13, 11],
  ['goal', '极光之门', 0, -119, 6.2, 33, 24],
].map(([id, name, x, z, y, w, d]) => ({ id, name, x, z, y, w, d, r: Math.min(w, d) / 2 }))
const [start, west, east, hub, ice, goal] = islands
const paths = [],
  bridges = [],
  transfers = [],
  obstacles = [],
  seeds = [],
  palms = [],
  solids = [],
  boxes = []
const feathers = [hub, west, east].map((o, i) => ({ ...o, i }))
const exit = { x: 0, z: -122, y: goal.y }
const houses = [],
  snowfolk = [],
  lamps = []
function pickup(x, y, z) {
  if (seeds.some((s) => hypot(x - s.x, z - s.z) < 1.49)) return
  if (feathers.some((f) => hypot(f.x - x, f.z - z) < 2.1)) return
  const extra = obstacles.some((o) => o.kind === 'log' && hypot(x - o.x, z - o.z) < 1.8) ? 1.67 : 0
  seeds.push({ x, y: y + extra + 1.45, z, id: seeds.length })
}
function trail(o, width, ...points) {
  paths.push({ width, points })
  for (let i = 1; i < points.length; i++) {
    const [x, z] = points[i - 1],
      dx = points[i][0] - x,
      dz = points[i][1] - z
    const n = Math.max(1, Math.round(hypot(dx, dz) / 2.6))
    for (let j = 0; j < n; j++) pickup(x + (dx * j) / n, o.y, z + (dz * j) / n)
  }
}
function bridge(a, b, x1, z1, x2, z2, width) {
  bridges.push({ x1, z1, x2, z2, y1: a.y, y2: b.y, width, a: a.id, b: b.id })
  const n = Math.round(hypot(x2 - x1, z2 - z1) / 2.5)
  for (let i = 0; i < n; i++) {
    const t = i / n
    pickup(x1 + (x2 - x1) * t, a.y + (b.y - a.y) * t, z1 + (z2 - z1) * t)
  }
}
function fir(o, x, z, s = 1, lights = false) {
  palms.push({ x, z, y: o.y, s, lights })
}
function cabin(o, x, z, s, tone) {
  houses.push({ x, z, y: o.y, s, tone })
  boxes.push({ x, z, w: 6 * s, d: 5.6 * s })
}
function snowman(o, x, z, a = 0) {
  snowfolk.push({ x, z, y: o.y, a })
  solids.push({ x, z, r: 1.23 })
}
function lamp(o, x, z) {
  lamps.push({ x, y: o.y, z })
  solids.push({ x, z, r: 0.69 })
}
function hazard(o, x, z, kind, angle = PI / 2) {
  obstacles.push({ x, y: o.y, z, kind, angle, scale: 1.45 })
}
// A loop over the canal lets the two hills be collected in either order.
hazard(start, -11, -16, 'log')
hazard(start, 11, -16, 'gate')
hazard(west, -11, -50.5, 'gate')
hazard(east, 11, -36.8, 'log')
hazard(hub, 0, -78, 'log')
hazard(goal, 0, -115, 'gate')
trail(start, 5.8, [0, -0.6], [0, -5])
for (const s of [-1, 1]) {
  const hill = s === -1 ? west : east,
    x = s * 11
  trail(start, 5.2, [0, -5], [x, -11], [x, -20.7])
  bridge(start, hill, x, -20.94, x, -32.06, 6.7)
  trail(hill, 5.6, [x, -32.1], [x, -44], [x, -55.9])
  trail(hill, 5.2, [s * 2.6, -44], [s * 13, -44])
  bridge(hill, hub, x, -55.94, x, -63.06, 6.5)
  trail(hub, 5.4, [x, -63.2], [x, -68], [0, -74])
  cabin(start, 14 * s, -3.6, 1.19, s < 0 ? 0 : 1)
  cabin(hub, 16 * s, -77, 1.16, s < 0 ? 1 : 0)
  cabin(goal, 11 * s, -123, 1.08, s < 0 ? 2 : 1)
  fir(start, 17 * s, -14, 1.28)
  fir(start, 6 * s, -16, 0.83)
  fir(start, 16 * s, 4, 1.1)
  fir(start, 8.8 * s, 7, 0.82)
  fir(hill, 5.3 * s, -34.9, 1.05)
  fir(hill, 5.3 * s, -53, 1.24)
  fir(hill, 20.2 * s, -43.9, 1.19, true)
  fir(hub, 19 * s, -66, 1.25, true)
  fir(hub, 5.8 * s, -81.4, 1.17)
  fir(goal, 13 * s, -111, 1.15)
  fir(goal, 8 * s, -117, 1.41, true)
  snowman(start, 6.6 * s, -3.6, -s * 0.54)
  snowman(hill, 6 * s, -39.2, -s * 0.47)
  lamp(start, s * 4, -10)
  lamp(hill, s * 14.6, -40)
  lamp(hub, s * 4.2, -69)
  lamp(ice, s * 4, -96)
  lamp(goal, s * 4.4, -110.8)
}
bridge(west, east, -2.54, -44, 2.54, -44, 6)
trail(hub, 5.7, [0, -74], [0, -83.5])
trail(ice, 5.7, [0, -92], [0, -100])
trail(goal, 5.7, [0, -108.6], [0, -122])
for (const [a, b] of [
  [hub, ice],
  [ice, goal],
]) {
  const p = { x: 0, y: a.y, z: a.z - a.d / 2 + 1.48 },
    q = { x: 0, y: b.y, z: b.z + b.d / 2 - 1.48 }
  transfers.push({ a: a.id, b: b.id, p, q })
  for (const t of [0.25, 0.5, 0.75])
    pickup(0, p.y + t * (q.y - p.y) + 10.8 * t * (1 - t), p.z + t * (q.z - p.z))
}
fir(start, 0, -16.8, 1.29, true)
fir(west, -19, -36, 0.96)
fir(east, 18.6, -51, 1.3)
cabin(west, -18.5, -51.6, 1.04, 2)
cabin(east, 18.5, -36.8, 1, 0)
snowman(hub, -6, -75.4, 0.7)
snowman(goal, -6, -112, 0.42)
export const snowMap = {
  islands,
  paths,
  bridges,
  palms,
  obstacles,
  feathers,
  transfers,
  exit,
  seeds,
  solids,
  boxes,
}

const white = 0xeff9ff,
  pale = 0xc8e7ff,
  spruce = 0x126579,
  pine = 0x154857
const wood = 0x914429,
  dark = 0x4a2933,
  gold = 0xffb220,
  berry = 0xe12b35,
  glow = 0xffdf72
const baubles = [0xff2b35, 0xffdb22, 0x39ffff, 0xf95688]
const box = new T.BoxGeometry(),
  soft = new RoundedBoxGeometry(1, 1, 1, 1, 0.115)
const ball = new T.SphereGeometry(1, 10, 7),
  bead = new T.SphereGeometry(1, 7, 4)
const tube = new T.CylinderGeometry(1, 1, 1, 10),
  cone = new T.ConeGeometry(1, 1, 8)
const iceRock = new T.IcosahedronGeometry(1, 0)
const starShape = new T.Shape()
for (let i = 0; i < 10; i++) {
  const r = i % 2 ? 0.46 : 1,
    a = (i * PI) / 5
  starShape[i ? 'lineTo' : 'moveTo'](r * sin(a), r * cos(a))
}
starShape.closePath()
const star = new T.ExtrudeGeometry(starShape, {
  depth: 0.18,
  bevelSegments: 1,
  bevelThickness: 0.05,
  bevelSize: 0.045,
})
const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.83, side: T.DoubleSide })
const lit = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })

// Bake the many little timber details, snow layers and bulbs together.
class Batch {
  p = []
  n = []
  c = []
  f = []
  put(geo, col, x, y, z, w, h = w, d = w, rz = 0, ry = 0, rx = 0, shade = 0) {
    const { position: p, normal: n } = geo.attributes
    const start = this.p.length / 3
    const q = new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ'))
    const color = new T.Color(col),
      v = V()
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i)
      const l = 1 + v.y * shade
      this.c.push(color.r * l, color.g * l, color.b * l)
      v.set(v.x * w, v.y * h, v.z * d).applyQuaternion(q)
      this.p.push(x + v.x, y + v.y, z + v.z)
      v.fromBufferAttribute(n, i)
      v.set(v.x / w, v.y / h, v.z / d)
        .normalize()
        .applyQuaternion(q)
      this.n.push(v.x, v.y, v.z)
    }
    if (geo.index) for (const j of geo.index.array) this.f.push(j + start)
    else for (let j = 0; j < p.count; j++) this.f.push(start + j)
  }
  mesh(mat = material) {
    const g = new T.BufferGeometry()
    for (const [key, data] of [
      ['position', this.p],
      ['normal', this.n],
      ['color', this.c],
    ])
      g.setAttribute(key, new T.Float32BufferAttribute(data, 3))
    g.setIndex(this.f)
    const m = new T.Mesh(g, mat)
    m.castShadow = m.receiveShadow = mat === material
    return m
  }
}

function terrain(o, rand) {
  const { x, y, z, w, d } = o
  const group = new T.Group(),
    p = new Batch()
  group.position.set(x, y, z)
  p.put(soft, 0x4579b1, 0, -(y + 4) / 2 - 0.32, 0, w - 0.24, y + 4, d - 0.24)
  p.put(box, 0x74c2df, 0, -0.73, 0, w - 0.13, 1.1, d - 0.13)
  p.put(box, pale, 0, -0.194, 0, w, 0.364, d)
  for (const s of [-1, 1]) {
    for (let i = 0; i < w; i++) {
      const u = i + 0.5 - w / 2
      p.put(bead, pale, u, -0.35, s * (d / 2 - 0.18), 0.89, 0.21 + rand() * 0.48, 0.4, 0, 0, 0, 0.29)
      if (rand() < 0.7) p.put(cone, 0x9ce4fa, u, -1, s * (d / 2 - 0.035), 0.19, 1 + rand() * 1.25, 0.2, PI)
      if (i % 3 === 0) p.put(iceRock, 0x80c1de, u, -2.6, (s * d) / 2, 1.4, 1.6, 0.74)
    }
    for (let i = 0; i < d; i++) {
      const v = i + 0.5 - d / 2
      p.put(bead, pale, s * (w / 2 - 0.18), -0.32, v, 0.41, 0.16 + rand() * 0.39, 0.8, 0, 0, 0, 0.33)
      if (rand() < 0.54) p.put(cone, 0xc6eeff, s * (w / 2 - 0.04), -0.89, v, 0.15, 0.92 + rand(), 0.18, PI)
    }
  }
  group.add(p.mesh())
  // The trail, sparkling granules and soft contact shadows stay on a single
  // perfectly flat collision plane, even at the forks in the snow.
  const cv = document.createElement('canvas')
  cv.width = w * 30
  cv.height = d * 30
  const c = cv.getContext('2d')
  c.scale(30, 30)
  c.translate(w / 2 - x, d / 2 - z)
  c.fillStyle = '#e3f4ff'
  c.fillRect(x - w / 2, z - d / 2, w, d)
  c.lineCap = c.lineJoin = 'round'
  for (const [r, tone] of [
    [0.34, '#c4e6fd'],
    [0.17, '#f3fbff'],
    [0, '#a5d3f2'],
    [-0.16, '#b7e1fb'],
  ]) {
    for (const path of paths) {
      c.strokeStyle = tone
      c.lineWidth = path.width + r
      c.beginPath()
      for (const [u, v] of path.points) c.lineTo(u, v)
      c.stroke()
    }
  }
  for (let i = 0; i < w * d * 3; i++) {
    const u = x + (rand() - 0.5) * w,
      v = z + (rand() - 0.5) * d
    c.fillStyle = rand() > 0.24 ? '#ffffff86' : '#75bbdb61'
    const r = 0.015 + rand() ** 3 * 0.068
    c.beginPath()
    c.ellipse(u, v, r * 1.8, r, 0, 0, tau)
    c.fill()
    if (i % 48 === 0) {
      c.fillStyle = '#ffffffd0'
      c.fillRect(u - 0.17, v - 0.03, 0.34, 0.06)
      c.fillRect(u - 0.03, v - 0.17, 0.06, 0.34)
    }
  }
  function spot(u, v, r, col) {
    const g = c.createRadialGradient(u, v, 0, u, v, r)
    g.addColorStop(0, col)
    g.addColorStop(1, col.slice(0, 7) + '00')
    c.fillStyle = g
    c.fillRect(u - r, v - r, r * 2, r * 2)
  }
  for (const p of [...palms, ...houses, ...lamps, ...snowfolk]) {
    const k = p.s || 1
    spot(p.x, p.z, k * (p.tone != null ? 6 : 2.7), '#4476bacc')
    if (p.tone != null) spot(p.x, p.z + 3 * k, 2.8 * k, '#ffcf67d0')
    if (lamps.includes(p)) spot(p.x, p.z, 2.9, '#ffb656ad')
  }
  const tex = new T.CanvasTexture(cv)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  const surface = new T.Mesh(
    new T.PlaneGeometry(w, d),
    new T.MeshStandardMaterial({ map: tex, roughness: 0.96 }),
  )
  surface.rotation.x = -PI / 2
  surface.receiveShadow = true
  group.add(surface)
  return group
}

// Soft scalloped tiers of dark needles and overhanging snow.
function bough(r, y, h, snow) {
  const pos = [],
    index = [],
    n = 24
  const rings = snow
    ? [
        [0.007, 1],
        [0.65, 0.4],
        [0.98, 0.12],
        [0.99, 0.04],
        [0.94, 0],
        [0.12, 0.03],
      ]
    : [
        [0.008, 0.94],
        [0.71, 0.29],
        [1, 0.04],
        [0.85, -0.04],
        [0.02, 0.03],
      ]
  rings.forEach(([s, t], i) => {
    for (let j = 0; j < n; j++) {
      const a = (tau * j) / n,
        u = Math.cos(a * 8 + 2 * y)
      const rr = r * s * (1 + u * 0.033 + 0.035 * sin(a * 5))
      pos.push(rr * cos(a), y + h * t + s * 0.087 * u, rr * sin(a))
      if (i) {
        const m = i * n + j,
          b = i * n + ((j + 1) % n)
        index.push(m - n, b - n, b, m - n, b, m)
      }
    }
  })
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setIndex(index)
  geo.computeVertexNormals()
  return geo
}
function christmas(lights) {
  const p = new Batch(),
    b = new Batch()
  p.put(tube, wood, 0, 0.81, 0, 0.265, 1.66, 0.265)
  p.put(ball, pale, 0, 0.045, 0, 1.24, 0.33, 1.12)
  const tiers = [
    [1.74, 1.04, 1.78],
    [1.48, 2.05, 1.61],
    [1.15, 2.93, 1.53],
    [0.84, 3.76, 1.79],
  ]
  for (const [i, [r, y, h]] of tiers.entries()) {
    p.put(bough(r, y, h, false), i % 2 ? spruce : pine, 0, 0, 0, 1)
    p.put(bough(0.91 * r, y + 0.28, h * 0.96, true), i % 2 ? white : pale, 0, 0, 0, 1)
    if (!lights) continue
    const n = 14 - i * 2
    for (let k = 0; k < n; k++) {
      const angle = (k * tau) / n + i
      const a = r * 0.96 * cos(angle),
        z = r * 0.96 * sin(angle)
      b.put(bead, baubles[(i + k) % 4], a, y + 0.09, z, 0.103, 0.124, 0.103)
      p.put(tube, gold, a, y + 0.22, z, 0.049, 0.074, 0.049)
    }
  }
  if (lights) b.put(star, 0xffd538, 0, 5.74, 0, 0.52, 0.52, 0.8, 0, -0.25)
  const g = new T.Group()
  g.add(p.mesh())
  if (lights) g.add(b.mesh(lit))
  return g
}

function person() {
  const p = new Batch()
  p.put(ball, pale, 0, 0.7, 0, 0.87, 0.84, 0.83, 0, 0, 0, 0.16)
  p.put(ball, white, 0, 1.76, 0, 0.673, 0.658, 0.682, 0, 0, 0, 0.14)
  p.put(tube, 0x283054, 0, 2.33, 0, 0.736, 0.104, 0.736)
  p.put(tube, 0x2a2a50, 0, 2.67, 0, 0.507, 0.633, 0.507)
  p.put(tube, berry, 0, 2.49, 0, 0.518, 0.179, 0.518)
  p.put(ball, white, -0.08, 2.99, -0.01, 0.524, 0.12, 0.531)
  p.put(ball, berry, 0, 1.35, 0, 0.77, 0.202, 0.749)
  p.put(soft, berry, 0.33, 1.05, 0.708, 0.32, 0.75, 0.19, 0.23)
  p.put(box, gold, 0.38, 0.82, 0.807, 0.316, 0.092, 0.024, 0.23)
  p.put(cone, 0xff7519, 0, 1.783, 0.872, 0.118, 0.63, 0.126, 0, 0, PI / 2)
  for (const s of [-1, 1]) {
    p.put(ball, 0x172135, s * 0.224, 1.93, 0.63, 0.074, 0.093, 0.062)
    p.put(bead, 0xf69287, s * 0.402, 1.72, 0.538, 0.106, 0.061, 0.045, 0, s * 0.61)
    p.put(tube, wood, s * 1.024, 1.19, 0, 0.064, 0.97, 0.064, -s * 0.99)
    p.put(tube, wood, s * 1.235, 1.44, 0, 0.04, 0.372, 0.04, -s * 0.1)
  }
  for (let i = -2; i <= 2; i++)
    p.put(bead, dark, i * 0.103, 1.58 + i * i * 0.024, 0.636 - i * i * 0.004, 0.034)
  for (let i = 0; i < 3; i++) p.put(bead, dark, 0, 0.46 + 0.26 * i, 0.801, 0.075)
  return p.mesh()
}

function lodge(tone) {
  const p = new Batch(),
    l = new Batch(),
    g = new T.Group()
  const wall = [0xc95933, 0x169298, 0xffad38][tone]
  const roof = [0x295283, 0x952b44, 0x1c6879][tone]
  const frame = 0x593341
  p.put(box, frame, 0, 1.92, 0, 5.96, 3.84, 5.56)
  for (let i = 0; i < 15; i++) {
    const w = 6.04 - Math.max(0, i - 8) * 0.9
    p.put(box, i % 2 ? wall : new T.Color(wall).multiplyScalar(0.89), 0, 0.23 + i * 0.42, 0, w, 0.408, 5.6)
  }
  for (const s of [-1, 1]) {
    p.put(soft, roof, s * 1.79, 4.84, 0, 4.87, 0.51, 6.84, -s * 0.727)
    p.put(soft, white, s * 1.88, 5.16, 0, 5.05, 0.424, 7.02, -s * 0.727)
    p.put(ball, white, s * 3.69, 3.47, 0, 0.38, 0.31, 3.6)
    for (let j = -3; j <= 3; j++) p.put(bead, white, s * 3.68, 3.4, j, 0.35, 0.22 + 0.16 * cos(j * 9), 0.75)
    for (const side of [-1, 1]) {
      p.put(box, frame, s * 2.83, 1.89, 2.76 * side, 0.36, 3.77, 0.36)
      p.put(box, wood, s * 1.41, 4.67, 2.84 * side, 4.08, 0.21, 0.18, -s * 0.727)
      p.put(box, frame, 0, 3.48, side * 2.83, 6.31, 0.34, 0.18)
      // Hanging lights along the gables.
      for (let i = 0; i < 7; i++) {
        const x = s * (0.21 + i * 0.5),
          y = 5.97 - 0.881 * Math.abs(x)
        l.put(bead, baubles[(i + tone) % 4], x, y, 3.38 * side, 0.121)
      }
      // Recessed windows, crossbars and snowy sills.
      for (let dir = 0; dir < 2; dir++) {
        const put = (batch, c, u, v, w, h, depth, out) => {
          const a = s * (1.77 + u)
          const b = side * ((dir ? 3 : 2.8) + out)
          batch.put(box, c, dir ? b : a, v, dir ? a : b, dir ? depth : w, h, dir ? w : depth)
        }
        put(p, frame, 0, 1.94, 1.56, 1.83, 0.18, 0.04)
        put(l, 0xffb847, 0, 1.93, 1.29, 1.58, 0.085, 0.15)
        put(p, dark, 0, 1.93, 0.098, 1.62, 0.09, 0.18)
        put(p, dark, 0, 1.93, 1.38, 0.11, 0.09, 0.19)
        put(p, white, 0, 1.04, 1.79, 0.173, 0.52, 0.18)
        put(p, roof, 0, 2.92, 1.85, 0.182, 0.36, 0.16)
      }
    }
  }
  for (const s of [-1, 1]) {
    p.put(box, dark, 0, 1.39, s * 2.83, 1.64, 2.8, 0.22)
    p.put(soft, roof, 0, 1.26, s * 3, 1.34, 2.58, 0.21)
    l.put(box, glow, 0, 1.94, s * 3.12, 0.78, 0.68, 0.043)
    p.put(ball, gold, 0.38, 1.13, s * 3.23, 0.121)
    p.put(soft, wood, 0, 0.13, s * 3.31, 2.11, 0.25, 0.99)
    p.put(tube, dark, 0, 4.47, s * 2.87, 0.6, 0.27, 0.6, 0, 0, PI / 2)
    l.put(tube, glow, 0, 4.47, s * 3.02, 0.456, 0.075, 0.456, 0, 0, PI / 2)
    p.put(box, frame, 0, 4.47, s * 3.064, 0.094, 0.94, 0.055)
    p.put(box, frame, 0, 4.47, s * 3.064, 0.94, 0.094, 0.055)
    p.put(bead, pale, 1.82, 0.078, s * 2.97, 1.08, 0.38, 0.67)
    p.put(bead, pale, -2.35, 0.079, s * 2.79, 1.29, 0.53, 0.82)
  }
  p.put(box, berry, 1.96, 6, -1.31, 0.95, 2.88, 0.91)
  p.put(box, frame, 1.96, 7.36, -1.31, 1.17, 0.26, 1.12)
  p.put(soft, white, 1.96, 7.59, -1.31, 1.19, 0.21, 1.19)
  g.add(p.mesh(), l.mesh(lit))
  return g
}

function lanterns() {
  const p = new Batch(),
    l = new Batch(),
    g = new T.Group()
  for (const { x, y, z } of lamps) {
    p.put(tube, 0x344054, x, y + 1.53, z, 0.105, 3.16, 0.105)
    p.put(tube, 0x213449, x, y + 0.33, z, 0.21, 0.67, 0.21)
    p.put(tube, gold, x, y + 0.63, z, 0.236, 0.12, 0.236)
    p.put(tube, 0x2c3651, x, y + 2.79, z, 0.34, 0.124, 0.34)
    l.put(tube, 0xffdf72, x, y + 3.18, z, 0.287, 0.74, 0.287)
    for (const a of [0, PI / 2, PI, PI * 1.5])
      p.put(tube, 0x3f2e36, x + 0.29 * cos(a), y + 3.16, z + 0.29 * sin(a), 0.033, 0.78, 0.033)
    p.put(cone, 0x27355e, x, y + 3.77, z, 0.5, 0.54, 0.5)
    p.put(cone, white, x, y + 3.87, z, 0.48, 0.5, 0.48)
    p.put(bead, gold, x, y + 4.12, z, 0.103)
  }
  for (const [y, z, span] of [
    [0, -10, 4],
    [4.6, -69, 4.2],
    [6.2, -110.8, 4.4],
  ]) {
    const arc = (t) => y + 4.05 - 0.43 * sin(t * PI)
    for (let i = 0; i < 16; i++) {
      const x = ((i - 7.5) * span) / 8,
        v = arc((i + 0.5) / 16),
        dy = arc((i + 1) / 16) - arc(i / 16)
      p.put(box, 0x3b2d42, x, v, z, hypot(span / 8, dy) + 0.02, 0.035, 0.035, Math.atan2(dy, span / 8))
      p.put(box, wood, x, v - 0.082, z, 0.047, 0.176, 0.047)
      l.put(bead, baubles[i % 4], x, v - 0.21, z, 0.104, 0.131, 0.104)
    }
  }
  g.add(p.mesh(), l.mesh(lit))
  return g
}

function valley(scene, clock, rand) {
  const sky = new T.Mesh(
    new T.SphereGeometry(124, 42, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { time: clock },
      vertexShader: `varying vec3 d;
      void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 d;uniform float time;
    void main(){
      vec3 q=normalize(d);
      float w=sin(7.*q.x+2.*q.z+.19*time)+.48*sin(12.*q.z+.15*time);
      float ay=q.y-.268-.11*w;
      float haze=exp(-abs(ay)*12.)*(.65+.19*cos(89.*q.x+.5*time));
      vec3 col=mix(vec3(.94,.795,.89),vec3(.19,.45,.80),smoothstep(-.05,.22,q.y));
      col=mix(col,vec3(.023,.10,.38),smoothstep(.22,.78,q.y));
      col+=vec3(.09,.73,.36)*haze;
      float sun=max(0.,dot(q,normalize(vec3(-.49,.169,-1.))));
      col+=vec3(1.,.72,.31)*pow(sun,144.)+vec3(1.)*smoothstep(.9988,.999,sun);
      gl_FragColor=vec4(col,1.);
    }`,
    }),
  )
  sky.renderOrder = -10
  scene.add(sky)
  const peaks = new Batch()
  // A broken snowline across each ridge avoids a ring of identical cones.
  for (let i = 0; i < 42; i++) {
    const a = (tau * i) / 42,
      r = 67 + rand() * 19,
      h = 11 + rand() * 15,
      w = 9 + rand() * 12
    const x = r * cos(a),
      z = r * sin(a),
      sx = (rand() - 0.5) * w * 0.71
    const ribs = Array.from({ length: 14 }, (_, j) => ({
      limit: 0.46 + rand() * 0.24,
      radius: j % 2 ? 0.9 + rand() * 0.19 : 0.76 + rand() * 0.14,
    }))
    const make = (cap) => {
      const pos = [],
        ix = []
      for (let k = 0; k < 2; k++)
        for (let j = 0; j < ribs.length; j++) {
          const { limit, radius } = ribs[j],
            t = cap ? (k ? 0.998 : limit) : k ? limit : 0
          const u = radius * w * (1 - t),
            v = (j * tau) / ribs.length
          pos.push(cos(v) * u + sx * t, h * t, sin(v) * u)
          const n = (j + 1) % ribs.length,
            m = j + ribs.length,
            o = n + ribs.length
          if (k) ix.push(j, m, o, j, o, n)
        }
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
      geo.setIndex(ix)
      geo.computeVertexNormals()
      peaks.put(geo, cap ? 0xcbe2ff : i % 2 ? 0x7d9dcb : 0x8eafdc, x, -7.4, z, 1)
    }
    make(false)
    make(true)
  }
  const mountains = peaks.mesh(
    new T.MeshLambertMaterial({ vertexColors: true, fog: false, flatShading: true }),
  )
  scene.add(mountains)
  const lake = new T.Mesh(
    new T.PlaneGeometry(230, 322),
    new T.ShaderMaterial({
      uniforms: { time: clock },
      vertexShader: `varying vec2 xz;
      void main(){xz=(modelMatrix*vec4(position,1.)).xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 xz;uniform float time;
      void main(){
        vec2 uv=xz*.43;
        float v=sin(uv.x+sin(uv.y*.75))+cos(uv.y+sin(uv.x*.58));
        float pulse=sin(uv.x*2.+uv.y*8.+time+v);
        vec3 c=mix(vec3(.035,.32,.61),vec3(.33,.83,.92),smoothstep(-1.7,1.6,v));
        c+=.12*smoothstep(.9,1.,pulse)*smoothstep(0.,1.1,v);
        c=mix(c,vec3(.73,.86,.97),smoothstep(13.,59.,distance(cameraPosition.xz,xz)));
        gl_FragColor=vec4(c,1.);
      }`,
    }),
  )
  lake.position.set(0, -3.24, -58)
  lake.rotation.x = -PI / 2
  scene.add(lake)
  const floes = new Batch()
  for (let i = 0; i < 620; i++) {
    const x = rand() * 123 - 61,
      z = rand() * 198 - 153,
      r = 0.27 + rand() ** 3 * 1.58
    floes.put(tube, 0xbbebff, x, -3.2, z, r, 0.19, r * 0.73)
    floes.put(tube, white, x, -3.104, z, r * 0.91, 0.07, r * 0.67)
  }
  scene.add(floes.mesh(lit))
  const coords = []
  for (let i = 0; i < 2420; i++) coords.push(rand() * 46, rand() * 24, rand() * 46)
  const cloud = new T.BufferGeometry()
  cloud.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
  const snow = new T.Points(
    cloud,
    new T.ShaderMaterial({
      uniforms: { time: clock },
      transparent: true,
      depthWrite: false,
      vertexShader: `uniform float time;varying float alpha;
      void main(){
        float k=fract(position.x*8.53);
        vec3 q=position+vec3(.47*time+sin(time+position.z),-time*(.62+k*.87),sin(.7*time+position.x));
        q=mod(q-cameraPosition+vec3(23.,12.,23.),vec3(46.,24.,46.))-vec3(23.,12.,23.);
        vec4 p=viewMatrix*vec4(q+cameraPosition,1.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp((22.+k*38.)/max(1.,-p.z),1.4,8.);
        alpha=.96*smoothstep(1.3,5.,-p.z)*(1.-smoothstep(15.,22.,length(q)));
      }`,
      fragmentShader: `varying float alpha;
      void main(){gl_FragColor=vec4(1.,1.,1.,alpha*(1.-smoothstep(.27,.5,length(gl_PointCoord-.5))));}`,
    }),
  )
  snow.frustumCulled = false
  scene.add(snow)
  return (camera) => {
    sky.position.copy(camera.position)
    mountains.position.set(camera.position.x * 0.88, 0, camera.position.z * 0.88)
  }
}

export function snow(scene, clock, sunset) {
  const rand = rng(2579),
    sky = valley(scene, clock, rand)
  const group = new T.Group(),
    large = []
  group.name = 'Snowbell Village'
  scene.add(group)
  for (const o of islands) group.add(terrain(o, rand))
  const crossings = createBridges(group, bridges)
  // Match the snow cover to the same rise as the timber planks.
  for (const [i, m] of crossings.children.entries()) {
    const b = bridges[i],
      length = hypot(b.x2 - b.x1, b.z2 - b.z1),
      slope = (b.y2 - b.y1) / length
    const caps = new Batch(),
      bays = Math.round((length - 1.58) / 3.64)
    for (const s of [-1, 1]) {
      for (let j = 0; j <= bays; j++) {
        const d = 0.79 + (j * (length - 1.58)) / bays
        caps.put(bead, white, s * (b.width / 2 - 0.23), d * slope + 0.762, -d, 0.24, 0.099, 0.23)
      }
      for (let j = 0; j < length; j++) {
        const d = j + 0.41
        caps.put(
          bead,
          pale,
          s * (b.width / 2 - 0.13),
          d * slope - 0.003,
          -d,
          0.23 + rand() * 0.27,
          0.14,
          0.81,
        )
      }
    }
    m.add(caps.mesh())
  }
  const trees = [christmas(false), christmas(true)],
    man = person(),
    lodges = [0, 1, 2].map(lodge)
  function place(base, item, r, h) {
    const m = base.clone(),
      { x, y, z, s = 1, a = 0 } = item
    m.position.set(x, y, z)
    m.scale.setScalar(s)
    m.rotation.y = a
    group.add(m)
    large.push({ x, z, y, m, r: r * s, h: h * s })
  }
  for (const p of palms) place(trees[+p.lights], p, 1.61, 5.33)
  for (const h of houses) place(lodges[h.tone], h, 4.2, 7.2)
  for (const p of snowfolk) place(man, p, 0.89, 3.04)
  group.add(lanterns())
  return (camera, run, t) => {
    sky(camera)
    const x = run.x,
      z = run.z,
      c = camera.position,
      dx = c.x - x,
      dz = c.z - z,
      d = dx * dx + dz * dz
    for (const obj of large) {
      const k = Math.max(0, Math.min(1, ((obj.x - x) * dx + (obj.z - z) * dz) / Math.max(0.001, d)))
      const hide =
        k > 0.07 &&
        hypot(obj.x - x - k * dx, obj.z - z - k * dz) < obj.r + 0.14 &&
        obj.y + obj.h > run.y + 1.4 + k * (c.y - run.y - 1.4)
      obj.m.visible = !hide && hypot(x - obj.x, z - obj.z) < 79
    }
    crossings.children.forEach((m, i) => {
      const b = bridges[i]
      m.visible = hypot(x - b.x1, z - b.z1) < 71
    })
  }
}
