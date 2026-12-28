import { drawOak, timberBrush } from './forest-timber.js'
import { random } from './forest-ground.js'
import * as T from 'three'
const { sin, cos, PI, ceil, max, min, hypot } = Math
const vec = (x, y, z) => new T.Vector3(x, y, z)
const tau = PI * 2,
  clamp = (x) => max(0, min(1, x))
export const ranges = [
  // Moss, trail, blossoms, hazy distance, leaves.
  [0x77be35, 0xe7ae61, 0xff7140, 0xb6efcb, 0x62ad31],
  [0x65bb58, 0xe6b56f, 0x6ba4ff, 0x8ce6ed, 0x2aaf77],
  [0x378f69, 0xb1b8a1, 0xffe37e, 0xa3e1ea, 0x269755],
  [0x4d8334, 0xb97a40, 0xffac22, 0xc9cc79, 0x7e9921],
  [0x35538e, 0x9472aa, 0x55ffed, 0x2a3868, 0x536997],
  [0x8fce49, 0xf9c860, 0xff5d9c, 0xffe2df, 0xff909a],
  [0xbeb645, 0xdb8444, 0xffba30, 0xffdda0, 0xe59828],
  [0x72a447, 0xdda45c, 0xff8841, 0x9fdfee, 0x2d935d],
  [0x8dc838, 0xfbb55c, 0xffdb43, 0xc7e9ff, 0x8ac73d],
  [0xd3a338, 0xf4b46c, 0xff5252, 0xffbf82, 0xf38b2c],
  [0x317d70, 0x728084, 0xf8ec44, 0x504578, 0x23756b],
  [0x609c43, 0xdba56b, 0xffcc29, 0x8bcdb1, 0x52942d],
]

function puffTree(b, x, y, z, s, zone) {
  const h = 8.8 * s,
    ink = ranges[zone][4],
    apple = zone === 6
  b.shape(
    x,
    y,
    z,
    [
      [-5, 1.25 * s, 0x4d3726],
      [h * 0.4, 0.7 * s, 0x794930],
      [h, 0.44 * s, 0x56312a],
    ],
    7,
    0.1,
  )
  for (let i = 0; i < 4; i++) {
    const a = i * 2.39 + x,
      dx = cos(a) * 2.57 * s,
      dz = sin(a) * 2.57 * s
    b.branch(vec(x, y + h * 0.34, z), vec(x + dx, y + h * 0.78, z + dz), 0.43 * s, 0.19 * s, 0x815130, 5)
    b.ball(x + dx, y + h * 0.85, z + dz, 3.3 * s, 2.87 * s, 3.1 * s, ink, 1, a, 0.16)
    if (apple)
      for (let k = -1; k <= 1; k++)
        b.ball(
          x + dx + k * s,
          y + h * 0.57,
          z + dz,
          0.49 * s,
          0.53 * s,
          0.46 * s,
          k === 1 ? 0xff4f16 : 0xffad19,
          1,
        )
  }
  b.ball(x, y + h * 1.13, z, 4.23 * s, 3.18 * s, 4.38 * s, ink, 1, x, 0.13)
}
function archway(b, x, y, z, dx, dz, h, r, col) {
  let prev
  for (let j = 0; j <= 16; j++) {
    const a = (j * PI) / 16,
      l = cos(a) * r,
      p = vec(x + dz * l, y - 0.75 + sin(a) * h, z - dx * l)
    if (j > 0) b.branch(prev, p, 1.12, 1.14, col, 10)
    if (j % 2 === 0) b.ball(p.x, p.y + 0.53, p.z, 1.54, 1.12, 1.43, 0x5d9430, 0, a)
    prev = p
  }
}
export function farGrove(map, n, b, woodyOnly = false) {
  const { zone, x, z, y } = n,
    rng = random(93212 + n.index * 1373)
  for (let i = 0; i < 15; i++) {
    const a = ((i + rng() * 0.7) * tau) / 15,
      r = 25 + rng() * 22
    const X = x + cos(a) * r,
      Z = z + sin(a) * r
    if (map.islands.some((p) => (p.x - X) ** 2 + (p.z - Z) ** 2 < (p.r + 5) ** 2)) continue
    if (
      map.bridges.some((p) => {
        const dx = p.x2 - p.x1,
          dz = p.z2 - p.z1,
          k = clamp(((X - p.x1) * dx + (Z - p.z1) * dz) / (dx * dx + dz * dz))
        return (p.x1 + k * dx - X) ** 2 + (p.z1 + k * dz - Z) ** 2 < (p.width / 2 + 5) ** 2
      })
    )
      continue
    const high = zone === 7 || zone === 8,
      h = high ? y - 7 - rng() * 9 : y + 7 + rng() * 14
    const color = ranges[zone][4],
      s = 4.6 + rng() * 2.7
    if (high || zone === 2 || zone === 4) {
      // Rock spires and clouds, not tree trunks.
      if (woodyOnly) continue
      b.shape(
        X,
        -5,
        Z,
        [
          [0, s * 1.25, 0x253c46],
          [h + 3, s, 0x52665c],
          [h + 5, s * 0.95, 0x5e9f57],
          [h + 6, 0.03, color],
        ],
        9,
        0.2,
      )
      if (high)
        for (let j = 0; j < 4; j++) b.ball(X + j * 3, h + 3 + rng() * 2, Z, s + 1, 2.98, s, 0xfcfbec, 1, j)
      continue
    }
    b.shape(
      X,
      -4,
      Z,
      [
        [0, 2.3, 0x333f34],
        [h + 4, 1.12, 0x5c4132],
      ],
      7,
      0.07,
    )
    b.ball(X, h, Z, s * 1.2, s * 0.9, s, color, 1, a, 0.16)
    b.ball(X + 3, h - 3, Z - 2, s, s * 0.81, s, color, 0, a, 0.12)
    b.ball(X, h - 10, Z, s * 1.5, 10, s * 1.37, 0x37603f, 0, a, 0.14)
  }
}

