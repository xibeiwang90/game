import * as T from 'three'
import { createGarden } from './garden.js'

const { PI, sin, cos, sqrt } = Math
const tau = PI * 2
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
const tint = (c, light = 1) => new T.Color(c).multiplyScalar(light)
const blend = (a, b, t) => tint(a).lerp(tint(b), T.MathUtils.clamp(t, 0, 1))
const palette = [
  [0xb60435, 0xff2346, 0xff7950],
  [0x0948ae, 0x00aafb, 0x5cffff],
  [0xdc5600, 0xffaf05, 0xffef57],
]
const cream = 0xfff9ac,
  gold = 0xffbd23,
  brass = 0xc77313,
  lagoon = 0x008c88

// Everything opaque in a treasure (including the garden props) uses a single batch.
function batch() {
  const xyz = [],
    rgb = [],
    indices = []
  function point(p, c) {
    xyz.push(p.x, p.y, p.z)
    rgb.push(c.r, c.g, c.b)
    return xyz.length / 3 - 1
  }
  function bridge(a, b, close = true, flip = false) {
    const edges = close ? a.length : a.length - 1
    for (let i = 0; i < edges; i++) {
      const j = (i + 1) % a.length
      if (flip) indices.push(a[i], b[i], a[j], a[j], b[i], b[j])
      else indices.push(a[i], a[j], b[i], a[j], b[j], b[i])
    }
  }
  function cap(ring, center, flip = false) {
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i],
        b = ring[(i + 1) % ring.length]
      indices.push(center, flip ? b : a, flip ? a : b)
    }
  }
  function append(mesh, offset, scale, angle = 0, turn = 0) {
    const { position, color } = mesh.geometry.attributes
    const old = xyz.length / 3
    const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(0, turn, angle, 'YXZ'))
    for (let i = 0; i < position.count; i++) {
      const p = v().fromBufferAttribute(position, i).multiplyScalar(scale).applyMatrix4(m).add(offset)
      point(p, new T.Color().fromBufferAttribute(color, i))
    }
    for (const i of mesh.geometry.index.array) indices.push(old + i)
  }
  function build(name, options = {}) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
    g.setIndex(indices)
    g.computeVertexNormals()
    g.computeBoundingBox()
    g.computeBoundingSphere()
    const mesh = new T.Mesh(
      g,
      new T.MeshStandardMaterial({
        vertexColors: true,
        side: T.DoubleSide,
        roughness: 0.69,
        ...options,
      }),
    )
    mesh.name = name
    mesh.castShadow = mesh.receiveShadow = true
    return mesh
  }
  return { point, bridge, cap, append, build }
}

// A curved, twisted vane with deep clefts on alternate sides. The two faces
// have the same relief, so an orbiting player can see the quill from either side.
function plume(b, index, map, emblem = false) {
  const [root, body, tip] = palette[index]
  const spine = (t) => v(0.59 * (t - 0.5) - 0.17 * sin(PI * t), 1.9 * (t - 0.5), 0.035 * sin(t * tau))
  const twist = (t) => (t - 0.5) * (emblem ? 0.2 : 1.1)
  const section = (t, x, z) => {
    const a = twist(t)
    return map(spine(t).add(v(x * cos(a) - z * sin(a), 0, z * cos(a) + x * sin(a))))
  }
  const rows = emblem
    ? [
        0, 0.08, 0.16, 0.21, 0.22, 0.24, 0.36, 0.37, 0.39, 0.49, 0.5, 0.52, 0.62, 0.63, 0.65, 0.71, 0.72,
        0.74, 0.84, 0.93, 1,
      ]
    : [
        0, 0.04, 0.09, 0.16, 0.21, 0.22, 0.234, 0.3, 0.36, 0.37, 0.388, 0.45, 0.49, 0.5, 0.52, 0.58, 0.62,
        0.63, 0.65, 0.71, 0.72, 0.74, 0.82, 0.9, 0.96, 1,
      ]
  const profile = [
    [-1, 0],
    [-0.93, 0.36],
    [-0.84, 0.66],
    [-0.48, 0.93],
    [0, 1],
    [0.48, 0.93],
    [0.84, 0.66],
    [0.93, 0.36],
    [1, 0],
  ]
  for (const face of [1, -1]) {
    let prev
    for (const u of rows) {
      const wave = Math.max(0, sin(PI * u))
      const width = 0.425 * (0.008 + wave ** 0.63) * (1.15 - 0.36 * u)
      const base = u < 0.5 ? blend(root, body, u * 2) : blend(body, tip, 2 * u - 1)
      const ring = profile.map(([w, h]) => {
        const cut = w < 0 ? u === 0.22 || u === 0.5 || u === 0.72 : u === 0.37 || u === 0.63
        const k = cut ? 0.46 : 1
        const t = 0.17 + 0.83 * u + wave * (0.105 * Math.abs(w) * k + 0.051 * w)
        const p = section(t, w * width * k, face * h * (0.004 + 0.117 * wave ** 0.53))
        const c =
          Math.abs(w) === 1
            ? tint(gold)
            : Math.abs(w) === 0.93
              ? blend(base, cream, 0.79)
              : tint(base, (w > 0 ? 1.17 : 0.93) * (cut ? 0.76 : 1.06))
        return b.point(p, c)
      })
      if (prev) b.bridge(prev, ring, false, face < 0)
      prev = ring
    }
  }
  // Tapering gold quill with an ivory ridge down each face.
  let prev
  const levels = emblem ? 11 : 21
  for (let i = 0; i <= levels; i++) {
    const t = i / levels
    const s = Math.max(0, sin((PI * (t - 0.17)) / 0.83))
    const radius = i === 0 ? 0.018 : 0.058 - 0.056 * t ** 1.35
    const row = []
    for (let j = 0; j < 8; j++) {
      const a = (-tau * j) / 8
      const p = section(t, radius * cos(a), (radius + 0.12 * s ** 0.53) * sin(a))
      row.push(b.point(p, tint(j % 4 === 2 ? 0xfffbc6 : j % 2 ? 0xffcb43 : 0xe18a17, 1.25)))
    }
    if (prev) b.bridge(prev, row)
    else b.cap(row, b.point(section(-0.009, 0, 0), tint(cream)), true)
    prev = row
  }
}

