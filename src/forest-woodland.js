import { drawOak, rimForest, forestOcclusion } from './forest-timber.js'
import * as T from 'three'
import { random, dataFor, banks, stream } from './forest-ground.js'

const { sin, cos, floor, PI, min, hypot, abs } = Math
const tau = 2 * PI,
  V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
const ico = [0, 1].map((n) => new T.IcosahedronGeometry(1, n).attributes.position)
const tint = new T.Color()
const paint = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.89 })

// Use a single shared material and indexed batches for each grove. Tall trees
// are kept separate because the camera can pass directly through their crowns.
class Brush {
  pos = []
  colors = []
  idx = []
  pt(x, y, z, color, k = 1) {
    tint.set(color)
    this.pos.push(x, y, z)
    this.colors.push(tint.r * k, tint.g * k, tint.b * k)
    return this.pos.length / 3 - 1
  }
  link(a, b) {
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length
      this.idx.push(a[i], b[i], b[j], a[i], b[j], a[j])
    }
  }
  // A profile can be offset per ring to form crooked trunks, caps or roots.
  shape(x, y, z, rows, n = 10, ridges = 0) {
    let last
    for (const [dy, r, color, s = 1, dx = 0, dz = 0] of rows) {
      const row = []
      for (let i = 0; i < n; i++) {
        const a = (tau * i) / n
        const k = 1 + ridges * (0.62 * cos(5 * a + dy * 0.33) + 0.36 * sin(3 * a - dy * 0.16))
        row.push(
          this.pt(
            x + dx + r * k * cos(a),
            y + dy,
            z + dz + r * k * sin(a),
            color,
            s * (1 + 0.08 * sin(3 * a + 1.11) + ridges * cos(5 * a + 0.8 + dy * 0.33)),
          ),
        )
      }
      if (last) this.link(last, row)
      last = row
    }
  }
  branch(a, b, r, s, color, n = 7) {
    const dir = b.clone().sub(a).normalize()
    const side = dir
      .clone()
      .cross(abs(dir.y) < 0.97 ? V(0, 1, 0) : V(1, 0, 0))
      .normalize()
    const other = side.clone().cross(dir)
    const ring = (p, w) => {
      const row = []
      for (let j = 0; j < n; j++) {
        const angle = (tau * j) / n
        const d = side.clone().multiplyScalar(cos(angle)).addScaledVector(other, sin(angle))
        row.push(
          this.pt(
            p.x + d.x * w,
            p.y + d.y * w,
            p.z + d.z * w,
            color,
            0.86 + 0.27 * d.y + 0.08 * sin(3 * angle),
          ),
        )
      }
      return row
    }
    this.link(ring(a, r), ring(b, s))
  }
  ball(x, y, z, w, h, d, color, detail = 0, angle = 0, lump = 0.034) {
    const p = ico[detail],
      a = cos(angle),
      b = sin(angle)
    const start = this.pos.length / 3
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i),
        v = p.getY(i),
        q = p.getZ(i)
      const k = 1 + lump * sin(4.8 * u + 3.2 * q) * cos(6 * v + x)
      this.pt(
        x + (u * w * a - q * d * b) * k,
        y + v * h * k,
        z + (u * w * b + q * d * a) * k,
        color,
        0.87 + 0.38 * v + 0.055 * u,
      )
      this.idx.push(start + i)
    }
  }
  mesh(name, shadow = false, material = paint) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    geo.setIndex(this.idx)
    geo.computeVertexNormals()
    geo.computeBoundingSphere()
    const m = new T.Mesh(geo, material)
    m.name = name
    m.castShadow = shadow
    m.receiveShadow = true
    return m
  }
}

function oldOak(variant) {
  const b = new Brush()
  drawOak(variant, b)
  return b.mesh('Ancient oak', true)
}

