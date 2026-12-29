import { byId } from '../src/collection.js'
import { ground } from '../src/course.js'
import { SEED_BOOST, DRAIN, FULL } from '../src/endurance.js'
import { partyMap, partySeeds, partyZones } from '../src/party-map.js'
import { birds, foods } from '../src/roster.js'

const GRACE = 30_000
const COUNTDOWN = 3_000
const CAPACITY = 4
const clamp = (x, min, max) => Math.max(min, Math.min(max, x))
const finite = (v, fallback = 0) => (Number.isFinite(v) ? v : fallback)
const horizon = {
  left: Math.min(...partyMap.islands.map((p) => p.x - p.r)) - 16,
  right: Math.max(...partyMap.islands.map((p) => p.x + p.r)) + 16,
  near: Math.min(...partyMap.islands.map((p) => p.z - p.r)) - 16,
  far: Math.max(...partyMap.islands.map((p) => p.z + p.r)) + 16,
  top: Math.max(...partyMap.rings.map((p) => p.y)) + 41,
}

function spawn(x = 0, z = 2.8) {
  return { x, y: 0, z, heading: 0, speed: 0, wing: false, air: false, spin: false, bank: 0, stamina: FULL }
}
const arrivals = [spawn(), spawn(1.65), spawn(-1.65), spawn(-2.15, 4.8)]

function appearance(p, msg) {
  p.bird = typeof msg.bird === 'string' && Object.hasOwn(birds, msg.bird) ? msg.bird : 'macaw'
  p.food = typeof msg.food === 'string' && Object.hasOwn(foods, msg.food) ? msg.food : 'seed'
  p.outfit = {}
  for (const slot of ['head', 'eyes', 'neck', 'body', 'plumage']) {
    const id = msg.outfit?.[slot]
    if (byId.get(id)?.slot === slot) p.outfit[slot] = id
  }
}

function target(race, now) {
  const progress = (now - race.startAt) / (race.endAt - race.startAt)
  return partyZones[clamp(Math.floor(progress * partyZones.length), 0, partyZones.length - 1)]
}

// A sprint can skip a whole pickup diameter between two 10 Hz samples.
// Clip to the height band first and sweep horizontally within that band.
function touches(from, to, seed, radius) {
  const x = seed.x - from.x,
    z = seed.z - from.z
  const u = to.x - from.x,
    v = to.z - from.z,
    h = to.y - from.y
  const y = seed.y - from.y - (seed.air ? 2.29 : 1.7)
  const height = 1.62
  if (Math.abs(y) <= height && x * x + z * z <= radius * radius) return false // no camping
  let low = 0,
    high = 1
  if (h) {
    const a = (y - height) / h,
      b = (y + height) / h
    low = Math.max(0, Math.min(a, b))
    high = Math.min(1, Math.max(a, b))
    if (high < low) return false
  } else if (Math.abs(y) > height) return false
  const t = clamp((x * u + z * v) / (u * u + v * v || 1), low, high)
  return (x - u * t) ** 2 + (z - v * t) ** 2 <= radius * radius
}

// A friend world contains one permanent exploration area and at most one
// short race on its own copy of the pickup field. All decisions here are
// synchronous. The host persists dump() and its award outbox together.
export class Room {
  constructor({ world, snapshot, now = Date.now, send, dirty, award, duration = 180_000 }) {
    this.now = now
    this.send = send
    this.award = award
    this.dirty = dirty
    this.duration = duration
    this.data = snapshot ?? { world, seq: 0, players: [], hidden: {}, race: null }
    this.online = new Set()
    this.motion = new Map()
    this.lastSent = this.lastSaved = now()
    this.changed = false
    this.moved = false
    for (const p of this.data.players) {
      p.ready = false
      // A crashed host may have missed the socket-close events. Count the
      // grace period from the last durable state, not the next login.
      p.leftAt ??= snapshot.savedAt ?? now()
    }
  }

  dump() {
    return { ...structuredClone(this.data), savedAt: this.now() }
  }
  player(user) {
    return this.data.players.find((p) => p.user === user)
  }
  mark() {
    this.changed = true
    this.dirty()
  }
  error(user, message) {
    this.send(user, { type: 'error', message })
  }

  join(user) {
    this.advance(this.now())
    let p = this.player(user)
    if (!p) {
      if (this.data.players.length >= CAPACITY) {
        this.error(user, '好友世界已满')
        return false
      }
      const slot = arrivals.findIndex((_, i) => !this.data.players.some((other) => other.slot === i))
      const pos = { ...arrivals[slot] }
      p = { user, slot, pos, safe: pos, score: 0, ready: false, race: null }
      appearance(p, {})
      this.data.players.push(p)
    }
    this.online.add(user)
    p.leftAt = null
    this.motion.delete(user)
    this.mark()
    this.broadcast(this.now())
    if (p.result) this.send(user, p.result)
    return true
  }

  leave(user) {
    const p = this.player(user)
    if (!p || !this.online.delete(user)) return
    p.ready = false
    p.leftAt = this.now()
    this.motion.delete(user)
    this.mark()
    this.broadcast(this.now())
  }

