import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const { sin, cos, PI } = Math
const vec = (x, y, z) => new T.Vector3(x, y, z)
const mix = (a, b, k) => a + (b - a) * k
const skin = 0xffb584,
  blush = 0xff937b
const color = (c) => new T.Color(c)
const up = vec(0, 1, 0)

// A continuous skin around each chain of bones. The two cross-section
// axes are transported along the finger, including under the palm.
function surface(rows, columns, material, loop = true) {
  const geo = new T.BufferGeometry(),
    stride = loop ? columns : columns + 1
  const position = new T.BufferAttribute(new Float32Array(rows * stride * 3), 3)
  const shade = new T.BufferAttribute(new Float32Array(rows * stride * 3), 3)
  const idx = []
  for (let i = 1; i < rows; i++)
    for (let j = 0; j < columns; j++) {
      const a = (i - 1) * stride + j,
        b = (i - 1) * stride + ((j + 1) % stride)
      idx.push(a, b, a + stride, b, b + stride, a + stride)
    }
  geo.setIndex(idx)
  geo.setAttribute('position', position)
  geo.setAttribute('color', shade)
  const mesh = new T.Mesh(geo, material)
  mesh.castShadow = true
  mesh.receiveShadow = false
  const pt = vec(),
    dir = vec(),
    base = vec(),
    tone = color(skin)
  const row = (i, p, x, y, w, h, c, range = PI, offset = 0) => {
    base.copy(p).addScaledVector(y, offset)
    for (let j = 0; j < stride; j++) {
      const a = range * ((2 * j) / columns - 1),
        k = i * stride + j
      const u = -sin(a),
        v = cos(a)
      dir
        .copy(x)
        .multiplyScalar(w * u)
        .addScaledVector(y, h * v)
      pt.copy(base).add(dir)
      tone.copy(c).multiplyScalar(0.95 + 0.058 * v + 0.029 * u)
      position.setXYZ(k, pt.x, pt.y, pt.z)
      shade.setXYZ(k, tone.r, tone.g, tone.b)
    }
  }
  const finish = () => {
    position.needsUpdate = true
    shade.needsUpdate = true
    geo.computeVertexNormals()
    geo.computeBoundingSphere()
  }
  return { mesh, row, finish }
}

function palm(root, mat) {
  const rings = [
    // wrist into the heel, then across the four metacarpals
    [-1.93, 6.04, -3.65, 1.24, 1.23],
    [-1.49, 5.53, -3.19, 1.2, 1.18],
    [-1.06, 5.06, -2.76, 1.17, 1.15],
    [-0.71, 4.76, -2.25, 1.43, 1.14],
    [-0.42, 4.57, -1.91, 1.86, 1.07],
    [-0.21, 4.41, -1.51, 2.18, 1.02],
    [-0.08, 4.31, -0.88, 2.39, 1.04],
    [0, 4.22, -0.32, 2.45, 1.01],
    [0.01, 4.15, 0.17, 2.48, 0.91],
    [0.01, 4.04, 0.55, 2.38, 0.79],
    [0, 4, 0.82, 2.11, 0.68],
    [0, 3.89, 1.13, 1.56, 0.47],
    [0, 3.8, 1.29, 0.46, 0.26],
    [0, 3.8, 1.33, 0.01, 0.01],
  ]
  const s = surface(rings.length, 28, mat)
  const x = vec(),
    y = vec(),
    d = vec()
  const centers = rings.map(([a, b, c]) => vec(a, b, c))
  for (let i = 0; i < rings.length; i++) {
    d.subVectors(centers[Math.min(i + 1, rings.length - 1)], centers[Math.max(i - 1, 0)]).normalize()
    x.crossVectors(up, d).normalize()
    y.crossVectors(d, x)
    s.row(i, centers[i], x, y, rings[i][3], rings[i][4], color(skin))
  }
  s.finish()
  root.add(s.mesh)
}

