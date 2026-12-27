import * as T from 'three'
import { createGarden } from './garden.js'

const { sin, cos, sqrt, floor, min, max, abs, PI } = Math
const tau = PI * 2,
  sea = -3.24
const sat = (v) => min(1, max(0, v))
const ease = (v) => ((v = sat(v)), v * v * (3 - 2 * v))
const mix = (a, b, k) => a + (b - a) * k
const rng = (seed) => () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
const stone = new T.DodecahedronGeometry(1, 0)
const leaf = new T.IcosahedronGeometry(1, 0)

// Continuous world-space value noise keeps small islands as detailed as large ones.
const rand = rng(2718)
const cells = Float32Array.from({ length: 256 * 256 }, () => rand() - 0.5)
function noise(x, z) {
  const u = floor(x),
    v = floor(z),
    a = ease(x - u),
    b = ease(z - v)
  const left = u & 255,
    right = (u + 1) & 255,
    top = (v & 255) << 8,
    bottom = ((v + 1) & 255) << 8
  return mix(
    mix(cells[top + left], cells[top + right], a),
    mix(cells[bottom + left], cells[bottom + right], a),
    b,
  )
}

function routes(island, paths) {
  const segments = []
  for (const { points, width } of paths) {
    for (let i = 1; i < points.length; i++) {
      const [x, z] = points[i - 1],
        dx = points[i][0] - x,
        dz = points[i][1] - z
      const r = width / 2,
        inv = 1 / (dx * dx + dz * dz || 1)
      const u = sat(((island.x - x) * dx + (island.z - z) * dz) * inv)
      if (Math.hypot(x + u * dx - island.x, z + u * dz - island.z) < island.r + r + 1)
        segments.push({ x, z, dx, dz, r, inv })
    }
  }
  return (x, z) => {
    let d = Infinity
    for (let j = 0; j < segments.length; j++) {
      const s = segments[j],
        u = x - s.x,
        v = z - s.z
      const t = sat((s.dx * u + s.dz * v) * s.inv)
      const a = u - s.dx * t,
        b = v - s.dz * t
      d = min(d, sqrt(a * a + b * b) - s.r)
    }
    return d
  }
}

// Bake a single albedo map per island. Soft contact shadows stay in the map even
// when the player moves outside the range of the directional shadow camera.
function ground(isle, trail, shade, random) {
  const { x: cx, z: cz, r } = isle,
    size = Math.ceil(r * 47),
    pixel = (2 * r) / size
  const data = new Uint8ClampedArray(size * size * 4)
  for (let j = 0; j < size; j++) {
    const z = cz - r + (j + 0.5) * pixel
    for (let i = 0; i < size; i++) {
      const x = cx - r + (i + 0.5) * pixel
      const edge = r - sqrt((x - cx) ** 2 + (z - cz) ** 2)
      if (edge < -0.91) continue
      const a = noise(x * 0.61, z * 0.61),
        b = noise(x * 2.03, z * 2.03),
        c = noise(x * 6.11, z * 6.11)
      const d = trail(x, z) + a * 0.55 + b * 0.35 + c * 0.18
      const lawn = ease((d + 0.22) * 2.45)
      const grit = random() - 0.5
      const grain = grit * 10 + c * 17 + b * 19 + a * 23
      const light = grain + 12 * ease((0.61 - edge) * 2)
      const edgeShade = 12 * max(0, 1 - abs(d + 0.11) * 3.7)
      const pale = ease((-d + 0.02) * 0.83)
      const index = 4 * (j * size + i)
      data[index] = mix(233 + pale * 13 + grain * 0.51 - edgeShade, 140 + light * 1.16 + 24 * b, lawn)
      data[index + 1] = mix(177 + pale * 27 + grain * 0.72 - edgeShade, 202 + light * 0.69, lawn)
      data[index + 2] = mix(88 + pale * 37 + grain * 0.82 - edgeShade, 52 + light * 0.62 - a * 15, lawn)
      data[index + 3] = 255
    }
  }
  function stamp(x, z, rx, rz, alpha, ink) {
    const px = (x - cx + r) / pixel - 0.5,
      pz = (z - cz + r) / pixel - 0.5
    rx /= pixel
    rz /= pixel
    for (let j = max(0, floor(pz - rz)); j <= min(size - 1, pz + rz); j++)
      for (let i = max(0, floor(px - rx)); i <= min(size - 1, px + rx); i++) {
        const t = 1 - ((i - px) / rx) ** 2 - ((j - pz) / rz) ** 2
        if (t < 0) continue
        const weight = alpha * (ink ? sat(t * 4) : t * t),
          k = (j * size + i) * 4
        for (let c = 0; c < 3; c++) data[k + c] = mix(data[k + c], ink ? ink[c] : 0, weight)
      }
  }
  // Scatter occasional shell fragments and little groups of ground-cover leaves.
  for (let n = 0; n < r * r * 9; n++) {
    const x = cx + (2 * random() - 1) * r,
      z = cz + (2 * random() - 1) * r
    if ((x - cx) ** 2 + (z - cz) ** 2 > r * r) continue
    const sand = trail(x, z) < 0
    const ink = sand
      ? random() < 0.56
        ? [255, 240, 181]
        : [192, 121, 62]
      : random() < 0.5
        ? [81, 152, 45]
        : [203, 239, 83]
    const s = 0.042 + random() ** 2 * 0.083
    stamp(x, z, s, s * (0.46 + random() * 0.46), sand ? 0.54 : 0.45, ink)
    if (random() < 0.41) stamp(x + s * 1.72, z + s, s * 0.5, s * 0.5, 0.41, ink)
  }
  for (const [x, z, s, a] of shade) stamp(x, z, s, s * 0.91, a)
  const texture = new T.DataTexture(new Uint8Array(data.buffer), size, size)
  texture.colorSpace = T.SRGBColorSpace
  texture.generateMipmaps = true
  texture.minFilter = T.LinearMipmapLinearFilter
  texture.magFilter = T.LinearFilter
  texture.anisotropy = 4
  texture.needsUpdate = true
  return texture
}

