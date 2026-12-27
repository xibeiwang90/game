import * as T from 'three'
import {
  build,
  plane,
  resetMaterials,
  PI,
  sin,
  cos,
  oak,
  ivory,
  honey,
  milk,
  cocoa,
  lemon,
  tomato,
  teal,
  marine,
  blue,
} from './home-shapes.js'
import { star, bead } from './friend-forms.js'
import { colors, style, fabrics, nameplate } from './estate-fabrics.js'
import { toy } from './estate-toys.js'

const half = PI / 2,
  sides = [-1, 1]
const height = 18
const vector = (x, y, z) => new T.Vector3(x, y, z)
const cardinals = [
  [0, -1, 0],
  [1, 0, -half],
  [0, 1, PI],
  [-1, 0, half],
]
const glass = ['glass', 'orchard', 'vista', 'sky', 'map', 'orbit']

function repeat(group, map, x, y, z, w, d, scale) {
  const p = plane(group, map, x, y, z, w, d, -half)
  const uv = p.geometry.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / scale, (uv.getY(i) * d) / scale)
  return p
}
function floorMaterial(r, fabric) {
  if (['west', 'tea', 'glass', 'orchard'].includes(r.id)) return fabric.mint
  if (['pantry', 'dining'].includes(r.id)) return fabric.berry
  if (['vista', 'map', 'orbit', 'studio', 'sky'].includes(r.id)) return fabric.blue
  return fabric.wood
}

