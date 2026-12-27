import {
  build,
  TAU,
  PI,
  cos,
  sin,
  ivory,
  milk,
  cocoa,
  oak,
  honey,
  lemon,
  tomato,
  blue,
  teal,
  marine,
  moss,
} from './home-shapes.js'
import { furniture } from './home-furniture.js'
import { makePrize } from './friend-prizes.js'
import { star, bead, blossom } from './friend-forms.js'

const half = PI / 2,
  sides = [-1, 1],
  rose = 0xf5618b,
  ink = 0x223955,
  ice = 0x76d6f0

function train(b, locomotive) {
  const { box, disc, cone, ring } = b
  box(0, 1.51, 0, 10.38, 0.58, 4.12, tomato, 0.149)
  box(0, 1.919, 0, 9.84, 0.43, 3.9, honey, 0.11)
  for (const s of sides) {
    for (const x of [-3.36, 0, 3.36]) {
      disc(x, 1.173, s * 1.846, 2.34, 0.62, 2.34, ink, half)
      disc(x, 1.173, s * 2.19, 1.69, 0.137, 1.69, lemon, half)
      disc(x, 1.173, s * 2.284, 0.851, 0.102, 0.851, tomato, half)
    }
    box(0, 1.212, s * 2.361, 6.84, 0.302, 0.144, milk, 0.06)
  }
  if (!locomotive) {
    box(0, 3.31, 0, 9.38, 2.5, 3.71, teal, 0.199)
    box(0, 5.66, 0, 8.82, 2.64, 3.41, ivory, 0.14)
    for (const s of sides)
      for (const x of [-3.15, -1.05, 1.05, 3.15]) {
        box(x, 5.724, s * 1.734, 1.78, 1.961, 0.24, blue, 0.19)
        box(x, 5.754, s * 1.892, 1.495, 1.66, 0.096, ice, 0.135)
      }
    box(0, 7.18, 0, 9.53, 0.696, 4.135, tomato, 0.29)
    return
  }
  box(-2.71, 4.3, 0, 4, 4.57, 3.861, blue, 0.17)
  box(-2.71, 6.77, 0, 4.7, 0.497, 4.35, tomato, 0.19)
  for (const s of sides) {
    box(-2.71, 5.07, s * 1.932, 2.38, 2.093, 0.21, ivory, 0.17)
    box(-2.71, 5.07, s * 2.067, 2.016, 1.762, 0.071, ice, 0.119)
  }
  disc(1.77, 3.61, 0, 3.14, 5.58, 3.14, marine, 0, 0, half)
  for (const x of [0.21, 3.42, 4.39]) disc(x, 3.61, 0, 3.21, 0.287, 3.21, lemon, 0, 0, half)
  disc(4.682, 3.61, 0, 2.86, 0.297, 2.86, tomato, 0, 0, half)
  ring(4.87, 3.61, 0, 1.137, 0.123, ivory, 0, half)
  cone(3, 5.846, 0, 1.16, 0.638, 2.08, ink)
  disc(3, 6.933, 0, 2.55, 0.331, 2.55, tomato)
  disc(0.413, 5.21, 0, 1.12, 1.13, 1.12, lemon)
  b.oval(0.413, 5.78, 0, 1.18, 0.726, 1.18, lemon)
}

function tower(b, small) {
  const { box, cone, disc } = b
  box(0, 2.066, 0, 6.13, 4.12, 5.84, small ? 0xff9c56 : 0x669add, 0.26)
  for (const s of sides) {
    box(s * 1.889, 2.39, 2.942, 1.29, 1.625, 0.21, milk, 0.093)
    box(s * 1.889, 2.4, 3.072, 0.991, 1.36, 0.18, ice, 0.075)
    box(s * 1.889, 2.4, 3.187, 0.129, 1.361, 0.074, ivory)
    box(s * 1.889, 2.4, 3.187, 1.021, 0.132, 0.074, ivory)
  }
  box(0, 1.42, 2.96, 1.64, 2.84, 0.22, marine, 0.19)
  bead(b, 0.471, 1.29, 3.149, 0.241, 0.241, 0.162, lemon)
  if (small) {
    cone(0, 5.632, 0, 0.01, 4.844, 3.48, tomato, 0, PI / 4, 0, 4)
    box(2.055, 5.41, -1.53, 1.113, 2.584, 1.255, cocoa, 0.09)
  } else {
    for (const x of [-2.63, 0, 2.63]) {
      const h = x ? 2.089 : 4.306
      disc(x, 4 + h / 2, 0, 2.691, h, 2.691, x ? teal : rose)
      disc(x, 4 + h, 0, 2.816, 0.443, 2.816, milk)
      cone(x, 5.435 + h, 0, 0.121, 1.784, 2.86, x ? tomato : blue)
      bead(b, x, 6.842 + h, 0, 0.49, 0.51, 0.49, lemon)
    }
    star(b, 0, 6.26, 1.392, 0.826, lemon)
  }
}