class Surface {
  p = []
  c = []
  idx = []
  point(x, y, z, tone, k = 1) {
    const color = new T.Color(tone)
    this.c.push(color.r * k, color.g * k, color.b * k)
    this.p.push(x, y, z)
    return this.p.length / 3 - 1
  }
  rock(x, y, z, rx, h, rz, tone, angle, geo = stone) {
    const pos = geo.attributes.position,
      start = this.p.length / 3
    for (let i = 0; i < pos.count; i++) {
      const a = pos.getX(i) * rx,
        b = pos.getZ(i) * rz,
        t = pos.getY(i)
      this.point(
        x + a * cos(angle) - b * sin(angle),
        y + t * h,
        z + a * sin(angle) + b * cos(angle),
        tone,
        0.86 + t * 0.36,
      )
      this.idx.push(start + i)
    }
  }
  mesh(mat) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(this.p, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(this.c, 3))
    geo.setIndex(this.idx)
    geo.computeVertexNormals()
    const m = new T.Mesh(geo, mat)
    m.receiveShadow = mat.isMeshStandardMaterial === true
    return m
  }
}

function createIsland(scene, isle, paths, palms, plants, materials, index) {
  const { x: cx, y, z: cz, r } = isle,
    random = rng(index * 1257 + 9457)
  const pick = (arr) => arr[floor(random() * arr.length)]
  const shade = [],
    trail = routes(isle, paths)
  const cliff = new Surface(),
    surf = new Surface(),
    details = new Surface()
  const count = Math.max(62, Math.round(r * 7.5)),
    seed = random() * tau
  const height = y - sea
  const section = (a) =>
    0.24 * sin(a * 5 + seed) + 0.18 * sin(a * 11) + 0.1 * cos(a * 17 - seed) + 0.07 * sin(a * 35)
  const waterWidth = (a) => r + 0.23 + section(a) * 0.8
  // Paired shelves, undercut sandstone bands and a scalloped overhanging turf lip.
  const layers = [
    [0, 0, 0, 0x98d537],
    [0.092, 0.045, 0.01, 0xabe641],
    [0.143, 0.15, 0.05, 0x8fd62c],
    [0.124, 0.32, 0.11, 0x5fb727],
    [0.055, 0.45, 0.12, 0x367626],
    [-0.106, 0.49, 0.12, 0x954321],
    [-0.066, 0.6, 0.122, 0xcb6e38],
    [-0.038, 0.77, 0.137, 0xe5904b],
  ]
  const bands = max(1, Math.round((height - 1.34) / 1.76))
  for (let i = 0; i < bands; i++) {
    const d = 0.81 + ((height - 1.35) * i) / bands,
      h = (height - 1.35) / bands
    layers.push(
      [-0.01, d + h * 0.68, 0.14, 0xd3773b],
      [-0.058, d + h * 0.82, 0.14, 0xb85b32],
      [-0.129, d + h * 0.9, 0.14, 0xaa522d],
      [-0.025, d + h, 0.14, 0xe48c4b],
    )
  }
  layers.push(
    [0.18, height - 0.32, 0.06, 0xf3b969],
    [0.23, height, 0, 0xd99850],
    [0.33, height + 0.6, 0, 0x927757],
  )
  const connect = (data, start) => {
    for (let j = 0; j < count; j++) {
      const a = start + j,
        b = start + ((j + 1) % count)
      data.idx.push(a - count, b - count, a, b - count, b, a)
    }
  }
  for (const [level, [dr, d, amp, tone]] of layers.entries()) {
    for (let j = 0; j < count; j++) {
      const a = (tau * j) / count,
        v = section(a)
      const xz = r + dr + v * min(0.8, d * 0.35) + min(0.07, d * 0.076) * sin(23 * a + seed + d * 0.17)
      const dy = amp * (sin(a * 6 + seed) * 0.44 + sin(a * 13 + d * 0.27) * 0.65 + cos(a * 26) * 0.31)
      const k = 1 + 0.064 * cos(5 * a) + 0.066 * cos(a * 17 + d * 0.7) + 0.04 * sin(42 * a)
      cliff.point(cx + xz * cos(a), y - d + dy, cz + xz * sin(a), tone, k)
    }
    if (level) connect(cliff, level * count)
  }
  const tide = [
    [-0.14, 0x75dfdc],
    [0.39, 0x87eee3],
    [0.72, 0xe7fffa],
    [0.89, 0xfbffff],
    [1.07, 0x60e0de],
  ]
  for (let i = 0; i < tide.length; i++) {
    for (let j = 0; j < count; j++) {
      const a = (tau * j) / count
      const radius =
        waterWidth(a) + tide[i][0] * (1 + 0.17 * sin(a * 21) + 0.19 * cos(a * 35) + 0.2 * sin(a * 4))
      surf.point(cx + radius * cos(a), sea + 0.045, cz + radius * sin(a), tide[i][1])
    }
    if (i) connect(surf, i * count)
  }
  // Chunky orthogonal fractures and trailing vines break up the silhouette.
  for (let i = 0; i < r * 3.4; i++) {
    const a = (tau * (i + random() * 0.71)) / floor(r * 3.4),
      c = cos(a),
      s = sin(a)
    const size = 0.32 + 0.84 * random()
    const radius = waterWidth(a) + 0.36 * random()
    cliff.rock(
      cx + radius * c,
      sea,
      cz + radius * s,
      size * 0.9,
      size * 0.83,
      size * 1.22,
      pick([0x918579, 0xa98865, 0x778d88, 0xd3b17f]),
      -a,
    )
    if (random() < 0.56) {
      const drop = 0.66 + random() * 1.34
      const length = floor(drop * 4.4)
      for (let j = 0; j < length; j++) {
        const b = a + ((j % 2 ? 0.11 : -0.11) + sin(a * 4) * j * 0.048) / r,
          h = y - 0.3 - (j * drop) / length
        const k = (1 - (0.62 * j) / length) * 0.305,
          u = r + 0.09 + section(b) * min(0.8, (y - h) * 0.35)
        cliff.rock(
          cx + u * cos(b),
          h,
          cz + u * sin(b),
          k * 0.66,
          k * 1.29,
          k,
          pick([0x389831, 0x70bf27, 0x338d37]),
          -b,
          leaf,
        )
      }
    }
  }

  // Short painted grass fans and tropical blooms reveal the scale of the paths.
  function fan(x, z, s) {
    const a = random() * tau
    const tint = pick([0xa8df32, 0xcdea49, 0x86cc1b, 0x76c32e])
    for (let j = 0; j < 5; j++) {
      const u = a + j * 2.4,
        c = cos(u),
        v = sin(u),
        w = s * 0.156
      const l = s * (0.32 + random() * 0.65),
        h = s * (0.42 + random() * 0.74)
      const k = details.point(x - w * v, y - 0.014, z + w * c, 0x4e952d)
      details.point(x + w * v, y - 0.014, z - w * c, 0x5ca82c)
      details.point(x + l * c, y + h, z + l * v, tint)
      details.idx.push(k, k + 1, k + 2)
    }
    shade.push([x, z, s * 1.22, 0.17])
  }
  for (let i = 0; i < r * r * 2; i++) {
    const a = random() * tau,
      b = (r - 0.18) * sqrt(random())
    const x = cx + b * cos(a),
      z = cz + b * sin(a),
      d = trail(x, z)
    if (d < 0.04) {
      if (random() < 0.28 && d < -0.3) {
        const s = 0.035 + random() * 0.087
        details.rock(
          x,
          y + 0.003,
          z,
          s,
          0.011 + s * 0.09,
          s * 0.8,
          pick([0xedb15b, 0xffe9af, 0xfcda95]),
          a,
          leaf,
        )
      }
    } else {
      const s = 0.105 + random() * 0.19
      fan(x, z, s)
      if (random() < 0.32) fan(x + s, z - s * 0.62, s * 0.72)
    }
  }
  const sites = []
  function plant(kind, x, z, s, v, rot) {
    const mesh = plants.garden[kind](v)
    mesh.position.set(x, y - 0.038, z)
    mesh.rotation.y = rot
    mesh.scale.setScalar(s)
    mesh.castShadow = false
    shade.push([x, z, s * (kind === 'brush' ? 1.18 : 0.56), 0.34])
    plants.small.push({ mesh, s })
    scene.add(mesh)
  }
  for (const p of palms) {
    if (Math.hypot(p.x - cx, p.z - cz) > r + 0.25) continue
    shade.push([p.x, p.z, p.s * 1.35, 0.33])
    sites.push(p)
  }
  // A low frame of hibiscus on either side of the opening view, leaving the
  // three heading choices visible beyond the little sandy clearing.
  if (isle.id === 'start') {
    for (const [x, z, s, v, kind] of [
      [-3.69, 2.63, 1.17, 0, 'flower'],
      [-4.43, 3.03, 1.22, 2, 'brush'],
      [-3.57, 4.23, 0.9, 0, 'fern'],
      [-4.56, 5.78, 0.94, 1, 'brush'],
      [-5.25, 1.44, 0.84, 1, 'flower'],
      [-6.11, 1.2, 1.14, 0, 'brush'],
      [3.57, 3.1, 1.15, 2, 'flower'],
      [4.15, 2.89, 0.87, 1, 'brush'],
      [4.3, 4.8, 1.27, 2, 'brush'],
      [3.62, 5.11, 0.96, 1, 'flower'],
      [5.12, 1.18, 1.02, 1, 'fern'],
      [6.47, 0.98, 1.15, 0, 'brush'],
      [-4.49, -8.49, 1.06, 0, 'brush'],
      [4.56, -8.36, 1.12, 1, 'brush'],
      [-4.37, -7.56, 0.93, 2, 'flower'],
      [4.22, -7.51, 1.01, 0, 'flower'],
      [-5.32, -9.32, 1.29, 1, 'brush'],
      [5.69, -9.5, 1.36, 0, 'brush'],
    ]) {
      plant(kind, x, z, s, v, x > 0 ? -0.72 : 0.72)
      if (kind === 'brush') sites.push({ x, z })
    }
  }
  // Bias accents to the trail shoulders and outer rim, with open bridge mouths.
  const maxSites = sites.length + r * 1.3
  for (let t = 0; t < r * 32 && sites.length < maxSites; t++) {
    const a = random() * tau,
      b = t % 3 === 0 ? r - 0.64 - random() : (r - 0.6) * sqrt(random())
    const x = cx + b * cos(a),
      z = cz + b * sin(a),
      d = trail(x, z)
    if (d < 0.84 || (d > 2.17 && r - b > 1.9 && random() < 0.72) || Math.hypot(x, z) < 3.25) continue
    if (sites.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 2.27)) continue
    sites.push({ x, z })
    const s = 0.68 + random() * 0.54,
      v = floor(random() * 4)
    const dir = Math.atan2(trail(x - 0.12, z) - trail(x + 0.12, z), trail(x, z - 0.12) - trail(x, z + 0.12))
    if (random() < 0.33) {
      details.rock(x, y + 0.05, z, s * 0.74, s * 0.51, s * 0.65, pick([0xb39f7f, 0x9a9d85, 0x879492]), a)
      shade.push([x, z, s * 0.94, 0.31])
    } else plant('brush', x, z, s, v, a)
    if (t % 4 !== 1)
      plant(
        t % 4 === 2 ? 'fern' : 'flower',
        x + 0.57 * sin(dir),
        z + 0.57 * cos(dir),
        0.85 + random() * 0.53,
        v,
        dir,
      )
  }
  const top = new T.CircleGeometry(r, count)
  top.rotateX(-PI / 2)
  const pos = top.attributes.position
  for (let i = 0; i < pos.count; i++)
    top.attributes.uv.setXY(i, 0.5 + pos.getX(i) / (2 * r), 0.5 + pos.getZ(i) / (2 * r))
  const land = new T.Mesh(
    top,
    new T.MeshStandardMaterial({ map: ground(isle, trail, shade, random), roughness: 0.95 }),
  )
  land.position.set(cx, y, cz)
  land.receiveShadow = true
  const detail = details.mesh(materials.lit),
    coast = cliff.mesh(materials.lit),
    seafoam = surf.mesh(materials.foam)
  plants.patches.push({ isle, detail, land, coast, seafoam })
  scene.add(land, coast, seafoam, detail)
}

