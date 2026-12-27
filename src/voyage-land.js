import * as T from 'three'
import { Craft } from './voyage-art.js'
import { tide } from './voyage-ocean.js'
import { reefLayout, reefPost } from './open-rails.js'

const { cos, sin, PI, abs, min, max, hypot } = Math
const tau = 2 * PI
const pathColor = new T.Color()
export const rand = (state) => () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296

// [path, ground cover, cliff face, wet stone] per landscape.
const sand = [0xffd787, 0xa2d74c, 0xefaa5e, 0xd38748]
const coral = [0xffd6a0, 0xff9a86, 0xd4718f, 0x725993]
const stone = [0xd7c5a0, 0x7ba8a5, 0x49788c, 0x336379]
const lava = [0xa17b74, 0x5e455f, 0x553650, 0x342a42]
const grass = [0xf0c375, 0x7bce39, 0x769851, 0x306f76]
const tile = [0xffca80, 0x5fcaaa, 0x4e7992, 0x254765]
const tones = {
  beach: sand,
  coral,
  wreck: [0xf7c879, 0xb99c69, 0x79594b, 0x58445c],
  arch: stone,
  falls: grass,
  sky: [0xffdb82, 0xafd955, 0x7ca04b, 0x406686],
  lava,
  crater: lava,
  lagoon: grass,
  plaza: tile,
  port: tile,
  gold: sand,
  sand,
  rock: stone,
  tile,
  grass,
  planks: [0xe39c51, 0xdc8844, 0x975428, 0x5c3948],
}
export function surfaceMaterial() {
  const random = rand(186),
    size = 192,
    texels = new Uint8Array(4 * size * size)
  for (let i = 0; i < size * size; i++) {
    const x = i % size,
      z = Math.floor(i / size)
    const n =
      239 +
      random() * 14 +
      4.5 * sin(((x * tau) / size) * 3 + 2.2 * cos(((z * tau) / size) * 4)) -
      (random() < 0.009 ? 40 : 0)
    texels.set([min(n, 255), min(n, 255), min(n, 255), 255], 4 * i)
  }
  const map = new T.DataTexture(texels, size, size)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.minFilter = T.LinearMipMapLinearFilter
  map.magFilter = T.LinearFilter
  map.generateMipmaps = map.needsUpdate = true
  map.anisotropy = 4
  return new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.98, map, side: T.DoubleSide })
}
function surface(m, mat) {
  const mesh = m.fin(mat)
  const uv = []
  for (let i = 0; i < m.p.length; i += 3) uv.push(m.p[i] / 5, m.p[i + 2] / 5)
  mesh.geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  return mesh
}
function tint(palette, d, x, z) {
  const mottled = 0.22 * sin(2.1 * x + sin(z)) + 0.13 * cos(3.74 * z + sin(x * 1.59))
  const f = min(1, max(0, (d + mottled + 0.37) * 1.48))
  return pathColor.set(palette[0]).lerp(tone.set(palette[1]), f)
}
const tone = new T.Color()
function stars(m, random, x, y, z) {
  const a = random() * tau
  const color = [0xff7e32, 0xff5471, 0xffba38][Math.floor(random() * 3)]
  for (let k = 0; k < 5; k++) {
    const t = a + (k * tau) / 5
    m.rock(color, x + 0.25 * sin(t), y + 0.045, z + 0.25 * cos(t), 0.174, 0.088, 0.312, 0, t)
    m.rock(0xffdd89, x + 0.315 * sin(t), y + 0.124, z + 0.315 * cos(t), 0.048, 0.037, 0.047)
  }
}
function leaves(m, random, x, y, z, lush) {
  const a = random() * tau
  for (let k = 0; k < 5; k++) {
    const t = a + (k * tau) / 5,
      h = 0.15 + random() * 0.26
    m.rock(
      lush ? (k % 2 ? 0x529b29 : 0xaada38) : k % 2 ? 0x408447 : 0x8ccb30,
      x + 0.135 * sin(t),
      y + h * 0.47,
      z + 0.135 * cos(t),
      0.08,
      h,
      0.065,
      0,
      t,
      0.58,
    )
  }
}
function stripe(m, x, y, z, a) {
  const c = cos(a),
    s = sin(a)
  for (let i = -1; i < 2; i++)
    m.rock(
      [0xf2cc86, 0xf6d470, 0xffe4a9][i + 1],
      x + 0.16 * i * c,
      y + 0.01,
      z + 0.16 * i * s,
      0.106,
      0.02,
      0.195,
      0,
      -a,
    )
}
export function islandMesh(o, mat) {
  const m = new Craft(),
    random = rand(o.index * 587 + 109)
  const theme = tones[o.zone],
    hot = theme === lava,
    r = o.r,
    h = o.y - tide,
    n = 96
  const lanes = o.trails.map((t) => [sin(t.h), cos(t.h), t.width / 2])
  const lane = (x, z) => {
    let d = Infinity
    for (const [u, v, w] of lanes) d = min(d, (x * u - z * v > 0 ? abs(x * v + z * u) : hypot(x, z)) - w)
    return d
  }
  const around = (fn) => Array.from({ length: n }, (_, i) => fn((i * tau) / n))
  let prev
  const steps = Math.ceil(r * 1.6)
  for (let i = 0; i <= steps; i++) {
    const row = around((a) => {
      const k = max(i, 0.001) / steps,
        x = r * k * sin(a),
        z = r * k * cos(a)
      const d = lane(x, z)
      let shade = 0.976 + 0.067 * random() + 0.045 * sin(x + cos(z * 2)) + 0.046 * cos(z * 2.3)
      for (const p of o.dress) {
        const dx = x - (p.x - o.x),
          dz = z - (p.z - o.z)
        shade *= 1 - 0.45 * max(0, 1 - (dx * dx + dz * dz) / (6 * p.s * p.s)) ** 2
      }
      return m.point(x, 0, z, tint(theme, d, x, z), shade)
    })
    m.strip(prev, row, true)
    prev = row
  }
  const lip = (delta, y, ink, k, wave = 0) => {
    const row = around((a) => {
      const d = r + delta + wave * (sin(a * 9) + 0.42 * cos(17 * a))
      return m.point(d * sin(a), y, d * cos(a), ink, k + 0.07 * cos(5 * a))
    })
    m.strip(prev, row, true)
    prev = row
  }
  lip(0.08, -0.13, theme[1], 1.03)
  lip(0.12, -0.44, theme[1], 0.8)
  lip(0.05, -0.58, theme[2], 0.83)
  lip(-0.18, -1.2, theme[2], 1.15, 0.18)
  lip(-0.38, -1.53, theme[2], 0.91, 0.24)
  lip(-0.36, -h * 0.68, theme[3], 0.73, 0.58)
  lip(0.84, -h - 0.25, theme[3], 0.85, 0.7)
  for (let i = 0; i < 28; i++) {
    const a = (i * tau) / 28,
      x = (r - 0.55) * sin(a),
      z = (r - 0.55) * cos(a)
    const b = h * (0.25 + 0.18 * random())
    m.rock(hot ? 0x4e3149 : theme[2], x, -h + b * 0.68, z, 1.52 + random(), b, 1.04 + random(), 0.07, a)
    if (hot && i % 4 === 2) m.bar(0xf6481b, 0.23, x * 1.065, -1.5, z * 1.065, x * 1.09, -h * 0.7, z * 1.09)
    if (!hot)
      m.rock(0xccffff, x * 1.166, -h + 0.025, z * 1.166, 1.4 + random(), 0.065, 0.57 + random() * 0.42, 0, a)
  }
  for (let i = 0; i < r * 4.2; i++) {
    const a = random() * tau,
      rho = r * (0.3 + 0.64 * random()),
      x = rho * sin(a),
      z = rho * cos(a)
    const d = lane(x, z)
    if (d < 0.3 || d > 3.9) continue
    if (hot) {
      if (i % 3 === 0) m.rock(i % 2 ? 0xff6c1a : 0x442b56, x, 0, z, 0.18, 0.3, 0.21, 0, a)
    } else if (i % 5 === 2 && ['beach', 'gold', 'coral', 'lagoon', 'wreck'].includes(o.zone))
      stars(m, random, x, 0, z)
    else leaves(m, random, x, 0, z, i % 3 === 0)
  }
  for (let i = 0; i < 32; i++) {
    const a = random() * tau,
      d = r * random(),
      x = sin(a) * d,
      z = cos(a) * d
    if (abs(lane(x, z) + 0.89) > 1.3) continue
    if (i % 8 === 0 && !hot) stripe(m, x, 0.004, z, a)
    else m.rock(theme[0], x, 0.002, z, 0.16, 0.016, 0.29, 0, a)
  }
  return surface(m, mat)
}

