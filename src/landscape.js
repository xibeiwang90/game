import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { createGarden } from './garden.js'
import { islands, bridges, paths, palms } from './map.js'
import { createTerrain } from './terrain.js'
import { createBridges } from './bridges.js'

const V = (x, y, z) => new T.Vector3(x, y, z)
const TAU = Math.PI * 2
const { cos, sin, abs } = Math
const paint = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })
const plain = new T.MeshBasicMaterial({ vertexColors: true, fog: false })
const cloudPaint = new T.MeshBasicMaterial({ vertexColors: true, fog: false })
const rock = new T.DodecahedronGeometry(1, 0)
const marble = new T.SphereGeometry(1, 10, 7)
const ball = new T.SphereGeometry(1, 16, 10)
const post = new T.CylinderGeometry(1, 1, 1, 10)
const slab = new T.BoxGeometry(1, 1, 1)
function rng(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}
function add(parent, obj, x = 0, y = 0, z = 0, s = 1, angle = 0, shadow = false) {
  parent.add(obj)
  obj.position.set(x, y, z)
  obj.scale.setScalar(s)
  obj.rotation.y = angle
  obj.castShadow = shadow
  return obj
}

// Batch the coloured surfaces of each static section, keeping distant islands cheap to draw.
class Brush {
  p = []
  n = []
  c = []
  idx = []
  put(geo, color, x, y, z, a = 1, b = 1, c = 1, rz = 0, ry = 0, rx = 0, shade = 0) {
    const { position: p, normal: n } = geo.attributes,
      start = this.p.length / 3
    const v = V(),
      col = new T.Color(color),
      q = new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz))
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i)
      const k = 1 + v.y * shade
      this.c.push(col.r * k, col.g * k, col.b * k)
      v.set(v.x * a, v.y * b, v.z * c).applyQuaternion(q)
      this.p.push(x + v.x, y + v.y, z + v.z)
      v.fromBufferAttribute(n, i)
      v.set(v.x / a, v.y / b, v.z / c)
        .normalize()
        .applyQuaternion(q)
      this.n.push(v.x, v.y, v.z)
    }
    if (geo.index) for (const i of geo.index.array) this.idx.push(start + i)
    else for (let i = 0; i < p.count; i++) this.idx.push(start + i)
    return this
  }
  end(mat = paint) {
    const g = new T.BufferGeometry()
    for (const [key, array] of [
      ['position', this.p],
      ['normal', this.n],
      ['color', this.c],
    ])
      g.setAttribute(key, new T.Float32BufferAttribute(array, 3))
    g.setIndex(this.idx)
    const m = new T.Mesh(g, mat)
    m.receiveShadow = mat === paint
    return m
  }
}