// Miter the textile at each bend. The carpet itself leads through every
// open door even when a quest marker is off to the side of the camera.
function runner(floor, r, fabric) {
  const path = r.walk.map((p) => new T.Vector2(p.x - r.x, p.z - r.z))
  const port = ([x, z]) => new T.Vector2((x * r.w) / 2, (z * r.d) / 2)
  if (r.id !== 'start') path.unshift(port(r.doors[0]))
  if (r.id !== 'goal') path.push(port(r.doors.at(-1)))
  const geometry = new T.BufferGeometry(),
    pos = [],
    uv = [],
    index = []
  let length = 0
  function side(i) {
    const d = path[i + 1].clone().sub(path[i]).normalize()
    return new T.Vector2(d.y, -d.x)
  }
  for (let i = 0; i < path.length; i++) {
    const p = path[i]
    const before = side(Math.max(i - 1, 0)),
      after = side(Math.min(path.length - 2, i))
    const edge = before.clone().add(after).normalize()
    edge.multiplyScalar(3.66 / Math.max(0.33, edge.dot(before)))
    if (i) length += path[i - 1].distanceTo(p)
    for (const t of sides) {
      pos.push(p.x + edge.x * t, 0.014, p.y + edge.y * t)
      uv.push(t > 0 ? 1 : 0, length * 0.194)
    }
    if (i) {
      const k = i * 2
      index.push(k - 2, k, k - 1, k - 1, k, k + 1)
    }
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  const m = new T.Mesh(geometry, new T.MeshStandardMaterial({ map: fabric.mats[style(r)] }))
  m.receiveShadow = true
  floor.add(m)
}

function wallUnit(r, variant, f) {
  const [wall, base, cloth] = colors(r),
    night = style(r) === 5
  const b = build('Window')
  b.box(0, height / 2, 0.15, 16, height, 0.3, wall)
  b.box(0, 1.66, 0.345, 16, 3.32, 0.11, base)
  for (let j = -4; j <= 4; j++) {
    b.box(1.83 * j, 1.629, 0.414, 0.129, 3.03, 0.127, ivory)
    b.box(1.83 * j, 10.3, 0.31, 0.066, 13.6, 0.056, ivory)
  }
  for (const [y, h, d, c] of [
    [0.25, 0.49, 0.51, ivory],
    [3.17, 0.146, 0.49, milk],
    [3.478, 0.359, 0.632, ivory],
    [16.77, 0.32, 0.6, honey],
    [17.457, 0.856, 0.927, ivory],
  ])
    b.box(0, y, d * 0.5 + 0.168, 16, h, d, c)
  b.box(-7.88, 9, 0.376, 0.51, 17.34, 0.568, ivory)
  const wide = glass.includes(r.id),
    w = wide ? 14 : 10.56,
    h = wide ? 12.88 : 10.12,
    y = wide ? 10.01 : 9.23
  b.box(0, y, 0.472, w + 0.661, h + 0.631, 0.317, ivory)
  plane(b.group, (night ? f.night : f.day)[variant], 0, y, 0.647, w, h, 0, false)
  for (const side of [-1, 0, 1]) {
    b.box((side * w) / 2, y, 0.699, 0.212, h, 0.22, milk)
    b.box(0, y + (side * h) / 2, 0.716, w, 0.19, 0.244, milk)
  }
  b.box(0, y - h / 2, 0.814, w + 1.029, 0.449, 1.22, milk, 0.078)
  if (!wide) {
    b.disc(0, y + h / 2 + 0.41, 0.98, 0.221, w + 2.11, 0.221, honey, 0, 0, half)
    for (const s of sides) {
      bead(b, s * (w / 2 + 1.15), y + h / 2 + 0.41, 0.98, 0.474, 0.474, 0.48, lemon)
      for (let j = 0; j < 4; j++) {
        const x = s * (w / 2 + 0.634 - j * 0.571)
        const color = j % 2 === 0 ? cloth : new T.Color(cloth).lerp(new T.Color(milk), 0.175)
        b.cone(x, y + 1.444, 1, 0.63, 0.384, 7.852, color, 0, 0, 0.164 * s, 9)
        b.cone(x, y - 3.87, 1, 0.385, 0.574, 3.191, color, 0, 0, -0.302 * s, 9)
      }
      b.box(s * (w / 2 + 0.31), y - 2.29, 1.137, 2.026, 0.386, 0.771, lemon, 0.093)
    }
  }
  const glow = plane(b.group, f.beam, 1.4, 0.053, 7, 15.7, 13.9, -half, false, true)
  glow.material.blending = T.AdditiveBlending
  glow.material.opacity = night ? 0.19 : 0.525
  return b.finish(false)
}

function door(r, label) {
  const b = build('Threshold')
  const [wall, base, cloth] = colors(r)
  b.box(0, 14.47, 0.16, 14, 7.06, 0.31, wall)
  for (const s of sides) {
    b.box(s * 7.363, 5.592, 0.427, 0.954, 11.206, 0.829, ivory, 0.068)
    b.box(s * 7.356, 0.812, 0.532, 1.292, 1.624, 1.173, milk, 0.113)
    b.box(s * 7.356, 10.202, 0.512, 1.403, 0.479, 1.175, honey, 0.067)
    b.box(s * 7.356, 10.733, 0.561, 1.586, 0.617, 1.199, milk, 0.084)
    star(b, 5.661 * s, 13.271, 0.817, 0.816, lemon)
  }
  b.box(0, 11.258, 0.515, 16.786, 0.797, 1.028, ivory, 0.13)
  b.box(0, 11.861, 0.526, 17.354, 0.331, 1.076, honey, 0.068)
  b.box(0, 13.545, 0.608, 9.733, 2.425, 0.616, cloth, 0.162)
  b.box(0, 13.545, 0.879, 9.396, 2.148, 0.334, ivory, 0.124)
  plane(b.group, label, 0, 13.545, 1.057, 9.11, 1.869, 0, false)
  // A second plaque at parrot height stays legible from the saddle.
  b.box(10.67, 4.994, 1.284, 6.36, 1.516, 0.392, honey, 0.119)
  plane(b.group, label, 10.67, 4.994, 1.492, 6.088, 1.244, 0, false)
  b.box(0, 17.215, 0.419, 14, 0.671, 0.676, ivory)
  b.box(0, 16.696, 0.42, 14, 0.289, 0.669, base)
  return b.finish(false)
}

function trim(r) {
  const b = build('Ceiling')
  const night = style(r) === 5
  const [, , cloth] = colors(r)
  // An open row of skylights over the conservatories, stars in the attic.
  b.box(0, height + 0.068, 0, r.w, 0.164, r.d, night ? 0x293e75 : glass.includes(r.id) ? 0xc0e7f7 : 0xffecc3)
  const count = Math.ceil(r.d / 12)
  for (let i = 0; i < count; i++) {
    const z = ((i + 0.5) / count - 0.5) * r.d
    b.box(0, 17.683, z, r.w, 0.615, 0.585, night ? blue : ivory)
    if (i % 2 === 0) {
      b.disc(0, 16.756, z, 0.123, 2.455, 0.123, honey)
      b.cone(0, 15.334, z, 0.742, 1.184, 1.061, cloth)
      b.oval(0, 14.794, z, 1.451, 0.638, 1.451, 0xffefaa)
    }
  }
  if (night)
    for (let i = 0; i < 33; i++) {
      const x = cos(i * 34.2) * r.w * 0.42,
        z = sin(i * 45.7) * r.d * 0.44
      const y = 14.593 + 2.27 * cos(i * 3.2)
      b.line(x, y, z, x, 17.95, z, 0.024, ivory)
      star(b, x, y, z, 0.612, lemon)
    }
  // A pair of overhead party garlands in the celebration rooms.
  if (['start', 'party', 'goal', 'stage', 'plush', 'dining', 'village'].includes(r.id)) {
    for (const s of sides) {
      const z = s * r.d * 0.218
      for (let i = 0; i < 29; i++) {
        const a = (i + 0.5) / 29
        const x = (a - 0.5) * r.w,
          y = 14.687 - 4.621 * sin(a * PI)
        b.box(x, y, z, r.w / 28, 0.089, 0.121, ivory, 0, 0, 0, -0.206 * cos(a * PI))
        b.cone(x, y - 0.764, z, 0.869, 0.042, 1.554, [tomato, lemon, teal, blue, milk][i % 5], 0, 0.784, 0, 4)
      }
    }
  }
  return b.finish(false)
}

function bouquet() {
  const b = build('Birthday balloons')
  for (const [x, z, y, c] of [
    [-1.03, -0.26, 7.21, tomato],
    [0.63, -0.72, 8.67, teal],
    [0.87, 0.66, 6.64, lemon],
    [-0.76, 0.38, 5.41, 0xf37297],
    [0.172, 1, 7.88, 0x56a3e6],
  ]) {
    b.line(0, 0.25, 0, x, y - 0.82, z, 0.034, ivory)
    b.cone(x, y - 0.941, z, 0.039, 0.179, 0.283, c)
    b.oval(x, y, z, 1.697, 2.122, 1.715, c)
    bead(b, x - 0.36, y + 0.464, z + 0.61, 0.302, 0.469, 0.153, milk, -0.44, -0.49, -0.42)
  }
  b.oval(0, 0.24, 0, 0.88, 0.481, 0.92, lemon)
  return b.finish(false)
}

function ramps(scene, bridge, index, f) {
  const { x1, x2, y1, y2, z1, z2, width: w } = bridge
  const root = new T.Group(),
    l = Math.hypot(x1 - x2, y1 - y2, z1 - z2)
  root.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2)
  root.lookAt(x2, y2, z2)
  scene.add(root)
  const b = build(bridge.name)
  b.box(0, -0.382, 0, w, 0.725, l, oak)
  b.box(0, 13.84, 0, w, 0.542, l, ivory)
  repeat(root, f.wood, 0, 0, 0, w, l, 21)
  if (bridge.a === 'piano' || bridge.b === 'music') {
    const n = Math.ceil(l / 1.5)
    for (let i = 0; i < n; i++) {
      const z = l * ((i + 0.5) / n - 0.5)
      b.box(0, 0.01, z, 9.112, 0.018, l / n - 0.052, ivory)
      if (i % 7 !== 2 && i % 7 !== 6 && i !== n - 1)
        b.box(2.439, 0.033, z + l / (2 * n), 4.233, 0.032, (l / n) * 0.527, 0x212137)
    }
  } else if (bridge.b === 'station' || bridge.a === 'village') {
    const n = Math.ceil(l / 1.523)
    for (let i = 0; i < n; i++) b.box(0, 0.008, l * ((i + 0.5) / n - 0.5), 6.86, 0.014, 0.842, honey)
    for (const s of sides) b.box(2.635 * s, 0.026, 0, 0.36, 0.02, l, cocoa)
  } else repeat(root, f.mats[index % 8], 0, 0.016, 0, 7.32, l, 7.32)
  const count = Math.ceil(l / 12)
  const parts = []
  for (const s of sides) {
    const p = build('Glass gallery')
    const x = (s * w) / 2
    p.box(x, 1.24, 0, 0.341, 2.471, l, teal)
    p.box(x, 2.474, 0, 0.668, 0.34, l, ivory)
    p.box(x, 13.11, 0, 0.477, 1.195, l, honey)
    for (let i = 0; i < count; i++) {
      const z = l * ((i + 0.5) / count - 0.5)
      const win = plane(
        p.group,
        (index === 8 || index === 11 ? f.night : f.day)[(i + index) % 3],
        x,
        7.59,
        z,
        l / count + 0.023,
        10.212,
        0,
        false,
      )
      win.rotation.y = -s * half
      p.box(x - 0.191 * s, 7.95, z, 0.262, 0.203, l / count, ivory)
      p.box(x - 0.191 * s, 7.422, z, 0.214, 10.293, 0.211, ivory)
    }
    for (let i = 0; i <= count; i++) {
      const z = l * (i / count - 0.5)
      p.box(x - 0.105 * s, 6.756, z, 0.63, 13.488, 0.621, ivory, 0.074)
      p.box(x - 0.105 * s, 1.16, z, 0.859, 2.32, 0.891, milk, 0.088)
      p.box(x - 0.105 * s, 11.891, z, 0.869, 0.423, 0.898, lemon, 0.068)
      if (s === 1) b.box(0, 13.125, z, w, 0.625, 0.683, ivory)
    }
    const panel = p.finish(false)
    root.add(panel)
    parts.push(panel)
  }
  root.add(b.finish(false))
  const side = vector(1, 0, 0).applyQuaternion(root.quaternion)
  const delta = vector()
  return (camera, run) => {
    const pos = root.position
    root.visible = Math.hypot(pos.x - run.x, pos.z - run.z) < 79
    if (!root.visible) return
    const d = delta.copy(camera.position).sub(pos).dot(side)
    parts[0].visible = d > 1 - w / 2
    parts[1].visible = d < w / 2 - 1
  }
}

