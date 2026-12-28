import * as T from 'three'
import { animalFactory } from './mischief-models.js'

const { sin, cos, min, max, abs, PI } = Math
const tau = 2 * PI
const smooth = T.MathUtils.smoothstep

function groundMark(fragmentShader, uniforms = {}) {
  const m = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      vertexShader: `
    varying vec2 p;
    void main(){
      p = uv - .5;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
    }`,
      fragmentShader: 'varying vec2 p;\n' + fragmentShader,
    }),
  )
  m.rotation.order = 'YXZ'
  m.rotation.x = -PI / 2
  return m
}

// Crossings are reserved on a flat patch. Short moving chevrons show the
// animal's travel direction without drawing a target over the rider.
function crossing(scene) {
  const u = { age: { value: 0 }, lengthM: { value: 1 }, danger: { value: 0 }, fade: { value: 1 } }
  const track = groundMark(
    `
    uniform float age, lengthM, danger, fade;
    void main(){
      float side = abs(p.y);
      float a = p.x * lengthM - age*1.55;
      float arrow = abs(fract(a*.75 + side*.86)-.5);
      float stripe = (1.-smoothstep(.068,.1,arrow))*(1.-smoothstep(.215,.24,side));
      float dash = (1.-smoothstep(.015,.04,abs(side-.385))) *
                   smoothstep(.2,.24,fract((p.x+.5)*lengthM));
      float ink = max(dash,stripe);
      float edge = (1.-smoothstep(.355,.48,abs(p.x))) * (1.-smoothstep(.39,.44,side));
      vec3 tint = mix(vec3(1.,.235,.255),vec3(1.,.72,.55), stripe * .85);
      gl_FragColor = vec4(tint,fade*edge*(.14 + danger*.13 + ink*.49));
    }`,
    u,
  )
  scene.add(track)
  const groups = new Map()
  let active
  return (e) => {
    if (active) active.group.visible = false
    track.visible = !!e && !e.resolved
    if (!e) return
    if (!groups.has(e.type)) {
      const make = animalFactory(e.type)
      const group = new T.Group()
      const actors = e.members.map(() => {
        const a = make()
        a.shadow = groundMark(
          `
          uniform float strength;
          void main(){
            float d = dot(p,p)*4.;
            gl_FragColor = vec4(.135,.058,.185, strength * (1.-smoothstep(.0,1.,d)));
          }`,
          { strength: { value: 1 } },
        )
        group.add(a.shadow, a.mesh)
        return a
      })
      scene.add(group)
      groups.set(e.type, { group, actors })
    }
    active = groups.get(e.type)
    active.group.visible = true
    const scale = smooth(min(e.age, e.duration - e.age), 0, 0.16)
    const yaw = PI - e.heading
    const look = Math.sign((e.originX - e.tx) * cos(yaw) - (e.originZ - e.tz) * sin(yaw))
    const crab = e.type === 'crab'
    const face = crab ? yaw + (look * PI) / 2 : yaw
    if (track.visible) {
      const first = e.members[0],
        last = e.members.at(-1)
      const size = 2 * e.span + Math.hypot(first.x - last.x, first.z - last.z)
      track.position.set(e.tx, e.ty + 0.072, e.tz)
      track.rotation.y = yaw - PI / 2
      track.scale.set(size, 2.35, 1)
      u.lengthM.value = size
      u.age.value = e.age
      u.danger.value = 1 - smooth(abs(e.eta), 0.11, 0.76)
      u.fade.value = scale
    }
    for (let i = 0; i < e.members.length; i++) {
      const m = e.members[i],
        a = active.actors[i]
      const h = max(0, m.y - m.groundY)
      a.mesh.position.set(m.x, m.y, m.z)
      a.mesh.scale.setScalar(max(0.001, scale))
      a.mesh.rotation.y = face
      a.pose(e, m, i, look)
      const size = (e.type === 'ants' ? 0.98 : 1.8) * scale * (1 + h * 0.07)
      a.shadow.rotation.y = yaw
      a.shadow.position.set(m.x, m.groundY + 0.087, m.z)
      a.shadow.scale.set(size, size * 1.42, 1)
      a.shadow.material.uniforms.strength.value = 0.47 / (1 + h * 0.46)
    }
  }
}

