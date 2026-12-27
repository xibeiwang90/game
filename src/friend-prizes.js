import * as T from 'three'
import {
  build,
  TAU,
  PI,
  sin,
  cos,
  bead,
  blossom,
  star,
  cord,
  milk,
  white,
  gold,
  ruby,
  aqua,
  ocean,
  ink,
} from './friend-forms.js'

const green = 0x47af36,
  lemon = 0xffe345,
  pink = 0xff7590
const sides = [-1, 1]

// Smooth revolved profiles keep the icing, the cap rim and the hull rounded.
function lathe(b, profile, color, y = 0, depth = 1) {
  const g = new T.LatheGeometry(
    profile.map(([r, h]) => new T.Vector2(r, h)),
    36,
  )
  b.shape(g, color, 0, y, 0, 1, 1, depth)
}
function berry(b, x, y, z, a) {
  const g = new T.SphereGeometry(0.5, 12, 10)
  const p = g.attributes.position
  for (let j = 0; j < p.count; j++) {
    const f = 1 - p.getY(j) * 0.78
    p.setXYZ(j, p.getX(j) * f, p.getY(j), p.getZ(j) * f)
  }
  g.computeVertexNormals()
  b.shape(g, ruby, x, y, z, 0.266, 0.333, 0.264, 0, a)
  for (let i = 0; i < 5; i++) {
    const d = (TAU * i) / 5
    bead(b, x + 0.104 * sin(d), y - 0.112, z + 0.104 * cos(d), 0.067, 0.055, 0.157, green, 0.14, d)
    for (let j = 0; j < 2; j++) {
      const k = d + 0.5 * j,
        r = j ? 0.096 : 0.142
      bead(b, x + r * sin(k), y - 0.039 + 0.111 * j, z + r * cos(k), 0.027, 0.041, 0.025, 0xffed94, 0.53, k)
    }
  }
}
function cake(b) {
  lathe(
    b,
    [
      [0, 0],
      [0.71, 0.009],
      [0.875, 0.095],
      [0.891, 0.129],
      [0.833, 0.16],
      [0, 0.149],
    ],
    aqua,
  )
  b.ring(0, 0.126, 0, 0.869, 0.027, gold, PI / 2)
  b.disc(0, 0.401, 0, 1.473, 0.525, 1.473, 0xf6a552)
  b.disc(0, 0.362, 0, 1.485, 0.091, 1.485, ruby)
  b.disc(0, 0.411, 0, 1.493, 0.061, 1.493, white)
  lathe(
    b,
    [
      [0, 0.615],
      [0.734, 0.565],
      [0.767, 0.583],
      [0.773, 0.68],
      [0.703, 0.758],
      [0, 0.758],
    ],
    milk,
  )
  for (let i = 0; i < 24; i++) {
    const a = (TAU * i) / 24,
      r = 0.703
    bead(
      b,
      r * sin(a),
      0.603,
      r * cos(a),
      0.23,
      0.168 + 0.197 * (0.5 + 0.5 * cos(i * 1.73)),
      0.153,
      milk,
      0,
      a,
    )
    bead(b, 0.723 * sin(a), 0.199, 0.723 * cos(a), 0.191, 0.132, 0.131, i % 2 ? milk : pink, 0, a)
  }
  for (let i = 0; i < 12; i++) {
    const a = (TAU * i) / 12,
      x = 0.584 * sin(a),
      z = 0.584 * cos(a)
    if (i % 2 === 0) berry(b, x, 0.906, z, a)
    else {
      for (let j = 0; j < 3; j++) {
        const u = a + (TAU * j) / 3
        b.oval(x + 0.052 * sin(u), 0.829, z + 0.052 * cos(u), 0.156, 0.216, 0.149, white, -0.32, u)
      }
    }
  }
  for (const [x, z, c, h] of [
    [-0.281, 0.076, aqua, 0.384],
    [0, -0.118, ruby, 0.586],
    [0.281, 0.076, pink, 0.384],
  ]) {
    b.disc(x, 0.767 + h / 2, z, 0.109, h, 0.109, c)
    for (let j = 0; j < 3; j++) b.disc(x, 0.84 + h * j * 0.29, z, 0.117, 0.059, 0.117, white, 0, 0, -0.225)
    b.disc(x, 0.783 + h, z, 0.019, 0.094, 0.019, ink)
    b.oval(x + 0.009, 0.916 + h, z, 0.143, 0.249, 0.147, 0xff8b08, 0, 0, -0.145)
    b.oval(x, 0.89 + h, z + 0.026, 0.117, 0.186, 0.134, lemon)
  }
}

