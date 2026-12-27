import * as T from 'three'
import { build, bead, white, ink, v } from './friend-forms.js'
export { build, bead, white, ink, v, TAU, sin, cos, PI, down, cord, star, gold } from './friend-forms.js'
export { T }
export const sides = [-1, 1]
export const night = 0x172043
export const sky = 0x39cdec
export const ice = 0xc1e7ff
export const snow = 0xf9fcff
export const coat = 0x81b4db
export const rose = 0xff7793
export const mix = (a, b, k) => a + (b - a) * k

export function add(parent, child, x = 0, y = 0, z = 0) {
  parent.add(child)
  child.position.set(x, y, z)
  return child
}

// A teardrop-shaped tuft, tapered towards local +Y. Also used for claws.
const plume = new T.SphereGeometry(0.5, 12, 11)
const pos = plume.attributes.position
for (let i = 0; i < pos.count; i++) {
  const h = pos.getY(i)
  const k = (1 - 0.94 * h) * 0.958
  pos.setXYZ(i, pos.getX(i) * k, h, pos.getZ(i) * k)
}
plume.computeVertexNormals()

export function tuft(b, x, y, z, w, h, d, c, rx = 0, ry = 0, rz = 0) {
  b.shape(plume, c, x, y, z, w, h, d, rx, ry, rz)
}

// Orient a rounded, tapered part between two endpoints.
export function taper(b, from, to, w, d, c) {
  const a = v(...from),
    z = v(...to),
    delta = z.clone().sub(a)
  // Keep flat feathers level instead of letting an arbitrary twist around
  // their long axis turn their thin trailing edges towards the audience.
  const e = new T.Euler(
    Math.atan2(Math.hypot(delta.x, delta.z), delta.y),
    Math.atan2(delta.x, delta.z),
    0,
    'YXZ',
  )
  const p = a.lerp(z, 0.5)
  tuft(b, p.x, p.y, p.z, w, delta.length(), d, c, e.x, e.y, e.z)
}

// Shared vivid irises, with the two sides blinking as one.
export function gaze(parent, y, z, span, r, iris = sky, slope = 0.18) {
  const b = build('Eyes')
  for (const s of sides) {
    const a = slope * s,
      x = span * s
    b.oval(x, 0, 0, r * 1.056, r * 1.18, r * 0.526, night, 0, a)
    b.oval(x, 0, r * 0.072, r * 0.95, r, r * 0.465, iris, 0, a)
    b.oval(x, -r * 0.012, r * 0.137, r * 0.69, r * 0.833, r * 0.403, ink, 0, a)
    bead(b, x - r * 0.157, r * 0.204, 0.319 * r + s * r * 0.021, 0.265 * r, 0.265 * r, 0.149 * r, white)
    bead(b, x + r * 0.154, -r * 0.163, 0.329 * r - s * r * 0.028, 0.122 * r, 0.122 * r, 0.088 * r, white)
  }
  const eyes = add(parent, b.finish(false), 0, y, z)
  return (t, k) => {
    const close = Math.max(0, 1 - Math.abs((t % 3.68) - 2.94) * 11) * (1 - k)
    eyes.scale.y = (1 - 0.18 * k) * (1 - close * 0.954)
  }
}
