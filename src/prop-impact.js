// The cylinder radii in the scene data already include the rider's radius.
// Boxes use model dimensions, so expand them by the radius at contact.
const radius = 0.53
function atHeight(p, low, high) {
  const base = p.y ?? 0
  return p.h == null || (low < base + p.h && high >= base)
}

// Also used to test prospective remount positions without moving the rider.
export function propAt(r, x, y, z, gap = 0, height = 3.4) {
  for (const p of r.solids) {
    if ((x - p.x) ** 2 + (z - p.z) ** 2 < (p.r + gap) ** 2 && atHeight(p, y, y + height)) return p
  }
  for (const p of r.boxes) {
    const dx = Math.max(0, Math.abs(x - p.x) - p.w / 2)
    const dz = Math.max(0, Math.abs(z - p.z) - p.d / 2)
    if (dx * dx + dz * dz < (radius + gap) ** 2 && atHeight(p, y, y + height)) return p
  }
}

function contact(r, p, nx, nz, depth, kind) {
  // Only the component into the face counts. A fast glancing pass can
  // slide, while driving straight into a wall even at walking pace hurts.
  const into = -(nx * r.vx + nz * r.vz)
  const fromAbove = p.h != null && r.y >= (p.y ?? 0) + p.h
  if (fromAbove || (!r.impactGrace && into > 2 && into > 0.36 * Math.hypot(r.vx, r.vz))) {
    return p.impact ?? kind
  }
  r.x += nx * depth
  r.z += nz * depth
  if (into > 0) {
    r.vx += into * nx
    r.vz += into * nz
  }
}

// Predict the next bottom of a jump to catch the top face of a short table.
// Otherwise an airborne seed can enter from above and get pushed across it.
export function resolveProps(r, bottom, top = r.y + 3.4, previousTop = top) {
  for (const p of r.solids) {
    const dx = r.x - p.x,
      dz = r.z - p.z
    if (Math.abs(dx) >= p.r || Math.abs(dz) >= p.r || !atHeight(p, bottom, top)) continue
    const d = Math.hypot(dx, dz)
    if (d >= p.r) continue
    if (previousTop < (p.y ?? 0) && p.h != null) return p.impact ?? 'solid'
    const hit = contact(r, p, d ? dx / d : 1, d ? dz / d : 0, p.r - d, 'solid')
    if (hit) return hit
  }
  for (const p of r.boxes) {
    const dx = r.x - p.x,
      dz = r.z - p.z,
      w = p.w / 2,
      d = p.d / 2
    if (Math.abs(dx) >= w + radius || Math.abs(dz) >= d + radius || !atHeight(p, bottom, top)) continue
    let nx = dx - Math.min(w, Math.max(-w, dx)),
      nz = dz - Math.min(d, Math.max(-d, dz))
    const length = Math.hypot(nx, nz)
    if (length >= radius) continue
    if (previousTop < (p.y ?? 0) && p.h != null) return p.impact ?? 'building'
    let depth = radius - length
    if (length > 0) {
      nx /= length
      nz /= length
    } else if (w - Math.abs(dx) < d - Math.abs(dz)) {
      nx = Math.sign(dx) || 1
      depth += w - Math.abs(dx)
    } else {
      nz = Math.sign(dz) || 1
      depth += d - Math.abs(dz)
    }
    const hit = contact(r, p, nx, nz, depth, 'building')
    if (hit) return hit
  }
}