function rocket(b) {
  b.oval(0, 5.52, 0, 3.75, 9.19, 3.75, milk)
  b.cone(0, 9.062, 0, 0.11, 1.534, 3.931, tomato)
  b.disc(0, 6.92, 0, 3.51, 0.291, 3.51, blue)
  b.disc(0, 5.472, 1.742, 2.323, 0.49, 2.323, lemon, half)
  b.disc(0, 5.472, 2.001, 1.861, 0.231, 1.871, marine, half)
  b.oval(-0.23, 5.78, 2.13, 0.549, 0.289, 0.12, ice, 0, 0, 0.726)
  for (let i = 0; i < 4; i++) {
    const a = (TAU * i) / 4
    b.oval(1.672 * sin(a), 1.922, 1.672 * cos(a), 0.713, 4.203, 1.456, tomato, -0.405, a)
  }
  b.cone(0, 1.21, 0, 1.063, 1.596, 1.239, blue)
}

function starMap(b) {
  b.disc(0, 0.35, 0, 5.276, 0.666, 5.276, honey)
  b.disc(0, 0.711, 0, 4.226, 0.274, 4.226, marine)
  b.disc(0, 1.584, 0, 0.532, 2.172, 0.532, lemon)
  b.oval(0, 5.38, 0, 5.713, 5.713, 5.713, 0x2c75bf)
  b.ring(0, 5.38, 0, 3.19, 0.144, lemon, 0, 0.281, 0.468)
  b.ring(0, 5.38, 0, 3.648, 0.158, ivory, 1.236, 0.19, 0.625)
  for (let j = 0; j < 21; j++) {
    const y = (j / 20 - 0.5) * 4.884,
      a = j * 2.399,
      r = Math.sqrt(2.81 ** 2 - y ** 2)
    bead(b, r * sin(a), 5.38 + y, r * cos(a), 0.46, 0.29, 0.172, j % 2 ? ice : lemon, -y * 0.317, a)
  }
  star(b, 0, 5.377, 2.893, 0.794, lemon)
}

function clock(b) {
  const { box, disc, oval } = b
  box(0, 4.657, 0, 4.466, 9.297, 3.027, oak, 0.249)
  for (const y of [0.453, 5.904, 10.16]) box(0, y, 0, 5.347, 0.855, 3.832, honey, 0.162)
  box(0, 3.221, 1.515, 3.272, 4.267, 0.259, cocoa, 0.23)
  box(0, 3.711, 1.722, 0.146, 3.874, 0.16, lemon)
  disc(0, 2.174, 1.832, 1.724, 0.222, 1.724, lemon, half)
  disc(0, 8.214, 0, 5.542, 3.567, 5.542, oak, half)
  disc(0, 8.214, 1.864, 5.247, 0.222, 5.247, lemon, half)
  disc(0, 8.214, 2.016, 4.826, 0.153, 4.826, ivory, half)
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6
    box(2.084 * sin(a), 8.214 + 2.084 * cos(a), 2.12, 0.173, 0.377, 0.085, marine, 0, 0, 0, -a)
  }
  for (const [a, l] of [
    [0.892, 1.88],
    [-0.67, 1.374],
  ])
    box(0.5 * l * sin(a), 8.214 + 0.5 * l * cos(a), 2.17, 0.186, l, 0.159, ink, 0.061, 0, 0, -a)
  oval(0, 8.214, 2.25, 0.517, 0.517, 0.22, tomato)
}

function plants(b, fruit) {
  b.cone(0, 1.171, 0, 2.167, 1.581, 2.333, fruit ? 0xe6803f : teal)
  b.disc(0, 2.281, 0, 4.659, 0.497, 4.659, ivory)
  b.disc(0, 2.534, 0, 4.133, 0.079, 4.133, cocoa)
  if (fruit) {
    b.disc(0, 4, 0, 0.672, 3.854, 0.672, oak)
    for (let j = 0; j < 8; j++) {
      const a = (TAU * j) / 8,
        k = j % 2
      b.oval(1.521 * sin(a), 5.875 + k * 1.24, 1.521 * cos(a), 3.235, 3.792, 3.235, k ? 0x75bf35 : 0x249847)
      b.oval(3.046 * sin(a), 5.671 + k * 1.22, 3.046 * cos(a), 0.847, 1.042, 0.867, lemon, 0.17, a, 0.47)
    }
    b.oval(0, 8.087, 0, 3.18, 3.16, 3.18, 0x8ed144)
  } else {
    for (let j = 0; j < 6; j++) {
      const a = j * 2.391,
        x = 1.139 * sin(a),
        z = 1.138 * cos(a),
        h = 5.124 + 1.961 * cos(j)
      b.line(0, 2.591, 0, x, h, z, 0.079, moss)
      b.oval(x, 3.696, z, 0.926, 2.36, 0.414, 0x69b833, 0.911, a)
      if (h > 4.16) blossom(b, x, h, z, 0.991, [rose, tomato, ivory][j % 3])
    }
  }
}

