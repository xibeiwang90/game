import * as T from 'three'
import {
  build,
  carpet,
  woodTexture,
  paint,
  plane,
  scenery,
  neighborhood,
  resetMaterials,
  TAU,
  PI,
  cos,
  sin,
  random,
  oak,
  honey,
  cocoa,
  ivory,
  milk,
  marine,
  moss,
  teal,
  lemon,
  tomato,
  blue,
} from './home-shapes.js'
import { furniture } from './home-furniture.js'
import { furnitureBody } from './furniture-bounds.js'

const half = PI / 2
const islands = [
  ['start', '阳光客厅', 0, 0, 34, 32],
  ['hub', '故事书房', 0, -28, 34, 24],
  ['west', '蜂蜜厨房', -31, -12, 28, 56],
  ['east', '星星卧室', 31, -12, 28, 56],
  ['goal', '音乐厅', 0, -51, 34, 22],
].map(([id, name, x, z, w, d]) => ({ id, name, x, z, w, d, y: 0, r: Math.min(w, d) / 2 }))
const feathers = islands.slice(1, 4).map((o, i) => ({ ...o, i }))
const exit = { x: 0, y: 0, z: -54 }
const obstacles = [
  { kind: 'log', x: 0, z: -9, y: 0, angle: half, scale: 1.49 },
  { kind: 'log', x: -30, z: -4, y: 0, angle: half, scale: 1.37 },
  { kind: 'gate', x: 31, z: -5, y: 0, angle: half, scale: 1.45 },
  { kind: 'gate', x: 8, z: -28, y: 0, angle: 0, scale: 1.34 },
  { kind: 'log', train: true, x: 0, z: -48.6, y: 0, angle: half, scale: 1.51 },
].map((o) => ({ ...o, toy: true }))
const paths = [
  [
    [0, 2.8],
    [0, -54],
  ],
  [
    [-31, 2.8],
    [31, 2.8],
  ],
  [
    [-31, -28],
    [31, -28],
  ],
  [
    [-31, -28],
    [-31, 2.8],
  ],
  [
    [31, -28],
    [31, 2.8],
  ],
].map((points) => ({ width: 4.68, points }))
const seeds = []
for (const { points } of paths) {
  const [[x, z], [X, Z]] = points,
    n = Math.ceil(Math.hypot(X - x, Z - z) / 2.8)
  for (let j = 0; j <= n; j++) {
    const a = x + ((X - x) * j) / n,
      c = z + ((Z - z) * j) / n
    if (Math.hypot(a, c - 2.8) < 2.5 || (Math.abs(a) < 2 && c < -34 && c > -46)) continue
    if ([...seeds, ...feathers].some((p) => Math.hypot(p.x - a, p.z - c) < 2.17)) continue
    const over = obstacles.some((o) => o.kind === 'log' && Math.hypot(o.x - a, o.z - c) < 1.65)
    seeds.push({ x: a, y: over ? 3.45 : 1.45, z: c, id: seeds.length })
  }
}
for (let j = 1; j <= 3; j++)
  seeds.push({ x: 0, y: 1.6 + ((10 * j) / 4) * (1 - j / 4), z: -36 - (9 * j) / 4, id: seeds.length })
const transfers = [{ a: 'hub', b: 'goal', p: { x: 0, z: -36, y: 0 }, q: { x: 0, z: -45, y: 0 } }]
const boxes = [],
  lintels = [],
  walls = [],
  props = [],
  seen = new Set()
export const homeMap = {
  islands,
  paths,
  bridges: [],
  palms: [],
  obstacles,
  feathers,
  transfers,
  exit,
  seeds,
  boxes,
  lintels,
  solids: [],
}

