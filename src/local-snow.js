import {
  T,
  build,
  add,
  bead,
  tuft,
  taper,
  gaze,
  down,
  cord,
  sides,
  sin,
  cos,
  PI,
  ice,
  snow,
  sky,
  coat,
  night,
  rose,
  white,
  gold,
  mix,
} from './local-kit.js'

const blue = 0x4970b9,
  scarf = 0xe02d51

function foxMask(body) {
  const b = build('Arctic fox')
  down(b, 0, 0, 0, 1.99, 1.18, 1.34, ice, snow, 0.1, 0.29)
  const ears = []
  for (const s of sides) {
    // The outer and inner triangles move together at the base of each ear.
    const e = build('Ear')
    tuft(e, 0, 0.241, 0, 0.742, 1.108, 0.432, blue)
    tuft(e, 0, 0.166, 0.014, 0.729, 0.879, 0.475, snow)
    tuft(e, 0, 0.227, 0.149, 0.511, 0.678, 0.287, 0xff8891)
    tuft(e, 0.052 * s, 0.164, 0.227, 0.289, 0.434, 0.143, 0xffc0bc)
    const ear = add(b.group, e.finish(), 0.69 * s, 0.298, -0.175)
    ears.push({ ear, s })
    for (let i = 0; i < 3; i++) {
      const y = 0.144 - i * 0.196,
        x = 0.706 + i * 0.014
      taper(
        b,
        [s * (x - 0.318), y - 0.119, 0.095],
        [s * (1.32 - 0.066 * i), y + 0.157, 0.041],
        0.368,
        0.567,
        i === 0 ? ice : snow,
      )
    }
    b.oval(s * 0.512, -0.134, 0.332, 0.934, 0.506, 0.572, snow, 0, s * 0.26)
    b.oval(s * 0.637, -0.116, 0.599, 0.225, 0.084, 0.067, rose, 0, s * 0.316)
    b.oval(s * 0.391, 0.245, 0.581, 0.371, 0.101, 0.111, blue, 0, s * 0.255, s * 0.337)
    tuft(b, 0.212 * s, 0.485, 0.052, 0.324, 0.503, 0.357, snow, -0.378, 0, -s * 0.603)
    b.oval(s * 0.137, -0.123, 0.627, 0.408, 0.257, 0.349, snow)
    cord(
      b,
      [
        [0, -0.145, 0.804],
        [s * 0.054, -0.193, 0.786],
        [s * 0.167, -0.21, 0.768],
        [s * 0.214, -0.17, 0.773],
      ],
      0.019,
      night,
    )
    tuft(b, s * 0.134, -0.221, 0.746, 0.072, 0.147, 0.094, white, PI)
  }
  b.oval(0, -0.071, 0.801, 0.237, 0.16, 0.167, night)
  bead(b, -0.04, -0.04, 0.878, 0.071, 0.033, 0.032, ice)
  const head = add(body, b.finish(), 0, 0.418, 0.915)
  const blink = gaze(head, 0.055, 0.623, 0.386, 0.269, sky, 0.326)
  return (t, k) => {
    head.rotation.x = -0.09 + 0.089 * k + 0.032 * sin(t * 12)
    head.rotation.z = 0.04 * cos(t * 7.5)
    blink(t, k)
    for (const { ear, s } of ears) {
      ear.rotation.z = -s * (0.364 + k * 0.591 + 0.052 * sin(t * 14 + s))
      ear.rotation.x = -0.192 - 0.481 * k + 0.114 * sin(t * 13 + s)
    }
  }
}

function plumeTail(body) {
  const b = build('Brush')
  b.oval(0, 0.203, -0.298, 0.541, 0.542, 0.992, ice, -0.428)
  tuft(b, 0, 0.637, -0.969, 1.172, 2.033, 0.999, coat, -0.91)
  tuft(b, 0, 0.761, -1.039, 1.123, 1.984, 0.978, ice, -0.881)
  tuft(b, 0, 1.099, -1.434, 0.998, 1.487, 0.946, snow, -0.743)
  for (const s of sides) tuft(b, s * 0.313, 0.975, -1.34, 0.416, 1.122, 0.48, snow, -0.872, 0, -s * 0.321)
  const g = add(body, b.finish(), 0, -0.071, -0.863)
  return (t, k) => {
    g.rotation.y = 1.086 + 0.29 * sin(t * 6.3) - k * 0.172
    g.rotation.x = -0.315 + 0.14 * sin(t * 11.32) - 0.203 * k
  }
}

