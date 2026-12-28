import * as T from 'three'
import { byId } from './collection.js'
import { tintBird, undyed } from './plumage.js'
import { garment } from './garments.js'
import { millinery } from './millinery.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { build, v, sin, cos, PI, TAU } from './home-shapes.js'

// Bind pose measurements in the same 175 units/m as flock.js. +X is forward.
// Eye pivot, back of head at eye level, half-width, bridge lift, crown seat, crest height.
const faces = {
  macaw: [88, 273, 56, -45, 84, 29, 339, 382],
  conure: [82, 267, 55, -44, 79, 16, 332, 358],
  cockatiel: [79, 256, 54, -46, 76, 14, 317, 409],
  lovebird: [82, 265, 61, -59, 88, 21, 334, 345],
  galah: [84, 258, 57, -46, 82, 17, 324, 362],
  lorikeet: [79, 255, 51, -40, 73, 14, 318, 319],
  eclectus: [86, 276, 57, -49, 81, 21, 342, 342],
  hyacinth: [90, 275, 59, -48, 88, 34, 342, 342],
  bluegold: [89, 276, 57, -47, 87, 30, 341, 355],
  cockatoo: [84, 269, 58, -47, 83, 21, 338, 431],
  grey: [83, 264, 57, -45, 81, 19, 330, 330],
  budgie: [78, 242, 50, -37, 72, 8, 304, 304],
}

const sides = [-1, 1],
  ivory = 0xfffbe9
const worn = new WeakMap()
let flock

export function registerFlock(cast) {
  flock = cast
}

const slots = ['eyes', 'head', 'neck', 'body', 'plumage']
export function wearAccessory(bird, id, outfit) {
  if (!faces[id]) return
  if (typeof outfit === 'string') outfit = { [byId.get(outfit)?.slot]: outfit }
  const prior = worn.get(bird) || new Map()
  for (const slot of slots) {
    const piece = byId.get(outfit?.[slot])
    const item = piece?.slot === slot ? piece : null
    const prev = prior.get(slot)
    if (prev?.item === item?.id && prev?.id === id) continue
    if (prev?.group) {
      prev.group.removeFromParent()
      for (const mesh of prev.group.children) {
        mesh.geometry.dispose()
        mesh.material.dispose()
      }
    }
    if (prev) prior.delete(slot)
    if (slot === 'plumage' && (item || prev)) tintBird(bird, item)
    if (slot === 'body') {
      // Fold down the raised dorsal feather decals under a fitted garment.
      const feathers = bird.getObjectByName('Sapphire mantle')
      if (feathers) feathers.visible = !item
    }
    if (!item) continue
    const entry = { id, item: item.id }
    prior.set(slot, entry)
    if (slot === 'plumage') continue
    const bone = bird.getObjectByName(slot === 'head' || slot === 'eyes' ? 'Head' : 'Chest')
    const rig = bird.getObjectByProperty('isSkinnedMesh', true).skeleton
    const group = makeAccessory(id, item)
    // Use the rest transform even when equipping in the middle of a flap.
    group.userData.dressSlot = slot
    group.scale.setScalar(1 / 175)
    group.applyMatrix4(rig.boneInverses[rig.bones.indexOf(bone)])
    bone.add(group)
    entry.group = group
  }
  if (prior.size) worn.set(bird, prior)
  else worn.delete(bird)
}
function makeAccessory(id, item) {
  const frame = build('Accessory')
  const glass = build('Lenses')
  const face = faces[id]
  if (item.shape === 'bow') ribbon(frame, face, item.colors)
  else if (item.shape === 'crown') coronet(frame, face, item.colors)
  else if (item.slot === 'head') millinery(frame, face, item)
  else if (item.slot === 'eyes') glasses(frame, glass, face, item)
  else garment(frame, id, item)
  const group = frame.finish()
  const satin =
    item.slot === 'body' || item.slot === 'neck' || (item.slot === 'head' && item.shape !== 'crown')
  group.children[0].material = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: satin ? 0.63 : 0.32,
    metalness: satin ? 0 : 0.2,
    side: T.DoubleSide,
  })
  if (item.slot === 'eyes') {
    const lens = glass.finish(false).children[0]
    lens.material = new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.09,
      transparent: true,
      opacity: ['diva', 'smoke'].includes(item.id)
        ? 0.69
        : item.shape === 'aviator'
          ? 0.39
          : item.shape === 'round'
            ? 0.1
            : 0.22,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
    })
    group.add(lens)
  }
  return group
}