function pastry(b, type) {
  if (type === 'cookie') {
    b.disc(0, 2.529, 0, 5.044, 1.221, 5.044, oak, half)
    b.disc(0, 2.529, 0, 5.16, 0.614, 5.16, milk, half)
    for (const s of sides) {
      b.disc(0, 2.529, s * 0.622, 4.773, 0.27, 4.773, honey, half)
      for (let j = 0; j < 16; j++) {
        const a = (TAU * j) / 16
        bead(b, 1.977 * sin(a), 2.529 + 1.977 * cos(a), s * 0.752, 0.366, 0.371, 0.217, oak)
      }
    }
    star(b, 0, 2.46, 0.811, 1.483, ivory)
  } else {
    b.cone(0, 1.316, 0, 2.39, 1.666, 2.61, rose)
    b.ring(0, 2.529, 0, 2.338, 0.161, milk, half)
    for (let i = 0; i < 3; i++)
      b.oval(0, 2.806 + i * 0.695, 0, 4.754 - i * 1.119, 1.827, 4.753 - i * 1.118, ivory)
    b.oval(0, 5.276, 0, 1.564, 1.797, 1.564, tomato)
    for (let i = 0; i < 6; i++) b.oval(0.463 * sin(i), 6, 0.463 * cos(i), 0.428, 0.299, 0.715, moss, 0, i)
  }
}

function studio(b, type) {
  if (type === 'drum') {
    b.disc(0, 1.712, 0, 4.693, 3.39, 4.693, tomato)
    for (const y of [0.179, 3.235]) b.disc(0, y, 0, 5.014, 0.358, 5.014, lemon)
    b.disc(0, 3.443, 0, 4.542, 0.131, 4.542, ivory)
    for (let i = 0; i < 12; i++) {
      const a = (TAU * i) / 12,
        t = a + TAU / 12
      b.line(
        2.384 * sin(a),
        i % 2 ? 0.23 : 3.16,
        2.384 * cos(a),
        2.384 * sin(t),
        i % 2 ? 3.16 : 0.23,
        2.384 * cos(t),
        0.087,
        ivory,
      )
    }
    for (const s of sides) {
      b.line(s * 2.042, 3.743, 1.846, -s * 1.318, 3.939, -0.976, 0.133, oak)
      b.oval(-s * 1.318, 3.939, -0.976, 0.764, 0.724, 0.733, blue)
    }
  } else if (type === 'easel') {
    for (const s of sides) b.line(s * 2.626, 0, 0.737, s * 0.534, 7.864, 0.14, 0.24, honey)
    b.line(0, 0, -1.354, 0, 6, 0.14, 0.283, oak)
    b.box(0, 2.404, 0.658, 6.349, 0.341, 1.317, oak, 0.084)
    b.box(0, 4.731, 0.681, 5.535, 4.374, 0.416, milk, 0.082)
    b.box(0, 4.738, 0.924, 5.158, 4.026, 0.171, ice)
    b.oval(1.162, 5.555, 1.07, 1.68, 1.68, 0.143, lemon)
    b.oval(-0.727, 3.64, 1.11, 3.673, 1.571, 0.183, teal, 0, 0, 0.124)
    b.oval(0.84, 3.221, 1.253, 3.429, 0.961, 0.129, 0x9ece43)
  } else {
    for (const x of [-4.3, 4.3]) b.disc(x, 3.21, 0, 0.32, 6.4, 0.32, honey)
    b.box(0, 1.465, 0, 9.537, 2.906, 3.818, teal, 0.171)
    b.box(0, 2.958, 0, 10.426, 0.39, 4.536, ivory, 0.13)
    for (let i = -4; i <= 4; i++) {
      const c = i % 2 ? tomato : ivory
      b.box(i * 1.124, 6.513, 0, 1.145, 0.318, 5.527, c, 0.081, 0.201)
      b.oval(i * 1.124, 5.846, 2.634, 1.142, 0.99, 0.386, c)
      b.oval(i * 0.991, 3.726, 0.589, 1.094, 1.16, 1.039, [tomato, lemon, 0x72be29][(i + 4) % 3])
    }
  }
}
export function toy(type) {
  const b = build(type)
  switch (type) {
    case 'train':
    case 'engine':
      train(b, type === 'engine')
      break
    case 'tower':
    case 'house':
      tower(b, type === 'house')
      break
    case 'rocket':
      rocket(b)
      break
    case 'clock':
      clock(b)
      break
    case 'globe':
      starMap(b)
      break
    case 'lemonTree':
    case 'pot':
      plants(b, type === 'lemonTree')
      break
    case 'cupcake':
    case 'cookie':
      pastry(b, type)
      break
    case 'stall':
    case 'drum':
    case 'easel':
      studio(b, type)
      break
    case 'presents':
    case 'blocks': {
      const gift = makePrize('snow')
      gift.scale.setScalar(2.83)
      b.group.add(gift)
      b.box(1.932, 0.766, 0.92, 1.788, 1.519, 1.799, honey, 0.174)
      star(b, 1.925, 0.757, 1.868, 0.606, milk)
      return b.group
    }
    default:
      return furniture(type, type === 'console' ? 8.9 : 9.7)
  }
  return b.finish()
}
