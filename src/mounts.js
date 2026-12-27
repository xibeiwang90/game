import * as T from 'three'

// Wheels are centred at the origin. The axle points along local Z. Share
// immutable geometry across the player, discarded wheel and all landing pads.
const { PI, sin, cos, abs, floor, sqrt } = Math
const turn = PI * 2,
  radius = 0.68
const vec = (x, y, z) => new T.Vector3(x, y, z)
const blend = (a, b, t) => new T.Color(a).lerp(new T.Color(b), t)
const mix = (a, b, t) => a + (b - a) * t
const rng = (seed) => () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296

class Surface {
  xyz = []
  rgb = []
  normal = []
  uv = []
  index = []
  add(p, color, n, u, v) {
    const c = new T.Color(color)
    this.xyz.push(p.x, p.y, p.z)
    this.rgb.push(c.r, c.g, c.b)
    if (n) this.normal.push(n.x, n.y, n.z)
    if (u != null) this.uv.push(u, v)
    return this.xyz.length / 3 - 1
  }
  // Connect concentric rims from outside to inside.
  join(a, b, open = false) {
    for (let i = 0; i < a.length - (open ? 1 : 0); i++) {
      const j = (i + 1) % a.length
      this.index.push(a[i], a[j], b[j], a[i], b[j], b[i])
    }
  }
  mesh(name, roughness, map = null) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.xyz, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.rgb, 3))
    g.setIndex(this.index)
    if (this.normal.length) g.setAttribute('normal', new T.Float32BufferAttribute(this.normal, 3))
    else g.computeVertexNormals()
    if (this.uv.length) g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    const m = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness, map }))
    m.castShadow = m.receiveShadow = true
    m.name = name
    return m
  }
}

