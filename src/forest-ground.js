import * as T from 'three'

const { PI, cos, sin, sqrt, min, max, hypot, floor } = Math
const tau = 2 * PI
const clamp = (x) => max(0, min(x, 1))
const smooth = (x) => ((x = clamp(x)), x * x * (3 - 2 * x))
const mix = (a, b, k) => a + (b - a) * k
export const random = (seed) => () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
const rng = random(2641)
const grid = Float32Array.from({ length: 65536 }, () => rng() - 0.5)
function noise(x, z) {
  const i = floor(x),
    j = floor(z),
    u = smooth(x - i),
    v = smooth(z - j)
  const l = i & 255,
    r = (i + 1) & 255,
    a = (j & 255) * 256,
    b = ((j + 1) & 255) * 256
  return mix(mix(grid[a + l], grid[a + r], u), mix(grid[b + l], grid[b + r], u), v)
}
export function dataFor(map) {
  const { paths, islands } = map
  const lines = []
  for (const { points, width } of paths)
    for (let i = 1; i < points.length; i++) {
      const [x, z] = points[i - 1],
        dx = points[i][0] - x,
        dz = points[i][1] - z
      lines.push({ x, z, dx, dz, inv: 1 / (dx * dx + dz * dz), r: width * 0.5 })
    }
  function trail(x, z) {
    let d = 1e4
    for (const s of lines) {
      if (Math.abs(z - s.z) > Math.abs(s.dz) + 6) continue
      const u = x - s.x,
        v = z - s.z,
        k = clamp((u * s.dx + v * s.dz) * s.inv)
      d = min(d, sqrt((u - k * s.dx) ** 2 + (v - k * s.dz) ** 2) - s.r)
    }
    return d
  }
  function distance(x, z) {
    let d = 1e3
    for (const o of islands) d = min(d, hypot(x - o.x, z - o.z) - o.r)
    return d
  }
  const land = (x, z) => islands.find((o) => (x - o.x) ** 2 + (z - o.z) ** 2 <= o.r * o.r)
  function hill(x, z) {
    const d = distance(x, z)
    return (
      -2.5 +
      smooth((d - 2.5) / 5) * (5.1 + noise(x * 0.104, z * 0.104) * 4) +
      smooth((d - 5) / 25) * (9.2 + noise(x * 0.06, z * 0.06) * 12)
    )
  }
  return { trail, distance, land, hill, shade: [], map }
}

// Keep the exposed arcs of every glade. Following the touching endpoints makes
// one concave footprint so the shared floor has neither cracks nor overlapping tops.
function outline(group) {
  const arcs = []
  for (const o of group) {
    const cuts = [0, tau]
    for (const b of group)
      if (o !== b) {
        const dx = b.x - o.x,
          dz = b.z - o.z,
          d = hypot(dx, dz)
        if (d >= o.r + b.r || d <= Math.abs(o.r - b.r)) continue
        const mid = Math.atan2(dz, dx),
          half = Math.acos((o.r ** 2 + d ** 2 - b.r ** 2) / (2 * o.r * d))
        cuts.push((mid - half + tau) % tau, (mid + half + tau) % tau)
      }
    cuts.sort((a, b) => a - b)
    const at = (a) => new T.Vector2(o.x + o.r * cos(a), o.z + o.r * sin(a))
    for (let i = 1; i < cuts.length; i++) {
      const start = cuts[i - 1],
        end = cuts[i],
        m = at((start + end) / 2)
      if (group.some((b) => b !== o && hypot(m.x - b.x, m.y - b.z) < b.r)) continue
      const count = Math.ceil(((end - start) * o.r) / 0.57)
      arcs.push(Array.from({ length: count + 1 }, (_, j) => at(mix(start, end, j / count))))
    }
  }
  const points = arcs.pop()
  while (arcs.length) {
    const i = arcs.findIndex((a) => a[0].distanceTo(points.at(-1)) < 0.001)
    points.push(...arcs.splice(i, 1)[0].slice(1))
  }
  points.pop()
  return points
}