// Both wall faces share a common opening. Collision segments are generated
// alongside its trim so there can be no invisible walls across the doorways.
function wall(room, x, z, w, angle, doors = [], windows = [], art = []) {
  const A = cos(angle),
    B = sin(angle)
  const spans = []
  const cut = doors
    .map(([world, size]) => [Math.abs(A) > 0.5 ? (world - x) * A : (z - world) * B, size])
    .sort((a, b) => a[0] - b[0])
  let prev = -w / 2
  for (const [p, d] of cut) {
    // Door trim reaches 8.48 m above the floor. Preserve the clear opening
    // but stop a charged jump from crossing the solid section above it.
    const alongX = Math.abs(A) > 0.5
    lintels.push({
      x: x + A * p + B * 0.4,
      z: z - B * p + A * 0.4,
      y: 8.48,
      w: alongX ? d : 0.82,
      d: alongX ? 0.82 : d,
      h: 4.52,
    })
    spans.push([prev, p - d / 2])
    prev = p + d / 2
  }
  spans.push([prev, w / 2])
  for (const [lo, hi] of spans) {
    const u = (hi + lo) / 2
    const X = x + A * u,
      Z = z - B * u
    const key = [X.toFixed(2), Z.toFixed(2), (hi - lo).toFixed(2)].join()
    if (seen.has(key)) continue
    seen.add(key)
    boxes.push({ x: X, z: Z, w: Math.abs(A) > 0.5 ? hi - lo : 0.64, d: Math.abs(A) > 0.5 ? 0.64 : hi - lo })
  }
  walls.push({ room, x, z, w, angle, A, B, spans, doors: cut, windows, art })
}
const passage = [[0, 10.4]],
  cross = [[2.8, 9.8]],
  north = [[-28, 10]]
wall(0, 0, -16, 34, 0, passage, [-10.9], [[10.9, 7.3, 5.7]])
wall(0, 0, 16, 34, PI, [], [-8.9, 8.9], [[0, 6.89, 5.5]])
wall(0, -17, 0, 32, half, cross, [8.5], [[-11.3, 6.4, 4.3]])
wall(0, 17, 0, 32, -half, cross, [-9.2], [[11.6, 6.45, 4.5]])
wall(
  1,
  0,
  -16,
  34,
  PI,
  passage,
  [],
  [
    [10.8, 7.3, 4.65],
    [-10.8, 7.3, 4.65],
  ],
)
wall(
  1,
  0,
  -40,
  34,
  0,
  passage,
  [],
  [
    [10.8, 9.8, 3.7],
    [-10.8, 9.8, 3.7],
  ],
)
wall(1, -17, -28, 24, half, north)
wall(1, 17, -28, 24, -half, north)
for (const s of [-1, 1]) {
  const room = s < 0 ? 2 : 3
  wall(room, s * 17, -12, 56, s * half, [...cross, ...north], [], [[0, 7.11, 6.52]])
  wall(room, s * 45, -12, 56, -s * half, [], [-18.9, 19.1], [[0, 9.8, 3.5]])
  wall(room, s * 31, -40, 28, 0, [], s < 0 ? [0] : [-8.2], s > 0 ? [[6.2, 9.1, 4.5]] : [])
  wall(
    room,
    s * 31,
    16,
    28,
    PI,
    [],
    [0],
    [
      [9.7, 6.04, 4.41],
      [-9.7, 6.04, 4.41],
    ],
  )
}
wall(4, 0, -40, 34, PI, passage)
wall(4, 0, -62, 34, 0, [], [-10.2, 0, 10.2])
wall(4, -17, -51, 22, half, [], [], [[0, 9.31, 4.18]])
wall(4, 17, -51, 22, -half, [], [0])

function prop(type, x, z, w, d, a = 0) {
  const A = Math.abs(cos(a)),
    B = Math.abs(sin(a))
  const box = { x, z, w: w * A + d * B, d: d * A + w * B, ...furnitureBody(type, 0) }
  props.push({ type, x, z, w, d, a, box })
  boxes.push(box)
}
prop('sofa', -9.24, -10.94, 11.4, 4.34, 0.15)
prop('lamp', -14.8, -12.94, 1.49, 1.49)
prop('table', -7.6, -5.77, 5.58, 3.04, 0.16)
prop('console', 12.17, -13.92, 7.7, 1.79)
prop('chair', 9.5, -6.89, 4.86, 4.24, -0.54)
prop('flowers', 7.64, -11.28, 1.54, 1.54)
prop('palm', -13.9, 12.32, 2.4, 2.4)
prop('bear', 11.88, 11.56, 4.55, 3.56, -2.45)
prop('shelf', -7.1, 14.21, 7.2, 1.86, PI)
prop('smallPalm', 5.9, 12.68, 1.78, 1.78)
for (const s of [-1, 1]) {
  prop('shelf', s * 10.74, -38.63, 10.1, 1.82)
  prop('palm', s * 13.55, -35.15, 2.46, 2.46)
}
prop('desk', -10.82, -19.94, 8.73, 4.02, PI)
prop('chair', 10.12, -20.07, 4.86, 4.25, -2.53)
prop('lamp', 14.31, -19.7, 1.56, 1.56)
prop('stove', -42.32, -12.57, 16.17, 4.28, half)
prop('fridge', -42.08, -25.26, 5, 4.66, half)
prop('dinner', -31.5, 9.81, 9.21, 10.04)
prop('palm', -42.57, 12.8, 2.34, 2.34)
prop('console', -31.85, -37.97, 10, 1.8)
prop('smallPalm', -19.71, -36.55, 1.75, 1.75)
prop('table', -19.91, -11.86, 5.58, 3.04, -half)
prop('bed', 37.68, -32.85, 10.84, 12.92)
prop('nightstand', 29.81, -37.16, 3.14, 3.16)
prop('palm', 20.01, -36.79, 2.44, 2.44)
prop('shelf', 43.59, -11.7, 10.77, 1.8, -half)
prop('bear', 22.18, -17.82, 4.51, 3.48, 0.73)
prop('console', 19.24, -9.11, 7.26, 1.86, half)
prop('desk', 33.34, 12.45, 8.73, 4.02, PI)
prop('chair', 39.9, 8.32, 4.89, 4.27, -2.22)
prop('lamp', 42.57, 11.34, 1.56, 1.56)
prop('piano', -14.49, -51.64, 9.66, 3.94, half)
prop('palm', -13.83, -59.02, 2.43, 2.43)
prop('palm', 13.83, -59.02, 2.43, 2.43)
prop('sofa', 13.27, -51.57, 11.4, 4.34, -half)
prop('lamp', 14.75, -43.45, 1.56, 1.56)

