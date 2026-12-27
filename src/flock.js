// Additional members of the flock reuse the two original Blender armatures.
// In the bind mesh +X points forward, +Y is up, and 175 sketch units = 1 m.
import * as T from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { build, v, PI, sin, cos } from './home-shapes.js'
import { flightForms, dressHead } from './flight-feathers.js'

const unit = 175
const sat = (x) => Math.max(0, Math.min(1, x))
const ease = (a, b, x) => T.MathUtils.smoothstep(x, a, b)
const pairs = [-1, 1]
const types = {
  ...flightForms,
  bluegold: {
    base: 'macaw',
    body: [1.01, 1.04, 1.025],
    head: [1.02, 0.99, 1.02, 3],
    bill: 1.07,
    tail: [1.06, 0.94, 1.19],
    iris: 0xd9a03b,
    brow: 0xe2ba83,
    ring: 0xfff2d3,
    wing: [
      [0x092259, 0x1d4bbc],
      [0x12378a, 0x178ddf],
      [0x005191, 0x11b6ef],
      [0x007794, 0x22c8ef],
    ],
  },
  cockatoo: {
    base: 'conure',
    body: [1.076, 1.02, 1.084],
    head: [1.036, 1.05, 1.05, 1],
    bill: 1.21,
    tail: [0.68, 0.66, 1.55],
    iris: 0x785946,
    brow: 0xb2a393,
    ring: 0x82bcd4,
    wing: [
      [0xc6984b, 0xffe476],
      [0xe7c777, 0xffecab],
      [0xb7b1bc, 0xfffbee],
      [0xc6bdc1, 0xfffdf6],
    ],
  },
  grey: {
    base: 'conure',
    body: [1.054, 0.973, 1.05],
    head: [1.01, 1.02, 1.03, -4],
    bill: 1.16,
    tail: [0.635, 0.72, 1.67],
    iris: 0xffce49,
    brow: 0x727282,
    ring: 0xfff8e9,
    wing: [
      [0x272a40, 0x323142],
      [0x313548, 0x606478],
      [0x42445e, 0x9093a9],
      [0x53556a, 0xb0b1bc],
    ],
  },
  budgie: {
    base: 'conure',
    body: [0.837, 0.893, 0.866],
    head: [0.91, 0.944, 0.91, -24],
    bill: 0.79,
    tail: [1.18, 1.12, 0.7],
    iris: 0x524284,
    brow: 0xb0780c,
    ring: 0xffe543,
    wing: [
      [0x113453, 0x085379],
      [0x192638, 0x3b633d],
      [0x192938, 0x314449],
      [0x26323b, 0x272941],
    ],
  },
}

// Blender exports many disjoint feathers as a single skinned mesh. Find each
// connected piece once so the brush can follow that feather's actual silhouette.
function pieces(g) {
  const { position: p } = g.attributes,
    indices = g.index.array
  const leader = Int32Array.from({ length: p.count }, (_, i) => i)
  function find(i) {
    while (i !== leader[i]) i = leader[i] = leader[leader[i]]
    return i
  }
  for (let i = 0; i < indices.length; i += 3) {
    const a = find(indices[i])
    leader[find(indices[i + 1])] = a
    leader[find(indices[i + 2])] = a
  }
  const all = new Map(),
    point = v()
  for (let i = 0; i < p.count; i++) {
    const id = find(i)
    if (!all.has(id)) all.set(id, { indices: [], box: new T.Box3() })
    const part = all.get(id)
    part.indices.push(i)
    part.box.expandByPoint(point.fromBufferAttribute(p, i).multiplyScalar(unit))
  }
  return Array.from(all.values())
}
const tone = new T.Color(),
  to = new T.Color()