function ribbon(frame, [eye, , , , width, , seat], [scarlet, ivory, gold]) {
  const cherry = new T.Color(scarlet).multiplyScalar(0.81).getHex(),
    claret = new T.Color(scarlet).multiplyScalar(0.46).getHex()
  const k = width / 82,
    x = eye - 6,
    y = seat + 18 * k
  for (const side of sides) {
    // Map a sphere into a pinched fabric loop, pleated at the knot. The
    // little discs follow that same surface on both sides of the ribbon.
    function cloth(a, b, c) {
      const t = (1 + c) / 2
      const pinch = (0.36 + 1.23 * t) * (1 - 0.22 * (1 - t) * cos(b * 7))
      return v(
        x + k * (a * 20 * pinch - 15 * t * t),
        y + k * (b * (12 + 34 * t) + 12 * t),
        side * k * (3 + 72 * t),
      )
    }
    const lobe = new T.SphereGeometry(1, 42, 24)
    const p = lobe.attributes.position
    for (let i = 0; i < p.count; i++) {
      const q = cloth(p.getX(i), p.getY(i), p.getZ(i))
      p.setXYZ(i, q.x, q.y, q.z)
    }
    lobe.computeVertexNormals()
    frame.shape(lobe, scarlet, 0, 0, 0)
    for (const [u, h] of [
      [0.23, 0.5],
      [0.44, -0.04],
      [0.37, -0.61],
      [0.75, 0.35],
      [0.79, -0.32],
      [-0.18, -0.32],
      [-0.25, 0.34],
    ]) {
      for (const normal of sides) {
        const dot = new T.CircleGeometry(1, 14)
        const d = dot.attributes.position
        for (let i = 0; i < d.count; i++) {
          const b = h + (d.getY(i) * 4.4) / (29 + 17 * u),
            c = u + d.getX(i) * 0.12
          const q = cloth(normal * Math.sqrt(Math.max(0, 1 - b * b - c * c)), b, c)
          d.setXYZ(i, q.x + normal * 0.65, q.y, q.z)
        }
        dot.computeVertexNormals()
        frame.shape(dot, ivory, 0, 0, 0)
      }
    }
    // Folded tails curve down along the temples.
    frame.oval(x - 5, y - 25 * k, side * 30 * k, 20 * k, 84 * k, 24 * k, claret, -side * 0.86)
    frame.oval(x, y - 24 * k, side * 30 * k, 18 * k, 83 * k, 22 * k, cherry, -side * 0.86)
  }
  frame.oval(x, y, 0, 36 * k, 43 * k, 38 * k, claret)
  frame.box(x + 2, y + 2, 0, 36 * k, 42 * k, 29 * k, cherry, 11 * k)
  frame.oval(x + 20 * k, y + 2, 0, 10 * k, 23 * k, 23 * k, gold)
  frame.oval(x + 24 * k, y + 2, 0, 9 * k, 16 * k, 16 * k, ivory)
}