const interiors = [
  [0xffdfa9, 0x6cbdb1, 0xff9953],
  [0xf2ba88, 0xa25b35, 0x40b4a0],
  [0xffe4a6, 0x8bc7a6, 0xf4573f],
  [0xc4c4f0, 0x6f8fc3, 0xe490ac],
  [0xffc59c, 0x598f9f, 0xf3a331],
]
function facade(part, view, artwork) {
  const { room, w, doors, spans, windows, art } = part
  const [paintColor, base, cloth] = interiors[room]
  const b = build(islands[room].name + ' · wall')
  const { box, disc, oval, ring } = b
  for (const [lo, hi] of spans) {
    const l = hi - lo,
      x = (lo + hi) / 2
    box(x, 6.5, 0.115, l, 13, 0.23, paintColor)
    box(x, 1.47, 0.269, l, 2.94, 0.11, base)
    box(x, 0.21, 0.383, l, 0.42, 0.22, ivory, 0.047)
    box(x, 2.96, 0.371, l, 0.28, 0.28, ivory, 0.043)
    box(x, 2.72, 0.356, l, 0.115, 0.17, ivory)
    const n = Math.ceil(l / 1.8)
    for (let i = 0; i < n; i++) {
      const p = lo + ((i + 0.5) * l) / n
      box(p, 1.45, 0.368, 0.11, 2.58, 0.147, ivory, 0.016)
      box(p, 7.86, 0.236, 0.036, 9.48, 0.016, ivory)
    }
  }
  box(0, 12.61, 0.33, w, 0.75, 0.68, ivory, 0.115)
  box(0, 12.1, 0.29, w, 0.35, 0.49, honey, 0.062)
  for (const [p, d] of doors) {
    const h = 8.63
    box(p, (13 + h) / 2, 0.115, d, 13 - h, 0.23, paintColor)
    for (const s of [-1, 1]) {
      box(p + s * (d / 2 + 0.19), h / 2, 0.34, 0.64, h, 0.62, ivory, 0.075)
      box(p + s * (d / 2 + 0.19), 0.72, 0.408, 0.86, 1.44, 0.78, milk, 0.072)
      box(p + s * (d / 2 + 0.19), h - 0.64, 0.419, 0.91, 0.42, 0.79, honey, 0.049)
      box(p + s * (d / 2 + 0.19), h - 0.21, 0.418, 1.02, 0.45, 0.81, milk, 0.063)
    }
    box(p, h + 0.19, 0.388, d + 1.45, 0.68, 0.82, ivory, 0.093)
    box(p, h + 0.62, 0.421, d + 1.97, 0.23, 0.91, honey, 0.053)
    box(p, h + 0.84, 0.423, d + 2.13, 0.24, 0.94, ivory, 0.059)
    // A round clock marks every passage.
    disc(p, 10.58, 0.388, 1.88, 0.29, 1.88, cocoa, half)
    disc(p, 10.58, 0.567, 1.62, 0.137, 1.62, ivory, half)
    for (let i = 0; i < 12; i++)
      oval(p + 0.68 * sin((i * PI) / 6), 10.58 + 0.68 * cos((i * PI) / 6), 0.648, 0.083, 0.083, 0.041, oak)
    box(p + 0.175, 10.75, 0.701, 0.08, 0.537, 0.069, marine, 0.022, 0, 0, -0.78)
    box(p - 0.17, 10.83, 0.702, 0.066, 0.666, 0.074, marine, 0.025, 0, 0, 0.58)
    oval(p, 10.58, 0.78, 0.18, 0.18, 0.08, tomato)
  }
  for (const p of windows) {
    const W = 8.3,
      H = 7.73,
      Y = 6.76
    box(p, Y, 0.27, W + 0.52, H + 0.42, 0.25, ivory, 0.074)
    const variant = (windows.indexOf(p) + room + Math.round(part.angle / half) + 3) % view.length
    plane(b.group, view[variant], p, Y, 0.418, W, H, 0, false)
    for (const t of [-1, 0, 1]) box(p + (t * W) / 2, Y, 0.505, 0.174, H, 0.2, milk, 0.034)
    for (const t of [-1, -0.17, 1]) box(p, Y + (H * t) / 2, 0.537, W, 0.178, 0.21, milk, 0.028)
    box(p, Y - H / 2, 0.65, W + 0.89, 0.34, 1.02, ivory, 0.073)
    disc(p, Y + H / 2 + 0.39, 0.76, 0.131, W + 1.62, 0.131, honey, 0, 0, half)
    for (const s of [-1, 1]) {
      oval(p + s * (W / 2 + 0.83), Y + H / 2 + 0.39, 0.76, 0.35, 0.35, 0.35, lemon)
      for (let i = 0; i < 4; i++) {
        const c = i % 2 ? cloth : new T.Color(cloth).lerp(new T.Color(ivory), 0.193)
        const q = p + s * (W / 2 + 0.29 - i * 0.41)
        b.cone(q + s * 0.09, Y + 1.19, 0.794, 0.4, 0.246, 5.93, c, 0, 0, 0.136 * s)
        b.cone(q + s * 0.15, Y - 2.94, 0.847, 0.231, 0.44, 2.7, c, 0, 0, -0.23 * s)
        b.ring(q - s * 0.306, Y + 4.15, 0.731, 0.14, 0.043, ivory, 0, half, 0)
      }
      box(p + s * (W / 2 + 0.04), Y - 1.66, 0.983, 1.46, 0.367, 0.56, lemon, 0.125)
    }
  }
  for (const [x, y, w] of art) {
    const h = w * 0.816
    box(x, y, 0.375, w + 0.47, h + 0.47, 0.27, oak, 0.073)
    box(x, y, 0.536, w + 0.16, h + 0.16, 0.088, milk)
    plane(b.group, artwork, x, y, 0.591, w - 0.34, h - 0.34, 0, true)
  }
  return b.finish(false)
}

