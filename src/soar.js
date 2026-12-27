// Free flight runs at the same simulation rate as the seed, independently of rendering.
// The origin stays at the bottom of the mounted character. The bird's breast is 2.29 m higher.
import { crashCheck } from './timber-collision.js'

const clamp = (x, min, max) => Math.min(max, Math.max(min, x))
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const approach = (x, target, limit) => x + clamp(target - x, -limit, limit)
export const chest = 2.29

export function canSoar(r) {
  if (r.done || r.crash || r.fall || r.flight || r.recovery > 0 || r.ride?.down || r.spin || r.ride?.active)
    return false
  if (r.wing) return true
  if (!r.land && !(r.air && r.coyote > 0)) return false
  if (r.map.open) return true
  // A short flight is also an alternative to jumping at marked long-route crossings.
  const q = r.trip
  return !!r.map.region && !r.map.race && q?.goal.kind === 'jump' && gap(r, q.goal) < 34 && !r.air
}

export function toggleWings(r) {
  if (!canSoar(r)) return
  if (r.wing) {
    if (!r.land && !r.wing.landing) {
      r.emit('water')
      return
    }
    r.wing.landing = !r.wing.landing
    r.wing.trim = null
    r.wing.lift = 0
    return
  }
  const floor = r.land?.y ?? r.lastFloor
  r.cancelJump()
  r.wing = {
    age: 0,
    landing: false,
    lift: floor + (r.map.open ? 5.8 : 3.9),
    trim: null,
    base: floor,
    point: r.trip?.next,
  }
  r.bounce = false
  r.started = r.air = true
  r.coyote = r.pending = r.stomp = r.bank = 0
  r.vy = Math.max(r.vy, 6.4)
  r.ride?.clear()
  r.emit('takeoff')
}

export function pointAtRing(r, look) {
  const target = r.map.rings[r.focus]
  if (!target) return
  if (gap(r, target) > 0.5) look.align(Math.atan2(target.x - r.x, r.z - target.z))
  if (r.wing) {
    r.wing.trim = target.y - chest
    r.wing.lift = 0
    r.wing.landing = false
  }
}

export function visitRing(r) {
  if (!r.wing) return
  for (const [i, p] of r.map.rings.entries()) {
    if (r.rings.has(i) || Math.abs(p.x - r.x) > 3.8 || Math.abs(p.z - r.z) > 3.8) continue
    if (Math.hypot(r.x - p.x, r.y + chest - p.y, r.z - p.z) > 3.65) continue
    r.rings.add(i)
    if (i === r.focus) {
      r.wing.trim = null
      for (let k = 1; k <= r.map.rings.length; k++) {
        const at = (i + k) % r.map.rings.length
        if (!r.rings.has(at)) {
          r.focus = at
          break
        }
      }
      if (r.rings.size === r.map.rings.length) r.focus = -1
    }
    r.emit('ring', p)
    break
  }
}

function ceilingOfProp(r, x, z) {
  let h = -Infinity
  for (const s of r.solids) {
    if ((x - s.x) ** 2 + (z - s.z) ** 2 < s.r * s.r) h = Math.max(h, (s.y ?? 0) + (s.h ?? 100))
  }
  for (const b of r.boxes)
    if (Math.abs(x - b.x) < b.w / 2 + 0.54 && Math.abs(z - b.z) < b.d / 2 + 0.54)
      h = Math.max(h, (b.y ?? 0) + (b.h ?? 100))
  for (const o of r.map.obstacles) {
    if (o.forest || Math.abs(x - o.x) > 5 || Math.abs(z - o.z) > 5) continue
    const dx = x - o.x,
      dz = z - o.z,
      side = dx * Math.sin(o.angle) + dz * Math.cos(o.angle)
    if (
      Math.abs(dx * Math.cos(o.angle) - dz * Math.sin(o.angle)) < 0.94 &&
      side > -(o.kind === 'log' ? 1.4 : 1.72) * o.scale - 0.41 &&
      side < (o.kind === 'log' ? 1.4 : 0.72) * o.scale + 0.41
    )
      h = Math.max(h, o.y + (o.kind === 'log' ? 1.32 : 4.48))
  }
  return h
}

function landOnSeed(r, land) {
  r.wing = null
  r.air = false
  r.y = r.lastFloor = land.y
  r.stomp = 1
  r.vy = r.hopTime = r.coyote = r.pending = 0
  r.bank *= 0.3
  r.save(land)
  r.emit('perch')
}

