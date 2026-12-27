import * as T from 'three'
import { build, v, TAU, PI, sin, cos } from './home-shapes.js'

export { build, v, TAU, PI, sin, cos }
export const milk = 0xfff6dc,
  white = 0xfffdfa,
  gold = 0xffbb17,
  ruby = 0xf22e4a
export const ink = 0x2f181d,
  aqua = 0x0eabb4,
  ocean = 0x1161a4
const pearl = new T.SphereGeometry(0.5, 8, 6)
const orb = new T.SphereGeometry(0.5, 20, 15)

export function bead(b, x, y, z, w, h, d, c, rx = 0, ry = 0, rz = 0) {
  b.shape(pearl, c, x, y, z, w, h, d, rx, ry, rz)
}

// A slightly bottom-heavy sphere. Blend a warm highlight and a curved bib
// directly into the coat so the silhouette stays soft from any viewing angle.
export function down(b, x, y, z, w, h, d, coat, bib, edge = -1.3, pear = 0.08) {
  const g = orb.clone(),
    attr = g.attributes.position,
    colors = []
  const from = new T.Color(coat),
    to = new T.Color(bib)
  for (let i = 0; i < attr.count; i++) {
    const a = attr.getX(i) * 2,
      f = attr.getY(i) * 2,
      s = attr.getZ(i) * 2
    const r = 1 - f * pear
    attr.setXYZ(i, a * r * 0.5, f * 0.5, s * r * 0.5)
    const k = T.MathUtils.smoothstep(edge - f - 0.36 * a * a + 0.67 * (s - 1), -0.1, 0.1)
    const tone = from
      .clone()
      .lerp(to, k)
      .multiplyScalar(0.98 + 0.18 * f + 0.052 * s)
    colors.push(tone.r, tone.g, tone.b)
  }
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.computeVertexNormals()
  b.shape(g, coat, x, y, z, w, h, d)
}

export function cord(b, points, r, c, n = 9) {
  const curve = new T.CatmullRomCurve3(points.map(([x, y, z]) => v(x, y, z)))
  b.shape(new T.TubeGeometry(curve, n, r, 6), c, 0, 0, 0)
}
export function blossom(b, x, y, z, r, c, center = gold, n = 5) {
  for (let j = 0; j < n; j++) {
    const a = (TAU * j) / n
    bead(b, x + r * 0.57 * sin(a), y + r * 0.57 * cos(a), z, 0.69 * r, r, 0.49 * r, c, 0, 0, -a)
  }
  b.oval(x, y, z + 0.18 * r, 0.89 * r, 0.86 * r, 0.49 * r, center)
}
export function star(b, x, y, z, r, c) {
  const s = new T.Shape()
  for (let i = 0; i < 10; i++) {
    const k = i % 2 ? 0.56 : 1,
      a = (i * PI) / 5
    s[i ? 'lineTo' : 'moveTo'](k * sin(a), k * cos(a))
  }
  s.closePath()
  const g = new T.ExtrudeGeometry(s, { depth: 0.18, bevelSegments: 2, bevelSize: 0.065, bevelThickness: 0.1 })
  b.shape(g, c, x, y, z, r, r, r)
}
