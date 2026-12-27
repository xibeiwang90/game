// In world space +X is east and -Z is north.  All heights refer to the top surface.
export const bridgeStyle = 'timber'
export const islands = [
  ['start', '椰风湾', 0, 0, 0, 18],
  ['hub', '彩羽广场', 0, -45, 2, 15],
  ['west', '珊瑚花园', -34, -23, 3.8, 12.6],
  ['east', '晴空台地', 34, -23, 1.3, 12.6],
  ['hop', '跳石滩', 0, -70, 2.6, 6.2],
  ['high', '飞鸟台', 3, -86, 3.4, 6.1],
  ['goal', '日落之门', 0, -109, 4.2, 13],
].map(([id, name, x, z, y, r]) => ({ id, name, x, z, y, r }))
const [start, hub, west, east, hop, high, goal] = islands
export const pointOn = (a, b, d) => {
  const l = Math.hypot(b.x - a.x, b.z - a.z)
  return { x: a.x + ((b.x - a.x) * d) / l, z: a.z + ((b.z - a.z) * d) / l, y: a.y }
}
export const paths = []
const trail = (width, ...points) => paths.push({ width, points: points.map((p) => [p.x, p.z]) })
function bridge(a, b, width) {
  const p = pointOn(a, b, a.r - 0.8),
    q = pointOn(b, a, b.r - 0.8)
  trail(width * 0.96, a, p)
  trail(width * 0.96, b, q)
  return { x1: p.x, z1: p.z, y1: p.y, x2: q.x, z2: q.z, y2: q.y, width, a: a.id, b: b.id }
}
export const bridges = [
  bridge(start, hub, 7.4),
  bridge(start, west, 6),
  bridge(start, east, 6),
  bridge(west, hub, 5.8),
  bridge(east, hub, 5.8),
]
export const transfers = []
for (const [a, b] of [
  [hub, hop],
  [hop, high],
  [high, goal],
]) {
  const p = pointOn(a, b, a.r - 1.25),
    q = pointOn(b, a, b.r - 1.25)
  transfers.push({ a: a.id, b: b.id, p, q })
  trail(5.6, a, p)
  trail(5.6, b, q)
}
trail(5.8, start, { x: 0, z: 10 })
trail(5, goal, { x: 0, z: -115 })
trail(4, west, { x: -40, z: -24 })
trail(4, east, { x: 40, z: -24 })
export const palms = []
function grove(o, coords) {
  for (const [dx, dz, s = 1] of coords)
    palms.push({ x: o.x + dx, z: o.z + dz, y: o.y, s, v: palms.length % 4 })
}
grove(start, [
  [-11, 6, 1.45],
  [-13, 3, 1],
  [11, 5, 1.32],
  [14, 4, 0.92],
  [-8, -13, 1.3],
  [8, -13, 1.24],
  [-5, 15, 1.27],
  [8, 13, 0.99],
  [-16, -3, 1.14],
  [15, -4, 1.13],
])
grove(hub, [
  [-11, -6, 1.48],
  [-8, -10, 1.06],
  [11, -5, 1.34],
  [9, -10, 1.54],
  [-6.8, 10, 1.14],
  [7.4, 10, 1.16],
])
grove(west, [
  [-8, -6, 1.46],
  [0.2, -9.2, 1.23],
  [-3.4, 8.5, 1.29],
  [-8, 4, 1.12],
  [10, -0.3, 0.88],
])
grove(east, [
  [8, -6, 1.5],
  [0.2, -9, 1.23],
  [4, 8, 1.29],
  [9, 4, 1.16],
  [-10, -0.14, 0.94],
])
grove(goal, [
  [-8, -6, 1.25],
  [8, -6, 1.15],
  [8, 7, 1.52],
  [-8, 5, 1.53],
])
export const feathers = [hub, west, east].map((o, i) => ({ ...o, i }))
export const exit = { x: 0, y: goal.y, z: -111 }
export const obstacles = [
  { kind: 'log', x: 0, z: -11, y: 0, angle: Math.PI / 2, scale: 1.7 },
  { kind: 'gate', x: 0, z: -37.7, y: 2, angle: Math.PI / 2, scale: 1.65 },
  { kind: 'log', x: -25.8, z: -17.5, y: 3.8, angle: 2.55, scale: 1.42 },
  { kind: 'gate', x: 26.4, z: -17.9, y: 1.3, angle: 0.595, scale: 1.65 },
  { kind: 'gate', x: -10, z: -38.5, y: 2, angle: 0.575, scale: 1.36 },
  { kind: 'log', x: 10, z: -38.5, y: 2, angle: 2.57, scale: 1.62 },
  { kind: 'log', x: 0, z: -104.8, y: 4.2, angle: Math.PI / 2, scale: 1.68 },
]
export const seeds = []
function add(x, y, z) {
  if (seeds.some((s) => Math.hypot(s.x - x, s.z - z) < 1.3)) return
  seeds.push({ x, y, z, id: seeds.length })
}
for (const { a, b } of bridges) {
  const l = islands.find((o) => o.id === a),
    r = islands.find((o) => o.id === b)
  const d = Math.hypot(l.x - r.x, l.z - r.z)
  for (let i = 3; i < d - 2; i += 2.35) {
    const p = pointOn(l, r, i)
    const y = l.y + (r.y - l.y) * Math.max(0, Math.min(1, (i - l.r + 0.8) / (d - r.r - l.r + 1.6)))
    const over = obstacles.some((o) => o.kind === 'log' && Math.hypot(o.x - p.x, o.z - p.z) < 1.85)
    add(p.x, y + (over ? 3.1 : 1.45), p.z)
  }
}
for (const o of [start, west, east, goal]) {
  for (let i = 0; i < 15; i++) {
    const x = o.x + Math.sin((Math.PI * 2 * i) / 15) * o.r * 0.57,
      z = o.z + Math.cos((Math.PI * 2 * i) / 15) * o.r * 0.57
    if (palms.every((p) => Math.hypot(p.x - x, p.z - z) > 1.85)) add(x, o.y + 1.45, z)
  }
}
for (const { p, q } of transfers) {
  for (let i = 1; i < 4; i++) {
    const t = i / 4
    add(p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t + 1.6 + 10 * t * (1 - t), p.z + (q.z - p.z) * t)
  }
}
for (const z of [-48, -50.4, -52.8, -55.2, -70, -86, -101, -103.3, -106.6, -108.7]) {
  const base = z < -95 ? goal : z < -78 ? high : z < -63 ? hop : hub
  add(base.x, base.y + 1.45, z)
}
