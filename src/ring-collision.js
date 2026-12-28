// The rendering and physics layers share the centreline, thickness and facing.
// A vertical hoop faces the route it belongs to, independent of the camera.
export const WIND = { radius: 3.68, tube: 0.175, seam: 3.47, seamTube: 0.058, wire: 3.98, wireTube: 0.033 }
export const JUMP = { height: 4.38, radius: 3.7, tube: 0.147 }
export const WINDOW_TUBE = 0.055
const cache = new WeakMap()
export function spokeCount(p) {
  return p.dive ? 12 : { home: 5, forest: 8, snow: 6, island: 8 }[p.world]
}

// Discrete ornaments protrude beyond the violet torus. Trace their spines
// individually so the spaces between leaves or stars stay open.
function ornaments(p) {
  const count = spokeCount(p)
  const reach = p.dive ? 1.04 : { home: 0.87, forest: 1, snow: 0.96, island: 0.65 }[p.world]
  const points = []
  for (let i = 0; i < count; i++) {
    const a = Math.PI / 2 + (i * 2 * Math.PI) / count
    for (let j = 0; j <= 3; j++) {
      const radius = j === 0 ? 0.2 : p.world === 'snow' ? 0.1 : 0.16
      const length = p.radius + ((reach - radius) * j) / 3
      const point = { x: length * Math.cos(a), y: length * Math.sin(a), radius }
      if (!p.dive && p.world === 'forest') {
        const bend = (length - p.radius * 1.16) * 0.45
        point.x -= bend * Math.sin(a)
        point.y += bend * Math.cos(a)
      }
      points.push(point)
    }
  }
  return points
}
function hitsSpoke(h, side, depth, low, high, body) {
  for (const p of h.ornaments) {
    const b = h.dive ? depth + p.y : depth
    const y = h.dive ? 0 : p.y
    if ((side - p.x) ** 2 + b * b + Math.max(0, low - y, y - high) ** 2 < (body + p.radius) ** 2) return true
  }
  return false
}
function upright(p, from, radius, tube, kind, index) {
  const angle = Math.atan2(from.x - p.x, from.z - p.z)
  return {
    x: p.x,
    y: p.y,
    z: p.z,
    nx: Math.sin(angle),
    nz: Math.cos(angle),
    angle,
    radius,
    tube,
    kind,
    index,
  }
}

export function hoops(map) {
  if (cache.has(map)) return cache.get(map)
  const wind = (map.rings || []).map((p, i) =>
    upright(p, map.rings[i - 1] ?? map.exit, WIND.radius, WIND.tube, 'wind', i),
  )
  const all = [...wind]
  const jumps = new Map()
  for (const [i, p] of (map.route || []).entries()) {
    if (p.kind !== 'jump') continue
    const q = upright(p, map.route[i - 1], JUMP.radius, JUMP.tube, 'jump', i)
    q.y += JUMP.height
    jumps.set(i, q)
    all.push(q)
  }
  for (const p of map.secrets ?? []) {
    if (p.kind !== 'fly') continue
    all.push({ ...p, tube: p.radius * WINDOW_TUBE, kind: 'window', ornaments: ornaments(p) })
  }
  const result = { all, wind, jumps }
  cache.set(map, result)
  return result
}

export function alongHoop(h, x, z) {
  return (x - h.x) * h.nx + (z - h.z) * h.nz
}

// Exact distance from the ring centreline to a vertical line segment. In
// ring-local XY the segment sweeps a continuous interval of radii. Distance
// along the ring normal is orthogonal to that entire interval.
function rim(side, depth, low, high, radius, tube, body) {
  const reach = body + tube
  if (Math.abs(depth) >= reach) return false
  const gap = Math.sqrt(reach * reach - depth * depth)
  const nearest = Math.max(0, low, -high)
  const farthest = Math.max(-low, high)
  return (
    side * side + nearest * nearest < (radius + gap) ** 2 &&
    side * side + farthest * farthest > (radius - gap) ** 2
  )
}

function hits(h, dx, dz, low, high, body, crowned) {
  if (h.dive) {
    const dy = Math.max(0, low, -high)
    const inner = Math.max(0, dy - 0.15)
    const rho = Math.hypot(dx, dz)
    return (
      (rho - h.radius) ** 2 + dy * dy < (h.tube + body) ** 2 ||
      (rho - h.radius * 0.967) ** 2 + inner * inner < (0.016 + body) ** 2 ||
      hitsSpoke(h, dx, dz, low, high, body)
    )
  }
  const side = dx * h.nz - dz * h.nx
  const depth = dx * h.nx + dz * h.nz
  if (rim(side, depth, low, high, h.radius, h.tube, body)) return true
  if (h.kind === 'window') {
    // Twin raised enamel lips at the inside of the treasure frame.
    return (
      rim(side, Math.abs(depth) - 0.15, low, high, h.radius * 0.967, 0.016, body) ||
      hitsSpoke(h, side, depth, low, high, body)
    )
  }
  if (h.kind !== 'wind') return false
  if (rim(side, depth, low, high, WIND.seam, WIND.seamTube, body)) return true
  if (!crowned) return false
  if (rim(side, depth, low, high, WIND.wire, WIND.wireTube, body)) return true
  const x = Math.abs(side)
  // Feather tips and the raised jewel on the brass target ring.
  if (x * x + depth * depth + Math.max(low - 4.44, 3.96 - high, 0) ** 2 < (body + 0.52) ** 2) return true
  for (let j = 0; j < 3; j++) {
    const a = 0.45 - j * 0.165
    const half = 0.9 - j * 0.17
    const u = Math.max(-half, Math.min(half, (x - 4.34 + j * 0.15) / Math.cos(a)))
    const y = 0.46 - 0.47 * j + u * Math.sin(a)
    if (
      (x - 4.34 + j * 0.15 - u * Math.cos(a)) ** 2 + depth ** 2 + Math.max(0, low - y, y - high) ** 2 <
      (body + 0.18) ** 2
    )
      return true
  }
  return false
}

// A flying parrot has tucked away the seed. During take-off it shrinks into
// the rider over 0.32 seconds, matching the animation in view.js.
export function hitRing(r, x, y, z, height = 3.4, pad = 0) {
  const list = hoops(r.map).all
  if (!list.length) return null
  const body = 0.64 + pad
  const flight = r.wing
    ? Math.min(1, (r.wing.age ?? 1) / 0.32, Math.max(0, (y - (r.land?.y ?? r.lastFloor ?? -10)) / 2))
    : 0
  const bottom = y + 1.32 * flight
  for (const h of list) {
    const dx = x - h.x,
      dz = z - h.z
    if (
      Math.abs(dx) > 6.3 + pad ||
      Math.abs(dz) > 6.3 + pad ||
      bottom - h.y > 5.1 + pad ||
      h.y - y - height > 4.1 + pad
    )
      continue
    if (h.kind === 'wind' && r.rings.has(h.index)) continue
    if (h.kind === 'jump' && h.index < r.trip?.next) continue
    if (h.kind === 'window' && r.foundSecrets.has(h.id)) continue
    if (hits(h, dx, dz, bottom + 0.64 - h.y, y + height - 0.64 - h.y, body, r.focus === h.index))
      return { kind: 'ring', hoop: h }
  }
  return null
}
