/**
 * A northbound delivery run. Each row is a level rest area, then a bank of
 * packed snow leads up/down to the next one. Lakes share one physical surface
 * across all their marker positions so skaters can take a wide line.
 */
const { hypot, atan2, sin, cos, PI } = Math
export const names = [
  '雪铃驿站',
  '松果坡',
  '云杉滑雪场',
  '蓝镜湖',
  '雪橇谷',
  '山间集市',
  '暖灯巷',
  '白鹭峡',
  '云端缆车站',
  '天际雪道',
  '水晶峡湾',
  '星灯广场',
  '极光之门',
]
const plan = [
  // zone, x, z, height, action, platform radius, optional spring to next
  [0, 0, 2.8, 0, 'start', 21],
  [0, 0, -49, 2, 'parcel'],
  [0, -9, -102, 6, 'slalom'],
  [1, -53, -134, 10, 'path'],
  [1, -111, -134, 14, 'post'],
  [1, -152, -175, 18, 'friend1', 21],
  [1, -208, -175, 22, 'jump'],
  [2, -246, -214, 26, 'parcel'],
  [2, -246, -271, 20, 'slalom'],
  [2, -205, -305, 15, 'slalom'],
  [3, -154, -305, 11, 'ice'],
  [3, -102, -314, 11, 'slalom'],
  [3, -50, -297, 11, 'slalom'],
  [3, 2, -314, 11, 'slalom'],
  [3, 54, -298, 11, 'slalom'],
  [3, 106, -305, 11, 'snow'],
  [4, 158, -305, 12, 'post'],
  [4, 199, -347, 17, 'jump'],
  [4, 199, -400, 22, 'path', 17, true],
  [4, 167, -432, 24, 'path', 17],
  [5, 111, -432, 22, 'parcel'],
  [5, 68, -473, 20, 'slalom', 20],
  [5, 11, -473, 18, 'path'],
  [5, -41, -473, 18, 'post', 21],
  [6, -83, -433, 18, 'path'],
  [6, -137, -433, 21, 'friend2', 21],
  [6, -178, -474, 24, 'parcel'],
  [7, -235, -474, 27, 'path', 17, true],
  [7, -235, -519, 30, 'path', 17],
  [7, -221, -573, 34, 'slalom'],
  [8, -176, -608, 38, 'post'],
  [8, -120, -608, 41, 'path', 21],
  [8, -68, -608, 44, 'parcel'],
  [8, -23, -648, 47, 'path', 18],
  [9, 35, -648, 42, 'slalom'],
  [9, 92, -635, 36, 'jump'],
  [9, 145, -650, 31, 'slalom'],
  [9, 182, -695, 25, 'slalom'],
  [9, 165, -751, 20, 'jump'],
  [10, 125, -805, 14, 'ice'],
  [10, 70, -797, 14, 'slalom'],
  [10, 14, -814, 14, 'slalom'],
  [10, -40, -805, 14, 'snow'],
  [11, -85, -847, 18, 'post'],
  [11, -85, -901, 22, 'path', 19],
  [11, -41, -941, 25, 'friend0', 22],
  [11, 16, -941, 25, 'parcel'],
  [11, 68, -967, 27, 'path', 17, true],
  [12, 68, -1012, 29, 'path', 17],
  [12, 48, -1064, 33, 'slalom'],
  [12, 4, -1101, 36, 'post'],
  [12, 4, -1154, 38, 'end', 23],
]
const islands = [],
  paths = [],
  bridges = [],
  route = [],
  transfers = [],
  seeds = [],
  feathers = []
const boxes = [],
  solids = [],
  palms = [],
  obstacles = []
export const stations = [],
  runs = [],
  lakes = []
