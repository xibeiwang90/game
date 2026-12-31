import * as T from 'three'
import { windGates, slipstream } from './sky-art.js'
import { makeSecretArt } from './secret-art.js'
import { rollFold } from './timber-collision.js'
import { chaseAngle } from './chase.js'
import { expandFlock } from './flock.js'
import { hunters, leanRide } from './hunters.js'
import { reaction, moveRider } from './reaction.js'
import { markers } from './markers.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { starArt } from './star-art.js'
import { mischiefArt } from './mischief-art.js'
import { wearAccessory, registerFlock } from './accessories.js'
import { partyView } from './party-view.js'
import { wardrobe } from './purse.js'
import hero from '../assets/parrot.glb'
import shell from '../assets/seed.glb'
import cockatiel from '../assets/cockatiel.glb'
import lovebird from '../assets/lovebird.glb'
import conure from '../assets/conure.glb'
import { makeMount } from './mounts.js'
import { createFriend, makePrize } from './friends.js'
const species = { macaw: hero, cockatiel, lovebird, conure }
import { themedProps, goalArch } from './themes.js'
import { createProps } from './obstacles.js'
import { RADIUS, clamp, smooth, padsOf, dist, azimuth, delta, ground } from './course.js'

import { arch, feather } from './treasures.js'

const tau = Math.PI * 2,
  mix = T.MathUtils.lerp
const { sin, cos, abs } = Math
const vec = (x, y, z) => new T.Vector3(x, y, z)
const load = (data) => new GLTFLoader().parseAsync(data.buffer, '')
function radialMask(power = 2.3) {
  const n = 96,
    a = new Uint8Array(n * n * 4)
  for (let i = 0; i < n * n; i++) {
    const d = Math.hypot((i % n) / n - 0.5, Math.floor(i / n) / n - 0.5)
    a.set([255, 255, 255, 255 * clamp(1 - 2 * d) ** power], 4 * i)
  }
  const tex = new T.DataTexture(a, n, n)
  tex.magFilter = T.LinearFilter
  tex.minFilter = T.LinearFilter
  tex.needsUpdate = true
  return tex
}
function ellipse(mask, color) {
  const m = new T.Mesh(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      color,
      map: mask,
      transparent: true,
      opacity: 0.61,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  )
  m.rotation.x = -Math.PI / 2
  return m
}
function seedToken() {
  const root = new T.Group(),
    mesh = new T.SphereGeometry(0.186, 16, 10)
  const pos = mesh.attributes.position,
    colors = []
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / 0.186,
      k = 1 - 0.26 * y
    pos.setXYZ(i, pos.getX(i) * k, pos.getY(i) * 1.37, pos.getZ(i) * k * 0.75)
    colors.push(...new T.Color(y < -0.35 ? 0xff8a00 : y > 0.56 ? 0xffed69 : 0xffbd02).toArray())
  }
  mesh.computeVertexNormals()
  mesh.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const kernel = new T.Mesh(
    mesh,
    new T.MeshStandardMaterial({ vertexColors: true, emissive: 0x9f4700, roughness: 0.28, metalness: 0.18 }),
  )
  const curve = new T.CatmullRomCurve3([
    vec(-0.053, -0.23, 0.044),
    vec(0.006, -0.12, 0.14),
    vec(0.05, 0.04, 0.12),
    vec(0.02, 0.213, 0.045),
  ])
  const seam = new T.Mesh(
    new T.TubeGeometry(curve, 10, 0.016, 5, false),
    new T.MeshBasicMaterial({ color: 0xfff8ac }),
  )
  root.add(kernel, seam)
  return root
}
function arrows() {
  const face = new T.Shape()
  face.moveTo(-0.22, -0.6)
  face.lineTo(0.08, -0.6)
  face.lineTo(0.41, 0)
  face.lineTo(0.08, 0.6)
  face.lineTo(-0.22, 0.6)
  face.lineTo(0.09, 0)
  const g = new T.Group()
  const geo = new T.ShapeGeometry(face),
    mat = new T.MeshBasicMaterial({ color: 0xfff6be, side: T.DoubleSide })
  for (let i = 0; i < 3; i++) {
    const m = new T.Mesh(geo, mat)
    m.rotation.x = -Math.PI / 2
    m.position.set(-i * 0.85, 0.026, 0)
    g.add(m)
  }
  return g
}