// Exact slab test on the segment from avatar to camera, including the view
// down onto low furniture. Keep both player and the close-up NPC readable.
function occludes(camera, subject, bounds) {
  const ox = subject.x,
    oy = subject.y + 1.05,
    oz = subject.z
  let first = 0,
    last = 1
  for (const key of ['x', 'z', 'y']) {
    const p = key === 'x' ? ox : key === 'y' ? oy : oz,
      d = camera[key] - p
    const lo = bounds.min[key] - 0.78,
      hi = bounds.max[key] + 0.78
    if (Math.abs(d) < 0.0001) {
      if (p < lo || p > hi) return false
    } else {
      const a = (lo - p) / d,
        b = (hi - p) / d
      first = Math.max(first, Math.min(a, b))
      last = Math.min(last, Math.max(a, b))
      if (first > last) return false
    }
  }
  return last > 0.02
}

export function buildEstate(scene, map) {
  resetMaterials()
  const f = fabrics(),
    units = new Map(),
    items = new Map(),
    labels = new Map()
  const balloons = bouquet(),
    floating = []
  const interiors = map.islands.map((r, i) => {
    const root = new T.Group()
    root.name = r.name
    root.position.set(r.x, r.y, r.z)
    scene.add(root)
    const mat = floorMaterial(r, f)
    repeat(root, mat, 0, 0, 0, r.w, r.d, mat === f.wood ? 23 : 7.24)
    runner(root, r, f)
    root.add(trim(r))
    const under = build('Subfloor')
    under.box(0, -0.578, 0, r.w, 1.09, r.d, oak)
    root.add(under.finish(false))
    const rug = r.walk.find((p) => p.kind === 'start' || p.kind === 'end' || p.kind.startsWith('friend'))
    if (rug) {
      const cloth = plane(root, f.rugs[i % 3], rug.x - r.x, 0.032, rug.z - r.z, 18.9, 18.9, -half, true, true)
      cloth.material.transparent = false
      cloth.material.alphaTest = 0.39
    }
    const panels = cardinals.map(([sx, sz, angle]) => {
      const x = (sx * r.w) / 2,
        z = (sz * r.d) / 2
      const index = r.doors.findIndex(([a, b]) => a === sx && b === sz)
      const wall = new T.Group()
      wall.position.set(x, 0, z)
      wall.rotation.y = angle
      root.add(wall)
      const w = sx ? r.d : r.w
      const spans =
        index < 0
          ? [[-w / 2, w / 2]]
          : [
              [-w / 2, -7],
              [7, w / 2],
            ]
      if (index >= 0) {
        const next = map.islands[i + (index === 0 && i > 0 ? -1 : 1)]
        if (!labels.has(next.id)) labels.set(next.id, nameplate(next.name))
        wall.add(door(r, labels.get(next.id)))
      }
      for (const [lo, hi] of spans) {
        const n = Math.max(1, Math.round((hi - lo) / 17)),
          step = (hi - lo) / n
        for (let j = 0; j < n; j++) {
          const variant = (i + j + 3 + sx + sz) % 3
          const key = [style(r), glass.includes(r.id), variant].join()
          if (!units.has(key)) units.set(key, wallUnit(r, variant, f))
          const g = units.get(key).clone()
          g.position.x = lo + (j + 0.5) * step
          g.scale.x = step / 16
          wall.add(g)
        }
      }
      return { wall, x: x + r.x, z: z + r.z, sx, sz }
    })
    root.updateMatrixWorld()
    const objects = r.props.map((p, j) => {
      if (!items.has(p.type)) {
        const src = toy(p.type)
        items.set(p.type, { src, box: new T.Box3().setFromObject(src, true) })
      }
      const { src, box } = items.get(p.type)
      const group = src.clone()
      group.rotation.y = p.angle
      group.position.set(p.x - r.x, 0, p.z - r.z)
      group.scale.setScalar(p.s)
      root.add(group)
      group.updateMatrixWorld()
      const bounds = box.clone().applyMatrix4(group.matrixWorld)
      const shade = plane(
        root,
        f.shade,
        p.x - r.x,
        0.046,
        p.z - r.z,
        p.w * 1.68,
        p.d * 1.7,
        -half,
        false,
        true,
      )
      if (
        (['party', 'goal', 'plush', 'village', 'stage'].includes(r.id) && j % 3 === 0) ||
        p.type === 'presents'
      ) {
        const cluster = balloons.clone()
        cluster.position.set(0, p.type === 'presents' ? 2.88 : 0, -0.29)
        cluster.scale.setScalar(Math.min(1, (17.3 / p.s - cluster.position.y) / 9.9))
        group.add(cluster)
        floating.push({ cluster, k: i + j })
      }
      return { group, shade, bounds, p }
    })
    return { root, r, panels, objects, index: i }
  })
  const rampsUpdate = map.bridges.map((b, i) => ramps(scene, b, i, f))
  // Beneath each flying transfer is a miniature toy railway.
  const valleys = map.transfers.map(({ p, q }) => {
    const b = build('Model railway')
    const floor = new T.Group()
    floor.position.set((p.x + q.x) / 2, p.y - 2.67, (p.z + q.z) / 2)
    floor.rotation.y = p.x === q.x ? half : 0
    const rail = toy('engine')
    rail.scale.setScalar(0.301)
    rail.rotation.y = half
    rail.position.y = 0.46
    b.box(0, -0.52, 0, 6.08, 1, 62, cocoa)
    for (let j = -12; j <= 12; j++) b.box(0, 0.081, 2.5 * j, 4, 0.195, 0.711, honey)
    for (const s of sides) {
      b.box(1.46 * s, 0.332, 0, 0.21, 0.31, 62, cocoa)
      b.box(3.26 * s, 1.094, 0, 0.61, 2.26, 62, marine)
      b.box(3.26 * s, 2.217, 0, 0.61, 0.195, 62, teal)
      for (let i = -8; i <= 8; i++) {
        b.box(2.931 * s, 1.193, i * 3.633, 0.133, 1.77, 0.274, honey)
      }
    }
    floor.add(rail, b.finish(false))
    scene.add(floor)
    return { floor, rail }
  })
  resetMaterials()
  return (camera, run, t) => {
    const lens = camera.position
    // Only consecutive rooms have sight lines through open doorways.
    let current = 0,
      nearest = Infinity
    for (const { r, index } of interiors) {
      const d = (r.x - run.x) ** 2 + (r.z - run.z) ** 2
      if (d < nearest) {
        nearest = d
        current = index
      }
    }
    for (const { root, r, panels, objects, index } of interiors) {
      const dx = Math.abs(r.x - run.x) - r.w / 2,
        dz = Math.abs(r.z - run.z) - r.d / 2
      root.visible = Math.abs(index - current) <= 1 && Math.hypot(Math.max(0, dx), Math.max(0, dz)) < 92
      if (!root.visible) continue
      for (const { wall, x, z, sx, sz } of panels) {
        const a = (x - lens.x) * sx + (z - lens.z) * sz
        const b = (x - run.x) * sx + (z - run.z) * sz
        wall.visible = a > 1.62 && (b > 0.47 || a > 13.5)
      }
      for (const { group, shade, bounds, p } of objects) {
        const d = Math.hypot(p.x - run.x, p.z - run.z)
        group.visible = shade.visible = d < 56 && (d > 20 || !occludes(lens, run, bounds))
        group.children[0].castShadow = d < 32
      }
    }
    for (const draw of rampsUpdate) draw(camera, run)
    for (const { cluster, k } of floating) {
      cluster.rotation.z = 0.087 * sin(t * 1.44 + k)
      cluster.rotation.x = 0.077 * cos(t * 1.71 + k)
    }
    for (const { floor, rail } of valleys) {
      floor.visible = lens.distanceTo(floor.position) < 53
      rail.position.z = 23 - ((t * 4.4) % 46)
    }
  }
}
