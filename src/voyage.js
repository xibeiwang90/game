import { oceanStage } from './voyage-stage.js'

// Compass headings in degrees, distance in metres, height, event, shoreline and radius.
// The promenade follows the same centre lines used to place ramps and navigation points.
const chart = [
  [
    '椰风湾',
    'beach',
    [0, 46, 0, 'shell', 'sand', 16],
    [22, 50, 2, 'gust', 'pier', 15],
    [22, 60, 1, 'path', 'sand', 20],
    [66, 49, 4, 'jump', 'pier', 14],
    [66, 54, 2, 'beacon', 'grass', 17],
  ],
  [
    '珊瑚花园',
    'coral',
    [98, 49, 0, 'path', 'coral', 15],
    [56, 52, 1, 'path', 'sand', 17],
    [5, 51, 3, 'path', 'pier', 14],
    [5, 34, 4, 'path', 'leap', 14],
    [-33, 54, 5, 'friend1', 'coral', 20],
  ],
  [
    '断桅礁',
    'wreck',
    [-75, 50, 3, 'path', 'pier', 13],
    [-75, 48, 1, 'shell', 'rock', 16],
    [-40, 50, 0, 'path', 'planks', 17],
    [0, 48, 2, 'gust', 'sand', 15],
    [0, 63, 3, 'path', 'planks', 16],
  ],
  [
    '潮汐石门',
    'arch',
    [0, 52, 4, 'beacon', 'rock', 16],
    [-43, 55, 6, 'path', 'pier', 11],
    [-43, 28, 5, 'path', 'leap', 11],
    [-92, 44, 7, 'jump', 'rock', 15],
    [-92, 56, 10, 'path', 'grass', 18],
  ],
  [
    '蓝鲸瀑布',
    'falls',
    [-114, 55, 12, 'path', 'pier', 17],
    [-75, 52, 15, 'shell', 'grass', 15],
    [-38, 49, 19, 'gust', 'rock', 15],
    [-38, 64, 22, 'path', 'grass', 21],
    [14, 53, 26, 'path', 'pier', 17],
  ],
  [
    '晴空台地',
    'sky',
    [56, 51, 28, 'beacon', 'grass', 15],
    [92, 47, 30, 'path', 'rock', 10],
    [92, 28, 31, 'path', 'leap', 11],
    [54, 56, 33, 'path', 'pier', 16],
    [0, 55, 34, 'friend2', 'grass', 20],
  ],
  [
    '熔岩海岬',
    'lava',
    [-48, 56, 31, 'path', 'rock', 16],
    [-92, 51, 27, 'jump', 'planks', 17],
    [-92, 56, 22, 'path', 'lava', 16],
    [-60, 54, 20, 'path', 'rock', 13],
    [-15, 50, 24, 'shell', 'pier', 16],
  ],
  [
    '火山环道',
    'crater',
    [23, 55, 28, 'gust', 'lava', 18],
    [23, 61, 32, 'path', 'rock', 18],
    [63, 49, 35, 'path', 'lava', 13],
    [63, 34, 36, 'path', 'leap', 14],
    [99, 51, 34, 'beacon', 'rock', 17],
  ],
  [
    '翡翠泻湖',
    'lagoon',
    [111, 55, 29, 'path', 'grass', 15],
    [76, 56, 24, 'gust', 'pier', 14],
    [76, 62, 18, 'path', 'grass', 18],
    [37, 60, 12, 'jump', 'coral', 15],
    [37, 57, 7, 'path', 'sand', 17],
  ],
  [
    '彩羽广场',
    'plaza',
    [-6, 55, 4, 'path', 'pier', 16],
    [-52, 48, 3, 'path', 'tile', 15],
    [-52, 57, 3, 'friend0', 'grass', 21],
    [-15, 51, 5, 'path', 'tile', 14],
    [32, 51, 3, 'shell', 'pier', 15],
  ],
  [
    '灯塔渔港',
    'port',
    [85, 51, 1, 'path', 'planks', 13],
    [85, 32, 2, 'path', 'leap', 12],
    [48, 49, 3, 'gust', 'pier', 14],
    [48, 60, 2, 'path', 'planks', 18],
    [0, 52, 4, 'beacon', 'tile', 16],
  ],
  [
    '日落宝藏湾',
    'gold',
    [-52, 52, 7, 'path', 'sand', 17],
    [-52, 50, 9, 'path', 'pier', 12],
    [0, 31, 10, 'path', 'leap', 12],
    [0, 49, 9, 'gust', 'tile', 15],
    [0, 57, 8, 'end', 'sand', 21],
  ],
]
const { sin, cos, hypot, PI } = Math
const islands = [],
  paths = [],
  bridges = [],
  transfers = [],
  feathers = [],
  seeds = [],
  route = [],
  obstacles = [],
  palms = [],
  solids = []