function windowLight() {
  return paint(512, 512, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 512)
    g.addColorStop(0, '#ffeca804')
    g.addColorStop(0.3, '#fff6b870')
    g.addColorStop(0.75, '#ffdd6955')
    g.addColorStop(1, '#ffdf5900')
    c.fillStyle = g
    c.filter = 'blur(7px)'
    c.transform(1, 0, -0.321, 1, 164, 0)
    for (const x of [0, 170]) for (const y of [9, 283]) c.fillRect(x + 11, y, 145, 241)
  })
}
function shadows() {
  return paint(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 21, 64, 64, 64)
    g.addColorStop(0, '#361422b4')
    g.addColorStop(0.6, '#42112c44')
    g.addColorStop(1, '#58161f00')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
}
function tiles() {
  return paint(256, 256, (c) => {
    for (let i = 0; i < 4; i++) {
      const x = (i % 2) * 128,
        y = Math.floor(i / 2) * 128
      c.fillStyle = '#efa969'
      c.fillRect(x, y, 128, 128)
      c.fillStyle = i === 0 || i === 3 ? '#ffeacc' : '#77cabb'
      c.fillRect(x + 2, y + 2, 124, 124)
    }
  })
}
const carpets = [
  [0x126578, 0x68bdb8, 0xffe8ac, 0xf28c50],
  [0x9d3e36, 0xe28449, 0xffe7b4, 0x387d77],
  [0x6d478f, 0xad95d4, 0xfff2c9, 0xf88995],
]
function rgb(palette) {
  return palette.map((c) => '#' + c.toString(16).padStart(6, '0'))
}

