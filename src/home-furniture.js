import {
  build,
  v,
  random,
  plane,
  TAU,
  PI,
  cos,
  sin,
  oak,
  honey,
  cocoa,
  ivory,
  milk,
  marine,
  moss,
  teal,
  lemon,
  tomato,
  blue,
} from './home-shapes.js'

const palette = [tomato, teal, lemon, blue, 0x964579, 0xef9952, 0x428574, 0xe96b8a, marine]
const pick = () => palette[Math.floor(random() * palette.length)]
const half = PI / 2
function feet(b, w, y, d, h, c = cocoa) {
  for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) b.cone(x, y + h / 2, z, 0.16, 0.11, h, c)
}
function book(b, x, y, z, w, h, d, color) {
  b.box(x, y + h / 2, z, w, h, d, color, 0.032)
  b.box(x, y + h + 0.01, z, w * 0.77, 0.02, d * 0.9, ivory)
  for (const t of [0.26, 0.78]) b.box(x, y + h * t, z + d * 0.5, w * 0.84, 0.065, 0.028, ivory)
}
function stack(b, x, y, z, w) {
  for (let i = 0; i < 3; i++) {
    const a = (i - 1) * 0.09
    b.box(x, y + 0.117, z, w, 0.234, w * 0.72, pick(), 0.045, 0, a)
    b.box(x, y + 0.117, z + 0.022, w * 0.93, 0.126, w * 0.73, ivory, 0.015, 0, a)
    y += 0.234
  }
}
function plant(b, x, y, z, s, col = 0xe66a46) {
  b.cone(x, y + 0.57 * s, z, 0.81 * s, 0.53 * s, 1.14 * s, col)
  b.disc(x, y + 1.14 * s, z, 1.76 * s, 0.2 * s, 1.76 * s, ivory)
  b.disc(x, y + 1.25 * s, z, 1.58 * s, 0.02 * s, 1.58 * s, cocoa)
  for (let j = 0; j < 14; j++) {
    const a = j * 2.4,
      r = s * (j < 8 ? 0.96 : 0.52),
      d = j < 8 ? 1 : 0.55
    const X = x + r * sin(a),
      Y = y + s * (j < 8 ? 2.33 : 3.39) + random() * 0.54 * s,
      Z = z + r * cos(a)
    if (j < 10) b.line(x, y + 1.18 * s, z, X, Y, Z, 0.032 * s, moss)
    b.oval(X, Y, Z, 0.88 * s, 2.38 * s, 0.21 * s, [0x146747, 0x48ae62, 0x68bd66, 0x238466][j % 4], d, a)
    const t = 0.81 * s
    b.line(
      X - sin(d) * sin(a) * t,
      Y - cos(d) * t,
      Z - sin(d) * cos(a) * t,
      X + sin(d) * sin(a) * t,
      Y + cos(d) * t,
      Z + sin(d) * cos(a) * t,
      0.018 * s,
      0x96ce68,
    )
  }
}
function lamp(b, x, y, z, s) {
  b.disc(x, y + 0.095 * s, z, s * 1.5, s * 0.19, s * 1.5, cocoa)
  b.disc(x, y + 0.23 * s, z, s * 1.23, s * 0.17, s * 1.23, lemon)
  b.disc(x, y + 2.3 * s, z, s * 0.11, 4.25 * s, s * 0.11, honey)
  b.oval(x, y + 4.13 * s, z, 1.08 * s, 1.16 * s, 1.08 * s, 0xffdd87)
  b.cone(x, y + 4.57 * s, z, 0.88 * s, 1.25 * s, 1.66 * s, 0xffda84)
  b.ring(x, y + 3.76 * s, z, 1.23 * s, 0.066 * s, ivory, half)
  b.ring(x, y + 5.4 * s, z, 0.88 * s, 0.062 * s, ivory, half)
  b.oval(x, y + 5.5 * s, z, 0.25 * s, 0.25 * s, 0.25 * s, lemon)
}
function cup(b, x, y, z, s, c) {
  b.cone(x, y + 0.53 * s, z, 0.56 * s, 0.45 * s, 1.05 * s, c)
  b.ring(x, y + 1.055 * s, z, 0.54 * s, 0.046 * s, milk, half)
  b.disc(x, y + 1.05 * s, z, 0.99 * s, 0.018 * s, 0.99 * s, cocoa)
  b.ring(x + 0.62 * s, y + 0.59 * s, z, 0.3 * s, 0.087 * s, c)
  b.oval(x, y + 0.59 * s, z + 0.512 * s, 0.23 * s, 0.33 * s, 0.038 * s, milk, 0, 0, -0.7)
  b.oval(x + 0.133 * s, y + 0.59 * s, z + 0.504 * s, 0.23 * s, 0.33 * s, 0.04 * s, milk, 0, 0, 0.7)
}
function cushion(b, x, y, z, w, h, c, tilt) {
  b.box(x, y, z, w, h, 0.86, c, 0.405, -0.21, 0.04, tilt)
  b.oval(x, y, z + 0.415, 0.22, 0.22, 0.102, ivory)
}
function sofa(b, seat) {
  const w = seat ? 4.9 : 11.4,
    n = seat ? 1 : 3
  const base = seat ? 0xbc512c : 0x116b79,
    mid = seat ? 0xf67d48 : 0x22958e,
    top = seat ? 0xf59960 : 0x41b8aa
  feet(b, w - 1.15, 0, 3.18, 0.72)
  b.box(0, 0.95, 0, w, 0.97, 4.1, base, 0.32)
  b.box(0, 2.4, -1.45, w, 3.63, 1.28, mid, 0.48, -0.1)
  const l = (w - 1.88) / n
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * l
    b.box(x, 1.68, 0.48, l - 0.055, 0.91, 3.31, top, 0.32)
    b.box(x, 3.07, -0.95, l - 0.05, 2.68, 1.06, top, 0.36, -0.135)
    for (const delta of [-0.58, 0.58]) b.oval(x + delta, 3.19, -0.434, 0.18, 0.18, 0.095, mid)
  }
  for (const s of [-1, 1]) {
    b.box(s * (w / 2 - 0.54), 1.86, 0, 1.1, 2.62, 4.4, mid, 0.41)
    b.box(s * (w / 2 - 0.54), 3, 0, 1.21, 0.52, 4.4, top, 0.25)
  }
  if (!seat) {
    cushion(b, -3.56, 3, 0.31, 2.08, 1.97, 0xffb32a, 0.3)
    cushion(b, -2.26, 2.73, 0.61, 1.79, 1.45, milk, -0.21)
    cushion(b, 3.31, 3, 0.15, 2.15, 2.1, 0xf76849, -0.22)
    cushion(b, 1.79, 2.74, 0.54, 1.8, 1.56, lemon, 0.16)
  } else cushion(b, -0.26, 3, 0.48, 2.41, 1.76, ivory, 0.22)
}
function shelves(b, w, n) {
  const height = n * 1.89 + 0.41
  b.box(0, height / 2, -0.79, w, height, 0.12, 0x814c31)
  for (const s of [-1, 1]) b.box(s * (w / 2 - 0.12), height / 2, 0, 0.24, height, 1.78, honey, 0.038)
  for (let j = 0; j <= n; j++) {
    const y = 0.24 + 1.89 * j
    b.box(0, y, 0, w + 0.08, 0.2, 1.82, honey, 0.049)
    if (j === n) break
    let x = -w / 2 + 0.28
    const cap = j % 2 ? w / 2 - 0.3 : w / 2 - 2.06
    while (x < cap - 0.44) {
      const width = 0.27 + random() * 0.26
      book(b, x + width / 2, y + 0.1, 0.054, width, 1.04 + random() * 0.61, 1.15, pick())
      x += width + 0.038
    }
    if (j % 2 === 0) {
      if (j === 0) stack(b, w / 2 - 1.18, y + 0.1, 0.11, 1.38)
      else plant(b, w / 2 - 1.16, y + 0.1, 0.09, 0.375, ivory)
    }
  }
}
function bear(b, x, y, z, s) {
  const fur = 0xcf7a3c,
    snout = 0xffce89,
    dark = 0x502337
  const blob = (a, j, k, r, h, d, c, tilt = 0) =>
    b.oval(x + s * a, y + s * j, z + s * k, r * s, h * s, d * s, c, 0, 0, tilt)
  blob(0, 1.45, 0, 2.6, 2.95, 2.15, fur)
  blob(0, 1.44, 0.71, 1.94, 2.1, 0.88, snout)
  blob(0, 3.18, 0.11, 3.25, 2.68, 2.59, fur)
  for (const m of [-1, 1]) {
    blob(m * 1.12, 4.13, 0.09, 1.17, 1.26, 0.73, fur)
    blob(m * 1.12, 4.13, 0.33, 0.79, 0.83, 0.53, snout)
    blob(m * 0.61, 3.42, 1.307, 0.296, 0.37, 0.25, dark)
    blob(m * 0.61 - 0.035, 3.5, 1.425, 0.085, 0.09, 0.045, milk)
    blob(m * 0.965, 0.62, 1.07, 1.3, 1.36, 1.32, fur)
    blob(m * 0.965, 0.62, 1.56, 0.89, 0.88, 0.56, snout)
    blob(m * 1.36, 1.63, 0.11, 0.96, 1.82, 1.07, fur, 0.51 * m)
    blob(m * 0.446, 2.02, 1.21, 0.92, 0.5, 0.47, tomato, m * 0.35)
  }
  blob(0, 2.93, 1.33, 1.38, 1.03, 0.76, snout)
  blob(0, 3.09, 1.73, 0.57, 0.36, 0.24, dark)
  blob(0, 2.02, 1.38, 0.53, 0.57, 0.45, 0xe03534)
}
function kitchen(b) {
  b.box(0, 1.62, 0, 16, 3.24, 3.64, 0x277971, 0.087)
  b.box(0, 3.43, 0, 16.31, 0.34, 3.98, ivory, 0.12)
  for (let i = -2; i <= 2; i++) {
    const x = i * 3.15
    if (i !== 0) {
      b.box(x, 1.85, 1.89, 3.05, 2.79, 0.14, 0x77cab1, 0.065)
      b.box(x, 1.85, 1.984, 2.59, 2.28, 0.1, 0x4cab9b, 0.061)
      b.box(x, 1.85, 2.05, 2.34, 2.03, 0.09, 0x8ad3b8, 0.04)
      b.oval(x, 2.64, 2.22, 0.25, 0.25, 0.24, lemon)
    } else {
      b.box(x, 1.77, 1.885, 3.09, 2.92, 0.24, ivory, 0.11)
      b.box(x, 1.52, 2.023, 2.68, 1.98, 0.16, cocoa, 0.078)
      b.box(x, 1.42, 2.116, 2.42, 1.44, 0.08, 0x243946, 0.039)
      b.box(x, 2.37, 2.255, 2.35, 0.14, 0.24, honey, 0.067)
      for (let k = -1; k < 2; k++) b.disc(k * 0.96, 2.89, 2.1, 0.374, 0.21, 0.374, tomato, half)
      for (const k of [-1, 1]) b.disc(k * 0.95, 3.63, 0.3, 1.53, 0.106, 1.53, cocoa)
    }
    b.box(x, 7.88, -0.73, 3.13, 3.95, 2.07, 0x409388, 0.098)
    b.box(x, 7.88, 0.34, 2.97, 3.8, 0.24, 0x94d9bd, 0.097)
    b.box(x, 7.88, 0.49, 2.44, 3.29, 0.13, 0x78c9b3, 0.054)
    b.oval(x, 6.44, 0.66, 0.25, 0.25, 0.25, honey)
  }
  for (let i = 0; i < 3; i++) {
    const x = -6.4 + i * 1.28
    b.disc(x, 4.22, 0, 1.13, 1.28, 1.13, [lemon, tomato, teal][i])
    b.disc(x, 4.89, 0, 1.18, 0.16, 1.18, honey)
    b.box(x, 4.25, 0.567, 0.81, 0.46, 0.034, ivory, 0.015)
  }
  plant(b, 6.34, 3.6, 0.21, 0.81, ivory)
  cup(b, 3.8, 3.6, 0.5, 1.04, tomato)
  b.cone(0, 4.1, 0.19, 1.06, 0.84, 1, tomato)
  b.oval(0, 4.58, 0.19, 2.19, 0.36, 2.19, ivory)
  b.oval(0, 4.86, 0.19, 0.54, 0.32, 0.54, cocoa)
}
export function furniture(type, w) {
  const b = build(type)
  switch (type) {
    case 'sofa':
    case 'chair':
      sofa(b, type === 'chair')
      break
    case 'lamp':
      lamp(b, 0, 0, 0, 1.13)
      break
    case 'palm':
      plant(b, 0, 0, 0, 1.45, 0xd96939)
      break
    case 'smallPalm':
      plant(b, 0, 0, 0, 1, teal)
      break
    case 'flowers':
      b.cone(0, 0.53, 0, 0.82, 0.57, 1.06, teal)
      b.disc(0, 1.06, 0, 1.72, 0.16, 1.72, ivory)
      b.disc(0, 1.147, 0, 1.59, 0.03, 1.59, cocoa)
      for (let j = 0; j < 7; j++) {
        const x = 0.77 * sin(j * 2.4),
          z = 0.55 * cos(j * 2.4),
          y = j === 0 ? 2.55 : 1.75 + 0.31 * cos(j)
        b.line(0, 1.14, 0, x, y, z, 0.039, moss)
        b.oval(x, 1.46, z, 0.44, 0.96, 0.22, 0x69b442, 0.71 * cos(j * 2.4), 0, -0.71 * sin(j * 2.4))
        for (let k = 0; k < 5; k++) {
          const a = (TAU * k) / 5
          b.oval(x + 0.245 * cos(a), y + 0.245 * sin(a), z, 0.39, 0.25, 0.27, j % 2 ? tomato : lemon, 0, 0, a)
        }
        b.oval(x, y, z, 0.344, 0.344, 0.344, j % 2 ? lemon : ivory)
      }
      break
    case 'table':
      feet(b, 4.42, 0, 2.04, 1.54)
      b.box(0, 1.48, 0, 5.62, 0.41, 3.02, honey, 0.2)
      stack(b, -1.31, 1.69, 0, 1.78)
      cup(b, 1.04, 1.69, 0.22, 0.92, tomato)
      break
    case 'shelf':
      shelves(b, w, 4)
      break
    case 'console':
      shelves(b, w, 2)
      plant(b, -w / 2 + 1.29, 4.14, 0, 0.83, tomato)
      lamp(b, w / 2 - 1.32, 4.14, 0, 0.68)
      break
    case 'bear':
      bear(b, 0, 0, 0, 1.24)
      break
    case 'bed':
      b.box(0, 1.17, 0, 10.72, 2.03, 12.43, 0x655486, 0.28)
      b.box(0, 3.12, -5.85, 10.73, 6.24, 0.82, 0x906aad, 0.36)
      b.box(0, 3.12, -5.41, 9.79, 5.32, 0.48, 0xcda2da, 0.22)
      b.box(0, 2.41, 0, 10.61, 1.27, 12.5, ivory, 0.49)
      for (const s of [-1, 1]) b.box(s * 2.32, 3.51, -3.44, 4.53, 1.39, 3.4, milk, 0.66, 0.24, 0, s * 0.056)
      b.box(0, 2.81, 1.97, 11.01, 1.64, 9.41, 0x6a86dc, 0.72)
      b.box(0, 3.36, -1.62, 11.16, 1.05, 2.55, 0x97cafa, 0.5)
      for (let i = -2; i <= 2; i++)
        for (let j = 0; j < 3; j++) b.oval(2 * i, 3.639, j * 1.8 + 0.55, 0.54, 0.06, 0.54, ivory)
      bear(b, -3, 3.46, -2.79, 0.79)
      break
    case 'nightstand':
      b.box(0, 1.58, 0, 3.12, 3.14, 3.05, honey, 0.18)
      for (let j = 0; j < 2; j++) {
        b.box(0, 1 + j * 1.29, 1.56, 2.83, 1.17, 0.21, ivory, 0.092)
        b.oval(0, 1 + j * 1.29, 1.74, 0.33, 0.33, 0.27, honey)
      }
      lamp(b, 0, 3.16, 0, 0.63)
      break
    case 'stove':
      kitchen(b)
      break
    case 'fridge':
      b.box(0, 4.5, 0, 5.02, 9, 3.92, 0xc23338, 0.41)
      for (const [y, h] of [
        [3.01, 5.43],
        [7.36, 3.11],
      ]) {
        b.box(0, y, 1.96, 4.91, h, 0.85, 0xf55743, 0.41)
        b.box(-1.72, y, 2.59, 0.25, 1.84, 0.39, ivory, 0.12)
      }
      for (let i = 0; i < 4; i++)
        b.box(
          i % 2 ? 1.23 : -0.34,
          1.36 + i * 1.42,
          2.445,
          1.09,
          1.45,
          0.07,
          ivory,
          0.03,
          0,
          0,
          sin(i) * 0.19,
        )
      for (let i = 0; i < 4; i++)
        b.disc(
          i % 2 ? 1.23 : -0.34,
          1.93 + i * 1.42,
          2.58,
          0.33,
          0.29,
          0.33,
          [blue, teal, lemon, moss][i],
          half,
        )
      break
    case 'dinner':
      feet(b, 7.62, 0, 3.86, 3.04)
      b.box(0, 3.08, 0, 9.17, 0.52, 5.42, honey, 0.25)
      b.cone(0, 3.89, 0, 1.73, 0.84, 1.11, ivory)
      for (let i = 0; i < 7; i++) {
        const a = i * 2.24,
          x = sin(a),
          z = cos(a)
        b.oval(x, 4.47 + random() * 0.48, z, 1.12, 1.09, 1.12, [tomato, lemon, 0x9bbf29][i % 3])
      }
      for (const s of [-1, 1]) {
        b.disc(s * 3.07, 3.4, 0, 2.03, 0.13, 2.03, milk)
        cup(b, s * 3.7, 3.38, 1.62, 0.82, s < 0 ? teal : tomato)
        for (const t of [-1, 1]) {
          const x = s * 2.51,
            z = t * 3.75
          for (const k of [-1, 1])
            for (const j of [-1, 1]) b.box(x + k * 0.96, 0.93, z + j * 0.9, 0.21, 1.86, 0.21, oak)
          b.box(x, 1.97, z, 2.46, 0.36, 2.54, teal, 0.18)
          b.box(x, 3.19, z + t * 1.1, 2.47, 2.71, 0.37, teal, 0.17)
        }
      }
      break
    case 'desk':
      feet(b, 7.57, 0, 3.17, 3.34)
      b.box(0, 3.26, 0, 8.8, 0.43, 4.15, honey, 0.19)
      stack(b, -2.53, 3.48, 0.39, 2.4)
      cup(b, 1.08, 3.49, 0.45, 0.98, teal)
      lamp(b, 2.91, 3.48, -0.63, 0.74)
      break
    case 'piano':
      b.box(0, 3.79, -0.81, 9.56, 6.7, 2.11, 0x453230, 0.19)
      b.box(0, 7.17, -0.81, 9.96, 0.26, 2.48, cocoa, 0.095)
      b.box(0, 3.1, 0.73, 9.56, 0.39, 2.51, cocoa, 0.08)
      for (const s of [-1, 1]) b.box(s * 4.58, 1.53, 0.68, 0.45, 3.06, 2.64, cocoa)
      for (let i = 0; i < 29; i++) {
        const x = (i - 14) * 0.3
        b.box(x, 3.411, 0.96, 0.281, 0.22, 1.83, ivory, 0.023)
        if (i % 7 !== 2 && i % 7 !== 6 && i < 28)
          b.box(x + 0.154, 3.61, 0.66, 0.156, 0.21, 1.1, 0x211c27, 0.02)
      }
      b.box(0, 4.74, 0.34, 4.59, 2.04, 0.21, honey, 0.09)
      for (const s of [-1, 1]) {
        b.box(s * 0.976, 4.88, 0.538, 1.92, 2.39, 0.12, ivory)
        for (let i = 0; i < 8; i++) b.box(s * 0.976, 4.07 + i * 0.229, 0.608, 1.58, 0.027, 0.01, cocoa)
      }
      break
  }
  return b.finish()
}
