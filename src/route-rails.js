import { timberRails } from './bridge-rails.js'
import { reefRails, festoonRails, flagPost } from './open-rails.js'

function line(a, b, r, bridge) {
  return { x1: a.x, y1: a.y, z1: a.z, x2: b.x, y2: b.y, z2: b.z, r, bridge }
}

// The woodland and ski paths use vertical posts. In the house, lookAt()
// rotates the whole gallery, including its uprights, to follow the ramp.
function deck({ x1, y1, z1, x2, y2, z2 }, tilt = false) {
  const dx = x2 - x1,
    dy = y2 - y1,
    dz = z2 - z1
  const run = Math.hypot(dx, dz)
  const length = tilt ? Math.hypot(run, dy) : run
  const ux = dz / run,
    uz = -dx / run
  const at = (t, offset, h) => {
    const u = tilt ? t - (h * dy) / (length * run) : t
    return { x: x1 + dx * u + ux * offset, y: y1 + dy * t + (h * run) / length, z: z1 + dz * u + uz * offset }
  }
  return { length, at }
}

function walkway(b, out) {
  const { at, length } = deck(b)
  const count = Math.max(1, Math.ceil(length / 4.5))
  for (const s of [-1, 1]) {
    const edge = s * (b.width / 2 - 0.19)
    // Every span is collinear with the next one on this ramp.
    out.push(line(at(0, edge, 0.91), at(1, edge, 0.91), 0.077, b))
    for (let i = 0; i <= count; i++) {
      const t = i / count
      out.push(line(at(t, edge, -0.4), at(t, edge, 1.24), 0.2, b))
    }
  }
}

function piste(b, out) {
  const { at, length } = deck(b)
  const count = Math.ceil(length / 3.23)
  const ski = [2, 9].includes(b.slopeZone)
  for (const s of [-1, 1]) {
    const edge = s * 6.81
    // The top beam and its snow cap together run from 0.587 to 0.821 m.
    out.push(line(at(0, edge, 0.704), at(1, edge, 0.704), 0.118, b))
    if (!ski) out.push(line(at(0, edge, 0.32), at(1, edge, 0.32), 0.078, b))
    for (let i = 0; i <= count; i++) {
      const t = i / count
      out.push(line(at(t, edge, -0.055), at(t, edge, 1.03), 0.13, b))
    }
  }
}

function gallery(b, out) {
  const { at, length } = deck(b, true)
  const count = Math.ceil(length / 12)
  for (const s of [-1, 1]) {
    const edge = s * (b.width / 2 - 0.105)
    // wallBox already covers the glass. Model the protruding sill and columns.
    const sill = s * (b.width / 2 - 0.164)
    out.push(line(at(0, sill, 2.474), at(1, sill, 2.474), 0.17, b))
    for (let i = 0; i <= count; i++) {
      const t = i / count
      out.push(line(at(t, edge, 0.43), at(t, edge, 1.89), 0.43, b))
      out.push(line(at(t, edge, 0.327), at(t, edge, 13.185), 0.315, b))
    }
  }
}

function voyage(b, i, out) {
  if (b.type === 'pier') return out.push(...timberRails(b))
  out.push(...reefRails(b))
  // Match voyage-stage.js. These poles carry loose flags above the lane.
  if (b.branch || !['tile', 'planks', 'sand'].includes(b.type) || [1, 4].includes(i % 5)) return
  const scale = Math.min(1.1, (b.width - 0.65) / (2 * flagPost.spacing))
  const yaw = Math.atan2(b.x1 - b.x2, b.z1 - b.z2)
  out.push(...festoonRails((b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2, (b.z1 + b.z2) / 2, scale, yaw))
}

export function routeRails(map) {
  const out = []
  if (map.open || !map.bridges?.length) return out
  // Dodge runs preserve the same scenery but deliberately clear map.region.
  const home = map.region === 'home' || map.islands?.[0]?.doors
  for (const [i, b] of map.bridges.entries()) {
    if (b.wood) walkway(b, out)
    else if (b.slopeZone != null) piste(b, out)
    else if (b.type) voyage(b, i, out)
    else if (home) gallery(b, out)
  }
  return out
}
