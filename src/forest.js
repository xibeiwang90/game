import { shortTrees } from './forest-timber.js'
import { woodland } from './forest-woodland.js'

// The first three overlapping clearings share one walkable forest floor.
const islands = [
  ['start', '蘑菇林', 0, -5, 0, 19],
  ['west', '蓝铃花谷', -25, -12, 0, 14],
  ['east', '蜜光花甸', 25, -12, 0, 14],
  ['hub', '古树庭院', 0, -43, 0.45, 14],
  ['hop', '苔石台', 0, -68, 0.93, 6.4],
  ['goal', '星叶拱门', 0, -93, 1.47, 13],
].map(([id, name, x, z, y, r]) => ({ id, name, x, z, y, r }))
const [start, west, east, hub, hop, goal] = islands
const feathers = [hub, west, east].map((p, i) => ({ ...p, i }))
const exit = { x: 0, z: -94, y: goal.y }
const bridges = [{ x1: 0, z1: -23.1, y1: 0, x2: 0, z2: -29.9, y2: hub.y, width: 6.3, a: 'start', b: 'hub' }]
const transfers = [
  [hub, hop],
  [hop, goal],
].map(([a, b]) => ({
  a: a.id,
  b: b.id,
  p: { x: 0, y: a.y, z: a.z - a.r + 1.25 },
  q: { x: 0, y: b.y, z: b.z + b.r - 1.25 },
}))
const paths = []
function trail(width, ...points) {
  paths.push({ width, points })
}
trail(5.7, [0, 9], [0.5, 4], [0, 1], [0, -12], [-0.65, -18], [0, -24])
trail(5.15, [-31, -12], [-24, -12.3], [-13, -12], [0, -12], [12, -12], [23, -11.85], [31, -13])
trail(3.1, [-24, -12], [-22, -6], [-16, -4], [-11, -4], [-6, 3], [0, 4])
trail(3.1, [0, 4], [7, 4], [12, -3], [18, -4], [24, -7], [25, -12])
trail(5.3, [0, -29], [0, -36], [0, -43], [0.63, -49], [0, -57])
trail(3.6, [0, -61.6], [0, -74.4])
trail(5.35, [0, -80], [0, -94], [-0.7, -101])
const obstacles = [
  ['log', 0, -6.8, start, 1.42],
  ['gate', 13, -12, east, 1.58],
  ['log', -13, -12, west, 1.53],
  ['gate', 0, -35, hub, 1.72],
  ['log', 0, -86, goal, 1.38],
].map(([kind, x, z, o, scale]) => ({
  forest: true,
  kind,
  x,
  z,
  y: o.y,
  scale,
  angle: x === 0 ? Math.PI / 2 : 0,
}))
const palms = []
function grove(o, points) {
  for (const [x, z, s = 1] of points) palms.push({ x, z, y: o.y, s: 2.79 * s, v: palms.length % 4 })
}
grove(start, [
  [-5.45, -3, 1.04],
  [5.85, -3.9, 1.32],
  [-10.68, 3.96, 0.94],
  [12.43, 4.05, 0.93],
  [-11, 7.6, 0.84],
  [9, 9.8, 0.91],
  [-6.5, 10.15, 0.95],
  [6.35, 10.9, 0.9],
  [-6.63, -18.32, 1.28],
  [6.25, -18.01, 1.22],
  [-12.6, -17.2, 0.87],
  [11.65, -18, 1.13],
])
grove(west, [
  [-16.22, -7.91, 0.78],
  [-19.8, -19, 1.39],
  [-26, -22.65, 0.95],
  [-33.6, -17.35, 1.33],
  [-35.5, -7.7, 0.87],
  [-27.3, -3.5, 1.16],
  [-21.68, -15.94, 0.76],
])
grove(east, [
  [16.01, -7.82, 0.79],
  [19.3, -17.87, 1.25],
  [24.7, -22.13, 0.87],
  [33.09, -18.2, 1.1],
  [35.3, -6.73, 0.96],
  [24.2, -2.28, 0.997],
  [30.34, -6.39, 0.77],
])
grove(hub, [
  [-6.5, -34.85, 1.31],
  [6.19, -34.3, 1.1],
  [-10.2, -43, 0.95],
  [9.91, -42.76, 1.53],
  [-5.86, -51.7, 1.25],
  [6, -50.78, 1.04],
])
grove(goal, [
  [-6.82, -86.2, 1.22],
  [7.38, -86.75, 1.22],
  [-9.7, -95],
  [9.9, -93.6],
  [-5.86, -101, 1.29],
  [5.54, -100, 1.36],
])
const seeds = []
function add(x, z, y) {
  if (seeds.some((p) => Math.hypot(p.x - x, p.z - z) < 1.48)) return
  if (palms.some((p) => Math.hypot(p.x - x, p.z - z) < 0.35 * p.s + 1.27)) return
  seeds.push({ x, z, y, id: seeds.length })
}
for (const { width, points } of paths) {
  let next = width > 4 ? 1.25 : 1.93
  for (let i = 1; i < points.length; i++) {
    const [x0, z0] = points[i - 1],
      dx = points[i][0] - x0,
      dz = points[i][1] - z0
    const length = Math.hypot(dx, dz)
    for (; next < length; next += 2.35) {
      const x = x0 + (dx * next) / length,
        z = z0 + (dz * next) / length
      const g = islands.find((o) => (o.x - x) ** 2 + (o.z - z) ** 2 < (o.r - 0.32) ** 2)
      if (!g || Math.hypot(x, z - 2.8) < 2.65 || feathers.some((f) => Math.hypot(f.x - x, f.z - z) < 2.7))
        continue
      if (transfers.some(({ p, q }) => Math.min(Math.abs(p.z - z), Math.abs(q.z - z)) < 1)) continue
      const jump = obstacles.some((o) => o.kind === 'log' && Math.hypot(o.x - x, o.z - z) < 2)
      add(x, z, g.y + (jump ? 3.5 : 1.47))
    }
    next -= length
  }
}
for (let i = 0; i < 3; i++) add(0, -24.3 - 2.06 * i, 1.52 + 0.16 * i)
for (const { p, q } of transfers)
  for (const t of [0.25, 0.5, 0.75])
    add(0, p.z + (q.z - p.z) * t, p.y + (q.y - p.y) * t + 1.62 + 10 * t * (1 - t))
for (const g of [west, east, hub, goal]) {
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8
    add(g.x + Math.cos(a) * 7.65, g.z + Math.sin(a) * 7.65, g.y + 1.48)
  }
}

export const forestMap = {
  bridgeStyle: 'brook',
  islands,
  paths,
  bridges,
  palms,
  obstacles,
  feathers,
  transfers,
  exit,
  seeds,
  solids: [],
}
forestMap.trees = shortTrees(forestMap)
export function forest(scene, clock, sunset) {
  return woodland(scene, clock, forestMap)
}