function climate(scene, clock, sunset) {
  const sky = new T.Mesh(
    new T.SphereGeometry(137, 36, 24),
    new T.ShaderMaterial({
      uniforms: { sunset },
      depthWrite: false,
      side: T.BackSide,
      vertexShader: `
      varying vec3 v;
      void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
      fragmentShader: `
      varying vec3 v;
      uniform float sunset;
      void main(){
        vec3 rd=normalize(v);
        float k=smoothstep(-.105,.23,rd.y);
        vec3 c=mix(vec3(.99,.988,.82), vec3(.35,.865,.99),smoothstep(-.16,.105,rd.y));
        c=mix(c,vec3(.055,.57,.95),k*.93);
        float light=max(0.,dot(rd,normalize(vec3(-.42,.24,-1.))));
        c+=pow(light,12.)*vec3(.12,.068,.005)+pow(light,85.)*vec3(.20,.09,.018);
        vec3 dusk=mix(vec3(1.,.92,.58),vec3(1.,.58,.41),smoothstep(-.045,.11,rd.y));
        dusk=mix(dusk,vec3(.42,.39,.82),smoothstep(.035,.34,rd.y));
        float disc=length(rd-normalize(vec3(.32,.074,-1.)));
        dusk+=vec3(1.,.9,.45)*(.92-smoothstep(.048,.05,disc)+.38*exp(-disc*8.));
        c=mix(c,dusk,sunset);
        gl_FragColor=vec4(c,1.);
      }`,
    }),
  )
  sky.renderOrder = -5
  scene.add(sky)
  const ocean = new T.Mesh(
    new T.PlaneGeometry(280, 280, 1, 1),
    new T.ShaderMaterial({
      uniforms: { time: clock, sunset },
      vertexShader: `
      varying vec3 wp;
      void main(){vec4 p=modelMatrix*vec4(position,1.);wp=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}
    `,
      fragmentShader: `
      uniform float time,sunset;
      varying vec3 wp;
      float hash(vec2 p) {
        vec3 k=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
        k+=dot(k,k.yzx+33.33);
        return fract((k.x+k.y)*k.z);
      }
      float noise(vec2 u) {
        vec2 i=floor(u),f=fract(u); f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main(){
        float d=length(cameraPosition-wp);
        vec2 uv=wp.xz*vec2(.97,1.85);
        float n1=noise(uv*.72+vec2(.22*time,time*.54));
        float n2=noise(uv*2.2+vec2(-.12*time,n1+time*.56));
        float n3=noise(uv*vec2(.39,.51)+vec2(-.1*time,.32*time));
        float n=n1*.48+n2*.38+n3*.14;
        vec3 c=mix(vec3(.03,.73,.85),vec3(.10,.945,.805),smoothstep(.2,.8,n3)*.65+(1.-smoothstep(9.,32.,d))*.35);
        c=mix(c,vec3(.068,.58,.86),smoothstep(19.,55.,d)*.78);
        c=mix(c,vec3(.85,1.,.97),smoothstep(.68,.76,n)*.8+smoothstep(.78,.83,n2)*.075);
        c+=pow(max(.0,n2),6.)*.15;
        c=mix(c,vec3(.81,.963,.995),smoothstep(39.,88.,d)*.91);
        vec3 lit=mix(c*vec3(.66,.72,.89),vec3(.95,.55,.65),smoothstep(8.,60.,d));
        float trail=abs((wp.x-cameraPosition.x)/d-.3+.26*(n-.5));
        lit=mix(lit,vec3(1.,.76,.35),exp(-10.*trail)*smoothstep(7.,21.,d));
        lit+=vec3(.55,.61,.44)*smoothstep(.56,.72,n);
        c=mix(c,lit,sunset);
        gl_FragColor=vec4(c,1.);
      }`,
    }),
  )
  ocean.rotation.x = -Math.PI / 2
  scene.add(ocean)
  return (x, y, z) => {
    sky.position.set(x, y, z)
    ocean.position.set(x, -3.24, z)
  }
}

function cloud(seed) {
  const r = rng(seed),
    p = new Brush()
  for (let i = 0; i < 13; i++) {
    const x = r() * 11 - 5.5,
      y = (1 - abs(x) / 6) * (1 + r() * 2.7),
      s = 1.15 + r() * 1.7
    p.put(ball, 0xf0fcff, x, y * 0.86, r(), s * 1.27, s * 0.89, s, 0, 0, 0, 0.11)
  }
  for (let i = 0; i < 9; i++)
    p.put(marble, 0xf0fbff, r() * 18 - 9, r() - 0.55, 2, 1 + r() * 3, 0.15 + r() * 0.65, 0.92, 0, 0, 0, 0.16)
  const m = p.end(cloudPaint)
  const attr = m.geometry.attributes
  for (let i = 0; i < attr.position.count; i++) {
    const h = attr.position.getY(i),
      v = attr.normal.getY(i)
    const color = new T.Color(0xc6efff).lerp(
      new T.Color(0xfffef5),
      Math.max(0.02, Math.min(0.98, h * 0.16 + v * 0.24 + 0.28)),
    )
    attr.color.setXYZ(i, ...color.toArray())
  }
  return m
}
function distantIsle(seed, plants, tall, falls, clock) {
  const g = new T.Group(),
    r = rng(seed),
    p = new Brush()
  const layer = (x, z, h, w) => {
    const crag = new RoundedBoxGeometry(w, h, w, 1, Math.min(w * 0.38, h * 0.26))
    p.put(
      crag,
      tall ? 0x3e91ac : 0x5896a5,
      x,
      h / 2 - 1,
      z,
      1,
      1,
      1,
      (r() - 0.5) * 0.15,
      r() * 0.85,
      0,
      0.035,
    )
    for (let i = 0; i < 11; i++) {
      const a = (TAU * i) / 11,
        f = 0.36 + r() * 0.12,
        dy = h * (0.6 + r() * 0.34) - 1
      p.put(
        marble,
        tall ? 0x297d88 : 0x2e8773,
        x + w * f * cos(a),
        dy * 0.5,
        z + w * f * sin(a),
        w * 0.18,
        dy * 0.64,
        w * 0.2,
        0.07,
        r(),
        0,
        0.3,
      )
      const size = w * (0.18 + r() * 0.09)
      p.put(
        marble,
        i % 2 ? 0x47ae57 : 0x2c9b6e,
        x + w * f * cos(a),
        h - 1 - r() * 0.48,
        z + w * f * sin(a),
        size,
        size * 0.8,
        size,
        0,
        0,
        0,
        0.34,
      )
    }
    p.put(marble, 0x69ba4b, x, h - 0.82, z, w * 0.61, w * 0.26, w * 0.58, 0, 0, 0, 0.29)
  }
  if (tall) {
    layer(-1.65, -1, 7.5, 4.2)
    layer(1, 0, 10.6, 4.5)
    layer(2.8, 0.5, 4.7, 2.8)
  } else layer(0, 0, 4.3, 5)
  for (let i = 0; i < 19; i++) {
    const a = (TAU * i) / 19,
      x = cos(a) * (4 + r() * 1.3),
      z = sin(a) * 2.6
    p.put(rock, i % 2 ? 0x87978a : 0x6b9190, x, 0.38, z, 0.8 + r(), 0.45 + r() * 1.2, 1.4, 0.05, r(), 0.07)
    p.put(
      marble,
      i % 2 ? 0x69bb39 : 0x18a162,
      x,
      1.1 + r() * 0.72,
      z,
      0.8 + r(),
      0.6 + r() * 0.73,
      1.2,
      0,
      0,
      0,
      0.35,
    )
  }
  p.put(marble, 0xffdf93, 0, 0.16, 0, 7, 0.65, 4.5)
  p.put(marble, 0xd6ffef, 0, -0.1, 0, 7.4, 0.25, 4.78)
  if (falls) {
    const waterfall = new T.PlaneGeometry(2.1, 8.6, 22, 24),
      pos = waterfall.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const h = pos.getY(i) / 8.6 + 0.5,
        u = pos.getX(i)
      pos.setXYZ(i, u * (1.18 - h * 0.33), 8.6 * h, 4.4 - 1.8 * h ** 6 - 0.15 * u * u + 0.06 * sin(u * 13))
    }
    g.add(
      new T.Mesh(
        waterfall,
        new T.ShaderMaterial({
          uniforms: { clock },
          vertexShader: `varying vec2 coord;
        void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
          fragmentShader: `uniform float clock; varying vec2 coord;
        void main(){
          float x=coord.x+sin(coord.y*4.+clock*.8)*.005;
          float h=coord.y;
          float t=h*10.+clock*6.+sin(x*20.)+cos(x*11.);
          float k=.32+.19*sin(x*29.)+.11*sin(x*80.)+.11*cos(x*116.);
          k+=.23*pow(max(0.,sin(t)),6.)+.48*pow(abs(x-.5)*2.,9.);
          k+=smoothstep(.75,1.,h)*.53+.35*smoothstep(.68,1.,1.-h);
          gl_FragColor=vec4(mix(vec3(.22,.78,.94),vec3(.85,1.,1.),k),1.);
        }`,
        }),
      ),
    )
    for (let j = 0; j < 22; j++)
      p.put(marble, 0xf3ffff, r() * 2.8 - 1.4, 0.1 + r() * 0.66, 4 + r() * 0.7, 0.52, 0.45, 0.54)
    p.put(marble, 0xd1ffff, 0, 0.03, 4.69, 2.32, 0.11, 1.27)
  }
  g.add(p.end())
  for (let i = 0; i < 4; i++)
    add(g, plants.palm(i), i < 2 ? -4.95 + r() : 3.62 + r() * 1.4, 1, r() * 2, 0.54 + r() * 0.32, r() * 1.3)
  return g
}