function grad(a, b, t) {
  return tone.setHex(a).lerp(to.setHex(b), sat(t))
}
function sculpt(mesh, id, parts) {
  const spec = types[id],
    flier = flightForms[id],
    blue = id === 'bluegold',
    grey = id === 'grey',
    bud = id === 'budgie',
    white = id === 'cockatoo'
  const g = (mesh.geometry = mesh.geometry.clone())
  const { position, skinIndex, color } = g.attributes
  const [bodyX, bodyY, bodyZ] = spec.body,
    [faceX, faceY, faceZ, raise] = spec.head
  const paint = mesh.material.name
  for (const { box, indices } of parts) {
    const bone = mesh.skeleton.bones[skinIndex.getX(indices[0])].name
    if (bone.startsWith('Foot')) continue
    const c = box.getCenter(v()),
      span = box.getSize(v()),
      z0 = Math.abs(c.z)
    const head = bone === 'Head',
      eye = bone.startsWith('Eye'),
      crown = bone === 'Crown'
    const jaw = bone === 'Smile',
      mouth = head && c.x > 113
    const wings = bone.startsWith('Wing') || bone.startsWith('Fan')
    const layer = bone.startsWith('Fan')
      ? z0 < (spec.base === 'macaw' ? 77 : 71)
        ? 0
        : 1
      : c.y < 165
        ? 2
        : 3
    const mask = head && c.x > 56 && c.x < 95 && span.y > 70
    const brow = head && c.y > 284 && c.x > 62
    for (const i of indices) {
      const x = position.getX(i) * unit,
        y = position.getY(i) * unit,
        z = position.getZ(i) * unit
      let X = x,
        Y = y,
        Z = z
      const down = (box.max.y - y) / span.y,
        back = (box.max.x - x) / span.x
      const along = back * 0.48 + down * 0.52
      tone.fromBufferAttribute(color, i)
      if (wings || bone === 'Chest') {
        X = 11 + (x - 11) * bodyX
        Y = 37 + (y - 37) * bodyY
        Z = z * bodyZ
        if (wings) {
          const [start, end] = spec.wing[layer]
          grad(start, end, along * 1.07)
          if (flier) {
            // Taper the primaries independently of the folded shoulder.
            if (layer === 0 && x < 0) X += x * flier.primary * back
            if (layer === 3) Z += Math.sign(z) * flier.mantle * along
            flier.wingMark(tone, to, layer, along, x, y, z)
          }
          if (bud) {
            const stripe = ease(0.49, 0.65, along) - ease(0.73, 0.84, along)
            tone.lerp(to.setHex(layer === 0 ? 0x16a786 : 0xf6ef36), stripe)
            if (layer > 0) tone.lerp(to.setHex(0x8ad335), ease(0.83, 0.97, along))
          }
          if (grey && layer > 0) tone.lerp(to.setHex(0xcacbd2), ease(0.69, 0.99, along) * 0.59)
          if (white && layer > 0) tone.multiplyScalar(0.98 + 0.1 * along)
        } else {
          const edge = indices.length < 300 ? down : 0.62
          if (flier) flier.chest(grad, to, x, y, edge)
          else if (blue) {
            grad(0xfb7c09, 0xffdb23, 0.21 + 0.8 * edge)
            tone.lerp(to.setHex(0x057dd1), 1 - ease(-21, 12, x))
            if (y > 159 && x > 27) tone.lerp(to.setHex(0x132e3d), ease(163, 193, y))
          } else if (white) {
            grad(0xc8bec2, 0xfffbed, 0.31 + 0.69 * edge)
            tone.lerp(to.setHex(0xffdf93), 0.38 * (1 - ease(39, 100, y)))
          } else if (grey) {
            grad(0x575568, 0x9898a6, edge)
            tone.lerp(to.setHex(0xd7d7db), ease(0.55, 0.92, edge) * 0.83)
          } else {
            grad(0x029556, 0x98eb19, 0.27 + 0.55 * edge)
            tone.lerp(to.setHex(0xf8e309), ease(148, 198, y))
            if (c.x < -35) tone.lerp(to.setHex(0x1dc58f), 1 - ease(61, 148, y))
          }
        }
      } else if (bone === 'Tail') {
        const [length, drop, fan] = spec.tail
        X = -40 + (x + 40) * length
        Y = 78 + (y - 78) * drop
        Z = z * fan
        if (flier) {
          // Fan out the shorter outer rectrices, leaving the central pair long.
          X += back * flier.spread * Math.min(1, z0 / 26)
          Z += Math.sign(c.z) * flier.splay * back
          flier.tailMark(grad, to, back, z0)
        } else if (grey || white) {
          X += Math.max(0, back - 0.27) * (0.26 * span.x - 42)
          Z += Math.sign(c.z) * back * 7
          if (grey) grad(0x940828, 0xff2c27, 0.18 + 0.99 * back)
          else grad(0xffbd20, 0xfff9de, 0.26 + 0.81 * back)
        } else if (blue) {
          if (z0 >= 25) grad(0xff8c05, 0xffd742, back)
          else grad(0x0a367f, 0x08b8ed, back * (c.y < 15 ? 0.69 : 1.05))
        } else {
          if (z0 > 20) {
            X += back * 44
            grad(0x0a9350, 0xffe62c, back)
          } else grad(0x042655, 0x0e7aae, back)
        }
      } else if (head || jaw || crown || eye) {
        if (mouth || jaw) {
          const hinge = spec.base === 'macaw' ? 105 : 99
          X = hinge + (x - hinge) * spec.bill
          Y = 248 + (y - 248) * (bud ? 0.78 : 1 + 0.45 * (spec.bill - 1))
          Z = z * (0.55 + 0.45 * spec.bill)
          if (head || (jaw && c.y > 211 && c.y < 222)) {
            if (flier) {
              grad(...flier.beak, (y - 201) / 77 - 0.18 * back)
              if (id === 'hyacinth') {
                const hook = ease(128, 181, x) * (1 - ease(209, 263, y))
                X -= 11 * hook
                Y -= 16 * hook
                Z *= 1 + 0.08 * ease(129, 168, x)
              }
            } else if (bud) grad(0xf8870d, 0xffed5c, (y - 205) / 64)
            else grad(0x151429, 0x564f63, (y - 218) / 76 - 0.21 * back)
            if (span.x < 10) {
              tone.setHex(0x191624)
              if (bud) Z *= 0.55
            }
          } else if (jaw && c.y > 210 && tone.g > 0.1) tone.setHex(0xff6361)
        } else if (eye) {
          if (paint === 'Satin feathers' && (indices.length < 500 || (flier && tone.g > 0.46))) {
            tone.setHex(spec.ring)
          }
          if (paint === 'Glossy eyes' && tone.r > 0.07 && tone.g < 0.4) grad(0x211927, spec.iris, down)
        } else if (crown) {
          if (flier) {
            const [sweep, lift, width] = flier.cap
            X = 35 + sweep * (x - 35)
            Y = 303 + lift * (y - 303)
            Z = z * width
            grad(...flier.crown, back)
          } else if (blue) {
            X = 44 + (x - 44) * 0.71
            Y = 317 + (y - 317) * 0.55
            grad(0x0586b9, 0x20d990, 1 - back)
          } else {
            X = 31 + (x - 31) * 0.42
            Y = 299 + (y - 299) * 0.36
            Z = z * 0.59
            tone.setHex(grey ? 0x85828b : bud ? 0xffdf08 : 0xfff9ed)
          }
        } else if (brow) {
          tone.setHex(spec.brow)
          if (bud) Z *= 0.924
        } else if (flier) flier.face(grad, to, x, y, z, down)
        else if (mask && !white && !bud) grad(0xffedcc, 0xfffdf4, 1 - down)
        else if (blue) {
          grad(0x0869b2, 0x00afea, (y - 202) / 119)
          tone.lerp(to.setHex(0x12d883), ease(292, 334, y + Math.min(11, x * 0.16)))
          if (x > 40 && y < 230) tone.lerp(to.setHex(0x0b2d47), 1 - ease(202, 231, y))
        } else if (grey) {
          grad(0x606073, 0xaaa9b4, (y - 181) / 154)
          if (c.x < 0) tone.lerp(to.setHex(0xe4e1e9), ease(0.5, 0.89, down) * 0.51)
        } else if (white) {
          grad(0xddd4d3, 0xfffdf2, 0.34 + (0.7 * (y - 181)) / 154)
          tone.lerp(to.setHex(0xffed91), Math.exp(-(((x - 21) / 36) ** 2 + ((y - 222) / 26) ** 2)) * 0.79)
        } else {
          grad(0xf6c512, 0xffef27, (y - 169) / 102)
          tone.lerp(to.setHex(0x90db16), (1 - ease(164, 268, y)) * (1 - ease(-29, 28, x)))
        }
        X = 31 + (X - 31) * faceX
        Y = 249 + (Y - 249) * faceY + raise
        Z *= faceZ
      }
      position.setXYZ(i, X / unit, Y / unit, Z / unit)
      color.setXYZ(i, tone.r, tone.g, tone.b)
    }
  }
  g.computeVertexNormals()
  g.computeBoundingSphere()
  g.computeBoundingBox()
  mesh.frustumCulled = false
  mesh.castShadow = mesh.receiveShadow = true
}

