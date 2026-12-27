// Survey the same centre lines for ramps, paths, tokens and flying approaches.
// Navigation always has a ground alternative, even on the highest terraces.
const { hypot, atan2, min, sqrt } = Math
export function district(title) {
  const islands = [],
    bridges = [],
    paths = [],
    obstacles = [],
    seeds = [],
    rings = [],
    solids = [],
    boxes = []
  const lanes = []
  const map = { title, islands, bridges, paths, obstacles, seeds, rings, solids, boxes }
  function land(info) {
    const index = islands.length
    const p = { id: index ? 'zone' + index : 'start', index, trails: [], props: [], ...info }
    islands.push(p)
    return p
  }
  function coin(x, y, z) {
    seeds.push({ x, y: y + 1.53, z, id: seeds.length })
  }
  function ramp(a, b, width, type) {
    const length = hypot(b.x - a.x, b.z - a.z)
    const ux = (b.x - a.x) / length,
      uz = (b.z - a.z) / length
    const inset = (o) => (o.w ? (ux ? o.w : o.d) / 2 - 0.08 : sqrt(o.r * o.r - (width / 2) ** 2) - 0.07)
    const d1 = inset(a),
      d2 = inset(b),
      span = length - d1 - d2
    const x1 = a.x + d1 * ux,
      z1 = a.z + d1 * uz,
      x2 = b.x - d2 * ux,
      z2 = b.z - d2 * uz
    const index = bridges.length
    const strip = {
      x1,
      z1,
      x2,
      z2,
      y1: a.y,
      y2: b.y,
      width,
      type,
      a: a.id,
      b: b.id,
      name: a.name + ' · ' + b.name,
    }
    bridges.push(strip)
    const lane = { a, b, length, ux, uz, strip }
    lanes.push(lane)
    paths.push({
      width,
      points: [
        [a.x, a.z],
        [b.x, b.z],
      ],
    })
    for (const [p, sign, d] of [
      [a, 1, d1],
      [b, -1, d2],
    ]) {
      p.trails.push({ h: atan2(sign * ux, -sign * uz), width: min(width - 2, 8.3), d })
      for (const t of [0.44, 0.77]) coin(p.x + sign * d * ux * t, p.y, p.z + sign * d * uz * t)
    }
    for (const t of a.w ? [0.2, 0.4, 0.6, 0.8] : [0.39, 0.61])
      coin(x1 + t * span * ux, a.y + (b.y - a.y) * t, z1 + t * span * uz)
    if (index === 0 || index % 3 === 1) {
      const d = index ? d2 * 0.58 : 40
      const point = index ? b : a
      const sign = index ? -1 : 1
      obstacles.push({
        x: point.x + ux * sign * d,
        y: point.y,
        z: point.z + uz * sign * d,
        kind: index % 2 ? 'gate' : 'log',
        scale: 1.43,
        angle: atan2(-uz, ux),
      })
    }
  }
  function tour(order, step) {
    const alt = (p, i) => p.y + (i < 2 ? 10 : 14 + 6 * Math.sin(i * 1.65))
    for (let i = 1; i < order.length; i++) {
      const a = order[i - 1],
        b = order[i]
      if (i === 1) rings.push({ x: 0, y: 8, z: -23, name: a.name })
      if (i === 1 || !(i % step)) {
        const rise = i === 1 ? 11 : 16 + 6 * Math.cos(i * 0.79)
        rings.push({ x: (a.x + b.x) / 2, y: Math.max(a.y, b.y) + rise, z: (a.z + b.z) / 2 })
      }
      rings.push({ x: b.x, y: alt(b, i), z: b.z, name: b.name })
    }
  }
  return { map, lanes, land, ramp, tour, coin }
}
