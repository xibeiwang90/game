import { hoops } from './ring-collision.js'
import { barrierAt } from './barriers.js'
import { propAt } from './prop-impact.js'
import { hitWood, rollFold } from './timber-collision.js'

// Length and width are body half-extents, excluding tails, antennae and ears.
const animals = {
  home: { type: 'mouse', length: 0.91, width: 0.5, height: 1.13, span: 5.1 },
  forest: { type: 'ants', length: 0.51, width: 0.29, height: 0.69, span: 3.1 },
  snow: { type: 'hare', length: 0.94, width: 0.55, height: 1.68, span: 4.9 },
  island: { type: 'crab', length: 0.98, width: 0.52, height: 1.19, span: 4.4 },
}
const spacing = 1.26
const near = (p, x, z, radius) => p && (p.x - x) ** 2 + (p.z - z) ** 2 < radius ** 2

// Include some uninterrupted travel beyond the crossing. A successful jump
// should land before the next log, branch or gate, even at sprint speed.
function clearRunout(r, ground, ux, uz, distance, speed) {
  for (let d = distance + 0.56 * speed; d > distance; d -= 0.75) {
    const x = r.x + ux * d,
      z = r.z + uz * d
    const floor = ground(x, z, r.map)
    if (!floor || Math.abs(floor.y - r.land.y) > 0.45) return false
    if (r.pads.some((p) => near(p.at, x, z, 4))) return false
    if (propAt(r, x, floor.y, z, 0.1) || hitWood(r.wood, x, floor.y, z, 3.6, 0.1)) return false
    if (r.barriers.some((o) => barrierAt({ x, z }, o))) return false
  }
  return true
}

// Reserve the whole crossing before showing a warning. The moving models
// follow a fixed world-space path, never a target attached to the player.
function clearPoint(r, ground, x, z, gap) {
  const land = ground(x, z, r.map)
  if (!land || land.bridge || land !== r.land) return false
  const dx = Math.abs(x - land.x),
    dz = Math.abs(z - land.z)
  if (land.w ? dx > land.w / 2 - 1.2 || dz > land.d / 2 - 1.2 : Math.hypot(dx, dz) > land.r - 1.2)
    return false
  if (propAt(r, x, land.y, z, gap) || hitWood(r.wood, x, land.y, z, 3.6, gap)) return false
  if (r.barriers.some((o) => barrierAt({ x, z }, o))) return false
  if (r.pads.some((p) => near(p.at, x, z, 4)) || (!r.map.open && near(r.map.exit, x, z, 4))) return false
  // Leave the run-up free. A jump over a critter just before a hoop
  // lands on its lower rim with no time for a second take-off.
  if (r.trip)
    for (const [i, gate] of hoops(r.map).jumps) if (i >= r.trip.next && near(gate, x, z, 11.5)) return false
  if (r.map.feathers.some((p) => near(p, x, z, 5))) return false
  if (r.map.secrets?.some((p) => p.kind !== 'fly' && near(p, x, z, 3.5))) return false
  return r.trip?.goal.kind === 'path' || !near(r.trip?.goal, x, z, r.trip?.multi ? 12 : 3.5)
}

