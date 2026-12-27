import { woodIndex, hitWood, crashCheck, startCrash, settle } from './timber-collision.js'
import { resolveProps } from './prop-impact.js'
import { fly, toggleWings, visitRing } from './soar.js'
import { Ride } from './evasion.js'
import { stepSecrets } from './secrets.js'
import * as original from './map.js'
import { Expedition } from './expedition.js'
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x))
export const RADIUS = 0.68
// Allow a normal tap before charging. Interpolate launch energy so the
// extra height (not speed) is proportional to the time spent charging.
const TAP_TIME = 0.075
export const FULL_CHARGE = 0.65
const GRAVITY = 23
export const WALK = 3.1,
  CRUISE = 8,
  SPRINT = 14
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export const delta = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a))
export const azimuth = (a, b) => Math.atan2(b.x - a.x, a.z - b.z)
export function ground(x, z, map = original) {
  const { islands, bridges } = map
  for (const i of islands) {
    if (
      i.w
        ? Math.abs(x - i.x) <= i.w / 2 && Math.abs(z - i.z) <= i.d / 2
        : (x - i.x) ** 2 + (z - i.z) ** 2 <= i.r ** 2
    )
      return i
  }
  for (const b of bridges) {
    const dx = b.x2 - b.x1,
      dz = b.z2 - b.z1
    const t = ((x - b.x1) * dx + (z - b.z1) * dz) / (dx * dx + dz * dz)
    if (t < 0 || t > 1) continue
    const lateral = ((x - b.x1) * dz - (z - b.z1) * dx) / Math.hypot(dx, dz)
    if (Math.abs(lateral) < b.width * 0.5 + 0.04)
      return {
        id: 'pier',
        name: b.name || map.bridgeName || '海风栈桥',
        y: b.y1 + (b.y2 - b.y1) * t,
        bridge: b,
        lateral,
      }
  }
  return null
}
export const padsOf = ({ transfers }) =>
  transfers.flatMap(({ p, q, a, b }, i) => [
    { at: p, to: q, from: a, dest: b, i, back: false },
    { at: q, to: p, from: b, dest: a, i, back: true },
  ])
export const pads = padsOf(original)
export function nearPad(pos) {
  let best = null,
    d = 3.45
  for (const p of pos.pads ?? pads) {
    const l = dist(pos, p.at)
    if (l < d && Math.abs(pos.y - p.at.y) < 1.2) {
      best = p
      d = l
    }
  }
  return best
}
const gateCenter = (o) => ({
  x: o.x - Math.sin(o.angle) * 1.56 * o.scale,
  z: o.z - Math.cos(o.angle) * 1.56 * o.scale,
})
function mapSolids({ palms, obstacles, exit, solids = [], open, race, route }) {
  // A time trial finishes at an arbitrary waypoint. Match the rotated
  // portal in view.js so its posts never sit in the approaching lane.
  const p = race && route.at(-2)
  const yaw = p ? Math.atan2(p.x - exit.x, p.z - exit.z) : 0
  return [
    ...solids.filter((o) => !o.tree),
    ...palms.filter((o) => !o.tree).map((p) => ({ ...p, r: 0.35 * p.s + 0.53 })),
    ...obstacles
      .filter((o) => o.kind === 'gate' && !o.forest)
      .map((o) => ({ ...gateCenter(o), r: 1.02, y: o.y, h: 4.45 })),
    ...(open ? [] : [-4.25, 4.25]).map((x) => ({
      x: exit.x + x * Math.cos(yaw),
      z: exit.z - x * Math.sin(yaw),
      r: 1.52,
    })),
  ]
}
export function obstacleDistance(pos, o) {
  const dx = pos.x - o.x,
    dz = pos.z - o.z
  const side = dx * Math.sin(o.angle) + dz * Math.cos(o.angle)
  const along = dx * Math.cos(o.angle) - dz * Math.sin(o.angle)
  const low = o.kind === 'log' ? -1.4 : -1.72,
    high = o.kind === 'log' ? 1.4 : 0.72
  return { along, side, over: side > low * o.scale - 0.41 && side < high * o.scale + 0.41 }
}
function approach(v, target, maxChange) {
  return v + clamp(target - v, -maxChange, maxChange)
}

