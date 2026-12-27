import { forestOcclusion } from './forest-timber.js'
import { ranges, isTimber, clearingTrees, walkwayTrees, farGrove } from './wilds-timber.js'
import * as T from 'three'
import { Brush, oldOak, mushroom, sprouts } from './forest-woodland.js'
import { stream, random } from './forest-ground.js'
import { wildMap as map } from './wilds.js'

const { sin, cos, PI, hypot, abs, ceil, min, max } = Math,
  tau = 2 * PI
const vec = (x, y, z) => new T.Vector3(x, y, z)
const clamp = (n) => min(1, max(0, n))
function groundMaterial(rng) {
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#f8f5e6'
  ctx.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 2300; i++) {
    const x = rng() * 512,
      z = rng() * 512,
      r = i < 100 ? 16 + rng() * 56 : 0.5 + rng() * 4
    ctx.fillStyle = i < 100 ? '#142a3020' : rng() < 0.48 ? '#85513033' : '#fffcca88'
    for (let dx = -512; dx <= 512; dx += 512)
      for (let dz = -512; dz <= 512; dz += 512) {
        if (x + dx < -r || x + dx > 512 + r || z + dz < -r || z + dz > 512 + r) continue
        ctx.beginPath()
        ctx.ellipse(x + dx, z + dz, r, 0.6 * r, x, 0, tau)
        ctx.fill()
      }
  }
  const tex = new T.CanvasTexture(c)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.anisotropy = 4
  return new T.MeshStandardMaterial({ map: tex, vertexColors: true, roughness: 1, side: T.DoubleSide })
}
function finishGround(b, material) {
  const body = b.mesh('Moss, banks and earth', false, material),
    pos = body.geometry.attributes.position
  const uv = []
  for (let i = 0; i < pos.count; i++)
    uv.push((pos.getX(i) + pos.getY(i) * 0.4) / 11, (pos.getZ(i) + pos.getY(i) * 0.7) / 11)
  body.geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  return body
}
function tone(x, z) {
  return (
    0.91 + 0.124 * sin(x * 0.72 + z * 0.35) + 0.064 * sin(z * 1.87 - x * 0.46) + 0.032 * cos(7 * x + 5 * z)
  )
}
function stone(b, x, y, z, r, zone, rng) {
  if (zone === 4) {
    for (let i = 0; i < 5; i++) {
      const h = (1 + rng() * 2.8) * r,
        d = r * (0.2 + rng() * 0.52),
        ink = [0x4beaea, 0x5776f8, 0xbe6dff, 0x60acff][i % 4]
      b.shape(
        x + (rng() - 0.5) * 2 * r,
        y,
        z + (rng() - 0.5) * r * 2,
        [
          [0, d, 0x2f3477],
          [h * 0.81, d * 0.87, ink, 1.7],
          [h, 0.01, 0xc6ffff, 2.15],
        ],
        6,
      )
    }
  } else {
    b.ball(x, y - 0.15 * r, z, r, 0.74 * r, r * 0.86, zone === 2 ? 0x639095 : 0x7a725a, 1, x, 0.19)
    b.ball(x, y + 0.35 * r, z, 0.93 * r, 0.41 * r, 0.84 * r, ranges[zone][0], 0, z, 0.12)
  }
}
function clearing(n, group, material, rng, trees, plant) {
  const { x, y, z, zone, r } = n,
    [moss, trail, flower] = ranges[zone]
  const soil = new Brush(),
    b = new Brush(),
    exits = n.vectors || []
  const away = (dx, dz) => {
    let d = hypot(dx, dz)
    for (const [u, v] of exits) if (u * dx + v * dz > 0) d = min(d, abs(u * dz - v * dx))
    return d
  }
  const basic = (dx, dz) =>
    away(dx, dz) < 3.05 + 0.32 * sin(dx + dz) || hypot(dx, dz) < (n.small ? 2.8 : 5.65)
  const count = n.small ? 28 : 72,
    rows = max(6, ceil(r / 1.16))
  let last
  const center = soil.pt(x, y, z, trail)
  for (let j = 1; j <= rows + 3; j++) {
    const row = []
    for (let i = 0; i < count; i++) {
      const a = (tau * i) / count,
        d = r * min(1, j / rows)
      const dx = d * cos(a),
        dz = d * sin(a),
        k = j - rows
      const s = k <= 0 ? 1 : k === 1 ? 1.015 : k === 2 ? 0.96 : 0.85
      const dy = k <= 0 ? 0 : k === 1 ? -0.68 : k === 2 ? -1.4 : -y - 4
      const color = k <= 0 ? (basic(dx, dz) ? trail : moss) : k === 1 ? moss : k === 2 ? 0x805a36 : 0x4b3937
      row.push(soil.pt(x + dx * s, y + dy, z + dz * s, color, tone(x + dx, z + dz) * (k > 0 ? 0.83 : 1)))
    }
    if (last) soil.link(row, last)
    else for (let i = 0; i < count; i++) soil.idx.push(center, row[(i + 1) % count], row[i])
    last = row
  }
  group.add(finishGround(soil, material))
  if (n.small) return
  for (const { i, a, d, u, v } of n.rim) {
    const s = 0.86 + rng() * 0.7
    if ([2, 4, 7].includes(zone)) stone(b, x + u, y, z + v, s * 1.9, zone, rng)
    else if (!isTimber(zone, i)) mushroom(b, x + u, y, z + v, s * 3.04, zone === 10 ? 0x6d9cff : flower, rng)
    for (let j = 0; j < 4; j++) {
      const k = a - 0.19 + j * 0.124
      b.ball(
        x + d * cos(k),
        y + 0.24,
        z + d * sin(k),
        1.19,
        0.82,
        1.34,
        zone === 4 ? 0x42468f : 0x428638,
        0,
        k,
      )
    }
  }
  clearingTrees(n, b, trees, group)
  plant(group, n, away)
  if (b.pos.length) group.add(b.mesh('Landmarks', true))
}

