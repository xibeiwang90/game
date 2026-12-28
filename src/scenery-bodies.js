import { routeDoor } from './barriers.js'

const { sin, cos, atan2, hypot } = Math
const player = 0.53
const standing = { lamp: [1.1, 2.67], post: [1.08, 3.26], beacon: [0.95, 4.12] }
const flagged = new Set(['slalom', 'ice', 'snow'])
export const flagOffset = 4.2
export const flagRadius = 0.092
export const flagHeight = 3.5

// Place props on the outside of a bend. The waypoint can be activated before
// reaching its centre, so riders following the arrow may cut the inside corner.
export function markerPose(map, i) {
  const p = map.route[i],
    follow = map.route[i + 1],
    previous = map.route[i - 1]
  const door = routeDoor(map, i)
  const face = door?.face ?? (follow ? atan2(p.x - follow.x, p.z - follow.z) : 0)
  const placed = Object.hasOwn(standing, p.kind)
  const flags = flagged.has(p.kind)
  const approach = (placed || flags) && previous ? atan2(previous.x - p.x, previous.z - p.z) : face
  const turn = atan2(sin(face - approach), cos(face - approach))
  const normal = face - turn / 2
  const shift = placed ? (turn < 0 ? -4.5 : 4.5) : 0
  return {
    standing: placed,
    face: flags ? normal : face,
    x: door?.x ?? p.x + shift * cos(normal),
    y: p.y,
    z: door?.z ?? p.z - shift * sin(normal),
  }
}

export function detourChest(land) {
  const [{ h: a }, { h: b }] = land.trails
  const h = atan2(sin(b) + sin(a), cos(b) + cos(a))
  return { x: -sin(h) * 4.8, z: cos(h) * 4.8, angle: Math.PI - h, scale: 1.55 }
}

function standingObjects(map, solids) {
  for (let i = 1; i < map.route.length - 1; i++) {
    const { kind } = map.route[i]
    const flags = flagged.has(kind)
    if (!flags && !Object.hasOwn(standing, kind)) continue
    const { x, y, z, face } = markerPose(map, i)
    if (flags) {
      // Only the poles and finials are solid. The fabric trails outside.
      for (const dir of [-1, 1]) {
        const pole = { x: x + dir * flagOffset * cos(face), z: z - dir * flagOffset * sin(face) }
        solids.push(
          { ...pole, y, r: flagRadius + player, h: flagHeight },
          { ...pole, y: y + 3.41, r: 0.19 + player, h: 0.38 },
        )
      }
    } else {
      const [radius, h] = standing[kind]
      solids.push({ x, y, z, r: radius + player, h })
      if (kind === 'post') {
        // The metal mailbox flag extends past the right edge of the body.
        solids.push({ x: x + 1.34 * cos(face), y: y + 3, z: z - 1.34 * sin(face), r: 0.35 + player, h: 0.54 })
      }
    }
  }
}

function seaBodies(map, solids) {
  for (const land of map.islands) {
    if (land.kind !== 'detour' || !land.trails) continue
    const { x, z, angle, scale } = detourChest(land)
    // Three overlapping sections across the rotated case; a raised lid
    // leaves the gold in front clear while remaining solid at jump height.
    for (const offset of [-0.78, 0, 0.78]) {
      const u = land.x + x + offset * scale * cos(angle),
        v = land.z + z - offset * scale * sin(angle)
      solids.push(
        { x: u, y: land.y, z: v, r: 0.96 * scale + player, h: 1.34 * scale },
        {
          x: u - 0.97 * scale * sin(angle),
          z: v - 0.97 * scale * cos(angle),
          y: land.y + scale,
          r: 0.55 * scale + player,
          h: 1.29 * scale,
        },
      )
    }
  }
  // The voyage already registers both piers. The crown follows the bridge
  // slope, so a flight over a rock causeway cannot pass through its top.
  for (const b of map.bridges) {
    if (!b.arch) continue
    const dx = b.x2 - b.x1,
      dz = b.z2 - b.z1,
      distance = hypot(dx, dz)
    const pitch = atan2(b.y2 - b.y1, distance)
    for (let i = -3; i <= 3; i++) {
      const rise = 9.53 - i * i * 0.103
      const side = i * 1.36 * b.arch,
        back = rise * sin(pitch)
      solids.push({
        x: (b.x1 + b.x2) / 2 - (side * dz + back * dx) / distance,
        z: (b.z1 + b.z2) / 2 + (side * dx - back * dz) / distance,
        y: (b.y1 + b.y2) / 2 + rise * cos(pitch) - 0.94,
        h: 2.58,
        r: 1.27 + player,
      })
    }
  }
}

export function sceneryBodies(map) {
  const solids = [],
    boxes = [...(map.lintels ?? [])]
  if (map.route) {
    standingObjects(map, solids)
    seaBodies(map, solids)
    for (const room of map.islands) {
      // Long house wall cuts are 14 metres across. The threshold trim
      // hangs slightly lower than the plaster above each doorway.
      for (const [sx, sz] of room.doors ?? []) {
        boxes.push({
          x: room.x + sx * (room.w / 2 - 0.51),
          z: room.z + sz * (room.d / 2 - 0.51),
          y: room.y + 10.86,
          h: 7.14,
          w: sx ? 1.03 : 14,
          d: sz ? 1.03 : 14,
        })
      }
    }
  }
  return { solids, boxes }
}