function effects(scene) {
  const star = new T.Shape()
  for (let i = 0; i < 8; i++) {
    const a = (tau * i) / 8,
      r = i % 2 ? 0.32 : 1
    star[i ? 'lineTo' : 'moveTo'](r * cos(a), r * sin(a) * 1.23)
  }
  const shape = new T.ShapeGeometry(star)
  const dot = new T.IcosahedronGeometry(1)
  const paper = new T.BoxGeometry(1, 1.9, 0.05)
  const colors = [0xfff698, 0xffce19, 0xffffff, 0xffefca, 0xfe4356, 0x1df0ee, 0xffb800, 0x8eff14].map(
    (color) => new T.MeshBasicMaterial({ color, side: T.DoubleSide }),
  )
  const pool = Array.from({ length: 110 }, () => {
    const m = new T.Mesh(shape, colors[0])
    m.visible = false
    scene.add(m)
    return { m, v: vec(), life: 0 }
  })
  let idx = 0
  const puff = (x, y, z, kind = 'star', count = 12, heading = 0) => {
    const dust = kind === 'dust',
      win = kind === 'win'
    for (let i = 0; i < count; i++) {
      const a = pool[idx++ % pool.length],
        m = a.m,
        r = Math.random,
        ang = r() * tau
      m.geometry = win ? paper : dust ? dot : shape
      m.material = colors[win ? 4 + (i % 4) : dust ? 3 : kind === 'prism' ? 4 + (idx % 4) : i % 3]
      if (kind === 'hurt') m.material = colors[i % 3 ? 4 : 6]
      if (kind === 'heal') m.material = colors[i % 3 ? 5 : 2]
      m.visible = true
      m.position.set(x, y, z)
      a.life = a.max = win ? 1.8 + r() * 2 : dust ? 0.22 + r() * 0.32 : 0.28 + r() * 0.3
      a.v.set(
        (win ? 5 : dust ? 1 : 2) * cos(ang) * (r() + 0.6) - (dust ? 2 * sin(heading) : 0),
        win ? 5 + r() * 7 : dust ? r() * 2 : sin(ang) * 2.7 + 1.38,
        dust ? sin(ang) + 2 * cos(heading) : r() * 2 - 0.5,
      )
      a.size = win ? 0.12 : dust ? 0.05 + 0.13 * r() : 0.055 + 0.083 * r()
      a.grav = win ? 8 : dust ? 3 : 5
      m.rotation.set(0, 0, ang)
    }
  }
  return {
    puff,
    clear() {
      for (const a of pool) {
        a.life = 0
        a.m.visible = false
      }
    },
    animate(dt) {
      for (const a of pool) {
        if (a.life <= 0) continue
        const m = a.m
        a.life -= dt
        if (a.life <= 0) {
          m.visible = false
          continue
        }
        a.v.y -= dt * a.grav
        m.position.addScaledVector(a.v, dt)
        m.rotation.z += dt * 5
        if (m.geometry === paper) m.rotation.x += dt * 11
        m.scale.setScalar(a.size * Math.min(1, (a.life * 2) / a.max))
      }
    },
  }
}

