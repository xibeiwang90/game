import {
  T,
  build,
  add,
  bead,
  taper,
  gaze,
  star,
  down,
  cord,
  sides,
  sin,
  cos,
  PI,
  TAU,
  white,
  gold,
  night,
  mix,
  v,
} from './local-kit.js'

const red = 0xed3540,
  orange = 0xfe7133,
  coral = 0xff5344
const pearl = 0xffe8bb,
  pool = 0x14bdc8

function seashell(parent) {
  const b = build('Spiral shell')
  b.oval(0, 0, 0, 2.067, 1.794, 1.829, pool)
  b.oval(0, -0.092, -0.113, 2.083, 1.74, 1.762, 0x168cb4)
  b.oval(0, 0.018, 0.221, 1.892, 1.731, 1.784, 0xffbf52)
  b.oval(0, 0.028, 0.36, 1.639, 1.581, 1.692, 0xff9443)
  const swirl = []
  for (let i = 0; i <= 52; i++) {
    const t = i / 52,
      a = 3.89 * PI * t + 0.966,
      r = 0.821 - 0.77 * t
    swirl.push([r * cos(a), r * sin(a), 0.356 + Math.sqrt(0.757 - r * r)])
  }
  cord(b, swirl, 0.086, pearl, 60)
  bead(b, ...swirl.at(-1), 0.229, 0.229, 0.164, pearl)
  for (let j = 0; j < 16; j++) {
    const a = (j / 16) * TAU
    bead(b, 0.94 * cos(a), 0.842 * sin(a), 0.189, 0.206, 0.249, 0.263, 0x65e7d2, 0, 0, a)
  }
  star(b, 0.667, 0.612, 0.584, 0.318, 0xff4256)
  star(b, 0.667, 0.612, 0.652, 0.209, 0xffa429)
  bead(b, 0.667, 0.612, 0.716, 0.106, 0.106, 0.091, white)
  const shell = add(parent, b.finish(), -0.153, 0.447, -0.612)
  shell.scale.set(0.976, 0.886, 0.967)
  shell.rotation.y = -0.428
  return (t) => {
    shell.rotation.z = -0.15 + 0.067 * sin(t * 13.8)
    shell.rotation.x = -0.24 + 0.07 * sin(t * 8.3)
  }
}

function pincer(parent, s) {
  const b = build('Snapping claw')
  b.oval(-0.229, -0.073, -0.282, 0.878, 0.346, 0.413, orange, 0.234, -0.716, 0.243)
  b.oval(0.02, -0.004, 0.048, 0.799, 0.797, 0.811, red)
  b.oval(0.003, 0.088, 0.139, 0.757, 0.689, 0.837, coral)
  taper(b, [0.244, 0.128, 0.064], [-0.086, 0.52, 0.91], 0.584, 0.449, coral)
  taper(b, [0.117, 0.345, 0.573], [-0.219, 0.436, 1.062], 0.282, 0.292, pearl)
  for (const [x, y, z, r] of [
    [0.191, 0.277, 0.356, 0.126],
    [0.292, 0.193, 0.317, 0.075],
    [0.31, 0.12, 0.312, 0.057],
  ])
    bead(b, x, y, z, r, r, r, 0xffb389)
  const claw = add(parent, b.finish())
  claw.scale.x = s
  const jaw = build('Lower claw')
  taper(jaw, [0.184, 0.022, -0.058], [-0.171, -0.046, 0.742], 0.317, 0.342, orange)
  taper(jaw, [-0.045, -0.022, 0.431], [-0.224, 0.098, 0.864], 0.201, 0.209, pearl)
  const lower = add(claw, jaw.finish(), 0.016, -0.128, 0.203)
  return (t, k) => {
    const wave = t * 10.8 + s * 0.74
    claw.position.set(s * (1.501 + 0.131 * k), 0.158 + 0.081 * cos(wave) + 0.036 * k, 0.571 + 0.325 * k)
    claw.rotation.y = -s * mix(0.539, 0.729, k)
    claw.rotation.z = s * mix(0.149 + 0.167 * sin(wave), -0.115, k)
    claw.rotation.x = -0.273 + 0.183 * k + 0.083 * sin(wave)
    lower.rotation.x = mix(0.113 + 0.23 * sin(t * 16 + s), -0.443, k)
  }
}

