import * as T from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { wearAccessory } from './accessories.js'
import { undyed } from './plumage.js'
import { clamp, delta, ground, RADIUS, smooth } from './course.js'
import { rollFold } from './timber-collision.js'
import { friendColor } from './minimap.js'

const { PI, sin, hypot } = Math
const up = new T.Vector3(0, 1, 0)
const normal = new T.Vector3(0, 0, 1)

// Render names as sprites so walls and foreground branches can hide them.
// The texture is rasterized once per connection state, never once per frame.
function nameplate(user, online) {
  const canvas = document.createElement('canvas')
  const c = canvas.getContext('2d')
  const font = 'bold 32px "Microsoft YaHei", system-ui, sans-serif'
  c.font = font
  const name = Array.from(user)
  while (name.length && c.measureText(name.join('')).width > 222) name.pop()
  const label = name.join('') + (name.join('') === user ? '' : '…') + (online ? '' : ' · 离线')
  const w = (canvas.width = Math.ceil(c.measureText(label).width) + 74)
  canvas.height = 76
  c.fillStyle = online ? '#073b52' : '#415867'
  c.strokeStyle = '#fff9e2'
  c.lineWidth = 4
  c.beginPath()
  c.arc(31, 31, 28, PI / 2, 1.5 * PI)
  c.arc(w - 31, 31, 28, -PI / 2, PI / 2)
  c.closePath()
  c.fill()
  c.stroke()
  c.beginPath()
  c.moveTo(w / 2 - 12, 60)
  c.lineTo(w / 2, 74)
  c.lineTo(w / 2 + 12, 60)
  c.fillStyle = c.strokeStyle
  c.fill()
  c.beginPath()
  c.arc(31, 31, 11, 0, PI * 2)
  c.fillStyle = online ? friendColor(user) : '#a1b9be'
  c.fill()
  c.font = font
  c.textBaseline = 'middle'
  c.fillStyle = '#ffffff'
  c.fillText(label, 51, 31)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  return map
}