function lantern(b) {
  // A ribbed amber night light under the mushroom cap.
  const glow = build('Lamplight')
  glow.oval(0, 0.691, 0, 0.921, 1.166, 0.921, 0xffda57)
  glow.oval(0, 0.59, 0.096, 0.731, 0.84, 0.781, 0xffef99)
  const core = glow.finish(false)
  core.children[0].material = new T.MeshBasicMaterial({ vertexColors: true })
  b.group.add(core)
  lathe(
    b,
    [
      [0, 0],
      [0.421, 0],
      [0.502, 0.057],
      [0.509, 0.146],
      [0.407, 0.208],
      [0.32, 0.34],
      [0, 0.349],
    ],
    0x924e23,
  )
  b.ring(0, 0.135, 0, 0.466, 0.054, gold, PI / 2)
  b.ring(0, 0.317, 0, 0.32, 0.044, 0xf8b23e, PI / 2)
  for (let i = 0; i < 5; i++) {
    const a = (TAU * (i + 0.5)) / 5
    const point = (r, y) => [r * sin(a), y, r * cos(a)]
    cord(
      b,
      [point(0.313, 0.296), point(0.469, 0.66), point(0.397, 0.947), point(0.31, 1.089)],
      0.035,
      0x995221,
    )
  }
  lathe(
    b,
    [
      [0, 0.99],
      [0.21, 0.991],
      [0.585, 0.954],
      [0.693, 1.022],
      [0.701, 1.086],
      [0.541, 1.217],
      [0, 1.259],
    ],
    0xffdc76,
  )
  lathe(
    b,
    [
      [0.619, 1.019],
      [0.702, 1.048],
      [0.714, 1.104],
      [0.665, 1.196],
      [0.531, 1.366],
      [0.354, 1.495],
      [0.121, 1.558],
      [0, 1.576],
    ],
    0xe93242,
  )
  for (let i = 0; i < 10; i++) {
    const a = (TAU * i) / 10,
      r = i % 2 ? 0.429 : 0.615,
      h = i % 2 ? 1.436 : 1.251
    b.oval(r * sin(a), h, r * cos(a), 0.193, 0.179, 0.045, 0xffecb1, i % 2 ? -0.951 : -0.652, a)
    const d = a + 0.768
    bead(b, 0.367 * sin(d), 0.138, 0.367 * cos(d), 0.295, 0.522, 0.124, i % 2 ? green : 0x86c83c, 1.09, d)
  }
  for (const [x, y, r, tone] of [
    [-0.391, 0.332, 0.191, white],
    [0.311, 0.262, 0.182, pink],
    [0.493, 0.19, 0.117, lemon],
  ]) {
    blossom(b, x, y, 0.344, r, tone)
  }
  b.oval(-0.13, 1.616, -0.068, 0.185, 0.341, 0.112, green, 0, 0, 0.901)
  b.oval(0.125, 1.596, 0, 0.161, 0.33, 0.096, 0x84bd21, 0, 0, -1.197)
  blossom(b, 0.037, 1.582, 0.105, 0.138, milk)
  star(b, 0, 0.637, 0.497, 0.127, 0xff8e0a)
  for (const s of sides) b.oval(s * 0.194, 0.726, 0.424, 0.057, 0.064, 0.064, white)
}

function gift(b) {
  b.box(0, 0.507, 0, 1.299, 1.007, 1.221, 0x0aa9b8, 0.072)
  b.box(0, 0.864, 0, 1.342, 0.193, 1.261, 0x087494, 0.046)
  b.box(0, 1.012, 0, 1.408, 0.306, 1.344, ruby, 0.058)
  b.box(0, 0.889, 0, 1.413, 0.059, 1.347, 0xfb7582, 0.024)
  for (let j = 0; j < 4; j++) {
    const a = (j * PI) / 2,
      c = cos(a),
      s = sin(a)
    const radius = j % 2 ? 0.651 : 0.611
    for (let i = 0; i < 6; i++)
      for (let k = 0; k < 4; k++) {
        const x = (i - 2.5) * 0.208 + 0.053 * (k % 2)
        if (Math.abs(x) < 0.19) continue
        const z = radius + 0.003
        bead(
          b,
          c * x + s * z,
          0.112 + k * 0.193,
          -s * x + c * z,
          0.088,
          0.089,
          0.025,
          (i + k) % 3 === 0 ? lemon : 0xb5f6f4,
          0,
          a,
        )
      }
  }
  b.box(0, 0.451, 0, 0.238, 0.902, 1.257, gold, 0.015)
  b.box(0, 0.451, 0, 1.337, 0.902, 0.238, gold, 0.015)
  b.box(0, 1.018, 0, 0.267, 0.328, 1.371, gold, 0.026)
  b.box(0, 1.018, 0, 1.441, 0.328, 0.267, gold, 0.026)
  b.box(0, 1.183, 0, 1.383, 0.018, 0.077, lemon, 0.006)
  b.box(0, 0.44, 0.631, 0.082, 0.823, 0.015, lemon)
  b.box(0, 1.017, 0.685, 0.088, 0.295, 0.013, lemon)
  for (const s of sides) {
    // Flattened ribbon loops with a fine satin highlight across the front edge.
    const curve = [
      [0, 1.238],
      [0.272, 1.437],
      [0.491, 1.541],
      [0.602, 1.468],
      [0.563, 1.31],
      [0.273, 1.26],
      [0, 1.236],
    ]
    const points = (z) => curve.map(([x, y]) => [s * x, y, z - 0.058 * s * x])
    for (const j of [-1, 0, 1]) cord(b, points(j * 0.059), 0.074, gold, 15)
    cord(b, points(0.108), 0.032, lemon, 15)
  }
  b.oval(0, 1.296, -0.003, 0.351, 0.319, 0.408, 0xff8e11)
  star(b, 0, 1.286, 0.204, 0.143, lemon)
  cord(
    b,
    [
      [0.002, 1.226, 0.175],
      [0.272, 1.217, 0.409],
      [0.376, 1.191, 0.657],
      [0.342, 1.059, 0.723],
    ],
    0.016,
    milk,
  )
  b.box(0.367, 0.91, 0.737, 0.298, 0.339, 0.054, white, 0.025, 0, 0, 0.291)
  star(b, 0.37, 0.91, 0.776, 0.108, ruby)
}