export function createTerrain(scene, islands, bridges, paths, palms) {
  const materials = {
    lit: new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.93 }),
    foam: new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
  }
  const plants = { garden: createGarden(), small: [], patches: [] }
  const lanes = paths.concat(
    bridges.map((b) => ({
      points: [
        [b.x1, b.z1],
        [b.x2, b.z2],
      ],
      width: b.width,
    })),
  )
  islands.forEach((isle, i) => createIsland(scene, isle, lanes, palms, plants, materials, i))
  const trees = palms.map((p) => {
    const mesh = plants.garden.palm(p.v)
    mesh.position.set(p.x, p.y, p.z)
    mesh.scale.setScalar(p.s)
    scene.add(mesh)
    const opaque = mesh.material,
      ghost = opaque.clone()
    ghost.transparent = true
    ghost.depthWrite = false
    ghost.forceSinglePass = true
    return { mesh, opaque, ghost, ...p }
  })
  return (camera, player) => {
    const c = camera.position,
      p = player.position || player
    const dx = c.x - p.x,
      dz = c.z - p.z,
      d2 = dx * dx + dz * dz
    const far = scene.fog?.far ?? camera.far
    for (const { mesh, s } of plants.small) {
      const dist = c.distanceTo(mesh.position)
      const k = ease((34 - dist) * 0.09) * ease((dist - 0.66) * 0.65)
      mesh.visible = k > 0.01
      if (mesh.visible) mesh.scale.setScalar(s * k)
    }
    for (const { isle, detail, land, coast, seafoam } of plants.patches) {
      const dist = Math.hypot(isle.x - c.x, isle.z - c.z) - isle.r
      detail.visible = dist < 32
      land.visible = coast.visible = seafoam.visible = dist < far + 2
    }
    for (const { mesh, opaque, ghost, x, y, z, s, v } of trees) {
      mesh.visible = c.distanceTo(mesh.position) < far + 4 * s
      if (!mesh.visible) continue
      // A narrow trunk and a broad crown occlude the orbit camera at different heights.
      const lean = [0.91, -0.85, 0.65, -1.03][v] * s,
        dy = c.y - p.y - 1.75
      const t = sat(((x - p.x) * dx + (z - p.z) * dz) / (d2 || 1))
      const h = p.y + 1.75 + dy * t - y
      const trunk = Math.hypot(x + lean * ease(h / (4.6 * s)) - p.x - dx * t, z - p.z - dz * t)
      const block =
        ease(t * 12) *
        ease((5.5 * s - h) / s) *
        ease((h + 0.6) / 0.7) *
        ease((1.63 * s + 0.24 * t - trunk) / 0.74)
      const ax = x + lean - p.x,
        ay = y + 4.93 * s - p.y - 1.75,
        az = z - p.z
      const u = sat((ax * dx + ay * dy + az * dz) / (d2 + dy * dy))
      const crown = Math.hypot(ax - u * dx, ay - u * dy, az - u * dz)
      const opacity = 1 - max(block, ease(u * 7) * ease((3.5 * s - crown) / s))
      mesh.visible = opacity > 0.006
      mesh.material = opacity > 0.995 ? opaque : ghost
      ghost.opacity = opacity
    }
  }
}