function mushroom(b, x, y, z, s, color, rng) {
  const cap = 0.64 * s
  b.shape(
    x,
    y,
    z,
    [
      [-0.04, 0.243 * s, 0xa5835c],
      [0.19 * s, 0.263 * s, 0xf7e2b4],
      [0.43 * s, 0.181 * s, 0xffefcc],
      [0.49 * s, 0.26 * s, 0xffe9b5],
      [0.55 * s, 0.18 * s, 0xeabe82],
      [0.68 * s, 0.164 * s, 0xb48a59],
      [0.66 * s, 0.55 * s, 0xffdda0],
      [0.72 * s, cap, 0xffefd1],
      [0.81 * s, cap, color],
      [1.05 * s, 0.535 * s, color, 1.18],
      [1.207 * s, 0.332 * s, color, 1.27],
      [1.265 * s, 0.016 * s, color, 1.31],
    ],
    s > 1 ? 15 : 10,
  )
  if (s < 0.39) return
  const k = rng() * tau
  for (let i = 0; i < 7; i++) {
    const a = (i * tau) / 7 + k
    const r = (i % 2 ? 0.296 : 0.518) * s
    b.ball(
      x + r * cos(a),
      y + s * (i % 2 ? 1.215 : 1.067),
      z + r * sin(a),
      0.108 * s,
      0.074 * s,
      0.122 * s,
      0xfff5c4,
      0,
      a,
    )
  }
  b.ball(x, y + 1.256 * s, z, 0.135 * s, 0.034 * s, 0.136 * s, 0xfff7dc)
}

function sprouts(b, x, y, z, s, rng, flower) {
  const offset = rng() * tau
  const n = flower ? 6 : 5
  for (let i = 0; i < n; i++) {
    const a = offset + (tau * i) / n,
      c = cos(a),
      v = sin(a),
      h = s * (0.42 + rng() * 0.6),
      d = s * (0.35 + rng() * 0.59)
    const w = 0.234 * s
    const k = b.pt(x, y - 0.028, z, 0x1b6235)
    const tone = i % 2 ? 0x79ba25 : 0x509523
    b.pt(x + c * d * 0.49 + w * v, y + h * 0.69, z + v * d * 0.49 - w * c, tone)
    b.pt(x + c * d * 0.62, y + h * 0.86, z + v * d * 0.62, 0x9ddc36)
    b.pt(x + c * d * 0.49 - w * v, y + h * 0.69, z + v * d * 0.49 + w * c, tone)
    b.pt(x + c * d, y + h, z + v * d, 0xc9ed4e)
    b.idx.push(k, k + 2, k + 1, k, k + 3, k + 2, k + 1, k + 2, k + 4, k + 2, k + 3, k + 4)
  }
  if (!flower) return
  const h = y + s * 1.37
  b.branch(V(x, y, z), V(x, h, z), 0.035 * s, 0.029 * s, 0x549622, 4)
  for (let i = 0; i < 5; i++) {
    const a = (i * tau) / 5 + offset
    b.ball(
      x + cos(a) * s * 0.34,
      h + sin(a) * s * 0.18,
      z + sin(a) * s * 0.22,
      0.272 * s,
      0.21 * s,
      0.19 * s,
      flower,
      0,
      a,
    )
  }
  b.ball(x, h + 0.059 * s, z + 0.061 * s, s * 0.25, s * 0.227, s * 0.25, 0xffbf18)
}

