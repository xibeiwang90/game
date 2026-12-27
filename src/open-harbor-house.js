import * as T from 'three'
import { toy } from './estate-toys.js'
import { resetMaterials, plane, paint } from './home-shapes.js'
import { fabrics } from './estate-fabrics.js'
import { Craft, paintProp } from './voyage-art.js'

const half = Math.PI / 2,
  butter = 0xffe9b3,
  biscuit = 0xbb613e,
  honey = 0xf1a647
const paints = [0x22a8a5, 0x57ab81, 0xe75852, 0x3577ae, 0xc96795, 0x635db1, 0xb15538, 0xf68635]
const walls = [0xffd390, 0xbfe3a2, 0xffcc9c, 0x8acbdf, 0xf7bbdc, 0xa799f5, 0xf3ac78, 0xffda77]
const colorways = [5, 3, 3, 6, 4, 4, 2, 1, 1, 2, 6, 7, 0, 2, 4, 3, 6, 1, 0, 5, 3, 0, 1, 7, 2]
function storyPrint(i) {
  // Screen-printed sunset portraits for the galleries above the playroom.
  return paint(512, 320, (c, w, h) => {
    const orb = (x, y, r, col) => {
      c.beginPath()
      c.arc(x, y, r, 0, Math.PI * 2)
      c.fillStyle = col
      c.fill()
    }
    const swatch = ['#238eb0', '#484480', '#ff796c', '#38a886'][i]
    const bg = c.createLinearGradient(0, 0, 0, h)
    bg.addColorStop(0, swatch)
    bg.addColorStop(1, '#ffc475')
    c.fillStyle = bg
    c.fillRect(0, 0, w, h)
    orb(407, 84, 50, '#fff5a7')
    for (let k = 0; k < 46; k++) orb((k * 117) % 511, (k * 83) % 145, (k % 3) + 1, '#fff8c7')
    for (let k = 0; k < 3; k++) {
      c.fillStyle = ['#687ea5', '#287995', '#105563'][k]
      c.beginPath()
      c.moveTo(0, h)
      for (let x = 0; x <= w; x++)
        c.lineTo(x, 197 + 46 * k + 37 * Math.sin(x * 0.017 + i + k) + 11 * Math.cos(x * 0.027 + k))
      c.lineTo(w, h)
      c.fill()
    }
    for (const [x, y, s] of [
      [132, 99, 1],
      [293, 141, 0.63],
      [382, 202, 0.44],
    ]) {
      c.save()
      c.translate(x, y)
      c.scale(s, s)
      c.fillStyle = '#692a36'
      c.fillRect(-11, 65, 22, 14)
      for (const k of [-1, 1]) {
        c.beginPath()
        c.moveTo(10 * k, 66)
        c.lineTo(27 * k, 23)
        c.strokeStyle = '#612647'
        c.lineWidth = 3
        c.stroke()
      }
      orb(0, 0, 49, '#ea464b')
      for (const [r, col] of [
        [34, '#ffefd0'],
        [17, swatch],
      ]) {
        c.beginPath()
        c.ellipse(0, 0, r, 49, 0, 0, Math.PI * 2)
        c.fillStyle = col
        c.fill()
      }
      c.restore()
    }
  })
}
function textile(g, texture, x, y, z, w, d, repeats = 1, along = 1, angle = 0, transparent = false) {
  const face = plane(g, texture, x, y, z, w, d, -half, true, transparent)
  face.rotation.order = 'YXZ'
  face.rotation.y = angle
  const uv = face.geometry.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * repeats, uv.getY(i) * along)
}
function interior(o, base, f, i, root, panels, mat) {
  const { w, d } = o
  const color = paints[i]
  const floor = [8, 9, 13, 14, 17].includes(o.theme) ? [f.mint, f.blue, f.berry][i % 3] : f.wood
  const tile = floor === f.wood ? 24 : 11
  textile(root, floor, 0, 0, 0, w, d, w / tile, d / tile)
  base.box(color, 0, -2.7, 0, w, 5.2, d)
  base.box(honey, 0, -0.57, 0, w + 0.25, 0.93, d + 0.25)
  base.box(butter, 0, -3.81, 0, w + 0.25, 0.34, d + 0.25)
  for (const t of o.trails) {
    const len = t.d - 6
    textile(
      root,
      f.mats[i],
      Math.sin(t.h) * (len / 2 + 6),
      0.035,
      -Math.cos(t.h) * (len / 2 + 6),
      11,
      len,
      1,
      len / 7.3,
      -t.h,
    )
  }
  textile(root, f.rugs[o.index % 3], 0, 0.06, 0, 23, 23, 1, 1, 0, true)
  for (const { u: x, z, w, h, side, bounds } of o.walls) {
    const panel = new T.Group(),
      m = new Craft()
    root.add(panel)
    panels.push({ panel, bounds })
    const front = z - side * 0.88
    m.box(walls[i], x, h / 2, z, w, h, 1.36)
    m.box(color, x, 0.135 * h, z, w, 0.27 * h, 1.73)
    for (const y of [0.36, h * 0.27, h - 0.33]) m.box(butter, x, y, z, w + 0.18, 0.68, 2.18)
    const back = z + 0.85 * side
    for (let k = -9; k <= 9; k++) {
      const xx = x + (k * w) / 19
      m.box(honey, xx, h * 0.13, z, 0.13, h * 0.26, 1.83)
      m.box(butter, xx, h * 0.618, back, 0.23, h * 0.69, 0.06)
    }
    const print = f.prints[(o.theme + (x < 0 ? 1 : 0) + (side < 0 ? 2 : 0)) % 4]
    const picture = plane(panel, print, x, h * 0.61, back + side * 0.73, h * 0.856, h * 0.49, 0, false)
    picture.rotation.y = side > 0 ? 0 : Math.PI
    m.box(biscuit, x, h * 0.61, back + side * 0.28, h * 0.99, h * 0.61, 0.76)
    m.box(butter, x, h * 0.61, back + side * 0.64, h * 0.94, h * 0.56, 0.13)
    for (const s of [-1, 1]) {
      const xx = x + s * w * 0.381
      m.bar(biscuit, 0.08, xx, h - 0.5, back, xx, h * 0.71, back)
      m.ball(honey, xx, h * 0.71, back, 1.57, 1.57, 0.58)
      m.ball(butter, xx, h * 0.71, back + side * 0.27, 1.15, 1.15, 0.58)
    }
    for (let k = -1; k <= 1; k++) {
      const xx = x + k * w * 0.31
      m.box(honey, xx, 0.6 * h, front, w * 0.26, 0.545 * h, 0.31)
      m.box(0x87dbfa, xx, 0.6 * h, front - 0.22 * side, w * 0.235, 0.495 * h, 0.26)
      const picture = plane(
        panel,
        (i === 5 ? f.night : f.day)[k + 1],
        xx,
        0.6 * h,
        front - 0.37 * side,
        w * 0.234,
        0.49 * h,
        0,
        false,
      )
      picture.rotation.y = side < 0 ? 0 : Math.PI
      m.box(butter, xx, 0.6 * h, front - 0.35 * side, 0.33, 0.51 * h, 0.23)
      m.box(butter, xx, 0.61 * h, front - 0.36 * side, w * 0.235, 0.31, 0.23)
      m.box(butter, xx, 0.33 * h, front - 0.31 * side, w * 0.28, 0.57, 0.81)
      m.box(color, xx, 0.88 * h, front - 0.31 * side, w * 0.28, 0.67, 0.86)
      for (const s of [-1, 1]) {
        m.ball(color, xx + s * 0.115 * w, 0.696 * h, front - 0.42 * side, 0.85, h * 0.177, 0.57, 0.16 * s)
        m.ball(color, xx + s * 0.125 * w, 0.428 * h, front - 0.42 * side, 0.83, h * 0.124, 0.57, -0.16 * s)
        m.ball(0xffc53b, xx + s * 0.13 * w, 0.54 * h, front - 0.49 * side, 0.68, 0.38, 0.53)
      }
    }
    panel.add(m.fin(mat))
    const light = plane(root, f.beam, x, 0.056, z - side * 19, w * 0.92, 37, -half, false, true)
    light.material.opacity = 0.62
    light.rotation.order = 'YXZ'
    if (side === 1) light.rotation.y = Math.PI
    const shade = plane(root, f.shade, x, 0.043, z, w * 1.72, 19, -half, false, true)
    shade.material.opacity = 0.63
  }
}
function corridor(b, f, i, mat) {
  const g = new T.Group(),
    m = new Craft()
  const dx = b.x2 - b.x1,
    dz = b.z2 - b.z1,
    dy = b.y2 - b.y1
  const d = Math.hypot(dx, dy, dz),
    w = b.width
  g.position.set((b.x2 + b.x1) / 2, (b.y2 + b.y1) / 2, (b.z2 + b.z1) / 2)
  g.rotation.set(Math.asin(dy / d), Math.atan2(-dx, -dz), 0, 'YXZ')
  m.box(biscuit, 0, -0.88, 0, w, 1.76, d)
  for (const sign of [-1, 1]) {
    m.box(honey, sign * (w / 2 - 0.46), 0, 0, 0.98, 0.33, d)
    m.box(paints[i % 8], (sign * w) / 2, -0.85, 0, 0.1, 0.74, d - 0.19)
  }
  if (b.type === 'keys') {
    const n = Math.ceil(d / 2.23)
    for (let k = 0; k < n; k++) {
      const z = -d / 2 + ((k + 0.5) * d) / n
      m.box(butter, 0, -0.13, z, w - 0.82, 0.38, d / n - 0.09)
      if (![2, 6].includes(k % 7)) m.box(0x482e44, -w * 0.277, 0.12, z, w * 0.36, 0.16, (d / n) * 0.56)
    }
  } else if (b.type === 'train') {
    for (let k = 0; k < 23; k++)
      m.box(
        k % 2 === 0 ? honey : 0xf6b863,
        0,
        -0.1,
        -d / 2 + ((k + 0.5) * d) / 23,
        w - 0.82,
        0.34,
        d / 23 - 0.073,
      )
    for (const sign of [-1, 1]) m.box(0x565465, sign * 3, 0.133, 0, 0.4, 0.21, d)
  } else textile(g, f.mats[i % 8], 0, 0.052, 0, w - 0.93, d, 1, d / 9)
  g.add(m.fin(mat))
  return g
}
export function toyWorld(scene, time, sunset, map) {
  resetMaterials()
  const f = fabrics(),
    cache = new Map(),
    chunks = [],
    moving = [],
    models = [],
    panels = []
  f.prints = [0, 1, 2, 3].map(storyPrint)
  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, side: T.DoubleSide })
  for (const o of map.islands) {
    const root = new T.Group(),
      m = new Craft(),
      i = colorways[o.theme]
    interior(o, m, f, i, root, panels, mat)
    root.position.set(o.x, o.y, o.z)
    root.add(m.fin(mat))
    for (const { type, u, v, s, k, bounds } of o.props) {
      if (!cache.has(type)) cache.set(type, toy(type))
      const obj = cache.get(type).clone()
      obj.position.set(u, 0, v)
      obj.rotation.y = k * half
      obj.scale.setScalar(s)
      root.add(obj)
      const shadow = plane(root, f.shade, u, 0.054, v, bounds.w * 1.75, bounds.d * 2.15, -half, false, true)
      models.push({ obj, shadow, x: u + o.x, z: v + o.z, range: s > 1.4 ? 226 : 133, bounds })
    }
    scene.add(root)
    chunks.push(root)
  }
  for (const [i, b] of map.bridges.entries()) {
    const g = corridor(b, f, i, mat)
    scene.add(g)
    chunks.push(g)
  }
  const cloud = paintProp('cloud', 0, mat),
    balloons = [0, 1, 2, 3].map((i) => paintProp('balloon', i, mat))
  for (let x = -2; x <= 2; x++)
    for (let z = -2; z <= 2; z++) {
      const a = x * 4 + z,
        n = 12 + a
      const b = balloons[n % 4].clone()
      b.position.set(x * 148 + 73, 14 + (n % 5) * 5, z * 148 - 74)
      b.scale.setScalar(1.52 + (n % 3) * 0.38)
      moving.push({ obj: b, phase: a, y: b.position.y })
      scene.add(b)
      for (const s of [-1, 1]) {
        const c = cloud.clone()
        c.position.set(x * 148 + 73 * s, -9, z * 148 + 64 * s)
        c.scale.setScalar(2.3)
        scene.add(c)
        chunks.push(c)
      }
      const wisp = cloud.clone()
      wisp.scale.set(3.7, 1.55, 2)
      wisp.position.set(148 * x + Math.cos(n) * 37, 67 + 9 * Math.sin(a), 148 * z + 25)
      wisp.castShadow = false
      scene.add(wisp)
      chunks.push(wisp)
    }
  // The open roof exposes a warm sunset, fading to butter-yellow mist below.
  const sky = new T.Mesh(
    new T.SphereGeometry(1, 32, 24),
    new T.ShaderMaterial({
      depthWrite: false,
      side: T.BackSide,
      vertexShader:
        'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `
      varying vec3 v;
      void main(){
        vec3 n=normalize(v);
        vec3 c=mix(vec3(1.,.936,.81),vec3(1.,.72,.61),smoothstep(-.19,.085,n.y));
        c=mix(c,vec3(.45,.72,1.),smoothstep(.04,.55,n.y));
        float s=distance(n,normalize(vec3(.52,.27,-1.)));
        c+=vec3(.32,.24,.06)*exp(-3.*s);
        gl_FragColor=vec4(mix(c,vec3(1.,.98,.78),1.-smoothstep(.071,.074,s)),1.);
      }`,
    }),
  )
  sky.renderOrder = -4
  scene.add(sky)
  const ray = new T.Ray(),
    target = new T.Vector3(),
    hit = new T.Vector3(),
    bounds = new T.Box3()
  function covers(b, p) {
    if (Math.abs(p.x - b.x) > b.w / 2 + 15 || Math.abs(p.z - b.z) > b.d / 2 + 15) return false
    bounds.min.set(b.x - b.w / 2, b.y, b.z - b.d / 2)
    bounds.max.set(b.x + b.w / 2, b.y + b.h, b.z + b.d / 2)
    return (
      bounds.containsPoint(p) ||
      (ray.intersectBox(bounds, hit) && hit.distanceToSquared(p) < target.distanceToSquared(p))
    )
  }
  resetMaterials()
  return (camera, run, t) => {
    const p = camera.position
    sky.position.copy(p)
    sky.scale.setScalar(camera.far * 0.94)
    target.set(run.x, run.y + 1.96, run.z)
    ray.origin.copy(p)
    ray.direction.subVectors(target, p).normalize()
    for (const g of chunks) g.visible = (p.x - g.position.x) ** 2 + (p.z - g.position.z) ** 2 < 326 ** 2
    for (const s of panels) s.panel.visible = !covers(s.bounds, p)
    for (const s of models) {
      const d = (p.x - s.x) ** 2 + (p.z - s.z) ** 2
      s.obj.visible = d < s.range * s.range && !covers(s.bounds, p)
      s.shadow.visible = d < 77 ** 2
    }
    for (const b of moving) b.obj.position.y = b.y + 1.5 * Math.sin(b.phase + t * 0.67)
  }
}
