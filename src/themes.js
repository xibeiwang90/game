import * as T from 'three'
import { clearance } from './barriers.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const { PI, sin, cos } = Math
const gold = 0xffb923,
  ivory = 0xfff2cb,
  teal = 0x008999,
  red = 0xe73e37,
  navy = 0x1a3447
const V = (...p) => new T.Vector3(...p)

// Merge small painted pieces, including each piano key and train wheel, into one draw call.
function workshop() {
  const parts = []
  function paint(geo, color, x, y, z, rz = 0, ry = 0, rx = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo
    const rgb = new T.Color(color)
    const n = g.attributes.position.count,
      colors = new Float32Array(3 * n)
    for (let i = 0; i < n; i++) rgb.toArray(colors, 3 * i)
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    g.rotateX(rx)
    g.rotateZ(rz)
    g.rotateY(ry)
    g.translate(x, y, z)
    g.deleteAttribute('uv')
    parts.push(g)
  }
  function box(color, x, y, z, w, h, d, r = 0.055, rz = 0, ry = 0, rx = 0) {
    paint(new RoundedBoxGeometry(w, h, d, 1, r), color, x, y, z, rz, ry, rx)
  }
  function ball(color, x, y, z, a, b = a, c = a, rz = 0) {
    paint(new T.SphereGeometry(1, 12, 8).scale(a, b, c), color, x, y, z, rz)
  }
  function tube(color, x, y, z, r, h, rz = 0, rx = 0, r2 = r) {
    paint(new T.CylinderGeometry(r2, r, h, 18), color, x, y, z, rz, 0, rx)
  }
  function model() {
    const group = new T.Group()
    const geo = mergeGeometries(parts)
    const mesh = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.65 }))
    mesh.castShadow = mesh.receiveShadow = true
    group.add(mesh)
    return group
  }
  return { box, ball, tube, model, paint }
}
function books() {
  const { box, model } = workshop()
  for (const [idx, color] of [teal, red].entries()) {
    const y = idx * 0.43,
      x = idx * 0.11,
      z = idx * 0.09,
      w = 1.27 - idx * 0.14,
      d = 2.61 - idx * 0.22
    const a = idx ? 0.082 : -0.022
    box(0xffe0ac, x, y + 0.211, z, w - 0.06, 0.314, d - 0.07, 0.032, 0, a)
    for (let k = 1; k < 4; k++)
      box(0xdeab7e, x, y + 0.1 + 0.064 * k, z, w - 0.051, 0.012, d - 0.073, 0.01, 0, a)
    for (const height of [0.047, 0.391]) box(color, x, y + height, z, w, 0.094, d, 0.056, 0, a)
    box(color, x - d * 0.47 * sin(a), y + 0.208, z - d * 0.47 * cos(a), w, 0.406, 0.17, 0.055, 0, a)
    for (const side of [-1, 1]) {
      box(0xffcf41, x + side * w * 0.32, y + 0.21, z - d * 0.49, 0.06, 0.423, 0.17, 0.025, 0, a)
      const zz = z + (idx ? -0.41 : 0.35)
      box(idx ? 0xffbf1b : 0xf24243, x + side * w * 0.51, y + 0.14, zz, 0.024, 0.195, 0.14, 0.01, 0, a)
    }
    if (idx) {
      box(0xffb535, x, y + 0.442, z, 0.85, 0.03, 1.77, 0.018, 0, a)
      box(red, x, y + 0.458, z, 0.77, 0.03, 1.7, 0.02, 0, a)
    }
  }
  return model()
}
function locomotive() {
  const { box, tube, ball, model } = workshop()
  box(navy, 0, 0.315, 0, 0.85, 0.215, 2.65, 0.05)
  box(red, 0, 0.468, 0, 0.91, 0.16, 2.72)
  tube(teal, 0, 0.702, 0.44, 0.323, 1.33, 0, PI / 2)
  for (const z of [-0.09, 0.78, 1.065]) tube(gold, 0, 0.7, z, 0.346, 0.056, 0, PI / 2)
  tube(navy, 0, 0.7, 1.13, 0.244, 0.092, 0, PI / 2)
  tube(0xffe171, 0, 0.7, 1.192, 0.138, 0.065, 0, PI / 2)
  box(0x258aa8, 0, 0.83, -0.711, 0.82, 0.75, 0.842)
  for (const side of [-1, 1]) {
    box(ivory, side * 0.415, 0.941, -0.722, 0.042, 0.407, 0.533, 0.024)
    box(0x19445c, side * 0.44, 0.941, -0.722, 0.032, 0.298, 0.434, 0.027)
    for (const z of [-0.92, -0.34, 0.32, 0.92]) {
      tube(navy, 0.44 * side, 0.267, z, 0.246, 0.14, PI / 2)
      tube(red, 0.529 * side, 0.267, z, 0.194, 0.06, PI / 2)
      tube(0xffcc4d, 0.565 * side, 0.267, z, 0.075, 0.044, PI / 2)
    }
  }
  box(red, 0, 1.277, -0.71, 1.08, 0.17, 1.02, 0.078)
  tube(navy, 0, 1.05, 0.81, 0.15, 0.268, 0, 0, 0.194)
  tube(red, 0, 1.18, 0.81, 0.237, 0.098)
  ball(gold, 0, 1.027, 0.22, 0.15, 0.164, 0.124)
  return model()
}
function hurdle() {
  const { box, ball, model } = workshop()
  const beam = clearance + 0.372
  for (const [i, col] of [teal, gold, red, teal].entries()) {
    const y = (beam / 4) * (i + 0.5)
    box(col, 0, y, -1.55, 0.91, beam / 4, 0.555, 0.085)
    for (const side of [-1, 1]) {
      box(ivory, side * 0.454, y, -1.55, 0.032, 0.54, 0.427)
      box(col, side * 0.48, y, -1.55, 0.04, 0.44, 0.343)
      ball(ivory, side * 0.512, y, -1.55, 0.032, 0.15, 0.104)
    }
  }
  box(0xf2a04d, 0, beam, -0.44, 0.65, 0.52, 2.785, 0.084)
  for (const s of [-1, 1]) {
    for (let j = 0; j < 8; j++) {
      box(
        [red, teal, 0x629bde][j % 3],
        0.331 * s,
        beam,
        -1.642 + 0.34 * j,
        0.02,
        0.53,
        0.149,
        0.01,
        0,
        0,
        0.34,
      )
    }
  }
  for (let j = 0; j < 6; j++) ball([gold, red, teal][j % 3], 0, beam + 0.335, -1.49 + 0.43 * j, 0.21, 0.236, 0.16)
  ball(gold, 0, beam, 0.968, 0.384, 0.372, 0.165)
  return model()
}
export function themedProps(id, props) {
  if (id === 'home') return { log: (o) => (o.train ? locomotive() : books()), gate: hurdle }
  return props
}