function foxPaws(body) {
  const legs = []
  for (const s of sides)
    for (const front of [true, false]) {
      const b = build('Snowshoe')
      b.oval(0, -0.142, 0, front ? 0.41 : 0.596, 0.646, 0.641, front ? ice : coat)
      b.oval(0, -0.453, -0.022, 0.349, 0.577, 0.384, ice, -0.168)
      b.oval(0, -0.611, 0.101, 0.477, 0.34, 0.526, snow)
      for (let j = -1; j <= 1; j++) bead(b, j * 0.136, -0.61, 0.29, 0.19, 0.217, 0.235, snow)
      const g = add(body, b.finish(), s * 0.428, -0.054, front ? 0.603 : -0.651)
      legs.push({ front, s, g })
    }
  return (t, k) => {
    for (const { front, s, g } of legs) {
      const sign = front ? 1 : -1
      const step = t * 15.4 + s * 0.67 + (front ? 0 : PI)
      g.rotation.x = mix(0.67 * sin(step), -sign * 1.085, k)
      g.rotation.z = s * (0.093 + 0.564 * k)
      g.position.y = -0.011 + 0.132 * Math.max(0, cos(step)) * (1 - k) - 0.128 * k
      g.position.x = s * (0.428 + (front ? 0.414 : 0.15) * k)
    }
  }
}

export function fox() {
  const root = new T.Group(),
    b = build('Snow fox in a red scarf')
  down(b, 0, 0, -0.061, 1.404, 1.021, 2.549, ice, snow, -0.21)
  b.oval(0, 0.049, 0.677, 1.449, 0.756, 0.977, scarf)
  b.oval(0, -0.086, 0.78, 1.415, 0.338, 0.967, 0xb21943)
  b.oval(0, -0.162, 1.255, 0.262, 0.286, 0.218, gold)
  b.ring(0, -0.185, 1.269, 0.119, 0.025, 0xffe47e, PI / 2)
  bead(b, 0, -0.214, 1.355, 0.075, 0.073, 0.041, night)
  for (const s of sides) tuft(b, 0.388 * s, -0.159, 0.297, 0.412, 0.799, 0.658, snow, 0, 0, -s * 0.942)
  const ribbon = build('Scarf tails')
  for (let j = 0; j < 2; j++) {
    const c = j === 0 ? scarf : 0xf64953
    const y = 0.345 * j,
      a = 0.22 - 0.361 * j
    ribbon.oval(0.575, y, -0.441, 1.55, 0.246, 0.503, c, 0, 0.57, a)
    ribbon.oval(1.031, y + a * 0.457, -0.733, 0.134, 0.189, 0.38, snow, 0, 0.57, a)
  }
  const g = add(b.group, ribbon.finish(), 0.582, 0.08, 0.457)
  const body = add(root, b.finish())
  const face = foxMask(body),
    tail = plumeTail(body),
    paws = foxPaws(body)
  function pose(t, k) {
    body.position.y = 0.818 + 0.067 * sin(t * 15.4) * (1 - k) - 0.008 * k
    body.rotation.x = 0.043 * sin(t * 15.4 - 1.03) - 0.086 * k
    body.scale.y = 0.941
    g.rotation.z = 0.213 * sin(t * 12.8) + 0.195 * k
    face(t, k)
    tail(t, k)
    paws(t, k)
  }
  return { root, pose }
}

function owlPlumage(body, s) {
  const b = build('Shoulder'),
    f = build('Flight feathers')
  // Curved trailing edge made of individual primary and secondary feathers.
  b.oval(0.895, 0.031, 0, 2.496, 0.57, 1.59, ice, 0, 0.084, 0.02)
  b.oval(0.768, 0.151, 0.167, 2.39, 0.47, 1.464, snow, 0, 0.044, 0.063)
  for (let j = 0; j < 5; j++) {
    const x = 0.19 + j * 0.357
    taper(b, [x, 0.021, 0.748], [x + 0.376, -0.103, -1.304 - 0.042 * j], 0.653, 0.292, snow)
    bead(b, x + 0.031, 0.322, 0.192, 0.213, 0.074, 0.275, coat)
    bead(b, x + 0.211, 0.169, -0.348, 0.146, 0.079, 0.248, blue)
  }
  f.oval(0.676, 0.081, 0.243, 2.044, 0.381, 1.043, ice, 0, 0.256)
  for (let j = 0; j < 7; j++) {
    const a = j / 6
    const x = 0.299 + a * 0.615,
      z = -0.438 + 0.994 * a
    const X = 0.498 + a * 1.928,
      Z = -1.689 + 0.527 * a + 0.81 * a * a
    taper(f, [x - 0.27, 0.063, z + 0.124], [X, 0, Z], 0.583, 0.286, 0x739aca)
    taper(f, [x - 0.338, 0.144, z + 0.228], [X * 0.936, 0.097, Z * 0.915], 0.568, 0.274, snow)
    const m = mix(x, X, 0.52),
      n = mix(z, Z, 0.52)
    bead(f, m, 0.216, n, 0.216, 0.073, 0.201, blue)
    bead(f, m - 0.119, 0.188, n + 0.188, 0.15, 0.081, 0.217, coat)
  }
  const shoulder = add(body, b.finish(), s * 0.674, 0.341, -0.072)
  shoulder.scale.x = s
  const fan = add(shoulder, f.finish(), 1.737, 0.016, 0.051)
  return (t, k) => {
    const beat = sin(t * 7.94)
    shoulder.rotation.z = s * mix(0.127 + 0.31 * beat, 0.064 + 0.082 * beat, k)
    shoulder.rotation.y = s * mix(0.099, -0.114, k)
    fan.rotation.z = mix(-0.14 + 0.272 * sin(t * 7.94 - 0.922), -0.139, k)
    fan.rotation.y = mix(0.154 + 0.107 * beat, -0.016, k)
  }
}