// The local player's active model may already be dyed, dressed or mid-flap.
// Share immutable GLB buffers but keep skeletons, colours and opacity independent.
function avatar(scene, cast, mount, p, footprint) {
  const id = Object.hasOwn(cast, p.bird) ? p.bird : 'macaw'
  const food = ['pancake', 'cheese'].includes(p.food) ? p.food : 'seed'
  const bird = clone(cast[id].scene)
  const copied = []
  bird.traverse((o) => {
    if (o.userData.dressSlot) copied.push(o)
    if (o.isMesh) o.geometry = undyed(o.geometry)
  })
  for (const o of copied) o.removeFromParent()
  bird.position.set(0, 0, 0)
  bird.getObjectByProperty('isSkinnedMesh', true).pose()
  const mantle = bird.getObjectByName('Sapphire mantle')
  if (mantle) mantle.visible = true

  const root = new T.Group()
  const body = new T.Group()
  const pivot = new T.Group()
  const seed = new T.Group()
  seed.add(mount(food))
  body.add(pivot)
  pivot.add(bird)
  root.add(body, seed)
  root.name = 'Friend ' + p.user
  const owned = new Map()
  root.traverse((o) => {
    if (!o.isMesh) return
    if (!owned.has(o.material)) owned.set(o.material, o.material.clone())
    o.material = owned.get(o.material)
    o.castShadow = false
  })
  const label = new T.Sprite(
    new T.SpriteMaterial({
      depthWrite: false,
      sizeAttenuation: false,
      fog: false,
      toneMapped: false,
    }),
  )
  label.position.y = 4
  root.add(label)
  const shadow = footprint.clone()
  shadow.material = footprint.material.clone()
  root.add(shadow)
  scene.add(root)

  const mixer = new T.AnimationMixer(bird)
  const actions = Object.fromEntries(cast[id].animations.map((clip) => [clip.name, mixer.clipAction(clip)]))
  const wings = ['WingR', 'WingL'].map((name) => bird.getObjectByName(name))
  const bases = wings.map((o) => o.quaternion.clone())
  const materials = new Map()
  const axis = new T.Vector3()
  const rot = new T.Quaternion()
  let active, online, outfit, shownOpacity
  let heading = p.heading || 0,
    bank = 0,
    wheel = 0,
    turn = 0,
    spinning = false
  let from = { ...p },
    dest = { ...p },
    began = 0,
    span = 0,
    elapsed = 0
  root.position.set(p.x, p.y, p.z)
  const location = new T.Vector3()
  function visibility(opacity) {
    if (shownOpacity === opacity) return
    shownOpacity = opacity
    for (const [mat, base] of materials) {
      mat.opacity = base.opacity * opacity
      mat.transparent = base.transparent || opacity < 1
      mat.depthWrite = base.depthWrite && opacity === 1
    }
  }
  function update(next, run, camera, t, dt, width, height, labels) {
    const loc = root.position
    const previousX = loc.x,
      previousZ = loc.z
    if (next.x !== dest.x || next.y !== dest.y || next.z !== dest.z || next.heading !== dest.heading) {
      from = { x: loc.x, y: loc.y, z: loc.z, heading }
      dest = { ...next }
      // Between server samples take the shortest turn. A respawn or change
      // of arena snaps instead of drawing a flight straight through a wall.
      const gap = hypot(dest.x - loc.x, dest.y - loc.y, dest.z - loc.z)
      span = gap > 12 ? 0 : clamp(t - began, 0.055, 0.13)
      began = t
      elapsed = 0
    }
    // Advance even on frames with a fresh packet (slow mobile displays).
    elapsed += dt
    const k = span ? clamp(elapsed / span) : 1
    loc.lerpVectors(from, dest, k)
    heading = (from.heading || 0) + k * delta(from.heading || 0, dest.heading || 0)
    bank += ((next.bank || 0) - bank) * (1 - Math.exp(-dt * 14))
    const distance = loc.distanceTo(camera.position)
    root.visible = distance < 115 && distance > 2
    if (!root.visible) return

    if (online !== (next.online !== false)) {
      online = next.online !== false
      label.material.map?.dispose()
      label.material.map = nameplate(next.user, online)
      label.material.needsUpdate = true
    }
    const look = next.outfit
    const key = [look?.eyes, look?.head, look?.neck, look?.body, look?.plumage].join('|')
    if (key !== outfit) {
      visibility(1)
      wearAccessory(bird, id, look)
      outfit = key
      materials.clear()
      root.traverse((o) => {
        if (!o.isMesh || o === shadow) return
        const m = o.material
        materials.set(m, { opacity: m.opacity, transparent: m.transparent, depthWrite: m.depthWrite })
      })
    }

    const flying = next.wing,
      jumping = next.air || flying
    const speed = online ? next.speed || 0 : 0
    if (next.spin && !spinning) turn = 0.001
    spinning = !!next.spin
    if (turn) {
      turn += dt / (id === 'bluegold' && !run.multiplayer.racing ? 0.9 : 0.68)
      if (turn >= 1) turn = 0
    }
    const pose = jumping ? 'Fly' : turn ? 'Duck' : speed > 0.21 ? 'Run' : 'Idle'
    if (pose !== active) {
      if (active) actions[active].fadeOut(0.12)
      const to = actions[pose].reset().play()
      if (active) to.fadeIn(0.12)
      active = pose
    }
    actions.Run.timeScale = clamp(speed / 6.4, 0.7, 1.9)
    for (let i = 0; i < 2; i++) wings[i].quaternion.copy(bases[i])
    mixer.update(online ? dt : 0)
    const spread = flying ? 0.58 + 0.09 * sin(t * 9) : Math.abs(bank) * 0.81
    for (let i = 0; i < 2; i++) {
      bases[i].copy(wings[i].quaternion)
      wings[i].rotateZ(i ? -spread : spread)
      wings[i].rotateY(0.62 * spread)
    }
    const yaw = PI / 2 - heading
    body.position.y = 2 * RADIUS + (flying ? 0.058 * sin(t * 8) : 0)
    body.rotation.set(bank, yaw, 0, 'YXZ')
    const fold = rollFold(turn)
    pivot.rotation.z = -2 * PI * smooth((turn - 0.06) / 0.89) - (flying ? 0.48 : 0.096) * clamp(speed / 14)
    pivot.scale.set(1 - 0.47 * fold, 1 - 0.34 * fold, 1 - 0.17 * fold)
    pivot.position.y = 0.55 * fold
    bird.position.y = -0.87 * fold
    seed.visible = !flying
    seed.position.y = RADIUS
    const dx = loc.x - previousX,
      dz = loc.z - previousZ,
      length = hypot(dx, dz)
    if (seed.visible && length > 0 && length < 4) {
      if (food === 'seed') {
        axis.set(dz / length, 0, -dx / length)
        seed.quaternion.premultiply(rot.setFromAxisAngle(axis, length / RADIUS)).normalize()
      } else wheel -= length / RADIUS
    }
    if (food !== 'seed') seed.rotation.set(0, yaw, wheel, 'YXZ')

    const surface = ground(loc.x, loc.z, run.map)
    shadow.visible = !!surface && loc.y - surface.y < 4
    if (shadow.visible) {
      const bridge = surface.bridge
      shadow.position.set(0, surface.y - loc.y + (bridge ? 0.092 : 0.042), 0)
      shadow.scale.setScalar(2.63)
      shadow.material.opacity = (online ? 0.72 : 0.22) * (1 - clamp((loc.y - surface.y) / 4))
      if (bridge) {
        const x = bridge.x2 - bridge.x1,
          z = bridge.z2 - bridge.z1
        const slope = (bridge.y2 - bridge.y1) / (x * x + z * z)
        shadow.quaternion.setFromUnitVectors(normal, axis.set(-x * slope, 1, -z * slope).normalize())
      } else shadow.rotation.set(-PI / 2, 0, 0)
    }

    // Passing directly between the camera and the local bird should never
    // hide the player's own silhouette.
    location.copy(loc).addScaledVector(up, 2.29).applyMatrix4(camera.matrixWorldInverse)
    const overlap = location.z > -11.5 && hypot(location.x, location.y) < 1.35
    visibility(online ? (overlap ? 0.28 : 1) : 0.38)
    label.visible = false
    if (distance > 82 || location.z > -3) return
    location.copy(loc).addScaledVector(up, label.position.y).project(camera)
    if (Math.abs(location.x) > 1 || Math.abs(location.y) > 1) return
    const image = label.material.map.image
    const s = (width < 640 || height < 500 ? 0.35 : 0.41) * (1 - 0.2 * smooth((distance - 34) / 45))
    const w = image.width * s,
      h = image.height * s
    const edge = Math.max(0, width / 2 - w / 2 - 3)
    const anchor = width * 0.5 * location.x
    const x = clamp(anchor, -edge, edge)
    let y = height * 0.5 * location.y
    const base = y
    const halo = 0.071 * height * camera.projectionMatrix.elements[5]
    if (Math.abs(x) < halo + w / 2 && Math.abs(y + h / 2) < halo + h / 2) y = halo
    for (
      let i = 0;
      i < 3 && labels.some((r) => Math.abs(x - r.x) < (r.w + w) / 2 && Math.abs(y - r.y) < h);
      i++
    )
      y += h
    if (y + h > height * 0.5 || y - base > h * 3.1) return
    labels.push({ x, y, w })
    const scale = 2 / (height * camera.projectionMatrix.elements[5])
    label.scale.set(w * scale, h * scale, 1)
    label.center.set(0.5 + (anchor - x) / w, (base - y) / h)
    label.visible = true
  }
  function dispose() {
    mixer.stopAllAction()
    mixer.uncacheRoot(bird)
    wearAccessory(bird, id, '')
    shadow.material.dispose()
    label.material.map?.dispose()
    label.material.dispose()
    for (const m of owned.values()) m.dispose()
    bird.traverse((o) => o.skeleton?.dispose())
    root.removeFromParent()
  }
  return { update, dispose, bird: p.bird, food: p.food }
}

export function partyView(scene, cast, mount, footprint) {
  const riders = new Map()
  function clear() {
    for (const avatar of riders.values()) avatar.dispose()
    riders.clear()
  }
  function draw(run, camera, t, dt, width, height) {
    const party = run.multiplayer
    if (!party?.players) {
      if (riders.size) clear()
      return
    }
    camera.updateMatrixWorld()
    const present = new Set()
    const labels = []
    for (const p of party.players) {
      if (p.user === party.me) continue
      present.add(p.user)
      let rider = riders.get(p.user)
      if (!rider || rider.bird !== p.bird || rider.food !== p.food) {
        rider?.dispose()
        rider = avatar(scene, cast, mount, p, footprint)
        riders.set(p.user, rider)
      }
      rider.update(p, run, camera, t, dt, width, height, labels)
    }
    for (const [name, rider] of riders) {
      if (present.has(name)) continue
      rider.dispose()
      riders.delete(name)
    }
  }
  return { draw, clear }
}