export function goalArch(id, arch) {
  if (id === 'island') return arch()
  const { box, tube, ball, model, paint } = workshop()
  const house = id === 'home',
    forest = id === 'forest'
  const main = house ? 0x17868b : forest ? 0x844124 : 0x337abd
  const accent = house ? red : forest ? 0x398133 : 0xaba8ff
  const trim = house ? gold : forest ? 0xffcc5a : 0x91ffff
  const R = 4.18,
    base = 3.15
  for (const s of [-1, 1]) {
    const x = s * R
    box(main, x, 0.36, 0, 1.7, 0.72, 1.65, 0.14)
    tube(main, x, 1.92, 0, 0.65, 3.0, 0, 0, 0.59)
    for (const h of [0.23, 0.69, 0.94, 2.71, 3.08])
      tube(h === 0.69 || h === 2.71 ? accent : trim, x, h, 0, 0.743, 0.14)
    for (let i = 0; i < 3; i++) {
      const y = 1.32 + 0.49 * i
      box(trim, x, y, 0, 0.29, 0.29, 1.339, 0.045, PI / 4)
    }
  }
  const ring = (r, tube, col, z) => paint(new T.TorusGeometry(r, tube, 10, 48, PI), col, 0, base, z)
  ring(R, 0.61, main, 0)
  for (const sign of [-1, 1]) {
    ring(R - 0.49, 0.093, trim, 0.32 * sign)
    ring(R + 0.54, 0.095, trim, 0.34 * sign)
  }
  if (house) {
    // A rainbow music box with ivory and ebony keys on each side.
    for (let i = 0; i < 26; i++) {
      const a = (PI * (i + 0.5)) / 26,
        r = R + 0.08
      box(ivory, r * cos(a), base + r * sin(a), 0, 0.49, 0.86, 1.29, 0.034, a - PI / 2)
      if ([2, 6].includes(i % 7) || i === 25) continue
      const b = ((i + 1) * PI) / 26
      box(navy, (r + 0.218) * cos(b), base + (r + 0.218) * sin(b), 0, 0.294, 0.52, 1.47, 0.05, b - PI / 2)
    }
  } else {
    for (let j = 0; j <= 30; j++) {
      const a = (j * PI) / 30,
        x = R * cos(a),
        y = base + R * sin(a)
      if (forest) {
        for (const s of [-1, 1])
          ball([0x8dcc42, 0x478930, 0x60bc52][j % 3], x, y + 0.16, s * 0.58, 0.46, 0.198, 0.212, a + sin(j))
        if (j % 3 === 0) ball(j % 2 ? ivory : gold, x, y, 0.873, 0.165)
      } else {
        ball(0xf2ffff, x * 1.129, y + (y - base) * 0.135, 0, 0.59, 0.274, 0.55, a + PI / 2)
        for (const s of [-1, 1]) ball(j % 2 ? ivory : trim, x, y, 0.61 * s, 0.122)
      }
    }
  }
  const top = base + R
  for (const s of [-1, 1]) {
    tube(trim, 0, top, 0.65 * s, 1.075, 0.37, 0, PI / 2)
    tube(house ? 0xa72628 : forest ? 0x105435 : 0x2a578e, 0, top, 0.852 * s, 0.927, 0.078, 0, PI / 2)
    if (house) {
      ball(gold, -0.292 * s, top - 0.397, 0.981 * s, 0.327, 0.214, 0.115, 0.34 * s)
      box(gold, -0.071 * s, top + 0.027, 0.956 * s, 0.126, 1.021, 0.122)
      box(gold, 0.174 * s, top + 0.42, 0.956 * s, 0.588, 0.198, 0.121, 0.064, -0.31 * s)
    } else if (forest) {
      ball(0xaff540, 0, top, 0.932 * s, 0.358, 0.745, 0.083, -0.67 * s)
      box(0xfaffb1, 0, top, 1.011 * s, 0.083, 1.56, 0.08, 0.04, -0.67 * s)
    } else {
      for (let i = 0; i < 3; i++) box(ivory, 0, top, 0.943 * s, 0.123, 1.52, 0.095, 0.054, (i * PI) / 3)
      for (let j = 0; j < 6; j++)
        ball(trim, 0.584 * cos((j * PI) / 3), top + 0.584 * sin((j * PI) / 3), 0.98 * s, 0.134)
    }
  }
  return model()
}