// Local +Y points out along the forearm. The bands, ribbed cuff and
// buttons stay together in a single static vertex-coloured draw call.
function sleeve(root, mat) {
  const parts = []
  const add = (g, c) => {
    const values = new Float32Array(g.attributes.position.count * 3)
    const rgb = color(c)
    for (let i = 0; i < values.length; i += 3) rgb.toArray(values, i)
    g.setAttribute('color', new T.BufferAttribute(values, 3))
    parts.push(g)
  }
  const ring = (y, r, h, c) => add(new T.TorusGeometry(r, h, 9, 36).rotateX(PI * 0.5).translate(0, y, 0), c)
  const drum = (y, h, r, R, c) => add(new T.CylinderGeometry(R, r, h, 36).translate(0, y, 0), c)
  const navy = 0x285bae,
    blue = 0x408ce0,
    cream = 0xfff4cb
  drum(1.84, 1.23, 1.56, 1.65, navy)
  for (let i = 0; i < 44; i++) {
    const a = (2 * PI * i) / 44
    add(new T.CylinderGeometry(0.115, 0.104, 1.14, 7).translate(1.58 * sin(a), 1.84, 1.58 * cos(a)), 0x549bea)
  }
  ring(1.28, 1.49, 0.205, navy)
  ring(1.57, 1.68, 0.073, cream)
  ring(1.81, 1.68, 0.07, cream)
  ring(2.39, 1.58, 0.197, navy)
  drum(2.76, 0.64, 1.66, 2.01, blue)
  ring(2.98, 1.76, 0.29, blue)
  drum(8.12, 10.38, 2.037, 2.54, blue)
  ring(3.39, 2.036, 0.068, navy)
  ring(3.67, 2.053, 0.079, 0xffc33f)
  ring(4.01, 2.068, 0.08, cream)
  ring(6.87, 2.214, 0.082, navy)
  for (const y of [4.74, 5.84]) {
    const z = 2.04 + (y - 3) * 0.05
    add(new T.SphereGeometry(1, 16, 10).scale(0.39, 0.39, 0.161).translate(0, y, z), navy)
    add(new T.SphereGeometry(1, 16, 10).scale(0.305, 0.305, 0.129).translate(0, y, z + 0.077), 0xffbd29)
    for (const a of [-1, 1])
      add(new T.SphereGeometry(0.05, 8, 5).translate(a * 0.094, y, z + 0.201), 0xb06528)
  }
  const cloth = new T.Mesh(mergeGeometries(parts), mat)
  cloth.position.set(-1.04, 5.01, -2.72)
  cloth.quaternion.setFromUnitVectors(up, vec(-0.564, 0.654, -0.593).normalize())
  cloth.castShadow = true
  root.add(cloth)
}

