import { timberLead } from './limbs.js'
import { isTimber, wildTrees } from './wilds-timber.js'
import { plantLandmarks } from './wilds-landmarks.js'
// A single connected, walkable valley. Coordinates are metres. Rows describe
// the bends, clearings and crossings; secondary trails below are genuine forks.
const regions = [
  [
    '晨露林口',
    [
      [0, 2.8, 0, 'start'],
      [0, -27, 0, 'swarm'],
      [0, -88, 1],
      [-48, -124, 3, 'bounce'],
      [-102, -122, 6],
      [-145, -160, 8, 'lamp'],
    ],
  ],
  [
    '铃兰溪谷',
    [
      [-146, -217, 6, 'jump'],
      [-112, -263, 3],
      [-60, -279, 1, 'bloom'],
      [-13, -257, 1],
      [47, -278, 2, 'ford'],
      [92, -312, 2, 'friend1'],
    ],
  ],
  [
    '瀑布石阶',
    [
      [148, -305, 4],
      [198, -343, 6, 'swarm'],
      [201, -402, 11, 'bounce'],
      [154, -440, 15],
      [92, -445, 21, 'ford'],
      [52, -490, 23, 'lamp'],
    ],
  ],
  [
    '千年树洞',
    [
      [0, -463, 24, 'duck'],
      [-52, -465, 24],
      [-95, -512, 22, 'swarm'],
      [-156, -524, 20, 'duck'],
      [-205, -567, 17],
      [-201, -625, 14, 'lamp'],
    ],
  ],
  [
    '月影晶窟',
    [
      [-156, -668, 11, 'bloom'],
      [-98, -650, 8],
      [-58, -607, 6, 'jump'],
      [3, -598, 4, 'swarm'],
      [60, -622, 3, 'ford'],
      [86, -673, 4],
      [60, -724, 6, 'lamp'],
    ],
  ],
  [
    '风铃花海',
    [
      [11, -750, 6],
      [-43, -723, 6, 'bounce'],
      [-101, -746, 7],
      [-116, -807, 6, 'bloom'],
      [-61, -838, 7],
      [-4, -825, 7, 'friend2'],
    ],
  ],
  [
    '琥珀果园',
    [
      [45, -854, 8, 'swarm'],
      [100, -839, 9],
      [147, -807, 9, 'jump'],
      [204, -825, 10],
      [232, -883, 11, 'duck'],
      [204, -940, 14, 'lamp'],
    ],
  ],
  [
    '松鼠云梯',
    [
      [150, -963, 18, 'bounce'],
      [91, -946, 22],
      [32, -980, 25, 'ford'],
      [-26, -964, 28, 'bounce'],
      [-81, -991, 32],
      [-134, -970, 36, 'bloom'],
    ],
  ],
  [
    '云上树冠',
    [
      [-185, -1004, 40, 'swarm'],
      [-196, -1065, 44],
      [-152, -1103, 45, 'ford'],
      [-96, -1109, 47],
      [-43, -1076, 45, 'jump'],
      [20, -1091, 43, 'lamp'],
    ],
  ],
  [
    '暮色山坡',
    [
      [79, -1073, 40, 'bounce'],
      [135, -1098, 36],
      [150, -1157, 31, 'duck'],
      [100, -1199, 26],
      [46, -1177, 21, 'bloom'],
      [-14, -1200, 16],
    ],
  ],
  [
    '萤火湿地',
    [
      [-65, -1185, 12, 'swarm'],
      [-125, -1211, 8],
      [-161, -1258, 5, 'ford'],
      [-132, -1310, 4, 'jump'],
      [-73, -1321, 4],
      [-13, -1302, 5, 'lamp'],
    ],
  ],
  [
    '古树庭院',
    [
      [40, -1326, 8],
      [93, -1303, 11, 'friend0'],
      [145, -1331, 14, 'bounce'],
      [158, -1387, 16, 'ford'],
      [158, -1445, 18],
      [158, -1500, 20, 'end'],
    ],
  ],
]
const islands = [],
  bridges = [],
  transfers = [],
  feathers = [],
  route = [],
  paths = [],
  obstacles = [],
  solids = [],
  seeds = [],
  palms = []
