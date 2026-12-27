import { buildEstate } from './estate-scene.js'
import { furnish } from './estate-layout.js'

// Every room has its own local plan. Entrances are centred on their wall,
// so the same plan describes the floor, the opening, and the playable route.
const islands = [],
  bridges = [],
  boxes = [],
  paths = [],
  route = [],
  transfers = [],
  seeds = []
const feathers = Array(3)
const spacing = 96
function room(id, name, col, row, y, w, d, theme, walk) {
  const r = {
    id,
    name,
    x: spacing * col,
    z: -28 - spacing * row,
    y,
    w,
    d,
    r: Math.min(w, d) / 2,
    theme,
    doors: [],
  }
  islands.push(r)
  r.walk = walk.map(([x, z, kind = 'path']) => ({
    x: r.x + x,
    y,
    z: kind === 'start' ? 2.8 : r.z + z,
    name,
    kind,
  }))
}

room('start', '阳光客厅', 0, 0, 0, 68, 90, 'lounge', [
  [0, 30.8, 'start'],
  [0, 14, 'jump'],
  [0, 0],
  [-20, 0, 'key'],
])
room('glass', '薄荷花房', -1, 0, 2.4, 71, 54, 'garden', [
  [20, 0],
  [9, -15],
  [-9, -15],
  [-20, 0],
])
room('dining', '草莓餐厅', -2, 0, 2.4, 70, 74, 'dinner', [
  [21, 0, 'wind'],
  [-13, 0],
  [-13, -16],
  [0, -23],
])
room('west', '蜂蜜厨房', -2, 1, 0, 68, 70, 'kitchen', [
  [0, 22, 'duck'],
  [0, 0, 'friend1'],
  [-21, 0],
])
room('pantry', '曲奇工坊', -3, 1, 0, 78, 66, 'bakery', [
  [22, 0],
  [9, 15],
  [-13, 15, 'key'],
  [-13, -12],
  [0, -21],
])
room('tea', '玫瑰茶室', -3, 2, 4.6, 67, 70, 'tea', [
  [0, 19, 'bounce'],
  [0, 0],
  [20, 0],
])
room('station', '发条车站', -2, 2, 6, 90, 56, 'station', [
  [-28, 0, 'wind'],
  [-13, 0],
  [0, -12],
  [13, 0],
  [27, 0, 'jump'],
])
room('village', '积木小镇', -1, 2, 6.6, 90, 76, 'town', [
  [-23, 0],
  [-11, -15],
  [14, -15],
  [14, 10],
  [0, 19],
])
room('orbit', '火箭基地', -1, 1, 10, 60, 72, 'space', [
  [0, -19, 'duck'],
  [0, 0],
  [19, 0, 'key'],
])
room('sky', '云朵走廊', 0, 1, 14.4, 72, 59, 'sky', [
  [-18, 0],
  [-5, 11],
  [12, 11],
  [12, -10],
  [0, -18],
])
room('plush', '玩偶乐园', 0, 2, 16, 71, 68, 'dolls', [
  [0, 19, 'wind'],
  [0, 0],
  [20, 0, 'bounce'],
])
room('east', '星星卧室', 1, 2, 16, 78, 90, 'bedroom', [
  [-21, 0],
  [0, 0, 'friend2'],
  [0, -25],
])
room('map', '星图瞭望台', 1, 3, 16.6, 72, 90, 'stars', [
  [0, 23],
  [-14, 11],
  [-14, -11, 'key'],
  [9, -11],
  [21, 0],
])
room('studio', '彩虹画室', 2, 3, 11, 76, 64, 'art', [
  [-21, 0, 'jump'],
  [0, 0],
  [0, -19],
])
room('orchard', '柠檬暖房', 2, 4, 8.4, 69, 78, 'orchard', [
  [0, 23, 'wind'],
  [0, 0],
  [-17, 0],
])
room('vista', '阳光观景廊', 1, 4, 12, 79, 48, 'vista', [
  [24, 0],
  [12, -10],
  [-12, -10, 'duck'],
  [-24, 0],
])
room('clock', '钟摆阁楼', 0, 4, 12, 73, 62, 'clock', [
  [21, 0, 'key'],
  [0, 0],
  [0, 19, 'bounce'],
])
room('hub', '故事书房', 0, 3, 7, 75, 67, 'library', [
  [0, -19],
  [0, 0, 'friend0'],
  [-20, 0],
])
room('stage', '小熊剧院', -1, 3, 4, 66, 72, 'theatre', [
  [20, 0, 'wind'],
  [7, 14],
  [-11, 14],
  [-11, -10],
  [0, -21],
])
room('music', '乐器收藏厅', -1, 4, 4, 90, 67, 'music', [
  [0, 20, 'jump'],
  [0, 0],
  [-25, 0, 'key'],
])
room('piano', '黑白琴廊', -2, 4, 4.6, 90, 60, 'piano', [
  [25, 0, 'duck'],
  [0, 0],
  [0, -19],
])
room('party', '气球舞厅', -2, 5, 0, 72, 73, 'dance', [
  [0, 22, 'wind'],
  [-15, 6],
  [-15, -12],
  [8, -12],
  [22, 0],
])
room('goal', '生日音乐厅', -1, 5, 0, 72, 81, 'final', [
  [-21, 0, 'bounce'],
  [0, 0],
  [0, -22, 'end'],
])

