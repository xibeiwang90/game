import * as T from 'three'
import { Brush, sprouts } from './forest-woodland.js'
import { random } from './forest-ground.js'
const { cos, sin, PI, min, max, hypot, floor } = Math,
  tau = PI * 2

// Wildflower and holly borders, snowdrifts and puffs of brush. Keep one GPU
// buffer per species; the little pieces stay out of the shadow pass.
export function borders(scene, islands, snow) {
  const rng = random(snow ? 56544 : 1392)
  const geometry = (i) => {
    const b = new Brush()
    if (i === 0 || i === 1) {
      for (let k = 0; k < 6; k++) {
        const a = (tau * k) / 6
        b.ball(
          1.15 * cos(a),
          0.24,
          0.95 * sin(a),
          1.25,
          0.67,
          0.89,
          snow ? 0xf7fbff : k % 3 ? 0x4ca936 : 0x79c62a,
          0,
          a,
        )
      }
      b.ball(0, 0.43, 0, 1.45, 0.89, 1.34, snow ? 0xf6feff : i ? 0x7dcd2e : 0x439e41, 1)
      if (i)
        for (let j = 0; j < 8; j++) {
          const a = (tau * j) / 8
          b.ball(
            1.31 * cos(a),
            0.87 + 0.13 * sin(a * 3),
            1.31 * sin(a),
            0.21,
            0.21,
            0.21,
            snow ? 0xc3e5ff : 0xffbc22,
          )
        }
    } else if (snow) {
      for (let j = 0; j < 4; j++) {
        const a = (tau * j) / 4
        b.ball(0.6 * cos(a), 0.1, 0.58 * sin(a), 0.91, 0.46, 0.67, 0xf5fdff, 0, a)
      }
      if (i > 2) {
        for (let j = 0; j < 5; j++) {
          const a = (tau * j) / 5
          b.ball(0.53 * cos(a), 0.48, 0.52 * sin(a), 0.87, 0.38, 0.45, j % 2 ? 0x0d8868 : 0x0ca35e, 0, a)
        }
        for (let j = 0; j < 3; j++)
          b.ball(0.3 * cos(j * 2), 0.85, 0.3 * sin(j * 2), 0.25, 0.25, 0.25, 0xe12839)
      }
    } else {
      for (let k = 0; k < 3; k++) sprouts(b, 1.04 * cos(k * 2.1), 0, 0.82 * sin(k * 2.1), 0.78, rng, null)
      if (i > 2) sprouts(b, 0, 0, 0, 1.04, rng, [0xff5d4e, 0xfff5df, 0xffab0d, 0xde4df3][i - 3])
    }
    return b.mesh('Meadow')
  }
  const species = Array.from({ length: snow ? 4 : 7 }, (_, i) => ({ g: geometry(i), points: [] }))
  for (const g of islands) {
    const add = (u, v, s, i) => {
      if (hypot(u, v) > g.r - 1.5 * s) return
      for (const [x, z] of g.rays) if (u * x + v * z > 0 && Math.abs(u * z - v * x) < 3.54 + s) return
      const x = g.x + u,
        z = g.z + v
      const m = new T.Matrix4()
        .makeRotationY(tau * rng())
        .scale(new T.Vector3(s, s, s))
        .setPosition(x, g.y, z)
      species[i].points.push({ x, z, m })
    }
    for (let i = 0; i < 200; i++) {
      const a = tau * rng(),
        d = 3.7 + Math.sqrt(rng()) * (g.r - 3.7)
      const clump = i < 72
      add(cos(a) * d, sin(a) * d, clump ? 0.7 + 1.24 * rng() : 0.4 + rng(), clump ? floor(rng() * 2) : 2)
    }
    for (const [x, z] of g.rays) {
      for (const side of [-1, 1])
        for (let d = 6; d < g.r; d += 2 + rng() * 4.1) {
          const f = side * (4.9 + rng() * 1.73)
          const i = rng() < 0.29 ? 2 : snow ? 3 : 3 + ((g.biome + floor(rng() * 3)) % 4)
          add(x * d - z * f, z * d + x * f, 0.57 + rng() * 0.4, i)
          if (rng() < 0.43)
            add(x * d - z * f * 1.77, z * d + x * f * 1.77, 0.87 + rng() * 0.55, floor(rng() * 2))
        }
    }
  }
  for (const s of species) {
    const m = new T.InstancedMesh(s.g.geometry, s.g.material, s.points.length)
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    m.frustumCulled = false
    m.receiveShadow = true
    m.name = 'Forest floor'
    scene.add(m)
    s.mesh = m
  }
  let ox = Infinity,
    oz = Infinity
  return ({ x, z }) => {
    if ((x - ox) ** 2 + (z - oz) ** 2 < 6) return
    ox = x
    oz = z
    for (const { points, mesh } of species) {
      let n = 0
      for (const a of points) if ((x - a.x) ** 2 + (z - a.z) ** 2 < 76 ** 2) mesh.setMatrixAt(n++, a.m)
      mesh.count = n
      mesh.instanceMatrix.needsUpdate = true
    }
  }
}

