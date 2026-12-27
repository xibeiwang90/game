import * as THREE from 'three'
import { forestWood } from './limbs.js'
import { clearance } from './barriers.js'

// Each prop is painted directly on its vertices. Copies share one geometry
// and a single material, including the grain, leaves and fabric.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const { sin, cos, PI } = Math,
  TAU = 2 * PI
const add = (p, x, y, z) => p.clone().add(V(x, y, z))
const tint = (a, b, t, k = 1) => new THREE.Color(a).lerp(new THREE.Color(b), t).multiplyScalar(k)
const red = 0xfe2a1b,
  cream = 0xfff6c7,
  gold = 0xffaf16
const colors = [0xf6273b, 0xffb800, 0x00c3c0, 0xfa4a70, 0x94dd16]

function sculpt(kind, forestScale) {
  const timber = forestScale ? forestWood(kind, forestScale) : null
  const curve = (part) => (t) => V(...part.path(t))
  const vertices = [],
    rgb = [],
    faces = []
  function grid(rows, cols, fn) {
    const stride = cols + 1
    for (let i = 0; i <= rows; i++)
      for (let j = 0; j <= cols; j++) {
        const [p, c] = fn(i / rows, j / cols, i, j)
        const col = c.isColor ? c : new THREE.Color(c)
        const n = vertices.length / 3
        vertices.push(p.x, p.y, p.z)
        rgb.push(col.r, col.g, col.b)
        if (i && j) faces.push(n - stride - 1, n - stride, n, n - stride - 1, n, n - 1)
      }
  }
  function frame(path, t) {
    const p = path(t)
    const dir = path(Math.min(1, t + 0.0001))
      .sub(path(Math.max(0, t - 0.0001)))
      .normalize()
    const b = dir
      .clone()
      .cross(Math.abs(dir.x) < 0.96 ? V(1) : V(0, 1))
      .normalize()
    const a = b.clone().cross(dir)
    return (angle, r, offset = 0) =>
      p
        .clone()
        .addScaledVector(a, r * cos(angle))
        .addScaledVector(b, r * sin(angle))
        .addScaledVector(dir, offset)
  }
  function rod(path, r0, r1, col, end = col, steps = 6, sides = 9) {
    let section
    grid(steps, sides, (t, u, i, j) => {
      if (!j) section = frame(path, t)
      return [section(u * TAU, r0 + (r1 - r0) * t), tint(col, end, t)]
    })
  }
  function oval(p, w, h, d, base, tip = base, tilt = 0, n = 10) {
    grid(6, n, (t, u) => {
      const b = PI * (t - 0.5),
        a = TAU * u
      const x = cos(a) * w * cos(b),
        y = h * sin(b)
      return [
        add(p, x * cos(tilt) - y * sin(tilt), y * cos(tilt) + x * sin(tilt), d * sin(a) * cos(b)),
        tint(base, tip, t * t),
      ]
    })
  }
  // Lobed cross-sections spiral gradually down each length of bark.
  function wood(path, radius, rows, grooves, base = 0x77301a, tip = 0xd57831) {
    let section
    grid(rows, grooves * 4, (t, u, i, j) => {
      if (!j) section = frame(path, t)
      const d = u * TAU,
        a = d + 0.17 * sin(6 * t + d) + 0.06 * cos(12 * t + 2 * d)
      const h = [-0.045, 0.014, 0.021, 0.015][j % 4]
      const r = radius(t) * (1 + h + 0.024 * sin(4 * d + 1.4 * t) + 0.01 * cos(9 * d + 5 * t))
      const lum = [0.63, 1.04, 1, 0.86][j % 4]
      const p = section(a, r)
      if (!i && path(0).y === 0) p.y = -0.02
      return [p, tint(base, tip, 0.52 + 0.25 * sin(d * 7 + 1.3) + 0.18 * sin(d * 3 + t * 6), lum)]
    })
  }
  function knot(path, radius, t, a, w, h) {
    // Raised, tapered eyes interrupt the long grain on the larger trunks.
    const rings = [
      [1, 0.951, 0x733019],
      [0.87, 1.053, 0x95451a],
      [0.7, 1.087, 0xe68d42],
      [0.54, 1.084, 0xb75920],
      [0.46, 1.089, 0x7f3116],
      [0.21, 1.105, 0x642611],
      [0, 1.092, 0x853819],
    ]
    grid(rings.length - 1, 15, (_, u, i) => {
      const [r, relief, color] = rings[i]
      const wave = sin(TAU * u)
      const b = t + h * r * wave
      const angle = a + w * r * cos(TAU * u) * (1 - 0.26 * wave) + 0.12 * wave * r
      return [frame(path, b)(angle, radius(b) * relief), color]
    })
  }
  // A rolled edge above the bark, with slightly skewed cream brush strokes.
  function band(path, radius, start, end, n = 6) {
    const cross = [
      [0, 0.88, 0.72],
      [0.06, 1, 1],
      [0.12, 1.01, 1.04],
      [0.45, 1.01, 1],
      [0.72, 1.01, 1],
      [0.89, 1.01, 1],
      [0.96, 1, 0.91],
      [1, 0.88, 0.68],
    ]
    for (let stripe = 0; stripe < n * 2; stripe++) {
      grid(cross.length - 1, 4, (_, u, i) => {
        const [v, r, light] = cross[i]
        const d = ((stripe + u) * PI) / n
        const t = start + (end - start) * (v + 0.035 * sin(2 * d))
        const a = d + 0.55 * v + 0.034 * sin(7 * v + d)
        return [frame(path, t)(a, radius(t) * r * 1.084), tint(stripe % 2 ? cream : red, 0xffffff, 0, light)]
      })
    }
  }
  function endgrain(path, size, warning = true) {
    const f = frame(path, 1)
    const face = (r, a, z = 0) => f(a, size * r * (1 + 0.015 * sin(3 * a) + 0.008 * cos(8 * a)), size * z)
    const lip = [
      [1.035, -0.051, 0x753117],
      [1.048, -0.01, 0xa34b22],
      [1.02, 0.036, 0xc75b27],
      [0.981, 0.051, 0x80341a],
      [0.835, 0.054, 0x80341a],
      [0.81, 0.071, 0xffb648],
      [0.755, 0.083, 0xffdd7a],
      [0.65, 0.084, 0xffc65e],
      [0.01, 0.084, 0xf89c3f],
      [0, 0.084, 0xf89c3f],
    ]
    grid(lip.length - 1, 48, (_, u, i) => {
      const [r, z, c] = lip[i]
      return [face(r, TAU * u, z), tint(c, 0xffb929, 0.05 * sin(TAU * u * 5))]
    })
    if (warning)
      for (let i = 0; i < 16; i++) {
        grid(2, 4, (t, u) => {
          const a = (TAU * (u + i)) / 16 + 0.126 * t + 0.025 * sin(i * 4 + u * 1.2)
          return [face(0.974 - t * 0.117, a, 0.063), i % 2 ? red : cream]
        })
      }
    // One continuous, slightly eccentric annual-ring spiral.
    grid(83, 1, (t, u) => {
      const a = t * TAU * 3.2 + 1.3
      const r = 0.026 + 0.689 * t + 0.012 * sin(4 * a) + 0.018 * cos(a * 2) + (0.051 - 0.019 * t) * (u - 0.5)
      return [add(face(r, a, 0.094), -0.031 * size, 0.027 * size, 0), u ? 0xb1571e : 0xe58929]
    })
    for (const [a, w] of [
      [0.32, 0.21],
      [2.09, 0.13],
      [3.8, 0.27],
      [5.15, 0.16],
    ]) {
      grid(3, 1, (t, u) => [
        face(0.788 - w * t, a + 0.06 * sin(t * 6) + 0.055 * u * (1 - t), 0.101),
        0xb86025,
      ])
    }
  }
  // The two folded halves of a leaf meet at a narrow, lighter vein.
  function leaf(p, dir, w, lift, tilt = 0, shade = 0) {
    const a = dir.clone().normalize()
    const side = V(0, 0, 1).cross(a).normalize().applyAxisAngle(a, tilt)
    const normal = a.clone().cross(side)
    const mid = [0x4dae25, 0x16954e, 0x71c81a][shade]
    const edge = [0xcbef39, 0x50d861, 0xe3f443][shade]
    for (const s of [-1, 1]) {
      grid(7, 3, (t, u, _, j) => {
        const k = [0, 0.055, 0.7, 1][j],
          m = sin(PI * t),
          h = w * m ** 0.72
        const point = p
          .clone()
          .addScaledVector(dir, t)
          .addScaledVector(side, s * k * h)
          .addScaledVector(normal, h * (0.32 - 0.43 * k * k))
        point.y += lift * m
        const col = t < 0.6 ? tint(0x0d5a34, mid, t / 0.6) : tint(mid, edge, (t - 0.6) / 0.4)
        if (j === 0) col.lerp(new THREE.Color(0xe7f55f), 0.5)
        return [point, col.multiplyScalar(s < 0 ? 0.89 : 1.05)]
      })
    }
  }
  function sprig(p, k, a = 0) {
    for (let j = -2; j <= 2; j++) {
      const angle = 1.35 + a + j * 0.72
      const length = k * (0.87 + 0.12 * cos(4 * j + a))
      leaf(
        p,
        V(length * cos(angle), length * sin(angle) * 0.93, length * (j % 2 ? 0.17 : -0.14)),
        k * 0.215,
        k * 0.16,
        j * 0.46,
        (j + 3) % 3,
      )
    }
  }
  function flower(p, r) {
    for (let i = 0; i < 5; i++) {
      const a = (TAU * i) / 5 + 0.14
      oval(
        add(p, r * 0.54 * cos(a), r * 0.54 * sin(a), 0),
        r * 0.54,
        r * 0.36,
        r * 0.23,
        0xec173d,
        0xff8963,
        a,
        7,
      )
    }
    oval(add(p, 0, 0, r * 0.24), r * 0.32, r * 0.32, r * 0.2, 0xff8400, 0xffef58, 0, 7)
  }
  function log() {
    const trunk = timber
      ? curve(timber.log)
      : (t) => V(0.024 * sin(t * 5), 0.498 + 0.009 * sin(t * 7), -1.365 + 2.705 * t)
    const radius = timber?.log.radius ?? ((t) => 0.463 + 0.012 * cos(8 * t) + 0.009 * sin(13 * t))
    wood(trunk, radius, 16, 15)
    knot(trunk, radius, 0.53, 2.57, 0.23, 0.113)
    band(trunk, radius, 0.105, 0.24)
    band(trunk, radius, 0.795, 0.941)
    endgrain(trunk, radius(1))
    // The back cut is unpainted.
    endgrain((t) => trunk(1 - t), radius(0), false)
    const stub = timber ? curve(timber.stub) : (t) => V(0.17 + 0.34 * t, 0.69 + 0.35 * t, -0.44 + 0.18 * t)
    wood(stub, timber?.stub.radius ?? ((t) => 0.149 - 0.055 * t), 5, 7)
    endgrain(stub, 0.096, false)
    const bud = timber
      ? (t) => V(-0.27 - 0.18 * t, 0.68 + 0.09 * t, 0.65 * forestScale + 0.09 * t)
      : (t) => V(-0.195 - 0.13 * t, 0.86 + 0.15 * t, 0.53 + 0.09 * t)
    rod(bud, 0.056, 0.025, 0x72351a, 0x8a5513)
    leaf(bud(1), V(-0.385, 0.121, 0.11), 0.092, 0.09, -0.32, 0)
    leaf(bud(1), V(0.201, 0.18, 0.04), 0.084, 0.055, 0.44, 2)
    leaf(bud(1), V(-0.048, 0.235, -0.06), 0.075, 0.043, -0.53, 1)
  }
  function gate() {
    const trunk = timber
      ? curve(timber.trunk)
      : (t) => V(0.22 - 0.4 * sin(t * 5.3) + 0.1 * t, 3.73 * t, -1.57 - 0.13 * sin(t * 3))
    const girth = timber?.trunk.radius ?? ((t) => 0.378 - 0.17 * t + 0.18 * Math.exp(-14 * t))
    wood(trunk, girth, 19, 13)
    knot(trunk, girth, 0.372, -1.72, 0.32, 0.085)
    knot(trunk, girth, 0.632, -2.72, 0.29, 0.056)
    // The follow camera can look down into the upper cuts on the way out.
    if (timber) endgrain(trunk, girth(1), false)
    for (const s of [-1, 1]) {
      const i = s < 0 ? 0 : 1
      const root = timber
        ? curve(timber.roots[i])
        : (t) => V(0.1 + s * (0.12 + 0.59 * t), 0.4 * (1 - t) ** 2, -1.55 + 0.29 * t)
      wood(root, timber?.roots[i].radius ?? ((t) => 0.215 * (1 - t) + 0.044), 5, 7)
      const b = timber
        ? curve(timber.forks[i])
        : (t) => trunk(0.67).add(V((s * 0.91 - 0.27) * t, 0.94 * t + 0.25 * t * t, 0.19 * sin(PI * t)))
      wood(b, timber?.forks[i].radius ?? ((t) => 0.21 - 0.12 * t), 7, 7)
      if (timber) endgrain(b, timber.forks[i].radius(1), false)
    }
    // Build the suspended branch as its own range so the visual clearance
    // matches the game rule, regardless of relief on the wood and wraps.
    const anchor = vertices.length
    let lift = 0
    const branch = timber
      ? curve(timber.gate)
      : (t) => V(0.47 * (1 - t) ** 3 - 0.074 * sin(t * 4.3), 2.94 + lift + 0.065 * cos(6.5 * t), -1.86 + 2.54 * t)
    const radius = timber?.gate.radius ?? ((t) => 0.326 - 0.056 * t + 0.013 * cos(6 * t))
    wood(branch, radius, 17, 13)
    band(branch, radius, 0.306, 0.48, 5)
    band(branch, radius, 0.72, 0.942, 5)
    endgrain(branch, radius(1))
    if (!timber) {
      let bottom = Infinity
      for (let i = anchor + 1; i < vertices.length; i += 3) bottom = Math.min(bottom, vertices[i])
      lift = clearance - bottom
      for (let i = anchor + 1; i < vertices.length; i += 3) vertices[i] += lift
    }
    const foliage = (x, y, z) => (timber ? V(x, y + 0.24, z * forestScale) : V(x, y + lift, z))
    // A broad canopy stays behind the route, leaving the tunnel open.
    for (const [x, y, z, r, a] of [
      [0.36, 3.78, -1.63, 1.17, -0.31],
      [-0.47, 3.68, -1.53, 1.08, 0.38],
      [1.06, 3.65, -1.46, 0.63, 0.25],
      [0.15, 3.56, -1.21, 0.91, -0.52],
      [-0.62, 3.55, -1.19, 0.8, 0.62],
      [-0.4, 3.36, -0.56, 0.52, 0.69],
      [0.31, 3.24, 0.05, 0.52, -0.68],
      [-0.06, 3.29, 0.37, 0.45, 0.4],
    ]) {
      const base = foliage(x, y, z)
      const joint = z < -1 ? trunk(0.829) : branch(timber ? (z + 1.65) / 2.33 : (z + 1.86) / 2.54)
      rod((t) => joint.clone().lerp(base, t), r * 0.15, r * 0.083, 0x813413, 0xac6522, 3, 7)
      sprig(base, r, a)
    }
    for (const [x, y, z] of [
      [-0.95, 3.6, -1.2],
      [0.91, 3.76, -1.17],
    ]) {
      if (timber) {
        const from = curve(timber.forks[x < 0 ? 0 : 1])(0.66)
        const tip = foliage(x, y, z)
        rod(
          (t) =>
            from
              .clone()
              .lerp(tip, t)
              .add(V(0, 0.06 * sin(PI * t), 0)),
          0.087,
          0.034,
          0x77351f,
          0xa36221,
          5,
          7,
        )
        sprig(tip, 0.41, x * -0.19)
      }
      for (const s of [-1, 1]) {
        const p = foliage(x + s * 0.115, y - 0.37 + s * 0.045, z + 0.09)
        rod((t) => foliage(x, y, z).lerp(p, t), 0.026, 0.017, 0x67501b, 0x9c7c23, 3, 5)
        oval(p, 0.144, 0.189, 0.138, 0xf13c05, 0xffda1e, s * 0.34)
      }
    }
    flower(foliage(-0.49, 3.57, timber ? -0.525 : -0.24), 0.17)
    flower(foliage(0.23, 3.49, timber ? 0.087 : 0.32), 0.13)
    sprig(V(-0.31, 0.01, -1.31 * (forestScale || 1)), 0.43, 0.37)
    sprig(V(0.44, 0.01, -1.28 * (forestScale || 1)), 0.38, -0.3)
  }
  function finish() {
    // The bowed cloth catches the light even from a side-on camera.
    const cloth = (t, u) =>
      V(
        -0.59 * sin(PI * t) + 0.073 * sin(12 * t + u * 3),
        4.31 + 0.72 * u - 0.31 * sin(t * PI),
        -1.68 + 3.36 * t,
      )
    for (let i = 0; i < 14; i++)
      for (let j = 0; j < 3; j++) {
        grid(2, 2, (t, u) => [cloth((t + i) / 14, (u + j) / 3), (i + j) % 2 ? 0x232033 : 0xfffbe9])
      }
    for (const edge of [0, 1]) rod((t) => cloth(t, edge), 0.041, 0.041, gold, cream, 26, 7)
    const cord = (t) => add(cloth(t, 0), 0, -0.04 - 0.04 * sin(t * PI), 0)
    rod(cord, 0.017, 0.017, cream, cream, 21, 5)
    for (let i = 0; i < 10; i++) {
      grid(3, 2, (t, u) => [
        add(cord((i + 0.5 + (u - 0.5) * (1 - t) * 0.89) / 10), 0.066 * sin(i + PI * t), -0.32 * t, 0.072 * t),
        colors[i % colors.length],
      ])
    }
    for (const s of [-1, 1]) {
      const post = (t) => V(0.1 * t * t, 5.28 * t, s * 1.68)
      wood(post, (t) => 0.117 + 0.044 * (1 - t), 15, 9, 0x8c421b, 0xf5a539)
      oval(post(1), 0.172, 0.192, 0.172, 0xdc5800, 0xffdf2a)
      for (const h of [0.064, 0.227, 0.746, 0.972]) {
        const at = post(h)
        for (let i = -1; i <= 1; i++) {
          oval(
            add(at, 0, i * 0.059, 0),
            0.199 - 0.036 * h,
            0.056,
            0.199 - 0.036 * h,
            i === 0 ? 0xe73318 : 0xea8b20,
            i === 0 ? red : cream,
            0,
            12,
          )
        }
      }
      sprig(add(post(0), 0, 0.03, 0), 0.55, s * 0.33)
      flower(add(post(0), s * 0.15, 0.264, 0.21), 0.137)
      // A pair of waving chequered flags, readable head-on and in profile.
      const flag = (t, u) =>
        add(post(0.969), s * t * 1.07, 0.145 * sin(5 * t) - 0.64 * u + 0.095 * t, 0.19 * sin(7 * t + u))
      for (let i = 0; i < 5; i++)
        for (let j = 0; j < 3; j++) {
          grid(3, 2, (t, u) => [flag((i + t) / 5, (j + u) / 3), (i + j) % 2 ? 0xffffe7 : 0x221d2c])
        }
      for (const edge of [0, 1]) rod((t) => flag(t, edge), 0.024, 0.024, red, red, 16, 6)
      sprig(add(post(0.785), 0, 0, 0.03), 0.47, -s * 0.4)
      flower(add(post(0.781), s * 0.1, 0.04, 0.22), 0.17)
    }
  }

  ;({ log, gate, finish })[kind]()
  const geo = new THREE.BufferGeometry()
  geo.name = kind
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geo.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3))
  geo.setIndex(faces)
  geo.computeVertexNormals()
  // view.js applies scale.z uniformly to props. Counter that scale on this
  // already metre-sized geometry (and its normals), retaining round timber.
  if (timber) geo.scale(1, 1, 1 / forestScale)
  geo.computeBoundingBox()
  geo.computeBoundingSphere()
  return geo
}

export function createProps(forest = false) {
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.7 })
  paint.name = 'Cinnamon wood and painted linen'
  function factory(kind) {
    const shapes = new Map()
    return (obstacle) => {
      const scale = forest && kind !== 'finish' ? (obstacle?.scale ?? 1) : 0
      if (!shapes.has(scale)) shapes.set(scale, sculpt(kind, scale))
      const group = new THREE.Group()
      const model = new THREE.Mesh(shapes.get(scale), paint)
      group.name = model.name = kind
      group.castShadow = group.receiveShadow = model.castShadow = model.receiveShadow = true
      group.add(model)
      return group
    }
  }
  return { log: factory('log'), gate: factory('gate'), finish: factory('finish') }
}
