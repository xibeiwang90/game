import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { flagPost } from './open-rails.js'

const { sin, cos, PI, hypot } = Math
const tau = 2 * PI,
  v = new T.Vector3(),
  q = new T.Quaternion(),
  e = new T.Euler()
const sphere = new T.SphereGeometry(1, 10, 7),
  stone = new T.DodecahedronGeometry(1),
  cube = new T.BoxGeometry(),
  round = new RoundedBoxGeometry(1, 1, 1, 1, 0.09),
  pole = new T.CylinderGeometry(1, 1, 1, 9),
  up = new T.Vector3(0, 1, 0)
const ink = 0x382838,
  dark = 0x632f2a,
  teak = 0xa34c26,
  timber = 0xd78038,
  sun = 0xffbc20,
  lemon = 0xffe277,
  pink = 0xff5090,
  red = 0xec3a32,
  jade = 0x00aa92,
  teal = 0x0a566a,
  white = 0xfff4cb,
  blue = 0x179ed1,
  foam = 0xe2ffff
const palette = [red, jade, blue, pink, sun, white]
const tone = new T.Color()

// Each prop is a single reusable mesh, including bevels, tiny parts and painted accents.
export class Craft {
  p = []
  c = []
  ix = []
  point(x, y, z, color, k = 1) {
    this.p.push(x, y, z)
    tone.set(color)
    this.c.push(tone.r * k, tone.g * k, tone.b * k)
    return this.p.length / 3 - 1
  }
  quad(a, b, c, d) {
    this.ix.push(a, b, d, b, c, d)
  }
  strip(a, b, wrap = false) {
    if (!a || !b) return
    for (let i = 0; i < a.length - (wrap ? 0 : 1); i++) {
      const j = (i + 1) % a.length
      this.quad(a[i], b[i], b[j], a[j])
    }
  }
  draw(g, color, x, y, z, w, h, d, rz = 0, ry = 0, rx = 0) {
    const at = this.p.length / 3,
      pos = g.attributes.position
    const rot = rz?.isQuaternion ? rz : q.setFromEuler(e.set(rx, ry, rz, 'YXZ'))
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i)
      v.set(v.x * w, v.y * h, v.z * d).applyQuaternion(rot)
      this.point(x + v.x, y + v.y, z + v.z, color, 0.96 + 0.13 * pos.getY(i))
    }
    if (g.index) for (const k of g.index.array) this.ix.push(at + k)
    else for (let i = 0; i < pos.count; i++) this.ix.push(at + i)
  }
  box(...a) {
    this.draw(cube, ...a)
  }
  soft(...a) {
    this.draw(round, ...a)
  }
  ball(...a) {
    this.draw(sphere, ...a)
  }
  rock(...a) {
    this.draw(stone, ...a)
  }
  bar(color, r, x, y, z, X, Y, Z) {
    const l = hypot(X - x, Y - y, Z - z)
    q.setFromUnitVectors(up, v.set(X - x, Y - y, Z - z).normalize())
    this.draw(pole, color, (x + X) / 2, (y + Y) / 2, (z + Z) / 2, r, l, r, q)
  }
  cone(color, x, y, z, r, R, h, n = 16) {
    const row = (r, y, k) =>
      Array.from({ length: n }, (_, i) =>
        this.point(x + r * sin((tau * i) / n), y, z + r * cos((tau * i) / n), color, k),
      )
    const lo = row(r, y, 0.78),
      hi = row(R, y + h, 1)
    this.strip(hi, lo, true)
    const cap = row(R, y + h, 1.05)
    for (let i = 2; i < n; i++) this.ix.push(cap[0], cap[i - 1], cap[i])
  }
  fin(mat) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3))
    g.setIndex(this.ix)
    g.computeVertexNormals()
    g.computeBoundingSphere()
    const m = new T.Mesh(g, mat)
    m.receiveShadow = m.castShadow = true
    return m
  }
}