// One unique hand-painted-style albedo per clearing, generated at load time.
// Soft dappling under the canopy and contact shadows are not tied to the camera.
function grassFloor(scene, data, points, y, rng) {
  const { min: lo, max: hi } = new T.Box2().setFromPoints(points).expandByScalar(0.4)
  const w = hi.x - lo.x,
    h = hi.y - lo.y,
    n = Math.ceil(w * 19),
    m = Math.ceil(h * 19)
  const pixels = new Uint8ClampedArray(n * m * 4)
  for (let j = 0; j < m; j++)
    for (let i = 0; i < n; i++) {
      const x = lo.x + (w * (i + 0.5)) / n,
        z = lo.y + (h * (j + 0.5)) / m
      const a = noise(x * 0.41, z * 0.41),
        b = noise(x * 1.58, z * 1.58),
        c = noise(x * 5, z * 5)
      const path = data.trail(x, z) + 0.89 * a + 0.52 * b + 0.27 * c
      const moss = smooth((path + 0.51) * 1.04)
      const k = 4 * (j * n + i)
      const leafShadow = noise(0.23 * x + 0.06 * z, 0.3 * z) + 0.43 * noise(0.93 * x, 1.18 * z) + 0.27 * c
      const dapple = smooth((leafShadow - 0.023) * 4.7)
      const light = 32 * a + 24 * b + 15 * c + 12 * (rng() - 0.5)
      const warm = 16 * smooth((-path + 0.23) * 0.8)
      const cool = 16 * smooth((path - 1.5) * 0.46)
      pixels[k] = mix(209 + warm + light * 0.75, 117 + light * 1.72 - cool * 1.5, moss) + 22 * dapple
      pixels[k + 1] = mix(146 + warm + light * 0.73, 184 + light * 0.77 - cool, moss) + 16 * dapple
      pixels[k + 2] =
        mix(79 + warm + light * 0.45, 50 + light * 0.51 - 14 * b + cool * 0.3, moss) + 8 * dapple
      pixels[k + 3] = 255
    }
  function dot(x, z, r, s, intensity, ink) {
    const u = ((x - lo.x) / w) * n,
      v = ((z - lo.y) / h) * m
    const a = (r * n) / w,
      b = (s * m) / h
    for (let j = max(0, floor(v - b)); j <= min(m - 1, v + b); j++) {
      for (let i = max(0, floor(u - a)); i <= min(n - 1, u + a); i++) {
        const t = 1 - ((i - u) / a) ** 2 - ((j - v) / b) ** 2
        if (t <= 0) continue
        const k = 4 * (j * n + i),
          d = intensity * (ink ? smooth(t * 3) : t * t)
        for (let p = 0; p < 3; p++) pixels[k + p] = mix(pixels[k + p], ink ? ink[p] : 0, d)
      }
    }
  }
  for (let i = 0; i < w * h * 2.25; i++) {
    const x = lo.x + w * rng(),
      z = lo.y + h * rng(),
      s = 0.04 + rng() ** 2 * 0.16
    const ink =
      data.trail(x, z) < 0
        ? rng() < 0.43
          ? [242, 215, 124]
          : [166, 101, 52]
        : rng() < 0.43
          ? [187, 211, 54]
          : [46, 115, 51]
    dot(x, z, s * 0.9, s * 0.5, 0.49, ink)
    if (s > 0.12) dot(x + 0.16, z - 0.11, s * 0.56, s * 0.34, 0.38, ink)
  }
  for (const [x, z, s, a] of data.shade) dot(x, z, s, s * 0.93, a)
  const texture = new T.DataTexture(new Uint8Array(pixels.buffer), n, m)
  texture.colorSpace = T.SRGBColorSpace
  texture.magFilter = T.LinearFilter
  texture.minFilter = T.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.anisotropy = 4
  texture.needsUpdate = true
  const geo = new T.BufferGeometry()
  geo.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      points.flatMap((p) => [p.x, y, p.y]),
      3,
    ),
  )
  geo.setAttribute(
    'uv',
    new T.Float32BufferAttribute(
      points.flatMap((p) => [(p.x - lo.x) / w, (p.y - lo.y) / h]),
      2,
    ),
  )
  geo.setIndex(T.ShapeUtils.triangulateShape(points, []).flatMap(([a, b, c]) => [a, c, b]))
  geo.computeVertexNormals()
  const mesh = new T.Mesh(geo, new T.MeshStandardMaterial({ map: texture, roughness: 0.96 }))
  mesh.receiveShadow = true
  scene.add(mesh)
}