// Raised accents are laid against the cheek surface, then attached directly
// to its moving bone. Markings stay flush during head turns and eye blinks.
function surface(mesh, bone = 'Head') {
  const g = mesh.geometry,
    p = g.attributes.position,
    index = g.index.array
  const a = v(),
    b = v(),
    c = v(),
    bins = new Map()
  for (let i = 0; i < index.length; i += 3) {
    const k = index[i]
    if (mesh.skeleton.bones[g.attributes.skinIndex.getX(k)].name !== bone) continue
    a.fromBufferAttribute(p, k).multiplyScalar(unit)
    b.fromBufferAttribute(p, index[i + 1]).multiplyScalar(unit)
    c.fromBufferAttribute(p, index[i + 2]).multiplyScalar(unit)
    if (Math.max(a.z, b.z, c.z) < 0) continue
    const from = Math.floor(Math.min(a.y, b.y, c.y) / 6),
      to = Math.floor(Math.max(a.y, b.y, c.y) / 6)
    b.sub(a)
    c.sub(a)
    const tri = [a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z]
    for (let k = from; k <= to; k++) {
      if (!bins.has(k)) bins.set(k, [])
      bins.get(k).push(tri)
    }
  }
  // Find the outermost triangle at a requested latitude. Theta = 0 is the
  // side, theta = pi/2 is the bird's back. Models are bilaterally symmetric.
  return (x, y, theta = 0) => {
    let z = 0
    const s = sin(theta),
      c = cos(theta)
    for (const [ox, oy, oz, bx, by, bz, cx, cy, cz] of bins.get(Math.floor(y / 6)) || []) {
      const a = (x - ox) * c - oz * s,
        b = bx * c + bz * s,
        d = cx * c + cz * s
      const det = b * cy - by * d
      if (Math.abs(det) < 1e-6) continue
      const u = (a * cy - (y - oy) * d) / det
      if (u < 0 || u > 1) continue
      const w = ((y - oy) * b - a * by) / det
      if (w >= 0 && w + u <= 1) z = Math.max(z, (oz + u * bz + w * cz) * c - (ox + u * bx + w * cx - x) * s)
    }
    return z
  }
}

