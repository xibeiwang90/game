import * as T from 'three'
import { v, cos, sin, TAU, PI } from './home-shapes.js'

// Bind-pose measurements of the twelve chests in the Blender rig. The
// shoulders follow Chest while the wings can still open above the side seams.
const sizes = {
  macaw: [124, 88, 87, 1],
  conure: [116, 90, 81, 0.97],
  cockatiel: [109, 84, 77, 0.93],
  lovebird: [125, 99, 89, 0.98],
  galah: [120, 95, 89, 0.94],
  lorikeet: [111, 85, 74, 0.93],
  eclectus: [126, 100, 87, 1.05],
  hyacinth: [127, 90, 90, 1.03],
  bluegold: [125, 89, 89, 1.025],
  cockatoo: [124, 98, 88, 1],
  grey: [122, 96, 85, 0.96],
  budgie: [99, 74, 70, 0.87],
}
function surface(frame, color, columns, rows, point) {
  const p = [],
    idx = []
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= columns; i++) {
      const a = p.length / 3,
        b = a + columns + 1
      p.push(...point(i / columns, j / rows))
      if (i < columns && j < rows) idx.push(a, b, a + 1, a + 1, b, b + 1)
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  frame.shape(g, color, 0, 0, 0)
}
function line(frame, tint, radius, point, close = false) {
  const points = Array.from({ length: close ? 48 : 14 }, (_, i) => point(i / (close ? 48 : 13)))
  const curve = new T.CatmullRomCurve3(points, close)
  frame.shape(new T.TubeGeometry(curve, close ? 56 : 16, radius, 7, close), tint, 0, 0, 0)
}
export function garment(frame, id, item) {
  const [front, rear, side, k] = sizes[id]
  const {
    shape,
    colors: [base, trim, accent],
  } = item
  const neck = item.slot === 'neck'
  const gold = 0xffc640
  function point(angle, h, d = 0) {
    const t = (h - 124) / 66
    const down = t < 0
    const pad = (neck ? 11 : 4) + d
    const a = front * (1 - (down ? 0.259 : 0.131) * t * t) + pad
    const b = rear * (1 - (down ? 0.132 : 0.183) * t * t) + pad + 2.8
    const x = cos(angle)
    const w = side * (1 - (down ? 0.273 : 0.128) * t * t) + pad
    const forward = x > 0 ? Math.pow(x, 0.82) - x : 0
    const z = w * sin(angle) * (1 + 0.075 * Math.max(0, x) + 0.063 * Math.max(0, -x))
    return v((a - b) / 2 + ((a + b) * (x + forward)) / 2, 30 + (h - 30) * k, z)
  }
  function band(c, lo, hi, d = 0) {
    surface(frame, c, 52, Math.ceil((hi - lo) / 6), (u, v) => point(TAU * u, lo + (hi - lo) * v, d))
  }
  function trimRing(c, h, width, d = 0) {
    line(frame, c, width, (t) => point(TAU * t, h, d), true)
  }
  function button(c, a, y, d, r = 4) {
    const p = point(a, y, d)
    frame.oval(p.x, p.y, p.z, r * 1.5, r * 2, r * 2, c, 0, -a)
  }
  function placket(c, w, lo, hi, d) {
    surface(frame, c, 8, 12, (u, v) => point((2 * u - 1) * w, lo + v * (hi - lo), d))
  }
  const sides = [-1, 1]
  if (shape === 'pearls') {
    for (let i = 0; i < 32; i++) {
      const a = (i * TAU) / 32
      button(i % 4 ? base : trim, a, 178 - 14 * cos(a), 3, 9.1)
    }
    button(trim, 0, 148, 10, 13)
    button(accent, 0, 148, 15, 9.4)
    button(0xffffff, -0.04, 151, 21, 2.4)
  } else if (shape === 'medal') {
    for (const s of sides) {
      surface(frame, base, 7, 20, (u, t) => point(s * (0.13 * (2 * u - 1) + t * 1.52), 135 + t * 56, 2))
      for (const edge of [-0.1, 0.1])
        line(frame, trim, 1, (t) => point(s * (edge + t * 1.52), 135 + t * 56, 3))
    }
    band(base, 182, 192)
    button(accent, 0, 120, 7, 22)
    button(trim, 0, 120, 12, 18)
    const p = point(0, 120, 26)
    frame.ring(p.x, p.y, 0, 14, 1.4, accent, 0, PI / 2)
    frame.box(p.x + 1, p.y, 0, 3, 16, 5, accent, 1)
    frame.box(p.x + 1, p.y - 7, 0, 3, 3, 12, accent, 1)
    frame.box(p.x + 1, p.y + 5, 3, 3, 3, 8, accent, 1, 0.49)
  } else if (shape === 'tie') {
    band(base, 171, 185)
    trimRing(trim, 181, 1.6)
    const tie = (u, t, d) =>
      point((u * 2 - 1) * (0.08 + 0.1 * t), 164 - 58 * t - 15 * t * (1 - Math.abs(u * 2 - 1)), d)
    surface(frame, base, 12, 18, (u, t) => tie(u, t, 4.4))
    for (const v of [0.18, 0.52])
      for (const [offset, c] of [
        [0, trim],
        [0.085, accent],
      ]) {
        surface(frame, c, 12, 2, (u, t) => tie(u, v + offset + 0.058 * t + u * 0.13, 5.7))
      }
    const p = point(0, 165, 6)
    frame.box(p.x, p.y, 0, 24, 23, 25, base, 7, 0.73)
    frame.box(p.x + 11, p.y, 0, 6, 4, 22, trim, 2, 0.61)
  } else if (shape === 'bandana') {
    const hem = (a) => 168 - 51 * (1 - Math.min(1, Math.abs(a) / 0.97))
    surface(frame, base, 80, 13, (u, t) => {
      const a = (u * 2 - 1) * PI
      return point(a, hem(a) + (189 - hem(a)) * t, 5)
    })
    for (const [color, width, y] of [
      [trim, 2.8, 3],
      [accent, 1.1, 9],
    ])
      for (const s of sides) {
        line(frame, color, width, (t) => point(t * s, hem(t) + y, 6.5))
      }
    for (let i = -3; i <= 3; i++) button(trim, i * 0.18, hem(i * 0.18) + 20, 6, 3.25)
    trimRing(base, 185, 6.2, 4)
  } else if (shape === 'scarf') {
    // Two knitted tails are swept toward the flank, clear of the beak.
    for (const [a, len] of [
      [0.62, 71],
      [1, 49],
    ]) {
      const tip = (u, t, d = 6) => point(a + 0.155 * (u * 2 - 1) + t * 0.2, 171 - len * t, d)
      surface(frame, base, 10, 14, tip)
      for (const y of [0.75, 0.87]) surface(frame, trim, 10, 2, (u, t) => tip(u, y + t * 0.06, 7))
      for (let i = 0; i <= 6; i++) line(frame, trim, 1.75, (t) => tip(i / 6, 1 + (t * 9) / len, 6 + t * 4))
    }
    band(base, 164, 195, 5)
    trimRing(base, 167, 8, 3)
    trimRing(base, 187, 9, 3)
    trimRing(trim, 177, 4, 6)
    trimRing(accent, 171, 1.5, 10)
    button(base, 0.86, 176, 10, 17)
    button(trim, 0.86, 176, 18, 11)
  } else if (shape === 'collar') {
    band(base, 165, 187, 3)
    for (const y of [165, 187]) trimRing(trim, y, 2.35, 3)
    for (let j = 1; j < 14; j++) button(trim, (j * TAU) / 14, 176, 4, 2.7)
    const p = point(0, 166, 7)
    frame.ring(p.x + 4, p.y, 0, 7, 2, trim, 0, PI / 2)
    button(gold, 0, 148, 8, 14)
    button(accent, 0, 148, 15, 10)
    button(0xfffcdd, -0.034, 151, 22, 2.5)
  } else {
    // A continuous shell, edged in piping. Surface patches conform to
    // the same elliptical cross-sections for lapels, pockets and hems.
    const lo = shape === 'dress' ? 98 : 71
    band(base, lo, 182)
    trimRing(trim, lo, 3.8)
    trimRing(trim, 181, 4)
    if (shape === 'dress') {
      const skirt = (u, t, d = 0) => point(u * TAU, 104 - t * 58, d + t * (36 + 6 * cos(18 * TAU * u)))
      surface(frame, base, 126, 15, skirt)
      surface(frame, trim, 126, 3, (u, t) => skirt(u, 0.81 + 0.11 * t, 1))
      line(frame, accent, 3, (u) => skirt(u, 1), true)
      band(trim, 96, 110, 4)
      for (let i = 0; i < 14; i++) {
        button(accent, (i * TAU) / 14, 126, 1, 3.2)
        button(accent, ((i + 0.5) * TAU) / 14, 146, 1, 3.2)
      }
      const p = point(0, 104, 8)
      for (const s of sides) frame.oval(p.x, p.y, s * 17, 16, 24, 34, accent, s * 0.44)
      frame.oval(p.x + 6, p.y, 0, 16, 15, 17, trim)
    } else if (shape === 'tux') {
      surface(frame, trim, 22, 16, (u, t) => point((u * 2 - 1) * (0.04 + t * 0.6), 78 + t * 102, 2))
      for (const s of sides) {
        surface(frame, accent, 8, 19, (u, t) =>
          point(s * (0.045 + t * 0.58 + u * 0.15 * (0.13 + t)), 80 + t * 101, 4),
        )
        line(frame, base, 2, (t) => point(s * (0.044 + t * 0.58), 80 + t * 98, 5))
        const p = point(s * 0.17, 148, 4)
        frame.oval(p.x, p.y, p.z, 17, 25, 33, accent, s * 0.35)
      }
      button(base, 0, 148, 12, 8)
      for (const y of [97, 112, 127]) button(base, 0, y, 3, 3.3)
      surface(frame, trim, 20, 4, (u, t) => point(PI + (2 * u - 1) * 0.76, 98 + 9 * t, 2))
      for (const s of sides) button(accent, PI + s * 0.35, 103, 4, 6)
    } else if (shape === 'jersey') {
      for (const y of [81, 89, 158]) band(trim, y, y + 4, 1)
      for (const a of [0, PI]) {
        // Number 7 stitched into both sides of the team jersey.
        for (const [c, d, s] of [
          [accent, 2, 1.2],
          [trim, 3, 1],
        ]) {
          surface(frame, c, 8, 14, (u, t) =>
            point(a - 0.12 * (2 * t - 1) + s * 0.06 * (2 * u - 1), 100 + 42 * t, d),
          )
          surface(frame, c, 16, 4, (u, t) =>
            point(a + 0.209 * s * (2 * u - 1), 141 + (t - 0.5) * 10 * s, d + 0.2),
          )
        }
      }
      for (let i = 0; i < 3; i++)
        for (const s of sides)
          line(frame, accent, 1.9, (t) => point(s * (0.72 + i * 0.09 + 0.09 * t), 76 + 101 * t, 1))
    } else {
      const rain = shape === 'raincoat',
        knit = shape === 'cardigan'
      placket(trim, knit ? 0.12 : 0.066, 74, 179, 2)
      if (knit) {
        for (let i = 0; i < 6; i++) band(trim, 80 + i * 15, 83 + i * 15, 1)
        for (let i = 0; i < 3; i++) trimRing(accent, 75 + i * 4, 1.5, 1)
      } else {
        for (const s of sides) {
          surface(frame, rain ? accent : trim, 11, 8, (u, t) => point(s * (0.28 + u * 0.42), 88 + 32 * t, 2))
          line(frame, rain ? trim : accent, 2.2, (t) => point(s * (0.28 + t * 0.42), 118, 4))
          button(rain ? trim : accent, s * 0.48, 109, 4, 2.9)
        }
        if (rain) {
          trimRing(base, 172, 10, 4)
          band(trim, 77, 84, 1)
          surface(frame, accent, 24, 12, (u, t) =>
            point(PI + (u * 2 - 1) * 1.11, 172 - 49 * t * sin(PI * u), 6 + t * 6),
          )
        } else
          for (const s of sides) {
            line(frame, accent, 5, (t) => point(s * (0.58 + t * 0.17), 119 + 60 * t, 3))
            button(trim, s * 0.65, 133, 6, 4)
            line(frame, accent, 5, (t) => point(PI + s * (0.56 + 0.15 * t), 98 + 79 * t, 3))
            button(trim, PI + s * 0.63, 143, 6, 4)
          }
      }
      for (const y of [91, 113, 135, 157]) button(knit ? accent : gold, 0, y, 4, 5.1)
    }
  }
}