// Real sloping ramps. The decorative plank seams do not break the collision surface.
function walkway(e, g, material, rng, trees) {
  const { x1, z1, x2, z2, y1, y2, zone, width, wood, ux, uz } = e
  const len = hypot(x2 - x1, z2 - z1),
    w = width / 2
  const [moss, trail, flower] = ranges[zone]
  const at = (t, l = 0, h = 0) =>
    vec(x1 + t * ux + l * uz, y1 + ((y2 - y1) * t) / len + h, z1 + t * uz - l * ux)
  const soil = new Brush(),
    deco = new Brush(),
    n = ceil(len / (wood ? 1.53 : 1.14))
  const lanes = wood ? 4 : 20
  let prev
  for (let i = 0; i <= n; i++) {
    const t = (len * i) / n,
      row = []
    for (let j = -2; j <= lanes + 2; j++) {
      const outside = max(-j, j - lanes, 0)
      const l = w * (2 * clamp(j / lanes) - 1),
        p = at(t, l, outside ? (outside === 1 ? -0.68 : wood ? -1.14 : -y1 - y2 - 4) : -0.018)
      const color =
        outside > 0
          ? wood
            ? 0x865536
            : outside === 1
              ? moss
              : 0x715344
          : wood
            ? i % 3
              ? 0xe3a154
              : 0xc17d3f
            : abs(l) < 3.35 + 0.31 * sin(t)
              ? trail
              : moss
      row.push(soil.pt(p.x, p.y, p.z, color, wood ? 0.95 : tone(p.x, p.z)))
    }
    if (prev)
      for (let j = 1; j < row.length; j++)
        soil.idx.push(prev[j - 1], row[j - 1], row[j], prev[j - 1], row[j], prev[j])
    prev = row
    if (wood && i > 0 && i < n) deco.branch(at(t, -w), at(t, w), 0.043, 0.043, 0x874323, 5)
  }
  for (const side of [-1, 1]) {
    let previous
    const total = max(1, ceil(len / (wood ? 4.5 : 5.3)))
    for (let j = 0; j <= total; j++) {
      const t = (len * j) / total
      if (wood) {
        const a = at(t, side * (w - 0.19)),
          h = 1.24
        deco.branch(a.clone().add(vec(0, -0.6, 0)), a.clone().add(vec(0, h, 0)), 0.21, 0.16, 0x834726)
        deco.ball(a.x, a.y + h, a.z, 0.24, 0.2, 0.24, 0xffd067, 1)
        const q = a.clone().add(vec(0, 0.91, 0))
        if (previous) deco.branch(previous, q, 0.077, 0.077, 0xd48b40)
        previous = q
        continue
      }
      const p = at(t, side * (w - 1.23))
      if (zone === 4) stone(deco, p.x, p.y, p.z, 1.2 + rng() * 1.5, zone, rng)
      else if (zone === 3 || zone === 0 || zone === 11) {
        mushroom(deco, p.x - side * uz * 2, p.y, p.z + side * ux * 2, 1 + rng() * 2.4, flower, rng)
      } else if (zone === 2) {
        stone(deco, p.x, p.y, p.z, 2.44, zone, rng)
      }
      const u = at(t, side * (w - 2.5))
      deco.ball(u.x, u.y, u.z, 1.57, 1.2, 1.41, zone === 4 ? 0x563886 : 0x669627, 0, t)
    }
    if (!wood)
      for (let k = 0; k < len * 1.5; k++) {
        const p = at(rng() * len, side * (3.48 + rng() * (w - 4.12)))
        sprouts(
          deco,
          p.x,
          p.y,
          p.z,
          0.4 + rng() * 0.9,
          rng,
          rng() < (zone === 5 ? 0.85 : 0.27) ? flower : null,
        )
      }
    for (let j = 0; j < len * 0.83; j++) {
      const p = at(rng() * len, side * (1.92 + 2.1 * rng()))
      if (!wood)
        deco.ball(
          p.x,
          p.y,
          p.z,
          0.07 + rng() * 0.18,
          0.041,
          0.1 + rng() * 0.15,
          rng() < 0.5 ? 0xf5cd85 : 0x965d27,
        )
    }
  }
  if (zone === 3 || zone === 4 || zone === 11) {
    for (let i = 6; i < len; i += zone === 3 ? 6 : 15) {
      const p = at(i)
      if (zone === 4 || zone === 3) {
        for (let j = 0; j < 5; j++) {
          const x = (rng() - 0.5) * 9,
            a = at(i, x, 10),
            b = at(i, x, 7 + rng() * 3)
          deco.branch(a, b, 0.064, 0.047, 0x437445, 4)
          deco.ball(b.x, b.y, b.z, 0.22, 0.46, 0.22, zone === 3 ? 0xffce46 : 0x49daff, 1)
        }
      }
    }
  }
  if (zone === 2) {
    const p = at(len / 2, -w - 6),
      d = vec(ux, 0, uz)
    stone(deco, p.x, p.y + 2, p.z, 9, zone, rng)
    for (let i = 0; i < 12; i++) {
      const x = p.x + (i - 6) * 0.62 * d.x + uz * 6,
        z = p.z + (i - 6) * 0.62 * d.z - ux * 6
      deco.branch(vec(x, p.y + 9, z), vec(x, -1.4, z), 0.5, 0.94, i % 2 ? 0x6cdcf7 : 0xaffaef, 8)
      deco.ball(x, p.y + 0.22, z, 1.2, 1.33, 1.5, 0xf5ffff, 1)
    }
  }
  walkwayTrees(map, e, deco, trees, g)
  g.add(finishGround(soil, material))
  if (deco.pos.length) g.add(deco.mesh('Flowers, bark and timber', true))
}