export function banks(scene, data, stones, rng) {
  const { islands } = data.map
  for (const group of [islands.slice(0, 3), ...islands.slice(3).map((o) => [o])]) {
    const y = group[0].y,
      pts = outline(group)
    grassFloor(scene, data, pts, y, rng)
    const layers = [
      [0, 0, 0x88c447],
      [0.084, 0.067, 0x88cb43],
      [0.132, 0.223, 0x5bb334],
      [0.09, 0.44, 0x366429],
      [-0.06, 0.51, 0x55362a],
      [0.03, 0.68, 0x825336],
      [0.04, 1.04, 0x786244],
      [0.1, 1.46 + y, 0x4c5e50],
      [0.3, 2.65 + y, 0x496567],
    ]
    const n = pts.length
    let prev
    for (const [dr, d, tone] of layers) {
      const row = pts.map((p, i) => {
        const side = pts[(i + 1) % n]
          .clone()
          .sub(pts[(i + n - 1) % n])
          .normalize()
        const w = dr * (1 + 0.56 * sin(i * 1.17)),
          v = min(d, 0.42)
        return stones.pt(
          p.x + side.y * w,
          y - d + v * (0.18 * cos(i * 2.44) + 0.2 * sin(i * 0.43)),
          p.y - side.x * w,
          tone,
          0.94 + 0.15 * sin(i * 1.67),
        )
      })
      if (prev) stones.link(row, prev)
      prev = row
    }
    for (let j = 0; j < n; j += 2 + floor(rng() * 3)) {
      const p = pts[j],
        r = 0.43 + rng() * 0.91
      const lip = y - 0.52 - rng() * 0.45
      // Leave a smooth threshold at the crossing and paired springboards.
      if (Math.abs(p.x) < 3.85 && (p.y < -53 || (p.y < -20 && p.y > -31))) continue
      stones.ball(p.x, lip, p.y, r, r * 0.78, r * 0.92, 0x686951)
      stones.ball(p.x, lip + 0.34 * r, p.y, r * 1.03, 0.55 * r, r * 0.99, 0x639534)
    }
  }
  // Beyond the brook, rolling banks rise into a deep forest instead of a skybox.
  const geo = new T.PlaneGeometry(224, 262, 125, 146)
  geo.rotateX(-PI / 2)
  geo.translate(0, 0, -46)
  const pos = geo.attributes.position,
    col = []
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i),
      h = data.hill(x, z)
    pos.setY(i, h)
    const color = new T.Color(0x164e38).lerp(new T.Color(0x89ba36), 0.4 + noise(0.18 * x, 0.18 * z) * 0.67)
    col.push(...color.toArray())
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(col, 3))
  geo.computeVertexNormals()
  const slope = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true }))
  slope.receiveShadow = true
  scene.add(slope)
}

export function stream(scene, clock) {
  const m = new T.Mesh(
    new T.PlaneGeometry(166, 215),
    new T.ShaderMaterial({
      uniforms: { time: clock },
      vertexShader: `varying vec3 p;
    void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: `varying vec3 p; uniform float time;
      float hash(vec2 c){vec3 s=fract(vec3(c.xyx)*vec3(.1151,.1033,.1471));s+=dot(s,s.yzx+31.32);return fract((s.x+s.y)*s.z);}
      float n(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
      void main(){
        vec2 u=p.xz*vec2(.29,1.85);
        float a=n(u-vec2(time*.49,time*.06)),b=n(2.6*u-vec2(time*1.57,a*1.1));
        vec3 c=mix(vec3(.012,.19,.193),vec3(.042,.63,.456),.28+.55*n(.18*p.xz)+.18*a);
        c=mix(c,vec3(.8,.98,.77),smoothstep(.72,.853,.54*a+.46*b)*.84);
        c=mix(c,vec3(.5,.85,.68),smoothstep(21.,73.,length(cameraPosition-p))*.81);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
    }),
  )
  m.position.set(0, -1.39, -43)
  m.rotation.x = -PI / 2
  scene.add(m)
}
