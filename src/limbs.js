// Author the timber in metres. The map's scale lengthens the obstacle across
// the trail (local Z) without making trunks elliptical or stretching cut ends.
const { sin, cos, exp, PI } = Math

// Each long route checkpoint sits safely beyond the timber.
export const timberLead = 1.55

export function forestWood(kind, scale = 1) {
  const point = (x, y, z) => [x, y, z * scale]
  if (kind === 'log') {
    return {
      log: {
        path: (t) => point(0.024 * sin(t * 5), 0.481 + 0.009 * sin(t * 7), -1.365 + 2.705 * t),
        radius: (t) => 0.463 + 0.012 * cos(8 * t) + 0.009 * sin(13 * t),
      },
      // Keep the broken twig down by the sawn end, below the jump line.
      stub: {
        path: (t) => point(0.17 + 0.34 * t, 0.65 + 0.23 * t, -0.75 + 0.1 * t),
        radius: (t) => 0.149 - 0.055 * t,
      },
    }
  }
  const trunk = {
    path: (t) => point(0.22 - 0.4 * sin(t * 5.3) + 0.1 * t, 3.97 * t, -1.57 - 0.13 * sin(t * 3)),
    radius: (t) => 0.378 - 0.17 * t + 0.18 * exp(-14 * t),
  }
  // Clearance is measured to the red wraps, which stand proud of the bark.
  // A tucked macaw can reach 2.76 m halfway through a somersault.
  const radius = (t) => 0.326 - 0.056 * t + 0.013 * cos(6 * t)
  const gate = {
    path: (t) =>
      point(
        0.68 * (1 - t) ** 3 - 0.074 * sin(t * 4.3),
        2.87 + 1.08 * radius(t) + 0.012 * cos(6.5 * t),
        -1.65 + 2.33 * t,
      ),
    radius,
  }
  const [x, y, z] = trunk.path(0.69)
  const forks = [-1, 1].map((s) => ({
    path: (t) => [x + (s * 0.91 - 0.27) * t, y + 0.94 * t + 0.25 * t * t, z + 0.19 * sin(PI * t)],
    radius: (t) => 0.21 - 0.12 * t,
  }))
  const roots = [-1, 1].map((s) => ({
    path: (t) => point(0.1 + s * (0.12 + 0.59 * t), 0.4 * (1 - t) ** 2, -1.55 + 0.29 * t),
    radius: (t) => 0.215 * (1 - t) + 0.044,
  }))
  return { trunk, gate, roots, forks }
}

// Capsule radii include bark, not the player's body. Leave foliage, flowers
// and fruit soft. Reuse each obstacle reference for camera and hit feedback.
export function forestLimbs(map) {
  const out = []
  for (const o of map.obstacles) {
    if (o.kind !== 'log' && o.kind !== 'gate') continue
    const c = cos(o.angle),
      s = sin(o.angle)
    const world = ([x, y, z]) => [o.x + c * x + s * z, o.y + y, o.z - s * x + c * z]
    const parts = forestWood(o.kind, o.scale)
    function chain(kind, part, cuts, relief = 1.03) {
      let [ax, ay, az] = world(part.path(cuts[0]))
      for (let i = 1; i < cuts.length; i++) {
        const [bx, by, bz] = world(part.path(cuts[i]))
        const r = part.radius((cuts[i - 1] + cuts[i]) * 0.5) * relief
        out.push({ ax, ay, az, bx, by, bz, r, kind, obstacle: o })
        ax = bx
        ay = by
        az = bz
      }
    }
    // Inset the rounded ends of a capsule to the flat, painted cut face.
    const width = o.scale ?? 1
    if (o.kind === 'log') {
      const inset = 0.405 / (2.705 * width)
      chain('log', parts.log, [inset, 0.34, 0.69, 1 - inset], 1.055)
      chain('log', parts.stub, [0.24, 0.83])
    } else {
      chain('gate', parts.gate, [0, 0.18, 0.4, 0.72, 1 - 0.25 / (2.33 * width)], 1.06)
      chain('trunk', parts.trunk, [0.055, 0.12, 0.26, 0.42, 0.65, 0.8, 0.95])
      for (const root of parts.roots) chain('trunk', root, [0, 0.46, 0.94])
      for (const fork of parts.forks) chain('trunk', fork, [0, 0.49, 0.93])
    }
  }
  return out
}
