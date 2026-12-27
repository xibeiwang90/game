import { furnitureBody } from './furniture-bounds.js'
const half = Math.PI / 2
const size = {
  sofa: [11.5, 4.6],
  chair: [4.9, 4.5],
  lamp: [1.84, 1.84],
  palm: [2.56, 2.56],
  flowers: [1.88, 1.88],
  table: [5.7, 3.1],
  shelf: [9.7, 1.86],
  console: [8.9, 1.86],
  bear: [5.2, 4.2],
  bed: [11.32, 13.3],
  nightstand: [3.2, 3.5],
  stove: [16.4, 4.56],
  fridge: [5.1, 4.77],
  dinner: [9.6, 10.2],
  desk: [8.8, 4.3],
  piano: [10, 4.55],
  engine: [12, 4.56],
  tower: [8.5, 6.9],
  house: [6.8, 6.5],
  rocket: [5.2, 5.2],
  globe: [7.5, 7.5],
  clock: [5.8, 4.2],
  pot: [5, 5],
  lemonTree: [5.8, 5.8],
  cupcake: [5, 5],
  cookie: [5.3, 2.2],
  easel: [6.2, 3.4],
  drum: [5.1, 5.1],
  presents: [5.7, 4],
  stall: [10.4, 4.8],
  blocks: [6.4, 3.2],
  train: [10.3, 4.2],
}
// Carefully positioned landmarks, followed by smaller, matching details.
// Positions are local to the room, rotation is measured in quarter turns.
const schemes = {
  lounge: [
    'sofa table palm chair lamp flowers console',
    ['sofa', -14, 12, 1.43, 0.08],
    ['table', -10.4, 20.7, 1.38, 0.13],
    ['chair', 10.5, 16, 1.51, -0.34],
    ['palm', 9.4, 7.6, 1.52],
    ['bear', 9.36, 26.54, 1.26, -0.62],
    ['clock', 0, -11, 1.34],
    ['shelf', -15, -12, 1.61],
    ['presents', -10, 30, 1.33, 0.15],
    ['lamp', -26, 13, 1.44],
    ['sofa', 15, -11, 1.22, -0.16],
  ],
  garden: [
    'pot palm flowers lemonTree chair',
    ['pot', 0, 0, 1.62],
    ['flowers', -12, 6, 1.81],
    ['flowers', 12, 6, 1.81],
    ['lemonTree', -28, -14, 1.42],
    ['lemonTree', 28, -14, 1.42],
  ],
  dinner: [
    'dinner chair flowers pot lamp cupcake',
    ['dinner', 0, 17, 1.93],
    ['dinner', 19, -15, 1.58, -1],
    ['cupcake', 3, -10, 1.36],
    ['stall', -23, -10, 1.29, 1],
  ],
  kitchen: [
    'stove fridge cupcake flowers dinner',
    ['stove', 0, -14, 1.5],
    ['fridge', 18, -14, 1.42],
    ['dinner', 16, 10, 1.39, -1],
    ['cupcake', -10, 14, 1.42],
    ['cookie', -13, -11, 1.57],
    ['stall', -25, 14, 1.1, 1],
  ],
  bakery: [
    'cookie cupcake stall table pot',
    ['stall', -1, -5, 1.4],
    ['cupcake', -1, 5, 1.71],
    ['stove', 26, -20, 1.22],
    ['cookie', -23, 8, 1.65, 0.64],
    ['cookie', -22, -10, 1.69, 0.96],
  ],
  tea: [
    'pot flowers sofa chair table palm',
    ['pot', 0, -10, 1.77],
    ['sofa', -17, 5, 1.71, 1],
    ['sofa', 18, 14, 1.57, -1],
    ['table', -10, 2, 1.3],
  ],
  station: [
    'train blocks clock house lamp',
    ['engine', -19, 10, 1.54],
    ['train', 0, 10, 1.44],
    ['train', 17, 10, 1.44],
    ['clock', -19, -18, 1.16],
    ['house', 17, -16, 1.74],
  ],
  town: [
    'house tower blocks bear train',
    ['tower', 0, 0, 1.48, -1],
    ['house', -17, 13, 1.42, -1.32],
    ['engine', 29, -4, 1.57, -1],
    ['house', 26, -22, 1.38, -0.62],
    ['tower', -30, -17, 1.28, 1],
    ['bear', -39.7, -10, 1.15, -0.38],
  ],
  space: [
    'globe rocket blocks bear',
    ['rocket', -14, -3, 1.54],
    ['globe', 0, 13, 1.36],
    ['rocket', 13, -9, 1.21, -0.15],
  ],
  sky: [
    'globe pot chair flowers rocket',
    ['globe', -3, -9, 1.17],
    ['rocket', 22, -6, 1.43],
    ['sofa', -17, -21, 1.45],
  ],
  dolls: [
    'bear blocks presents tower house',
    ['bear', 0, -11, 2.29],
    ['tower', -16, 8, 1.16, 0.25],
    ['train', 18, 15, 1.57],
  ],
  bedroom: [
    'bear lamp nightstand desk presents',
    ['bed', 19, -20, 1.63],
    ['nightstand', 32, -26, 1.42],
    ['bear', -16, -15, 1.95, 0.32],
    ['desk', -18, 15, 1.55, 2],
    ['tower', 11, 15, 1.34, -1],
  ],
  stars: [
    'globe rocket clock desk lamp',
    ['globe', 0, 0, 1.29],
    ['rocket', 21, 21, 1.43, -0.28],
    ['desk', 0, -22, 1.74],
  ],
  art: [
    'easel flowers table desk lamp',
    ['easel', -14, -11, 1.58],
    ['easel', 17, -9, 1.38, -0.37],
    ['desk', 0, 14, 1.67, 2],
  ],
  orchard: [
    'lemonTree flowers palm pot',
    ['lemonTree', -12, -11, 1.51],
    ['lemonTree', 13, -11, 1.41],
    ['stall', 1, -20, 1.4],
  ],
  vista: [
    'easel chair palm flowers pot',
    ['easel', 0, 8, 1.66, 2],
    ['chair', -20, 13, 1.34, 2],
    ['chair', 20, 13, 1.34, 2],
  ],
  clock: [
    'clock desk table blocks',
    ['clock', -12, 0, 1.49, 1],
    ['clock', 12, -12, 1.31],
    ['clock', 12, 13, 1.24, 2],
  ],
  library: [
    'shelf lamp desk bear palm',
    ['shelf', -15, -14, 1.61],
    ['shelf', 15, -14, 1.61],
    ['desk', -17, 13, 1.63, 2],
    ['sofa', 19, 11, 1.58, -1],
    ['clock', 0, 23, 1.51, 2],
  ],
  theatre: [
    'bear chair presents lamp drum',
    ['bear', 1, -1, 2.28],
    ['piano', 17, -11, 1.43],
    ['presents', -23, 2, 1.63, 0.66],
  ],
  music: [
    'drum piano desk chair lamp',
    ['piano', 13, 0, 1.57, -1],
    ['drum', -12, 12, 1.33],
    ['drum', -12, -14, 1.55],
  ],
  piano: [
    'piano drum chair bear',
    ['piano', -17, 0, 1.8, 1],
    ['piano', 16, 13, 1.38, 2],
    ['piano', 16, -13, 1.38],
  ],
  dance: [
    'presents drum pot flowers bear',
    ['presents', 0, 0, 1.68],
    ['bear', 21, 14, 2.17, -0.84],
    ['bear', -25, 14, 2.12, 0.85],
  ],
  final: [
    'presents lamp flowers piano sofa',
    ['piano', -21, -21, 1.72, 0.3],
    ['piano', 21, -21, 1.72, -0.3],
    ['bear', 14, 0, 2.12, -0.91],
    ['sofa', 0, 13, 1.64, 2],
    ['presents', -12, -11, 1.68],
  ],
}