const ids = { start: 'start', end: 'goal', friend0: 'hub', friend1: 'west', friend2: 'east' }
const lakeZone = (zone) => zone === 3 || zone === 10
let previous, lake
for (const [index, [zone, x, z, y, kind, r = 16, spring]] of plan.entries()) {
  const name = names[zone],
    id = ids[kind] || 'snow-' + index
  const station = { x, z, y, name, id, kind, r, zone, index, spring }
  if (kind === 'ice') {
    const [, end] = plan.find((p) => p[0] === zone && p[4] === 'snow')
    const w = Math.abs(x - end),
      d = 59
    lake = { id: 'lake-' + zone, x: (x + end) / 2, y, z, name, r: d / 2, w, d, zone }
    islands.push(lake)
    lakes.push(lake)
    // Match rink() from the base to the snow cap. Keep the two entrances clear.
    const rim = { y: y - 0.07, h: 1.145, impact: 'rail' }
    for (const s of [-1, 1]) {
      boxes.push({ ...rim, x: lake.x, z: z + s * (d / 2 - 0.59), w, d: 0.92 })
      for (const t of [-1, 1])
        boxes.push({ ...rim, x: lake.x + t * (w / 2 - 0.49), z: z + s * 21, w: 0.93, d: 17 })
    }
  }
  if (!lakeZone(zone) || kind === 'ice' || kind === 'snow') islands.push({ x, z, y, name, id, r })
  if (kind.startsWith('friend')) {
    const i = +kind.at(-1)
    feathers[i] = { x, z, y, name, id, r, i }
  }
  if (previous) {
    const a = previous,
      b = station
    const length = hypot(x - a.x, z - a.z),
      dx = (x - a.x) / length,
      dz = (z - a.z) / length
    const acrossIce = lakeZone(zone) && a.zone === zone
    const from = a.r,
      to = length - r
    const ang = atan2(-dx, -dz)
    const pos = (d, h) => ({ x: a.x + dx * d, z: a.z + dz * d, y: h })
    const start = pos(from, a.y),
      end = pos(to, y)
    const run = { a, b, length, dx, dz, ang, from, to, acrossIce }
    a.out = ang
    b.in = ang
    runs.push(run)
    const merge = (l, u, h1, h2, width, slopeZone) => {
      const p = pos(l),
        q = pos(u)
      bridges.push({
        x1: p.x,
        z1: p.z,
        y1: h1,
        x2: q.x,
        z2: q.z,
        y2: h2,
        width,
        slopeZone,
        a: a.id,
        b: id,
        name: a.name,
      })
    }
    const trail = (p, q) =>
      paths.push({
        width: 7.6,
        points: [
          [p.x, p.z],
          [q.x, q.z],
        ],
      })
    if (a.spring) {
      const p = pos(from - 2.6, a.y),
        q = pos(to + 2.6, y)
      transfers.push({ a: a.id, b: id, p, q })
      route.push({ ...p, name: a.name, kind: 'launch' }, { ...q, name, kind: 'land' })
      trail(a, p)
      trail(q, b)
    } else if (!acrossIce) {
      // The flat aprons fill the crescent between the circular plaza and
      // straight ski slope. They keep the centre line perfectly continuous.
      merge(from, to, a.y, y, 14, a.zone)
      merge(from - 2, from + 0.002, a.y, a.y, 14)
      merge(to - 0.002, to + 2, y, y, 14)
      trail(a, start)
      trail(end, b)
    } else trail(a, b)
    const count = a.spring ? 2 : 5
    for (let i = 0; i < count; i++) {
      const d = a.spring ? (i ? length - 7 : 7) : ((i + 1) * length) / (count + 1)
      const k = Math.max(0, Math.min(1, (d - from) / (to - from)))
      seeds.push({ ...pos(d, a.y + k * (y - a.y) + 1.45), id: seeds.length })
    }
  }
  route.push({ x, z, y, name, kind })
  stations.push(station)
  previous = station
}
const { x, y, z } = previous
export const alpineMap = {
  route,
  islands,
  paths,
  bridges,
  transfers,
  seeds,
  feathers,
  boxes,
  solids,
  palms,
  obstacles,
  exit: { x, y, z },
}

// Scatter only on free snow, away from both arms of a bend. These are planned
// with the map so the collision hulls are identical before and after rendering.
export const furnishings = []
const sizes = {
  chalet: [4.48, 11],
  spruce: [2, 7.15],
  lantern: [0.42, 5.3],
  stall: [3.12, 5.3],
  snowman: [1.14, 4.3],
  crystal: [3.07, 9.1],
  sleigh: [2.2, 3.58],
  festoon: [0.36, 9.4],
}
function put(at, type, x, z, angle, scale = 1, tone = 0) {
  const [radius, height] = sizes[type]
  furnishings.push({
    type,
    x,
    y: at.y,
    z,
    angle,
    scale,
    tone,
    radius: radius * scale,
    height: height * scale,
  })
  if (type === 'spruce') palms.push({ x, z, y: at.y, s: scale })
  else if (type === 'festoon') {
    for (const s of [-1, 1])
      solids.push({ x: x + s * 7.96 * cos(angle), z: z - s * 7.96 * sin(angle), r: 0.85 })
  } else solids.push({ x, z, r: radius * scale + 0.48 })
}
const start = stations[0]
put(start, 'chalet', -12.2, -5.7, 0.68, 1.18, 3)
put(start, 'chalet', 12.1, -7.3, -0.61, 1.05, 2)
put(start, 'spruce', -7.6, -10.8, 0, 1.31, 1)
put(start, 'spruce', 6.74, -12.8, 0, 1.04, 1)
put(start, 'spruce', -15.7, 3.84, 0, 1.21)
put(start, 'spruce', 16.1, 4.65, 0, 1.3)
put(start, 'snowman', 6.8, -1.97, -0.46, 0.89)
put(start, 'sleigh', -6.55, 0.34, 0.66, 0.92)
put(start, 'lantern', -4.69, -6.25, 0, 1.04)
put(start, 'lantern', 4.86, -7.46, 0, 1)
put(start, 'festoon', 0, -16.54, 0)

