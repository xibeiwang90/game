// Free flight runs at the same simulation rate as the seed, independently of rendering.
// The origin stays at the bottom of the mounted character. The bird's breast is 2.29 m higher.
import { hoops, alongHoop, hitRing, WIND } from './ring-collision.js'
import { LAUNCH_COST, spendStamina, stranded } from './endurance.js'
import { barrierAt } from './barriers.js'
import { crashCheck } from './timber-collision.js'

const clamp = (x, min, max) => Math.min(max, Math.max(min, x))
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const approach = (x, target, limit) => x + clamp(target - x, -limit, limit)
export const chest = 2.29

export function supportsFlight(map) {
  return !map.race && !map.dodge && !!(map.open || map.region)
}

export function flightControl(r) {
  if (!supportsFlight(r.map)) return false
  if (r.done || r.crash || r.fall || r.flight || r.recovery > 0 || r.ride?.down || r.spin || r.ride?.active)
    return false
  if (r.wing) return true
  // On a journey, finish a jump or a transfer before taking off again.
  if (r.map.open) return !!r.land || (r.air && r.coyote > 0)
  return !!r.land && !r.air
}

export function canSoar(r) {
  return flightControl(r) && (r.wing ? !r.wing.exhausted : r.stamina >= LAUNCH_COST)
}

export function toggleWings(r) {
  if (!flightControl(r)) return
  if (!canSoar(r)) {
    r.emit(r.wing ? 'glide' : 'tired')
    return
  }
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
  // The first wind gate sits above even a fully charged jump so the
  // opening encounter is safe on foot. Launch from its pad at gate height.
  const launch = r.map.open && r.focus === 0 && r.map.rings.length > 0 && gap(r, r.map.exit) < 5
  r.cancelJump()
  r.wing = {
    age: 0,
    landing: false,
    lift: launch ? r.map.rings[0].y - chest : floor + (r.map.open ? 5.8 : 3.9),
    launch,
    runningLaunch: launch && (r.speed > 2 || gap(r, r.map.exit) > 1),
    trim: null,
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
  if (r.wing && !r.wing.exhausted) {
    r.wing.trim = target.y - chest
    r.wing.lift = 0
    r.wing.landing = false
  }
}

export function visitRing(r) {
  if (!r.wing) return
  const gates = hoops(r.map).wind
  for (const [i, p] of r.map.rings.entries()) {
    if (r.rings.has(i) || Math.abs(p.x - r.x) > 3.8 || Math.abs(p.z - r.z) > 3.8) continue
    const h = gates[i]
    const here = alongHoop(h, r.x, r.z)
    const before = alongHoop(h, r.wing.ox, r.wing.oz)
    // Assisted approach eases to rest asymptotically at the plane.
    if (!r.speed || (Math.abs(here) > 0.085 && before * here > 0)) continue
    const across = (r.x - p.x) * h.nz - (r.z - p.z) * h.nx
    if (Math.hypot(across, r.y + chest - p.y) > h.radius - h.tube) continue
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
  // An overhead lintel must not hide a lower tabletop in the same column.
  const below = (top) => {
    if (top <= r.y + 0.001 && top > h) h = top
  }
  for (const s of r.solids) {
    if ((x - s.x) ** 2 + (z - s.z) ** 2 < s.r * s.r) below((s.y ?? 0) + (s.h ?? 100))
  }
  for (const b of r.boxes)
    if (Math.abs(x - b.x) < b.w / 2 + 0.54 && Math.abs(z - b.z) < b.d / 2 + 0.54)
      below((b.y ?? 0) + (b.h ?? 100))
  for (const o of r.barriers) {
    const hit = barrierAt({ x, z }, o)
    if (hit) below(hit.high)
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
  w.ox = ox
  w.oz = oz
  w.age += dt
  spendStamina(r, dt)
  const ix = input.x || 0,
    iz = input.z || 0
  const cruise = (input.limit ?? 8) * (m.open ? (b === 'hyacinth' ? 2.32 : 1.95) : 1.16)
  // A running take-off can reach the lower rim before gaining altitude.
  // Ease into a sprint only during the starter gate's assisted climb.
  const climbing =
    w.runningLaunch &&
    r.focus === 0 &&
    !input.ascend &&
    !input.descend &&
    (w.lift || w.trim !== null) &&
    r.y < m.rings[0].y - WIND.radius - 0.8
  const speed = w.exhausted ? Math.min(cruise, 15.6) : climbing ? Math.min(cruise, 21) : cruise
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
  if (axis && !w.exhausted) {
    w.lift = 0
    w.trim = null
    if (axis > 0) w.landing = false
  }
  if (w.lift && r.y >= w.lift - 0.08) w.lift = 0
  const aim = w.trim ?? (w.lift || null)
  const up = (w.launch && r.focus === 0 && aim !== null) || b === 'eclectus' ? 13 : 9.5
  const down = b === 'galah' ? 13 : 9
  const vertical =
    w.exhausted && axis >= 0
      ? -5.4
      : w.landing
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
  // Below the 10.86 m lintels, leave room for the 3.4 m rider and a 0.6 m
  // step down across a railway gap. Ease down gently as the floor changes.
  const limitY =
    m.region === 'home'
      ? Math.max((r.land?.y ?? r.lastFloor) + 6.8, oy - down * dt)
      : m.ceiling - chest - 1.2
  let y = Math.min(r.y + dt * r.vy, limitY)
  if (y <= oy && r.vy > 0) r.vy = 0
  // Automatic take-off below a frame may hover against its underside, but
  // must not lift the bird through the rim or punish a hands-off ascent.
  if (w.lift && y > oy && hitRing(r, ox, y, oz)) {
    y = oy
    w.lift = r.vy = 0
  }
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
  if (land && land.y > Math.max(oy, y) + 0.5) {
    x = ox
    z = oz
    r.vx = r.vz = 0
    land = ground(x, z, m)
  }
  // If we descended onto a roof, stop over it until the rider flies clear.
  // Resolve vertically before horizontal tests to avoid sliding through walls.
  let blocked = false
  if (y < oy) {
    const roof = ceilingOfProp(r, ox, oz)
    if (oy >= roof - 0.001 && y < roof) {
      y = roof
      r.vy = 0
      blocked = true
      if (w.landing && !w.exhausted) {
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
    blocked = true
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
  r.trip?.step(dt)
  r.collect()
  stranded(r, dt, blocked)
}