function crossing(r, ground, animal, first, sign) {
  const speed = Math.hypot(r.vx, r.vz)
  const ux = r.vx / speed,
    uz = r.vz / speed
  const dirX = -uz * sign,
    dirZ = ux * sign
  const heading = Math.atan2(dirX, -dirZ)
  const count = animal.type === 'ants' ? 5 : 1
  const gap = count === 5 ? 0.12 : 0.62
  const ty = r.land.y
  // A tighter lead lets a crossing fit between two pieces of furniture.
  for (const when of [first ? 1.38 : 1.5, 1.23, 1.02]) {
    const distance = speed * when
    const tx = r.x + ux * distance,
      tz = r.z + uz * distance
    if (!clearPoint(r, ground, tx, tz, gap)) continue
    let clear = true
    for (let d = 0.8; d < distance; d += 0.8)
      if (!clearPoint(r, ground, r.x + d * ux, r.z + d * uz, 0.1)) {
        clear = false
        break
      }
    if (!clear || !clearRunout(r, ground, ux, uz, distance, speed)) continue
    const tail = (count - 1) * spacing * 0.5
    let room = 0
    for (let d = 0.45; d <= animal.span + tail + 0.45; d += 0.45) {
      if (
        !clearPoint(r, ground, tx - d * dirX, tz - d * dirZ, gap) ||
        !clearPoint(r, ground, tx + d * dirX, tz + d * dirZ, gap)
      )
        break
      room = d
    }
    // Leave an extra half metre behind the mouse for its curved tail.
    const span = Math.min(animal.span, room - tail - (animal.type === 'mouse' ? 0.5 : 0))
    // A column of ants can already straddle the path when it comes into view.
    if (span < (count === 5 ? 1.5 : 2.25)) continue
    const members = Array.from({ length: count }, () => ({ x: tx, y: ty, z: tz, heading, groundY: ty }))
    return {
      type: animal.type,
      from: sign > 0 ? 'left' : 'right',
      members,
      heading,
      dirX,
      dirZ,
      ux,
      uz,
      originX: r.x,
      originZ: r.z,
      tx,
      ty,
      tz,
      age: 0,
      when,
      eta: when,
      duration: 2 * when,
      span,
      speed,
      resolved: false,
    }
  }
}

function move(e) {
  e.eta = e.when - e.age
  const t = Math.min(1, -e.eta / e.when)
  let travel = t
  if (e.type === 'mouse') travel = Math.sin(t * Math.PI * 0.5)
  if (e.type === 'crab') travel = Math.sign(t) * Math.max(0, (Math.abs(t) - 0.25) / 0.75)
  const leap = e.type === 'hare' ? 3.18 * Math.max(0, 1 - (e.eta / 0.89) ** 2) : 0
  const mid = (e.members.length - 1) / 2
  for (let i = 0; i < e.members.length; i++) {
    const d = e.span * travel + (i - mid) * spacing
    const member = e.members[i]
    member.x = e.tx + e.dirX * d
    member.z = e.tz + e.dirZ * d
    member.y = e.ty + leap
  }
  const centre = e.members[mid]
  e.x = centre.x
  e.y = centre.y
  e.z = centre.z
}

function contact(r, e, animal) {
  const height = 3.4 - 0.63 * rollFold(r.spin)
  const radius = 0.61
  for (const a of e.members) {
    const dx = r.x - a.x,
      dz = r.z - a.z
    const along = (dx * e.dirX + dz * e.dirZ) / (animal.length + radius)
    const across = (dx * e.ux + dz * e.uz) / (animal.width + radius)
    const horizontal = along * along + across * across
    if (horizontal >= 1) continue
    // Rounded tops let a slow jump clear the edges of a crab's shell.
    const mid = a.y + animal.height / 2
    const gap = Math.max(0, r.y + radius - mid, mid - (r.y + height - radius))
    if (horizontal + (gap / (animal.height / 2 + radius)) ** 2 < 1) return true
    e.dodged = true
  }
  return false
}

