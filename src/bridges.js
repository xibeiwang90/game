import * as THREE from 'three'
import { createGarden } from './garden.js'

const { sin, cos, PI } = Math
const tau = 2 * PI
const railColors = [0x049d9a, 0xff6622]
const lumber = [0xd68945, 0xe69e52, 0xe4a35c, 0xf1ac5e, 0xed9b49, 0xf2b76c]

// Bridge coordinates are metres across the deck, height above it, and
// distance from the first shore. Local -Z points down the route.
function timberBridge({ x1, z1, y1, x2, z2, y2, width }, id, flowers, paint) {
  const dx = x2 - x1,
    dz = z2 - z1,
    length = Math.hypot(dx, dz),
    slope = (y2 - y1) / length
  const half = width / 2,
    edge = half - 0.23
  const pos = [],
    colors = [],
    index = []
  let seed = 11717 + 257 * id
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const color = new THREE.Color()
  function point(x, h, d, c, k = 1) {
    pos.push(x, h + d * slope, -d)
    color.set(c)
    colors.push(color.r * k, color.g * k, color.b * k)
    return pos.length / 3 - 1
  }
  function join(a, b) {
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length
      index.push(a[i], b[i], b[j], a[i], b[j], a[j])
    }
  }
  function cap(row, reverse = false) {
    for (let i = 1; i < row.length - 1; i++) {
      if (reverse) index.push(row[0], row[i + 1], row[i])
      else index.push(row[0], row[i], row[i + 1])
    }
  }
  // Turned shapes, with independent painted rings and gently bevelled ends.
  function lathe(x, d, profile, n = 12) {
    let last
    for (const [y, r, c, light = 1] of profile) {
      const row = []
      for (let j = 0; j < n; j++) {
        const a = (tau * j) / n + 0.16
        row.push(point(x + r * cos(a), y, d + r * sin(a), c, light * (0.99 + 0.065 * cos(5 * a))))
      }
      if (last) join(last, row)
      else cap(row)
      last = row
    }
    cap(last, true)
  }
  // Each timber has chamfered corners, a lit top lip and a darker underside.
  function beam(x, d, top, w, l, h, c, b = 0.045, fade = false) {
    let prev
    for (const [inset, y, k] of [
      [b, 0, 1],
      [0, -b, fade ? 0.55 : 1.055],
      [0, -h + b, 0.6],
      [b, -h, 0.52],
    ]) {
      const a = w / 2 - inset,
        e = l / 2 - inset,
        q = b * 1.13
      const row = [
        [-a + q, -e],
        [a - q, -e],
        [a, -e + q],
        [a, e - q],
        [a - q, e],
        [-a + q, e],
        [-a, e - q],
        [-a, -e + q],
      ].map(([u, v]) => point(x + u, top + y, d + v, c, k * (fade && Math.abs(u) === a ? 0.85 : 1)))
      if (prev) join(prev, row)
      else cap(row)
      prev = row
    }
    cap(prev, true)
  }
  // Tapering wood grain and occasional knots follow the grain of each plank.
  function streak(x, y, d, w, r, c) {
    const a = point(x - w, y, d, c),
      b = point(x - w * 0.18, y, d - r, c)
    const f = point(x + w, y, d + 0.4 * r, c),
      g = point(x + w * 0.32, y, d + r, c)
    index.push(a, b, f, a, f, g)
  }
  function eye(x, y, d, w) {
    let last
    for (const [r, c] of [
      [1, 0xd88c45],
      [0.83, 0xb86a30],
      [0.67, 0xf4ac59],
      [0.41, 0xbb6a30],
    ]) {
      const row = []
      for (let j = 0; j < 11; j++) {
        const a = (tau * j) / 11
        row.push(point(x + cos(a) * w * r, y, d + sin(a) * w * r * 0.29, c))
      }
      if (last) join(last, row)
      last = row
    }
    cap(last)
  }
  const count = Math.max(3, Math.round(length / 0.77)),
    step = length / count
  for (let i = 0; i < count; i++) {
    const d = (i + 0.5) * step
    const surface = 0.038 + 0.012 * rand()
    const c = lumber[Math.floor(rand() * lumber.length)]
    beam(
      (rand() - 0.5) * 0.083,
      d,
      surface,
      width + 0.045 + rand() * 0.12,
      step - 0.026,
      0.287,
      c,
      0.048,
      true,
    )
    for (let j = 0; j < 6; j++) {
      const x = (rand() - 0.5) * (width - 1.72)
      streak(
        x,
        surface + 0.004 + j * 0.00043,
        d + (rand() - 0.5) * step * 0.69,
        0.23 + 0.49 * rand(),
        0.009 + 0.012 * rand(),
        j % 2 ? 0xf5b766 : 0xcb813e,
      )
    }
    if (rand() < 0.43) eye((rand() - 0.5) * (width - 1.56), surface + 0.009, d, 0.19 + rand() * 0.17)
    for (const s of [-1, 1]) {
      const x = s * (half - 0.47)
      lathe(
        x,
        d,
        [
          [surface + 0.018, 0.045, 0xffd17d],
          [surface + 0.014, 0.061, 0x9f673d],
          [surface + 0.002, 0.081, 0xaa632c],
        ],
        7,
      )
      streak(s * (half - 0.46), surface + 0.007, d + 0.19, 0.344, 0.013, 0xb46a35)
      if (i === 1 || i === count - 2) {
        // At either landfall, a pair of small sun-yellow and teal inlays.
        for (let j = 0; j < 2; j++) {
          const off = s * (half - 0.95 - j * 0.25)
          const row = [
            [-0.13, -0.21],
            [0.045, -0.21],
            [0.13, 0.21],
            [-0.045, 0.21],
          ]
          cap(row.map(([a, b]) => point(off + s * a, surface + 0.012, d + b, j ? 0xffc236 : 0x168989)))
        }
      }
    }
  }
  // Continuous joists prevent bright ocean slivers between planks.
  beam(0, length / 2, -0.254, width - 0.55, length - 0.085, 0.29, 0x86401c)
  for (const s of [-1, 1]) {
    beam(s * (half - 0.39), length / 2, -0.278, 0.42, length - 0.21, 0.53, 0x9a5025)
    beam(s * (half - 0.177), length / 2, -0.364, 0.053, length - 0.32, 0.125, 0xd7873b, 0.015)
  }
  function brace(x, d, dir) {
    let prev
    for (const t of [0, 1]) {
      const row = []
      for (let j = 0; j < 8; j++) {
        const a = (tau * j) / 8
        row.push(
          point(
            x + 0.115 * cos(a),
            -1.97 + 1.38 * t + 0.09 * sin(a),
            d + dir * (1.28 * t - 0.09 * sin(a)),
            0x9f5228,
            0.73 + 0.25 * t,
          ),
        )
      }
      if (prev) join(prev, row)
      prev = row
    }
  }
  function rope(x, d, span) {
    let last
    const samples = Math.ceil(span / 0.245)
    for (let i = 0; i <= samples; i++) {
      const t = i / samples,
        y = 0.535 - 0.298 * 4 * t * (1 - t)
      const row = []
      for (let j = 0; j < 9; j++) {
        const a = (tau * j) / 9 + 1.16 * t * span
        const r = j % 3 ? 0.05 : 0.044
        const shade = (j % 3 ? 0.99 : 0.69) * (1 - 0.24 * Math.abs(2 * t - 1) ** 5)
        row.push(point(x + r * cos(a), y + r * sin(a), d + span * t, 0xffc870, shade))
      }
      if (last) join(last, row)
      last = row
    }
  }
  function bollard(x, d, accent) {
    const foot = -3.74 - y1 - slope * d
    const body = 0x9f5024
    lathe(
      x,
      d,
      [
        [0.762, 0.093, 0xd6863a],
        [0.763, 0.14, 0xffc375],
        [0.756, 0.163, 0xa25423],
        [0.748, 0.202, 0xf3ac57],
        [0.71, 0.224, 0xdf873d],
        [0.667, 0.223, body],
        [0.648, 0.221, 0xffe494],
        [0.624, 0.219, 0xffe494],
        [0.617, 0.219, accent],
        [0.411, 0.211, accent],
        [0.4, 0.211, 0xffdd85],
        [0.375, 0.211, 0xffdd85],
        [0.361, 0.214, body],
        [0.098, 0.221, body, 0.83],
        [-0.03, 0.224, body, 0.49],
        [-0.31, 0.219, body, 0.64],
        [-0.92, 0.23, body],
        [-2.4, 0.223, body, 0.79],
        [foot, 0.236, 0x533327],
      ],
      10,
    )
    // Three overlapping coils securing each timber above the waterline.
    const turns = []
    for (let j = 0; j < 3; j++) {
      const y = -0.41 - 0.093 * j
      turns.push([y, 0.215, 0xa06936], [y - 0.022, 0.257, 0xffcd7e], [y - 0.068, 0.26, 0xe2a15b])
    }
    turns.push([-0.69, 0.219, 0xa15a24])
    lathe(x, d, turns, 9)
  }
  function bouquet(x, d, side, variant) {
    const g = flowers.flower(variant).geometry
    const v = g.attributes.position,
      rgb = g.attributes.color
    const offset = pos.length / 3,
      a = side * (0.29 + rand() * 0.5)
    const scale = 0.76 + 0.18 * rand()
    for (let j = 0; j < v.count; j++) {
      const u = v.getX(j) * scale,
        h = v.getY(j) * scale,
        z = v.getZ(j) * scale
      const along = d + u * sin(a) - z * cos(a)
      pos.push(x + u * cos(a) + z * sin(a), h + 0.038 + along * slope, -along)
      colors.push(rgb.getX(j), rgb.getY(j), rgb.getZ(j))
    }
    for (const i of g.index.array) index.push(offset + i)
  }
  const bays = Math.round((length - 1.58) / 3.64)
  const span = (length - 1.58) / bays
  for (let j = 0; j <= bays; j++) {
    const d = 0.79 + j * span
    beam(0, d, -0.73, width + 0.14, 0.36, 0.32, 0xb5662b, 0.038)
    for (const s of [-1, 1]) {
      const x = edge * s
      bollard(x, d, railColors[(id + j) % 2])
      if (j > 0) brace(x, d, -1)
      if (j < bays) {
        brace(x, d, 1)
        rope(x, d, span)
      }
      if (j === 0 || j === bays || (j === Math.ceil(bays / 2) && s === (id % 2 ? 1 : -1))) {
        bouquet(x - s * 0.2, d + (j === bays ? -0.36 : 0.36), s, (j + id + (s === 1 ? 1 : 0)) % 4)
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  geometry.computeBoundingSphere()
  const bridge = new THREE.Mesh(geometry, paint)
  bridge.position.set(x1, y1, z1)
  bridge.rotation.y = Math.atan2(-dx, -dz)
  bridge.castShadow = bridge.receiveShadow = true
  bridge.name = 'Timber crossing ' + (id + 1)
  return bridge
}

export function createBridges(scene, bridges) {
  const paint = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.79,
    side: THREE.DoubleSide,
  })
  const flowers = createGarden()
  const group = new THREE.Group()
  group.name = 'Rope bridges'
  bridges.forEach((spec, id) => group.add(timberBridge(spec, id, flowers, paint)))
  scene.add(group)
  return group
}