function finger(root, mat, index, origin, radius, size, fan) {
  const thumb = index === 4
  const profile = [
    [-0.25, 0.13],
    [-0.18, 0.7],
    [-0.09, 0.97],
    [0, 1.11],
    [0.23, 1.105],
    [0.47, 1.025],
    [0.76, 0.973],
    [0.92, 0.985],
    [1, 0.979],
    [1.1, 0.961],
    [1.34, 0.918],
    [1.69, 0.902],
    [1.9, 0.918],
    [2, 0.91],
    [2.13, 0.881],
    [2.4, 0.87],
    [2.68, 0.861],
    [2.91, 0.838],
    [3, 0.795],
    [3.12, 0.694],
    [3.23, 0.518],
    [3.304, 0.319],
    [3.34, 0.032],
  ]
  const s = surface(profile.length, 16, mat)
  const nail = surface(9, 10, mat, false)
  root.add(s.mesh, nail.mesh)
  const joints = [vec(...origin), vec(), vec(), vec()]
  const axes = [vec(), vec(), vec()],
    tangents = [vec(), vec(), vec()]
  const normal = vec(),
    right = vec(),
    d = vec(),
    p = vec()
  const curves = profile.map(([q]) => color(skin).lerp(color(blush), Math.max(0, q - 1.4) * 0.31))
  const ivory = color(0xffe2bd),
    pink = color(0xffb9ac),
    nailColor = color(pink)
  const a0 = vec(),
    a1 = vec()
  function section(q) {
    const i = Math.max(0, Math.min(2, Math.floor(q)))
    const a = q - i
    p.lerpVectors(joints[i], joints[i + 1], a)
    const bend = a < 0.5 ? i - 1 : i + 1
    d.copy(tangents[i])
    right.copy(axes[i])
    if (bend >= 0 && bend < 3) {
      const k = Math.max(0, 0.5 - 1.61 * Math.min(a, 1 - a))
      d.lerp(tangents[bend], k).normalize()
      right.lerp(axes[bend], k)
      // Round the crease on either side of a knuckle with a quadratic fillet.
      const joint = Math.max(bend, i)
      a0.subVectors(joints[joint - 1], joints[joint])
      a1.subVectors(joints[joint + 1], joints[joint])
      p.addScaledVector(a0.add(a1), k * k * 0.31)
    }
    normal.crossVectors(d, right).normalize()
    right.crossVectors(normal, d).normalize()
  }
  return (closed, t) => {
    const k = closed,
      u = 1 - k
    const ripple = u * 0.043 * sin(t * 3.12 - index * 0.83)
    const spread = fan * mix(1, 0.26, k)
    for (let i = 0; i < 3; i++) {
      const dir = tangents[i],
        axis = axes[i]
      let length
      if (thumb) {
        length = [1.42, 1.38, 1.17][i]
        const a = mix([0.42, 0.95, 1.44][i], [0.89, 1.91, 2.75][i], k) + ripple
        const turn = mix(-0.22, 0.08, k)
        dir.set(cos(a) * cos(turn), -sin(a), cos(a) * sin(turn))
        axis.set(sin(turn), 0, -cos(turn)).applyAxisAngle(dir, -0.69)
      } else {
        length = size * [1.54, 1.18, 1.035][i]
        const a = mix([0.731, 1.021, 1.317][i], [0.77, 1.76, 2.37][i], k) + ripple
        dir.set(sin(spread) * (i === 0 ? 1 : 0.61) - k * fan * i * 0.26, -sin(a), cos(a)).normalize()
        axis.set(1, 0, 0)
      }
      joints[i + 1].copy(joints[i]).addScaledVector(dir, length)
    }
    for (let j = 0; j < profile.length; j++) {
      const [q, width] = profile[j]
      section(q)
      s.row(j, p, right, normal, radius * width, radius * width * 0.958, curves[j])
    }
    for (let i = 0; i <= 8; i++) {
      const v = (i - 4) * 0.25
      section(2.704 + 0.342 * v)
      const w = radius * (0.86 - 0.03 * v - 0.017 * v * v)
      const arc = 0.695 * Math.sqrt(1 - 0.963 * v ** 4)
      nail.row(
        i,
        p,
        right,
        normal,
        w,
        w * 0.956,
        nailColor.copy(ivory).lerp(pink, 0.66 - 0.38 * v),
        arc,
        0.022 - 0.012 * v * v,
      )
    }
    s.finish()
    nail.finish()
  }
}

/** Palm down, fingertips towards local +Z. The caller owns placement. */
export function makeHand() {
  const root = new T.Group()
  root.name = '抓抓手'
  const hand = new T.Group()
  hand.rotation.y = -0.295
  hand.scale.x = 0.908
  root.add(hand)
  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.68 })
  palm(hand, mat)
  sleeve(hand, mat)
  const digits = [
    finger(hand, mat, 0, [-1.79, 3.88, 0.37], 0.54, 0.912, -0.413),
    finger(hand, mat, 1, [-0.627, 3.995, 0.683], 0.599, 1.009, -0.132),
    finger(hand, mat, 2, [0.586, 4.034, 0.757], 0.627, 1.037, 0.081),
    finger(hand, mat, 3, [1.76, 3.98, 0.453], 0.591, 0.989, 0.21),
    finger(hand, mat, 4, [1.57, 4.061, -1.334], 0.758, 1, 0),
  ]
  function pose(closed = 0, t = 0) {
    const k = T.MathUtils.smoothstep(closed, 0, 1)
    for (const draw of digits) draw(k, t)
  }
  pose()
  return { root, pose }
}