export function crab() {
  const root = new T.Group(),
    b = build('Hermit crab')
  down(b, 0, 0, 0.184, 2.13, 1.087, 1.568, orange, pearl, -0.194, 0.14)
  b.oval(0, -0.037, 0.948, 0.538, 0.307, 0.146, 0x681531)
  b.oval(0, -0.11, 0.984, 0.356, 0.143, 0.12, 0xff7979)
  for (const s of sides) {
    b.oval(s * 0.686, 0.013, 0.751, 0.296, 0.142, 0.09, red, 0, 0.457 * s)
    bead(b, s * 0.728, 0.046, 0.793, 0.072, 0.054, 0.054, pearl)
    b.oval(s * 0.428, 0.349, 0.581, 0.252, 0.643, 0.274, coral, 0.361, 0, -0.277 * s)
    b.oval(s * 0.485, 0.666, 0.713, 0.592, 0.596, 0.529, red)
    b.oval(s * 0.485, 0.665, 0.799, 0.56, 0.53, 0.507, white)
    b.oval(s * 0.497, 0.864, 0.948, 0.587, 0.124, 0.143, red, 0, 0.133 * s, 0.291 * s)
    cord(
      b,
      [
        [s * 0.216, 0.371, 0.374],
        [s * 0.249, 0.719, 0.312],
        [s * 0.189, 0.939, 0.396],
        [s * 0.116, 1.006, 0.47],
      ],
      0.035,
      orange,
    )
    bead(b, s * 0.116, 1.006, 0.47, 0.133, 0.133, 0.143, gold)
    b.oval(s * 0.112, 0.055, 1.002, 0.149, 0.097, 0.051, white)
    b.oval(s * 1.012, 0.047, 0.189, 0.792, 0.398, 0.382, red, 0, -s * 0.39, s * 0.28)
  }
  const body = add(root, b.finish())
  const shell = seashell(body)
  const blink = gaze(body, 0.647, 1.007, 0.461, 0.363, 0x43a8b7, 0.093)
  const claws = sides.map((s) => pincer(body, s))
  const legs = []
  for (const s of sides)
    for (let i = 0; i < 3; i++) {
      const leg = build('Skittering feet')
      leg.oval(0.333, -0.012, 0.013, 0.947, 0.278, 0.291, coral, 0, 0, 0.154)
      leg.oval(0.711, 0.011, 0.013, 0.323, 0.333, 0.317, orange)
      taper(leg, [0.601, 0.067, 0.021], [0.988, -0.66, 0.047], 0.244, 0.234, orange)
      taper(leg, [0.877, -0.421, 0.03], [1.012, -0.695, 0.039], 0.133, 0.139, red)
      const g = add(body, leg.finish(), 0.697 * s, -0.118, 0.201 - 0.362 * i)
      g.scale.x = s
      legs.push({ g, i, s })
    }
  function pose(t, k) {
    body.position.y = 0.813 + 0.029 * cos(t * 22) - 0.069 * k
    body.rotation.x = -0.097
    body.scale.y = 0.945
    body.rotation.z = 0.043 * sin(t * 13.8) * (1 - k)
    shell(t)
    blink(t, k)
    for (const pinch of claws) pinch(t, k)
    for (const { g, i, s } of legs) {
      const a = t * 15.1 + 2.67 * i + s * 0.76
      g.rotation.y = s * ((i - 0.71) * 0.381 + 0.151 * sin(a))
      g.rotation.z = s * (0.043 + 0.189 * Math.max(0, cos(a)) + 0.064 * k)
    }
  }
  return { root, pose }
}

