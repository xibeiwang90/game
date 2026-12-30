// The short challenge borrows terrain from each full journey. The quest and save
// remain separate, with a new arch at the end of the selected section.
import { patrols, paceOf, paces, foes } from './waves.js'
import { routeSection } from './expedition.js'
// Marks are metres along the trail. Leave room for a full warning before
// each transfer and the finish, and put jumping attacks on straight runs.
const courses = {
  forest: ['鹰影追逐', 40, {
    eagle: [5, 158, 323, 504, 666, 793, 1093, 1275, 1392, 1585, 1752, 1936],
    hand: [44, 210, 386, 587, 854, 950, 1211, 1460, 1676, 1872],
    monster: [100, 268, 444, 728, 1029, 1145, 1330, 1521, 1814],
  }],
  home: ['逃出大手', 78, {
    eagle: [165, 435, 610, 755, 970, 1170, 1312, 1507, 1646, 1794, 2041],
    hand: [6, 108, 226, 365, 679, 826, 1040, 1242, 1385, 1573, 1855, 1985],
    monster: [52, 290, 515, 900, 1106, 1439, 1715, 1916],
  }],
  snow: ['雪岭突围', 42, {
    eagle: [61, 114, 342, 565, 734, 939, 1093, 1217, 1338, 1588, 1774, 2003],
    hand: [166, 285, 450, 621, 798, 1034, 1276, 1527, 1713, 1888],
    monster: [6, 223, 389, 507, 675, 876, 1154, 1415, 1644, 1829, 1945],
  }],
  island: ['海风追击', 51, {
    eagle: [6, 164, 315, 522, 656, 906, 1107, 1297, 1465, 1589, 1787, 1987],
    hand: [52, 266, 365, 589, 777, 1026, 1233, 1529, 1723, 1905, 2115],
    monster: [104, 217, 457, 713, 828, 963, 1172, 1407, 1654, 1847, 2051],
  }],
}
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const limit = (v, l, h) => Math.min(h, Math.max(l, v))
export function dodgeCourse(id, data) {
  const [title, end, marks] = courses[id]
  const route = data.route.slice(0, end + 1).map((p, i) => ({
    ...p,
    kind: i === 0 ? 'start' : i === end ? 'end' : ['launch', 'land'].includes(p.kind) ? p.kind : 'path',
  }))
  const waves = Object.entries(marks)
    .flatMap(([type, xs]) => xs.map((metres) => ({ metres, type })))
    .sort((a, b) => a.metres - b.metres)
  const map = { ...routeSection(data, route), obstacles: [], dodge: { waves } }
  const campaign = {
    title,
    minutes: waves.length + ' 波袭击',
    reward: '闪避',
    intro: '躲过至少 3 次袭击，跑到终点。急转会摔倒，松开方向可稳住。',
  }
  return { map, campaign }
}