function plumage(batch, Z, id) {
  const tiger = id === 'budgie',
    mantle = id === 'bluegold' || id === 'hyacinth'
  const origin = mantle ? 10 : 28
  const at = (y, a, relief) => {
    const r = Z(origin, y, PI * 0.5 - Math.abs(a)) + relief
    return v(origin - r * cos(a), y, r * sin(a))
  }
  if (tiger) {
    // A budgerigar's fine dark bars ripple from the lemon crown to the nape.
    for (let row = 0; row < 7; row++) {
      const coords = [],
        tri = [],
        n = 62
      for (let j = 0; j <= n; j++) {
        const u = j / n,
          a = (2 * u - 1) * (1.37 + 0.38 * sin(row * 0.49))
        const y = 291 - row * 14.4 - 6 * cos(a * 1.5) - 2.4 * cos(a * 15 + row * 0.55)
        const w = (2.58 + 0.114 * row) * Math.max(0.016, 1 - (2 * u - 1) ** 8)
        for (const d of [-1, 0, 1]) {
          const p = at(y + d * w, a, 1.47 - 0.59 * Math.abs(d))
          coords.push(p.x, p.y, p.z)
        }
        if (!j) continue
        for (const x of [3 * j - 3, 3 * j - 2]) tri.push(x, x + 3, x + 1, x + 1, x + 3, x + 4)
      }
      const g = new T.BufferGeometry()
      g.setIndex(tri)
      g.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
      g.computeVertexNormals()
      batch.shape(g, row === 0 ? 0x506027 : 0x202533, 0, 0, 0)
    }
    return
  }
  // Stagger the rows of raised scalloped feathers. Their pale rims make the
  // African grey recognisable against the much darker flight feathers.
  for (let row = 0; row < 6; row++) {
    const y = mantle ? 186 - row * 20 : 310 - row * 17
    const n = mantle ? 3 : 4
    for (let i = -n; i <= n - (row % 2); i++) {
      const a = (i + 0.5 * (row % 2)) * (mantle ? 0.302 : 0.337)
      const g = new T.SphereGeometry(1, 10, 8),
        p = g.attributes.position,
        rgb = []
      for (let k = 0; k < p.count; k++) {
        const px = p.getX(k),
          py = p.getY(k),
          pz = p.getZ(k)
        const q = at(
          y + py * (mantle ? 18 : 15),
          a + px * (mantle ? 0.188 : 0.191),
          pz * 5.32 - 0.52 + 1.63 * (1 - py),
        )
        p.setXYZ(k, q.x, q.y, q.z)
        if (id === 'hyacinth') grad(0x11127f, 0x345fff, 0.53 - py * 0.44)
        else if (mantle) grad(0x014c9d, 0x12c8f1, 0.53 - py * 0.44)
        else {
          grad(0x656579, 0xaaaab4, 0.4 - py * 0.29)
          tone.lerp(to.setHex(0xa9a7ae), ease(289, 323, q.y))
          tone.lerp(to.setHex(0xcfccd5), ease(0.61, 0.94, -py * 0.91 + 0.18 * px * px) * 0.8)
        }
        rgb.push(tone.r, tone.g, tone.b)
      }
      g.computeVertexNormals()
      g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
      batch.shape(g, 0, 0, 0, 0)
    }
  }
}