const venues = [
  ['chalet', 'spruce', 'snowman', 'lantern'],
  ['spruce', 'spruce', 'chalet', 'snowman', 'spruce'],
  ['spruce', 'sleigh', 'spruce', 'lantern', 'snowman'],
  ['crystal', 'spruce', 'lantern'],
  ['sleigh', 'spruce', 'snowman', 'chalet'],
  ['stall', 'stall', 'chalet', 'stall', 'lantern'],
  ['chalet', 'lantern', 'snowman', 'chalet', 'spruce'],
  ['spruce', 'crystal', 'spruce', 'lantern'],
  ['chalet', 'spruce', 'sleigh', 'lantern', 'snowman'],
  ['spruce', 'snowman', 'crystal', 'spruce'],
  ['crystal', 'lantern', 'crystal'],
  ['spruce', 'chalet', 'lantern', 'snowman', 'stall'],
  ['crystal', 'spruce', 'lantern', 'spruce', 'crystal'],
]
for (const o of stations.slice(1)) {
  const { zone, index, x, z, r } = o
  if (lakeZone(zone)) continue
  const open = []
  function park(type, angle, scale, tone, fixed) {
    const radius = sizes[type][0] * scale
    const range = fixed || r - radius * 0.83 - 1.16
    const u = x + sin(angle) * range,
      v = z + cos(angle) * range
    for (const a of [o.in, o.out == null ? null : o.out + PI]) {
      if (a != null && cos(a - angle) > 0 && Math.abs(sin(a - angle)) * range < radius + 5.6) return
    }
    if (open.some((loc) => hypot(loc.u - u, loc.v - v) < loc.radius + radius + 0.6)) return
    open.push({ u, v, radius })
    put(o, type, u, v, angle + PI, scale, tone)
  }
  const inAngle = o.in || 0
  if (o.kind === 'friend0') park('spruce', PI, 2.48, 1, 15.9)
  if (o.kind === 'friend1') park('spruce', -PI * 0.94, 1.91, 1, 15.24)
  if (o.kind === 'friend2') park('chalet', PI, 1.33, 3, 14.58)
  if (o.kind === 'end')
    for (const s of [-1, 1]) {
      park('spruce', s * 2.47, 1.98, 1, 17.8)
      park('crystal', s * 1.82, 1.47, 1, 16.6)
    }
  const options = venues[zone]
  for (let i = 0; i < 12; i++) {
    const type = options[(index + i) % options.length]
    const scale =
      type === 'chalet'
        ? 0.97
        : type === 'spruce'
          ? 0.96 + 0.54 * (0.5 + 0.5 * sin(index * 20 + i * 13))
          : type === 'lantern'
            ? 1.03
            : 0.83 + 0.113 * cos(index * 34 + i * 15)
    const tone =
      type === 'stall'
        ? (index + i * 2) % 3
        : type === 'chalet'
          ? index % 4
          : type === 'spruce'
            ? +(zone === 11 || zone === 12 || (index + i) % 4 === 0)
            : +(zone === 12 || i % 2 === 0)
    park(type, inAngle + i * 2.4 + (index % 4) * 0.31 + 1.61, scale, tone)
  }
}
for (const lake of lakes) {
  for (const s of [-1, 1]) {
    const count = Math.round(lake.w / 13)
    for (let j = 0; j < count; j++) {
      const u = lake.x + ((j + 0.5) / count - 0.5) * lake.w
      const type = j % 3 === 1 ? 'spruce' : j % 3 === 2 && lake.zone === 3 ? 'snowman' : 'crystal'
      put(
        lake,
        type,
        u,
        lake.z + s * (24.8 + 1.17 * sin(j)),
        s < 0 ? 0 : PI,
        0.88 + 0.44 * (0.5 + 0.5 * cos(j * 24 + s)),
        +(lake.zone === 10),
      )
    }
  }
}
for (const { a, b, dx, dz, ang, acrossIce } of runs) {
  if (a.spring || acrossIce) continue
  if ([4, 7, 17, 21, 23, 25, 31, 34, 44, 46, 50].includes(a.index)) {
    const d = a.r - 3.22
    put(a, 'festoon', a.x + dx * d, a.z + dz * d, ang, 1, +[2, 8, 9].includes(a.zone))
  }
}
