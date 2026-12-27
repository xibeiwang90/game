import * as T from 'three'
import {
  colors,
  V,
  Batch,
  random,
  cos,
  sin,
  PI,
  TAU,
  pebble,
  gemTip,
  cap,
  tube,
  coin,
  gem,
} from './alpine-shapes.js'
import { lakes, stations, runs } from './alpine-route.js'
const { slate, timber, bark, ice, red, snow, white, blue, gold, stream, green } = colors
const shelf = new T.CylinderGeometry(1, 1.46, 1, 18)
const trunk = new T.CylinderGeometry(0.8, 1, 1, 9)
const cliff = new T.CylinderGeometry(1, 1.52, 1, 9)
const pair = [-1, 1]
const trail = 0xb2daf5
const edge = 0x77b6df

function plaza(o, mats, rand) {
  const p = new Batch(),
    { r, y, index, zone } = o
  const iceEdge = zone === 3 || zone === 10
  p.put(shelf, 0x6b9cbf, 0, -(y + 8) / 2 - 0.5, 0, r - 0.39, y + 8, r - 0.39, 0, index, 0, 0.62)
  p.put(cap, 0x8ebdd8, 0, -1.42, 0, r - 0.15, 2.3)
  p.put(cap, 0xd4eaff, 0, -0.33, 0, r, 0.644)
  // A loop of compact powder under the intersecting ski tracks.
  p.put(cap, trail, 0, -0.019, 0, 5.31, 0.046)
  for (const a of [o.in, o.out === undefined ? null : o.out + PI]) {
    if (a === null || a === undefined) continue
    const n = r + 0.016,
      x = sin(a),
      z = cos(a)
    p.box(trail, (x * n) / 2, -0.027, (z * n) / 2, 8.49, 0.063, n, 0, a)
    for (const s of pair) {
      const dx = cos(a) * s,
        dz = -sin(a) * s
      for (const lateral of [2.86, 3.18]) {
        const d = (n + 5.01) * 0.5
        p.box(0x9ac9ee, x * d + dx * lateral, 0.006, z * d + dz * lateral, 0.114, 0.009, n - 5.01, 0, a)
      }
    }
  }
  // Inlaid ice medallions separate civic plazas from the ski course.
  if ([0, 5, 6, 8, 11, 12].includes(zone)) {
    const color = zone === 12 ? 0xc0baf5 : zone === 5 ? 0xffe4c2 : 0x96c6ec
    p.put(cap, 0xf1f9ff, 0, 0.009, 0, 4.73, 0.006)
    p.put(cap, color, 0, 0.014, 0, 4.47, 0.006)
    p.put(cap, trail, 0, 0.019, 0, 4.17, 0.006)
    for (let i = 0; i < 6; i++) {
      const a = (i * PI) / 3
      if (i < 3) p.box(0xd5efff, 0, 0.026, 0, 0.29, 0.006, 7.14, 0, a)
      for (const s of pair) {
        const dx = 2.47 * sin(a) + s * 0.34 * cos(a),
          dz = 2.47 * cos(a) - s * 0.34 * sin(a)
        p.box(0xd5efff, dx, 0.026, dz, 0.23, 0.006, 1.22, 0, a + s * 0.73)
      }
      p.put(tube, snow, 3.69 * cos(a), 0.026, -3.69 * sin(a), 0.18, 0.006)
    }
  }
  for (let j = 0; j < 62; j++) {
    const a = (TAU * j) / 62,
      x = sin(a),
      z = cos(a),
      dist = 5 + rand() * (r - 5.45)
    if (iceEdge && x * ((o.kind === 'ice') === (o.zone === 3) ? 1 : -1) > 0) continue
    p.dot(
      j % 4 ? 0xf6feff : edge,
      dist * x,
      0.003,
      dist * z,
      0.071 + rand() * 0.11,
      0.007,
      0.045 + rand() * 0.101,
    )
    const free = (a0) => a0 == null || cos(a - a0) < 0 || Math.abs(sin(a - a0)) * r > 7.45
    if (!free(o.in) || !free(o.out === undefined ? null : o.out + PI)) continue
    const d = r - 0.39
    p.dot(snow, x * d, -0.28, z * d, 1.32, 0.48 + rand() * 0.48, 0.76 + rand() * 0.83, 0, a, 0, 0.31)
    if (j % 3 === 0) {
      p.put(pebble, 0x77b4d5, x * (r - 0.29), -2.69, z * (r - 0.29), 2.83, 2.83 + rand(), 2.44, 0, a)
      p.put(gemTip, ice, x * (r + 0.12), -1.25, z * (r + 0.12), 0.47, 2 + rand() * 1.5, 0.46, PI, a)
    }
  }
  return p.mesh(mats.matte)
}
function slope(run, mats, rand) {
  const { a, b, to, from } = run,
    len = to - from,
    dy = b.y - a.y
  const angle = Math.atan2(dy, len),
    length = Math.hypot(len, dy)
  const center = dy / 2,
    grade = dy / len
  const p = new Batch()
  const beam = (c, x, h, w, t) => p.box(c, x, center + h, -len / 2, w, t, length + 0.055, 0, 0, angle)
  const ski = [2, 9].includes(a.zone),
    path = [0, 5, 6, 11].includes(a.zone),
    fly = [4, 7, 8].includes(a.zone)
  const edgeColor = ski ? red : fly ? slate : green
  // Flat snow lips sit inside the circular rest areas at either end.
  for (const [z, h] of [
    [1, 0],
    [-len - 1, dy],
  ])
    p.box(0xd2e9ff, 0, h - 0.527, z, 14, 1, 2.01)
  beam(0xcfebff, 0, -0.32, 14, 0.594)
  beam(trail, 0, -0.134, 8.5, 0.261)
  beam(0x89aeca, 0, -1.18, 13.88, 1.33)
  if (!fly) {
    const h = a.y + center + 6
    p.box(0x6899bb, 0, center - h / 2 - 1.2, -len / 2, 13.87, h + 1, len, 0.0, 0, angle)
  } else {
    beam(bark, 0, -1.51, 14.07, 0.72)
    for (const s of pair)
      for (let i = 0; i < 2; i++) {
        const u = i === 0 ? len * 0.19 : len * 0.81,
          h = a.y + u * grade + 4
        p.put(trunk, timber, 5.43 * s, u * grade - h / 2 - 1.3, -u, 0.9, h, 0.9)
        p.beam(bark, V(s * 5.43, grade * u - 1.1, -u), V(s * 5.43, grade * (len - u) - 5.1, u - len), 0.75)
      }
  }
  for (const s of pair) {
    for (const x of [2.86, 3.18]) beam(0x93c1e5, s * x, 0.001, 0.111, 0.009)
    beam(0xeafaff, s * 4.14, 0.008, 0.197, 0.015)
    const posts = Math.ceil(len / 3.23)
    beam(ski ? red : fly ? slate : timber, 6.81 * s, 0.68, 0.236, 0.186)
    beam(ski ? white : snow, 6.81 * s, 0.786, 0.212, 0.07)
    if (!ski) beam(fly ? timber : edgeColor, 6.81 * s, 0.32, 0.156, 0.129)
    for (let i = 0; i <= posts; i++) {
      const d = (len * i) / posts,
        h = d * grade
      p.box(edgeColor, s * 6.81, h + 0.41, -d, 0.214, 1.19, 0.229)
      p.box(path ? gold : white, s * 6.81, h + 0.81, -d, 0.26, 0.25, 0.28)
      p.dot(snow, s * 6.81, h + 1.03, -d, 0.23, 0.13, 0.227)
      if (i !== posts) {
        const q = d + 1.51
        p.dot(snow, s * 6.85, q * grade - 0.168, -q, 0.396, 0.274 + rand() * 0.24, 1.91)
        p.dot(0xf3f8ff, 5.4 * s, q * grade, -q, 0.188, 0.029, 0.131)
      }
    }
    if (!fly)
      for (let i = 1; i <= 3; i++) {
        const q = ((i - 0.5) * len) / 3
        const h = a.y + q * grade + 4
        const rad = 2.37 + rand() * 1.61
        p.put(cliff, 0x84accd, s * 6.18, q * grade - 1.71 - h * 0.5, -q, rad, h, rad * 1.35, 0, i)
        p.put(pebble, ice, s * 6.18, q * grade - 1.85, -q, rad * 1.13, 1.51, rad * 1.52)
      }
  }
  // Alternating marker boards and chevrons for descents.
  if (ski || (dy < 0 && !fly))
    for (let i = -1; i <= 1; i++)
      for (const s of pair) {
        const u = new T.Quaternion().setFromEuler(new T.Euler(angle, -s * 0.53, 0, 'XYZ'))
        const d = len * 0.5 + i * 1.35
        p.box(0xfbfbff, s * 1.12, d * grade + 0.011, -d, 2.63, 0.019, 0.49, u)
      }
  return p.mesh(mats.matte)
}
function rink(lake, mats, rand) {
  const g = new T.Group(),
    p = new Batch(),
    glaze = new Batch()
  const { w, d, zone } = lake
  const second = zone === 10
  p.box(second ? 0x7e97c4 : 0x549fbf, 0, -12.68, 0, w, 24, d)
  p.box(0x7bbbe3, 0, -0.69, 0, w, 1, d)
  glaze.box(second ? 0x75bdeb : 0x55c9e5, 0, -0.22, 0, w, 0.474, d)
  for (let i = 0; i < w * 2.1; i++) {
    const x = (rand() - 0.5) * (w - 1),
      z = (rand() - 0.5) * (d - 2),
      w1 = 0.07 + rand() * 0.27
    if (i % 13 === 0)
      for (let j = 0; j < 3; j++) p.box(0xbce4ff, x, 0.03, z, w1 * 0.33, 0.017, w1 * 5, 0, (j * PI) / 3)
    else p.dot(i % 5 ? 0xa2e5f6 : 0x88d8ea, x, 0.019, z, w1, 0.005, w1 * 0.63)
  }
  for (const s of pair) {
    const hue = second ? 0x7871c8 : blue
    p.box(hue, 0, 0.43, s * (d / 2 - 0.59), w, 1, 0.87)
    p.box(snow, 0, 0.96, s * (d / 2 - 0.59), w, 0.23, 0.92)
    p.box(gold, 0, 0.72, s * (d / 2 - 0.59), w, 0.137, 0.92)
    for (const t of pair) {
      p.box(hue, t * (w / 2 - 0.49), 0.43, s * 21, 0.9, 1, 17)
      p.box(snow, t * (w / 2 - 0.49), 0.96, s * 21, 0.93, 0.23, 17)
    }
    for (let x = -w / 2 + 4; x < w / 2; x += 7) {
      p.dot(snow, x, 0.14, s * (25.11 + 0.55 * sin(x)), 5, 1 + rand() * 0.69, 3.95)
      p.put(gem, ice, x + 1, 0.36, s * 22.36, 2, 0.87, 1.82, 0, x)
    }
  }
  g.add(p.mesh(mats.matte), glaze.mesh(mats.glacier))
  return g
}
export function terrain(place, mats) {
  const rand = random(89278)
  for (const o of stations) {
    if ((o.zone === 3 || o.zone === 10) && !['ice', 'snow'].includes(o.kind)) continue
    place(plaza(o, mats, rand), o.x, o.y, o.z, 0, 159)
  }
  for (const r of runs) {
    const { a, dx, dz, ang, from } = r
    if (!a.spring && !r.acrossIce)
      place(slope(r, mats, rand), a.x + dx * from, a.y, a.z + dz * from, ang, 170)
  }
  for (const lake of lakes) place(rink(lake, mats, rand), lake.x, lake.y, lake.z, 0, lake.w / 2 + 147)
}