export function fly(r, dt, input, ground) {
  const w = r.wing,
    m = r.map,
    b = r.options.bird
  const ox = r.x,
    oy = r.y,
    oz = r.z
  w.age += dt
  const ix = input.x || 0,
    iz = input.z || 0
  const speed = (input.limit ?? 8) * (m.open ? (b === 'hyacinth' ? 2.32 : 1.95) : 1.16)
  const turn = b === 'lorikeet' ? 13 : b === 'cockatiel' ? 10 : 7
  const moving = Math.hypot(ix, iz) > 0.05
  const goal = moving ? Math.atan2(ix, -iz) : r.heading
  const angle = Math.atan2(Math.sin(goal - r.heading), Math.cos(goal - r.heading))
  r.heading += angle * (1 - Math.exp(-dt * turn))
  const accel = dt * (b === 'lorikeet' ? 78 : b === 'cockatiel' ? 62 : 49)
  const rate = Math.min(1, accel / Math.max(0.001, Math.hypot(ix * speed - r.vx, iz * speed - r.vz)))
  r.vx += (ix * speed - r.vx) * rate
  r.vz += (iz * speed - r.vz) * rate
  r.bank = approach(r.bank, clamp(angle * 0.65 + (input.side || 0) * 0.18, -0.68, 0.68), dt * 3)
  const axis = (input.ascend ? 1 : 0) - (input.descend ? 1 : 0)
  if (axis) {
    w.lift = 0
    w.trim = null
    if (axis > 0) w.landing = false
  }
  if (!m.open && (r.trip.next !== w.point || w.age > 4.8)) w.landing = true
  if (w.lift && r.y >= w.lift - 0.08) w.lift = 0
  const aim = w.trim ?? (w.lift || null)
  const up = b === 'eclectus' ? 13 : 9.5
  const down = b === 'galah' ? 13 : 9
  const vertical = w.landing
    ? -down
    : axis
      ? axis > 0
        ? up
        : -down
      : aim === null
        ? 0
        : clamp((aim - r.y) * 5, -down, up)
  const reversing = r.vy * vertical < 0
  r.vy = approach(r.vy, vertical, dt * (b === 'galah' ? 55 : 42) * (reversing ? 2 : 1))
  let y = Math.min(r.y + dt * r.vy, m.open ? m.ceiling - chest - 1.2 : w.base + 5.5)
  if (y <= oy && r.vy > 0) r.vy = 0
  let x = r.x + r.vx * dt,
    z = r.z + r.vz * dt
  if (m.bounds) {
    const { left, right, near, far } = m.bounds
    if (x < left || x > right) {
      x = clamp(x, left, right)
      r.vx = 0
    }
    if (z < near || z > far) {
      z = clamp(z, near, far)
      r.vz = 0
    }
  }
  // Stop at cliffs until the player climbs above their lip. Let them
  // turn and fly away, including when they were descending at impact.
  let land = ground(x, z, m)
  if (land && land.y > Math.max(oy, y) + 0.34) {
    x = ox
    z = oz
    r.vx = r.vz = 0
    land = ground(x, z, m)
  }
  // If we descended onto a roof, stop over it until the rider flies clear.
  // Resolve vertically before horizontal tests to avoid sliding through walls.
  if (y < oy) {
    const roof = ceilingOfProp(r, ox, oz)
    if (oy >= roof - 0.001 && y < roof) {
      y = roof
      r.vy = 0
      if (w.landing) {
        r.emit('roof')
        w.landing = false
      }
    }
  }
  r.x = x
  r.z = z
  r.y = y
  if (r.collide(dt, ox, oy, oz)) return
  r.speed = Math.hypot(r.vx, r.vz)
  land = r.land = ground(r.x, r.z, m)
  if (land) r.lastFloor = land.y

  if (!land && r.y < (m.waterline ?? 0) + 0.2) {
    r.y = (m.waterline ?? 0) + 0.2
    r.vy = Math.max(0, r.vy)
  }
  if (land && r.y < land.y) {
    r.y = land.y
    r.vy = Math.max(0, r.vy)
  }
  if (w.trim !== null && Math.abs(r.y - w.trim) < 0.03) w.trim = null
  if (crashCheck(r, ground, ox, oy, oz)) return
  if (land && r.y <= land.y + 0.012 && r.vy <= 0 && w.age > 0.14 && (w.landing || axis < 0)) {
    // crashCheck already tested the full upright body at this exact position.
    // A second, wider clearance check would strand the bird over a cleared log.
    landOnSeed(r, land)
  }
  if (!m.open && w.age > 6.6 && r.wing) {
    r.wing = null
    r.air = true
    r.vy = Math.min(0, r.vy)
  }
  r.trip?.step(dt)
  r.collect()
}