function coronet(frame, [eye, , , , width, , seat, crest], [gold, champagne, velvet]) {
  const high = crest - seat > 24
  const x = eye - (high ? 17 : 26),
    k = width / 82,
    y = seat - (high ? 14 : 10) * k
  const r = 40 * k
  frame.oval(x, y + 15 * k, 0, 1.96 * r, 52 * k, 1.96 * r, velvet)
  // Flared wall with six pointed arches and rolled gold edges.
  const g = new T.CylinderGeometry(r + 7, r, 42 * k, 72, 4, true)
  const pos = g.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const a = Math.atan2(pos.getZ(i), pos.getX(i))
    const t = pos.getY(i) / (42 * k) + 0.5
    const point = (1 - Math.abs(Math.sin(3 * a))) ** 1.8
    pos.setY(i, k * t * (29 + 27 * point))
  }
  g.computeVertexNormals()
  frame.shape(g, gold, x, y, 0)
  for (const [height, size, tone] of [
    [0, 4, gold],
    [5, 3.3, champagne],
    [20, 2.5, champagne],
  ]) {
    frame.shape(new T.TorusGeometry(r + height * 0.19, size, 10, 48), tone, x, y + height, 0, 1, 1, 1, PI / 2)
  }
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6,
      f = cos(a),
      s = sin(a),
      turn = PI / 2 - a
    frame.oval(x + f * (r + 7), y + 56 * k, s * (r + 7), 11, 11, 11, champagne)
    frame.oval(x + f * (r + 3), y + 13, s * (r + 3), 13, 14, 7, 0xe5830b, 0, turn)
    frame.oval(x + f * (r + 6), y + 13, s * (r + 6), 10, 11, 6, i % 3 ? 0x1ecaf9 : velvet, 0, turn)
    if (i % 3) continue
    const star = new T.Shape()
    for (let j = 0; j < 10; j++) {
      const b = (j * PI) / 5,
        d = k * (j % 2 ? 8 : 16)
      if (j) star.lineTo(d * sin(b), d * cos(b))
      else star.moveTo(0, d)
    }
    star.closePath()
    const medallion = new T.ExtrudeGeometry(star, {
      depth: 2,
      bevelThickness: 1.2,
      bevelSize: 1.2,
      bevelSegments: 2,
    })
    frame.oval(x + f * (r + 5), y + 39 * k, 0, 32, 32, 7, 0xe37406, 0, turn)
    frame.shape(medallion, champagne, x + f * (r + 8), y + 39 * k, 0, 1, 1, 1, 0, turn)
  }
}
function pipe(frame, points, radius, color, segments = 18) {
  const curve = new T.CatmullRomCurve3(points)
  frame.shape(new T.TubeGeometry(curve, segments, radius, 8), color, 0, 0, 0)
}

