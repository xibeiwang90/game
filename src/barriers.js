// Local +X is the approach direction. The mesh is stretched only along +Z.
// A tucked rider is 2.77 m high. Keep the bar just above the folded pose.
export const clearance = 2.9
export const doorLead = 1.4
export const doors = {
  duck: { post: 2.86, radius: 0.16, beam: clearance + 0.22 },
  wind: { post: 2.83, radius: 0.31, beam: 3.41, gear: clearance + 1.23 },
}
const radius = 0.64
const arches = {
  island: { span: 4.08, spring: 3.16, thickness: 0.67 },
  standard: { span: 4.18, spring: 3.15, thickness: 0.61 },
}

// Put the checkpoint beyond the gate so a restored game never starts under
// the bar. Approach direction matters on bends and at the start of a trial.
export function routeDoor(map, i) {
  const p = map.route[i]
  if (!i || !doors[p.kind] || map.trees) return
  const previous = map.route[i - 1]
  const face = Math.atan2(previous.x - p.x, previous.z - p.z)
  return {
    x: p.x + doorLead * Math.sin(face),
    z: p.z + doorLead * Math.cos(face),
    y: p.y,
    face,
    angle: face + Math.PI / 2,
    scale: 1,
    kind: 'gate',
    door: p.kind,
  }
}

export function barriersOf(map) {
  // Forest branches have individual 3D capsules in timber-collision.js.
  const list = map.obstacles.filter((o) => !o.forest)
  if (map.route) {
    for (let i = 1; i < map.route.length; i++) {
      const door = routeDoor(map, i)
      if (door) list.push(door)
    }
  }
  if (!map.open) {
    // The trial portal faces the final approach, just as in view.js.
    const p = map.race && map.route.at(-2)
    const yaw = p ? Math.atan2(p.x - map.exit.x, p.z - map.exit.z) : 0
    const arch = map.region === 'island' || map.bridgeStyle === 'timber' ? arches.island : arches.standard
    list.push({ ...map.exit, kind: 'finish', scale: 1, angle: yaw + Math.PI / 2, arch })
  }
  return list
}

export function posts(o) {
  const post = (z, r, h) => ({
    x: o.x + z * Math.sin(o.angle),
    z: o.z + z * Math.cos(o.angle),
    y: o.y,
    r: r + radius,
    h,
  })
  if (o.arch) return [-o.arch.span, o.arch.span].map((z) => post(z, 0.85, 3.42))
  if (o.kind !== 'gate') return []
  if (o.door) {
    const d = doors[o.door]
    return [-d.post, d.post].map((z) => post(z, d.radius, d.beam + 0.22))
  }
  return [o.toy ? post(-1.55 * o.scale, 0.54, 3.55) : post(-1.61 * o.scale, 0.53, 3.82)]
}

export function obstacleDistance(pos, o) {
  const dx = pos.x - o.x,
    dz = pos.z - o.z
  const side = dx * Math.sin(o.angle) + dz * Math.cos(o.angle)
  const along = dx * Math.cos(o.angle) - dz * Math.sin(o.angle)
  const span = o.arch?.span ?? doors[o.door]?.post ?? (o.kind === 'log' ? (o.toy ? 1.36 : 1.43) : null)
  const min = -(span ?? (o.toy ? 1.83 : 1.86)) * o.scale - radius
  const max = (span ?? (o.toy ? 1.133 : 0.72)) * o.scale + radius
  return { along, side, min, max, over: side > min && side < max }
}

// Test the actual opening so a valid off-centre roll also counts. The goal
// point itself remains valid when resuming a challenge at its checkpoint.
export function throughDoor(r, i) {
  const o = routeDoor(r.map, i)
  const { along, side } = obstacleDistance(r, o)
  const d = doors[o.door]
  return along > 0.16 && along <= doorLead + 0.05 && Math.abs(side) < d.post - d.radius - radius
}

// Used for both lateral impacts and descending onto the top face in flight.
export function barrierAt(pos, o) {
  if (Math.abs(pos.x - o.x) > 6 || Math.abs(pos.z - o.z) > 6) return
  const at = obstacleDistance(pos, o)
  if (!at.over) return
  const gear = o.door === 'wind' && Math.abs(at.side) < 1.23 + radius
  let low = 0,
    high,
    width
  if (o.arch) {
    const { span, spring, thickness } = o.arch
    // Inner and outer edges of the curved arch at the rider's lateral position.
    const outer = Math.max(0, Math.abs(at.side) - radius)
    const inner = Math.abs(at.side) + radius
    low = spring + Math.sqrt(Math.max(0, (span - thickness) ** 2 - inner ** 2))
    high = spring + Math.sqrt(Math.max(0, (span + thickness) ** 2 - outer ** 2))
    width = thickness
  } else if (o.kind === 'log') {
    high = o.train ? 1.37 : o.toy ? 0.91 : 1.05
    width = o.train ? 0.59 : o.toy ? 0.77 : 0.52
  } else if (o.door) {
    low = gear ? clearance : doors[o.door].beam - 0.22
    high = gear ? doors.wind.gear + 1.23 : doors[o.door].beam + 0.22
    width = gear ? 0.32 : 0.22
  } else {
    low = clearance
    high = o.toy ? 3.85 : 3.65
    width = o.toy ? 0.39 : 0.37
  }
  const front = width + radius - Math.abs(at.along)
  if (front <= 0) return
  const left = at.side - at.min,
    right = at.max - at.side
  const across = Math.min(left, right)
  const sign = Math.sign(at.along) || 1,
    lateral = left < right ? -1 : 1
  // Round the contact at the end cap, preserving the tangential velocity.
  const dx = Math.max(0, radius - front),
    dz = Math.max(0, radius - across)
  const length = Math.hypot(dx, dz)
  if (length >= radius) return
  const nx = sign * (length ? dx / length : front <= across ? 1 : 0)
  const nz = lateral * (length ? dz / length : across < front ? 1 : 0)
  return {
    depth: length ? radius - length : Math.min(front, across),
    low: o.y + low,
    high: o.y + high,
    nx: nx * Math.cos(o.angle) + nz * Math.sin(o.angle),
    nz: nz * Math.cos(o.angle) - nx * Math.sin(o.angle),
  }
}

export function resolveBars(r, bottom, height, top = r.y + height, previousTop = top) {
  for (const o of r.barriers) {
    const hit = barrierAt(r, o)
    if (!hit || bottom >= hit.high || top <= hit.low) continue
    if (previousTop <= hit.low) return 'solid'
    // Landing onto a bar or unfolding inside it should never teleport the
    // rider onto the opposite side. Stop or slide on ordinary approaches.
    if (r.y >= hit.high || (o.kind === 'gate' && r.spin > 0.85 && hit.depth > 0.12)) return 'solid'
    const { nx, nz, depth } = hit
    const into = -(r.vx * nx + r.vz * nz)
    // Short courses teach the roll from a stationary position. At cruising
    // speed their practice gates stop the rider; sprinting into one hurts.
    if (!r.impactGrace && (r.map.open ? into > 5 : r.vitals && into > 8.05))
      return r.vitals && o.kind !== 'finish' ? o.kind : 'solid'
    r.x += nx * depth
    r.z += nz * depth
    if (into > 0) {
      r.vx += into * nx
      r.vz += into * nz
    }
    r.blocked = o.kind
  }
}