function adorn(scene, mesh, id) {
  const b = build(id + ' markings'),
    Z = surface(mesh)
  const dot = (x, y, w, h, d, col, tilt = 0) => {
    const depth = Z(x, y)
    for (const s of pairs) b.oval(x, y, s * depth, w, h, d, col, 0, 0, tilt)
  }
  function line(path, r, color) {
    for (const s of pairs) {
      const points = path.map(([x, y]) => v(x, y, s * Z(x, y)))
      const curve = new T.CatmullRomCurve3(points)
      b.shape(new T.TubeGeometry(curve, 17, r, 8), color, 0, 0, 0)
      for (const p of [points[0], points.at(-1)]) b.oval(p.x, p.y, p.z, 2 * r, 2 * r, 2 * r, color)
    }
  }
  if (id === 'bluegold') {
    for (let i = 0; i < 3; i++) {
      const points = []
      for (let j = 0; j <= 10; j++) {
        const t = j / 10
        points.push([39 + 7 * i + (59 - 10 * i) * t, 261 - i * 15 - 18 * t - 7 * sin(PI * t)])
      }
      line(points, 1.92, 0x142637)
    }
  }
  if (id === 'budgie') {
    dot(34, 210, 20, 23, 8, 0x5334dd, -0.58)
    dot(42, 203, 13, 16, 7, 0x6040f7, -0.6)
    for (const x of [39, 56, 73]) dot(x, 184 + Math.abs(x - 57) * 0.18, 8.4, 10.8, 6, 0x202239)
    b.oval(109, 248, 0, 29, 15, 53, 0x6e9bff)
    for (const s of pairs) b.oval(119, 251, s * 12, 6, 6, 6, 0x192846)
  }
  if (id === 'cockatoo') {
    for (let i = 0; i < 3; i++) dot(12 + 9 * i, 238 - 12 * i, 47 - i * 5, 14, 8, 0xffeb87, -0.22)
  }
  function attach(batch, name) {
    const bone = scene.getObjectByName(name),
      obj = batch.finish()
    obj.scale.setScalar(1 / unit)
    obj.updateMatrix()
    obj.applyMatrix4(bone.matrixWorld.clone().invert())
    obj.children[0].frustumCulled = false
    bone.add(obj)
  }
  if (id === 'budgie' || id === 'grey') plumage(b, Z, id)
  if (id === 'bluegold' || id === 'hyacinth') {
    const back = build('Sapphire mantle')
    plumage(back, surface(mesh, 'Chest'), id)
    attach(back, 'Chest')
  }
  if (flightForms[id]) dressHead(id, b, Z, attach)
  attach(b, 'Head')
  if (id === 'cockatoo') {
    const crown = build('Sulphur fan')
    for (let i = -3; i <= 3; i++) {
      const q = Math.abs(i) / 3
      const curve = new T.CatmullRomCurve3([
        v(50, 306, i * 6),
        v(26 - 14 * q, 343 - 13 * q, i * 12),
        v(13 - 31 * q, 377 - 27 * q, i * 17),
        v(22 - 60 * q, 406 - 45 * q, i * 20),
        v(47 - 109 * q, 430 - 58 * q, i * 23),
      ])
      const g = new T.SphereGeometry(1, 16, 18)
      const p = g.attributes.position,
        rgb = []
      for (let j = 0; j < p.count; j++) {
        const t = (p.getY(j) + 1) * 0.5,
          point = curve.getPoint(t),
          n = curve.getTangent(t)
        const w = 19 * (1.36 - 0.8 * t)
        point.addScaledVector(v(n.y, -n.x, 0).normalize(), w * p.getX(j))
        point.z += p.getZ(j) * 13 * (1.24 - 0.6 * t)
        p.setXYZ(j, point.x, point.y, point.z)
        grad(0xea8804, 0xffef1e, 0.08 + 0.94 * t)
        rgb.push(tone.r, tone.g, tone.b)
      }
      g.computeVertexNormals()
      g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
      crown.shape(g, 0, 0, 0, 0)
    }
    attach(crown, 'Crown')
  }
}