export function owl() {
  const root = new T.Group(),
    b = build('Snowy owl')
  down(b, 0, 0, -0.054, 2.032, 1.897, 2.915, 0x9ec4e5, snow, 0.61)
  for (let i = -2; i <= 2; i++) {
    taper(b, [i * 0.107, 0.299, -0.721], [i * 0.537, 0.193, -2.518 + Math.abs(i) * 0.165], 0.61, 0.32, ice)
    for (let j = 0; j < 2; j++) {
      const x = i * 0.316 + (j ? 0.118 : 0)
      const y = -0.232 - j * 0.236
      const z = 1.407 - 0.7 * x * x - 0.61 * y * y
      b.oval(x, y, z, 0.215, 0.103, 0.135, coat, 0.25, 0, x * 0.52)
    }
  }
  const body = add(root, b.finish())
  const face = build('Moon face')
  down(face, 0, 0, 0, 2.453, 1.779, 1.697, ice, snow, 0.333)
  for (const s of sides) {
    face.oval(s * 0.486, -0.021, 0.572, 1.211, 1.309, 0.551, coat, 0, 0.352 * s)
    face.oval(s * 0.469, -0.038, 0.641, 1.157, 1.282, 0.558, snow, 0, 0.352 * s)
    for (let j = 0; j < 3; j++) {
      tuft(
        face,
        s * (0.129 + j * 0.186),
        0.713 - j * 0.041,
        0.376,
        0.158,
        0.231,
        0.093,
        blue,
        -0.862,
        0,
        -s * 0.213,
      )
      tuft(
        face,
        s * (0.897 + j * 0.04),
        0.018 - 0.183 * j,
        0.327,
        0.341,
        0.731,
        0.389,
        snow,
        0.19,
        0,
        -s * 1.196,
      )
    }
    face.oval(s * 0.501, 0.278, 0.909, 0.895, 0.172, 0.219, night, 0, 0.284 * s, s * 0.374)
    face.oval(s * 0.521, 0.392, 0.846, 1.142, 0.279, 0.33, snow, 0, s * 0.236, s * 0.364)
  }
  face.oval(0, -0.194, 1.002, 0.324, 0.302, 0.338, gold)
  taper(face, [0, -0.153, 1.024], [0, -0.519, 1.101], 0.252, 0.31, 0x302042)
  const head = add(body, face.finish(), 0, 0.672, 0.745)
  const blink = gaze(head, -0.03, 0.901, 0.446, 0.609, 0xffb913, 0.232)
  const wings = sides.map((s) => owlPlumage(body, s))
  const feet = sides.map((s) => {
    const f = build('Talons')
    f.oval(0, -0.134, 0, 0.601, 0.739, 0.734, snow, 0.164)
    f.oval(0, -0.33, 0.196, 0.548, 0.379, 0.437, 0xf59d25)
    for (let i = -1; i <= 1; i++) {
      f.oval(0.189 * i, -0.356, 0.312, 0.222, 0.218, 0.478, gold, -0.16, i * 0.214)
      taper(f, [0.206 * i, -0.316, 0.494], [0.244 * i, -0.656, 0.614], 0.144, 0.19, night)
    }
    return add(body, f.finish(), s * 0.462, -0.55, 0.332)
  })
  function pose(t, k) {
    body.position.y = 1.185 + 0.054 * sin(t * 7.94 + PI / 2)
    body.rotation.x = 0.018 * sin(t * 7.94) + 0.119 * k
    head.rotation.x = -0.11 - 0.167 * k
    head.rotation.z = 0.063 * sin(t * 3.5) * (1 - k)
    blink(t, k)
    for (const flap of wings) flap(t, k)
    for (let i = 0; i < feet.length; i++) {
      feet[i].rotation.x = mix(0.69, -0.717, k) + 0.089 * cos(t * 9 + i)
      feet[i].position.y = mix(-0.236, -0.55, k)
      feet[i].position.z = 0.262 + k * 0.662
      feet[i].position.x = sides[i] * (0.45 + 0.185 * k)
    }
  }
  return { root, pose }
}