const waypoint = (p, kind, name) => ({ x: p.x, z: p.z, y: p.y, name, kind })
const offset = (p, d, h, side = 0) => ({
  x: p.x + sin(h) * d + cos(h) * side,
  z: p.z - cos(h) * d + sin(h) * side,
  y: p.y,
})
const bearing = (a, b) => Math.atan2(b.x - a.x, a.z - b.z)
const distance = (a, b) => hypot(b.x - a.x, b.z - a.z)
const seed = (p, lift = 1.48) => seeds.push({ x: p.x, z: p.z, y: p.y + lift, id: seeds.length })
function isle(pos, name, zone, kind, r) {
  const id =
    { start: 'start', friend0: 'hub', friend1: 'west', friend2: 'east', end: 'goal' }[kind] ||
    'isle' + islands.length
  const o = { ...pos, name, zone, kind, id, r, index: islands.length, trails: [] }
  islands.push(o)
  if (kind.startsWith('friend')) {
    const i = Number(kind.at(-1))
    feathers[i] = { x: o.x, y: o.y, z: o.z, r, i, name, id }
  }
  if (kind !== 'detour') route.push(waypoint(o, kind, name))
  return o
}
function link(a, b, type, branch = false) {
  const h = bearing(a, b)
  const leap = type === 'leap',
    pier = type === 'pier'
  const width = branch ? 6.3 : pier ? 7.8 : leap ? 6 : type === 'planks' ? 10.4 : Math.min(15.8, a.r, b.r)
  const lane = branch ? 4.2 : Math.min(7.8, width * 0.9)
  for (const [o, dir] of [
    [a, h],
    [b, h + PI],
  ]) {
    const e = offset(o, o.r, dir)
    o.trails.push({ h: dir, width: lane, branch })
    paths.push({
      width: lane,
      points: [
        [o.x, o.z],
        [e.x, e.z],
      ],
    })
  }
  if (!branch) {
    if (a.kind === 'jump') {
      for (const side of [-1, 1])
        obstacles.push({ ...offset(a, 0, h, side * 5.4), kind: 'log', angle: PI / 2 - h, scale: 1.26 })
    }
    if ([6, 20, 33, 46].includes(a.index))
      obstacles.push({ ...offset(a, 8, h, -4.63), kind: 'gate', angle: PI / 2 - h, scale: 1.4 })
    if (a.kind !== 'jump' && !leap) seed(offset(a, 7.5, h))
  }
  if (leap) {
    const p = offset(a, a.r - 1.65, h),
      q = offset(b, b.r - 1.65, h + PI)
    transfers.push({ a: a.id, b: b.id, p, q })
    route.splice(-1, 0, waypoint(p, 'launch', a.name), waypoint(q, 'land', b.name))
    const mid = offset(p, distance(p, q) / 2, h)
    seed({ ...mid, y: (a.y + b.y) / 2 }, 4.15)
    return
  }
  const inshore = (r) => r - Math.sqrt(r * r - (width * width) / 4) + 0.17
  const p = offset(a, a.r - inshore(a.r), h),
    q = offset(b, b.r - inshore(b.r), h + PI)
  const arch =
    !branch && type === 'rock' && ['arch', 'sky', 'falls'].includes(b.zone) ? Math.min(1, width / 13.2) : 0
  if (arch) {
    for (const side of [-1, 1]) {
      const base = offset(p, distance(p, q) / 2, h, side * 5.5 * arch)
      solids.push({ x: base.x, z: base.z, r: 1.22 * arch + 0.5 })
    }
  }
  bridges.push({
    x1: p.x,
    y1: p.y,
    z1: p.z,
    x2: q.x,
    y2: q.y,
    z2: q.z,
    width,
    a: a.id,
    b: b.id,
    name: b.name,
    type,
    branch,
    arch,
  })
  for (const t of branch ? [0.5] : [0.44, 0.56]) {
    const spot = offset(p, distance(p, q) * t, h)
    seed({ ...spot, y: p.y + (q.y - p.y) * t })
  }
}
let last = isle({ x: 0, y: 0, z: 2.8 }, chart[0][0], chart[0][1], 'start', 18)
for (const [name, zone, ...legs] of chart) {
  for (const [angle, d, y, kind, type, r] of legs) {
    const next = isle({ ...offset(last, d, (angle * PI) / 180), y }, name, zone, kind, r)
    link(last, next, type)
    last = next
  }
}
const exit = { x: last.x, y: last.y, z: last.z }
// Alternate paths lead to a little treasure island before joining the main line again.
for (const [i, side] of [
  [2, -1],
  [11, 1],
  [22, -1],
  [31, 1],
  [41, -1],
  [52, 1],
]) {
  const a = islands[i],
    b = islands[i + 1]
  const centre = offset(a, distance(a, b) / 2, bearing(a, b), side * 33)
  const c = isle({ ...centre, y: (a.y + b.y) / 2 + 2 }, a.name, a.zone, 'detour', 11)
  link(a, c, 'pier', true)
  link(c, b, 'rock', true)
  for (let j = -2; j <= 2; j++) seed(offset(c, j * 2.15, bearing(a, b)))
}
// Keep all terrain dressing outside the traversable lanes, including secondary paths.
for (const o of islands) {
  const { index: i, zone, r } = o
  o.dress = []
  const count = r > 16 ? 10 : 8
  for (let j = 0; j < count; j++) {
    const a = (j * 2 * PI) / count + i * 1.1 + 0.18
    const d = r * (0.72 + 0.105 * sin(173 * i + j * 94))
    const gap = Math.min(
      ...o.trails.map(({ h, width }) => d * (cos(h - a) > 0 ? Math.abs(sin(h - a)) : 1) - width * 0.5),
    )
    if (gap < 2.1 || (o.kind === 'end' && Math.abs(sin(a) * d) < 7)) continue
    const p = offset(o, d, a),
      s = 0.95 + 0.32 * cos(i + j * 5)
    const palm = !['crater', 'lava', 'arch', 'sky'].includes(zone) && (i + j) % 3 !== 0
    if (palm) palms.push({ ...p, s, v: (i + j) % 4 })
    const type = palm
      ? 'palm'
      : ['coral', 'lagoon', 'beach'].includes(zone)
        ? 'coral'
        : ['port', 'plaza', 'gold'].includes(zone)
          ? 'stall'
          : zone === 'wreck'
            ? 'cargo'
            : 'stone'
    if (!palm) solids.push({ ...p, r: (type === 'stall' ? 1.52 : 1.08) * s + 0.52 })
    o.dress.push({ ...p, s, a, type, v: (i + j) % 4 })
  }
}
export const voyageMap = {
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
  route,
}
export function voyage(scene, time, sunset) {
  return oceanStage(scene, time, sunset, voyageMap)
}