function pennants(m, x, y, X, Y, z, count) {
  const sag = (t) => y + (Y - y) * t - 3.1 * t * (1 - t)
  for (let i = 0; i < count; i++) {
    const a = i / count,
      b = a + 1 / count,
      c = (a + b) / 2
    const u = x + (X - x) * a,
      w = x + (X - x) * b
    m.bar(dark, 0.035, u, sag(a), z, w, sag(b), z)
    const color = palette[i % 5]
    m.ix.push(
      m.point(u + 0.055, sag(a), z, color),
      m.point((u + w) / 2, sag(c) - 0.86, z + 0.11, color, 0.83),
      m.point(w - 0.055, sag(b), z, color),
    )
  }
}
function chest(m, open) {
  m.soft(teak, 0, 0.59, 0, 2.46, 1.15, 1.67)
  for (let i = 0; i < 4; i++) m.box(i % 2 ? timber : 0xbc602a, 0, 0.22 + i * 0.265, 0.837, 2.22, 0.232, 0.06)
  for (const s of [-1, 1]) m.box(sun, s * 0.86, 0.57, 0, 0.2, 1.16, 1.78)
  for (const y of [0.11, 1.1]) m.box(sun, 0, y, 0, 2.52, 0.17, 1.74)
  const z = open ? -0.97 : 0
  m.ball(teak, 0, 1.1, z, 1.24, open ? 1.15 : 0.55, open ? 0.34 : 0.82)
  for (const x of [-0.84, 0.84]) m.ball(sun, x, 1.12, z, 0.155, open ? 1.17 : 0.59, open ? 0.48 : 0.85)
  m.soft(lemon, 0, 0.91, 0.93, 0.48, 0.47, 0.13)
  m.ball(ink, 0, 0.91, 1.015, 0.084, 0.125, 0.029)
  if (open)
    for (let i = 0; i < 26; i++) {
      const x = sin(78 * i) * 0.93
      m.rock(
        [sun, lemon, jade, red, 0x05dbff][i % 5],
        x,
        1.29 + 0.12 * cos(9 * i) - 0.1 * x * x,
        0.57 * cos(i * 19.7),
        0.21,
        0.235,
        0.25,
        2 * i,
      )
    }
}
function coral(m, k) {
  const c = [0xff5a58, 0xfe558a, 0xa26cfc, 0xf77c36][k % 4]
  for (let i = -2; i <= 2; i++) {
    const a = i * 0.58,
      h = 2.9 - 0.32 * Math.abs(i) + 0.4 * sin(k + i * 17)
    const x = 1.42 * sin(a),
      z = 0.44 * cos(a * 4)
    m.bar(c, 0.24, 0, 0, 0, x, h * 0.65, z)
    m.bar(c, 0.21, x, h * 0.63, z, x, h, z)
    m.ball(c, x, h, z, 0.205, 0.24, 0.205)
    m.bar(c, 0.15, x, h * 0.67, z, x + 0.38, h * 0.9, z + 0.32)
    m.ball(c, x + 0.38, h * 0.9, z + 0.32, 0.15, 0.18, 0.15)
  }
  for (let i = 0; i < 5; i++) {
    const x = sin(i * 2.3) * 0.86,
      z = 0.66 + cos(i * 2.3) * 0.32,
      h = 0.65 + 0.36 * sin(15 * i)
    m.cone(sun, x, 0, z, 0.13, 0.24, h, 9)
    m.cone(lemon, x, h, z, 0.26, 0.23, 0.08, 9)
    m.cone(teak, x, h + 0.081, z, 0.18, 0.18, 0.01, 9)
  }
}
function stall(m, k) {
  const c = palette[k]
  m.soft(teak, 0, 0.52, 0, 2.62, 1, 1.37)
  m.box(timber, 0, 1.04, 0, 2.78, 0.18, 1.53)
  for (const s of [-1, 1]) m.bar(dark, 0.083, s * 1.16, 0, 0, s * 1.16, 2.64, 0)
  for (let j = -3; j <= 3; j++) {
    const col = j % 2 ? c : white
    for (const s of [-1, 1]) m.box(col, j * 0.44, 2.63, s * 0.57, 0.452, 0.15, 1.29, 0, 0, s * 0.37)
    m.ball(col, j * 0.44, 2.36, 1.15, 0.23, 0.27, 0.107)
    m.ball(j < 0 ? red : sun, j * 0.34, 1.26, 0.32, 0.184, 0.185, 0.18)
  }
  m.box(sun, 0, 0.72, 0.69, 1.62, 0.12, 0.05)
}
function tower(m) {
  m.cone(teal, 0, 0, 0, 4.3, 3.6, 2.4)
  for (let i = 0; i < 6; i++) {
    const r = 3.46 - i * 0.245
    m.cone(i % 2 ? white : red, 0, 2 + i * 2.4, 0, r, r - 0.244, 2.41, 24)
    for (let j = 0; j < 4; j++) {
      const a = (j * PI) / 2 + ((i % 2) * PI) / 4
      m.ball(teal, r * sin(a), 3.1 + i * 2.4, r * cos(a), 0.5, 0.65, 0.5)
    }
  }
  m.cone(teal, 0, 16, 0, 2, 3.07, 1)
  m.cone(sun, 0, 17, 0, 3.15, 3.15, 0.22)
  m.cone(0xffec75, 0, 17.22, 0, 1.95, 1.95, 3.15)
  for (let j = 0; j < 12; j++) {
    const a = (tau * j) / 12
    m.bar(teal, 0.102, 1.96 * sin(a), 17, 1.96 * cos(a), 1.96 * sin(a), 20.4, 1.96 * cos(a))
    m.bar(teal, 0.063, 2.95 * sin(a), 17, 2.95 * cos(a), 2.95 * sin(a), 18.1, 2.95 * cos(a))
    m.bar(
      teal,
      0.07,
      2.95 * sin(a),
      18.1,
      2.95 * cos(a),
      2.95 * sin(a + PI / 6),
      18.1,
      2.95 * cos(a + PI / 6),
    )
  }
  m.cone(red, 0, 20.31, 0, 2.9, 0.35, 2.8)
  m.ball(sun, 0, 23.28, 0, 0.46, 0.64, 0.46)
}
function ship(m, wreck) {
  const hue = wreck ? dark : teal
  for (let side of [-1, 1]) {
    let prev
    for (let i = -10; i <= 10; i++) {
      const x = i * 0.94,
        t = i / 10,
        z = (1 - 0.96 * t * t) * side,
        y = t * t * 1.86
      const row = [
        [0, 0, hue],
        [2.35, 1.6, hue],
        [2.56, 1.65, sun],
        [2.63, 1.92, sun],
        [2.69, 1.94, hue],
        [2.82, 3.36, hue],
        [2.83, 3.37, timber],
        [2.83, 3.72, timber],
        [0, 3.72, timber],
      ].map(([r, h, c]) => m.point(x, h + y, r * z, c))
      m.strip(prev, row)
      prev = row
      if (i % 2 === 0 && Math.abs(i) < 8) {
        m.ball(sun, x, y + 2.6, 2.8 * z, 0.45, 0.45, 0.25)
        m.ball(ink, x, y + 2.6, 2.97 * z, 0.32, 0.32, 0.2)
      }
    }
  }
  for (const [x, h] of [
    [-3.86, 11.8],
    [1.8, 15.4],
  ]) {
    m.bar(dark, 0.21, x, 3.5, 0, x, h, 0)
    for (let side of [-1, 1]) m.bar(teak, 0.054, x + 3 * side, 4.6, 0, x, h - 2, 0)
    const y = h - 2.56
    m.bar(timber, 0.15, x - 3.6, y, 0, x + 3.6, y, 0)
    let prev
    for (let i = 0; i <= 13; i++) {
      const t = i / 13
      const row = []
      for (let j = 0; j <= 6; j++) {
        const f = j / 6
        const low = wreck ? 1.5 * (i % 2) * f ** 5 : 0
        const color = j === 0 || j === 6 ? (wreck ? teak : red) : white
        row.push(
          m.point(
            x + (t - 0.5) * (5.35 + 1.07 * f) + 0.32 * sin(PI * f),
            y - 0.12 - f * (y - 5.7) + low,
            0.35 + 1.52 * sin(f * PI),
            color,
          ),
        )
      }
      m.strip(prev, row)
      prev = row
    }
    const c = wreck ? ink : red
    m.ix.push(m.point(x, h, 0, c), m.point(x + 3.2, h - 0.42, 0.2, c), m.point(x, h - 1.36, 0, c))
  }
}
function cliffs(m, k) {
  const lava = k === 'volcano',
    arch = k === 'arch'
  for (let i = -5; i <= 5; i++) {
    const h = 9 + 5 * cos(i * 0.73) + 3.75 * sin(i * 22.4) + (arch ? 4 : 0)
    if (arch && Math.abs(i) < 3) continue
    const x = i * 2.43,
      z = 3 * sin(i * 31)
    m.cone(lava ? 0x4a344c : 0x428390, x, -1, z, 4.2, 2.75, h, 7)
    m.rock(lava ? 0x633746 : 0x549396, x, h * 0.4, z + 1.2, 3, h * 0.76, 2.5, 0.17 * sin(i))
    if (!lava)
      for (let j = 0; j < 4; j++)
        m.ball(
          j % 2 ? 0x4da745 : 0x188261,
          x + 1.58 * cos(j * 2),
          h - 1,
          z + 1.5 * sin(j * 2),
          2.63,
          1.15 + sin(i + j) * 0.54,
          2.1,
        )
  }
  if (arch)
    for (let i = -6; i <= 6; i++) {
      const a = (i * PI) / 12
      m.rock(i % 2 ? 0x579b9a : 0x45868e, 9 * sin(a), 10 + 8 * cos(a), 0, 3, 3.2, 3.6, -a)
      if (Math.abs(i) < 4) m.ball(0x61ad43, 10 * sin(a), 11 + 10 * cos(a), 0, 2.86, 1.19, 3.46, -a)
    }
}
function volcano(m) {
  const rim = 0xda4231
  m.cone(0x453454, 0, -1, 0, 21, 12, 18, 15)
  m.cone(0x71384b, 0, 16, 0, 12.7, 6.7, 13, 15)
  m.cone(rim, 0, 28, 0, 7.65, 6.94, 1.4, 15)
  m.cone(sun, 0, 29.45, 0, 7.1, 6.3, 0.38, 15)
  for (let i = 0; i < 14; i++) {
    const a = (i * tau) / 14
    m.rock(
      0x4e394e,
      14 * sin(a),
      6,
      14 * cos(a),
      4.1,
      8.5 + 4 * sin(i * 13.2),
      4.8,
      -0.31 * sin(a),
      0,
      0.31 * cos(a),
    )
    const h = 6 + 4 * sin(i * 7)
    for (const k of [0, 1])
      m.bar(
        k ? 0xffbc26 : 0xf94a17,
        k ? 0.29 : 0.76,
        7.28 * sin(a),
        29.65,
        7.28 * cos(a),
        (8 + h * 0.43) * sin(a),
        29 - h,
        (8 + h * 0.43) * cos(a),
      )
  }
}
function pearl(m, k) {
  for (let i = -5; i <= 5; i++) {
    const a = i * 0.227
    m.ball(i % 2 ? 0xfa7392 : 0xffa195, 3.7 * sin(a), 3.7 * cos(a), 0, 1.06, 3.5, 0.78, -a)
  }
  m.ball(0xffd2a3, 0, 0.2, 1.66, 4.6, 0.84, 3.6)
  m.ball(0xfff2dd, 0, 2.4, 2.12, 2.25, 2.25, 2.25)
  m.ball(foam, -0.91, 3.46, 3.94, 0.38, 0.51, 0.18, -0.49)
}
function whale(m) {
  m.ball(0x0f8bc8, 0, 0.8, 0, 7, 3.68, 3.55)
  m.ball(0xabf0ed, 0.65, -0.32, 0, 6.67, 2.56, 3.38)
  for (let s of [-1, 1]) {
    m.ball(ink, 3.81, 1.96, s * 2.74, 0.51, 0.55, 0.37)
    m.ball(white, 3.98, 2.13, s * 3.05, 0.15, 0.15, 0.1)
    m.ball(pink, 3.87, 1.12, s * 2.88, 0.65, 0.24, 0.17)
    m.ball(0x168ec8, 0.17, 0.45, s * 3.6, 1.72, 0.5, 1.46, 0.32, 0.51 * s)
    m.ball(0x168ec8, -9, 4.6, s * 1.51, 2.36, 0.67, 1.51, -0.15, 0.73 * s)
  }
  m.ball(0x1587bd, -6.26, 1.94, 0, 3.79, 1.67, 1.8, -0.67)
  for (let i = 0; i < 8; i++)
    for (let k = 0; k < 6; k++) {
      const a = (i * tau) / 8,
        t = k / 5
      m.ball(
        foam,
        t * t * 2.64 * sin(a),
        4 + 5.8 * sin(t * 2.28),
        t * t * 2.64 * cos(a),
        0.25,
        0.55,
        0.25,
        0.42 * t,
      )
    }
}
function cabin(m, k) {
  const c = palette[k]
  m.soft(white, 0, 2.25, 0, 7.5, 4.5, 6.4)
  for (let s of [-1, 1]) {
    m.soft(c, s * 2.15, 5.2, 0, 5, 0.56, 7.8, -s * 0.46)
    m.box(teal, s * 2.23, 2.25, 3.24, 1.7, 1.88, 0.22)
    m.box(lemon, s * 2.23, 2.25, 3.35, 1.38, 1.49, 0.12)
    m.box(teal, s * 2.23, 2.25, 3.43, 0.09, 1.67, 0.11)
    m.box(teal, s * 2.23, 2.25, 3.43, 1.55, 0.09, 0.1)
  }
  m.soft(c, 0, 1.41, 3.25, 1.74, 2.82, 0.31)
  m.ball(sun, 0.55, 1.52, 3.43, 0.17, 0.17, 0.17)
  m.box(c, 0, 0.24, 0, 7.56, 0.48, 6.48)
}
function balloon(m, k) {
  const colors = [red, jade, pink, blue]
  for (let i = 0; i < 16; i++) {
    const a = (tau * i) / 16
    m.ball(i % 2 ? colors[k] : white, 2.41 * sin(a), 9.34, 2.41 * cos(a), 1.1, 4.3, 1.68, 0, a)
    m.bar(dark, 0.034, 1.26 * sin(a), 5.4, 1.26 * cos(a), 0.85 * sin(a), 1.24, 0.85 * cos(a))
  }
  m.ball(sun, 0, 9, 0, 2.8, 4.32, 2.8)
  m.cone(sun, 0, 4.51, 0, 1.09, 2.48, 1, 24)
  m.cone(teak, 0, 0, 0, 0.86, 1.16, 1.68)
  m.cone(sun, 0, 1.32, 0, 1.17, 1.2, 0.22)
}
function crystals(m, k) {
  for (let j = -2; j <= 2; j++) {
    const h = 3.92 - 1.26 * Math.abs(j) + 0.42 * cos(k * 9 + j)
    const x = j * 0.48,
      z = 0.42 * sin(k + j * 9)
    const core = j % 2 ? 0xe73f2c : 0xff8713
    m.cone(core, x, 0, z, 0.29, 0.41, h - 0.74, 6)
    m.cone(j % 2 ? 0xff9d17 : 0xffde41, x, h - 0.74, z, 0.41, 0.005, 0.74, 6)
    m.rock(0x3c294a, x, 0.33, z + 0.46, 0.77, 0.61, 0.71, j)
  }
}
function tideArch(m) {
  for (const s of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const c = k % 2 ? 0x3c8287 : 0x68aaa2
      m.soft(c, s * 5.5, 1.13 + 2.12 * k, 0, 2.14 + 0.27 * cos(k), 2.25, 3.35, 0.023 * s)
      m.soft(k % 2 ? sun : jade, s * 5.5, 2.08 + 2.12 * k, 0, 2.36, 0.35, 3.44)
    }
    m.ball(0x5fbc43, 5.3 * s, 8.57, 0, 2.05, 0.95, 2)
    for (let i = 0; i < 4; i++)
      m.rock(0x74bd28, 5.1 * s + i * 0.39, 8.06 - i * 0.5, 1.7, 0.34, 0.83, 0.26, 0.35 * sin(i))
  }
  for (let i = -3; i <= 3; i++) {
    m.soft(i ? 0x57958a : sun, i * 1.36, 9.53 - i * i * 0.103, 0, 1.47, 1.88, 2.45, -i * 0.14)
    m.ball(i ? 0x8fcb32 : 0x69b228, 1.34 * i, 10.49 - i * i * 0.113, 0, 1.29, 0.68, 1.28)
  }
  m.rock(jade, 0, 9.54, 1.24, 0.5, 0.76, 0.34)
}
export function paintProp(key, k, mat) {
  const m = new Craft()
  switch (key) {
    case 'tower':
      tower(m)
      break
    case 'balloon':
      balloon(m, k)
      break
    case 'crystals':
      crystals(m, k)
      break
    case 'tideArch':
      tideArch(m)
      break
    case 'horizon':
      for (let i = -3; i <= 3; i++) {
        const h = 5.2 + 2.4 * sin(i + 1) + 5 * cos(i * k + 0.33) ** 2
        m.ball(0x9adef6, i * 6, h * 0.16, cos(i * 5) * 3, 4.43, h, 7.7)
      }
      break
    case 'whale':
      whale(m)
      break
    case 'cabin':
      cabin(m, k)
      break
    case 'ship':
    case 'wreck':
      ship(m, key === 'wreck')
      break
    case 'arch':
    case 'cliffs':
      cliffs(m, key)
      break
    case 'volcano':
      volcano(m)
      break
    case 'pearl':
      pearl(m)
      break
    case 'cargo':
    case 'chest':
      chest(m, key === 'chest')
      break
    case 'coral':
      coral(m, k)
      break
    case 'stall':
      stall(m, k)
      break
    case 'stone':
      for (let i = 0; i < 5; i++)
        m.rock(
          [0x598388, 0x786881, 0x54618c, 0x97665c][k],
          0.77 * sin(i),
          0.36 + 0.28 * sin(39 * i),
          0.68 * cos(i),
          0.81,
          1.04 + 0.61 * cos(6 * i + k),
          0.92,
          i,
        )
      break
    case 'festoon':
      for (const x of [-flagPost.spacing, flagPost.spacing]) {
        m.bar(teak, flagPost.shaft, x, 0, 0, x, 7.4, 0)
        m.cone(jade, x, 0.11, 0, flagPost.foot, 0.3, 1.42)
        m.cone(sun, x, 1.53, 0, 0.33, 0.33, 0.15)
        m.ball(sun, x, flagPost.tip, 0, 0.29, flagPost.crown, 0.29)
      }
      pennants(m, -flagPost.spacing, 7.22, flagPost.spacing, 7.22, 0, 14)
      break
    case 'cloud':
      for (let i = 0; i < 12; i++) {
        const x = sin(i * 31) * 9
        m.ball(
          0xf6ffff,
          x,
          1.45 - (0.062 * x * x) / 2,
          cos(i * 5.6) * 2,
          3 + cos(i),
          3 - 0.175 * Math.abs(x),
          3.1,
        )
      }
      break
    case 'steam':
      for (let i = 0; i < 6; i++)
        m.ball(
          i < 2 ? 0xffce9a : 0xe1c3ca,
          0.21 * i * i,
          2.28 * i,
          1.46 * cos(i),
          2.6 + i * 0.46,
          2.32 + i * 0.33,
          2.9 + i * 0.54,
        )
      break
  }
  return m.fin(mat)
}