function sparkle(b, p, r, yaw) {
  const ring = []
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4,
      s = i % 2 ? 0.28 : 1
    ring.push(
      b.point(
        p.clone().add(v(s * r * cos(a) * cos(yaw), s * r * sin(a) * 1.44, s * r * cos(a) * sin(yaw))),
        tint(i % 2 ? 0xffd836 : 0xfffac6, 1.7),
      ),
    )
  }
  for (const f of [-1, 1]) {
    const peak = p.clone().add(v(-sin(yaw), 0, cos(yaw)).multiplyScalar(f * r * 0.44))
    b.cap(ring, b.point(peak, tint(0xffffff, 3)), f < 0)
  }
}

let glow
function halo(index) {
  if (!glow) {
    const n = 64,
      pixels = new Uint8Array(n * n * 4)
    for (let i = 0; i < n * n; i++) {
      const r = Math.hypot((i % n) - 31.5, Math.floor(i / n) - 31.5) / 32
      pixels.set([255, 255, 255, Math.round(255 * Math.max(0, 1 - r * r) ** 3)], i * 4)
    }
    glow = new T.DataTexture(pixels, n, n)
    glow.magFilter = T.LinearFilter
    glow.needsUpdate = true
  }
  const sprite = new T.Sprite(
    new T.SpriteMaterial({
      map: glow,
      color: palette[index][1],
      opacity: 0.47,
      depthWrite: false,
      blending: T.AdditiveBlending,
      transparent: true,
    }),
  )
  sprite.scale.set(2.1, 2.75, 1)
  return sprite
}

export function feather(index) {
  const group = new T.Group(),
    b = batch()
  group.name = ['Coral plume', 'Lagoon plume', 'Sun plume'][index]
  plume(b, index, (p) => p)
  sparkle(b, v(-0.64, 0.54, 0.18), 0.117, 0.47)
  sparkle(b, v(0.47, -0.41, -0.11), 0.095, 1.1)
  sparkle(b, v(0.52, 0.42, 0.33), 0.066, -0.42)
  sparkle(b, v(-0.15, -0.69, -0.54), 0.055, 1.61)
  const mesh = b.build(group.name, {
    emissive: palette[index][1],
    emissiveIntensity: 0.22,
    roughness: 0.33,
    metalness: 0.12,
  })
  mesh.receiveShadow = false
  group.add(mesh, halo(index))
  return group
}