function oak(rng, x, y, z, s) {
  return { x, y, z, s, variant: Math.floor(rng() * 4), angle: tau * rng() }
}

function ancient(zone, i) {
  return [0, 1, 3, 11].includes(zone) && i % 2 === 0
}

export function isTimber(zone, i) {
  return ancient(zone, i) || (![2, 4, 7, 10].includes(zone) && i % 3 !== 0)
}

export function clearingTrees(n, brush, plant, group) {
  const rng = random(144716 + n.index * 28771)
  for (const { u, v, i } of n.rim) {
    const s = 0.86 + 0.7 * rng()
    const x = n.x + u,
      z = n.z + v
    if (ancient(n.zone, i)) plant(oak(rng, x, n.y, z, s), group)
    else if (isTimber(n.zone, i)) puffTree(brush, x, n.y, z, s, n.zone)
  }
}

// A scenic shortcut can join a main path at a shallow angle. Both sets
// of planted edges and the tree tunnel have to leave that junction open.
export function nearTrail(paths, p, limit) {
  return paths.some(({ points: [[x, z], [X, Z]] }) => {
    const dx = X - x,
      dz = Z - z
    const t = clamp(((p.x - x) * dx + (p.z - z) * dz) / (dx * dx + dz * dz))
    return (x + dx * t - p.x) ** 2 + (z + dz * t - p.z) ** 2 < limit * limit
  })
}
export function walkwayTrees(map, e, brush, plant, group) {
  const { x1, x2, y1, y2, z1, z2, ux, uz, width, zone } = e
  const len = hypot(x2 - x1, z2 - z1),
    w = width * 0.5
  const at = (t, l = 0) => vec(x1 + t * ux + l * uz, y1 + ((y2 - y1) * t) / len, z1 + t * uz - l * ux)
  const rng = random(Math.round(85721 + x1 * 645 + z1 * 997))
  if (!e.wood && !e.fork && zone !== 2 && zone !== 4) {
    const count = max(1, ceil(len / 5.3))
    for (const side of [-1, 1])
      for (let j = 0; j <= count; j += 2) {
        const p = at((len * j) / count, side * (w - 1.23))
        if (nearTrail(map.paths, p, Math.min(7.14, w - 1.24))) continue
        if (zone === 3 || zone === 0 || zone === 11)
          plant(oak(rng, p.x, p.y - 0.12, p.z, 1.13 + rng() * 0.54), group)
        else puffTree(brush, p.x, p.y, p.z, 0.67 + rng() * 0.62, zone)
      }
  }
  if (zone === 3 || zone === 4 || zone === 11) {
    for (let i = 6; i < len; i += zone === 3 ? 6 : 15) {
      const p = at(i)
      if (e.fork || nearTrail(map.paths, at(i, w - 1), 5.9) || nearTrail(map.paths, at(i, -w + 1), 5.9))
        continue
      archway(brush, p.x, p.y, p.z, ux, uz, zone === 4 ? 14 : 11, w - 0.2, zone === 4 ? 0x443e72 : 0x844325)
    }
  }
}

export function wildTrees(map) {
  const trees = [],
    brush = timberBrush(trees)
  const plant = (p) => drawOak(p.variant, timberBrush(trees, p, p.s, p.angle))
  for (const n of map.nodes) clearingTrees(n, brush, plant)
  for (const e of map.bridges) walkwayTrees(map, e, brush, plant)
  for (const n of map.nodes) farGrove(map, n, brush, true)
  return trees
}