function pollen(scene, clock, rng) {
  const geometry = new T.BufferGeometry(),
    v = []
  for (let i = 0; i < 410; i++) v.push((rng() - 0.5) * 56, rng() * 14 - 1, (rng() - 0.5) * 56)
  geometry.setAttribute('position', new T.Float32BufferAttribute(v, 3))
  // World-anchored wrap keeps the same local density on a 4 km walk.
  const points = new T.Points(
    geometry,
    new T.ShaderMaterial({
      uniforms: { clock },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `uniform float clock; varying float alpha;
    void main(){
      vec3 p=position;
      p.xz+=56.*floor((cameraPosition.xz-position.xz+28.)/56.);
      p.y+=14.*floor((cameraPosition.y-position.y+5.)/14.);
      p+=vec3(cos(clock+position.z),sin(clock*1.5+position.x)*.31,sin(clock+position.x));
      vec4 q=viewMatrix*vec4(p,1.);
      alpha=(.62+.38*sin(position.z*2.7+clock*1.7))*smoothstep(1.,4.,-q.z)*(1.-smoothstep(19.,28.,length(q.xyz)));
      gl_Position=projectionMatrix*q;gl_PointSize=clamp(147./max(1.,-q.z),5.,26.);
    }`,
      fragmentShader: `varying float alpha;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(1.,.92,.19,alpha*(.49*exp(-d*d*15.)+1.2*(1.-smoothstep(.12,.185,d))));}`,
    }),
  )
  points.frustumCulled = false
  scene.add(points)
}