// A bevelled plaque. Its footprint can be warped into a curved voussoir or
// reused for the segmented piers and their courses of stone.
function tablet(b, map, width, height, depth, radius, color, curve = false) {
  const bevel = Math.min(radius * 0.65, depth * 0.28)
  let prev
  for (const [z, inset, value] of [
    [-depth / 2, bevel, 0.89],
    [-depth / 2 + bevel, 0, 0.72],
    [depth / 2 - bevel, 0, 0.79],
    [depth / 2, bevel, 1.02],
  ]) {
    const row = []
    const vertex = (x, y) => b.point(map(x, y, z), tint(color, value * (1 + (0.16 * y) / height)))
    for (let i = 0; i < 4; i++) {
      const a = (PI * i) / 2,
        sx = i === 0 || i === 3 ? 1 : -1,
        sy = i < 2 ? 1 : -1
      const x = sx * (width / 2 - radius),
        y = sy * (height / 2 - radius)
      for (let k = 0; k <= 2; k++) {
        const t = a + (k * PI) / 4
        row.push(vertex(x + cos(t) * (radius - inset), y + sin(t) * (radius - inset)))
      }
      if (curve && i % 2 === 0) row.push(vertex(0, sy * (height / 2 - inset)))
    }
    if (prev) b.bridge(prev, row)
    if (inset) b.cap(row, vertex(0, 0), z < 0)
    prev = row
  }
}

function medal(b, base, radius, depth, color, n = 28, facet = false) {
  let prev
  for (const [d, scale, value] of [
    [0, 0.92, 0.52],
    [0.24, 1, 0.79],
    [0.72, 1, 0.97],
    [1, 0.86, 1.15],
  ]) {
    const row = []
    for (let i = 0; i < n; i++) {
      const a = (tau * i) / n
      const pos = base.clone().add(v(cos(a) * radius * scale, sin(a) * radius * scale, d * depth))
      row.push(b.point(pos, tint(color, value * (1 + 0.21 * sin(a)))))
    }
    if (prev) b.bridge(prev, row)
    if (!prev || d === 1)
      b.cap(
        row,
        b.point(base.clone().add(v(0, 0, (d === 1 && facet ? 1.55 : d) * depth)), tint(color, 1.4)),
        !prev,
      )
    prev = row
  }
}

// Each palm has a folded spine and ten separate, curling pairs of leaflets.
function frond(b, start, extent, width, hue) {
  const side = v(-extent.y, extent.x, 0).normalize()
  const axis = (t, x = 0) => {
    const p = start.clone().addScaledVector(extent, t)
    p.y += 0.5 * sin(PI * t)
    p.z += 0.14 * sin(PI * t) - 0.1 * Math.abs(x)
    return p.addScaledVector(side, width * x * Math.max(0, sin(PI * t)) ** 0.59)
  }
  for (const s of [-1, 1]) {
    let prev
    for (let i = 0; i <= 10; i++) {
      const t = i / 10
      const color = blend(0x075742, hue, t)
      const row = [b.point(axis(t), tint(color, 1.65)), b.point(axis(t, s * 0.23), color)]
      if (prev) {
        const tip = (u, w) => b.point(axis(t - 0.1 * (1 - u) + 0.063 * sin(PI * t), s * w), tint(color, 1.06))
        b.bridge(prev, row, false, s < 0)
        b.bridge(
          [prev[1], tip(0.06, 0.94), tip(0.52, 1)],
          [row[1], tip(0.95, 0.94), tip(0.74, 0.98)],
          false,
          s < 0,
        )
      }
      prev = row
    }
  }
}