function skyline(scene, snow) {
  const b = new Brush(),
    rng = random(202778)
  for (let i = 0; i < 53; i++) {
    const a = (tau * i) / 53,
      r = 300 + rng() * 43,
      d = 49 + rng() * 36,
      x = r * sin(a),
      z = r * cos(a),
      h = (snow ? 52 : 28) + rng() * (snow ? 61 : 46)
    if (snow) {
      const c = i % 2 ? 0x88b3da : 0xa5c6ee
      const bottom = [],
        ridge = [],
        snowline = [],
        top = []
      const vx = x + 45 * (rng() - 0.5),
        vz = z + 45 * (rng() - 0.5)
      for (let k = 0; k < 10; k++) {
        const t = (k * tau) / 10,
          w = d * (0.93 + rng() * 0.51),
          u = x + cos(t) * w,
          v = z + sin(t) * w
        const f = 0.56 + rng() * 0.22,
          m = u + (vx - u) * f,
          n = v + (vz - v) * f,
          y = -50 + (h + 50) * f
        bottom.push(b.pt(u, -50, v, c))
        ridge.push(b.pt(m, y, n, c, 0.87 + 0.13 * cos(t)))
        snowline.push(b.pt(m, y, n, 0xd9efff, 1 + 0.1 * cos(t)))
        top.push(b.pt(vx, h, vz, 0xfafdff))
      }
      b.link(bottom, ridge)
      b.link(snowline, top)
    } else {
      const c = i % 2 ? 0x7cc9ba : 0x70c1be
      b.ball(x, -25, z, d, h + 25, d, c, 1, 0, 0.09)
      for (let j = 0; j < 7; j++) b.ball(x + 24 * cos(j), h * 0.75, z + 22 * sin(j), 22, 14, 23, 0x9cd9ac, 0)
    }
  }
  const haze = new T.Color(snow ? 0xc8e3ff : 0xb2e4d1)
  for (let i = 0; i < b.pos.length; i += 3) {
    const t = T.MathUtils.smoothstep(b.pos[i + 1], -26, 48)
    b.colors[i] = haze.r + (b.colors[i] - haze.r) * t
    b.colors[i + 1] = haze.g + (b.colors[i + 1] - haze.g) * t
    b.colors[i + 2] = haze.b + (b.colors[i + 2] - haze.b) * t
  }
  const m = b.mesh(
    'Horizon',
    false,
    new T.MeshBasicMaterial({ vertexColors: true, fog: false, side: T.DoubleSide }),
  )
  scene.add(m)
  return m
}