export function roadMesh(b, mat, id) {
  const m = new Craft(),
    random = rand(81 + id * 157),
    plate = b.type === 'planks'
  const them = tones[b.type],
    l = hypot(b.x2 - b.x1, b.z2 - b.z1),
    w = b.width * 0.5
  const steps = Math.ceil(l * 1.3),
    cols = 2 * Math.ceil(w * 1.7),
    lane = min(3.92, w * 0.69)
  const dy = b.y2 - b.y1,
    slope = dy / l
  let prev
  for (let i = 0; i <= steps; i++) {
    const t = i / steps,
      h = t * dy + 0.028,
      z = -l * t
    const row = []
    for (let j = 0; j <= cols; j++) {
      const x = w * ((j * 2) / cols - 1)
      row.push(
        m.point(
          x,
          h,
          z,
          tint(them, abs(x) - lane, x, z),
          0.97 + random() * 0.078 + 0.047 * sin(x * 2 + cos(z)),
        ),
      )
    }
    m.strip(row, prev)
    prev = row
  }
  const raised = plate || b.type === 'tile'
  for (let side of [-1, 1]) {
    let prev
    for (let i = 0; i <= steps; i++) {
      const t = i / steps,
        h = t * dy,
        z = -l * t,
        base = raised ? h - 0.68 : tide - b.y1 - 0.15
      const row = [
        m.point(w * side, h + 0.028, z, them[1]),
        m.point((w + 0.11) * side, h - 0.23, z, them[1], 0.8),
        m.point(w * side, h - 0.36, z, them[2], 1.19),
        m.point((w - 0.22) * side, base, z, them[3], 0.75),
      ]
      m.strip(prev, row)
      prev = row
    }
    for (let i = 1; i < steps - 2; i += 5) {
      const z = (-l * i) / steps,
        h = -z * slope,
        base = tide - b.y1 - 0.65
      if (raised) {
        m.cone(plate ? 0x70341e : 0x375875, (w - 0.7) * side, base, z, 0.51, 0.42, h - base, 8)
      } else {
        const depth = h - base
        m.rock(them[2], w * side, h - depth * 0.63, z, 1.36, 0.58 * depth, 2.7, 0.056, 0, Math.atan(slope))
        if (b.type === 'lava')
          m.rock(0xff4a1e, (w - 0.37) * side, h + 0.17, z, 0.29, 0.67, 0.65, 0.36, 0, 0.21)
        else if (b.type === 'rock') m.rock(0x627889, (w - 0.39) * side, h + 0.17, z, 0.54, 0.49, 0.84, 0.16)
        else if (b.type === 'coral') stars(m, random, (w - 1.21) * side, h, z)
        else leaves(m, random, (w - 0.7) * side, h, z, true)
      }
    }
  }
  if (raised) {
    const { count, edge, hasPost } = reefLayout(l, b.width, plate)
    const pitch = Math.atan(slope)
    for (let i = 0; i < count; i++) {
      const d = (l * (i + 0.5)) / count,
        y = d * slope
      const colors = plate ? [0xe7a557, 0xd5803b, 0xe89c4e, 0xedb76c] : [0xffda8b, 0xfed07e]
      m.box(
        colors[i % colors.length],
        0,
        y - 0.098,
        -d,
        2 * w,
        0.33,
        l / count / cos(pitch) - 0.054,
        0,
        0,
        pitch,
      )
      for (const side of [-1, 1]) {
        m.box(
          plate ? 0x803a24 : 0x00a798,
          (w - 0.33) * side,
          y + 0.062,
          -d,
          plate ? 0.14 : 0.52,
          0.034,
          plate ? 0.14 : l / count - 0.022,
          0,
          0,
          pitch,
        )
        if (hasPost(i)) {
          m.cone(0x753f2d, side * edge, y, -d, reefPost.shaft, 0.17, 1.2)
          m.cone(i % 2 ? 0x05b9ae : 0xff6e3e, side * edge, y + 0.8, -d, 0.19, 0.19, 0.27)
          m.ball(0xffcb62, side * edge, y + reefPost.tip, -d, 0.213, reefPost.crown, 0.213)
        }
      }
    }
  } else {
    for (let side of [-1, 1])
      for (let i = 0; i < 46; i++) {
        const d = (0.08 + 0.84 * random()) * l
        m.rock(
          i % 2 ? them[0] : them[1],
          (lane + random() * 1.9 - 0.78) * side,
          d * slope + 0.035,
          -d,
          0.06 + random() * 0.14,
          0.024,
          0.24,
          0,
          0,
          Math.atan(slope),
        )
      }
  }
  return surface(m, mat)
}
