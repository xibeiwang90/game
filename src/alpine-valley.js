import * as T from 'three'
import {
  V,
  Batch,
  colors,
  random,
  PI,
  TAU,
  sin,
  cos,
  tube,
  gem,
  gemTip,
  pebble,
  star,
  round,
} from './alpine-shapes.js'
import { runs } from './alpine-route.js'
const { snow, slate, ice, bark, blue, red, gold, green } = colors

// A camera-relative mountain ring keeps the skyline distant throughout the
// whole elevation tour. Its fractured snow line is actual geometry.
function mountains(rand) {
  const p = new Batch()
  for (let i = 0; i < 39; i++) {
    const a = (i * TAU) / 39,
      r = 121 + rand() * 16
    const x = sin(a) * r,
      z = cos(a) * r,
      h = 34 + rand() * 31,
      base = 24 + rand() * 14
    const vx = rand() * 10 - 5,
      vz = rand() * 10 - 5,
      top = V(x + vx, h - 29, z + vz)
    const edge = [],
      ridge = []
    for (let j = 0; j < 11; j++) {
      const b = (j * TAU) / 11,
        low = V(x + base * cos(b), -30, z + base * sin(b))
      edge.push(low)
      ridge.push(low.clone().lerp(top, 0.48 + rand() * 0.21))
    }
    for (const cap of [false, true]) {
      const pts = []
      for (let j = 0; j < 11; j++) {
        const n = (j + 1) % 11
        if (cap) pts.push(ridge[j], top, ridge[n])
        else pts.push(edge[j], ridge[j], edge[n], edge[n], ridge[j], ridge[n])
      }
      const geo = new T.BufferGeometry().setFromPoints(pts)
      geo.computeVertexNormals()
      p.put(geo, cap ? 0xdcefff : i % 2 ? 0x7292bf : 0x7b9bce, 0, 0, 0, 1)
    }
  }
  const material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, fog: false })
  material.onBeforeCompile = (program) => {
    program.vertexShader =
      'varying float mist;\n' +
      program.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nmist=.76-.48*smoothstep(-11.,28.,position.y);',
      )
    program.fragmentShader =
      'varying float mist;\n' +
      program.fragmentShader.replace(
        '#include <opaque_fragment>',
        '#include <opaque_fragment>\ngl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.58,.776,.995),mist);',
      )
  }
  return p.mesh(material, false)
}
export function weather(scene, time) {
  const rand = random(12345),
    alpine = mountains(rand)
  const sky = new T.Mesh(
    new T.SphereGeometry(153, 42, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { time },
      vertexShader: `varying vec3 v;
    void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 v;uniform float time;
    void main(){
      vec3 p=normalize(v);
      float y=p.y;
      float k=smoothstep(-.08,.64,y);
      vec3 color=mix(vec3(.77,.90,1.),vec3(.12,.46,.93),k);
      float a=atan(p.z,p.x), pulse=.04*sin(time*.21+a*4.);
      float center=.35+.078*cos(4.*a)+pulse;
      float glow=exp(-pow(abs(y-center)*13.,1.13));
      float wave=.6+.24*cos(87.*a+sin(10.*a+time)*1.7);
      color+=mix(vec3(.11,.29,.13),vec3(.28,.19,.22),.5+.5*sin(a*3.))*wave*glow;
      vec3 sun=normalize(vec3(.47,.52,-1.));
      float d=distance(p,sun);
      color+=vec3(.6,.45,.23)*exp(-4.3*d);
      color=mix(color,vec3(1.,.98,.81),1.-smoothstep(.055,.06,d));
      gl_FragColor=vec4(color,1.);
    }`,
    }),
  )
  sky.renderOrder = -5
  const basin = new T.Mesh(
    new T.PlaneGeometry(320, 320),
    new T.ShaderMaterial({
      uniforms: { time },
      vertexShader: `varying vec2 p;
    void main(){p=(modelMatrix*vec4(position,1.)).xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 p;uniform float time;
    void main(){
      float n=sin(p.y*.34+cos(p.x*.29))+cos(p.x*.47+sin(p.y));
      float w=sin(p.x*.67+p.y*6.1+n+time*1.3);
      vec3 color=mix(vec3(.13,.54,.77),vec3(.44,.87,.96),.49+.24*n);
      color+=.17*smoothstep(.85,1.,w)*smoothstep(.2,1.7,n);
      gl_FragColor=vec4(mix(color,vec3(.75,.85,.97),smoothstep(11.,66.,distance(p,cameraPosition.xz))),1.);
    }`,
    }),
  )
  basin.rotation.x = -PI / 2
  const particles = []
  for (let j = 0; j < 1850; j++) particles.push(rand() * 47, rand() * 27, rand() * 47)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(particles, 3))
  const flakes = new T.Points(
    g,
    new T.ShaderMaterial({
      uniforms: { time },
      transparent: true,
      depthWrite: false,
      vertexShader: `uniform float time;varying float alpha;
    void main(){
      float k=fract(position.x*44.23);
      vec3 size=vec3(47.,27.,47.);
      vec3 q=position+vec3(time*.38+cos(time+position.z),-time*(.38+k*1.1),sin(time*.74+position.x));
      q=mod(q-cameraPosition+size*.5,size)-size*.5;
      vec4 pos=viewMatrix*vec4(q+cameraPosition,1.);
      gl_Position=projectionMatrix*pos;
      gl_PointSize=clamp((19.+38.*k)/max(1.,-pos.z),1.4,7.5);
      alpha=smoothstep(1.8,5.,-pos.z)*(1.-smoothstep(15.,22.,length(q)))*.91;
    }`,
      fragmentShader: `varying float alpha;void main(){
      gl_FragColor=vec4(1.,1.,1.,alpha*(1.-smoothstep(.26,.5,distance(gl_PointCoord,vec2(.5)))));
    }`,
    }),
  )
  flakes.frustumCulled = false
  scene.add(sky, alpine, flakes, basin)
  return (camera) => {
    const c = camera.position
    sky.position.copy(c)
    basin.position.set(c.x, -3.29, c.z)
    alpine.position.set(c.x + 3 * sin(c.x * 0.012), Math.max(0, c.y - 7), c.z + 3 * sin(c.z * 0.016))
  }
}
export function cableCars(place, item, mats) {
  const lines = []
  for (const [x1, y1, z1, x2, y2, z2] of [
    [-52, 19, -69, 51, 16, -31],
    [-291, 46, -227, -174, 28, -348],
    [61, 34, -380, 149, 41, -488],
    [-260, 43, -565, -97, 60, -641],
    [-161, 58, -641, 57, 63, -607],
    [97, 57, -685, 200, 33, -804],
    [-101, 44, -972, 74, 48, -881],
  ]) {
    const dx = x2 - x1,
      dz = z2 - z1,
      dy = y2 - y1,
      len = Math.hypot(dx, dz)
    const angle = Math.atan2(-dx, -dz),
      midX = (x1 + x2) / 2,
      midZ = (z1 + z2) / 2
    const h = (t) => y1 + t * dy - 2.63 * Math.sin(Math.PI * t)
    const p = new Batch()
    for (const t of [0, 1]) {
      const y = y1 + dy * t,
        z = -len * t
      p.put(tube, slate, 0, y / 2 - 2, z, 0.69, y + 4)
      p.put(tube, gold, 0, y - 3.4, z, 0.718, 1.09)
      p.box(slate, 0, y + 0.34, z, 9.04, 0.55, 0.87)
      p.box(snow, 0, y + 0.67, z, 9.05, 0.15, 0.88)
      for (const s of [-1, 1]) {
        p.beam(slate, V(0, y - 2.6, z), V(s * 3.05, y + 0.29, z), 0.27)
        p.put(tube, red, s * 3.69, y + 0.33, z, 0.54, 0.59, 0.54, Math.PI / 2)
      }
    }
    for (const s of [-1, 1])
      for (let i = 0; i < 20; i++) {
        const a = i / 20,
          b = (i + 1) / 20
        p.beam(slate, V(s * 3.69, h(a), -len * a), V(s * 3.69, h(b), -len * b), 0.11)
      }
    place(p.mesh(mats.matte), x1, 0, z1, angle, len + 137)
    const pods = [],
      count = Math.round(len / 34)
    for (const s of [-1, 1])
      for (let i = 0; i < count; i++) {
        const g = item('gondola', +(s === 1))
        g.rotation.y = angle
        g.visible = false
        pods.push({ g, s, offset: (i + 0.24) / count })
      }
    lines.push({ pods, midX, midZ, len, h, x1, z1, dx, dz })
  }
  return lines
}

