// The bridge painter and collision shapes share the same deck coordinates:
// along the ramp, across the planks, and height above the local surface.
export function timberLayout({ x1, y1, z1, x2, y2, z2, width }) {
  const dx = x2 - x1,
    dz = z2 - z1
  const length = Math.hypot(dx, dz)
  const slope = (y2 - y1) / length
  const half = width / 2
  const bays = Math.max(1, Math.round((length - 1.58) / 3.64))
  const span = (length - 1.58) / bays
  return { dx, dz, length, slope, half, edge: half - 0.23, bays, span }
}
export const postAt = (i, span) => 0.79 + i * span
export const ropeSamples = (span) => Math.ceil(span / 0.245)
export const ropeHeight = (t) => 0.535 - 0.298 * 4 * t * (1 - t)

function line(a, b, r, bridge) {
  return { x1: a.x, y1: a.y, z1: a.z, x2: b.x, y2: b.y, z2: b.z, r, bridge }
}

export function timberRails(b, snow = false) {
  const { dx, dz, length, slope, edge, bays, span } = timberLayout(b)
  const segments = []
  for (const side of [-1, 1]) {
    const x = side * edge
    const at = (d, h) => ({
      x: b.x1 + (d * dx - x * dz) / length,
      y: b.y1 + slope * d + h,
      z: b.z1 + (d * dz + x * dx) / length,
    })
    for (let j = 0; j <= bays; j++) {
      const d = postAt(j, span)
      // Inset the round capsule end to the flat top of the timber.
      const r = snow ? 0.24 : 0.224
      segments.push(line(at(d, -1.96), at(d, (snow ? 0.86 : 0.763) - r), r, b))
      if (j === bays) break
      const n = ropeSamples(span)
      let a = at(d, ropeHeight(0))
      for (let k = 1; k <= n; k++) {
        const end = at(d + span * (k / n), ropeHeight(k / n))
        segments.push(line(a, end, 0.05, b))
        a = end
      }
    }
  }
  return segments
}

// The short forest crossing has thinner posts and a different rope curve.
export function brookRails(b) {
  const segments = []
  for (const side of [-1, 1]) {
    const at = (u, h) => ({
      x: b.x1 + (b.x2 - b.x1) * u + side * (b.width / 2 - 0.21),
      y: b.y1 + (b.y2 - b.y1) * u + h,
      z: b.z1 + (b.z2 - b.z1) * u,
    })
    for (let i = 0; i <= 3; i++) {
      segments.push(line(at(i / 3, -1.81), at(i / 3, 0.69), 0.19, b))
      if (i === 3) break
      const point = (j) => at((i + j / 6) / 3, 0.58 - 0.27 * Math.sin((Math.PI * j) / 6))
      for (let j = 0; j < 6; j++) segments.push(line(point(j), point(j + 1), 0.046, b))
    }
  }
  return segments
}
