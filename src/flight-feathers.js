import * as T from 'three'
import { build, v, PI, sin, cos } from './home-shapes.js'

const step = (a, b, x) => T.MathUtils.smoothstep(x, a, b)
const wash = (base, temp, hex, f) => base.lerp(temp.setHex(hex), f)

// Length, breadth, bill and wing contours are measured on the Blender bind pose.
// These profiles share the feet and animation pivots with the original birds.
export const flightForms = {
  galah: {
    base: 'conure',
    body: [1.04, 0.95, 1.096],
    head: [1.023, 1.02, 1.04, -10],
    bill: 0.99,
    beak: [0xb67656, 0xffefc8],
    iris: 0x964031,
    ring: 0xffd4ca,
    brow: 0xf68599,
    cap: [0.45, 0.2, 0.64],
    crown: [0xffd8d3, 0xffc6c8],
    primary: -0.06,
    mantle: 4,
    tail: [0.67, 0.69, 1.41],
    spread: -7,
    splay: 7,
    wing: [
      [0x3c435d, 0x58617b],
      [0x53576e, 0x9298ad],
      [0x73748a, 0xbfc1d3],
      [0x827f9a, 0xddd8dd],
    ],
    wingMark(tone, temp, layer, u) {
      if (layer > 1) wash(tone, temp, 0xffebec, step(0.72, 1, u) * 0.67)
      if (layer === 3) wash(tone, temp, 0xff99b3, 1 - step(0.12, 0.43, u))
    },
    chest(grad, temp, x, y, edge) {
      const c = grad(0xbd2355, 0xff80a5, 0.2 + edge * 0.74)
      wash(c, temp, 0x9999ac, 1 - step(-30, -4, x))
    },
    tailMark(grad, temp, t) {
      wash(grad(0x525369, 0x9097ad, t), temp, 0xe5dee4, step(0.79, 0.98, t))
    },
    face(grad, temp, x, y, z, down) {
      const c = grad(0xeb2864, 0xff93b2, (y - 182) / 141 + down * 0.12)
      wash(c, temp, 0xffe8e4, step(273, 301, y - x * 0.11))
    },
  },
  lorikeet: {
    base: 'conure',
    body: [0.95, 0.97, 0.91],
    head: [0.938, 0.965, 0.924, -12],
    bill: 0.93,
    beak: [0xc3270c, 0xff9831],
    iris: 0xed6237,
    ring: 0x84b8ed,
    brow: 0x2645cb,
    cap: [0.76, 0.56, 0.79],
    crown: [0x202699, 0x1675ff],
    primary: 0.08,
    mantle: 1,
    tail: [1.018, 1.04, 1.08],
    spread: 29,
    splay: 2,
    wing: [
      [0x122a80, 0x0851ba],
      [0x046080, 0x0ac682],
      [0x02763a, 0x21d744],
      [0x169733, 0x9cec0c],
    ],
    wingMark(c, temp, layer, u, x) {
      if (layer === 0) wash(c, temp, 0xffbb16, 1 - step(0.36, 0.6, u))
      if (layer === 3) wash(c, temp, 0xff8a00, step(26, 72, x))
    },
    chest(grad, temp, x, y, edge) {
      const c = grad(0xff3512, 0xffc100, edge)
      wash(c, temp, 0x1713aa, 1 - step(90, 126, y))
      wash(c, temp, 0x13b339, 1 - step(-19, 17, x))
    },
    tailMark(grad, temp, t, z) {
      wash(grad(0x078046, 0x0ddb82, t), temp, z > 18 ? 0xffe330 : 0x08556e, step(0.72, 0.93, t))
    },
    face(grad, temp, x, y) {
      const c = grad(0x221373, 0x1f51df, (y - 161) / 151)
      wash(c, temp, 0xc4ed20, (1 - step(195, 229, y + 0.48 * x)) * (1 - step(-5, 51, x)))
    },
  },
  eclectus: {
    base: 'conure',
    body: [1.095, 1.074, 1.081],
    head: [1.06, 1.013, 1.024, 8],
    bill: 1.26,
    beak: [0x151129, 0x424050],
    iris: 0xf3bb3c,
    ring: 0x54b8ff,
    brow: 0xbd0d29,
    cap: [0.43, 0.31, 0.51],
    crown: [0xff382c, 0xeb1934],
    primary: 0.04,
    mantle: 3,
    tail: [0.69, 0.83, 1.75],
    spread: -12,
    splay: 5,
    wing: [
      [0x130f59, 0x292bd5],
      [0x511779, 0x0325be],
      [0xa30743, 0xe5132a],
      [0xc10e39, 0xff3027],
    ],
    wingMark(c, temp, layer, u, x) {
      if (layer === 1) wash(c, temp, 0xcb0c30, step(-90, -20, x))
      if (layer === 2) wash(c, temp, 0xff6b44, 0.55 * step(0.69, 0.98, u))
    },
    chest(grad, temp, x, y, edge) {
      const c = grad(0x221576, 0x6541d6, edge)
      wash(c, temp, 0xb91036, 1 - step(-37, 6, x))
    },
    tailMark(grad, temp, t) {
      wash(grad(0x840527, 0xf2293e, t), temp, 0xffae55, step(0.8, 0.94, t))
    },
    face(grad, temp, x, y) {
      const c = grad(0xb30032, 0xff332d, (y - 163) / 132)
      wash(c, temp, 0x4527b5, 1 - step(196, 219, y - 0.1 * x))
    },
  },
  hyacinth: {
    base: 'macaw',
    body: [1.028, 1.036, 1.043],
    head: [1.032, 1.006, 1.048, 2],
    bill: 1.19,
    beak: [0x070b21, 0x313952],
    iris: 0xb96d22,
    ring: 0xffd10a,
    brow: 0x17209b,
    cap: [0.26, 0.23, 0.6],
    crown: [0x2835d7, 0x3959f9],
    primary: 0.12,
    mantle: 2,
    tail: [1.07, 0.91, 1.07],
    spread: 21,
    splay: 3,
    wing: [
      [0x0b1248, 0x19219c],
      [0x181361, 0x253ce2],
      [0x1520a0, 0x1c60ff],
      [0x230ca6, 0x5663f4],
    ],
    wingMark(c, temp, layer, u) {
      wash(c, temp, layer < 2 ? 0x0c1050 : 0x5d83ff, step(0.61, 0.95, u) * 0.65)
    },
    chest(grad, temp, x, y, edge) {
      wash(grad(0x191599, 0x3448ee, edge), temp, 0x11125e, 1 - step(40, 120, y))
    },
    tailMark(grad, temp, t, z) {
      grad(0x121b8f, z < 15 ? 0x2723c8 : 0x0e49dc, t)
    },
    face(grad, temp, x, y, z, down) {
      const c = grad(0x170b78, 0x243dda, (y - 172) / 128)
      wash(c, temp, 0x3251f2, 0.73 * step(280, 339, y) + down * 0.13)
    },
  },
}