// A second layer of distant snowbanks and sparse firs sits low in the valley.
// Its trees are intentionally much simpler than the decorated plaza trees.
export function banks(place, mats) {
  const rand = random(2359)
  for (const { a, b, dx, dz, acrossIce } of runs) {
    const p = new Batch()
    for (const s of [-1, 1]) {
      const d = (acrossIce ? 57 : 35) + rand() * 9
      const x = s * d * dz,
        z = -s * d * dx
      const h = Math.max(3, (a.y + b.y) / 2 + rand() * 14 - 8)
      const r = 10 + rand() * 8
      p.put(gem, 0x81a5cd, x, (h - 6) * 0.5, z, r, h + 6, r, 0, a.index)
      p.put(pebble, 0xc2e4fc, x, h - 0.29, z, 1.08 * r, 3 + rand() * 4, r)
      if (a.zone === 7 || a.zone === 10 || a.zone === 12) {
        p.put(gemTip, 0x8ccbec, x, h + 5, z, r * 0.74, 19, r * 0.69)
        p.put(gemTip, snow, x, h + 10, z, r * 0.386, 10, r * 0.358)
      } else
        for (let j = 0; j < 9; j++) {
          const px = x + (rand() - 0.5) * r * 1.23,
            pz = z + (rand() - 0.5) * r * 1.23
          const size = 1.6 + rand() * 2.67
          for (let k = 0; k < 2; k++) {
            const y = h + size * (0.95 + k * 0.84)
            p.put(gemTip, green, px, y, pz, size, 3 * size)
            p.put(gemTip, snow, px, y + 0.57 * size, pz, 0.91 * size, 2.85 * size)
          }
        }
    }
    place(p.mesh(mats.matte, false), (a.x + b.x) / 2, 0, (a.z + b.z) / 2, 0, 209)
  }
}