export function home(scene, clock, sunset) {
  resetMaterials()
  const view = [0, 1, 2].map(neighborhood),
    artwork = scenery(true)
  const wood = woodTexture(),
    tile = tiles(),
    beam = windowLight(),
    shade = shadows()
  const textures = carpets.map((c) => carpet(rgb(c)))
  const floor = new T.Group()
  floor.name = 'Oak boards and woven rugs'
  scene.add(floor)
  for (const { id, x, z, w, d } of islands) {
    const kitchen = id === 'west',
      repeat = kitchen ? 4.6 : 19
    const tex = (kitchen ? tile : wood).clone()
    tex.wrapS = tex.wrapT = T.RepeatWrapping
    tex.repeat.set(w / repeat, d / repeat)
    tex.offset.set((x - w / 2) / repeat, (-z - d / 2) / repeat)
    tex.needsUpdate = true
    plane(floor, tex, x, 0, z, w + 0.006, d + 0.006, -half)
    const ceiling = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshBasicMaterial({ color: 0xffefd3 }))
    ceiling.position.set(x, 12.92, z)
    ceiling.rotation.x = half
    floor.add(ceiling)
  }
  for (const [index, x, z, size] of [
    [0, 0, 2.25, 14.64],
    [1, 0, -28, 16],
    [2, 31, -12, 14],
    [0, 0, -54, 14],
  ]) {
    const rug = plane(floor, textures[index], x, 0.018, z, size, size, -half, true, true)
    rug.material.alphaTest = 0.38
    rug.material.transparent = false
    rug.material.depthWrite = true
  }
  const panels = walls.map((part) => {
    const { x, z, angle, windows } = part
    const group = facade(part, view, artwork)
    for (const p of windows) {
      const light = plane(group, beam, p + 1.61, 0.038, 6.17, 12.22, 12, -half, false, true)
      light.material.blending = T.AdditiveBlending
      light.material.opacity = 0.56
      light.renderOrder = 2
    }
    group.rotation.y = angle
    group.position.set(x, 0, z)
    scene.add(group)
    return { ...part, group }
  })
  const cache = new Map()
  const objects = props.map(({ type, x, z, w, d, a, box }) => {
    const key = type + w
    let src = cache.get(key)
    if (!src) {
      src = furniture(type, w)
      cache.set(key, src)
    }
    const group = src.clone()
    group.position.set(x, 0, z)
    group.rotation.y = a
    plane(group, shade, 0, 0.029, 0, w * 1.63, d * 1.65, -half, false, true)
    scene.add(group)
    const bounds = new T.Box3().setFromObject(group)
    const maxY = bounds.max.y
    return { group, box, maxY, bounds }
  })
  resetMaterials()
  // Trim on both sides of an internal wall is hidden when the camera cuts
  // across it. Other occluders use the actual camera-to-player sight segment.
  return (camera, run, t) => {
    const a = camera.position
    const dx = a.x - run.x,
      dz = a.z - run.z
    const length = dx * dx + dz * dz
    for (const p of panels) {
      const cam = (a.x - p.x) * p.B + (a.z - p.z) * p.A
      const player = (run.x - p.x) * p.B + (run.z - p.z) * p.A
      // Keep a strip around the lens clear while strafing through a doorway.
      // The trim can obscure the bird even when the lens has just cleared the wall plane.
      p.group.visible = cam > 1.36 && (player > 0.26 || cam > 12.7)
    }
    for (const { group, box, maxY, bounds } of objects) {
      const x = box.x - run.x,
        z = box.z - run.z
      const f = length > 0 ? T.MathUtils.clamp((dx * x + dz * z) / length, 0, 1) : 0
      let near = 0,
        far = 1
      for (const [d, c, r] of [
        [dx, x, box.w / 2 + 0.72],
        [dz, z, box.d / 2 + 0.72],
      ]) {
        if (Math.abs(d) < 1e-5) {
          if (Math.abs(c) > r) far = -1
        } else {
          const p = (c - r) / d,
            q = (c + r) / d
          near = Math.max(near, Math.min(p, q))
          far = Math.min(far, Math.max(p, q))
        }
      }
      const sight = run.y + 0.6 + (a.y - run.y - 0.6) * near
      group.visible =
        x * x + z * z < 2450 &&
        bounds.distanceToPoint(a) > 1.8 &&
        !(f > 0.001 && far > near && sight < maxY + 0.33)
    }
  }
}