// Fresnel only at grazing angles. The centre of the sphere stays clear so
// feathers, a charging jump and the road are visible through it.
function shield(scene) {
  const pulse = { value: 0 }
  const bubble = new T.Mesh(
    new T.SphereGeometry(1, 44, 28),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { pulse },
      vertexShader: `
      varying vec3 n, eye;
      void main(){
        vec4 v = modelViewMatrix * vec4(position,1.);
        n = normalMatrix * normal;
        eye = -v.xyz;
        gl_Position = projectionMatrix * v;
      }`,
      fragmentShader: `
      varying vec3 n, eye;
      uniform float pulse;
      void main() {
        vec3 N = normalize(n);
        float d = 1. - clamp(dot(N,normalize(eye)),0.,1.);
        float ripple = .5+.5*sin(6.*N.y+2.2*N.x+pulse*1.8);
        float glint = pow(max(0.,dot(N,normalize(vec3(-.56,.72,.4)))),64.);
        float alpha = pow(d,2.85)*(.31+.25*ripple) + .24*pow(d,11.) + .29*glint;
        vec3 tint = mix(vec3(.19,.83,1.), vec3(.9,.995,1.),glint+pow(d,9.));
        gl_FragColor = vec4(tint,alpha);
      }`,
    }),
  )
  const bits = new T.InstancedMesh(
    new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0.9 }),
    32,
  )
  bits.frustumCulled = false
  bits.geometry.addEventListener('dispose', () => bits.dispose())
  bits.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const color = new T.Color()
  for (let i = 0; i < 32; i++) bits.setColorAt(i, color.set([0xf7ffff, 0x6cecff, 0xa3f6ff, 0xffffff][i % 4]))
  const little = new T.Object3D()
  let last = 0
  scene.add(bubble, bits)
  return (r, m, t) => {
    const flash = m?.flash || 0
    const raised = !!m?.shield && !r.fall && !r.ride?.down && !r.crash && !r.done
    bubble.visible = raised
    bits.visible = raised || flash > 0
    if (raised) {
      const breathe = 0.026 * sin(t * 3.3)
      bubble.position.set(r.x, r.y + 1.87, r.z)
      bubble.scale.set(1.54 + breathe, 1.96 + breathe, 1.54 + breathe)
      pulse.value = t
    }
    if (flash > last) bits.position.set(r.x, r.y + 1.87, r.z)
    else if (!flash && raised) bits.position.copy(bubble.position)
    last = flash
    if (!bits.visible) return
    if (flash) {
      const k = 1 - flash / 0.6
      bits.count = 32
      bits.material.opacity = 0.98 * (1 - smooth(k, 0.38, 1))
      for (let i = 0; i < bits.count; i++) {
        const z = 1 - (2 * i + 1) / bits.count
        const a = i * 2.39996,
          radius = 1.51 + k * (1.59 + 0.45 * cos(i * 3.7))
        const side = radius * Math.sqrt(1 - z * z)
        little.position.set(side * cos(a), z * radius + 0.87 * k - 1.82 * k * k, side * sin(a))
        little.rotation.set(a + k * 5, i + k * 9, i * 3 + k * 5)
        const size = (1 - 0.7 * k) * (0.077 + 0.04 * sin(i * 2.3))
        little.scale.set(size, size * 2.48, size * 0.5)
        little.updateMatrix()
        bits.setMatrixAt(i, little.matrix)
      }
    } else {
      // Crossed, tapered diamonds glint along the bubble rather than on the HUD.
      bits.count = 12
      bits.material.opacity = 0.86
      for (let i = 0; i < 6; i++) {
        const y = 0.71 * sin(i * 2.32 + t * 0.89),
          a = (i * tau) / 6 + t * 0.68
        const rad = 1.56 * Math.sqrt(1 - y * y)
        little.position.set(rad * sin(a), y * 1.96, rad * cos(a))
        const size = 0.015 + 0.089 * max(0, sin(i * 3.63 + t * 4.2)) ** 4
        for (let j = 0; j < 2; j++) {
          little.rotation.set(0.097, a, 0.16 + j * PI * 0.5)
          little.scale.set(size * 0.24, size * (j ? 0.72 : 1.24), size * 0.24)
          little.updateMatrix()
          bits.setMatrixAt(i * 2 + j, little.matrix)
        }
      }
    }
    bits.instanceMatrix.needsUpdate = true
  }
}

export function mischiefArt(scene) {
  const animals = crossing(scene),
    protection = shield(scene)
  return (run, dt, t, state) => {
    const m = state === 'play' || state === 'pause' ? run.mischief : null
    animals(m?.event)
    protection(run, m, t)
  }
}