function understory(scene, data, rng) {
  const chunks = new Map()
  function group(x, z) {
    const key = floor(x / 15) + ':' + floor(z / 15)
    if (!chunks.has(key)) chunks.set(key, new Brush())
    return chunks.get(key)
  }
  function ring(x, y, z, s, color) {
    const b = group(x, z)
    const a = rng() * tau
    mushroom(b, x, y, z, s, color, rng)
    mushroom(b, x + 0.74 * s * cos(a), y, z + 0.74 * s * sin(a), s * 0.49, color, rng)
    mushroom(b, x + 0.82 * s * cos(a + 1.39), y, z + 0.82 * s * sin(a + 1.39), s * 0.28, 0xff9313, rng)
    data.shade.push([x, z, s * 1.18, 0.43])
  }
  for (const [x, z, s] of [
    [-3.92, -1.16, 1.21],
    [4.09, -1.78, 1.36],
    [-5.38, -6.54, 0.81],
    [5.72, -8.21, 0.95],
    [-5.49, 6.72, 1.55],
    [5.18, 7.48, 0.84],
    [-8.05, -1.09, 1.51],
    [8.87, 0.08, 0.89],
    [-2.84, -68, 0.96],
    [3.35, -65.84, 0.71],
    [-5.29, -44.12, 1.04],
    [5.23, -41.57, 1.26],
  ]) {
    ring(x, data.land(x, z).y, z, s, 0xef3219)
  }
  for (const p of data.map.palms) {
    const s = p.s / 2.79,
      b = group(p.x, p.z)
    data.shade.push([p.x, p.z, s * 4.8, 0.38], [p.x, p.z, s * 2.3, 0.45])
    for (let j = 0; j < 8; j++) {
      const a = (tau * j) / 8 + 1.17,
        w = (0.62 + rng() * 0.73) * s
      const x = p.x + cos(a) * s * 1.88,
        z = p.z + sin(a) * s * 1.88
      if (
        data.trail(x, z) < 0.29 ||
        !data.land(x, z) ||
        hypot(x + 3.92, z + 1.16) < 1.36 ||
        hypot(x - 4.09, z + 1.78) < 1.51
      )
        continue
      b.ball(x, p.y + 0.25 * w, z, w, w * 0.76, w * 0.94, j % 2 ? 0x75b62c : 0x43903a, 1, a, 0.11)
      b.ball(x + w * 0.51, p.y + 0.45 * w, z - w * 0.34, 0.65 * w, w * 0.64, w * 0.62, 0x96bf25, 0, a)
      data.shade.push([x, z, 1.22 * w, 0.35])
    }
  }
  const palette = [0xffd83a, 0xfffcdd, 0xff6397, 0xa686ff]
  for (let i = 0; i < 6100; i++) {
    const x = (rng() - 0.5) * 83,
      z = 15 - rng() * 123,
      g = data.land(x, z)
    if (!g) continue
    const d = data.trail(x, z)
    if (d < -0.42) continue
    const b = group(x, z),
      s = 0.148 + rng() ** 2 * 0.39
    if (d > 1.14 && rng() < 0.039 && !data.map.seeds.some((p) => hypot(p.x - x, p.z - z) < 1.53)) {
      ring(x, g.y, z, 0.41 + rng() * 0.66, rng() < 0.75 ? 0xe8421a : 0xff871b)
    } else if (d > 0 && rng() < 0.092) {
      const color = x < -12 ? 0x8873ff : x > 12 ? 0xffc421 : palette[floor(rng() * 4)]
      const h = 0.25 + rng() * 0.23
      for (let j = 0; j < 3; j++) {
        const a = (tau * j) / 3 + x
        sprouts(b, x + 0.31 * cos(a), g.y, z + 0.31 * sin(a), h * (0.66 + rng() * 0.45), rng, color)
      }
      data.shade.push([x, z, 0.81, 0.24])
    } else {
      sprouts(b, x, g.y, z, min(s, d < 0.22 ? 0.153 : 0.9), rng)
      data.shade.push([x, z, s * 1.42, 0.21])
    }
  }
  return Array.from(chunks.values(), (b) => {
    const mesh = b.mesh('Forest floor')
    scene.add(mesh)
    return mesh
  })
}

function crossing(scene, bridge) {
  const b = new Brush()
  const { z1, z2, y1, y2, width } = bridge
  const at = (u, x = 0, y = 0) => V(x, y + y1 + (y2 - y1) * u, z1 + u * (z2 - z1))
  for (let i = 0; i < 15; i++) {
    const p = at((i + 0.5) / 15, 0, -0.23)
    const l = width * 0.51 + 0.059 * sin(6.2 * i)
    b.branch(V(-l, p.y, p.z), V(l, p.y, p.z), 0.259, 0.259, i % 3 ? 0xcd873f : 0xe99a42, 10)
    for (const dir of [-1, 1]) b.ball(dir * l, p.y, p.z, 0.05, 0.24, 0.24, 0xe4ac69)
  }
  for (const sign of [-1, 1]) {
    const x = sign * (width / 2 - 0.21)
    b.branch(at(0, x, -0.39), at(1, x, -0.39), 0.32, 0.32, 0x6b3a22)
    for (let j = 0; j < 4; j++) {
      const p = at(j / 3, x)
      b.shape(
        x,
        p.y,
        p.z,
        [
          [-2, 0.16, 0x392e27],
          [0.79, 0.143, 0x8b4922],
          [0.84, 0.163, 0xeab361],
          [0.88, 0.002, 0xb97637],
        ],
        8,
      )
      for (const y of [0.46, 0.57, 0.68])
        b.shape(
          x,
          p.y,
          p.z,
          [
            [y, 0.149, 0x956a3e],
            [y + 0.052, 0.19, 0xeed598],
            [y + 0.107, 0.15, 0xeed598],
          ],
          8,
        )
    }
    for (let n = 0; n < 3; n++)
      for (let j = 0; j < 6; j++) {
        const rope = (t) => at((n + t / 6) / 3, x, 0.58 - 0.27 * sin((PI * t) / 6))
        b.branch(rope(j), rope(j + 1), 0.046, 0.046, 0xe7c177)
      }
  }
  scene.add(b.mesh('Brook crossing', true))
}

