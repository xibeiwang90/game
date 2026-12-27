import * as T from 'three'
import {
  V,
  Batch,
  colors,
  random,
  sin,
  cos,
  PI,
  TAU,
  round,
  bead,
  tube,
  coin,
  ball,
  firCone,
  gem,
  gemTip,
  star,
} from './alpine-shapes.js'

const {
  white,
  snow,
  warm,
  slate,
  bark,
  timber,
  cocoa,
  red,
  pine,
  blue,
  green,
  mint,
  pink,
  gold,
  berry,
  ice,
} = colors
const bulbs = [0xff2245, 0xffdb35, 0x49faff, 0xff5185, 0x20ffaa]
const palette = [red, blue, mint, berry]
const pair = [-1, 1]

function parcel(p, x, y, z, r, color, band) {
  p.box(color, x, y + r * 0.42, z, r, 0.84 * r, 0.91 * r)
  p.box(color, x, y + r * 0.8, z, 1.06 * r, 0.21 * r, 0.97 * r)
  p.box(band, x, y + r * 0.46, z, 0.19 * r, 0.925 * r, 0.99 * r)
  p.box(band, x, y + r * 0.46, z, 1.08 * r, 0.92 * r, 0.19 * r)
  for (const s of pair)
    p.dot(band, x + s * 0.14 * r, y + 0.98 * r, z, 0.185 * r, 0.09 * r, 0.085 * r, s * 0.43)
}
function string(p, l, w, h, sag, depth, count) {
  let last
  for (let i = 0; i <= count; i++) {
    const u = i / count,
      x = w * (u - 0.5),
      y = h - 4 * sag * u * (1 - u)
    const next = V(x, y, depth)
    if (last) p.beam(pine, last, next, 0.052)
    l.dot(bulbs[i % bulbs.length], x, y - 0.093, depth, 0.117, 0.157, 0.117)
    last = next
  }
}
function clock(p, l, x, y, z, r) {
  p.put(coin, cocoa, x, y, z, r * 1.18, 0.28, r * 1.18, 0, 0, PI / 2)
  p.put(coin, gold, x, y, z + 0.15, r * 1.08, 0.1, r * 1.08, 0, 0, PI / 2)
  l.put(coin, 0xffe39a, x, y, z + 0.21, r, 0.04, r, 0, 0, PI / 2)
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6
    p.box(bark, x + r * 0.87 * sin(a), y + r * 0.87 * cos(a), z + 0.26, r * 0.066, r * 0.15, 0.052, -a)
  }
  p.beam(slate, V(x, y, z + 0.27), V(x + r * 0.52, y + r * 0.41, z + 0.27), r * 0.1)
  p.beam(slate, V(x, y, z + 0.27), V(x - r * 0.36, y + r * 0.28, z + 0.27), r * 0.12)
  p.dot(berry, x, y, z + 0.31, 0.13 * r)
}
function chalet(p, l, tone) {
  const tall = tone === 3,
    roof = palette[tone],
    h = tall ? 7.25 : 4.75
  p.put(round, cocoa, 0, 0.43, 0, 7.68, 0.86, 6.38)
  p.box([0xed904e, 0xd76041, 0xf4b356, 0xd44835][tone], 0, h * 0.5 + 0.15, 0, 7.24, h - 0.15, 6)
  // Stepped timber gable with a thick overhanging cap of powder snow.
  for (let i = 0; i < 11; i++) p.box(i % 2 ? timber : bark, 0, h + i * 0.281, 0, (11 - i) * 0.65, 0.3, 6)
  for (const s of pair) {
    p.box(cocoa, 3.47 * s, h * 0.49, 2.98, 0.43, h, 0.39)
    p.box(cocoa, 3.47 * s, h * 0.49, -2.98, 0.43, h, 0.39)
    p.box(roof, 2.05 * s, h + 1.28, 0, 5.67, 0.52, 7.95, -s * 0.731)
    p.put(round, snow, 2.06 * s, h + 1.62, 0, 5.79, 0.51, 8.14, -s * 0.731)
    for (const d of pair) p.box(gold, 2.06 * s, h + 1.24, d * 4, 5.66, 0.128, 0.08, -s * 0.731)
    for (let i = 0; i < 9; i++) {
      p.dot(snow, s * 4.04, h - 0.19, -3.67 + i * 0.92, 0.33, 0.34 + 0.14 * sin(i), 0.67)
      if (i % 2 === 0) p.put(gemTip, ice, s * 4.1, h - 0.44, -3.67 + i * 0.92, 0.113, 0.8, 0.113, PI)
    }
    for (let j = 0; j < (tall ? 2 : 1); j++) {
      const y = 2.29 + 2.68 * j
      for (const face of pair) {
        p.box(cocoa, s * 2.18, y, face * 3.03, 1.56, 1.91, 0.24)
        l.box(j ? 0xffb53d : 0xffd978, s * 2.18, y, face * 3.17, 1.24, 1.57, 0.08)
        p.box(bark, s * 2.18, y, face * 3.23, 0.119, 1.72, 0.12)
        p.box(bark, s * 2.18, y, face * 3.23, 1.47, 0.135, 0.12)
        p.box(roof, s * 2.18, y - 1, face * 3.23, 1.84, 0.26, 0.44)
        p.put(round, snow, s * 2.18, y - 0.85, face * 3.23, 1.88, 0.18, 0.46)
      }
      p.box(cocoa, s * 3.67, y, 0, 0.19, 2.08, 3.84)
      l.box(0xffc447, s * 3.78, y, 0, 0.12, 1.76, 3.6)
      for (const k of [-1, 0, 1]) p.box(bark, s * 3.86, y, k * 0.92, 0.09, 1.88, 0.14)
      p.box(bark, s * 3.86, y, 0, 0.12, 0.14, 3.74)
    }
  }
  p.box(cocoa, 0, 1.85, 3.17, 2.14, 3.47, 0.31)
  p.box(roof, 0, 1.76, 3.34, 1.83, 3.22, 0.1)
  p.dot(gold, 0.61, 1.45, 3.44, 0.108)
  p.box(cocoa, 0, 0.18, 3.58, 2.91, 0.36, 1.36)
  for (let i = 0; i < 15; i++) {
    const a = (i * TAU) / 15
    p.dot(i % 2 ? pine : green, 0.48 * sin(a), 2.41 + 0.48 * cos(a), 3.48, 0.19)
  }
  for (const s of pair) p.dot(red, s * 0.17, 1.95, 3.69, 0.23, 0.146, 0.08, s * 0.4)
  string(p, l, 7.32, h - 0.24, 0.56, 3.52, 14)
  p.box(berry, 2.12, h + 2.65, -0.8, 0.88, 3.03, 1)
  p.box(cocoa, 2.12, h + 4.09, -0.8, 1.12, 0.29, 1.19)
  p.put(round, snow, 2.12, h + 4.29, -0.8, 1.18, 0.22, 1.25)
  if (tall) {
    clock(p, l, 0, h + 1, 3.19, 1.32)
    p.box(cocoa, 0, h + 4.36, 0, 0.16, 2.36, 0.16)
    p.box(red, 0.98, h + 5.07, 0, 1.92, 0.98, 0.142)
    l.put(star, warm, 0.78, h + 5.08, 0.08, 0.31)
  } else {
    p.put(coin, cocoa, 0, h + 0.95, 3.06, 0.89, 0.14, 0.89, 0, 0, PI / 2)
    l.put(star, warm, 0, h + 0.94, 3.12, 0.65)
  }
  parcel(p, -2.47, 0.04, 3.81, 0.83, red, gold)
  parcel(p, -1.78, 0.02, 4.01, 0.58, mint, white)
}
function spruce(p, l, tone) {
  const rng = random(538 + tone)
  p.put(tube, bark, 0, 1.12, 0, 0.31, 2.24)
  p.dot(snow, 0, 0.052, 0, 1.16, 0.48, 0.98)
  for (let i = 0; i < 4; i++) {
    const y = 1.63 + i * 1.24,
      r = 2.14 - i * 0.39
    p.put(firCone, i % 2 ? pine : green, 0, y + 0.39, 0, r, 2.32, r, 0, i * 0.4, 0, 0.43)
    p.put(firCone, snow, 0, y + 0.76, 0, r * 0.93, 2.21, r * 0.93, 0, i * 0.4, 0, 0.38)
    for (let j = 0; j < 9; j++) {
      const a = (j * TAU) / 9 + i * 0.5
      const x = r * 0.76 * cos(a),
        z = r * 0.76 * sin(a)
      p.dot(snow, x, y - 0.24, z, 0.217 * r, 0.143 + rng() * 0.24, 0.216 * r)
      if (tone) l.dot(bulbs[(i + j) % 5], x * 1.15, y - 0.45, z * 1.15, 0.12 + 0.043 * rng())
    }
  }
  if (tone) {
    for (let i = 0; i < 3; i++) l.put(star, warm, 0, 6.88, 0, 0.61, 0.61, 0.47, 0, (i * PI) / 3)
    parcel(p, -0.77, 0.03, 1.06, 1.05, red, gold)
    parcel(p, 0.55, 0.03, 1.23, 0.86, mint, red)
  }
}
function lantern(p, l, tone) {
  p.put(tube, slate, 0, 1.69, 0, 0.132, 3.38)
  p.put(tube, slate, 0, 0.31, 0, 0.35, 0.62)
  for (const y of [0.61, 2.93, 3.36, 4.37]) p.put(tube, gold, 0, y, 0, y === 0.61 ? 0.36 : 0.29, 0.12)
  p.put(tube, slate, 0, 3.42, 0, 0.48, 0.14)
  l.put(tube, warm, 0, 3.94, 0, 0.35, 0.94)
  for (const s of pair) for (const a of pair) p.box(slate, s * 0.26, 3.94, a * 0.26, 0.075, 1, 0.075)
  p.put(gemTip, tone ? red : green, 0, 4.63, 0, 0.6, 0.53)
  p.put(gemTip, snow, 0, 4.79, 0, 0.5, 0.48)
  p.dot(gold, 0, 5.08, 0, 0.121)
  for (const s of pair) p.dot(red, s * 0.14, 3.14, 0.19, 0.16, 0.11, 0.069, s * 0.37)
}
function stall(p, l, tone) {
  const c = palette[tone]
  p.box(timber, 0, 0.62, 0, 5.03, 1.24, 2.62)
  p.box(cocoa, 0, 1.26, 0.02, 5.45, 0.18, 2.95)
  for (const s of pair) {
    for (const t of pair) p.box(bark, 2.31 * s, 2, 1.07 * t, 0.215, 3.87, 0.215)
    for (let j = 0; j < 11; j++) {
      const x = (j - 5) * 0.51,
        hue = j % 2 ? white : c
      p.box(hue, x, 4.18, s * 0.92, 0.514, 0.22, 2.14, 0, 0, s * 0.44)
      p.dot(hue, x, 3.69, s * 1.85, 0.267, 0.34, 0.085)
    }
    p.put(round, snow, 0, 4.56, s * 0.68, 5.89, 0.33, 1.62, 0, 0, s * 0.44)
    p.box(c, 0, 0.78, s * 1.34, 4.96, 0.61, 0.12)
    for (let i = -2; i <= 2; i++)
      l.put(star, warm, i * 0.93, 0.77, s * 1.42, 0.207, 0.207, 0.207, 0, s === 1 ? 0 : PI)
  }
  string(p, l, 4.68, 3.64, 0.44, 1.49, 10)
  for (let i = -2; i <= 2; i++) {
    if (tone === 2)
      parcel(
        p,
        0.86 * i,
        1.35,
        0.25,
        0.54 + 0.15 * cos(i * 1.9),
        palette[i + 2] || pink,
        i % 2 ? gold : white,
      )
    else
      for (const s of pair) {
        if (tone === 0) {
          p.dot(red, 0.86 * i, 1.68, 0.59 * s, 0.34, 0.32, 0.35)
          p.dot(mint, 0.86 * i + 0.09, 2, 0.59 * s, 0.165, 0.061, 0.102, 0.53)
        } else {
          p.dot(gold, 0.86 * i, 1.59, 0.59 * s, 0.37, 0.28, 0.52)
          for (let j = 0; j < 3; j++)
            p.dot(white, 0.86 * i, 1.83, 0.59 * s + j * 0.18 - 0.18, 0.16, 0.047, 0.054)
        }
      }
  }
}
function snowman(p, l, tone) {
  const scarf = tone ? blue : red
  p.put(ball, snow, 0, 1.08, 0, 1.15, 1.11, 1.15)
  p.put(ball, snow, 0, 2.61, 0, 0.854, 0.821, 0.854)
  p.put(tube, scarf, 0, 1.91, 0, 0.84, 0.31)
  p.put(round, scarf, 0.39, 1.53, 0.826, 0.33, 0.94, 0.32, 0.23)
  for (const s of pair) {
    p.dot(slate, s * 0.29, 2.71, 0.79, 0.099, 0.134, 0.089)
    p.dot(pink, s * 0.48, 2.49, 0.704, 0.176, 0.101, 0.061, 0, 0.39 * s)
    p.beam(bark, V(s * 0.76, 1.14, 0), V(s * 1.62, 2.16, 0), 0.129)
    p.dot(scarf, s * 1.62, 2.13, 0, 0.23, 0.282, 0.223, -s * 0.46)
  }
  p.put(gemTip, 0xff791e, 0, 2.51, 1.08, 0.164, 0.66, 0.164, 0, 0, PI * 0.5)
  p.dot(scarf, 0, 3.34, 0, 0.86, 0.6, 0.86)
  p.put(tube, white, 0, 3.16, 0, 0.903, 0.234)
  p.dot(white, 0, 4.01, 0, 0.24)
  for (let i = 0; i < 3; i++) p.dot(slate, 0, 0.74 + i * 0.34, 1.09, 0.095)
}
function crystal(p, l, tone) {
  const rng = random(1533 + tone)
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 5,
      r = i === 5 ? 1.09 : 0.54 + rng() * 0.33
    const h = i === 5 ? 6.84 : 1.84 + rng() * 2.89
    const angle = i === 5 ? 0 : 0.33 + rng() * 0.29,
      reach = i === 5 ? 0 : 1.22
    const color = tone ? [0x9585fa, 0x7dbeff, 0x6ed3fb][i % 3] : [0x58dbed, 0x2193ef, 0x59cffe][i % 3]
    for (const tip of [false, true]) {
      const u = tip ? h + r * 0.74 : h * 0.5,
        x = (reach + u * sin(angle)) * sin(a),
        z = (reach + u * sin(angle)) * cos(a)
      p.put(
        tip ? gemTip : gem,
        tip ? ice : color,
        x,
        u * cos(angle),
        z,
        tip ? 0.805 * r : r,
        tip ? 1.5 * r : h,
        tip ? 0.805 * r : r,
        0,
        a,
        angle,
        0.55,
      )
    }
  }
  p.dot(snow, 0, 0.15, 0, 3.41, 0.75, 3.34)
}
function sleigh(p, l) {
  for (const s of pair) {
    p.box(gold, s * 0.9, 0.258, 0.19, 0.165, 0.149, 4.49)
    p.beam(gold, V(s * 0.9, 0.258, 2.42), V(s * 0.9, 0.92, 2.89), 0.165)
    p.dot(gold, s * 0.9, 0.93, 2.9, 0.18)
    p.box(red, s * 1.02, 1.24, 0, 0.232, 0.94, 3.45)
    p.box(gold, s * 1.02, 1.72, 0, 0.255, 0.096, 3.5)
    for (const t of pair) p.box(cocoa, s * 0.91, 0.51, t * 1.36, 0.2, 0.57, 0.22)
  }
  p.box(berry, 0, 0.82, 0, 2.1, 0.22, 3.45)
  p.box(red, 0, 1.52, -1.71, 2.28, 1.56, 0.27, 0.0, 0, -0.16)
  parcel(p, 0.0, 0.94, -0.61, 1.56, blue, gold)
  parcel(p, 0.29, 2.49, -0.61, 0.9, mint, pink)
  parcel(p, -0.34, 0.94, 0.84, 1, red, gold)
}
function festoon(p, l, tone) {
  for (const s of pair) {
    p.put(tube, bark, 7.96 * s, 4.48, 0, 0.229, 8.96)
    p.put(tube, slate, 7.96 * s, 0.81, 0, 0.39, 1.62)
    for (let i = 0; i < 3; i++) p.put(tube, red, 7.96 * s, 2.22 + 0.51 * i, 0, 0.237, 0.25)
    p.dot(gold, 7.96 * s, 9, 0, 0.36)
    p.dot(snow, 7.96 * s, 9.25, 0, 0.32, 0.18, 0.32)
  }
  string(p, l, 15.92, 8.59, 1.18, 0, 24)
  for (let j = -5; j <= 5; j++) {
    const y = 6.87 + j * j * 0.032
    if (!tone || j === 0) {
      p.box(gold, 1.29 * j, y, 0, 0.039, 0.96, 0.039)
      for (const s of pair)
        l.put(
          star,
          j % 2 ? 0xffd02c : white,
          j * 1.29,
          y - 0.42,
          s * 0.02,
          j === 0 ? 0.64 : 0.37,
          undefined,
          undefined,
          0,
          s > 0 ? 0 : PI,
        )
    } else {
      p.box(j % 2 ? berry : blue, 1.29 * j, y + 0.07, 0, 0.93, 1.12, 0.09)
      l.box(white, j * 1.29, y, 0.02, 0.56, 0.121, 0.116)
    }
  }
}
function gondola(p, l, tone) {
  const color = tone ? blue : red
  p.put(round, color, 0, 0.93, 0, 3.03, 1.71, 3.84)
  p.put(round, slate, 0, 2.23, 0, 2.99, 1.84, 3.77)
  for (const s of pair) {
    for (const t of pair) {
      p.put(round, 0x5cc3e4, s * 1.47, 2.32, t * 0.846, 0.12, 1.34, 1.42)
      p.put(round, 0x5cc3e4, s * 0.62, 2.32, t * 1.87, 1.07, 1.34, 0.11)
    }
    p.box(white, s * 1.507, 0.99, 0, 0.05, 0.197, 3.45)
    l.put(star, warm, 0, 0.87, s * 1.95, 0.461, 0.461, 0.461, 0, s > 0 ? 0 : PI)
  }
  p.put(round, color, 0, 3.23, 0, 3.33, 0.52, 4.06)
  p.put(round, snow, 0, 3.49, 0, 3.18, 0.184, 3.95)
  p.box(slate, 0, 4.56, 0, 0.249, 2.25, 0.264)
  p.box(slate, 0, 5.61, 0, 0.52, 0.46, 1.81)
}
const make = { chalet, spruce, lantern, stall, snowman, crystal, sleigh, festoon, gondola }
export function catalog(materials) {
  const cache = new Map()
  return function item(type, tone = 0) {
    const key = type + tone
    if (!cache.has(key)) {
      const paint = new Batch(),
        light = new Batch()
      make[type](paint, light, tone)
      const g = new T.Group()
      g.name = type
      g.add(paint.mesh(materials.paint))
      if (light.pos.length) g.add(light.mesh(materials.glow, false))
      cache.set(key, g)
    }
    return cache.get(key).clone()
  }
}