export function arch() {
  const b = batch(),
    group = new T.Group(),
    garden = createGarden()
  group.name = 'Gate of the three feathers'
  const spring = 3.16,
    radius = 4.08,
    center = spring + radius
  const sand = [0xe8aa62, 0xf7c783, 0xf3b971, 0xffd690, 0xf3ba71]
  for (const s of [-1, 1]) {
    const column = (y, w, h, d, r, c) => tablet(b, (a, c, z) => v(s * radius + a, y + c, z), w, h, d, r, c)
    column(0.2, 1.66, 0.54, 1.79, 0.13, 0xb36a39)
    column(0.56, 1.59, 0.26, 1.66, 0.084, 0xffd68f)
    column(0.77, 1.46, 0.19, 1.58, 0.07, brass)
    column(0.93, 1.36, 0.27, 1.4, 0.095, lagoon)
    column(1.085, 1.44, 0.11, 1.54, 0.04, gold)
    column(1.56, 1.24, 0.86, 1.32, 0.115, 0xf2b56c)
    column(2.34, 1.24, 0.75, 1.32, 0.105, 0xffd28c)
    column(2.75, 1.37, 0.19, 1.45, 0.072, gold)
    column(2.95, 1.51, 0.26, 1.55, 0.075, lagoon)
    column(3.14, 1.63, 0.15, 1.68, 0.052, gold)
    for (const face of [-1, 1]) {
      const cx = s * radius
      tablet(b, (x, y, z) => v(cx + x, 1.9 + y, face * 0.674 + z), 0.65, 1.44, 0.08, 0.12, 0xb26a36)
      tablet(b, (x, y, z) => v(cx + x, 1.9 + y, face * 0.714 + z), 0.49, 1.32, 0.07, 0.095, 0x065f68)
      for (const i of [-1, 0, 1]) {
        const a = i === 0 ? 0.25 : 0.135
        medal(b, v(cx, 1.9 + 0.42 * i, face * 0.75 - 0.055), a, 0.11, gold, 4)
        medal(b, v(cx, 1.9 + 0.42 * i, face * 0.81 - 0.05), a * 0.68, 0.1, i ? 0xff7512 : 0x1ce5dc, 4, true)
      }
      // Cluster under each capital with splayed palm leaves and hibiscus.
      const p = v(s * 4.49, 3.19, face * 0.67)
      frond(b, p, v(s * 1.14, 1.22, face * 0.11), 0.25, 0xc6e635)
      frond(b, p, v(s * 1.68, 0.28, face * 0.2), 0.33, 0x71cd37)
      frond(b, p, v(s * 1.28, -0.97, face * 0.35), 0.29, 0x26bb59)
      frond(b, p, v(s * 0.18, 1.06, face * 0.31), 0.22, 0x74c752)
      b.append(
        garden.flower(face > 0 ? 0 : 1),
        v(s * 4.46, 3.12, face * 0.83),
        1.21,
        s * 0.36,
        face === 1 ? 0 : PI,
      )
      b.append(garden.brush(1), v(s * 4.72, 0, face * 0.7), 1.03, -s * 0.4, face === 1 ? 0 : PI)
      b.append(
        garden.flower(face > 0 ? 2 : 3),
        v(s * 4.2, 0.04, face * 1.07),
        1.24,
        -s * 0.48,
        face === 1 ? 0 : PI,
      )
    }
  }

  // Radially warped keystones and two continuous gold bands.
  const count = 13,
    step = PI / count,
    span = step * radius
  for (let i = 0; i < count; i++) {
    const angle = (i + 0.5) * step
    const place = (x, y, z) => {
      const a = angle - x / radius
      return v((radius + y) * cos(a), spring + (radius + y) * sin(a), z)
    }
    tablet(b, place, span - 0.012, 1.34, 1.32, 0.103, sand[Math.min(i, count - 1 - i) % sand.length], true)
    for (const face of [-1, 1]) {
      for (const sign of [-1, 1]) {
        tablet(
          b,
          (x, y, z) => place(x, sign * 0.51 + y, z + face * 0.67),
          span,
          0.117,
          0.11,
          0.041,
          gold,
          true,
        )
      }
      if (Math.abs(i - 6) < 2) continue
      const r = i % 2 ? 0.31 : 0.19
      medal(b, place(0, 0, face * 0.69 - 0.055), r, 0.11, brass, 4)
      medal(b, place(0, 0, face * 0.75 - 0.044), r * 0.78, 0.088, i % 2 ? lagoon : 0xff8c0d, 4, true)
    }
  }

  // A deep enamel roundel and the three plumes, legible from both routes.
  medal(b, v(0, center, -0.78), 1.15, 1.56, brass, 32)
  for (const face of [-1, 1]) {
    const coin = (z, r, d, c) => medal(b, v(0, center, face * z - d / 2), r, d, c, 36)
    coin(0.77, 1.12, 0.26, gold)
    coin(0.91, 1.005, 0.13, 0x076167)
    coin(0.98, 0.88, 0.088, 0x003f55)
    for (let i = 0; i < 12; i++) {
      const a = (i * tau) / 12
      medal(b, v(0.934 * cos(a), center + 0.934 * sin(a), face * 0.998 - 0.04), 0.05, 0.08, cream, 4)
    }
    for (const i of [-1, 1, 0]) {
      const a = 0.29 - i * 0.92,
        k = i ? 0.51 : 0.64
      plume(
        b,
        i + 1,
        (p) => {
          const x = (p.x + 0.28) * k,
            y = (p.y + 0.95) * k
          return v(
            face * (x * cos(a) - y * sin(a)),
            center - 0.47 + x * sin(a) + y * cos(a),
            face * (1.075 + (i ? 0 : 0.056) + p.z * k),
          )
        },
        true,
      )
    }
    medal(b, v(0, center - 0.47, face * 1.16 - 0.076), 0.178, 0.152, gold, 12)
    medal(b, v(0, center - 0.47, face * 1.24 - 0.049), 0.117, 0.098, 0x4ef5e6, 6, true)
  }
  group.add(b.build(group.name))
  return group
}