  kick(user) {
    const p = this.player(user)
    if (!p) return
    this.online.delete(user)
    this.motion.delete(user)
    this.data.players = this.data.players.filter((other) => other !== p)
    this.mark()
    this.advance(this.now())
    this.broadcast(this.now())
  }

  message(user, msg) {
    const p = this.player(user)
    if (!p || !this.online.has(user) || !msg || typeof msg !== 'object') return
    const now = this.now()
    this.advance(now)
    switch (msg.type) {
      case 'hello':
        appearance(p, msg)
        this.changed = true
        break
      case 'ack':
        if (p.result && p.result.id === msg.id) {
          delete p.result
          this.mark()
        }
        break
      case 'ready':
        if (this.data.race) return this.error(user, '等本局结束再报名')
        p.ready = msg.ready === true
        this.changed = true
        break
      case 'start':
        if (!p.ready || this.data.race) return this.error(user, '请先准备好再开始')
        if (this.data.players.filter((q) => q.ready).length < 2)
          return this.error(user, '至少需要两位好友准备好')
        this.start(now)
        break
      case 'quit':
        if (p.race) {
          this.returnHome(p)
          this.advance(now)
        }
        break
      case 'move':
      case 'respawn':
        if ((msg.raceId ?? '') !== (p.race ? this.data.race.id : '')) return
        if (p.race && now < this.data.race.startAt) return
        if (msg.type === 'respawn') {
          const actor = p.race || p
          actor.pos = { ...actor.safe, stamina: actor.pos.stamina }
          // A fall moves the player to the saved spot. It must never grant
          // a fresh movement budget for the upcoming network packet.
          this.correct(p)
          this.mark()
        } else {
          this.move(p, msg, now)
          return
        }
        break
      default:
        return
    }
    if (this.changed) this.broadcast(now)
  }

  start(now) {
    const entrants = this.data.players.filter((p) => p.ready)
    const startAt = now + COUNTDOWN
    this.data.race = { id: 'race-' + ++this.data.seq, startAt, endAt: startAt + this.duration, hidden: {} }
    entrants.forEach((p, i) => {
      const pos = spawn((i - (entrants.length - 1) / 2) * 1.5, 4)
      p.ready = false
      p.race = { pos, safe: pos, score: 0, travel: 0 }
      this.motion.delete(p.user)
    })
    this.mark()
  }

  returnHome(p) {
    p.race = null
    p.pos = { ...p.safe, stamina: p.pos.stamina }
    this.motion.delete(p.user)
    this.mark()
  }

  finish(now) {
    const race = this.data.race
    const entrants = this.data.players.filter((p) => p.race).sort((a, b) => b.race.score - a.race.score)
    const active = (p) => p.race.score > 0 && p.race.travel >= 3
    const valid = now >= race.endAt && entrants.filter(active).length >= 2
    const results = entrants.map((p) => {
      const { score } = p.race
      const rank = entrants.findIndex((q) => q.race.score === score) + 1
      const bonus = active(p) && valid ? (rank === 1 ? 8 : 3) : 0
      return { user: p.user, score, bonus, rank }
    })
    const packet = { type: 'result', id: race.id, results }
    this.data.race = null
    for (const p of entrants) {
      this.returnHome(p)
      p.result = packet
    }
    for (const { user, bonus, rank } of results) {
      if (bonus) this.award(user, { id: race.id, amount: bonus, champion: rank === 1 })
      if (this.online.has(user)) this.send(user, packet)
    }
    this.mark()
  }

  advance(now) {
    const race = this.data.race
    if (race) {
      const at = Math.min(now, race.endAt)
      for (const p of this.data.players)
        if (p.race && p.leftAt !== null && at - p.leftAt >= GRACE) this.returnHome(p)
      if (now >= race.endAt || this.data.players.filter((p) => p.race).length < 2) this.finish(now)
    }
    for (const field of [this.data, this.data.race]) {
      if (!field) continue
      for (const id in field.hidden)
        if (field.hidden[id] <= now) {
          delete field.hidden[id]
          this.changed = true
        }
    }
  }

  correct(p) {
    this.send(p.user, { type: 'correct', raceId: p.race ? this.data.race.id : '', ...(p.race || p).pos })
  }