export function createRenderer(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  return renderer
}
export async function createView(renderer, world, options) {
  const canvas = renderer.domElement
  const lobbyPreview = document.getElementById('lobbyPreview')
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const { feathers, exit, obstacles } = world.map,
    pads = padsOf(world.map)
  const island = world.id === 'island',
    home = world.id === 'home',
    snow = world.id === 'snow',
    forest = world.id === 'forest'
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(34, 1, 0.09, world.map.open ? Math.max(410, world.fog[2] + 50) : 165)
  scene.background = new T.Color(world.sky)
  scene.fog = new T.Fog(...world.fog)
  const ambient = new T.HemisphereLight(0xe6faff, 0xffc3ac, 1.38)
  const sun = new T.DirectionalLight(0xffedd4, 2.24)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { near: 1, far: 78, left: -21, right: 21, top: 21, bottom: -21 })
  sun.shadow.bias = -0.00025
  sun.shadow.normalBias = 0.025
  const rim = new T.DirectionalLight(0xfff3c9, 1.92)
  rim.position.set(-3, 1.18, -5)
  const fill = new T.DirectionalLight(0xd2efff, 0.86)
  fill.position.set(-3, 0.75, 5)
  scene.add(ambient, sun, sun.target, rim, fill)

  const [seedData, ...casts] = await Promise.all([shell, ...Object.values(species)].map(load))
  const cast = Object.fromEntries(Object.keys(species).map((id, i) => [id, casts[i]]))
  expandFlock(cast)
  registerFlock(cast)
  const time = { value: 0 },
    sunset = { value: 0 },
    scenery = world.build(scene, time, sunset)
  if (home) {
    ambient.groundColor.set(0xffcf9c)
    ambient.intensity = 1.6
    sun.intensity = 2.18
    fill.intensity = 0.85
  } else if (snow) {
    ambient.groundColor.set(0xb9cdff)
    ambient.intensity = 1.15
    sun.intensity = 1.96
    fill.intensity = 0.67
  } else if (forest) {
    ambient.groundColor.set(0xbac7ac)
    ambient.intensity = 1.35
    sun.intensity = 2.55
    fill.intensity = 0.68
  }
  const fillStrength = fill.intensity
  const fx = effects(scene),
    mask = radialMask(1.75)
  let bird,
    birdId,
    foodId = options.food,
    mixer,
    head,
    tail,
    wings,
    eyes,
    bones,
    actions,
    active,
    celebration = 0
  for (const gltf of [seedData, ...Object.values(cast)])
    gltf.scene.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true
        obj.receiveShadow = true
        obj.frustumCulled = false
      }
    })
  function setAccessory(item) {
    wearAccessory(bird, birdId, item)
  }
  function setBird(id) {
    if (bird) {
      mixer.stopAllAction()
      mixer.uncacheRoot(bird)
      pivot.remove(bird)
    }
    const data = cast[id]
    birdId = id
    bird = data.scene
    pivot.add(bird)
    wearAccessory(bird, id, wardrobe().outfit)
    mixer = new T.AnimationMixer(bird)
    head = bird.getObjectByName('Head')
    tail = bird.getObjectByName('Tail')
    wings = ['WingR', 'WingL'].map((name) => bird.getObjectByName(name))
    eyes = ['EyeR', 'EyeL'].map((name) => {
      const eye = bird.getObjectByName(name)
      return { eye, height: eye.scale.z }
    })
    bones = [head, tail, ...wings].map((bone) => ({ bone, base: bone.quaternion.clone() }))
    actions = Object.fromEntries(data.animations.map((c) => [c.name, mixer.clipAction(c)]))
    active = null
    pose('Idle', 0)
  }
  function pose(which, duration) {
    if (which === active) return
    const to = actions[which]
    if (!to) throw new Error('Missing bird action ' + which)
    if (active) actions[active].fadeOut(duration)
    to.reset().play()
    if (duration > 0) to.fadeIn(duration)
    active = which
  }
  const root = new T.Group(),
    pivot = new T.Group()
  root.add(pivot)
  setBird(options.bird)
  scene.add(root)
  const holders = [],
    mounts = new Map(),
    seedSpin = new T.Quaternion()
  let wheelAngle = 0
  function mount(id) {
    if (!mounts.has(id)) mounts.set(id, makeMount(id, seedData.scene))
    return mounts.get(id).clone()
  }
  function setFood(id) {
    foodId = id
    wheelAngle = 0
    seedSpin.identity()
    for (const g of holders) {
      g.clear()
      g.quaternion.identity()
      g.add(mount(id))
    }
  }
  const seedHolder = () => {
    const g = new T.Group()
    g.add(mount(options.food))
    holders.push(g)
    scene.add(g)
    return g
  }

  const seed = seedHolder(),
    old = seedHolder()
  const shadow = ellipse(mask, 0x653b17),
    feet = ellipse(mask, 0x4e2310)
  const friends = partyView(scene, cast, mount, shadow)
  feet.scale.set(1.24, 0.87, 1)
  feet.material.opacity = 0.8
  scene.add(shadow, feet)
  const drawMischief = mischiefArt(scene)
  const drawStars = starArt(scene)
  const animateThreats = world.campaign ? hunters(scene, world.map.region) : null
  const updateMarkers = world.map.route ? markers(scene, world, mask) : null
  const props = themedProps(world.id, createProps(forest))
  const barriers = obstacles.map((o) => {
    const obj = props[o.kind](o)
    obj.position.set(o.x, o.y, o.z)
    obj.rotation.y = o.angle
    obj.scale.z = o.scale
    if (o.kind === 'gate') {
      obj.children[0].material = obj.children[0].material.clone()
      obj.children[0].material.transparent = true
    }
    scene.add(obj)
    return { o, obj }
  })
  const portal = goalArch(world.id, arch)
  portal.position.set(exit.x, exit.y, exit.z)
  portal.rotation.y = world.map.exitYaw ?? 0
  portal.visible = !world.map.open
  scene.add(portal)
  const rings = windGates(scene, world.map),
    treasures = world.map.open ? makeSecretArt(scene, world.map) : null,
    traces = slipstream(scene)
  let inFlight = 0
  function ring(radius, thickness, color) {
    const g = new T.RingGeometry(radius - thickness, radius, 64)
    const m = new T.Mesh(
      g,
      new T.MeshBasicMaterial({
        color,
        side: T.DoubleSide,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      }),
    )
    m.rotation.x = -Math.PI / 2
    return m
  }
  function pool(x, y, z, color, radius) {
    const shadow = ellipse(mask, 0x594500)
    shadow.position.set(x, y + 0.056, z)
    shadow.scale.setScalar(radius * 2.1)
    shadow.material.opacity = 0.34
    const glow = new T.Sprite(
      new T.SpriteMaterial({ color, map: mask, depthWrite: false, blending: T.AdditiveBlending }),
    )
    glow.position.set(x, y + 1.75, z)
    glow.scale.setScalar(4.1 * radius)
    const r = ring(radius, 0.085, color)
    r.position.set(x, y + 0.075, z)
    const beam = new T.Mesh(
      new T.CylinderGeometry(0.42 * radius, 0.22 * radius, 13, 26, 1, true),
      new T.ShaderMaterial({
        uniforms: { tint: { value: new T.Color(color) } },
        depthWrite: false,
        transparent: true,
        vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `varying vec2 vUv;uniform vec3 tint;void main(){gl_FragColor=vec4(tint,.34*pow(1.-vUv.y,2.));}`,
      }),
    )
    beam.position.set(x, y + 6.5, z)
    const group = new T.Group()
    group.add(glow, r, beam, shadow)
    scene.add(group)
    return group
  }
  const light = pool(exit.x, exit.y, exit.z, 0x54ffed, 3.2)
  const gems = feathers.map((f, i) => {
    const mesh = feather(i),
      group = pool(f.x, f.y, f.z, [0xff604c, 0x00caff, 0xffba23][i], 1.65)
    group.add(mesh)
    mesh.position.set(f.x, f.y + 2, f.z)
    const pal = createFriend(world.id, i)
    scene.add(pal.root)
    return { mesh, group, f, pal }
  })
  const prize = makePrize(world.id)
  scene.add(prize)
  const trail = []
  const launch = pads.map((p) => {
    const rim = ring(1.26, 0.11, 0xfffccc),
      rim2 = ring(1.39, 0.05, 0xffcc21)
    const g = new T.Group()
    const arrow = arrows()
    arrow.position.x = 0.48
    arrow.scale.setScalar(0.63)
    g.rotation.y = Math.PI / 2 - azimuth(p.at, p.to)
    g.add(rim, rim2, arrow)
    g.position.set(p.at.x, p.at.y + 0.065, p.at.z)
    const ball = seedHolder()
    ball.position.set(p.at.x, p.at.y + RADIUS, p.at.z)
    const s = ellipse(mask, 0x71451b)
    s.position.y = 0.003
    s.scale.setScalar(2.5)
    g.add(s)
    scene.add(g)
    return { p, g, ball, rim, arrow }
  })
  const token = seedToken()
  const halo = new T.SpriteMaterial({
    color: 0xffd721,
    map: mask,
    blending: T.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    opacity: 0.68,
  })
  const sprite = new T.Sprite(halo)
  sprite.scale.setScalar(1.14)
  token.add(sprite)
  // The race can replace the ground-only layout while the view is alive.
  // Share meshes between both courses and brighten the high-altitude line.
  const skyKernel = token.children[0].material.clone()
  skyKernel.emissive.set(0xffa31a)
  skyKernel.emissiveIntensity = 1.36
  const skyGlow = halo.clone()
  skyGlow.color.set(0xffed7f)
  skyGlow.opacity = 0.95
  const tokens = []
  function growPool(size) {
    while (tokens.length < size) {
      const m = token.clone()
      scene.add(m)
      tokens.push(m)
    }
  }
  growPool(world.map.seeds.length)
  const evening = {
    fog: new T.Color(0xffbac3),
    ambient: new T.Color(0xffccde),
    sun: new T.Color(0xffce9c),
    rim: new T.Color(0xffae58),
    fill: new T.Color(0xb3caff),
  }
  let w = 0,
    h = 0,
    dust = 0,
    animX = 0,
    animZ = 2.8,
    tilt = 0,
    lastGround = 0,
    follow = 0,
    focusDrop = 0,
    focusX = 0,
    focusZ = 0,
    sway = 0
  const axis = vec(),
    roll = new T.Quaternion()
  const rider = { root, pivot, seed, feet, axis, roll }
  let tracking = false
  let preview = null
  function resize() {
    preview = null
    w = canvas.clientWidth
    h = canvas.clientHeight
    camera.aspect = w / Math.max(h, 1)
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65, Math.sqrt(3000000 / (w * h))))
    renderer.setSize(w, h, false)
  }
  function draw(state, run, dt, b, look) {
    if (
      !dt &&
      w === canvas.clientWidth &&
      h === canvas.clientHeight &&
      ['pause', 'win', 'lost', 'help'].includes(state)
    )
      return
    if (canvas.clientWidth !== w || canvas.clientHeight !== h) resize()
    const t = (time.value += dt)
    const { x, y, z, air, flight, loose, fall, spin, stomp, heading, bank, speed } = run
    const dusk = (sunset.value =
      island && !world.map.open ? (run.trip ? smooth((-z - 1480) / 280) : smooth((-z - 63) / 41)) * 0.83 : 0)
    scene.fog.color.set(world.fog[0]).lerp(evening.fog, dusk)
    ambient.color.set(home ? 0xfff7ea : snow ? 0xdbe8ff : 0xe6faff).lerp(evening.ambient, dusk)
    sun.color.set(home ? 0xffe0ad : forest ? 0xffe195 : 0xffedd4).lerp(evening.sun, dusk)
    fill.intensity = fillStrength
    fill.color.set(0xd2efff).lerp(evening.fill, dusk)
    rim.color.set(0xfff3c9).lerp(evening.rim, dusk)
    rim.intensity = (home ? 1.19 : forest ? 1.52 : snow ? 1.28 : 1.83) + dusk * 1.26
    const playing = !['menu', 'help', 'choose', 'profile'].includes(state)
    const meeting = state === 'quest'
    const chosenBird = run.multiplayer?.bird || options.bird
    const chosenFood = run.multiplayer?.food || options.food
    if (birdId !== chosenBird) setBird(chosenBird)
    if (foodId !== chosenFood) setFood(chosenFood)
    const wheel = chosenFood !== 'seed'
    const airborne = !!run.wing
    const gliding = !!run.wing?.exhausted
    const goal = airborne ? 1 : 0
    inFlight = playing && tracking ? inFlight + (goal - inFlight) * (1 - Math.exp(-dt * 5.2)) : goal
    const portrait = camera.aspect <= 1.03
    const hit = reaction(run, motion.matches)
    const control = 1 - (hit?.weight ?? 0)
    const rolling = rollFold(spin) * control
    const crouch = smooth(run.jumpCharge)
    const squash = sin(stomp * Math.PI) * 0.104
    pose(
      !playing || run.done || run.recovery > 0 || run.vitals?.out || run.fall || run.crash || run.ride?.down
        ? 'Idle'
        : air
          ? 'Fly'
          : spin
            ? 'Duck'
            : speed > 0.21
              ? 'Run'
              : 'Idle',
      dt === 0 ? 0 : 0.116,
    )
    actions.Fly.timeScale = gliding ? 0.18 : airborne ? (run.vy > 1 ? 1.45 : run.vy < -2 ? 0.52 : 1.05) : 1
    actions.Run.timeScale = clamp(speed / 6.4, 0.7, 1.9)
    for (const { bone, base } of bones) bone.quaternion.copy(base)
    for (const e of eyes) e.eye.scale.z = e.height
    mixer.update(run.vitals?.out && run.vitals.deadAge > 0.84 ? 0 : dt)
    for (const { bone, base } of bones) base.copy(bone.quaternion)
    for (const e of eyes) {
      e.height = e.eye.scale.z
      if (hit) e.eye.scale.z *= 1 - 0.88 * hit.blink
    }
    celebration = run.done ? celebration + dt : 0
    const cheer = smooth((celebration - 0.1) / 0.65)
    const glance = sin(run.intro * 1.08) * smooth((2.3 - speed) / 2.3) * b
    const balance = air || spin || run.done ? 0 : (bank + (run.ride?.lean || 0) * 0.83) * control
    if (!air && !spin) head.rotateZ(-0.46 * balance - (0.57 * glance + 0.095 * b) * (1 - cheer))
    tail.rotateZ(0.51 * balance + 0.2 * crouch)
    head.rotateZ(0.13 * crouch)
    if (hit) {
      head.rotateY(hit.nod)
      head.rotateZ(hit.shake)
      tail.rotateZ(hit.tail)
    }
    const spread =
      (gliding ? 0.74 + 0.025 * sin(t * 4) : airborne ? 0.58 + 0.09 * sin(t * 9) : 0) +
      abs(balance) * 0.81 +
      cheer * (0.5 + 0.13 * sin(t * 13)) +
      0.32 * crouch
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 1 : -1
      const fan = hit ? spread + hit.wing - side * hit.asym : spread
      wings[i].rotateZ(side * fan)
      wings[i].rotateY(fan * 0.62)
    }
    const yaw = Math.PI * 0.5 - heading + cheer * delta(0, heading - look.yaw + Math.PI + 0.43)
    const stride = t * 13
    root.position.set(x, 2 * RADIUS + y - squash + inFlight * sin(t * 8) * 0.058, z)
    root.rotation.order = 'YXZ'
    root.rotation.y = mix(-0.63 - 0.09 * sin(t * 1.65), yaw, b)
    root.rotation.x = control * (bank + Math.sin(stride) * 0.054 * clamp(speed / 7) * (air || spin ? 0 : 1))
    pivot.rotation.z = -tau * smooth((spin - 0.06) / 0.89) + (air ? clamp(run.vy * 0.022, -0.28, 0.27) : 0)
    pivot.rotation.z += run.done ? 0.06 * sin(4 * t) : -(airborne ? 0.48 : 0.096) * clamp(speed / 14)
    if (airborne) head.rotateZ(0.31 * clamp(speed / 14))
    pivot.rotation.z -= 0.13 * crouch
    if (hit && control < 1)
      pivot.rotation.z = control * Math.atan2(sin(pivot.rotation.z), cos(pivot.rotation.z))
    pivot.scale.set(1 - 0.47 * rolling, 1 - 0.34 * rolling - squash - 0.14 * crouch, 1 - 0.17 * rolling)
    pivot.position.y = 0.55 * rolling
    bird.position.y = -0.87 * rolling
    const dx = x - animX,
      dz = z - animZ,
      length = Math.hypot(dx, dz)
    if (wheel) {
      if (!flight && length < 3) wheelAngle -= length / RADIUS
      seed.rotation.set(0, mix(-0.56, Math.PI / 2 - heading, b), wheelAngle, 'YXZ')
    } else {
      // The brief sideways skid must not accumulate into the rolling angle.
      if (!flight && length > 0 && length < 3) {
        axis.set(dz / length, 0, -dx / length)
        seedSpin.premultiply(roll.setFromAxisAngle(axis, length / RADIUS)).normalize()
      }
      seed.quaternion.copy(seedSpin)
    }
    animX = x
    animZ = z
    root.visible = !meeting
    seed.visible = feet.visible = !flight && !meeting
    seed.position.set(x, RADIUS + y - squash * 0.5, z)
    seed.scale.set(1 + squash * 0.48, 1 - squash * 0.65, 1 + squash * 0.42)
    feet.position.set(x, y + 2 * RADIUS + 0.006 - squash, z)
    leanRide(run, root, seed, feet, wheel, hit?.weight)
    if (airborne) {
      const scale = 1 - smooth(Math.min(run.wing.age / 0.32, run.land ? (y - run.land.y) / 2 : 1))
      feet.visible = false
      seed.visible = scale > 0.01
      seed.scale.multiplyScalar(scale)
    }
    if (hit) moveRider(run, hit, rider, wheel)
    const surface = run.land
    const floorY = surface?.y ?? 0
    const bridge = surface?.bridge
    shadow.position.set(
      hit ? root.position.x : x,
      floorY + (bridge ? 0.092 : 0.042),
      hit ? root.position.z : z,
    )
    shadow.scale.setScalar(2.63 + Math.max(0, y - floorY) * 0.27)
    shadow.material.opacity = 0.72 - clamp((y - floorY) / 3) * 0.62
    shadow.visible = !!surface && !flight && !meeting
    if (bridge) {
      const vx = bridge.x2 - bridge.x1,
        vz = bridge.z2 - bridge.z1
      const k = (bridge.y2 - bridge.y1) / (vx * vx + vz * vz)
      shadow.quaternion.setFromUnitVectors(vec(0, 0, 1), vec(-vx * k, 1, -vz * k).normalize())
    } else shadow.rotation.set(-Math.PI / 2, 0, 0)
    // While the mount is loose, project the foot shadow onto the floor below it.
    if (hit && abs(hit.slide) > 0.1 && shadow.visible && seed.visible) {
      feet.visible = true
      feet.position.set(seed.position.x, shadow.position.y, seed.position.z)
      feet.quaternion.copy(shadow.quaternion)
      feet.material.opacity = 0.6 * smooth(abs(hit.slide)) * (1 - clamp(hit.bounce / 1.8))
    } else {
      feet.rotation.set(-Math.PI / 2, 0, 0)
      feet.material.opacity = 0.8
    }
    old.visible = !!loose
    if (loose) {
      old.position.set(loose.x, RADIUS + loose.y, loose.z)
      if (wheel)
        old.rotation.set(0, Math.atan2(-loose.vz, loose.vx), wheelAngle - (loose.t * 5.25) / RADIUS, 'YXZ')
      else
        old.quaternion.premultiply(
          roll.setFromAxisAngle(axis.set(loose.vz, 0, -loose.vx).normalize(), (5.25 * dt) / RADIUS),
        )
    }
    for (const { p, ball, g, rim, arrow } of launch) {
      const d = dist(p.at, run)
      g.visible = d < 48
      ball.rotation.y = wheel ? g.rotation.y : 0
      ball.visible =
        playing &&
        !meeting &&
        g.visible &&
        ((flight?.dest === p.from && flight.to === p.at) ||
          (!flight && surface?.id !== p.from && d > 4.1 && d < 19))
      arrow.visible = !ball.visible
      rim.scale.setScalar(1 + 0.048 * sin(t * 4))
      rim.material.color.set(d < 3.5 ? 0xffcc00 : 0xffffcf)
    }
    // Recruited helpers retrace the player's actual route, including ramps and flying transfers.
    const open =
      (run.map.dodge ? run.ride.passed : run.map.race || run.feathers.size === 3) &&
      (!run.trip || run.trip.done)
    const finale = open && dist(run, exit) < 10
    if (playing && options.story && (!trail.length || dist(run, trail[0]) > 0.12 || trail[0].air !== air)) {
      trail.unshift({ x, y, z, heading, air, t })
      if (trail.length > 64) trail.pop()
    }
    prize.visible = options.story && open && playing && !meeting
    if (prize.visible) {
      prize.position.set(exit.x - 1.63, exit.y + 0.08, exit.z + 1.64)
      prize.rotation.y = 0.3 * sin(2 * t)
    }
    for (const { f, mesh, group, pal } of gems) {
      const done = run.feathers.has(f.i),
        actor = pal.root
      const talking = meeting && run.nearby === f
      group.visible =
        !done &&
        !meeting &&
        (!run.trip ||
          ((run.trip.task.kind === f.kind || run.trip.task.kind === 'friend' + f.i) && dist(f, run) < 82))
      mesh.position.y = f.y + (options.story ? 3.35 : 2.18) + 0.18 * sin(t * 2.6 + f.i)
      mesh.rotation.y = t * 1.3 + f.i
      actor.visible = options.story && playing && (meeting ? talking : done || dist(f, run) < 47)
      if (!actor.visible) continue
      pal.update(t, done)
      if (!done) {
        actor.position.set(f.x + 1.25, f.y + 0.025, f.z - 1.25)
        actor.rotation.y = talking ? 0.26 : Math.atan2(x - actor.position.x, z - actor.position.z)
        actor.scale.setScalar(1.06)
      } else if (finale) {
        actor.position.set(
          exit.x + [-2.4, 2.35, 1.64][f.i],
          exit.y + 0.05,
          exit.z + [-0.52, -1.02, 1.25][f.i],
        )
        actor.rotation.y = f.i === 0 ? 0.4 : -0.48
        actor.scale.setScalar(0.88)
      } else {
        const order = run.party.indexOf(f.i)
        let i = 0,
          distance = 0,
          gap = order === 2 ? 3.34 : 1.89
        while (i < trail.length - 1 && distance < gap) {
          distance += dist(trail[i], trail[i + 1])
          i++
        }
        // Finish the crossing even if the player stops on the landing pad.
        while (i > 0 && !air && trail[i].air && t - trail[i].t > 0.32) i--
        const prev = trail[i] || run
        const close = dist(prev, run) < 1.3
        const offset = order === 2 ? 0 : (order === 1 ? 1 : -1) * (close ? 1.39 : 0.95)
        const extra = close && order === 2 ? 1.45 : 0
        actor.position.lerp(
          vec(
            prev.x + cos(prev.heading) * offset + sin(prev.heading) * extra,
            prev.y + 0.05 + 0.15 * abs(sin(t * 5 + f.i)),
            prev.z + sin(prev.heading) * offset - cos(prev.heading) * extra,
          ),
          1 - Math.exp(-dt * 16),
        )
        actor.rotation.y = Math.PI - prev.heading
        actor.scale.setScalar(0.56)
      }
    }
    light.visible = open && !(options.story && finale)
    const seeds = world.map.seeds
    growPool(seeds.length)
    for (let i = 0; i < tokens.length; i++) {
      const p = seeds[i],
        m = tokens[i]
      if (!p) {
        m.visible = false
        continue
      }
      const high = !!p.air
      const d = dist(p, run)
      m.visible = playing && !meeting && d < (high ? 90 : 40) && !run.picked.has(p.id)
      if (!m.visible) continue
      m.children[0].material = high ? skyKernel : token.children[0].material
      m.children[2].material = high ? skyGlow : halo
      m.children[2].scale.setScalar(high ? 1.82 : 1.14)
      m.position.set(p.x, p.y + sin(t * 3.4 + i) * 0.087, p.z)
      m.rotation.set(0, t * 2 + i, -0.3 + 0.16 * sin(t * 3 + i))
      m.scale.setScalar(high ? (1 - smooth((d - 75) / 15)) * 1.56 : (1 - smooth((d - 34) / 6)) * 1.24)
    }
    if (dt && playing && !fall && !run.done && !run.vitals?.out && !air && speed > 2 && (dust -= dt) < 0) {
      dust = spin ? 0.05 : 0.122
      fx.puff(
        x - 0.42 * sin(heading),
        y + 0.17,
        z + 0.42 * cos(heading),
        options.trail || 'dust',
        spin || speed > 10 ? 3 : 1,
        heading,
      )
    }
    fx.animate(dt)
    // Centre the orbit on the bird, even while its mount recoils.
    const camYaw = look.yaw,
      fast = clamp(speed / 14)
    if (!air || airborne) lastGround = y
    const targetH = air ? mix(lastGround, Math.max(y, lastGround - 0.6), 0.43) : y
    if (!tracking || !playing || run.recovery > 0) follow = targetH
    tracking = playing
    follow += (targetH - follow) * (1 - Math.exp(-dt * 13))
    tilt += (bank * 0.043 - tilt) * (1 - Math.exp(-dt * 7))
    sway += (fast - sway) * (1 - Math.exp(-dt * 4))
    const fov = portrait ? 67 : 55
    const flock = options.story ? smooth(run.feathers.size / 3) : 0
    const distBack = (portrait ? 11.7 : 10.85) + 0.85 * sway + flock * 1.12
    const pitch = Math.max(0.12, look.pitch - (world.map.open ? 0.165 + 0.165 * inFlight : 0.275 * inFlight))
    const back = cos(pitch) * distBack
    const damping = 1 - Math.exp(-dt * 9)
    focusDrop += ((hit?.focus ?? 0) - focusDrop) * damping
    focusX = mix(focusX, root.position.x - x, hit ? damping : 1)
    focusZ = mix(focusZ, root.position.z - z, hit ? damping : 1)
    const focusY = root.position.y - (hit?.height ?? 0) + focusDrop + 0.93 - 0.31 * rolling
    const cx = x + focusX - sin(camYaw) * back,
      cz = z + focusZ + cos(camYaw) * back
    let cy = follow + 2.29 + sin(pitch) * distBack
    if (world.map.region === 'home' && airborne) {
      // A steep camera orbit must stay below the lamps and the lower corridor beams.
      const floor = ground(cx, cz, world.map) ?? run.land
      const clearance = floor?.bridge || run.land?.bridge ? 12 : 13.8
      cy = Math.min(cy, Math.min(floor?.y ?? run.lastFloor, run.lastFloor) + clearance)
    }
    let menuH = portrait ? Math.max(12.8, 6.1 / camera.aspect) : Math.max(7.08, 9.5 / camera.aspect)
    let menuY = portrait ? (state === 'choose' ? -1.57 : 0.75) : 1.22
    // Keep the last lobby framing for the transition into play. The mounted
    // bird is about 3.6 world units tall, centered 1.75 units above the ground.
    if (portrait && state === 'menu') preview = lobbyPreview.getBoundingClientRect()
    if (preview?.height && state !== 'choose' && b < 1) {
      menuH = Math.max(menuH, 3.6 * h / preview.height)
      menuY = 1.75 + menuH * ((preview.top + preview.height / 2) / h - 0.5)
    }
    const angle = mix(portrait ? 43 : 39, fov + 4.7 * sway, b)
    const menuD = menuH / (2 * Math.tan(T.MathUtils.degToRad((portrait ? 43 : 39) * 0.5)))
    const menuOff = portrait ? 0 : -menuH * camera.aspect * 0.207
    const menuPitch = portrait ? 0.105 : 0.165
    camera.fov = angle
    camera.updateProjectionMatrix()
    camera.position.set(
      mix(x + menuOff, cx, b),
      mix(menuY + menuD * sin(menuPitch), cy, b),
      mix(z + menuD * cos(menuPitch), cz, b),
    )
    camera.rotation.order = 'YXZ'
    camera.rotation.set(-mix(menuPitch, chaseAngle(cy, focusY, back), b), -camYaw * b, -tilt * b)
    if (meeting) {
      const origin = gems[run.nearby.i].pal.root.position
      camera.fov = 38
      camera.updateProjectionMatrix()
      camera.position.set(
        origin.x + (portrait ? 0 : 0.93 * camera.aspect),
        origin.y + (portrait ? 0.96 : 1.98),
        origin.z + (portrait ? 10.05 : Math.max(6.13, 8.1 / camera.aspect)),
      )
      camera.rotation.set(-0.15, 0, 0)
      fill.intensity = 1.38
    }
    sun.position.set(x + (home ? -15 : 13) + 5 * dusk, lastGround + 23, z + 12)
    sun.target.position.set(x, lastGround, z)
    if (island && !world.map.open) {
      scene.fog.near = mix(11, 22, b)
      scene.fog.far = mix(65, 92, b)
    }
    const cam = camera.position
    for (const { o, obj } of barriers) {
      obj.visible = dist(o, run) < 67
      if (o.kind !== 'gate') continue
      const rx = cam.x - x,
        rz = cam.z - z
      const u = clamp(((o.x - x) * rx + (o.z - z) * rz) / (rx * rx + rz * rz))
      const blocked = smooth(u * 12) * smooth((3.85 - Math.hypot(x + u * rx - o.x, z + u * rz - o.z)) / 1.14)
      const material = obj.children[0].material
      material.opacity = 1 - 0.92 * blocked
      material.depthWrite = blocked < 0.01
    }
    updateMarkers?.(run, camera, t, playing && !meeting && !run.crash && !run.ride?.active && !run.ride?.down)
    animateThreats?.(run, playing && !meeting)
    drawMischief(run, dt, t, state)
    drawStars(run, t, camera, playing && !meeting)
    rings?.(run, t, playing)
    treasures?.update(run, t, playing && !run.multiplayer?.racing, camera)
    traces(run, t)
    scenery(camera, run, t)
    friends.draw(run, camera, t, dt, w, h)
    renderer.render(scene, camera)
  }
  function event(name, run, p) {
    const { x, y, z } = run
    if (name === 'land' || name === 'checkpoint' || name === 'jump' || name === 'transfer')
      fx.puff(x, y + 0.14, z, 'dust', 12, run.heading)
    if (name === 'part' || (name === 'progress' && p.message)) fx.puff(x, y + 2, z, 'star', 22)
    if (name === 'ring') fx.puff(x, y + 2, z, 'prism', 31)
    if (name === 'secret') {
      fx.puff(x, y + 2, z, 'star', 25)
      fx.puff(x, y + 2, z, 'prism', 32)
    }
    if (name === 'takeoff' || name === 'perch') fx.puff(x, y + 0.68, z, 'star', 15)
    if (name === 'pickup') fx.puff(p.x, p.y, p.z, 'star', 7)
    if (name === 'checkpoint' || name === 'feather') fx.puff(x, y + 2, z, 'star', 29)
    if (name === 'finish' || name === 'feather') fx.puff(x, y + 1.8, z, 'win', name === 'finish' ? 95 : 30)
    if (name === 'evade') fx.puff(x, y + 2, z, 'star', 16)
    if (name === 'hurt') fx.puff(x, y + 2.08, z, 'hurt', motion.matches ? 3 : 14)
    if (name === 'heal') fx.puff(x, y + 1.62, z, 'heal', motion.matches ? 4 : 18)
    if (name === 'crash') {
      fx.puff(x, y + 0.78, z, 'dust', motion.matches ? 4 : 17)
    }
    if (name === 'remount') fx.puff(x, y + 0.15, z, 'dust', 11)
    if (name === 'spill') fx.puff(x, y + 1.1, z, 'dust', motion.matches ? 4 : 17)
    if (name === 'fail') fx.puff(x, y + 1.3, z, 'star', motion.matches ? 3 : 12)
    if (name === 'transfer') old.quaternion.copy(seed.quaternion)
    if (name === 'reset' || name === 'respawn') {
      inFlight = run.wing ? 1 : 0
      fx.clear()
      seed.quaternion.identity()
      seedSpin.identity()
      wheelAngle = 0
      trail.length = 0
      animX = x
      animZ = z
      lastGround = y
      follow = y
      focusX = focusZ = focusDrop = tilt = sway = 0
    }
  }
  // Release the old world's GPU buffers when switching scenes, including shared texture maps.
  function dispose() {
    friends.clear()
    mixer.stopAllAction()
    mixer.uncacheRoot(bird)
    const resources = new Set([skyKernel, skyGlow, token.children[0].material, halo])
    for (const obj of [scene, ...Object.values(cast).map((g) => g.scene), ...mounts.values()])
      obj.traverse((node) => {
        if (node.geometry) resources.add(node.geometry)
        if (node.skeleton) resources.add(node.skeleton)
        if (node.material)
          for (const m of [node.material].flat()) {
            resources.add(m)
            for (const value of Object.values(m)) if (value?.isTexture) resources.add(value)
          }
      })
    for (const resource of resources) resource.dispose()
    rings?.dispose()
    sun.shadow.dispose()
    scene.clear()
    renderer.renderLists.dispose()
  }
  return { draw, event, dispose, setFood, setBird, setAccessory }
}
