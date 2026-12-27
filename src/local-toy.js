import {
  T,
  build,
  add,
  bead,
  gaze,
  star,
  cord,
  sides,
  gold,
  night,
  sky,
  white,
  PI,
  cos,
  sin,
} from './local-kit.js'

const paint = 0xee2437
const bright = 0xff4e36
const enamel = 0xa70e36
const trim = 0xffedbb
const brass = 0xffad18
const glass = 0x117398

function clockKey(parent) {
  const b = build('Brass winding key')
  b.cone(0, 0.112, 0, 0.077, 0.119, 0.298, brass)
  b.ring(0, 0.074, 0, 0.128, 0.036, gold, PI / 2)
  b.oval(0, 0.285, 0, 0.29, 0.3, 0.258, brass)
  for (const side of sides) {
    b.ring(side * 0.239, 0.338, 0, 0.204, 0.071, brass)
    b.ring(side * 0.239, 0.347, 0.025, 0.204, 0.055, gold)
    b.ring(side * 0.239, 0.363, 0.058, 0.204, 0.019, 0xffec8b)
  }
  bead(b, 0, 0.304, 0.112, 0.135, 0.133, 0.093, 0xffee94)
  return add(parent, b.finish(), 0, 1.151, -0.349)
}

function wheels(root) {
  const b = build('Whitewall wheel')
  b.disc(0, 0, 0, 0.849, 0.354, 0.849, night, 0, 0, PI / 2)
  for (const s of sides) {
    b.ring(s * 0.143, 0, 0, 0.334, 0.108, 0x262342, 0, PI / 2)
    b.ring(s * 0.212, 0, 0, 0.272, 0.054, trim, 0, PI / 2)
  }
  b.disc(0.224, 0, 0, 0.469, 0.091, 0.469, paint, 0, 0, PI / 2)
  b.oval(0.279, 0, 0, 0.09, 0.406, 0.406, gold)
  const hub = build('Wheel star')
  star(hub, 0, 0, 0, 0.137, white)
  add(b.group, hub.finish(false), 0.324, 0, 0).rotation.y = PI / 2
  const wheel = b.finish(),
    instances = []
  for (const s of sides)
    for (const end of sides) {
      const g = add(root, wheel.clone(), s * 1.243, 0.438, 0.88 * end)
      g.scale.x = s
      instances.push(g)
    }
  return (t, k) => {
    for (const g of instances) g.rotation.x = 21.7 * t + k * PI
  }
}

export function toy() {
  const root = new T.Group(),
    b = build('Cherry-red wind-up racer')
  const spin = wheels(root)
  b.box(0, -0.008, 0, 2.34, 0.438, 2.714, enamel, 0.205)
  b.box(0, 0.161, 0, 2.467, 0.546, 2.781, paint, 0.205)
  b.box(0, 0.201, 0.036, 2.493, 0.087, 2.792, trim, 0.043)
  b.box(0, 0.537, -0.204, 2.048, 0.985, 1.69, bright, 0.27)
  b.box(0, 0.641, -0.126, 2.087, 0.671, 1.573, glass, 0.191)
  b.box(0, 0.687, 0.59, 1.974, 0.793, 0.433, paint, 0.187, -0.1)
  b.box(0, 0.689, 0.704, 1.827, 0.653, 0.26, 0xfff3db, 0.113, -0.088)
  b.box(0, 1.016, -0.17, 2.182, 0.293, 1.868, paint, 0.144)
  b.box(0, 1.152, -0.141, 0.446, 0.095, 0.463, brass, 0.047)
  for (const s of sides) {
    b.box(s * 0.108, 1.169, -0.133, 0.107, 0.024, 1.569, trim, 0.011)
    b.box(1.046 * s, 0.665, -0.189, 0.077, 0.666, 0.088, bright, 0.035)
    b.box(1.061 * s, 0.747, 0.084, 0.051, 0.088, 0.294, sky, 0.024)
    b.box(1.049 * s, 0.154, 0.031, 0.149, 0.143, 0.413, brass, 0.062)
    b.oval(1.143 * s, 0.618, 0.557, 0.442, 0.291, 0.301, paint)
    b.oval(1.174 * s, 0.626, 0.673, 0.321, 0.191, 0.084, sky)
    for (const end of sides) {
      b.oval(1.181 * s, 0.264, 0.865 * end, 0.653, 0.674, 1.163, paint)
      b.oval(1.183 * s, 0.394, 0.851 * end, 0.564, 0.419, 1.083, bright)
    }
    b.disc(0.912 * s, 0.257, 1.323, 0.454, 0.189, 0.454, enamel, PI / 2)
    b.ring(0.912 * s, 0.257, 1.411, 0.192, 0.059, brass)
    b.oval(0.912 * s, 0.257, 1.429, 0.35, 0.341, 0.21, 0xffef91)
    bead(b, 0.879 * s, 0.297, 1.527, 0.126, 0.146, 0.048, white)
    b.oval(0.924 * s, 0.212, -1.346, 0.397, 0.211, 0.162, brass)
    b.oval(s * 0.469, 0.901, 0.849, 0.516, 0.102, 0.069, night, 0, 0, 0.281 * s)
    b.oval(s * 0.691, 0.551, 0.829, 0.205, 0.076, 0.041, 0xff8771)
    b.box(0.758 * s, -0.146, 1.431, 0.154, 0.236, 0.164, brass, 0.057)
    b.box(s * 0.124, 0.441, 1, 0.103, 0.018, 0.539, trim, 0.008)
  }
  b.box(0, -0.173, 1.343, 2.424, 0.143, 0.291, trim, 0.068)
  b.box(0, -0.153, -1.337, 2.296, 0.157, 0.219, trim, 0.073)
  b.box(0, 0.096, 1.43, 1.028, 0.326, 0.117, enamel, 0.058)
  cord(
    b,
    [
      [-0.389, 0.183, 1.491],
      [-0.246, 0.097, 1.49],
      [0, 0.073, 1.49],
      [0.246, 0.097, 1.49],
      [0.389, 0.183, 1.491],
    ],
    0.039,
    trim,
  )
  b.oval(0, 0.338, 1.402, 0.294, 0.182, 0.158, gold)
  const body = add(root, b.finish())
  const key = clockKey(body)
  const blink = gaze(body, 0.695, 0.842, 0.437, 0.342, 0x24a7db, 0.032)
  function pose(t, k) {
    const cycle = t * 23.616
    body.position.y = 0.484 + 0.026 * cos(cycle) - 0.048 * k
    body.rotation.z = 0.024 * sin(cycle * 0.518)
    body.rotation.x = 0.018 * sin(cycle) + 0.049 * k
    body.scale.z = 1 + 0.037 * k
    key.rotation.y = 1.5 * t + k * 3.61
    key.rotation.x = 0.084 * sin(cycle * 0.5) - k * 0.306
    spin(t, k)
    blink(t, k)
  }
  return { root, pose }
}