export function wilds(scene, clock) {
  const rng = random(748391),
    material = groundMaterial(rng)
  const groves = [],
    oaks = [0, 1, 2, 3].map((i) => oldOak(i))
  const tree = (p, group) => {
    const o = oaks[p.variant].clone()
    o.position.set(p.x, p.y, p.z)
    o.rotation.y = p.angle
    o.scale.setScalar(p.s)
    group.add(o)
  }
  const clumps = ranges.map(([m, trail, flower], zone) => {
    const b = new Brush()
    for (let i = 0; i < 20; i++) {
      sprouts(
        b,
        (rng() - 0.5) * 3,
        0,
        (rng() - 0.5) * 2,
        0.34 + rng() * 0.66,
        rng,
        i % 3 === 0 || zone === 5 ? flower : null,
      )
    }
    return b.mesh('Wildflowers')
  })
  function plant(group, n, away) {
    const { x, y, z, zone, r } = n,
      b = new Brush()
    for (let j = 0; j < 35; j++) {
      const a = rng() * tau,
        d = (r - 1.6) * Math.sqrt(rng()),
        u = cos(a) * d,
        v = sin(a) * d
      if (away(u, v) < 4.25 || d < 6.4) continue
      const m = clumps[zone].clone()
      m.position.set(x + u, y, z + v)
      m.rotation.y = a
      m.scale.setScalar(0.69 + rng() * 0.84)
      group.add(m)
    }
    for (let i = 0; i < 10; i++) {
      const a = i * 0.63,
        d = 6.36 + rng() * 1.77,
        u = cos(a) * d,
        v = sin(a) * d
      if (away(u, v) > 4.18) mushroom(b, x + u, y, z + v, 0.39 + rng() * 0.92, ranges[zone][2], rng)
    }
    if (b.pos.length) group.add(b.mesh('Button mushrooms'))
  }
  const group = (x, z, r) => {
    const g = new T.Group()
    scene.add(g)
    groves.push({ g, x, z, r })
    return g
  }

  for (const n of map.islands) {
    const g = group(n.x, n.z, n.r)
    clearing(n, g, material, rng, tree, plant)
    if (!n.small) {
      const b = new Brush()
      farGrove(map, n, b)
      if (b.pos.length) g.add(b.mesh('Above the valley'))
    }
  }

  for (const e of map.bridges)
    walkway(
      e,
      group((e.x1 + e.x2) / 2, (e.z1 + e.z2) / 2, hypot(e.x2 - e.x1, e.z2 - e.z1) / 2),
      material,
      rng,
      tree,
    )
  const focus = forestOcclusion()
  for (const { g } of groves)
    g.traverse((m) => {
      if (m.isMesh && m.material !== material) m.material = focus.material
    })
  stream(scene, clock)
  const water = scene.children.at(-1)
  water.scale.set(1.93, 1.62, 1)
  pollen(scene, clock, rng)
  const fogs = ranges.map((a) => new T.Color(a[3]))
  const sky = fogs[0].clone()
  return (camera, run, t) => {
    focus.update(camera, run)
    const a = camera.position
    const zone = run.land?.zone ?? run.land?.bridge?.zone ?? run.trip?.current?.zone ?? 0
    sky.lerp(fogs[zone], 0.042)
    scene.fog.color.copy(sky)
    scene.background.copy(sky)
    water.position.x = run.x
    water.position.z = run.z
    water.visible = run.y < 31
    for (const { g, x, z, r } of groves) {
      g.visible = (x - a.x) ** 2 + (z - a.z) ** 2 < (92 + r) ** 2
    }
  }
}
