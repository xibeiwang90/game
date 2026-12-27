import { forestLimbs } from './limbs.js'
import { propAt } from './prop-impact.js'

// Cull distant groves before the 120 Hz narrow phase. Static geometry is
// shared across resets, without mutating the trees used by the renderer.
const indices = new WeakMap()
const cell = (n) => Math.floor(n / 8)
const key = (x, z) => x * 65536 + z
const unit = (n) => Math.min(1, Math.max(0, n))
const ease = (n) => unit(n) ** 2 * (3 - 2 * unit(n))
// The head stays exposed for the first and last frames of a roll.
export const rollFold = (spin) => ease(Math.min(spin / 0.13, (1 - spin) / 0.13))
const radius = 0.64
const reach = radius + 0.37
export function woodIndex(map) {
  if (!map.trees) return null
  if (indices.has(map)) return indices.get(map)
  const grid = new Map()
  function insert(o) {
    const r = o.r + reach
    const x0 = cell((o.x ?? Math.min(o.ax, o.bx)) - r),
      x1 = cell((o.x ?? Math.max(o.ax, o.bx)) + r)
    const z0 = cell((o.z ?? Math.min(o.az, o.bz)) - r),
      z1 = cell((o.z ?? Math.max(o.az, o.bz)) + r)
    for (let x = x0; x <= x1; x++)
      for (let z = z0; z <= z1; z++) {
        const k = key(x, z)
        if (!grid.has(k)) grid.set(k, [])
        grid.get(k).push(o)
      }
  }
  for (const o of map.trees) insert(o)
  for (const o of forestLimbs(map)) insert(o)
  indices.set(map, grid)
  return grid
}
// Distance between the rider's vertical axis and an arbitrary bough.
// Project on the horizontal plane first. When the closest point lies
// outside the rider's height interval, minimize from the nearer end.
function touches(o, x, z, lo, hi, r) {
  if (o.h != null) {
    const gap = Math.max(0, o.y - hi, lo - o.y - o.h)
    if (gap >= r) return false
    const w = o.r + Math.sqrt(r * r - gap * gap)
    return (x - o.x) ** 2 + (z - o.z) ** 2 < w * w
  }
  const w = o.r + r
  if (Math.min(o.ay, o.by) > hi + w || Math.max(o.ay, o.by) < lo - w) return false
  const dx = o.bx - o.ax,
    dy = o.by - o.ay,
    dz = o.bz - o.az
  const len = dx * dx + dz * dz
  const projection = (x - o.ax) * dx + (z - o.az) * dz
  let t = unit(projection / (len || 1))
  const h = o.ay + t * dy
  if (h < lo || h > hi) t = unit((projection + ((h < lo ? lo : hi) - o.ay) * dy) / (len + dy * dy || 1))
  const py = o.ay + dy * t
  return (x - o.ax - dx * t) ** 2 + (z - o.az - dz * t) ** 2 + Math.max(0, lo - py, py - hi) ** 2 < w * w
}
export function hitWood(grid, x, y, z, height = 3.4, pad = 0) {
  const shapes = grid?.get(key(cell(x), cell(z)))
  if (!shapes) return null
  for (const o of shapes) {
    if (touches(o, x, z, y + radius, y + height - radius, radius + pad)) return o
  }
  return null
}
function backtrack(r, ground, ox, oy, oz, kind) {
  const speed = Math.hypot(r.vx, r.vz)
  const vx = speed > 0.3 ? r.vx / speed : Math.sin(r.heading),
    vz = speed > 0.3 ? r.vz / speed : -Math.cos(r.heading)
  // Step back along the approach. The first choice leaves enough room
  // for a fresh jump or roll. Never place the rider on empty air.
  const angle = Math.atan2(vx, vz)
  for (const distance of [kind === 'trunk' ? 2.65 : 3.34, 1.5, 0.72, 0.28, 4.85]) {
    for (const offset of [0, 0.46, -0.46, 0.94, -0.94, 1.5, -1.5, Math.PI]) {
      const x = ox - distance * Math.sin(angle + offset),
        z = oz - distance * Math.cos(angle + offset)
      const land = ground(x, z, r.map)
      if (!land || Math.abs(land.y - r.lastFloor) > 2.4 || hitWood(r.wood, x, land.y, z, 3.64, 0.16)) continue
      if (propAt(r, x, land.y, z, 0.12)) continue
      let clear = true
      for (let i = 0.1; i < 1; i += 0.1) {
        const px = ox + (x - ox) * i,
          pz = oz + (z - oz) * i,
          py = retreatHeight(oy, land.y, i)
        if (hitWood(r.wood, px, py, pz) || propAt(r, px, py, pz)) {
          clear = false
          break
        }
      }
      if (clear) return { x, y: land.y, z }
    }
  }
  return r.lastSafe && !propAt(r, r.lastSafe.x, r.lastSafe.y, r.lastSafe.z) ? r.lastSafe : r.checkpoint
}