// Observation wheels overlook the two busiest squares. Their cabins pivot
// independently so the passengers stay upright as the rim turns.
export function fairground(parent, mats) {
  const wheels = []
  for (const [x, y, z, angle] of [
    [54, 20, -518, 0.34],
    [-44, 25, -996, 0.18],
  ]) {
    const g = new T.Group(),
      rim = new T.Group(),
      cabins = []
    g.position.set(x, y, z)
    g.rotation.y = angle
    const stand = new Batch(),
      frame = new Batch(),
      lights = new Batch()
    stand.put(gem, 0x90bfdc, 0, -(y + 7) / 2, 0, 19, y + 7, 13)
    stand.put(gem, snow, 0, -0.27, 0, 18, 0.83, 12)
    stand.box(blue, 0, 1, 0, 19, 2, 8.1)
    stand.box(snow, 0, 2.1, 0, 20, 0.47, 8.69)
    for (const s of [-1, 1])
      for (const k of [-1, 1]) {
        stand.beam(slate, V(0, 16, k * 2.83), V(s * 7.7, 2, k * 3.49), 0.91)
        stand.beam(gold, V(0, 16, k * 3.19), V(s * 7.7, 2, k * 3.87), 0.51)
      }
    stand.put(tube, gold, 0, 16, 0, 2.67, 6.4, 2.67, 0, 0, PI / 2)
    stand.put(tube, red, 0, 16, 3.28, 2.24, 0.22, 2.24, 0, 0, PI / 2)
    stand.put(star, snow, 0, 16, 3.49, 1.76)
    const point = (a, r, z = 0) => V(r * sin(a), r * cos(a), z)
    const colors = [red, gold, 0x32c996, blue, 0xf55797]
    for (let i = 0; i < 40; i++) {
      const a = (i * TAU) / 40,
        b = ((i + 1) * TAU) / 40
      for (const z of [-1.7, 1.7]) {
        frame.beam(red, point(a, 12, z), point(b, 12, z), 0.34)
        frame.beam(gold, point(a, 10.66, z), point(b, 10.66, z), 0.21)
        frame.beam(snow, point(a, 10.66, z), point(b, 12, z), 0.173)
        lights.dot(i % 2 ? 0xffde42 : 0xfeffff, 12 * sin(a), 12 * cos(a), z * 1.14, 0.206)
      }
      if (i % 4) continue
      frame.beam(blue, point(a, 0), point(a, 12), 0.34)
      frame.beam(slate, point(a, 12, -1.82), point(a, 12, 1.82), 0.26)
      const p = new Batch(),
        color = colors[(i / 4) % 5]
      p.put(round, color, 0, -2.27, 0, 3.13, 1.34, 3.04)
      p.put(round, 0x80d7ee, 0, -1.31, 0, 2.97, 1.31, 2.95)
      p.put(round, color, 0, -0.53, 0, 3.26, 0.36, 3.09)
      p.box(snow, 0, -1.27, 0, 0.24, 1.36, 3.05)
      const m = p.mesh(mats.matte, false)
      cabins.push({ m, a })
      g.add(m)
    }
    rim.add(frame.mesh(mats.matte, false), lights.mesh(mats.glow, false))
    rim.position.y = 16
    g.add(stand.mesh(mats.matte, false), rim)
    parent.add(g)
    wheels.push({ g, rim, cabins, x, z })
  }
  return (run, t) => {
    for (const { g, rim, cabins, x, z } of wheels) {
      g.visible = (run.x - x) ** 2 + (run.z - z) ** 2 < 159 * 159
      if (!g.visible) continue
      rim.rotation.z = 0.132 * t
      for (const { a, m } of cabins) {
        const k = a - rim.rotation.z
        m.position.set(12 * sin(k), 16 + 12 * cos(k), 0)
      }
    }
  }
}