function glasses(frame, glass, [eye, y, side, back, width, lift], { shape, colors, id }) {
  const pilot = shape === 'aviator'
  const [gold, champagne, lens] = colors
  const k = width / 82,
    r = 36 * k
  const leather = lens,
    sky = champagne,
    teal = gold,
    amber = new T.Color(gold).multiplyScalar(0.52).getHex()
  const X = eye + 26 * k,
    Z = side + (lift >= 33 ? 18 : lift >= 27 ? 13 : 10) * k
  // Eyes face outwards. Rotate each lens around its own optical centre
  // rather than placing a flat frame through the beak.
  const angle = 0.69,
    c = cos(angle),
    s = sin(angle)
  const w = pilot ? 1.12 : 1
  const hinge = []
  for (const sign of sides) {
    const rotation = PI / 2 - sign * angle
    function point(u, h, d = 0) {
      return v(X - u * s * w + d * c, y + h, sign * (Z + u * c * w + d * s))
    }
    function contour(t) {
      const a = cos(t),
        b = sin(t)
      if (shape === 'square') {
        const corner = (n) => Math.sign(n) * Math.sqrt(Math.abs(n))
        return [1.07 * corner(a), 0.84 * corner(b)]
      }
      if (shape === 'heart')
        return [1.12 * a, 0.85 * b + 0.33 * Math.abs(a) - 0.24 * Math.pow(Math.max(b, 0), 7)]
      if (shape === 'cat')
        return [a * (1 + 0.26 * Math.max(0, b)), 0.82 * b + 0.28 * a + 0.13 * Math.max(0, a)]
      if (shape === 'star') {
        const factor = 0.98 + 0.23 * sin(t * 5)
        return [a * factor, b * factor]
      }
      return [a, b]
    }
    const sculpt = shape !== 'round' && !pilot
    function ring(radius, tube, tint, d = 0) {
      if (sculpt) {
        const path = Array.from({ length: 64 }, (_, i) => {
          const [u, v] = contour((TAU * i) / 64)
          return point(u * radius * k, v * radius * k, d)
        })
        frame.shape(
          new T.TubeGeometry(new T.CatmullRomCurve3(path, true), 76, tube * k * 1.22, 8, true),
          tint,
          0,
          0,
          0,
        )
        return
      }
      const p = point(0, 0, d)
      const rim = new T.TorusGeometry(radius * k, tube * k, 10, 48)
      frame.shape(rim, tint, p.x, p.y, p.z, w, 1, 1, 0, rotation)
    }
    if (pilot) {
      ring(37, 7, leather, -4)
      ring(37, 5.6, teal, 1)
      ring(37, 2.7, sky, 5.2)
      ring(33, 1.35, champagne, 3.2)
    } else {
      ring(36, 3.8, amber)
      ring(36, 3.1, gold, 1.6)
      ring(34, 1.15, champagne, 3.2)
    }
    // A shallow curved lens and two reflected arcs leave the pupil readable.
    const disc = new T.CircleGeometry(r, 48)
    const p = disc.attributes.position
    p.setZ(0, 4)
    if (sculpt)
      for (let i = 1; i < p.count; i++) {
        const [u, h] = contour(Math.atan2(p.getY(i), -sign * p.getX(i)))
        p.setXYZ(i, -sign * u * r, h * r, 0)
      }
    disc.computeVertexNormals()
    const center = point(0, 0, 2)
    glass.shape(
      disc,
      id === 'aviator' ? 0x069ceb : pilot ? champagne : lens,
      center.x,
      center.y,
      center.z,
      w,
      1,
      1,
      0,
      rotation,
    )
    for (const [start, end, radius] of [
      [0.94, 1.78, 1.65],
      [0.63, 0.78, 1.4],
    ]) {
      const arc = []
      for (let j = 0; j <= 6; j++) {
        const a = start + ((end - start) * j) / 6
        const [u, h] = contour(a)
        arc.push(point(0.74 * r * u, 0.74 * r * h, 4))
      }
      pipe(frame, arc, radius, ivory, 8)
    }
    const h = point(r * contour(0)[0], r * contour(0)[1])
    frame.box(h.x, h.y, h.z, 12, 17, 12, pilot ? gold : amber, 3, 0, rotation)
    frame.oval(h.x + 3, h.y, h.z + sign * 5, 7, 7, 5, champagne)
    const phi = Math.min(0.74, (lift + 2) / 50)
    const [u, vh] = contour(PI - phi)
    hinge.push(point(u * r, vh * r, 1))

    // Follow the skull from the temple to the clasp at the nape.
    const outline = [
      h,
      v(eye - 20, y + 1, sign * (width + 14)),
      v(26, y, sign * (width + 6)),
      v(-7, y - 2, sign * (width - 3)),
      v(back + 6, y - 5, sign * (width * 0.57)),
      v(back - 7, y - 6, 0),
    ]
    const strap = new T.TubeGeometry(new T.CatmullRomCurve3(outline), 32, pilot ? 3.7 : 2.6, 10)
    if (pilot) {
      const pos = strap.attributes.position
      const path = strap.parameters.path
      for (let j = 0; j <= 32; j++) {
        const cy = path.getPointAt(j / 32).y
        for (let i = j * 11; i < (j + 1) * 11; i++) pos.setY(i, cy + (pos.getY(i) - cy) * 2.8)
      }
      strap.computeVertexNormals()
    }
    frame.shape(strap, pilot ? leather : gold, 0, 0, 0)
    if (pilot) {
      for (const dy of [-7, 7]) {
        pipe(
          frame,
          outline.map((p) => v(p.x, p.y + dy, p.z)),
          3.1,
          teal,
          28,
        )
      }
      frame.box(33, y, sign * (width + 6), 16, 24, 11, gold, 2)
      frame.box(33, y, sign * (width + 9), 10, 17, 8, leather, 1.5)
    }
  }
  const bridgeY = y + lift + (pilot ? 10 : 7)
  const tip = X + 18 * k,
    gap = hinge[1].z * 0.58
  const arch = [
    hinge[0],
    v(tip, bridgeY - 4, -gap),
    v(tip + 3, bridgeY, 0),
    v(tip, bridgeY - 4, gap),
    hinge[1],
  ]
  pipe(frame, arch, pilot ? 6.4 : 3.7, pilot ? leather : gold)
  pipe(
    frame,
    arch.map((p) => v(p.x + 2, p.y + (pilot ? 5 : 2), p.z)),
    pilot ? 2.4 : 1.3,
    pilot ? sky : champagne,
  )
  frame.box(back - 8, y - 6, 0, 11, pilot ? 26 : 13, pilot ? 25 : 17, gold, 3)
  frame.oval(back - 13, y - 6, 0, 6, pilot ? 15 : 8, pilot ? 15 : 8, pilot ? sky : ivory)
}