function cheese() {
  const body = new Surface()
  const sides = 14,
    points = 7,
    segments = points * sides,
    half = 0.394,
    edge = 0.31
  const crown = 0.596
  const gold = 0xffb31c,
    butter = 0xffdb45
  // Carve each pocket out of the flat sheet before bending it onto the
  // wheel. A rolled lip catches the key light, then fades into the cavity.
  function perforate(border, holes, project, tone) {
    const outline = border.map(([x, y]) => new T.Vector2(x, y))
    const rings = [],
      ids = []
    for (const [x, y] of border) ids.push(project(x, y, 0, tone, 0, 0))
    const details = []
    for (const [cx, cy, r, aspect = 1] of holes) {
      const n = r > 0.088 ? 16 : r > 0.06 ? 12 : 9
      const contour = [],
        rim = []
      const layer = (ratio, depth, tint, angle, outer = false) => {
        const row = []
        for (let i = 0; i < n; i++) {
          const a = (i * turn) / n
          const d = r * ratio * (1 + 0.022 * sin(3 * a + cx * 7) + 0.017 * cos(5 * a + cy * 4))
          const x = cx + d * cos(a),
            y = cy + d * aspect * sin(a)
          if (outer) contour.push(new T.Vector2(x, y))
          row.push(project(x, y, depth * r, tint, -cos(a) * sin(angle), -sin(a) * sin(angle)))
        }
        return row
      }
      rim.push(...layer(1, 0, tone, 0, true))
      ids.push(...rim)
      rings.push(contour)
      details.push(() => {
        let last = rim
        for (const [ratio, depth, color, angle] of [
          [0.85, 0.025, 0xffe76b, 0.44],
          [0.76, 0.19, 0xffb529, 1.32],
          [0.71, 0.58, 0xe87c0a, 1.26],
          [0.51, 0.78, 0xc05b09, 0.52],
          [0.18, 0.85, 0xb64f09, 0.08],
        ]) {
          const row = layer(ratio, depth, color, angle)
          body.join(last, row)
          last = row
        }
        for (let j = 2; j < n; j++) body.index.push(last[0], last[j - 1], last[j])
      })
    }
    for (const tri of T.ShapeUtils.triangulateShape(outline, rings)) {
      body.index.push(ids[tri[0]], ids[tri[1]], ids[tri[2]])
    }
    for (const carve of details) carve()
  }
  const faceHoles = [
    [-0.31, 0.26, 0.144, 0.96],
    [0.14, 0.356, 0.106],
    [0.408, 0.115, 0.102, 1.05],
    [0.021, 0.001, 0.167, 0.91],
    [-0.412, -0.095, 0.078],
    [0.255, -0.352, 0.127, 1.06],
    [-0.221, -0.321, 0.118],
    [-0.068, 0.486, 0.048],
    [0.332, -0.124, 0.045],
    [-0.058, 0.224, 0.053],
    [-0.079, -0.477, 0.045],
    [-0.212, -0.07, 0.036],
    [0.188, 0.17, 0.038],
    [-0.303, -0.198, 0.033],
    [0.023, -0.238, 0.059],
  ]
  for (const s of [-1, 1]) {
    const border = []
    for (let j = 0; j < segments; j++)
      border.push([crown * cos((j * turn) / segments), crown * sin((j * turn) / segments)])
    perforate(
      border,
      faceHoles,
      (x, y, depth, col, nx, ny) =>
        body.add(vec(s * x, y, s * (half - depth)), col, vec(s * nx, ny, s * sqrt(1 - nx * nx - ny * ny))),
      butter,
    )
    let last
    for (let i = 0; i <= 5; i++) {
      const row = [],
        a = (i * PI) / 10
      for (let j = 0; j < segments; j++) {
        const b = (j * turn) / segments,
          x = cos(b),
          y = sin(b),
          r = crown + 0.084 * sin(a)
        row.push(
          body.add(
            vec(s * r * x, r * y, s * (edge + 0.084 * cos(a))),
            blend(butter, gold, i / 5),
            vec(s * x * sin(a), y * sin(a), s * cos(a)),
          ),
        )
      }
      if (last) body.join(row, last)
      last = row
    }
  }
  const width = (turn * radius) / sides,
    arc = width / 2
  for (let i = 0; i < sides; i++) {
    const border = []
    for (let j = 0; j < points; j++) border.push([-arc + (j * width) / points, -edge])
    for (let j = 0; j < points; j++) border.push([arc, -edge + (2 * edge * j) / points])
    for (let j = 0; j < points; j++) border.push([arc - (j * width) / points, edge])
    for (let j = 0; j < points; j++) border.push([-arc, edge - (2 * edge * j) / points])
    const s = i % 2 ? -1 : 1
    const pockets =
      i % 3 === 1
        ? [
            [-0.01, 0.021, 0.125],
            [0.051, -0.211, 0.061],
            [-0.066, 0.207, 0.045],
          ]
        : [
            [0.011, 0.136 * s, 0.116 + 0.016 * cos(i * 5)],
            [-0.048, -0.112 * s, 0.074],
            [0.06, -0.222 * s, 0.041],
          ]
    if (i % 4 === 2) pockets.pop()
    for (const [k, hole] of pockets.entries()) {
      hole[0] += 0.01 * sin(7 * i + k)
      hole[1] += 0.02 * cos(4 * i + 1.6 * k)
      hole[2] *= 0.95 + 0.058 * sin(17 * i - 2 * k)
      hole[3] = 1 + 0.091 * cos(3 * k + i)
    }
    perforate(
      border,
      pockets,
      (x, y, depth, col, u, v) => {
        const a = (i * turn) / sides + x / radius,
          k = sqrt(1 - u * u - v * v)
        return body.add(
          vec((radius - depth) * cos(a), (radius - depth) * sin(a), y),
          col,
          vec(k * cos(a) - u * sin(a), k * sin(a) + u * cos(a), v),
        )
      },
      gold,
    )
  }
  return body.mesh('Emmental', 0.47)
}