// The octopus arm is a live swept surface. Its pairs of suckers share the
// same moving frames as the skin, so they stay attached through the strike.
export function tentacle() {
  const root = new T.Group()
  root.name = 'Octopus arm'
  const cup = build('Suction cup')
  const section = [
    [0.72, -0.279],
    [0.998, -0.046],
    [0.918, 0.248],
    [0.812, 0.375],
    [0.679, 0.36],
    [0.597, 0.233],
    [0.378, 0.184],
    [0.327, 0.244],
    [0.198, 0.156],
    [0.01, 0.077],
  ]
  const profile = new T.LatheGeometry(
    section.map(([x, y]) => new T.Vector2(x, y)),
    14,
  )
  const tones = [
    0xd34c81, 0xfa6885, 0xffb693, 0xffdac1, 0xffc4b7, 0xb22358, 0x99214e, 0xed6b86, 0x96224d, 0xaa2858,
  ]
  const colors = Array.from({ length: profile.attributes.position.count }, (_, i) =>
    new T.Color(tones[i % tones.length]).toArray(),
  )
  profile.setAttribute('color', new T.Float32BufferAttribute(colors.flat(), 3))
  cup.shape(profile, 0xffffff, 0, 0, 0, 1, 1, 1, PI / 2)
  const piece = cup.finish(false).children[0]
  const length = 108,
    sides = 24,
    count = 23
  const suckers = new T.InstancedMesh(piece.geometry, piece.material, count * 2)
  suckers.frustumCulled = false
  suckers.instanceMatrix.setUsage(T.DynamicDrawUsage)
  root.add(suckers)
  const geo = new T.BufferGeometry()
  const p = new T.BufferAttribute(new Float32Array((length + 1) * sides * 3), 3).setUsage(T.DynamicDrawUsage)
  const c = new T.BufferAttribute(new Float32Array(p.array.length), 3)
  const indices = []
  const rose = new T.Color(0xff758c),
    violet = new T.Color(0x972fc3),
    light = new T.Color(0xbd52e1)
  const tone = new T.Color(),
    spots = new T.Color(0xffa0c6)
  for (let i = 0; i <= length; i++)
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j,
        b = i * sides + ((j + 1) % sides),
        u = i / length
      if (i < length) indices.push(a, b, a + sides, b, b + sides, a + sides)
      const angle = (j * TAU) / sides,
        edge = Math.cos(angle)
      const band = T.MathUtils.smoothstep(edge, 0.56, 0.74)
      const flecks = Math.max(0, cos(u * TAU * 10 - angle * 3.7) * sin(angle * 6 + u * 11))
      tone
        .copy(violet)
        .lerp(light, 0.69 + 0.23 * sin(u * 6))
        .lerp(spots, flecks ** 3 * 0.58)
        .lerp(rose, band)
      tone.multiplyScalar(0.862 + 0.139 * sin(angle - 0.384) + 0.114 * u)
      c.setXYZ(a, tone.r, tone.g, tone.b)
    }
  geo.setIndex(indices)
  geo.setAttribute('position', p)
  geo.setAttribute('color', c)
  const arm = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.427 }))
  arm.castShadow = true
  arm.frustumCulled = false
  root.add(arm)
  const knots = Array.from({ length: 14 }, () => v())
  const curve = new T.CatmullRomCurve3(knots)
  const path = Array.from({ length: length + 1 }, () => v())
  const x = v(),
    y = v(),
    up = v(0, 1, 0),
    d = v(),
    n = v(),
    across = v(),
    pt = v(),
    m = new T.Matrix4()
  const previous = v(),
    axis = v(),
    turn = new T.Quaternion(),
    uniform = v()
  function pose(t, k) {
    const f = 1 - k,
      wave = sin(t * 2.7) * f
    knots[0].set(-2.22 + 0.281 * wave, 9.72, -4.34)
    knots[1].set(-1.892 + 0.447 * wave, 7.21, -3.21)
    knots[2].set(-1.724 - 0.167 * wave, 5.286 - 0.324 * k, -2.816)
    for (let i = 3; i < knots.length; i++) {
      const q = (i - 3) / 10
      const a = -1.95 + q * (4.912 + k * 1.411) + 0.072 * wave
      const r = mix(2.69 + 0.181 * sin(t * 4 + q * 10), 2.166 - 0.614 * q, k)
      const lift = 3.108 * (1 - q) ** 1.44 + 0.941 * f * sin(q * PI * 1.47) ** 2
      const h = 0.191 + 0.578 * (1 - q) + lift + 0.086 * f * sin(8 * t + q * 13)
      knots[i].set(r * cos(a), h, r * sin(a))
    }
    for (let i = 0; i <= length; i++) curve.getPoint(i / length, path[i])
    let nCups = 0
    for (let i = length; i >= 0; i--) {
      const q = i / length,
        center = path[i]
      d.subVectors(path[Math.min(i + 1, length)], path[Math.max(0, i - 1)]).normalize()
      // Transport the frame back along the coil. Crossing the vertical
      // above the player won't twist the upper part of the arm.
      if (i === length) axis.crossVectors(up, d).normalize()
      else axis.applyQuaternion(turn.setFromUnitVectors(previous, d))
      previous.copy(d)
      const roll = 0.274 + 0.216 * sin(6 * q + t * 2.031)
      x.copy(axis).applyAxisAngle(d, roll)
      y.crossVectors(d, x)
      const tip = Math.sqrt(Math.min(1, (1 - q) * 17))
      const r = (1.029 - 0.414 * q - 0.342 * q * q) * (1 + 0.044 * sin(t * 5 - q * 28)) * tip
      for (let j = 0; j < sides; j++) {
        const a = (j * TAU) / sides
        pt.copy(center)
          .addScaledVector(x, cos(a) * r)
          .addScaledVector(y, sin(a) * r)
        p.setXYZ(i * sides + j, pt.x, pt.y, pt.z)
      }
      if (i >= 15 && i <= 103 && (i - 15) % 4 === 0) {
        for (const s of [-1, 1]) {
          const a = 0.428 * s
          n.copy(x).multiplyScalar(cos(a)).addScaledVector(y, sin(a))
          across.crossVectors(d, n).normalize()
          pt.copy(center).addScaledVector(n, 0.976 * r)
          const scale = r * 0.355
          m.makeBasis(across, d, n).scale(uniform.setScalar(scale)).setPosition(pt)
          suckers.setMatrixAt(nCups++, m)
        }
      }
    }
    suckers.instanceMatrix.needsUpdate = true
    p.needsUpdate = true
    geo.computeVertexNormals()
  }
  return { root, pose }
}
