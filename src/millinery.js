import * as T from 'three'
import { v, sin, cos, PI, TAU } from './home-shapes.js'

export function millinery(frame, [eye, , , , width, , seat, crest], { shape, colors }) {
  const [base, trim, accent] = colors
  const k = width / 82,
    x = eye - (crest - seat > 32 ? 16 : 29),
    y = seat - 13
  if (shape === 'laurel') {
    // Emerald leaves rise from a fine gold band. The gemstone is visible from
    // the front, with a second clasp facing the player's chase camera.
    const r = width * 0.64
    frame.ring(x, y + 5, 0, r, 5, trim, PI / 2)
    for (const side of [-1, 1]) {
      for (let i = 0; i < 7; i++) {
        const a = (side * (i + 0.5) * PI) / 7
        const a1 = a + side * 0.04
        frame.oval(
          x + r * cos(a),
          y + 17 + 5 * cos(a),
          r * sin(a),
          11,
          39 * k,
          18,
          base,
          -side * 0.55,
          -a1,
          0,
        )
        frame.oval(x + (r + 3) * cos(a), y + 11, (r + 3) * sin(a), 7, 21 * k, 14, trim, side * 0.46, -a1, 0)
      }
      frame.oval(x + side * r, y + 14, 0, 17, 24, 23, trim)
      frame.oval(x + side * (r + 6), y + 14, 0, 12, 17, 15, accent)
    }
    return
  }
  if (shape === 'flower') {
    // A little headband with an asymmetric spray over the left temple.
    const path = new T.CatmullRomCurve3([
      v(x, seat - 38, -width * 0.9),
      v(x, seat - 7, -41),
      v(x, seat + 1, 0),
      v(x, seat - 7, 41),
      v(x, seat - 38, width * 0.9),
    ])
    frame.shape(new T.TubeGeometry(path, 36, 3, 7), accent, 0, 0, 0)
    const X = x + 17,
      Y = seat - 4,
      Z = width * 0.64
    frame.oval(X - 24, Y, Z + 8, 69, 23, 31, accent, 0, 0.1, 0.68)
    frame.oval(X - 14, Y + 10, Z, 22, 58, 26, accent, 0.08, 0, 0.49)
    for (let i = 0; i < 10; i++) {
      const t = (i * TAU) / 10
      const h = sin(t),
        w = cos(t)
      frame.oval(X + 11 * w, Y + 22 * h, Z - 18 * w, 15, 15, 34, base, -t, -0.55)
    }
    frame.oval(X + 8, Y, Z + 7, 25, 31, 30, trim, 0, -0.55)
    for (let i = 0; i < 8; i++) {
      const t = (i * TAU) / 8
      frame.oval(X + 18 + 4 * cos(t), Y + 9 * sin(t), Z + 12 - 7 * cos(t), 3, 3, 3, base)
    }
    return
  }
  const radius = k * (shape === 'beanie' ? 53 : 49)
  frame.cone(x, y + 5, 0, radius - 1, radius, 16, accent, 0, 0, 0, 48)
  frame.ring(x, y - 1, 0, radius, 3.5, trim, PI / 2)
  if (shape === 'beret') {
    frame.oval(x - 5, y + 22, 7, 134 * k, 46 * k, 147 * k, base, -0.19, -0.3, 0.16)
    frame.cone(x - 15, y + 44, 5, 5, 7, 11, accent)
    for (const s of [-1, 1]) {
      frame.oval(x + 48, y + 26, s * 29, 10, 19, 19, trim)
      frame.oval(x + 52, y + 26, s * 29, 8, 10, 10, accent)
    }
  } else if (shape === 'cap') {
    frame.oval(x + 43, y, 0, 96 * k, 10, 121 * k, accent, 0, 0, -0.1)
    frame.oval(x + 42, y + 3, 0, 97 * k, 8, 120 * k, base, 0, 0, -0.1)
    frame.shape(
      new T.SphereGeometry(1, 36, 16, 0, TAU, 0, PI / 2),
      base,
      x,
      y + 5,
      0,
      radius + 1,
      44 * k,
      radius + 1,
    )
    for (let i = 0; i < 6; i++) {
      const a = ((i + 0.5) * TAU) / 6
      const arc = Array.from({ length: 11 }, (_, j) => {
        const t = (PI * j) / 20,
          r = (radius + 1) * cos(t)
        return v(x + r * cos(a), y + 5 + 44 * k * sin(t), r * sin(a))
      })
      frame.shape(new T.TubeGeometry(new T.CatmullRomCurve3(arc), 16, 1.3, 7), accent, 0, 0, 0)
    }
    frame.oval(x, y + 49 * k, 0, 16, 10, 16, trim)
    frame.oval(x + radius - 3, y + 23, 0, 9, 28, 28, trim, 0, 0, 0.36)
    frame.oval(x + radius + 1, y + 23, 0, 6, 16, 16, base, 0, 0, 0.36)
    frame.oval(x + radius + 5, y + 22, 0, 4, 10, 10, trim, 0, 0, 0.36)
  } else {
    frame.oval(x, y + 12, 0, 112 * k, 106 * k, 112 * k, base)
    frame.cone(x, y + 8, 0, radius + 6, radius + 4, 23, trim, 0, 0, 0, 48)
    for (let i = 0; i < 28; i++) {
      const a = (TAU * i) / 28
      frame.oval(x + (radius + 4) * cos(a), y + 8, (radius + 4) * sin(a), 8, 24, 8, trim)
    }
    for (const h of [31, 39])
      frame.ring(x, y + h * k, 0, Math.sqrt(56 ** 2 - (h - 12) ** 2) * k, 3, accent, PI / 2)
    frame.oval(x, y + 67 * k, 0, 35 * k, 32 * k, 35 * k, trim)
    for (let i = 0; i < 9; i++) {
      const a = (TAU * i) / 9
      frame.oval(x + 11 * cos(a), y + 68 * k, 11 * sin(a), 16, 19 + 4 * sin(3 * a), 15, trim)
    }
  }
}
