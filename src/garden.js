import * as THREE from 'three'

// All the surfaces of a plant share one indexed, vertex-painted mesh.
const pi = Math.PI,
  tau = 2 * pi
const { sin, cos } = Math
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const up = V(0, 1, 0)
const at = (p, dir, n) => p.clone().addScaledVector(dir, n)
const radial = (a) => V(cos(a), 0, sin(a))
const tint = (a, b, t, light = 1) => new THREE.Color(a).lerp(new THREE.Color(b), t).multiplyScalar(light)
const phase = (i, n) => (tau * i) / n

function painter(variant) {
  const positions = [],
    colors = [],
    indices = []
  let seed = 1789 + 4957 * variant
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const vertex = (p, c) => {
    positions.push(p.x, p.y, p.z)
    colors.push(c.r, c.g, c.b)
    return positions.length / 3 - 1
  }
  function quad(a, b, c, d, reverse = false) {
    if (reverse) indices.push(a, d, b, b, d, c)
    else indices.push(a, b, d, b, c, d)
  }
  function link(prev, row) {
    if (!prev) return
    for (let j = 0; j < row.length; j++) {
      const k = (j + 1) % row.length
      quad(prev[j], row[j], row[k], prev[k])
    }
  }

  // Curved stem, with stable rings even on a nearly vertical centreline.
  function tube(path, count, sides, radius, color) {
    let prev
    for (let i = 0; i <= count; i++) {
      const t = i / count,
        p = path(t),
        r = radius(t)
      const dir = path(t + 0.001)
        .sub(path(t - 0.001))
        .normalize()
      const axis = Math.abs(dir.x) < 0.9 ? V(1) : V(0, 0, 1)
      const b = axis.cross(dir).normalize()
      const a = dir.clone().cross(b)
      const row = []
      for (let j = 0; j < sides; j++) {
        const angle = phase(j, sides)
        row.push(vertex(at(p, a, r * cos(angle)).addScaledVector(b, r * sin(angle)), color(t)))
      }
      link(prev, row)
      prev = row
    }
  }

  // Spheroids for fruit, flower buds and pollen.
  function bead(p, radius, base, top, sides = 7, height = 1) {
    const rows = Math.ceil(sides * 0.6)
    let prev
    for (let i = 0; i <= rows; i++) {
      const t = i / rows,
        angle = pi * (t - 0.5)
      const center = at(p, up, height * radius * sin(angle))
      const row = []
      for (let j = 0; j < sides; j++) {
        const v = at(center, radial(phase(j, sides)), radius * Math.max(0.01, cos(angle)))
        row.push(vertex(v, tint(base, top, t * t)))
      }
      link(prev, row)
      prev = row
    }
  }

  // A blade follows a swept, rolled arch. Each half has its own normals
  // at the midrib, and irregular clefts between the individual lobes.
  function blade(base, a, length, rise, arch, halfWidth, roll, palette, n, palm = false) {
    const dir = radial(a),
      side = radial(a + pi / 2)
    const sway = length * (rand() - 0.5) * 0.32
    const twist = (rand() - 0.5) * 0.62
    const tone = 0.88 + 0.18 * rand()
    const [bottom, middle, tip] = palette
    function point(t, w, shade) {
      const wave = sin(pi * t),
        lift = 4 * t * (1 - t)
      const sp = palm ? 0.64 : 0.72
      const width = halfWidth * (0.012 + Math.max(0, wave) ** sp * (1.17 - 0.34 * t))
      const center = at(base, dir, length * t).addScaledVector(side, sway * lift)
      center.y += rise * t + arch * lift
      const normal = V()
        .crossVectors(
          side,
          dir
            .clone()
            .multiplyScalar(length)
            .addScaledVector(up, rise + arch * (4 - 8 * t)),
        )
        .normalize()
      const theta = roll + twist * (t - 0.5)
      const fold = -Math.abs(w) * (0.2 + 0.17 * w * w) + 0.055 * sin(10 * t + w) * w * w
      center.addScaledVector(side, width * (w * cos(theta) - fold * sin(theta)))
      center.addScaledVector(normal, width * (w * sin(theta) + fold * cos(theta)))
      const c = t < 0.55 ? tint(bottom, middle, t / 0.55) : tint(middle, tip, (t - 0.55) / 0.45)
      return vertex(center, c.multiplyScalar(shade * tone * (0.63 + 0.37 * Math.min(t * 3, 1))))
    }
    for (const s of [-1, 1]) {
      const reverse = s < 0
      let prev, oldT
      for (let i = 0; i <= n; i++) {
        const t = (i + (i > 0 && i < n ? 0.18 * (rand() - 0.5) : 0)) / n
        const cut =
          i === n || i === 0
            ? 0.44
            : palm
              ? 0.21 + 0.29 * rand()
              : rand() < 0.48
                ? 0.92
                : 0.38 + 0.34 * rand()
        const spine = point(t, 0, 1.58)
        const valley = point(t, s * 0.07, 0.91)
        const inner = point(t, s * cut, 1)
        if (prev) {
          const delta = t - oldT
          const lobe = (u, weight) => {
            const v = oldT + delta * u
            return point(v + sin(pi * v) * (palm ? 0.071 : 0.055), s * weight, 1.08 + 0.1 * rand())
          }
          const near = lobe(0.1, 0.92),
            rim = lobe(0.52, 1),
            far = lobe(0.94, 0.95)
          quad(prev.spine, prev.valley, valley, spine, reverse)
          quad(prev.valley, prev.inner, inner, valley, reverse)
          quad(prev.inner, near, rim, inner, reverse)
          indices.push(...(reverse ? [inner, far, rim] : [inner, rim, far]))
        }
        prev = { spine, valley, inner }
        oldT = t
      }
    }
  }

  // Each successive growth ring leaves a light raised lip and a shaded seam.
  function palm() {
    const lean = [0.91, -0.85, 0.65, -1.03][variant]
    const h = [4.72, 4.62, 4.82, 4.68][variant]
    const bend = (t) =>
      V(
        (lean * (1 - cos(t * pi * 0.76))) / 1.73,
        h * t - 0.1,
        (variant % 2 ? -1 : 1) * 0.28 * sin(t * pi * 0.87),
      )
    const sides = 13,
      levels = 16
    const rings = [
      [0, 1, 0.52],
      [0.11, 1, 0.85],
      [0.79, 1.035, 1],
      [0.9, 1.09, 1.22],
    ]
    let prev
    for (let i = 0; i <= levels; i++) {
      const band = 0.86 + 0.16 * rand()
      for (const [dt, swell, light] of rings) {
        const t = (i + dt) / levels
        const p = bend(t)
        const radius =
          (0.205 + 0.12 * Math.exp(-20 * t) - 0.064 * t + 0.037 * Math.max(0, t - 0.82) * 5) * swell
        const row = []
        for (let j = 0; j < sides; j++) {
          const a = phase(j, sides)
          const v = at(p, radial(a), radius * (1 + 0.033 * sin(3 * a + 6 * t)))
          v.y += sin(a + 4.7 * t) * 0.033 + sin(3 * a + t * 19) * 0.012
          const ao = Math.min(1, 0.57 + t * 3.4, 0.6 + (1 - t) * 3.1)
          row.push(vertex(v, tint(0x914c29, 0xe2a360, 0.52 + 0.27 * sin(3 * a + 2 * t), ao * band * light)))
        }
        link(prev, row)
        prev = row
      }
    }
    const crown = bend(1),
      start = 1.04 * variant + 0.16
    const rows = [
      [6, 2.28, -0.64, 0.88, 0.43, [0x124f43, 0x269f55, 0x7acb43]],
      [7, 2.15, 0.18, 0.98, 0.46, [0x1c7543, 0x6bc537, 0xb9e64a]],
      [4, 1.35, 1.15, 0.62, 0.39, [0x238340, 0x9ed72d, 0xe2ed54]],
    ]
    rows.forEach(([count, length, rise, arch, width, colors], i) => {
      for (let k = 0; k < count; k++) {
        const a = start + phase(k, count) + i * 0.51 + (rand() - 0.5) * 0.28
        blade(
          at(crown, up, i * 0.1),
          a,
          length * (0.92 + 0.16 * rand()),
          rise + (rand() - 0.5) * 0.85,
          arch * (0.92 + 0.18 * rand()),
          width,
          (rand() - 0.5) * 0.93,
          colors,
          10,
          true,
        )
      }
    })
    for (let j = 0; j < 5; j++) {
      const p = at(crown, radial(phase(j, 5) + 0.38), 0.285)
      p.y -= 0.06 + rand() * 0.2
      bead(p, 0.22 + rand() * 0.058, 0x6f3220, 0xef9930, 10, 1.18)
    }
  }

  const rainforest = [
    [0x08433f, 0x14885c, 0x38c47a],
    [0x064843, 0x35a337, 0x98df45],
    [0x086057, 0x12a67f, 0x61d964],
    [0x19533d, 0x68c134, 0xc4e948],
  ]

  function brush() {
    // Central fan faces the path. The low leaves spill out at the foot.
    for (let i = -2; i <= 2; i++) {
      const a = -pi / 2 + i * 0.52 + 0.19 * (rand() - 0.5)
      blade(
        V(),
        a,
        0.39 + 0.277 * Math.abs(i),
        1.2 - Math.abs(i) * 0.25 + 0.19 * (rand() - 0.5),
        0.19 + rand() * 0.2,
        0.205 + rand() * 0.095,
        -i * 0.36 + 0.39 * (rand() - 0.5),
        rainforest[(i + 2 + variant) % 3],
        7,
      )
    }
    for (let i = 0; i < 8; i++) {
      const a = phase(i, 8) + 0.41 * variant
      blade(
        V(),
        a,
        0.73 + rand() * 0.4,
        0.07 + 0.41 * rand(),
        0.18 + 0.23 * rand(),
        0.18 + 0.08 * rand(),
        (rand() - 0.5) * 1.14,
        rainforest[(i + variant) % 4],
        6,
      )
    }
  }

  function bloom(center, r, facing, palette, mini = false) {
    const [heart, petal, lip] = palette
    const u = up.clone().cross(facing).normalize(),
      v = facing.clone().cross(u)
    const angle = tau * rand(),
      rows = mini ? 5 : 10,
      cols = mini ? 2 : 6
    for (let i = 0; i < 5; i++) {
      const a = angle + phase(i, 5)
      const dir = at(V(), u, cos(a)).addScaledVector(v, sin(a))
      const edge = facing.clone().cross(dir)
      let last
      for (let j = 0; j <= rows; j++) {
        const t = 0.5 - 0.5 * cos((j * pi) / rows),
          row = []
        const c = t < 0.56 ? tint(heart, petal, t / 0.56) : tint(petal, lip, (t - 0.56) / 0.44)
        for (let k = 0; k <= cols; k++) {
          const s = (2 * k) / cols - 1
          const w = (0.02 + sin(pi * t) ** 0.48) * (0.34 + 0.25 * t) * s
          const p = at(center, dir, r * (t - 0.042 * s * s * t + 0.026 * sin(8 * w + i) * t))
          p.addScaledVector(edge, r * (w + t * t * 0.19))
          p.addScaledVector(
            facing,
            r * (0.34 * sin(2.46 * t) + 0.31 * w + 0.18 * w * w + 0.046 * sin(8 * w + i) * t),
          )
          row.push(vertex(p, c))
          if (j && k) quad(last[k - 1], row[k - 1], row[k], last[k])
        }
        last = row
      }
    }
    if (mini) {
      bead(at(center, facing, 0.31 * r), 0.23 * r, 0xff7b00, 0xffdb24, 5)
      return
    }
    const style = (t) => at(center, facing, r * 0.95 * t).addScaledVector(up, r * 0.37 * t * t)
    tube(
      style,
      4,
      5,
      (t) => r * (0.085 - 0.039 * t),
      (t) => tint(0xf34409, 0xffc523, t),
    )
    for (let j = 0; j < 8; j++) {
      const p = style(0.62 + (0.38 * j) / 7)
      p.addScaledVector(u, 0.076 * r * cos(j * 2.4)).addScaledVector(v, 0.074 * r * sin(j * 2.4))
      bead(p, 0.065 * r, j > 5 ? 0xff6722 : 0xffb209, 0xffff68, 4)
    }
  }

  function flower() {
    const colors = [
      [0x940920, 0xff2522, 0xff8754],
      [0xcc1941, 0xff5d58, 0xffbb84],
      [0xe94901, 0xffb108, 0xffed4d],
      [0xb20845, 0xf52d72, 0xff9ba8],
    ][variant]
    for (let i = 0; i < 8; i++) {
      blade(
        V(),
        phase(i, 8) + variant,
        0.31 + 0.25 * rand(),
        0.08 + 0.19 * rand(),
        0.078 + 0.095 * rand(),
        0.087 + 0.052 * rand(),
        0.65 * (rand() - 0.5),
        rainforest[i % 4],
        4,
      )
    }
    const s = variant % 2 ? 1 : -1
    const heads = [
      [V(s * 0.113, 0.493, 0.03), 0.252, V(s * 0.32, 0.32, 1)],
      [V(-s * 0.237, 0.377, 0.15), 0.162, V(-s * 0.49, 0.52, 1)],
    ]
    for (const [p, radius, normal] of heads) {
      tube(
        (t) => at(V(), p, t).addScaledVector(up, 0.094 * sin(t * pi)),
        4,
        6,
        () => 0.017,
        (t) => tint(0x054d35, 0x83b624, t),
      )
      bloom(p, radius, normal.normalize(), colors)
    }
  }

  function fern() {
    for (let i = 0; i < 7; i++) {
      const a = phase(i, 7) + variant
      const dir = radial(a),
        side = radial(a + pi / 2)
      const length = 0.29 + rand() * 0.23,
        rise = 0.08 + 0.28 * rand()
      const path = (t) => at(V(0, t * rise + 0.84 * t * (1 - t)), dir, t * length)
      const color = (t) => tint(0x127346, 0xabe338, t)
      tube(path, 7, 3, (t) => 0.009 * (1 - 0.85 * t), color)
      for (let j = 1; j <= 7; j++) {
        const t = j / 8,
          p = path(t),
          q = path(t + 0.13)
        const w = (1.28 - t * 0.87) * 0.12
        for (const s of [-1, 1]) {
          const b = vertex(p, color(t * 0.59))
          const c = vertex(at(p, side, s * w * 0.54).addScaledVector(up, 0.017), color(t))
          const d = vertex(at(q, side, s * w).addScaledVector(up, 0.023), color(t + 0.1))
          const e = vertex(at(q, side, s * w * 0.58).addScaledVector(up, 0.012), color(t * 0.94))
          const f = vertex(q, color(t * 0.8))
          quad(b, c, e, f, s < 0)
          indices.push(...(s < 0 ? [c, e, d] : [c, d, e]))
        }
      }
    }
    for (let i = 0; i < 3; i++) {
      const p = V(0.16 * (i - 1), 0.32 + 0.1 * rand(), 0.2 * rand())
      tube(
        (t) => p.clone().multiplyScalar(t),
        2,
        4,
        () => 0.007,
        (t) => tint(0x167638, 0x9ec024, t),
      )
      bloom(
        p,
        0.064 + 0.03 * rand(),
        V(0.4 * (i - 1), 0.62, 1).normalize(),
        variant % 2 ? [0xff6402, 0xffcb0c, 0xffff74] : [0xffaf01, 0xffeed0, 0xffffff],
        true,
      )
    }
  }

  function build(key) {
    ;({ palm, brush, flower, fern })[key]()
    const mesh = new THREE.BufferGeometry()
    mesh.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    mesh.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    mesh.setIndex(indices)
    mesh.computeVertexNormals()
    mesh.computeBoundingBox()
    mesh.computeBoundingSphere()
    mesh.name = key + '-' + variant
    return mesh
  }
  return build
}

export function createGarden() {
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    roughness: 0.79,
    metalness: 0,
  })
  material.name = 'Tropical foliage'
  function prop(key) {
    const cache = []
    return (variant = 0) => {
      const v = variant & 3
      const geo = (cache[v] ??= painter(v)(key))
      const mesh = new THREE.Mesh(geo, material)
      mesh.name = geo.name
      mesh.castShadow = mesh.receiveShadow = true
      return mesh
    }
  }
  return { palm: prop('palm'), brush: prop('brush'), flower: prop('flower'), fern: prop('fern') }
}