function birds() {
  const g = new T.Group(),
    geo = new T.BufferGeometry()
  geo.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      [0, 0, 0, -0.36, 0.18, 0.56, 0.08, 0.27, 0.94, 0.01, 0.095, 0.41, 0.16, 0, 0.025],
      3,
    ),
  )
  geo.setIndex([0, 1, 3, 1, 2, 3, 0, 3, 4])
  const m = new T.MeshBasicMaterial({ color: 0x246089, side: T.DoubleSide })
  for (let i = 0; i < 2; i++) {
    const wing = new T.Mesh(geo, m)
    wing.scale.z = i ? -1 : 1
    g.add(wing)
  }
  g.rotation.y = 1.08
  return g
}

export function landscape(scene, clock, sunset) {
  const r = rng(94),
    plants = createGarden(),
    climateAt = climate(scene, clock, sunset)
  const terrain = createTerrain(scene, islands, bridges, paths, palms)
  createBridges(scene, bridges)
  const clouds = [],
    peaks = [],
    flock = [],
    cliffs = []
  const reef = [
    [-36, 14, 1.28],
    [-20, 37, 1.16],
    [12, 43, 2],
    [36, 22, 1.4],
    [57, -9, 1.52],
    [61, -45, 2.5],
    [42, -61, 1.15],
    [24, -78, 1.93],
    [43, -106, 2.0],
    [24, -139, 1.25],
    [-12, -142, 1.62],
    [-35, -114, 1.82],
    [-25, -83, 1.57],
    [-27, -58, 1.31],
    [-54, -47, 2.15],
    [-64, -13, 1.47],
    [-22, 5, 0.63],
    [21, 4, 0.65],
  ]
  for (const [i, [x, z, s]] of reef.entries()) {
    const o = distantIsle(i * 213 + 15, plants, s > 0.7, [0, 2, 4, 5, 7, 10, 12, 13, 15].includes(i), clock)
    add(scene, o, x, -3.24, z, s, Math.atan2(-x, clampTarget(z) - z))
    cliffs.push(o)
  }
  for (let i = 0; i < 20; i++) {
    const p = new Brush()
    for (let k = 0; k < 6; k++) {
      const h = 3 + r() * 12
      p.put(ball, 0x91dfee, -11 + 4 * k, 0.12 * h, r() * 3, 3 + r() * 4, h * 0.88, 3, 0, 0, 0, -0.18)
    }
    const a = (TAU * i) / 20
    peaks.push(add(scene, p.end(plain), 0, 0, 0, 1.26, a))
    clouds.push(add(scene, cloud(741 + i), 0, 3 + 8 * r(), 0, 1.02 + r() * 1.75, a))
  }
  for (let i = 0; i < 10; i++) flock.push(add(scene, birds(), 0, 0, 0, 0.65 + r() * 0.56))
  const coral = new T.Color(0xffbea7),
    purple = new T.Color(0xb282ca)
  function clampTarget(z) {
    return Math.max(-105, Math.min(0, z + 14))
  }
  return (camera, run, t) => {
    terrain(camera, run)
    const c = camera.position
    climateAt(c.x, c.y, c.z)
    cloudPaint.color.set(0xffffff).lerp(coral, sunset.value)
    plain.color.set(0xffffff).lerp(purple, sunset.value)
    for (let i = 0; i < peaks.length; i++) {
      const a = (TAU * i) / peaks.length
      peaks[i].position.set(c.x + sin(a) * 103, -3.6, c.z + cos(a) * 103)
      const b = a + t * 0.002
      clouds[i].position.x = c.x + sin(b) * 89
      clouds[i].position.z = c.z + cos(b) * 89
    }
    for (const m of cliffs) m.visible = m.position.distanceTo(c) < 101
    flock.forEach((g, i) => {
      const a = t * 0.108 + i * 0.068 + (i > 4 ? 2.6 : 0)
      const x = sin(a) * 28,
        z = -30 + cos(a) * 15
      g.position.set(x, 10 + sin(i * 71 + a) * 1.35, z + sin(i * 5) * 3)
      g.rotation.y = Math.atan2(sin(a) * 15, cos(a) * 28)
      g.children.forEach((wing, k) => (wing.rotation.x = (k ? 1 : -1) * (0.078 + 0.5 * sin(4.3 * t + 4 * i))))
    })
  }
}
