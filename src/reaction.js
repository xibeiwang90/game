import { clamp, smooth, RADIUS } from './course.js'

const { sin, cos, PI } = Math
const ramp = (t, start, end) => smooth((t - start) / (end - start))
const pulse = (t, start, end) => sin(PI * clamp((t - start) / (end - start))) ** 2
function arc(t, start, end) {
  const u = clamp((t - start) / (end - start))
  return 4 * u * (1 - u)
}

// The hand and its passenger must reach the top and let go together.
export function lift(t) {
  return 1.66 * ramp(t, 0.11, 0.42) * (1 - ramp(t, 0.48, 0.89))
}

// Sample physics time, never frame count. During knockout the simulation is
// frozen and only deadAge advances. The final pose holds until the next run.
export function reaction(r, reduced = false) {
  const c = r.crash,
    down = r.ride?.down,
    life = r.vitals
  const out = life?.out,
    water = !!r.fall || (out && life.cause === 'fall')
  const flinch = life?.hurtTime < 0.52 && ['ants', 'mouse', 'hare', 'crab'].includes(life.cause)
  if (!out && !c && !down && !flinch && !water) return null
  const t = out ? life.deadAge : (c?.age ?? down?.age ?? (water ? r.fall : life.hurtTime))
  const strength = reduced ? 0.28 : 1
  const side = c?.side || down?.side || (life?.cause === 'crab' || life?.cause === 'hare' ? -1 : 1)
  if (!out && !c && !down && !water) {
    // A glancing blow should leave the rider in control of the next jump.
    const jolt = strength * pulse(t, 0, 0.26)
    const hop = strength * arc(t, 0.07, 0.4)
    const tuck = strength * pulse(t, 0.29, 0.52)
    return {
      weight: 0,
      lateral: 0,
      height: hop * 0.21,
      roll: side * (0.27 * jolt - 0.1 * tuck),
      pitch: 0.32 * jolt - 0.14 * tuck,
      yaw: 0,
      squeeze: 0.1 * (jolt + tuck),
      nod: 0.35 * jolt,
      shake: -side * 0.29 * hop,
      tail: -0.32 * hop,
      blink: jolt,
      wing: 0.7 * hop,
      asym: side * 0.14 * jolt,
      slide: 0,
      bounce: 0,
      tip: 0,
      focus: 0,
    }
  }

  const reason = c?.kind ?? down?.reason ?? life?.cause
  const grip = reason === 'hand' || reason === 'tentacle'
  const stumble = reason === 'balance'
  const low = reason === 'gate'
  const sideways = stumble || low || reason === 'rail' || reason === 'log'
  const release = grip ? 0.49 : 0
  const land = grip ? 0.91 : stumble ? 0.62 : 0.49
  const recover = down ? 1.65 : 1.45
  const stand = out || water ? 0 : ramp(t, recover - 0.62, recover - 0.14)
  const settle = ramp(t, release + (stumble ? 0.16 : 0.08), land) * (1 - stand)
  const loose = ramp(t, release, land - 0.05) * (1 - stand)
  // A spill leaves the last lean frozen in Ride until recovery clears it.
  // Do not blend that stale pose back into the remount.
  const weight = ramp(t, 0, 0.19)
  const lifted = grip ? lift(t) : 0
  const recoil = strength * pulse(t, 0, 0.28)
  const toss = strength * arc(t, release, land)
  const rebound = strength * arc(t, land, land + 0.19)
  const jump = out || water ? 0 : strength * arc(t, recover - 0.57, recover - 0.12)
  const squash = pulse(t, land - 0.09, land + 0.16)
  const catchStep = out || water ? 0 : pulse(t, recover - 0.21, recover)
  const flap = strength * pulse(t, 0, land + 0.18) * (0.69 + 0.3 * sin(t * (stumble ? 32 : 23)))
  const bow = out ? ramp(t, land - 0.08, land + 0.31) : 0
  const tilt = sideways && !reduced ? 1.04 : 0.46
  const shake = out ? 0 : strength * sin(22 * t) * pulse(t, land, recover - 0.32)
  // Keep the parrot visible above the waves while it folds its wings.
  const waterline = water ? ramp(t, 0, 0.4) * (1.1 + Math.max(0, -3.24 - r.y)) : 0
  const ground = r.land?.y ?? c?.end?.y ?? r.lastFloor ?? r.y
  const drop = out && !water && r.y > ground ? (ground - r.y) * ramp(t, 0, land) : 0
  const carry = lifted + waterline + drop
  return {
    weight,
    lateral: side * ((sideways ? 0.52 : 0.31) * loose + 0.09 * jump),
    height:
      carry -
      (tilt > 1 ? 1.03 : 1.1) * settle +
      (low || grip ? 0.07 : stumble ? 0.19 : 0.52) * toss +
      0.17 * rebound +
      0.46 * jump -
      0.09 * catchStep,
    roll: side * (tilt * settle + (sideways ? 0.36 : 0.14) * toss - 0.15 * jump),
    pitch: (low ? -0.53 : stumble ? -0.17 : 0.39) * toss - 0.16 * squash - 0.12 * bow - 0.18 * jump,
    yaw: side * (-0.45 * loose + 0.14 * shake - 1.54 * strength * bow),
    squeeze: 0.11 * recoil + 0.17 * squash + 0.11 * catchStep + 0.14 * bow,
    nod: 0.47 * recoil + 0.25 * settle + 0.37 * bow - 0.21 * jump,
    shake: side * (0.36 * shake - 0.34 * toss),
    tail: side * (0.44 * toss - 0.23 * settle + 0.33 * jump),
    blink: Math.max(recoil, squash, bow),
    wing: flap + 0.61 * jump + 0.12 * settle,
    asym: side * (0.34 * flap + 0.09 * settle),
    slide: -side * (1.14 * loose + 0.1 * rebound),
    bounce: carry + 0.26 * toss + 0.14 * rebound,
    tip: -side * 1.32 * loose,
    // Frame the fall, without following every flap, landing or head shake.
    focus: drop + waterline + 0.39 * lifted - 0.93 * settle,
  }
}

