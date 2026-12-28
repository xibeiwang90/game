import * as T from 'three'
import { hoops, WIND } from './ring-collision.js'

// A brass wind gate with an enamel rim, luminous inlay and feathered tips.
// Share the parts between gates. Only the current destination wears the crown.
export function windGates(scene, map) {
  if (!map.open) return
  const brass = new T.MeshStandardMaterial({
    color: 0xffb322,
    emissive: 0xc45300,
    emissiveIntensity: 0.46,
    roughness: 0.34,
    metalness: 0.28,
  })
  const aqua = new T.MeshStandardMaterial({ color: 0x21dace, emissive: 0x008c93, roughness: 0.39 })
  const cream = new T.MeshBasicMaterial({ color: 0xfff8cc })
  const white = new T.MeshBasicMaterial({ color: 0xf3ffff })
  const halo = new T.TorusGeometry(WIND.radius, WIND.tube, 10, 64)
  const seam = new T.TorusGeometry(WIND.seam, WIND.seamTube, 6, 64)
  const wire = new T.TorusGeometry(WIND.wire, WIND.wireTube, 5, 64)
  const wing = new T.SphereGeometry(1, 12, 7)
  const gem = new T.OctahedronGeometry(1)
  function attach(parent, geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) {
    const m = new T.Mesh(geo, mat)
    m.position.set(x, y, z)
    m.scale.set(sx, sy, sz)
    parent.add(m)
    return m
  }
  const crown = new T.Group()
  for (const s of [-1, 1])
    for (let j = 0; j < 3; j++) {
      const quill = attach(
        crown,
        wing,
        j === 0 ? brass : cream,
        s * (4.34 - j * 0.15),
        0.46 - 0.47 * j,
        0,
        1.08 - j * 0.17,
        0.18,
        0.18,
      )
      quill.rotation.z = s * (0.45 - j * 0.165)
    }
  const sparkles = new T.Group()
  for (let i = 0; i < 12; i++) {
    const a = (Math.PI * i) / 6
    const light = attach(
      sparkles,
      gem,
      i % 3 === 0 ? brass : cream,
      Math.cos(a) * 4.02,
      Math.sin(a) * 4.02,
      0,
      0.145,
      0.23,
      0.15,
    )
    light.rotation.z = a - Math.PI / 2
  }
  crown.add(sparkles)
  attach(crown, wire, cream, 0, 0, 0)
  const jewel = attach(crown, gem, brass, 0, 4.2, 0, 0.56, 0.78, 0.45)
  attach(crown, gem, cream, 0, 4.2, 0.29, 0.29, 0.45, 0.18)
  scene.add(crown)
  // Fade the near ring during a ground crossing. Its rim can otherwise
  // pass between the chase camera and a leaping animal.
  const faint = [brass, cream, aqua, white].map((m) => {
    const mat = m.clone()
    mat.transparent = true
    mat.depthWrite = false
    return mat
  })
  const trimParts = []
  crown.traverse((o) => {
    if (o.isMesh) trimParts.push([o, o.material, o.material === brass ? 0 : 1])
  })
  const gates = map.rings.map((p, i) => {
    const g = new T.Group()
    g.position.set(p.x, p.y, p.z)
    g.rotation.y = hoops(map).wind[i].angle
    const band = attach(g, halo, aqua, 0, 0, 0)
    const trim = attach(g, seam, white, 0, 0, 0)
    scene.add(g)
    return { g, band, trim }
  })
  const draw = (r, t, playing) => {
    crown.visible = false
    for (const [i, { g, band, trim }] of gates.entries()) {
      const d = Math.hypot(g.position.x - r.x, g.position.z - r.z)
      const target = i === r.focus
      g.visible = playing && !r.rings.has(i) && d < (target ? 300 : 133)
      if (!g.visible) continue
      const e = r.mischief?.event
      const faded = e && !r.wing && d < 11 && Math.hypot(g.position.x - e.tx, g.position.z - e.tz) < 8
      if (faded) {
        const fade = T.MathUtils.smoothstep(Math.min(e.age, e.duration - e.age), 0, 0.22)
        for (const mat of faint) mat.opacity = 1 - 0.86 * fade
      }
      band.material = faded ? faint[target ? 0 : 2] : target ? brass : aqua
      trim.material = faded ? faint[target ? 1 : 3] : target ? cream : white
      if (target) {
        for (const [mesh, original, index] of trimParts) mesh.material = faded ? faint[index] : original
        crown.visible = true
        crown.position.copy(g.position)
        crown.rotation.copy(g.rotation)
        sparkles.rotation.z = t * 0.45
        jewel.rotation.y = 0.4 * Math.sin(t * 3)
      }
    }
  }
  draw.dispose = () => faint.forEach((mat) => mat.dispose())
  return draw
}

// Sample the path in world space to draw a pair of tapered slipstreams.
// Moving the camera or orbiting a stationary bird must never create trails.
export function slipstream(scene) {
  const count = 26,
    trails = []
  for (const side of [-1, 1]) {
    const geom = new T.BufferGeometry()
    const points = new T.BufferAttribute(new Float32Array(count * 6), 3)
    geom.setAttribute('position', points)
    const indices = []
    for (let i = 0; i < count - 1; i++) {
      const j = 2 * i
      indices.push(j, j + 1, j + 2, j + 2, j + 1, j + 3)
    }
    geom.setIndex(indices)
    const mat = new T.MeshBasicMaterial({
      color: 0xcafffc,
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.43,
      depthWrite: false,
    })
    const m = new T.Mesh(geom, mat)
    m.frustumCulled = false
    m.visible = false
    scene.add(m)
    trails.push({ side, m, points, samples: [] })
  }
  return (r, t) => {
    for (const { m, side, points, samples } of trails) {
      m.visible = !!r.wing && r.speed > 8
      if (!m.visible) {
        samples.length = 0
        continue
      }
      const sin = Math.sin(r.heading),
        cos = Math.cos(r.heading)
      if (samples[0]?.t !== t)
        samples.unshift({
          t,
          x: r.x + side * 1.05 * cos - 0.4 * sin,
          y: r.y + 2.1 - side * r.bank * 0.95,
          z: r.z + side * 1.05 * sin + 0.4 * cos,
        })
      while (samples.length > count || t - samples.at(-1).t > 0.28) samples.pop()
      for (let j = 0; j < count; j++) {
        const v = samples[Math.min(j, samples.length - 1)]
        const thick = (1 - Math.min(1, j / Math.max(1, samples.length - 1))) * 0.046
        points.setXYZ(j * 2, v.x, v.y + thick, v.z)
        points.setXYZ(j * 2 + 1, v.x, v.y - thick, v.z)
      }
      points.needsUpdate = true
    }
  }
}