const nodes = []
for (const [zone, [name, rows]] of regions.entries()) {
  for (const [x, z, y, k = 'path'] of rows) {
    const i = nodes.length,
      kind = k === 'ford' ? 'path' : k
    const id = i === 0 ? 'start' : kind === 'end' ? 'goal' : 'trail' + i
    const r =
      kind.startsWith('friend') || kind === 'swarm' || kind === 'bloom'
        ? 21
        : i === 0
          ? 12
          : kind === 'end'
            ? 20
            : 15
    const n = { x, z, y, r, id, name, kind, zone, index: i, ford: k === 'ford' }
    islands.push(n)
    nodes.push(n)
    route.push(n)
    if (kind.startsWith('friend')) {
      const j = Number(kind.at(-1))
      feathers[j] = { ...n, i: j }
    }
  }
}
const exit = { x: nodes.at(-1).x, y: nodes.at(-1).y, z: nodes.at(-1).z }
function link(a, b, fork = false) {
  const len = Math.hypot(b.x - a.x, b.z - a.z),
    ux = (b.x - a.x) / len,
    uz = (b.z - a.z) / len
  const at = (d, y) => ({ x: a.x + ux * d, z: a.z + uz * d, y })
  // Give fast riders room to straighten out after chasing a moving target or
  // circling the flowers on the canopy and wetland approaches.
  const approach = [7, 8, 10].includes(a.zone) && ['bloom', 'swarm'].includes(a.kind)
  const chasing = [a.kind, b.kind].some((k) => k === 'swarm' || k === 'bloom')
  const addStrip = (from, to, wa, wb, type) => {
    const p = at(from, wa),
      q = at(to, wb)
    const elevated = [7, 8].includes(a.zone)
    const wood = type === 'bank' || elevated || a.zone === 10 || (a.zone === 1 && b.index % 2 === 1)
    const width =
      chasing && !wood && !fork
        ? 26
        : approach
          ? 15.2
          : wood
            ? elevated
              ? 10.7
              : 11.8
            : [3, 4].includes(a.zone)
              ? 17
              : fork
                ? 12
                : 21
    // Continue a flat end board inland as far as the outside corners
    // need to reach each round bank. A transfer gap has no bank there.
    const apron = (island, distance) =>
      distance > island.r
        ? 0
        : Math.max(0, distance - Math.sqrt(Math.max(0, island.r ** 2 - (width / 2) ** 2)) + 0.05)
    bridges.push({
      startApron: apron(a, from),
      endApron: apron(b, len - to),
      x1: p.x,
      z1: p.z,
      y1: p.y,
      x2: q.x,
      z2: q.z,
      y2: q.y,
      width,
      a: a.id,
      b: b.id,
      name: a.name,
      zone: a.zone,
      wood,
      ux,
      uz,
      fork,
    })
  }
  const inset = (r) => (approach ? Math.sqrt(r * r - 7.6 * 7.6) - 0.15 : r - 0.85)
  const start = inset(a.r),
    stop = len - inset(b.r)
  if (stop > start && a.ford && !fork) {
    const l = (start + stop) * 0.5
    const near = at(l - 5.6, a.y),
      far = at(l + 5.6, b.y)
    const ledge = (p, suffix) => {
      const o = { ...p, r: 6.55, id: 'ledge' + a.index + suffix, name: a.name, zone: a.zone, small: true }
      islands.push(o)
      return o
    }
    const u = ledge(at(l - 10.6, a.y), 'a'),
      v = ledge(at(l + 10.6, b.y), 'b')
    addStrip(start, l - 10.6, a.y, a.y, 'bank')
    addStrip(l + 10.6, stop, b.y, b.y, 'bank')
    const p = { ...near, kind: 'launch', name: a.name, zone: a.zone },
      q = { ...far, kind: 'land', name: b.name, zone: b.zone }
    transfers.push({ p, q, a: u.id, b: v.id })
    route.splice(route.indexOf(a) + 1, 0, p, q)
  } else if (stop > start) addStrip(start, stop, a.y, b.y)
  paths.push({
    points: [
      [a.x, a.z],
      [b.x, b.z],
    ],
    width: 5.6,
  })
  if (!fork && ['jump', 'duck'].includes(b.kind)) {
    obstacles.push({
      forest: true,
      kind: b.kind === 'jump' ? 'log' : 'gate',
      ...at(len - timberLead, b.y),
      scale: 1.85,
      angle: Math.atan2(-uz, ux),
    })
  }
  for (let t = 7.2; t < len - 6; t += 5.6) {
    if (a.ford && t > start - 1 && t < stop + 1) continue
    const y = a.y + (b.y - a.y) * Math.min(1, Math.max(0, (t - start) / (stop - start)))
    const p = at(t, y + 1.53)
    if (p.z < -4 && (!fork || (t > 15 && t < len - 14))) seeds.push({ ...p, id: seeds.length })
  }
}
for (let j = 1; j < nodes.length; j++) link(nodes[j - 1], nodes[j])
// Cut across the meadow, orchard, and amber slope, or take the scenic bends.
for (const [a, b] of [
  [3, 5],
  [8, 10],
  [21, 23],
  [32, 34],
  [39, 41],
  [57, 59],
]) {
  if (nodes.slice(a, b).every((n) => !n.ford) && nodes[a + 1].kind === 'path') link(nodes[a], nodes[b], true)
}
// Place trunks once in the map data so the physics is identical before and after rendering.
for (const n of nodes) {
  const vectors = []
  for (const e of bridges) {
    if (e.a === n.id) vectors.push([e.ux, e.uz])
    if (e.b === n.id) vectors.push([-e.ux, -e.uz])
  }
  if (n.index === 0) vectors.push([0, -1])
  if (n.index === 1) vectors.push([0, 1])
  n.vectors = vectors
  n.rim = []
  for (let j = 0; j < 11; j++) {
    const a = (Math.PI * 2 * (j + 0.32 * Math.sin(n.index * 2.3 + j * 0.84))) / 11,
      d = n.r * (0.8 + 0.05 * Math.sin(j * 2.492 + n.index))
    const u = Math.cos(a) * d,
      v = Math.sin(a) * d
    if (vectors.some(([x, z]) => x * u + z * v > 0 && Math.abs(u * z - v * x) < Math.min(8.53, n.r * 0.54)))
      continue
    if ((n.kind === 'start' && v > 0) || (n.kind === 'end' && v > 0 && Math.abs(u) < 7)) continue
    if (isTimber(n.zone, j)) solids.push({ x: n.x + u, z: n.z + v, r: 1.48, tree: true })
    n.rim.push({ i: j, a, d, u, v })
  }
}
export const wildMap = {
  nodes,
  islands,
  bridges,
  transfers,
  route,
  feathers,
  paths,
  seeds,
  palms,
  solids,
  obstacles,
  exit,
}

wildMap.trees = wildTrees(wildMap)
plantLandmarks(wildMap)