function ambience(scene, clock, rng) {
  const positions = [],
    phases = []
  for (let i = 0; i < 700; i++) {
    positions.push(rng() * 88 - 44, rng() ** 1.56 * 8 + 0.54, 16 - rng() * 122)
    phases.push(rng() * tau)
  }
  const dust = new T.BufferGeometry()
  dust.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  dust.setAttribute('phase', new T.Float32BufferAttribute(phases, 1))
  scene.add(
    new T.Points(
      dust,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        uniforms: { time: clock },
        vertexShader: `uniform float time; attribute float phase;varying float v;
    void main(){vec3 p=position+vec3(.41*sin(phase+time),.29*sin(phase*5.+time*1.3),cos(phase+time*.3));
      vec4 eye=viewMatrix*vec4(p,1.);
      v=(.52+.48*sin(phase+time*1.58))*(1.-smoothstep(16.,36.,-eye.z))*smoothstep(2.,5.,-eye.z);
      gl_Position=projectionMatrix*eye;gl_PointSize=clamp(240./max(1.,-eye.z),4.,27.);
    }`,
        fragmentShader: `varying float v;
      void main(){float r=length(gl_PointCoord-.5);
      gl_FragColor=vec4(1.,.97,.28,v*(.45*exp(-r*r*18.)+1.3*(1.-smoothstep(.05,.125,r))));}`,
      }),
    ),
  )
  // Thin trapezoids, soft on all four sides. The dark canopy catches the
  // oblique shafts without ever covering the world with a solid overlay.
  const shafts = new Brush()
  for (let i = 0; i < 44; i++) {
    const x = (rng() - 0.5) * 44,
      z = 6 - rng() * 110,
      w = 0.55 + rng() * 2.45
    const k = shafts.pt(x - w, 0.02, z, 0xffffff)
    shafts.pt(x + w, 0.02, z, 0xffffff)
    shafts.pt(x + 7.2 + 0.64 * w, 13, z - 3, 0xffffff)
    shafts.pt(x + 7.2 - 0.64 * w, 13, z - 3, 0xffffff)
    shafts.idx.push(k, k + 1, k + 2, k, k + 2, k + 3)
  }
  const rays = shafts.mesh(
    'Dappled sun',
    false,
    new T.ShaderMaterial({
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `varying vec2 vUv;varying float d; void main(){vUv=uv;
      vec4 p=viewMatrix*vec4(position,1.);d=-p.z;gl_Position=projectionMatrix*p;}`,
      fragmentShader: `varying vec2 vUv;varying float d;void main(){
      float t=smoothstep(3.,8.,d)*(1.-smoothstep(20.,38.,d))*sin(3.14*vUv.y);
      float s=sin(3.14*vUv.x);
      gl_FragColor=vec4(1.,.96,.46,t*s*s*(.09+.028*sin(vUv.x*24.)));
    }`,
    }),
  )
  rays.geometry.setAttribute(
    'uv',
    new T.Float32BufferAttribute(Array.from({ length: 44 }, () => [0, 0, 1, 0, 1, 1, 0, 1]).flat(), 2),
  )
  scene.add(rays)
}

export function woodland(scene, clock, map) {
  const rng = random(7931),
    data = dataFor(map),
    rocks = new Brush()
  const plants = understory(scene, data, rng)
  banks(scene, data, rocks, rng)
  scene.add(rocks.mesh('Mossy riverbanks'))
  crossing(scene, map.bridges[0])
  const focus = forestOcclusion()
  for (const b of rimForest(map, () => new Brush())) scene.add(b.mesh('Distant grove', false, focus.material))
  stream(scene, clock)
  ambience(scene, clock, rng)
  const trunks = Array.from({ length: 4 }, (_, i) => oldOak(i))
  const trees = map.palms.map((p) => {
    const o = trunks[p.v].clone()
    o.position.set(p.x, p.y, p.z)
    o.scale.setScalar(p.s / 2.79)
    o.rotation.y = p.angle
    o.material = focus.material
    scene.add(o)
    return o
  })
  return (camera, run, t) => {
    focus.update(camera, run)
    const c = camera.position
    for (const o of trees) {
      o.visible = c.distanceToSquared(o.position) < 78 * 78
      o.castShadow = hypot(run.x - o.position.x, run.z - o.position.z) < 29
    }
    for (const o of plants) o.visible = c.distanceTo(o.geometry.boundingSphere.center) < 44
  }
}
export { Brush, oldOak, mushroom, sprouts }