const previews = new WeakMap()
function studio(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true })
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 20)
  const scene = new T.Scene()
  scene.add(new T.HemisphereLight(0xecfaff, 0xffc7bb, 1.64))
  for (const [x, y, z, color, intensity] of [
    [4, 6, -1, 0xfff4dd, 2.12],
    [2, 2, 5, 0xd1f1ff, 0.79],
    [-4, 2, -2, 0xffefbc, 2.28],
  ]) {
    const light = new T.DirectionalLight(color, intensity)
    light.position.set(x, y, z)
    scene.add(light)
  }
  const state = { renderer, camera, scene }
  previews.set(canvas, state)
  return state
}

function clearModel(state) {
  const bird = state.bird
  if (!bird) return
  wearAccessory(bird, state.id, '')
  bird.removeFromParent()
  bird.traverse((o) => o.skeleton?.dispose())
  state.bird = null
}

export function disposePreview(canvas) {
  const state = previews.get(canvas)
  if (!state) return
  clearModel(state)
  state.renderer.dispose()
  previews.delete(canvas)
}

export async function previewBird(canvas, id, item, yaw = 0) {
  const source = flock?.[id]?.scene
  if (!source) return
  const state = previews.get(canvas) || studio(canvas)
  const { renderer, scene, camera } = state
  if (state.source !== source) {
    clearModel(state)
    // Drop the copied accessories without disposing buffers owned by the
    // game. Rebase preview colours to the original, undyed GLB.
    const bird = clone(source)
    const copied = []
    bird.traverse((o) => {
      if (o.userData.dressSlot) copied.push(o)
      if (o.isMesh) o.geometry = undyed(o.geometry)
    })
    for (const o of copied) o.removeFromParent()
    const mantle = bird.getObjectByName('Sapphire mantle')
    if (mantle) mantle.visible = true
    bird.position.set(0, 0, 0)
    bird.getObjectByProperty('isSkinnedMesh', true).pose()
    state.source = source
    state.id = id
    state.bird = bird
    scene.add(bird)
  }
  wearAccessory(state.bird, id, item)
  const w = canvas.clientWidth || canvas.width,
    h = canvas.clientHeight || canvas.height
  const ratio = w / h,
    dpr = Math.min(2, window.devicePixelRatio || 1, 900 / Math.max(w, h))
  renderer.setSize(Math.round(w * dpr), Math.round(h * dpr), false)
  const [, , , , , , seat, crest] = faces[id]
  const angle = 0.47 + yaw
  // Frame the entire bird including the long tail. Keep the feet and
  // crown steady while items change and the preview turns.
  const high = Math.max(crest, seat + 82)
  const long = ['macaw', 'hyacinth', 'bluegold', 'cockatiel', 'budgie', 'lorikeet', 'conure'].includes(id)
  const tilt = 0.125 * Math.max(0, cos(angle))
  const across = Math.abs(sin(angle)),
    fromSide = Math.abs(cos(angle))
  const span = Math.max(145, across * (long ? 242 : 186) + fromSide * 84) + 11
  const half = Math.max(span / ratio, (high + 40) / 1.72) / 175
  camera.left = -(camera.right = half * ratio)
  camera.bottom = -(camera.top = half)
  camera.updateProjectionMatrix()
  // The feet share a bind pivot across the flock. Project the sole
  // onto the podium at 89.5% of the canvas even as the yaw changes.
  const center = long ? -35 : 7
  const focusY = 2 * half * 175 * 0.395 * Math.hypot(1, tilt) - 25 - (12 - center) * cos(angle) * tilt
  const target = v(center, focusY, 0).divideScalar(175)
  camera.position.copy(target).add(v(5 * cos(angle), 5 * tilt, 5 * sin(angle)))
  camera.lookAt(target)
  renderer.render(scene, camera)
}