// A fixed step simulates the seed's motion independently of the follow camera.
export class Run {
  constructor(emit = () => {}, map = original, options = {}) {
    this.options = options
    this.emit = emit
    this.reset(map)
  }
  reset(map = this.map) {
    this.map = map
    this.wing = null
    this.rings = new Set()
    this.foundSecrets = new Set()
    this.focus = 0
    this.pads = padsOf(map)
    this.solids = mapSolids(map)
    this.wood = woodIndex(map)
    this.crash = this.lastSafe = null
    this.impactGrace = 0
    this.boxes = map.boxes || []
    this.x = 0
    this.y = 0
    this.z = 2.8
    this.heading = 0
    this.bank = 0
    this.vx = this.vz = this.vy = this.speed = 0
    this.age = this.intro = this.stomp = this.spin = this.hopTime = 0
    this.feathers = new Set()
    this.picked = new Set()
    this.deaths = 0
    this.transfers = 0
    this.done = false
    this.started = false
    this.air = false
    this.coyote = 0
    this.pending = 0
    this.cancelJump()
    this.flight = null
    this.loose = null
    this.fall = 0
    this.recovery = 0
    this.blocked = null
    this.land = this.map.islands[0]
    this.checkpoint = { x: this.x, z: this.z, y: this.y, id: 'start', heading: 0 }
    this.justLeft = null
    this.safety = 0
    this.bounce = false
    this.party = []
    this.visits = new Map()
    this.trip = map.route ? new Expedition(this) : null
    this.lastFloor = 0
    if (map.race) {
      const p = map.route[0]
      this.x = p.x
      this.z = p.z
      this.land = ground(p.x, p.z, map)
      this.y = this.lastFloor = this.land.y
      this.heading = this.trip.heading
      this.checkpoint = { x: this.x, z: this.z, y: this.y, id: this.land.id, heading: this.heading }
      this.intro = 1
    }
    this.ride = map.open || map.region || map.dodge || this.options.balance ? new Ride(this) : null
  }
  get nearby() {
    if (
      this.crash ||
      this.ride?.down ||
      this.ride?.active ||
      !this.options.story ||
      this.flight ||
      this.air ||
      this.fall ||
      this.done ||
      this.recovery > 0 ||
      this.spin
    )
      return
    return this.map.feathers.find(
      (f) =>
        (!this.trip || this.trip.task.kind === 'friend' + f.i) &&
        !this.feathers.has(f.i) &&
        dist(f, this) < 4.8 &&
        Math.abs(this.y - f.y) < 1,
    )
  }
  award(f) {
    if (this.feathers.has(f.i)) return
    this.feathers.add(f.i)
    this.party.push(f.i)
    this.checkpoint = { x: f.x, z: f.z, y: f.y, id: f.id, heading: this.heading }
    this.trip?.recruit(f.i)
    this.emit('feather', f)
  }
  get target() {
    if (this.map.open) return this.map.rings[this.focus]
    if (this.trip) return this.trip.aim
    const { exit, feathers } = this.map
    if (this.feathers.size === 3) return exit
    return feathers.filter((f) => !this.feathers.has(f.i)).sort((a, b) => dist(a, this) - dist(b, this))[0]
  }
  get launchPad() {
    if (this.wing || this.crash) return null
    const pad = nearPad(this)
    if (!pad || (this.justLeft === pad.from && this.safety > 0)) return null
    // At the far edge of a pad, a stopped player facing the next obstacle wants a normal jump.
    if (
      (this.speed >= 0.8 || dist(this, pad.at) > 1.42) &&
      Math.abs(delta(this.heading, azimuth(this, pad.to))) >= 1.27
    )
      return null
    return pad
  }
  save(land) {
    const d = dist(this, land)
    if (land.id === 'pier') return
    if (
      land.w
        ? Math.abs(land.x - this.x) > land.w / 2 - 1 || Math.abs(land.z - this.z) > land.d / 2 - 1
        : d > land.r - 1.05
    )
      return
    const {
      solids,
      boxes,
      map: { obstacles },
    } = this
    if (land.id !== this.checkpoint.id) {
      const toward = azimuth(this, land)
      // Look inward for a clear landing, including when entering from a side bridge.
      const landing = { x: land.x, z: land.z, y: land.y, id: land.id, heading: this.heading }
      for (let ahead = d > land.r * 0.47 ? 1.1 : 0; ahead < d; ahead += 0.6) {
        const pos = { x: this.x + ahead * Math.sin(toward), z: this.z - ahead * Math.cos(toward) }
        if (hitWood(this.wood, pos.x, land.y, pos.z, 3.6, 0.17)) continue
        if (boxes.some((b) => Math.abs(b.x - pos.x) < b.w / 2 + 0.8 && Math.abs(b.z - pos.z) < b.d / 2 + 0.8))
          continue
        if (solids.some((s) => dist(pos, s) < s.r + 0.28)) continue
        if (
          obstacles.some((o) => {
            const { along, over } = obstacleDistance(pos, o)
            return over && Math.abs(along) < 1.48
          })
        )
          continue
        Object.assign(landing, pos)
        break
      }
      if (!hitWood(this.wood, landing.x, landing.y, landing.z, 3.55, 0.08)) this.checkpoint = landing
    }
  }
  get charging() {
    return this.jumpHeld !== null
  }
  get jumpCharge() {
    if (!this.charging) return 0
    return clamp((this.jumpHeld - TAP_TIME) / (FULL_CHARGE - TAP_TIME))
  }
  jumpSpeed(power) {
    const tap = this.options.bird === 'macaw' ? 12.2 : 10.75
    // With semi-implicit Euler steps, height is proportional to (v - g*dt/2)^2.
    // Preserve the old tap impulse and double the height at full charge.
    const halfStep = GRAVITY / 240
    return halfStep + (tap - halfStep) * Math.sqrt(1 + clamp(power))
  }
  get jumpHeight() {
    // The simulation integrates velocity before position at 120 Hz.
    const speed = this.jumpSpeed(this.jumpCharge)
    return (speed * speed) / (2 * GRAVITY) - speed / 240
  }
  beginJump() {
    if (
      this.charging ||
      this.wing ||
      this.done ||
      this.crash ||
      this.ride?.down ||
      this.fall ||
      this.flight ||
      this.recovery > 0
    )
      return
    // Transfer pads, the pancake bounce and the existing landing buffer
    // respond on press. Only a grounded, free jump waits for release.
    if (this.air || this.spin || this.launchPad) return this.press('jump')
    this.started = true
    this.pending = 0
    this.jumpHeld = 0
  }
  cancelJump() {
    this.jumpHeld = null
  }
  releaseJump() {
    if (!this.charging) return
    const power = this.jumpCharge
    this.cancelJump()
    if (!this.spin && (!this.air || this.coyote > 0)) this.press('jump', power)
  }
  press(key, power = 0) {
    if (this.done || this.crash || this.ride?.down || this.fall || this.flight || this.recovery > 0) return
    if (key === 'fly') {
      toggleWings(this)
      return
    }
    if (this.wing) return
    if (key === 'jump') {
      this.cancelJump()
      if ((this.air && this.coyote <= 0) || this.spin) {
        if (this.options.food === 'pancake' && this.air && !this.spin) {
          if (!this.bounce) this.emit('charge')
          this.bounce = true
          return
        }
        this.pending = 0.14
        return
      }
      this.started = true
      this.pending = 0
      const pad = this.launchPad
      if (pad) {
        const direction = azimuth(this, pad.to)
        const duration = clamp(dist(this, pad.to) / 9, 0.66, 0.98)
        this.flight = { ...pad, x: this.x, y: this.y, z: this.z, t: 0, duration, direction }
        this.loose = {
          x: this.x,
          y: this.y,
          z: this.z,
          vx: Math.sin(direction) * 5.25,
          vz: -Math.cos(direction) * 5.25,
          vy: 0,
          t: 0,
        }
        this.vx = this.vz = 0
        this.speed = 0
        this.heading = direction
        this.bank = 0
        this.air = true
        this.coyote = 0
        this.emit('transfer')
        return
      }
      this.vy = this.jumpSpeed(power)
      this.air = true
      this.coyote = 0
      this.hopTime = 0
      this.emit('jump')
    } else if (!this.spin && !this.air) {
      this.cancelJump()
      this.started = true
      this.spin = 0.001
      this.emit('roll')
    }
  }
  respawn() {
    this.cancelJump()
    this.wing = null
    this.crash = this.lastSafe = null
    this.impactGrace = 0
    this.ride?.clear()
    this.bounce = false
    const cp = this.checkpoint
    this.x = cp.x
    this.y = cp.y
    this.z = cp.z
    this.heading = cp.heading
    this.land = ground(cp.x, cp.z, this.map)
    this.lastFloor = cp.y
    this.vy =
      this.vx =
      this.vz =
      this.speed =
      this.spin =
      this.pending =
      this.bank =
      this.fall =
      this.stomp =
        0
    this.air = false
    this.coyote = 0
    this.flight = null
    this.loose = null
    this.recovery = 0.38
    this.blocked = null
    this.emit('respawn')
  }
  collect() {
    const { seeds, feathers, exit } = this.map
    const magnet = this.options.bird === 'lovebird' ? 2.65 : 1.22
    for (const p of seeds) {
      if (Math.abs(this.x - p.x) > magnet || Math.abs(this.z - p.z) > magnet || this.picked.has(p.id))
        continue
      if (Math.abs(this.y + 1.7 - p.y) < 1.62 && dist(this, p) < magnet) {
        this.picked.add(p.id)
        this.emit('pickup', p)
      }
    }
    if (this.map.open) {
      visitRing(this)
      stepSecrets(this)
      return
    }
    if (!this.options.story)
      for (const f of feathers)
        if (!this.feathers.has(f.i) && dist(f, this) < 2.1 && Math.abs(this.y - f.y) < 3) this.award(f)
    if (
      (!this.map.dodge || this.ride.passed) &&
      (this.map.race || this.feathers.size === 3) &&
      (!this.trip || this.trip.done) &&
      (this.map.race
        ? dist(this, exit) < 2.1
        : Math.abs(this.x - exit.x) < 3.2 && Math.abs(this.z - exit.z) < 1.15) &&
      this.y >= exit.y - 0.1
    ) {
      this.done = true
      this.cancelJump()
      this.spin = 0
      this.vx = this.vz = this.speed = 0
      this.emit('finish')
    }
  }
  collide(dt, ox, oy, oz) {
    const { obstacles } = this.map
    this.blocked = null
    const bottom = this.air && !this.wing ? Math.min(this.y, this.y + (this.vy - dt * GRAVITY) * dt) : this.y
    const impact = resolveProps(this, bottom)
    if (impact) return startCrash(this, ground, ox, oy, oz, impact)
    for (const o of obstacles) {
      if (o.forest) continue
      if (Math.abs(o.x - this.x) > 4 || Math.abs(o.z - this.z) > 4) continue
      const { along, over } = obstacleDistance(this, o)
      if (!over || Math.abs(along) >= 0.94) continue
      if (o.kind === 'log' && this.y > o.y + 0.88) continue
      if (o.kind === 'gate' && (this.spin || ((this.wing || this.map.open) && this.y >= o.y + 4.48))) continue
      const c = Math.cos(o.angle),
        s = -Math.sin(o.angle)
      const sign = along > 0 ? 1 : -1
      const v = this.vx * c + this.vz * s
      if (this.map.open && !this.impactGrace && sign * v < -5)
        return startCrash(this, ground, ox, oy, oz, 'solid')
      const push = sign * 0.94 - along
      this.x += c * push
      this.z += s * push
      if (sign * v < 0) {
        this.vx -= v * c
        this.vz -= v * s
      }
      this.blocked = o.kind
    }
  }
  tick(dt, input = {}) {
    if (this.done) return
    this.intro += dt
    if (this.started) this.age += dt
    if (settle(this, ground, dt) || this.ride?.recover(dt)) return
    if (this.fall) {
      this.fall += dt
      if (this.fall > 0.64) this.respawn()
      return
    }
    if (this.recovery > 0) {
      this.recovery -= dt
      return
    }
    this.stomp = Math.max(0, this.stomp - dt * 4.75)
    this.impactGrace = Math.max(0, this.impactGrace - dt)
    this.safety = Math.max(0, this.safety - dt)
    this.pending = Math.max(0, this.pending - dt)
    if (this.charging && !this.air) this.jumpHeld = Math.min(FULL_CHARGE, this.jumpHeld + dt)
    if (this.loose) {
      const l = this.loose
      l.t += dt
      l.x += l.vx * dt
      l.z += l.vz * dt
      if (l.vy < 0 || !ground(l.x, l.z, this.map)) l.vy -= dt * 25
      l.y += l.vy * dt
      if (l.t > 1.24) this.loose = null
    }
    if (this.wing) {
      fly(this, dt, input, ground)
      if (!this.wing && this.speed > SPRINT) {
        this.vx *= SPRINT / this.speed
        this.vz *= SPRINT / this.speed
        this.speed = SPRINT
      }
      return
    }
    const ox = this.x,
      oy = this.y,
      oz = this.z
    const f = this.flight
    if (f) {
      f.t = clamp(f.t + dt / f.duration)
      const t = f.t
      this.x = f.x + (f.to.x - f.x) * t
      this.z = f.z + (f.to.z - f.z) * t
      this.y = f.y + (f.to.y - f.y) * t + 10.8 * t * (1 - t)
      if (crashCheck(this, ground, ox, oy, oz)) return
      if (t >= 1) {
        this.air = false
        this.flight = null
        this.transfers++
        this.stomp = 1
        this.vy = 0
        this.land = ground(this.x, this.z, this.map)
        this.justLeft = f.dest
        this.safety = 0.48
        this.save(this.land)
        this.emit('checkpoint', f)
      }
      this.trip?.step(dt)
      this.collect()
      return
    }
    const ix = input.x || 0,
      iz = input.z || 0,
      mag = clamp(Math.hypot(ix, iz))
    if (mag > 0.05) this.started = true
    if (this.spin) {
      this.spin += dt / (this.options.bird === 'bluegold' ? 0.9 : 0.68)
      if (this.spin >= 1) this.spin = 0
    }
    const wasAir = this.air,
      oldSpeed = this.speed
    const intent = mag > 0.06 ? Math.atan2(ix, -iz) : this.heading
    const turn = delta(this.heading, intent)
    const { bird, food } = this.options
    const agile = food === 'seed'
    this.heading +=
      turn * (1 - Math.exp(-dt * (this.air ? (bird === 'cockatiel' ? 16 : 10) : agile ? 22 : 16)))
    const boost = this.trip?.boost > 0,
      ice = this.trip?.ice
    const limit = Math.min(SPRINT, (input.limit || CRUISE) * (boost ? 1.58 : ice ? 1.17 : 1))
    const desired = this.spin ? Math.max(8.1, limit * mag) : limit * mag
    const tx = Math.sin(intent) * desired,
      tz = -Math.cos(intent) * desired
    const accel = this.air
      ? bird === 'cockatiel'
        ? 33
        : 19
      : this.spin
        ? 64
        : mag > 0
          ? agile && Math.abs(turn) > 0.14
            ? 58
            : 34
          : food === 'cheese'
            ? 76
            : 39
    // Ease into a sprint above 5 m/s on the open maps. Never slow braking,
    // steering or a timed roll to achieve the acceleration curve.
    const speedingUp =
      !this.air &&
      !this.spin &&
      desired > oldSpeed &&
      Math.abs(turn) < 0.14 &&
      tx * this.vx + tz * this.vz >= oldSpeed * desired * 0.99
    const drive =
      speedingUp && limit > CRUISE
        ? (this.map.open && oldSpeed >= 5 ? 20.5 : accel) * (bird === 'conure' ? 1.45 : 1)
        : accel
    const effort = ice && !this.spin && !this.air ? (mag ? 14 : food === 'cheese' ? 17 : 9) : drive
    const rate = Math.min(1, (dt * effort) / Math.max(0.01, Math.hypot(tx - this.vx, tz - this.vz)))
    this.vx += (tx - this.vx) * rate
    this.vz += (tz - this.vz) * rate
    this.x += this.vx * dt
    this.z += this.vz * dt
    if (this.collide(dt, ox, oy, oz)) return
    this.speed = Math.hypot(this.vx, this.vz)
    const lean = clamp(turn * 0.6 + (input.side || 0) * 0.24, -0.47, 0.47) * clamp(this.speed / 4)
    this.bank = approach(this.bank, lean, dt * 2.45)
    const land = ground(this.x, this.z, this.map)
    this.land = land
    if (!this.air && (!land || this.y - land.y > 0.5)) {
      this.air = true
      this.coyote = 0.105
      this.hopTime = 0
      this.vy = 0
    }
    if (this.air) {
      this.hopTime += dt
      this.coyote = Math.max(0, this.coyote - dt)
      if (this.charging && this.coyote === 0) this.cancelJump()
      const from = this.y
      this.vy -= dt * GRAVITY
      this.y += this.vy * dt
      if (land && this.vy <= 0 && this.y <= land.y && from >= land.y - 0.29) {
        this.air = false
        this.vy = 0
        this.stomp = 1
        this.coyote = 0
        this.emit('land')
        if (this.bounce) {
          this.bounce = false
          this.y = land.y
          this.vy = bird === 'macaw' ? 14 : 12.8
          this.air = true
          this.hopTime = this.pending = 0
          this.emit('jump')
        }
      } else if (this.y < -3.38 || ((this.map.open || this.trip) && this.y < this.lastFloor - 5)) {
        this.fall = 0.001
        this.deaths++
        this.emit('fail')
        return
      }
    }
    if (!this.air && land) {
      this.y = land.y
      this.lastFloor = land.y
    }
    if (crashCheck(this, ground, ox, oy, oz)) return
    if (!this.air && land) {
      this.save(land)
      if (!this.spin && this.pending > 0) this.press('jump')
    }
    if (this.ride) {
      this.ride.steer(dt, turn, oldSpeed, wasAir, mag < 0.08 || limit <= WALK)
      if (this.ride.down) return
    }
    this.trip?.step(dt)
    this.ride?.step(dt)
    if (!this.ride?.down) this.collect()
  }
}
