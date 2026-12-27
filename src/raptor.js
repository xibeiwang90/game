import * as T from 'three'
import { build, v, sin, cos, PI } from './home-shapes.js'

const ivory = 0xfffae6,
  silk = 0xece5d9
const cocoa = 0x623332,
  chestnut = 0x944932,
  amber = 0xcf7742
const ink = 0x181729,
  soot = 0x342532,
  orange = 0xf08209,
  yellow = 0xffc322
const sides = [-1, 1]

// An elliptical cross section follows the spine. A single continuous surface
// lets the beak and talons change direction without seams between segments.
function sweep(b, knots, width, depth, shade, feather = false, samples = 14) {
  const line = new T.CatmullRomCurve3(knots.map((p) => v(...p)))
  const xy = [],
    colors = [],
    ids = [],
    n = feather ? 8 : 12
  const tangent = v(),
    u = v(),
    w = v(),
    point = v(),
    rgb = new T.Color()
  const at = (f, t) => (typeof f === 'function' ? f(t) : f)
  for (let i = 0; i <= samples; i++) {
    const k = i / samples
    line.getPoint(k, point)
    line.getTangent(k, tangent)
    if (feather) u.set(0, 1, 0).cross(tangent).normalize()
    else u.set(1, 0, 0).addScaledVector(tangent, -tangent.x).normalize()
    w.crossVectors(tangent, u)
    rgb.set(at(shade, k))
    for (let j = 0; j < n; j++) {
      const a = (j * PI * 2) / n
      const p = point
        .clone()
        .addScaledVector(u, cos(a) * at(width, k))
        .addScaledVector(w, sin(a) * at(depth, k))
      xy.push(p.x, p.y, p.z)
      const light = feather ? 0.76 + 0.23 * sin(PI * k) + 0.12 * sin(a) : 1
      colors.push(rgb.r * light, rgb.g * light, rgb.b * light)
      if (!i) continue
      const x = (i - 1) * n + j,
        y = (i - 1) * n + ((j + 1) % n)
      ids.push(x, y, x + n, y, y + n, x + n)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(xy, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(ids)
  g.computeVertexNormals()
  b.shape(g, 0, 0, 0, 0)
}
function plume(b, a, tip, radius, thick, color, curve = 0.06) {
  const mid = a.map((v, i) => (v + tip[i]) * 0.5)
  mid[1] += curve
  const taper = (t) => Math.max(0.006, sin(t * PI)) ** 0.46 * (1.2 - 0.42 * t)
  sweep(
    b,
    [a, mid, tip],
    (t) => radius * taper(t),
    (t) => thick * taper(t),
    color,
    true,
    10,
  )
}
function wing() {
  const arm = build('Secondaries'),
    hand = build('Primaries')
  arm.oval(0.92, 0.02, -0.12, 2.81, 0.58, 1.46, cocoa, 0, -0.08, 0.076)
  // Broad overlapping secondaries. The leading and trailing layers are
  // visible from both above and below the flight path.
  for (let i = 0; i < 7; i++) {
    const j = i / 6
    plume(
      arm,
      [0.06 + j * 1.62, 0.019, 0.22],
      [0.15 + 2.48 * j, -0.18 + 0.17 * j, -1.85 + 0.27 * j],
      0.34,
      0.133,
      i % 2 ? soot : 0x49303a,
    )
    for (const s of sides) {
      plume(
        arm,
        [0.06 + j * 1.67, 0.097 * s, 0.38],
        [0.21 + 2.16 * j, 0.13 * s, -1.32 + 0.21 * j],
        0.307,
        0.129,
        i % 2 ? cocoa : 0x80412f,
        0.11 * s,
      )
      plume(
        arm,
        [0.1 + 1.74 * j, 0.104 * s, 0.63],
        [0.12 + j * 2.13, 0.19 * s, -0.574],
        0.274,
        0.149,
        i % 2 ? chestnut : 0xa85936,
        0.117 * s,
      )
    }
  }
  hand.oval(0.51, 0, 0, 1.67, 0.415, 1.17, cocoa, 0, 0.045, 0.064)
  const fingers = [
    [2.62, 0.38, 0.21],
    [2.69, 0.23, -0.34],
    [2.57, 0.095, -0.92],
    [2.36, -0.03, -1.47],
    [1.94, -0.1, -1.81],
    [1.41, -0.15, -1.92],
    [0.96, -0.17, -1.88],
  ]
  for (const [i, tip] of fingers.entries()) {
    const base = [-0.2 + i * 0.024, 0.013, 0.47 - i * 0.147]
    plume(hand, base, tip, 0.29 + i * 0.012, 0.116, i % 2 ? soot : 0x46303b, 0.103)
    for (const s of sides) {
      const end = tip.map((x, j) => x * 0.65 + (j === 1 ? 0.108 * s : 0))
      plume(hand, base, end, 0.243, 0.119, i % 2 ? 0xa54c2b : 0x793c39, 0.12 * s)
      const spot = end.map((x, j) => x * 0.71 + (j === 1 ? 0.085 * s : j === 2 ? 0.05 : 0))
      plume(hand, base, spot, 0.206, 0.093, i % 2 ? 0xf1aa5d : 0xdb8141, 0.132 * s)
    }
  }
  const shoulder = arm.finish(),
    wrist = hand.finish()
  wrist.position.set(1.91, 0.083, 0.037)
  shoulder.add(wrist)
  return shoulder
}
function head() {
  const face = build('Snow-white hood')
  face.shape(new T.SphereGeometry(1, 28, 19), ivory, 0, 0, 0, 1.01, 0.93, 0.989)
  face.oval(0, -0.365, -0.25, 2.035, 1.53, 1.986, silk)
  for (let i = 0; i < 15; i++) {
    const a = (i * 2 * PI) / 15,
      side = sin(a),
      front = cos(a)
    plume(
      face,
      [0.72 * side, -0.07, 0.72 * front - 0.12],
      [side * 0.91, -1.046 - 0.2 * cos(3 * a), front * 0.92 - 0.31],
      0.265,
      0.16,
      i % 2 ? silk : ivory,
      0.03,
    )
  }
  for (const s of sides) {
    // Swept temples, dark eye lining, amber iris, pupil and catch lights.
    for (let i = 0; i < 3; i++)
      plume(
        face,
        [s * 0.55, 0.42 - i * 0.23, 0.46],
        [s * (1.1 - i * 0.038), 0.62 - i * 0.33, -0.62],
        0.234,
        0.201,
        i % 2 ? silk : ivory,
        0.06,
      )
    const eye = (x, y, z, w, h, d, c) => face.oval(s * x, y, z, w, h, d, c, 0, 0.49 * s)
    eye(0.509, 0.061, 0.784, 0.634, 0.739, 0.325, ink)
    eye(0.508, 0.04, 0.824, 0.57, 0.597, 0.322, yellow)
    eye(0.482, 0.032, 0.88, 0.417, 0.492, 0.288, 0x281526)
    eye(0.467, 0.028, 0.92, 0.352, 0.412, 0.253, 0x090e23)
    eye(0.422, 0.114, 1.026, 0.109, 0.114, 0.06, 0xffffff)
    eye(0.553, -0.077, 1.014, 0.052, 0.052, 0.036, ivory)
    face.oval(0.512 * s, 0.312, 0.776, 1.04, 0.224, 0.376, soot, 0.02, s * 0.51, s * 0.36)
    face.oval(0.505 * s, 0.409, 0.721, 1.119, 0.319, 0.454, ivory, 0.02, s * 0.51, s * 0.36)
    eye(0.766, -0.176, 0.564, 0.284, 0.078, 0.108, 0xbeb8b5)
  }
  // Curved upper mandible wraps down in front of the lower jaw.
  face.oval(0, -0.422, 0.996, 0.72, 0.423, 0.749, orange, 0.081)
  face.oval(0, -0.31, 1.063, 0.8, 0.193, 0.846, soot)
  sweep(
    face,
    [
      [0, -0.088, 0.571],
      [0, -0.091, 0.932],
      [0, -0.133, 1.234],
      [0, -0.278, 1.48],
      [0, -0.541, 1.52],
      [0, -0.688, 1.414],
    ],
    (t) => 0.495 * Math.max(0.01, 1 - t ** 1.25) ** 0.62,
    (t) => 0.339 * Math.max(0.01, 1 - t) ** 0.72,
    (t) => (t < 0.76 ? yellow : 0xf5940d),
    false,
    24,
  )
  for (const s of sides)
    face.oval(s * 0.279, 0.053, 1.154, 0.106, 0.046, 0.134, 0x78351a, 0.19, s * 0.48, -s * 0.42)
  return face.finish()
}
function foot() {
  const b = build('Talons')
  b.oval(0, -0.162, -0.112, 0.671, 0.94, 0.808, chestnut, 0.29)
  sweep(
    b,
    [
      [0, -0.14, -0.1],
      [0, -0.51, -0.14],
      [0, -0.819, 0.096],
    ],
    0.147,
    0.157,
    yellow,
  )
  b.oval(0, -0.799, 0.106, 0.566, 0.371, 0.559, orange)
  for (const i of [-1, 0, 1]) {
    const spread = i * 0.305,
      reach = i ? 0.506 : 0.673
    sweep(
      b,
      [
        [0, -0.764, 0.025],
        [spread * 0.6, -0.718, reach * 0.628],
        [spread, -0.793, reach],
      ],
      (t) => 0.129 - 0.029 * t,
      0.114,
      yellow,
    )
    sweep(
      b,
      [
        [spread * 0.902, -0.776, reach - 0.075],
        [spread * 1.048, -0.844, reach + 0.076],
        [spread * 1.07, -1.021, reach + 0.109],
        [spread, -1.204, reach - 0.023],
      ],
      (t) => 0.108 * (1 - t ** 1.8) + 0.003,
      (t) => 0.115 * (1 - t * t) + 0.003,
      ink,
    )
  }
  sweep(
    b,
    [
      [0, -0.743, 0.041],
      [0, -0.805, -0.27],
      [0, -0.94, -0.362],
      [0, -1.131, -0.226],
    ],
    (t) => 0.127 * (1 - t * t) + 0.004,
    (t) => 0.127 * (1 - t * t) + 0.004,
    (t) => (t < 0.52 ? yellow : ink),
  )
  return b.finish()
}

export function makeRaptor() {
  const root = new T.Group(),
    body = build('Chestnut mantle'),
    fan = build('Tail fan')
  root.name = 'Eagle'
  body.oval(0, 1.644, -0.25, 1.924, 1.86, 3.185, cocoa, -0.135)
  body.oval(0, 1.524, -0.061, 1.864, 1.679, 2.78, chestnut, -0.159)
  for (let i = -3; i <= 3; i++) {
    const reach = -2.34 + 0.065 * Math.abs(i)
    plume(
      fan,
      [i * 0.069, 0, 0.23],
      [i * 0.376, 0.102, reach],
      0.31,
      0.117,
      (t) => (t < 0.298 ? soot : i % 2 ? silk : ivory),
      0.039,
    )
  }
  const chest = body.finish(),
    tail = fan.finish(),
    mask = head(),
    shoulder = wing(),
    leg = foot()
  tail.position.set(0, 1.643, -1.09)
  root.add(chest, tail, mask)
  const rig = sides.map((s) => {
    const arm = shoulder.clone(),
      feet = leg.clone()
    arm.position.set(s * 0.528, 1.945, -0.15)
    arm.scale.x = s * 1.049
    root.add(arm, feet)
    return { s, arm, feet, wrist: arm.children[1] }
  })
  function pose(dive, t) {
    const d = T.MathUtils.smoothstep(dive, 0, 1)
    const cycle = t * 9.28,
      wave = sin(cycle),
      lift = 0.06 * wave * (1 - d)
    mask.position.set(0, 2.143 - 0.07 * d + lift, 1.039 + 0.08 * d)
    mask.rotation.x = 0.133 + 0.246 * d + 0.042 * cos(cycle)
    mask.rotation.y = 0.106 * sin(t * 1.85) * (1 - d)
    tail.rotation.x = 0.19 + 0.193 * d - 0.108 * cos(cycle)
    chest.position.y = lift
    for (const { s, arm, wrist, feet } of rig) {
      arm.position.y = 1.945 + lift
      arm.rotation.set(
        -0.357 - 0.095 * d + 0.061 * cos(cycle),
        s * (0.036 + 0.12 * d),
        s * (0.14 + 0.207 * d + (0.369 - 0.229 * d) * wave),
        'YZX',
      )
      wrist.rotation.z = 0.265 * sin(cycle - 0.96) * (1 - 0.492 * d) - 0.144 * d
      wrist.rotation.y = 0.038 + 0.19 * d + 0.041 * sin(cycle + 0.62)
      feet.position.set(
        s * (0.413 + 0.182 * d),
        1.209 + 0.28 * (1 - d) + 0.085 * sin(PI * d),
        0.176 + 0.42 * d,
      )
      feet.rotation.x = 0.96 * (1 - d)
      feet.rotation.y = s * (0.06 + 0.206 * d)
    }
  }
  pose(0, 0)
  return { root, pose }
}