function sail(b, s, top, bottom, color, secondary) {
  // A billowing quadrilateral narrowing into a pennant at the mast.
  const n = 13,
    g = new T.PlaneGeometry(1, 1, n, n)
  const p = g.attributes.position,
    colors = []
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) + 0.5,
      t = 0.5 - p.getY(i)
    const margin = (s > 0 ? 0.79 : 0.615) * t
    const x = s * (0.052 + margin * u)
    const y = top + (bottom - top) * t + 0.083 * u * t
    const z = 0.065 + 0.172 * sin(u * PI) * Math.sqrt(t) + 0.083 * sin(t * PI)
    p.setXYZ(i, x, y, z)
    const tone = new T.Color(t > 0.721 && t < 0.936 ? secondary : color)
    colors.push(...tone.toArray())
  }
  g.computeVertexNormals()
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  b.shape(g, color, 0, 0, 0)
}
function sailboat(b) {
  b.oval(0, 0.073, 0.021, 1.662, 0.148, 0.884, 0x0c9fce)
  for (let i = 0; i < 9; i++) {
    const x = -0.787 + 0.199 * i
    b.oval(
      x,
      0.109,
      0.319 - 0.317 * x * x,
      0.329,
      0.143 + 0.035 * sin(4 * i),
      0.291,
      i % 2 ? 0x9ff6ff : 0x60d9f8,
    )
  }
  lathe(
    b,
    [
      [0, 0.097],
      [0.511, 0.115],
      [0.706, 0.169],
      [0.836, 0.297],
      [0.917, 0.494],
      [0, 0.498],
    ],
    ocean,
    0,
    0.495,
  )
  lathe(
    b,
    [
      [0.73, 0.179],
      [0.783, 0.226],
      [0.805, 0.259],
    ],
    white,
    0,
    0.495,
  )
  lathe(
    b,
    [
      [0.904, 0.434],
      [0.954, 0.477],
      [0.95, 0.534],
      [0.843, 0.568],
      [0, 0.562],
    ],
    ruby,
    0,
    0.505,
  )
  b.oval(0, 0.551, 0, 1.76, 0.083, 0.845, 0xffb547)
  for (const s of sides) {
    const x = 0.494 * s
    b.oval(x, 0.354, 0.353, 0.156, 0.156, 0.029, milk, 0, s * 0.322)
    b.oval(x, 0.354, 0.369, 0.096, 0.092, 0.024, aqua, 0, s * 0.322)
    b.oval(0.167 * s, 0.383, 0.432, 0.059, 0.084, 0.046, ink)
    bead(b, 0.237 * s, 0.337, 0.425, 0.081, 0.037, 0.014, pink)
  }
  cord(
    b,
    [
      [-0.08, 0.36, 0.444],
      [0, 0.312, 0.452],
      [0.08, 0.36, 0.444],
    ],
    0.014,
    ink,
  )
  b.disc(0, 1.079, 0, 0.078, 1.198, 0.078, 0x813e29)
  b.oval(0, 1.701, 0, 0.124, 0.124, 0.124, gold)
  sail(b, -1, 1.421, 0.579, aqua, white)
  sail(b, 1, 1.587, 0.579, milk, ruby)
  star(b, 0.242, 1.031, 0.302, 0.14, gold)
  const flag = new T.Shape()
  flag.moveTo(-0.012, 1.641)
  flag.lineTo(-0.441, 1.53)
  flag.lineTo(-0.012, 1.429)
  flag.closePath()
  b.shape(new T.ExtrudeGeometry(flag, { depth: 0.036, bevelEnabled: false }), ruby, 0, 0, 0)
}

export function makePrize(sceneId) {
  const b = build('Prize')
  const decorate = { home: cake, forest: lantern, snow: gift, island: sailboat }[sceneId]
  decorate(b)
  return b.finish()
}