// A curved feather with a slightly convex shaft. Thickness is perpendicular
// to the spine; width fans out across the head. One draw call per moving bone.
function plume(batch, points, width, depth, base, tip) {
  const spine = new T.CatmullRomCurve3(points)
  const g = new T.SphereGeometry(1, 14, 14)
  const p = g.attributes.position,
    rgb = []
  for (let i = 0; i < p.count; i++) {
    const t = (p.getY(i) + 1) / 2
    const a = spine.getPoint(t),
      n = spine.getTangent(t)
    const q = p.getZ(i)
    a.addScaledVector(v(n.y, -n.x, 0).normalize(), depth * p.getX(i) - 3.5 * q * q)
    a.z += q * width * (0.79 + t * 0.34)
    p.setXYZ(i, a.x, a.y, a.z)
    const c = new T.Color(base).lerp(new T.Color(tip), step(0.04, 1, t))
    c.multiplyScalar(0.98 - 0.16 * q * q)
    rgb.push(c.r, c.g, c.b)
  }
  g.computeVertexNormals()
  g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  batch.shape(g, 0, 0, 0, 0)
}

export function dressHead(id, head, Z, attach) {
  // Sample the curved bind mesh to keep each raised mark seated on the head.
  function marking(x, y, dx, dy, radius, col) {
    for (const side of [-1, 1]) {
      const points = []
      for (let j = 0; j <= 6; j++) {
        const t = j / 6,
          a = x + dx * t,
          b = y + dy * t - 2.2 * sin(t * PI)
        points.push(v(a, b, side * (Z(a, b) + 0.6)))
      }
      head.shape(new T.TubeGeometry(new T.CatmullRomCurve3(points), 9, radius, 8), col, 0, 0, 0)
      for (const p of [points[0], points[6]])
        head.oval(p.x, p.y, p.z, radius * 2, radius * 2, radius * 2, col)
    }
  }
  if (id === 'galah') {
    const cap = build('Rose quartz crest')
    for (let i = -2; i <= 2; i++) {
      const q = Math.abs(i)
      plume(
        cap,
        [
          v(73, 292, i * 10),
          v(54, 317 - 7 * q, i * 17),
          v(18, 336 - 10 * q, i * 21),
          v(-31 - 6 * q, 356 - 18 * q, i * 23),
        ],
        19,
        21,
        0xf881a5,
        0xffefe3,
      )
    }
    attach(cap, 'Crown')
    for (let i = 0; i < 3; i++) marking(28 + i * 8, 240 - i * 10, -27 + i * 5, -8, 3.7, 0xffacbd)
  } else if (id === 'lorikeet') {
    for (let i = 0; i < 5; i++) {
      marking(39 + i * 2, 283 - 14 * i, -26 - i * 2, -14, 1.9, i % 2 ? 0x1086f9 : 0x38bbee)
      marking(4, 280 - 13 * i, -17, -13, 1.5, 0x258bf9)
    }
  } else if (id === 'eclectus') {
    for (let i = 0; i < 3; i++) marking(29 - 9 * i, 230 + i * 9, -21, -20, 4.5, 0xfc2627)
  } else if (id === 'hyacinth') {
    // Golden bare patch follows the lower mandible on both cheeks.
    for (const side of [-1, 1]) {
      const g = new T.SphereGeometry(1, 20, 18)
      const p = g.attributes.position
      for (let i = 0; i < p.count; i++) {
        const t = (p.getY(i) + 1) / 2
        const x = 68 + t * 48
        const y = 243 - 23 * t - 9 * sin(t * PI) + p.getX(i) * 10
        p.setXYZ(i, x, y, side * (Z(x, y) + 1.6 + p.getZ(i) * 5))
      }
      g.computeVertexNormals()
      head.shape(g, 0xffc914, 0, 0, 0)
    }
    for (let j = 0; j < 3; j++) marking(26 - j * 4, 256 - j * 15, -30, -18, 3.8, 0x253bd0)
  }
}
