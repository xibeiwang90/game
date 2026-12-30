import { FULL, recoverStamina, eatSeed } from './endurance.js'
import { Vitals } from './vitals.js'
import { Mischief } from './mischief.js'
import { woodIndex, hitWood, crashCheck, startCrash, settle, rollFold, occupied } from './timber-collision.js'
import { barriersOf, posts, obstacleDistance, resolveBars } from './barriers.js'
import { resolveProps } from './prop-impact.js'
import { sceneryBodies } from './scenery-bodies.js'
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
// Keep the visible upper surface where a deck and a bank overlap. The
// approach boards continue horizontally at the height of their own shore.
const deckTables = new WeakMap()
function decks(bridges) {
  let table = deckTables.get(bridges)
  if (table && table.length === bridges.length) return table
  table = bridges.map((b) => {
    const dx = b.x2 - b.x1,
      dz = b.z2 - b.z1
    const length = Math.hypot(dx, dz)
    return {
      b,
      length,
      ux: dx / length,
      uz: dz / length,
      start: -(b.startApron || 0),
      end: length + (b.endApron || 0),
    }
  })
  deckTables.set(bridges, table)
  return table
}
export function ground(x, z, map = original) {
  let surface = null
  for (const i of map.islands) {
    if (surface && i.y <= surface.y) continue
    if (
      i.w
        ? Math.abs(x - i.x) <= i.w / 2 && Math.abs(z - i.z) <= i.d / 2
        : (x - i.x) ** 2 + (z - i.z) ** 2 <= i.r ** 2
    )
      surface = i
  }
  for (const { b, length, ux, uz, start, end } of decks(map.bridges)) {
    if (!length || (surface && b.y1 <= surface.y && b.y2 <= surface.y)) continue
    const dx = x - b.x1,
      dz = z - b.z1
    const along = dx * ux + dz * uz
    if (along < start - 1e-7 || along > end + 1e-7) continue
    const lateral = dx * uz - dz * ux
    if (Math.abs(lateral) >= b.width * 0.5 + 0.04) continue
    const y = b.y1 + (b.y2 - b.y1) * clamp(along / length)
    if (!surface || y > surface.y + 1e-7)
      surface = { id: 'pier', name: b.name || map.bridgeName || '海风栈桥', y, bridge: b, lateral }
  }
  return surface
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
export { obstacleDistance }
function mapSolids({ palms, solids = [] }, barriers) {
  return [
    ...solids.filter((o) => !o.tree),
    ...palms.filter((o) => !o.tree).map((p) => ({ ...p, r: 0.35 * p.s + 0.53 })),
    ...barriers.flatMap(posts),
  ]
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
    this.pointId = null
    this.stamina = FULL
    this.energized = this.seedGain = 0
    this.mischief = this.vitals = null
    this.wing = null
    this.rings = new Set()
    this.foundSecrets = new Set()
    this.focus = 0
    this.pads = padsOf(map)
    this.barriers = barriersOf(map)
    const scenery = sceneryBodies(map)
    this.solids = mapSolids(map, this.barriers).concat(scenery.solids)
    this.wood = woodIndex(map)
    this.crash = this.lastSafe = null
    this.impactGrace = 0
    this.boxes = (map.boxes || []).concat(scenery.boxes)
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
  beginAdventure(id) {
    if (this.map.race || this.map.dodge) return
    this.mischief = new Mischief(id)
    this.vitals = new Vitals(this, ground)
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
      map: { obstacles },
    } = this
    if (land.id !== this.checkpoint.id) {
      const toward = azimuth(this, land)
      // Look inward for a clear landing, including when entering from a side bridge.
      const landing = { x: land.x, z: land.z, y: land.y, id: land.id, heading: this.heading }
      for (let ahead = d > land.r * 0.47 ? 1.1 : 0; ahead < d; ahead += 0.6) {
        const pos = { x: this.x + ahead * Math.sin(toward), z: this.z - ahead * Math.cos(toward) }
        if (hitWood(this.wood, pos.x, land.y, pos.z, 3.6, 0.17)) continue
        if (occupied(this, pos.x, land.y, pos.z, 0.28)) continue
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
      if (
        !hitWood(this.wood, landing.x, landing.y, landing.z, 3.55, 0.08) &&
        !occupied(this, landing.x, landing.y, landing.z, 0.07)
      )
        this.checkpoint = landing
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
    if (this.multiplayer?.locked) return
    if (
      this.vitals?.out ||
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
    if (this.multiplayer?.locked) return
    if (
      this.done ||
      this.vitals?.out ||
      this.crash ||
      this.ride?.down ||
      this.fall ||
      this.flight ||
      this.recovery > 0
    )
      return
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
      // A restored position at the shore can be a few cm below the ramp.
      // Start the jump on the same surface the next physics tick will use.
      if (!this.air && this.land) this.y = Math.max(this.y, this.land.y)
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
    if (this.vitals?.out || this.done) return
    // Shared beans are owned by the room. Only a confirmed pickup grants stamina.
    if (this.multiplayer) {
      visitRing(this)
      return
    }
    this.vitals?.collect(this)
    const { seeds, feathers, exit } = this.map
    const magnet = this.options.bird === 'lovebird' ? 2.65 : 1.22
    if (!this.mischief?.jam)
      for (const p of seeds) {
        if (Math.abs(this.x - p.x) > magnet || Math.abs(this.z - p.z) > magnet || this.picked.has(p.id))
          continue
        if (Math.abs(this.y + 1.7 - p.y) < 1.62 && dist(this, p) < magnet) {
          this.picked.add(p.id)
          eatSeed(this)
          this.mischief?.pickup()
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
        if (
          (!this.trip || this.trip.task.kind === 'friend' + f.i) &&
          !this.feathers.has(f.i) &&
          dist(f, this) < 2.1 &&
          Math.abs(this.y - f.y) < 3
        )
          this.award(f)
    if (
      !this.wing &&
      (!this.map.dodge || this.ride.passed) &&
      (this.map.race || this.feathers.size === 3) &&
      (!this.trip || this.trip.done) &&
      (this.map.race || this.map.short || this.map.dodge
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
    this.blocked = null
    const nextY = this.air && !this.wing ? this.y + (this.vy - dt * GRAVITY) * dt : this.y
    const bottom = Math.min(this.y, nextY)
    const height = 3.4 - 0.63 * rollFold(this.spin)
    const impact =
      resolveProps(this, bottom, Math.max(this.y, nextY) + height, oy + height) ||
      resolveBars(this, bottom, height, Math.max(this.y, nextY) + height, oy + height)
    if (impact) return startCrash(this, ground, ox, oy, oz, impact)
  }
  tick(dt, input = {}) {
    if (this.done) return
    this.vitals?.step(dt)
    if (this.vitals?.out) return
    if (this.energized) this.energized = Math.max(0,this.energized-dt)
    this.move(dt, input)
    if (!this.done && !this.vitals?.out) this.mischief?.step(this, dt, ground)
  }
  move(dt, input) {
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
    let land = ground(this.x, this.z, this.map)
    // A higher ledge reached from below blocks side entry. Keep climbing
    // or falling on the near side instead of snapping up through its face.
    if (land && land.y > oy + 0.5) {
      this.x = ox
      this.z = oz
      this.speed = this.vx = this.vz = 0
      this.blocked = 'bank'
      land = ground(ox, oz, this.map)
    }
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
      // A steep deck can rise faster than a jump. Its height at the end
      // of this step, not the sign of world-space vy, determines contact.
      if (land && this.y <= land.y && from >= land.y - 0.5) {
        this.y = land.y
        this.lastFloor = land.y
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
      } else if (!land && (this.y < -3.38 || ((this.map.open || this.trip) && this.y < this.lastFloor - 5))) {
        this.fall = 0.001
        this.deaths++
        this.vitals?.damage(this, 'fall')
        this.emit('fail')
        return
      }
    }
    if (!this.air && land) {
      this.y = land.y
      this.lastFloor = land.y
    }
    if (crashCheck(this, ground, ox, oy, oz)) return
    if (!this.air && this.land) {
      recoverStamina(this,dt)
      this.save(this.land)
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