  move(p, msg, now) {
    const actor = p.race || p
    const from = actor.pos
    const { x, y, z } = msg
    const { left, right, near, far, top } = horizon
    if (
      ![x, y, z].every(Number.isFinite) ||
      x < left ||
      x > right ||
      z < near ||
      z > far ||
      y < -9 ||
      y > top
    ) {
      this.correct(p)
      return
    }
    const dist = Math.hypot(x - from.x, z - from.z)
    const rise = Math.abs(y - from.y)
    const wing = msg.wing === true
    const flight = wing || from.wing
    const maxSpeed = flight ? (!p.race && p.bird === 'hyacinth' ? 34 : 29) : 15.5
    // Speed limits use elapsed server time. A small rolling allowance covers
    // packet jitter but cannot be collected by spamming movement messages.
    const m = this.motion.get(p.user) ?? { at: now - 200, h: 1.5, v: 2, charge: from.stamina }
    const dt = clamp((now - m.at) / 1000, 0, 0.8)
    const horizontal = Math.min(1.5 + maxSpeed * 0.8, m.h + maxSpeed * dt)
    const vertical = Math.min(24, m.v + 27 * dt)
    const floor = ground(x, z, partyMap)
    if (dist > horizontal || rise > vertical || (floor && y < floor.y - 1.2)) {
      this.correct(p)
      return
    }
    const grounded = floor && Math.abs(y - floor.y) < 0.15 && !wing && !msg.air
    // Use an upper bound instead of trusting arbitrary stamina refills. A
    // short allowance covers network latency and local take-off transitions.
    const charge = clamp(m.charge + (wing ? -DRAIN : grounded ? 10 : 0) * dt, 0, FULL)
    if (wing && !charge && y > from.y + 0.01) return this.correct(p)
    // At 10 Hz a stalled socket can deliver the current sample plus three
    // queued ones at the same instant. Keep enough *unused* travel to replay
    // that burst. No elapsed time means no refill, even during a packet flood.
    const budget = {
      at: now,
      h: Math.min(maxSpeed * 0.36, horizontal - dist),
      v: Math.min(6, vertical - rise),
      charge,
    }
    this.motion.set(p.user, budget)
    const pos = {
      x,
      y,
      z,
      heading: finite(msg.heading) % (2 * Math.PI),
      speed: clamp(finite(msg.speed), 0, maxSpeed),
      wing,
      air: wing || msg.air === true,
      spin: msg.spin === true,
      bank: clamp(finite(msg.bank), -1, 1),
      stamina: clamp(finite(msg.stamina, from.stamina), 0, Math.min(FULL, charge + 3)),
    }
    if (Object.keys(pos).every((key) => pos[key] === from[key])) return
    actor.pos = pos
    if (grounded && !pos.spin) actor.safe = { ...pos, y: floor.y, speed: 0, bank: 0 }
    if (dist + rise > 0.001) {
      if (p.race) p.race.travel += dist
      this.pick(p, from, pos, now)
    }
    this.changed = this.moved = true
  }

  pick(p, from, pos, now) {
    const field = p.race ? this.data.race : this.data
    const actor = p.race || p
    const radius = !p.race && p.bird === 'lovebird' ? 2.65 : 1.22
    const r = radius + Math.hypot(pos.x - from.x, pos.z - from.z)
    for (const seed of partySeeds(!!p.race)) {
      const { x, z, id, air } = seed
      if (field.hidden[id] || Math.abs(x - pos.x) > r || Math.abs(z - pos.z) > r) continue
      if (!touches(from, pos, seed, radius)) continue
      const boost = !(air && p.race)
      const zone = p.race && target(field, now)
      const fast = zone && Math.hypot(x - zone.x, z - zone.z) < 50
      field.hidden[id] = now + (fast ? 8_000 : p.race ? 24_000 : 40_000)
      actor.score++
      if (boost) {
        const budget = this.motion.get(p.user)
        budget.charge = Math.min(FULL, budget.charge + SEED_BOOST)
        pos.stamina = Math.min(FULL, pos.stamina + SEED_BOOST)
      }
      const event = 'seed-' + ++this.data.seq
      this.award(p.user, { id: event, amount: 1 })
      for (const q of this.data.players)
        if (this.online.has(q.user) && !!p.race === !!q.race)
          this.send(q.user, { type: 'pickup', id, user: p.user, boost, raceId: p.race ? field.id : '' })
      this.mark()
    }
  }

  stateFor(p, now) {
    const { players, race } = this.data
    const racers = players.filter((q) => q.race).map((q) => q.user)
    const here = players.filter(
      (q) => !!q.race === !!p.race && (this.online.has(q.user) || now - q.leftAt < GRACE),
    )
    const field = p.race ? race : this.data
    return {
      type: 'state',
      now,
      hidden: Object.keys(field.hidden).map(Number),
      race: race && { id: race.id, startAt: race.startAt, endAt: race.endAt, entrants: racers },
      target: p.race ? target(race, now) : null,
      worldScores: players.map((q) => ({ user: q.user, score: q.score })).sort((a, b) => b.score - a.score),
      players: here.map((q) => ({
        user: q.user,
        bird: q.bird,
        food: q.food,
        outfit: q.outfit,
        online: this.online.has(q.user),
        ready: q.ready,
        racing: !!q.race,
        score: (q.race || q).score,
        ...(q.race || q).pos,
      })),
    }
  }

  broadcast(now) {
    for (const p of this.data.players) if (this.online.has(p.user)) this.send(p.user, this.stateFor(p, now))
    this.changed = false
    this.lastSent = now
  }

  tick() {
    const now = this.now()
    this.advance(now)
    if (this.changed || now - this.lastSent >= 1000) this.broadcast(now)
    if (this.moved && now - this.lastSaved >= 3000) {
      this.moved = false
      this.lastSaved = now
      this.mark()
    }
  }
}
