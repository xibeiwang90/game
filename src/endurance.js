// Flight endurance belongs to this adventure, not to the profile wallet.
// Rates use simulation seconds, so menus and a paused tab never change it.
export const FULL = 100
export const LAUNCH_COST = 20 // minimum reserve, no separate takeoff fee
export const LOW = 25
export const SEED_BOOST = 25
export const DRAIN = 5
const WALK_GAIN = 10
const IDLE_GAIN = 3
const GRACE = 2.5
const epsilon = 1e-8

export function savedStamina(value) {
  return Number.isFinite(value) ? Math.min(FULL, Math.max(0, value)) : FULL
}

export function recoverStamina(r, dt) {
  if (r.stamina >= FULL || r.spin) return
  const gain = r.speed > 0.1 ? WALK_GAIN : IDLE_GAIN
  const next = r.stamina + gain * dt
  // A full two seconds of walking from empty must reach the launch threshold.
  if (next >= FULL - epsilon) r.stamina = FULL
  else r.stamina = Math.abs(next - LAUNCH_COST) < epsilon ? LAUNCH_COST : next
}

export function eatSeed(r) {
  if (r.stamina >= FULL) return
  r.seedGain = Math.min(FULL - r.stamina, SEED_BOOST)
  r.stamina += r.seedGain
  r.energized = 0.85
  // A low pass over a seed can save a glide before touchdown.
  if (r.wing?.exhausted) {
    r.wing.exhausted = false
    r.wing.landing = false
    r.wing.stalled = 0
    r.emit('refuel')
  }
}

export function spendStamina(r, dt) {
  const was = r.stamina
  const next = was - DRAIN * dt
  r.stamina = next < epsilon ? 0 : Math.abs(next - LOW) < epsilon ? LOW : next
  if (!r.stamina) {
    const w = r.wing
    w.landing = true
    w.lift = 0
    w.trim = null
    if (!w.exhausted) {
      w.exhausted = true
      r.vy = Math.min(0, r.vy)
      r.emit('glide')
    }
  } else if (was > LOW && r.stamina <= LOW) r.emit('lowEnergy')
}

// The ordinary flight floor over water and roofs prevents clipping. Once
// exhausted, allow a final steering window there, never infinite hovering.
export function stranded(r, dt, blocked) {
  const w = r.wing
  if (!w?.exhausted || !blocked) return
  if (!w.stalled) r.emit('seekLand')
  w.stalled = (w.stalled || 0) + dt
  if (w.stalled >= GRACE - epsilon) {
    r.respawn()
    r.emit('safeReturn')
  }
}