// The original blink clips scale each eye around its bone. Recenter those
// pivots on the new faces and offset only their own translation tracks.
function refitEyes(scene, spec, clips) {
  const [sx, sy, sz, raise] = spec.head,
    offsets = new Map()
  for (const name of ['EyeL', 'EyeR', 'Smile']) {
    const bone = scene.getObjectByName(name)
    const p = bone.getWorldPosition(v()).multiplyScalar(unit)
    const dest = v(31 + (p.x - 31) * sx, 249 + (p.y - 249) * sy + raise, p.z * sz).divideScalar(unit)
    const q = bone.parent.worldToLocal(dest)
    offsets.set(name, q.clone().sub(bone.position))
    bone.position.copy(q)
  }
  scene.updateMatrixWorld(true)
  scene.traverse((obj) => {
    if (!obj.isSkinnedMesh) return
    const sk = obj.skeleton
    sk.boneInverses = sk.boneInverses.map((inv, i) => {
      const bone = sk.bones[i]
      return offsets.has(bone.name) ? bone.matrixWorld.clone().invert() : inv
    })
  })
  return clips.map((clip) => {
    const tracks = clip.tracks.map((tr) => {
      const [name, property] = tr.name.split('.'),
        offset = offsets.get(name)
      if (property !== 'position' || !offset) return tr
      const copy = tr.clone(),
        p = copy.values
      for (let i = 0; i < p.length; i += 3) {
        p[i] += offset.x
        p[i + 1] += offset.y
        p[i + 2] += offset.z
      }
      return copy
    })
    return new T.AnimationClip(clip.name, clip.duration, tracks, clip.blendMode)
  })
}

export function expandFlock(cast) {
  const groups = new Map()
  for (const [id, spec] of Object.entries(types)) {
    const source = cast[spec.base],
      scene = clone(source.scene)
    let plumage
    scene.traverse((obj) => {
      if (!obj.isSkinnedMesh) return
      const g = obj.geometry
      if (!groups.has(g)) groups.set(g, pieces(g))
      sculpt(obj, id, groups.get(g))
      if (obj.material.name === 'Satin feathers') plumage = obj
    })
    scene.updateMatrixWorld(true)
    adorn(scene, plumage, id)
    cast[id] = { scene, animations: refitEyes(scene, spec, source.animations) }
  }
  return cast
}