const lerp = (a, b, t) => a + (b - a) * t
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const gateWidth = 14
function wallBox(x, z, w, d) {
  boxes.push({ x, z, w, d })
}
function connect(a, b) {
  const sx = Math.sign(b.x - a.x),
    sz = Math.sign(b.z - a.z)
  const x1 = a.x + (sx * a.w) / 2,
    z1 = a.z + (sz * a.d) / 2,
    x2 = b.x - (sx * b.w) / 2,
    z2 = b.z - (sz * b.d) / 2
  a.doors.push([sx, sz])
  b.doors.push([-sx, -sz])
  if (Math.hypot(x1 - x2, z1 - z2) < 8) {
    const p = { x: x1 - sx * 1.16, y: a.y, z: z1 - sz * 1.16 }
    const q = { x: x2 + sx * 1.16, y: b.y, z: z2 + sz * 1.16 }
    transfers.push({ a: a.id, b: b.id, p, q })
    route.push({ ...p, name: a.name, kind: 'launch' }, { ...q, name: b.name, kind: 'land' })
    return
  }
  // A tiny overlap prevents rounding gaps at either end of a sloped floor.
  const bridge = {
    x1: x1 - sx * 0.035,
    z1: z1 - sz * 0.035,
    x2: x2 + sx * 0.035,
    z2: z2 + sz * 0.035,
    y1: a.y,
    y2: b.y,
    a: a.id,
    b: b.id,
    width: gateWidth,
    name: a.name + '连廊',
  }
  bridges.push(bridge)
  for (const s of [-1, 1]) {
    wallBox(
      (x1 + x2) / 2 + (sz * s * gateWidth) / 2,
      (z1 + z2) / 2 + (sx * s * gateWidth) / 2,
      Math.abs(x2 - x1) || 0.48,
      Math.abs(z2 - z1) || 0.48,
    )
  }
  const last = route.at(-1),
    first = b.walk[0]
  if (dist(last, first) > 64)
    route.push({
      x: (x1 + x2) / 2,
      z: (z1 + z2) / 2,
      y: (a.y + b.y) / 2,
      name: bridge.name,
      kind: 'path',
    })
}

for (const [i, r] of islands.entries()) {
  if (i) connect(islands[i - 1], r)
  for (const p of r.walk) {
    route.push(p)
    if (p.kind.startsWith('friend')) {
      const i = Number(p.kind.at(-1))
      feathers[i] = { i, id: r.id, x: p.x, z: p.z, y: p.y, r: r.r, name: r.name }
    }
  }
}
for (const r of islands) {
  r.props = furnish(r, boxes)
  for (const [sx, sz] of [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
  ]) {
    const gap = r.doors.some(([x, z]) => x === sx && z === sz)
    const span = sx ? r.d : r.w
    const part = gap ? (span - gateWidth) / 2 : span
    for (const dir of gap ? [-1, 1] : [0]) {
      const shift = (dir * (span - part)) / 2
      wallBox(
        r.x + (sx * r.w) / 2 + sz * shift,
        r.z + (sz * r.d) / 2 + sx * shift,
        sx ? 0.66 : part,
        sz ? 0.66 : part,
      )
    }
  }
}
function levelAt(x, z) {
  for (const r of islands) if (Math.abs(x - r.x) <= r.w / 2 && Math.abs(z - r.z) <= r.d / 2) return r.y
  for (const b of bridges) {
    const dx = b.x2 - b.x1,
      dz = b.z2 - b.z1
    const t = ((x - b.x1) * dx + (z - b.z1) * dz) / (dx * dx + dz * dz)
    if (t >= 0 && t <= 1 && Math.hypot(x - b.x1 - t * dx, z - b.z1 - t * dz) <= b.width / 2)
      return lerp(b.y1, b.y2, t)
  }
}
for (let j = 1; j < route.length; j++) {
  const a = route[j - 1],
    b = route[j]
  if (a.kind === 'launch') continue
  paths.push({
    points: [
      [a.x, a.z],
      [b.x, b.z],
    ],
    width: 5.4,
  })
  const n = Math.max(2, Math.round(dist(a, b) / 6.9))
  for (let i = 1; i < n; i++) {
    const t = i / n,
      x = lerp(a.x, b.x, t),
      z = lerp(a.z, b.z, t)
    const y = levelAt(x, z)
    if (y !== undefined) seeds.push({ x, z, y: y + 1.47, id: seeds.length })
  }
}
const { x, y, z } = route.at(-1)
const exit = { x, y, z }
export const estateMap = {
  islands,
  paths,
  bridges,
  boxes,
  feathers,
  transfers,
  seeds,
  route,
  exit,
  solids: [],
  palms: [],
  obstacles: [],
}
export function estate(scene, time, sunset) {
  return buildEstate(scene, estateMap)
}