// Recoil past the tabletop or roof edge before falling to floor level.
function retreatHeight(from, to, progress) {
  return from + (to - from) * (from - to > 1 ? ease((progress - 0.86) / 0.14) : progress)
}

export function startCrash(r, ground, ox, oy, oz, kind) {
  const end = backtrack(r, ground, ox, oy, oz, kind)
  const side = Math.sign(r.bank) || 1
  r.crash = { kind, age: 0, tumble: 0, side, ox, oy, oz, end }
  r.cancelJump()
  if (r.ride) {
    r.ride.clear()
    r.ride.streak = 0
    r.ride.spills++
  }
  r.x = ox
  r.y = oy
  r.z = oz
  r.land = ground(ox, oz, r.map)
  r.wing = r.flight = r.loose = null
  r.air = r.bounce = false
  r.pending = r.spin = r.speed = r.vx = r.vy = r.vz = r.stomp = r.bank = r.coyote = 0
  r.emit('crash', kind)
  // No nearby shore: avoid sweeping the camera across the entire map.
  if (Math.hypot(end.x - ox, end.z - oz) > 5) r.respawn()
  return true
}

export function crashCheck(r, ground, ox, oy, oz) {
  if (!r.wood) return false
  const height = 3.4 - 0.63 * rollFold(r.spin)
  const distance = Math.hypot(r.x - ox, r.y - oy, r.z - oz)
  // Extra samples for fast landings, boosts and thin twigs.
  const n = Math.max(1, Math.ceil(distance / 0.12))
  for (let j = 1; j <= n; j++) {
    const t = j / n
    const contact = hitWood(r.wood, ox + (r.x - ox) * t, oy + (r.y - oy) * t, oz + (r.z - oz) * t, height)
    if (!contact) continue
    return startCrash(r, ground, ox, oy, oz, contact.kind || 'trunk')
  }
  if (
    !r.air &&
    r.land &&
    !r.spin &&
    (!r.lastSafe || (r.x - r.lastSafe.x) ** 2 + (r.z - r.lastSafe.z) ** 2 > 0.36) &&
    !hitWood(r.wood, r.x, r.y, r.z, 3.64, 0.29)
  )
    r.lastSafe = { x: r.x, y: r.y, z: r.z }
  return false
}

export function settle(r, ground, dt) {
  const c = r.crash
  if (!c) return false
  c.age += dt
  const t = c.age,
    back = 1 - (1 - unit(t / 0.61)) ** 2
  c.tumble = ease(t / 0.48) * (1 - ease((t - 0.79) / 0.46))
  r.x = c.ox + (c.end.x - c.ox) * back
  r.z = c.oz + (c.end.z - c.oz) * back
  r.land = ground(r.x, r.z, r.map)
  r.y = retreatHeight(c.oy, c.end.y, back)
  if (t >= 1.45) {
    r.crash = null
    r.lastFloor = r.y = c.end.y
    r.lastSafe = c.end
    r.hopTime = 0
    r.impactGrace = 0.72
    if (r.ride) r.ride.cool = 1.15
    r.emit('remount')
  }
  return true
}