export function atmosphere(scene, snow, time) {
  const sky = skyDome(scene, snow),
    ring = skyline(scene, snow),
    rng = random(339887)
  const p = new Float32Array((snow ? 1750 : 440) * 3)
  for (let j = 0; j < p.length; j++) p[j] = rng() * 90
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(p, 3))
  const shader = new T.ShaderMaterial({
    uniforms: { clock: time },
    transparent: true,
    depthWrite: false,
    vertexShader: `uniform float clock; varying float opacity;
   void main(){
     vec3 p=position+vec3(sin(clock*.7+position.y)*.9+clock*.3,clock*${snow ? '-1.41' : '.39'},cos(clock*.5+position.z)*.7);
     p=mod(p-cameraPosition+45.,90.)-45.;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(cameraPosition+p,1.);
     gl_PointSize=clamp(${snow ? '73.' : '119.'}/gl_Position.w,1.,9.);
     opacity=(1.-smoothstep(17.,43.,length(p)))*smoothstep(1.5,5.,length(p))*(.72+sin(position.y+clock*1.5)*.27);
   }`,
    fragmentShader: `varying float opacity;void main(){
      float d=length(gl_PointCoord-.5);
      gl_FragColor=vec4(${snow ? '1.,1.,1.' : '1.,.98,.38'},opacity*(1.-smoothstep(.13,.5,d)));
  }`,
  })
  const motes = new T.Points(geo, shader)
  motes.frustumCulled = false
  scene.add(motes)
  return (run, camera, t) => {
    sky(camera, t)
    ring.position.set(run.x, run.y * 0.65, run.z)
  }
}
// The entire dome follows the eye. Its lower hemisphere and the water fade
// to exactly the same colour, even at peak flight height above the mountains.
function skyDome(scene, snow) {
  const base = new T.Color(snow ? 0xc8e3ff : 0xb2e4d1),
    sky = new T.Color(snow ? 0x68beff : 0x67d6ff)
  const high = new T.Color(snow ? 0x3163cf : 0x298cde),
    haze = new T.Color(snow ? 0xe1edff : 0xd4f5e6)
  const geometry = new T.SphereGeometry(401, 56, 64),
    v = geometry.attributes.position
  const colors = [],
    tone = new T.Color()
  for (let i = 0; i < v.count; i++) {
    const y = v.getY(i) / 401
    if (y < 0.045) tone.copy(base).lerp(haze, T.MathUtils.smoothstep(y, -0.13, 0.045))
    else if (y < 0.38) tone.copy(haze).lerp(sky, T.MathUtils.smoothstep(y, 0.045, 0.38))
    else tone.copy(sky).lerp(high, T.MathUtils.smoothstep(y, 0.38, 0.96))
    colors.push(tone.r, tone.g, tone.b)
  }
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const dome = new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({ vertexColors: true, fog: false, side: T.BackSide, depthWrite: false }),
  )
  dome.renderOrder = -100
  const rng = random(521),
    p = new Brush()
  for (let i = 0; i < 22; i++) {
    const a = (tau * i) / 22,
      r = 224 + 54 * rng(),
      x = r * cos(a),
      z = r * sin(a),
      s = 0.66 + rng(),
      y = (snow ? 84 : 55) + rng() * 101
    for (let j = -2; j <= 2; j++) {
      const q = 13 * s * j,
        h = s * (j === 0 ? 14 : 8) + rng() * 6
      p.ball(x - q * sin(a), y + h * 0.4, z + q * cos(a), 16 * s, h, 14 * s, 0xfffffa, 1, a, 0.035)
    }
    p.ball(x, y - 2, z, 43 * s, 6 * s, 14 * s, 0xf5fcff, 1, a + PI / 2, 0.04)
  }
  // Lift the shadow side so clouds keep their soft blue cast without lights.
  for (let i = 0; i < p.colors.length; i += 3) {
    const t = p.colors[i]
    p.colors[i] = min(1, 0.45 + t * 0.54)
    p.colors[i + 1] = min(1, 0.62 + t * 0.39)
    p.colors[i + 2] = min(1, 0.8 + t * 0.245)
  }
  const clouds = p.mesh(
    'Drifting cumulus',
    false,
    new T.MeshBasicMaterial({ vertexColors: true, fog: false }),
  )
  scene.add(dome, clouds)
  return (camera, t) => {
    dome.position.copy(camera.position)
    clouds.position.copy(camera.position)
    clouds.rotation.y = t * 0.0018
  }
}