// Local +X is the beak, +Z is the right wing. The mount remains in world
// space, so the same pose also works at arbitrary headings on curved trails.
export function moveRider(r, p, { root, pivot, seed, feet, axis, roll }, wheel) {
  const rightX = cos(r.heading),
    rightZ = sin(r.heading)
  // Lethal crashes freeze physics at contact. Recoil a short way along
  // the safe retreat so the face and wings do not settle inside the wall.
  if (r.vitals?.out && r.crash?.end) {
    const dx = r.crash.end.x - r.x,
      dz = r.crash.end.z - r.z
    const k = ramp(r.vitals.deadAge, 0, 0.44) * Math.min(1, 1.4 / (Math.hypot(dx, dz) || 1))
    for (const model of [root, seed]) {
      model.position.x += k * dx
      model.position.z += k * dz
    }
  }
  root.position.x += rightX * p.lateral
  root.position.z += rightZ * p.lateral
  root.position.y += p.height
  root.rotation.x += p.roll
  root.rotation.y += p.yaw
  pivot.rotation.z += p.pitch
  pivot.scale.y *= 1 - p.squeeze
  pivot.scale.x *= 1 + 0.37 * p.squeeze
  pivot.scale.z *= 1 + 0.37 * p.squeeze
  feet.visible &&= p.weight < 0.05 && p.height < 0.05
  seed.position.x += rightX * p.slide
  seed.position.z += rightZ * p.slide
  seed.position.y += p.bounce
  if (wheel) {
    seed.rotation.x += p.tip
    seed.position.y -= 0.34 * (1 - cos(p.tip))
  } else if (p.slide) {
    axis.set(rightZ, 0, -rightX)
    seed.quaternion.premultiply(roll.setFromAxisAngle(axis, p.slide / RADIUS))
  }
}