export class Mischief {
  constructor(sceneId) {
    this.animal = animals[sceneId]
    this.charge = 8
    this.flash = this.jam = 0
    this.event = null
    this.first = true
    this.wait = null
    this.metres = 5
    this.side = 0
    this.repeat = false
  }
  get shield() {
    return this.charge === 8
  }
  // Use the journey's seed without consuming the large enemy generator.
  // Replaying a route with the same inputs gives the same sequence.
  random(r) {
    this.seed ??= r.ride?.seed ?? r.options.variant ?? Math.floor(Math.random() * 4294967296)
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0
    return this.seed / 4294967296
  }
  pickup() {
    if (!this.shield) this.charge++
  }
  block(r) {
    if (!this.shield || r.map.race || r.map.dodge) return false
    this.charge = 0
    this.flash = 0.6
    r.emit('shield')
    return true
  }
  step(r, dt, ground) {
    this.jam = Math.max(0, this.jam - dt)
    this.flash = Math.max(0, this.flash - dt)
    const moved = Math.min(r.speed * dt, Math.hypot(r.x - this.lastX, r.z - this.lastZ) || 0)
    const changingPace = Math.abs(r.speed - this.lastSpeed) > 8 * dt
    this.lastX = r.x
    this.lastZ = r.z
    this.lastSpeed = r.speed
    if (
      !this.animal ||
      r.map.dodge ||
      r.map.race ||
      r.done ||
      r.vitals?.out ||
      (r.vitals?.grace > 0 && !this.event?.resolved) ||
      r.crash ||
      r.flight ||
      r.fall ||
      r.recovery > 0 ||
      r.ride?.down ||
      r.ride?.attack ||
      r.ride?.grace > 0 ||
      r.ride?.cool > 0 ||
      r.nearby ||
      r.trip?.action
    ) {
      this.event = null
      return
    }
    const e = this.event
    // Count actual travel, including a jump, roll, bridge or the previous
    // crossing. Waiting, hovering, menus and respawns never accrue a wave.
    const compact = !r.map.open && !r.map.region
    const moving = r.started && !r.wing && !r.blocked && moved >= 1.8 * dt
    if (moving) {
      this.wait ??= compact ? 0.75 : 2.4
      this.wait -= dt * (this.first ? Math.max(1, r.speed / 8) : 1)
      this.metres -= moved
    }
    if (!e) {
      if (!moving || changingPace || r.air || r.spin || !r.land || r.land.bridge || r.speed < 3) return
      if (this.wait > 0 || this.metres > 0 || r.charging || r.impactGrace || r.safety) return
      if (r.ride?.strain >= 0.68 || r.trip?.boost) return
      // Turning towards a transfer changes the predicted crossing. Leave a
      // full jump and braking distance before the next launch pad.
      if (r.trip?.goal.kind === 'launch' && near(r.trip.goal, r.x, r.z, 4 + r.speed * 2)) return
      if (r.trip && r.ride?.waves.length) {
        const wave = r.ride.waves.find((w) => w.i >= r.trip.next && w.i > r.ride.lastPoint)
        // Allow for a sprint after braking and a 6 m shortcut at a turn.
        if (wave && wave.metres <= r.trip.covered + 2.2 * 14 + 6) return
      }
      const sign = this.repeat ? -this.side : this.random(r) < 0.5 ? -1 : 1
      this.event = crossing(r, ground, this.animal, this.first, sign) ?? null
      if (!this.event) {
        this.wait = compact ? 0.13 : 0.24
        return
      }
      this.repeat = sign === this.side
      this.side = sign
      this.first = false
      const pace = r.ride?.pace
      this.wait = (pace === 'easy' ? 10 : pace === 'hard' ? 6 : 7) + this.random(r) * 4
      this.metres = 24 + this.random(r) * 12
      move(this.event)
      const { type, when, from } = this.event
      r.emit('mischief', { kind: 'warning', type, when, from })
      return
    }
    e.age += dt
    move(e)
    if (!e.resolved) {
      if (contact(r, e, this.animal)) {
        e.resolved = true
        if (this.block(r)) e.outcome = 'shield'
        else {
          e.outcome = 'hit'
          this.jam = r.vitals ? 0 : 2
          r.vitals?.damage(r, e.type)
          r.emit('mischief', { kind: 'hit', type: e.type, jam: this.jam })
        }
      } else {
        // Passing a body at a different height, steering around it, or
        // deliberately changing pace counts. Waiting at spawn never does.
        const dx = r.x - e.tx,
          dz = r.z - e.tz
        const ahead = dx * e.ux + dz * e.uz
        const side = Math.abs(dx * e.dirX + dz * e.dirZ)
        if (Math.abs(r.speed - e.speed) > 1.5) e.changedSpeed = true
        const passed = ahead > 1.3 && (e.dodged || side > 1 || e.changedSpeed)
        const braked = e.eta < -0.78 && e.changedSpeed && ahead > -e.speed * e.when * 0.6 && ahead < -1.3
        if ((passed || braked) && side < 5 && Math.abs(ahead) < 5) {
          e.resolved = true
          e.outcome = 'clear'
          r.emit('mischief', { kind: 'clear', type: e.type, coins: 3 })
        }
      }
    }
    if (e.age >= e.duration) this.event = null
  }
}