function samples(room) {
  const { x, z, w, d, doors, walk } = room
  const ports = doors.map(([sx, sz]) => ({ x: x + (sx * w) / 2, z: z + (sz * d) / 2 }))
  const path = [...walk]
  if (room.id !== 'start') path.unshift(ports[0])
  if (room.id !== 'goal') path.push(ports.at(-1))
  const points = []
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i],
      n = Math.ceil(Math.hypot(a.x - b.x, a.z - b.z) * 2)
    for (let j = 0; j <= n; j++) points.push([a.x + ((b.x - a.x) * j) / n, a.z + ((b.z - a.z) * j) / n])
  }
  return points
}

export function furnish(room, boxes) {
  const [items, ...hero] = schemes[room.theme],
    catalogue = items.split(' ')
  const entries = [],
    lane = samples(room)
  const fit = (type, X, Z, s = 1, a = 0) => {
    const x = room.x + X,
      z = room.z + Z,
      angle = a * half
    const [width, depth] = size[type],
      c = Math.abs(Math.cos(angle)),
      u = Math.abs(Math.sin(angle))
    const w = s * (width * c + depth * u),
      d = s * (width * u + depth * c)
    if (Math.abs(X) + w / 2 > room.w / 2 - 1 || Math.abs(Z) + d / 2 > room.d / 2 - 1) return
    if (room.id === 'start' && Math.abs(x) < 10 + w / 2 && z > 5) return
    if (
      entries.some((e) => Math.abs(e.x - x) < (e.w + w) / 2 + 1.3 && Math.abs(e.z - z) < (e.d + d) / 2 + 1.3)
    )
      return
    if (lane.some(([p, q]) => Math.abs(x - p) < w / 2 + 4.86 && Math.abs(z - q) < d / 2 + 4.86)) return
    if (room.id === 'goal' && Math.abs(X) < w / 2 + 8.35 && Math.abs(Z + 22) < d / 2 + 10) return
    if (['west', 'hub', 'east'].includes(room.id) && Math.abs(X) < w / 2 + 7 && Math.abs(Z) < d / 2 + 8)
      return
    entries.push({ type, x, z, s, angle, w, d })
    boxes.push({ x, z, w, d, ...furnitureBody(type, room.y, s) })
  }
  for (const p of hero) fit(...p)
  let seed = 22 + room.x * 17 - room.z * 23
  const rng = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const max = Math.min(25, Math.ceil((room.w * room.d) / 235))
  for (let i = 0; i < 103 && entries.length < max; i++) {
    const x = (rng() - 0.5) * (room.w - 8),
      z = (rng() - 0.5) * (room.d - 8)
    const a = Math.round(Math.atan2(-x, -z) / half)
    const type = catalogue[Math.floor(rng() * catalogue.length)]
    const scale = 1.07 + rng() * 0.43
    fit(type, x, z, scale, a)
  }
  return entries
}
