import { propAt } from './prop-impact.js'
import { barrierAt } from './barriers.js'
import { hitWood } from './timber-collision.js'

export const STAR_CAP = 4
export const START_STARS = 3
export const RECOVERY = 2.6
export const KNOCKOUT = 1.35

// Place supplies in clear patches alongside the existing seed trail. A stable
// ID tied to the trail, not array order, keeps collected stars gone on resume.
function supplies(r, ground) {
  const { map } = r
  const items = []
  const spacing = map.open ? 58 : map.region ? 54 : 18
  function tryPlace(x, z, id) {
    if (items.some((p) => (x - p.x) ** 2 + (z - p.z) ** 2 < spacing ** 2)) return false
    if (x * x + (z - 2.8) ** 2 < 36) return false
    const land = ground(x, z, map)
    if (!land || land.bridge) return false
    const { y } = land
    if (propAt(r, x, y, z, 0.5) || hitWood(r.wood, x, y, z, 3.6, 0.35)) return false
    if (r.barriers.some((o) => barrierAt({ x, z }, o))) return false
    if (r.pads.some((p) => Math.hypot(p.at.x - x, p.at.z - z) < 3.6)) return false
    if (map.seeds.some((p) => (x - p.x) ** 2 + (z - p.z) ** 2 < 1.85 && Math.abs(y + 1.5 - p.y) < 1.65))
      return false
    items.push({ x, y: y + 1.5, z, id })
    return true
  }
  // First supply teaches the fourth slot before the first encounter.
  if (map.open || map.region) {
    for (const z of [-8, -9.5, -11, -7, -5]) if (tryPlace(0, z, -1)) break
  }
  for (const p of map.seeds) {
    for (const [dx, dz] of [
      [1.8, 0],
      [-1.8, 0],
      [0, -1.8],
      [0, 1.8],
    ]) {
      if (tryPlace(p.x + dx, p.z + dz, p.id)) break
    }
  }
  return items
}

export class Vitals {
  constructor(run, ground) {
    this.stars = START_STARS
    this.items = supplies(run, ground)
    this.taken = new Set()
    this.cause = ''
    this.hurtTime = Infinity
    this.deadAge = this.grace = 0
  }
  get out() {
    return this.stars === 0
  }
  get saved() {
    return { stars: this.stars, taken: [...this.taken] }
  }
  restore(data) {
    if (!data || !Number.isInteger(data.stars) || data.stars < 1 || data.stars > STAR_CAP) return
    this.stars = data.stars
    const known = new Set(this.items.map((p) => p.id))
    this.taken = new Set(Array.isArray(data.taken) ? data.taken.filter((id) => known.has(id)) : [])
  }
  step(dt) {
    if (this.out) {
      this.deadAge = Math.min(KNOCKOUT, this.deadAge + dt)
      return
    }
    this.hurtTime += dt
    this.grace = Math.max(0, this.grace - dt)
  }
  damage(run, cause) {
    if (run.done || this.out || this.grace > 0) return
    this.cause = cause
    this.hurtTime = 0
    this.grace = RECOVERY
    this.stars--
    if (this.out) {
      run.cancelJump()
      if (run.mischief) run.mischief.event = null
    }
    run.emit('hurt', { cause, stars: this.stars })
  }
  collect(run) {
    if (this.out || this.stars >= STAR_CAP || run.flight || run.crash || run.ride?.down || run.fall) return
    for (const p of this.items) {
      if (Math.abs(p.x - run.x) > 1.6 || Math.abs(p.y - run.y - 1.6) > 1.65 || this.taken.has(p.id)) continue
      if ((p.x - run.x) ** 2 + (p.z - run.z) ** 2 > 1.6 ** 2) continue
      this.taken.add(p.id)
      this.stars++
      run.emit('heal', { stars: this.stars, item: p })
      return
    }
  }
}