// A reproducible smooth noise field supplies both browning and blister height.
function doughField() {
  const rand = rng(6149),
    data = Float32Array.from({ length: 65536 }, rand)
  const v = (x, y) => data[(x & 255) + ((y & 255) << 8)]
  const smooth = (a) => a * a * (3 - 2 * a)
  function noise(x, y) {
    const i = floor(x),
      j = floor(y),
      s = smooth(x - i),
      t = smooth(y - j)
    return mix(mix(v(i, j), v(i + 1, j), s), mix(v(i, j + 1), v(i + 1, j + 1), s), t)
  }
  function blister(x, y) {
    return noise(6 * x + 8, 6 * y + 7) * 0.58 + noise(14 * x, 14 * y) * 0.27 + noise(32 * x, 32 * y) * 0.15
  }
  return { noise, blister }
}
function fryTexture({ noise, blister }) {
  // Two flat faces share a circular island in the bottom half of the image.
  // The upper strip wraps continuously over the crinkled edges.
  const w = 512,
    h = 1024,
    data = new Uint8Array(w * h * 4)
  const rand = rng(222)
  const shades = [
    [255, 222, 136],
    [255, 184, 61],
    [215, 111, 22],
    [150, 61, 11],
    [102, 38, 8],
  ]
  function toast(x, y, side) {
    const a = Math.atan2(y, x),
      r = sqrt(x * x + y * y)
    const coarse = blister(x, y)
    const swell = sin((side ? y * 52 : r * 51 - a * 2) + noise(x * 4, y * 4) * 4)
    const fine = noise(x * 72, y * 72)
    return coarse + 0.112 * (noise(37 * x, 37 * y) - 0.5) + 0.072 * (fine - 0.5) + swell * 0.037
  }
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const side = j >= 512,
        u = (i + 0.5) / w,
        v = (j + 0.5) / w
      const x = side ? u * 3.52 : 1.5 * (u - 0.5),
        y = side ? (v - 1.5) * 0.86 : 1.5 * (v - 0.5)
      // Crossfade across the wrap so the rotating edge has no straight join.
      const a = toast(x, y, side)
      const base = side && u > 0.82 ? mix(a, toast(x - 3.52, y, true), (u - 0.82) / 0.18) : a
      const grain = rand() - 0.5
      const score = base + 0.068 * grain + (rand() < 0.019 ? 0.17 : 0)
      const tone = Math.max(0, Math.min(3.99, (score - 0.4) * 8.36 + (side ? 0.05 : 0.21)))
      const n = floor(tone),
        shade = 1 + 0.071 * grain
      const k = (i + j * w) * 4
      for (let m = 0; m < 3; m++)
        data[k + m] = Math.min(255, shade * mix(shades[n][m], shades[n + 1][m], tone - n))
      data[k + 3] = 255
    }
  const tex = new T.DataTexture(data, w, h)
  tex.colorSpace = T.SRGBColorSpace
  tex.wrapS = T.RepeatWrapping
  tex.magFilter = T.LinearFilter
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.generateMipmaps = true
  tex.needsUpdate = true
  return tex
}
function pancake() {
  const dough = new Surface(),
    topping = new Surface(),
    rand = rng(192)
  const field = doughField(),
    steps = 80
  // A slightly uneven, puffed centre and a rolled shoulder. The ridges on
  // the edge wind into one another like the folds of a laminated pancake.
  const swell = (x, y) => 0.042 * (field.blister(x, y) - 0.46)
  const height = (r, a) => 0.395 - 0.065 * r * r - 0.074 * (r / 0.61) ** 10 + swell(cos(a) * r, sin(a) * r)
  const sideRadius = (z, a) => {
    const g = z / 0.29,
      bend = sin(a * 4 + 0.7) + 0.7 * cos(7 * a + 1.3)
    const ripple = z * 47 + 0.75 * bend + sin(3 * a + 2 * z)
    return (
      0.66 -
      0.051 * g * g -
      0.015 * g ** 4 +
      0.005 * bend +
      0.009 * cos(ripple) +
      0.006 * sin(a * 10 + z * 13) -
      0.021 * Math.max(0, -cos(ripple)) ** 6
    )
  }
  const offset = (a, s) => 0.275 + 0.009 * sin(a * 3 + s * 4) + 0.006 * cos(a * 6)
  for (const s of [-1, 1]) {
    let last
    for (let i = 0; i <= 24; i++) {
      const row = []
      for (let j = 0; j < steps; j++) {
        const a = (j / steps) * turn,
          edge = sideRadius(s * offset(a, s), a)
        const r = mix(0.0001, edge, i / 24),
          x = r * cos(a),
          y = r * sin(a)
        const z = mix(height(r, a), offset(a, s), (i / 24) ** 18)
        const p = vec(x, y, s * z)
        row.push(dough.add(p, 0xffffff, null, 0.5 + x / 1.5, 0.25 + y / 3))
      }
      if (last) s > 0 ? dough.join(row, last) : dough.join(last, row)
      last = row
    }
    for (let i = 2; i < last.length; i++) {
      if (s > 0) dough.index.push(0, i - 1, i)
      else dough.index.push(steps * 25, steps * 25 + i, steps * 25 + i - 1)
    }
  }
  let last
  const seams = []
  for (let i = 0; i <= 32; i++) {
    const row = []
    for (let j = 0; j <= steps; j++) {
      const t = i / 32,
        a = (j / steps) * turn
      const z = mix(-offset(a, -1), offset(a, 1), t)
      const r = sideRadius(z, a)
      const color = blend(0xffd273, 0xfff9ed, Math.min(1, 0.32 + (r - 0.577) * 7.4))
      row.push(dough.add(vec(r * cos(a), r * sin(a), z), color, null, j / steps, 0.54 + 0.42 * t))
    }
    if (last) dough.join(last, row, true)
    seams.push([row[0], row[steps]])
    last = row
  }
  // Garnish is part of the model, not a flat painted overlay. Each sesame
  // kernel has a tapered tip and the chopped scallions have a pale cut edge.
  function garnish(p, n, green) {
    const u = vec(0, 1, 0)
      .cross(n)
      .normalize()
      .applyAxisAngle(n, turn * rand())
    const v = n.clone().cross(u)
    const length = green ? 0.037 + 0.031 * rand() : 0.024 + 0.013 * rand()
    const width = length * (green ? 0.37 + 0.28 * rand() : 0.42)
    const c = green ? (rand() > 0.51 ? 0x529422 : 0x3f8425) : 0xffedb8
    const rim = green ? 0x255519 : 0xd08a34
    const shape = green
      ? [
          [-0.94, -0.75],
          [-0.01, -1.1],
          [0.92, -0.63],
          [1, 0.92],
          [0.03, 0.58],
          [-0.81, 1.13],
        ]
      : [
          [-1, 0],
          [-0.29, -0.91],
          [0.53, -0.86],
          [1, 0],
          [0.43, 0.91],
          [-0.4, 0.84],
        ]
    let prev
    for (const [ratio, depth, color] of [
      [1, -0.011, rim],
      [0.92, 0.007, c],
      [0.61, 0.014, green ? 0x7bb423 : 0xfff4ce],
    ]) {
      const row = shape.map(([x, y]) =>
        topping.add(
          p
            .clone()
            .addScaledVector(u, x * length * ratio)
            .addScaledVector(v, y * width * ratio)
            .addScaledVector(n, depth),
          color,
        ),
      )
      if (prev) topping.join(prev, row)
      prev = row
    }
    for (let j = 2; j < prev.length; j++) topping.index.push(prev[0], prev[j - 1], prev[j])
  }
  for (const s of [-1, 1])
    for (let i = 0; i < 56; i++) {
      const r = 0.56 * sqrt((i + rand()) / 56),
        a = 2.39996 * i + 0.31 * (rand() - 0.5)
      const x = r * cos(a),
        y = r * sin(a)
      garnish(vec(x, y, s * height(r, a)), vec(x * r ** 4 * 6, y * r ** 4 * 6, s).normalize(), i % 3 === 0)
    }
  for (let i = 0; i < 84; i++) {
    const z = (rand() - 0.5) * 0.46,
      a = ((i + rand()) * turn) / 84,
      r = sideRadius(z, a)
    garnish(vec(r * cos(a), r * sin(a), z), vec(cos(a), sin(a), z * 1.8).normalize(), i % 3 === 0)
  }
  const wheel = new T.Group()
  const crust = dough.mesh('Pan-fried flatbread', 0.54, fryTexture(field))
  const normals = crust.geometry.attributes.normal
  for (const [a, b] of seams) {
    const v = vec().fromBufferAttribute(normals, a).add(vec().fromBufferAttribute(normals, b)).normalize()
    normals.setXYZ(a, v.x, v.y, v.z)
    normals.setXYZ(b, v.x, v.y, v.z)
  }
  wheel.add(crust, topping.mesh('Scallion and sesame', 0.63))
  return wheel
}

const cache = {}
export function makeMount(id, seedScene) {
  if (id === 'seed') {
    const model = seedScene.clone()
    model.rotation.y = -0.42
    return model
  }
  if (id !== 'cheese' && id !== 'pancake') throw new RangeError('Unknown mount ' + id)
  if (!cache[id]) {
    const model = new T.Group()
    model.name = id
    model.add(id === 'cheese' ? cheese() : pancake())
    cache[id] = model
  }
  return cache[id].clone()
}
