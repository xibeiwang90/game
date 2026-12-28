import * as T from 'three'

function cutStar() {
  const star = new T.Shape()
  for (let i = 0; i < 10; i++) {
    const angle = Math.PI * (0.5 + i / 5)
    const r = i % 2 ? 0.39 : 0.72
    star[i ? 'lineTo' : 'moveTo'](Math.cos(angle) * r, Math.sin(angle) * r)
  }
  star.closePath()
  return new T.ExtrudeGeometry(star, {
    depth: 0.12,
    bevelSize: 0.055,
    bevelThickness: 0.055,
    bevelSegments: 3,
    steps: 1,
  }).translate(0, 0, -0.06)
}

// A gold rim, coral face and raised white cross match the life display.
// Pool the visible supplies even on the largest map.
function collectible() {
  const node = new T.Group()
  const rim = new T.Mesh(
    cutStar(),
    new T.MeshStandardMaterial({ color: 0xffbe25, emissive: 0x913912, roughness: 0.32 }),
  )
  const face = new T.Mesh(rim.geometry, new T.MeshStandardMaterial({ color: 0xff4254, emissive: 0xb60b38 }))
  face.scale.setScalar(0.82)
  face.position.z = 0.085
  const bar = new T.Mesh(new T.BoxGeometry(0.41, 0.135, 0.07), new T.MeshBasicMaterial({ color: 0xfffef2 }))
  bar.position.z = 0.206
  const stem = bar.clone()
  stem.rotation.z = Math.PI / 2
  const ring = new T.Mesh(
    new T.TorusGeometry(0.61, 0.045, 6, 30),
    new T.MeshBasicMaterial({ color: 0xffdf74 }),
  )
  ring.rotation.x = Math.PI / 2
  node.add(rim, face, bar, stem, ring)
  return node
}

function roadMark() {
  const layer = new T.Group()
  const dark = new T.MeshBasicMaterial({ color: 0x6a1c30, side: T.DoubleSide })
  const warm = new T.MeshBasicMaterial({ color: 0xffb633, side: T.DoubleSide })
  const stripe = new T.PlaneGeometry(0.35, 0.48)
  const base = new T.Mesh(new T.PlaneGeometry(3.68, 0.6), dark)
  base.rotation.x = -Math.PI / 2
  layer.add(base)
  for (let n = -2; n <= 2; n++) {
    const slab = new T.Mesh(stripe, warm)
    slab.rotation.set(-Math.PI / 2, 0, -0.43)
    slab.position.set(0.72 * n, 0.012, 0)
    layer.add(slab)
  }
  return layer
}

export function starArt(scene) {
  const template = collectible()
  const slots = Array.from({ length: 10 }, () => template.clone())
  const mark = roadMark()
  scene.add(mark, ...slots)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  return (r, t, camera, playing) => {
    const life = r.vitals
    const active = playing && life && !life.out && !r.done
    const hazard = active && life.hazard
    mark.visible = !!hazard
    if (hazard) {
      mark.position.set(hazard.x, hazard.y + 0.06, hazard.z)
      mark.rotation.y = hazard.angle
      mark.children[1].material.color.set(hazard.urgent ? 0xff5b42 : 0xffca44)
    }
    let n = 0
    if (active)
      for (const p of life.items) {
        if (life.taken.has(p.id)) continue
        const d2 = (r.x - p.x) ** 2 + (r.z - p.z) ** 2 + (r.y - p.y) ** 2
        if (d2 > 58 ** 2) continue
        const slot = slots[n++]
        const phase = reduced ? 0 : Math.sin(t * 3.2 + p.id)
        slot.visible = true
        slot.position.set(p.x, p.y + 0.13 * phase, p.z)
        slot.rotation.set(
          -0.18,
          Math.atan2(camera.position.x - p.x, camera.position.z - p.z) + phase * 0.35,
          0.12 * phase,
          'YXZ',
        )
        slot.children[4].position.y = -1.37 - 0.13 * phase
        slot.children[4].rotation.x = Math.PI / 2 + 0.18
        slot.scale.setScalar(Math.min(1, (58 - Math.sqrt(d2)) / 8))
        if (n === slots.length) break
      }
    for (; n < slots.length; n++) slots[n].visible = false
  }
}