export class Ride {
  constructor(run) {
    this.run = run
    this.waves = run.map.dodge?.waves || []
    this.count = 0
    this.avoided = 0
    this.hits = 0
    this.spills = 0
    this.best = this.streak = this.lastPoint = 0
    if (run.map.region) this.restore()
    this.clear()
  }
  restore(data) {
    const r = this.run
    this.seed =
      (r.map.race?.seed ?? data?.seed ?? r.options.variant ?? Math.floor(Math.random() * 4294967296)) >>> 0
    this.pace = paceOf(r.map.race?.pace ?? data?.pace ?? r.options.pace)
    this.waves = patrols(r.trip, r.map.region, this.seed, this.pace)
    for (const key of ['count', 'avoided', 'hits', 'spills', 'best', 'streak', 'lastPoint']) {
      this[key] = Number.isSafeInteger(data?.[key]) ? Math.max(0, data[key]) : 0
    }
    this.byType = { ...data?.byType }
  }
  snapshot() {
    const { seed, pace, count, avoided, hits, spills, best, streak, lastPoint, byType } = this
    return {
      seed,
      pace,
      count,
      avoided,
      hits,
      spills,
      best,
      streak,
      lastPoint: this.active ? Math.max(0, lastPoint - 1) : lastPoint,
      byType: { ...byType },
    }
  }
  clear() {
    this.strain = 0
    this.lean = 0
    this.rate = 0
    this.side = 1
    this.down = null
    this.attack = null
    this.cool = 0
    this.lastAirTurn = 0
    this.grace = 0
  }
  get passed() {
    return this.count >= this.waves.length && this.avoided >= 3
  }
  get active() {
    return this.attack && !this.attack.resolved
  }
  tip(reason) {
    const r = this.run
    if (this.down || r.fall || r.flight) return
    this.streak = 0
    if (reason === 'balance') this.spills++
    else this.hits++
    this.down = { age: 0, side: this.side, reason }
    r.cancelJump()
    this.strain = 1
    r.spin = r.vx = r.vy = r.vz = r.bank = r.speed = r.pending = 0
    r.air = r.bounce = false
    r.y = r.land?.y ?? r.lastFloor
    if (reason === 'balance') this.attack = null
    r.vitals?.damage(r, reason)
    r.emit('spill', reason)
  }
  // During the knockdown the terrain and camera stay fixed. Animation is tied
  // to physics time, so pausing or opening the route map freezes the fall.
  recover(dt) {
    const d = this.down
    if (!d) return false
    d.age += dt
    if (this.attack) this.attack.time += dt
    if (d.age > 1.65) {
      this.clear()
      this.cool = 1
      this.run.emit('steady')
    }
    return true
  }
  // Angular impulse depends on the actual change of heading while carrying
  // momentum. A straight sprint and a gradual bend do not accumulate tilt.
  steer(dt, turn, oldSpeed, wasAir, braking) {
    const r = this.run
    const momentum = limit(oldSpeed / 13, 0, 1.32)
    const force = Math.max(0, Math.abs(turn) - 0.35) * Math.sign(turn) * momentum
    const factor = r.options.food === 'seed' ? 22 : 16
    const change = force * (1 - Math.exp(-dt * factor))
    if (wasAir) this.lastAirTurn += change
    const land = !r.air && wasAir
    let impulse = change * (r.air ? 0.11 : r.spin ? 0.35 : 1)
    if (land) {
      impulse += this.lastAirTurn * 0.78
      this.lastAirTurn = 0
    }
    const resistance = r.options.food === 'cheese' ? 1.02 : r.options.food === 'pancake' ? 0.96 : 1.08
    const sensitivity = r.map.region ? paces[this.pace][3] : 1
    const gain =
      Math.abs(impulse) * 0.56 * resistance * sensitivity * (r.options.bird === 'cockatoo' ? 0.64 : 1)
    // In a full-speed reversal velocity crosses zero briefly. Only a real
    // brake should rescue a critical lean during that crossing.
    const recovery =
      braking || (r.speed < 3.6 && !(r.map.region && this.grace)) ? 1.13 : r.spin ? 0.55 : 0.135
    const prev = this.strain
    this.strain = limit(this.strain + gain - recovery * dt, 0, 1)
    if (Math.abs(impulse) > 0.003) this.side = Math.sign(impulse)
    // Damped roll with an increasingly unstable centre of mass near the edge.
    const target = this.side * this.strain ** 2 * 0.61
    this.rate += impulse * 3.4 + ((target - this.lean) * 62 - this.rate * 9) * dt
    this.lean = limit(this.lean + this.rate * dt, -0.84, 0.84)
    if (prev < 0.69 && this.strain >= 0.69) r.emit('wobble')
    // A visible warning always leaves a chance to release the stick or brake.
    if (this.strain >= 0.999 && !this.grace) this.grace = 0.46
    if (this.grace > 0) {
      if (this.strain < 0.82 || (braking && this.strain < 0.94)) {
        this.grace = 0
        r.emit('savedTilt')
      } else if (!r.air && r.land) {
        this.grace -= dt
        if (this.grace <= 0) this.tip('balance')
      }
    }
  }
  start(type) {
    const r = this.run
    const angle = r.speed > 1.5 ? Math.atan2(r.vx, -r.vz) : r.trip.heading
    const style = foes[type][1]
    const duration =
      (this.count < 3 ? 2.05 : 1.72) +
      (r.options.bird === 'grey' ? 0.45 : 0) +
      (r.map.region ? paces[this.pace][2] : 0)
    const a = (this.attack = {
      type,
      style,
      ox: r.x,
      oz: r.z,
      x: r.x,
      z: r.z,
      y: r.y,
      ux: Math.sin(angle),
      uz: -Math.cos(angle),
      duration,
      time: 0,
      radius:
        (style === 'hand' ? 3.55 : style === 'eagle' ? 2.48 : 2.04) * (r.options.bird === 'budgie' ? 0.7 : 1),
      locked: false,
      resolved: false,
    })
    this.track(a)
    r.emit('warning', type)
  }
  track(a) {
    const r = this.run,
      left = a.duration - a.time
    if (a.style === 'hand') {
      // The hand leads the current velocity, then visibly stops tracking.
      // Cutting speed, accelerating or a sidestep after lock will all work.
      if (a.locked) return
      const lead = Math.min(1.04, left)
      a.x = r.x + r.vx * lead
      a.z = r.z + r.vz * lead
      if (left <= 1.04) {
        a.locked = true
        r.emit('lock')
      }
    } else {
      const along = (r.x - a.ox) * a.ux + (r.z - a.oz) * a.uz
      a.x = a.ox + a.ux * along
      a.z = a.oz + a.uz * along
    }
    a.y = r.land?.y ?? r.lastFloor
  }
  strike(a) {
    const r = this.run
    const clear =
      a.style === 'eagle' ? !!r.spin : a.style === 'monster' ? r.y - (r.land?.y ?? r.lastFloor) > 0.91 : false
    const safe = clear || distance(r, a) > a.radius
    this.count++
    a.resolved = true
    a.hit = !safe
    if (safe) {
      this.avoided++
      this.best = Math.max(this.best, ++this.streak)
      if (r.map.dodge) {
        r.feathers.add(Math.min(2, this.avoided - 1))
        r.trip.delivered = this.avoided
      } else if (this.byType) this.byType[a.type] = (this.byType[a.type] || 0) + 1
      this.strain = Math.max(0, this.strain - 0.14)
      r.emit('evade', a.type)
    } else if (r.mischief?.block(r)) {
      // Absorbing damage grants no dodge credit.
      a.hit = false
      this.streak = 0
    } else {
      this.tip(a.type)
    }
  }
  step(dt) {
    const r = this.run
    if (!this.waves.length || this.down || r.flight || r.fall || r.done) return
    this.cool = Math.max(0, this.cool - dt)
    const a = this.attack
    if (!a) {
      if (this.cool > 0 || !r.started || r.air || r.launchPad) return
      if (r.map.region) {
        const q = r.trip
        if (
          this.lastPoint >= q.next ||
          r.speed < 2 ||
          r.recovery ||
          q.boost ||
          r.spin ||
          q.action ||
          r.nearby
        )
          return
        const wave = this.waves.find((w) => w.i === q.next)
        if (!wave || q.covered < wave.metres) return
        const obstacle = ['duck', 'wind'].includes(q.goal.kind) || (r.map.trees && q.goal.kind === 'jump')
        const warning =
          (this.count < 3 ? 2.05 : 1.72) + (r.options.bird === 'grey' ? 0.45 : 0) + paces[this.pace][2]
        const clear = obstacle ? (warning + 0.75) * r.speed + 6 : r.speed * 2.15 + 2
        if (distance(q.goal, r) < Math.max(24, clear)) return
        this.lastPoint = q.next
        this.start(wave.type)
        return
      }
      if (this.passed) return
      const wave = this.waves[this.count]
      if (wave && r.trip.covered < wave.metres) return
      this.start(wave?.type || this.waves[this.count % this.waves.length].type)
      return
    }
    a.time += dt
    if (!a.resolved) {
      this.track(a)
      if (a.time >= a.duration) this.strike(a)
    } else if (a.time > a.duration + 0.84) {
      this.attack = null
      this.cool = 0.72
    }
  }
}
