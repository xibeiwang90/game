/* Reusable, indexed meshes for ice, timber and enamel details. A single batch
 * typically becomes one draw call per asset, plus one for emissive parts. */
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
export const { sin, cos, PI, hypot } = Math,
  TAU = PI * 2
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
export const random = (s) => () => (s = (Math.imul(1664525, s) + 1013904223) >>> 0) / 4294967296
export const colors = {
  snow: 0xeaf6ff,
  ice: 0x94cce8,
  stream: 0x2cc7e1,
  white: 0xfff4d7,
  bark: 0x8f482d,
  timber: 0xb25e31,
  cocoa: 0x673132,
  slate: 0x263c63,
  green: 0x0e6370,
  pine: 0x134559,
  red: 0xec233d,
  blue: 0x176ba2,
  pink: 0xff568d,
  mint: 0x17c89c,
  berry: 0xb31941,
  gold: 0xffb02a,
  warm: 0xffdf6a,
}
export const cube = new T.BoxGeometry()
export const round = new RoundedBoxGeometry(1, 1, 1, 1, 0.108)
export const ball = new T.SphereGeometry(1, 12, 8),
  bead = new T.SphereGeometry(1, 7, 4)
export const tube = new T.CylinderGeometry(1, 1, 1, 10),
  coin = new T.CylinderGeometry(1, 1, 1, 24)
export const pebble = new T.IcosahedronGeometry(1)
export const firCone = new T.CylinderGeometry(0.14, 1, 1, 10)
export const gem = new T.CylinderGeometry(0.79, 1, 1, 6)
export const gemTip = new T.ConeGeometry(1, 1, 6)
export const cap = new T.CylinderGeometry(1, 1, 1, 64)
const form = new T.Shape()
for (let i = 0; i < 10; i++) {
  const a = (i * PI) / 5,
    r = i % 2 ? 0.49 : 1
  form[i ? 'lineTo' : 'moveTo'](sin(a) * r, cos(a) * r)
}
form.closePath()
export const star = new T.ExtrudeGeometry(form, {
  depth: 0.26,
  bevelThickness: 0.06,
  bevelSize: 0.055,
  bevelSegments: 1,
})
export const up = V(0, 1)
const v = V(),
  col = new T.Color(),
  q = new T.Quaternion(),
  angles = new T.Euler()
export class Batch {
  pos = []
  normal = []
  rgb = []
  faces = []
  put(geo, c, x, y, z, w, h = w, d = w, rz = 0, ry = 0, rx = 0, tint = 0) {
    if (rz?.isQuaternion) q.copy(rz)
    else q.setFromEuler(angles.set(rx, ry, rz, 'YXZ'))
    col.set(c)
    const { position, normal } = geo.attributes
    const first = this.pos.length / 3
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i)
      const light = 1 + v.y * tint
      this.rgb.push(col.r * light, col.g * light, col.b * light)
      v.set(v.x * w, v.y * h, v.z * d).applyQuaternion(q)
      this.pos.push(x + v.x, y + v.y, z + v.z)
      v.fromBufferAttribute(normal, i)
      v.set(v.x / w, v.y / h, v.z / d)
        .normalize()
        .applyQuaternion(q)
      this.normal.push(v.x, v.y, v.z)
    }
    if (geo.index) for (const i of geo.index.array) this.faces.push(first + i)
    else for (let i = 0; i < position.count; i++) this.faces.push(first + i)
  }
  box(...args) {
    this.put(cube, ...args)
  }
  dot(...args) {
    this.put(bead, ...args)
  }
  beam(c, a, b, r, d = r, shape = cube) {
    const unit = V().subVectors(b, a),
      length = unit.length()
    const axis = new T.Quaternion().setFromUnitVectors(up, unit.normalize())
    this.put(shape, c, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, r, length, d, axis)
  }
  mesh(material, shadow = true) {
    const g = new T.BufferGeometry()
    for (const [key, data] of [
      ['position', this.pos],
      ['normal', this.normal],
      ['color', this.rgb],
    ])
      g.setAttribute(key, new T.Float32BufferAttribute(data, 3))
    g.setIndex(this.faces)
    g.computeBoundingSphere()
    const obj = new T.Mesh(g, material)
    obj.castShadow = obj.receiveShadow = shadow
    return obj
  }
}
export function materials() {
  const paint = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.76 })
  const glow = new T.MeshBasicMaterial({ vertexColors: true })
  const matte = new T.MeshLambertMaterial({ vertexColors: true })
  const glacier = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.2, metalness: 0.14 })
  // Glints and milky streaks on the lake. The same world-space pattern flows
  // across every panel, without allocating bitmaps or depending on UV seams.
  glacier.onBeforeCompile = (program) => {
    program.vertexShader =
      'varying vec2 icePos;\n' +
      program.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nicePos = (modelMatrix * vec4(position,1.)).xz;',
      )
    program.fragmentShader =
      'varying vec2 icePos;\n' +
      program.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      vec2 uv = mat2(.91,-.41,.41,.91)*icePos;
      float grain = sin(uv.x*3.7+sin(uv.y*.18))*.44 + sin(uv.x*1.7 + uv.y*.17)*.47;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.76,.96,1.), smoothstep(.57,.96,grain)*.42);
      diffuseColor.rgb *= .96+.08*cos(uv.x*.83-uv.y*.37);`,
      )
  }
  return { paint, glow, matte, glacier }
}
