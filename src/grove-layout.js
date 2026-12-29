// Geometry shared with the multiplayer room. Keep the deterministic layout
// independent of WebGL, rendered scenery and browser state.
const { sin, abs, hypot, min, max } = Math
const clamp = (t) => min(1, max(0, t))

export function archipelagoLayout(snow, title, plots, shortcuts) {
  const islands = plots.map(([x, z, y, r, name, biome], index) => ({
    id: index ? 'hill' + index : 'start',
    x,
    z,
    y,
    r,
    name,
    biome,
    index,
    rays: [],
    props: [],
  }))
  const map = {
    title,
    snow,
    islands,
    seeds: [],
    bridges: [],
    rings: [],
    solids: [],
    boxes: [],
    obstacles: [],
    palms: [],
    transfers: [],
    paths: [],
  }
  if (!snow) map.trees = []
  const { bridges, seeds, rings, obstacles } = map
  const aprons = []
  for (const [i, j] of [...islands.slice(1).map((_, i) => [i, i + 1]), ...shortcuts]) {
    const a = islands[i],
      b = islands[j],
      dx = b.x - a.x,
      dz = b.z - a.z,
      L = hypot(dx, dz),
      u = dx / L,
      v = dz / L,
      path = j === i + 1,
      wide = (i + j * 3) % 5 !== 0 && (path ? i % 3 === 1 : i % 2 === 0),
      width = wide ? 21 + (i % 4) * 1.8 : path ? 13 : 10,
      start = a.r - 0.18,
      end = L - b.r + 0.18
    a.rays.push([u, v])
    b.rays.push([-u, -v])
    const at = (d, h) => ({
      x: a.x + d * u,
      z: a.z + d * v,
      y: a.y + (b.y - a.y) * clamp((d - start) / (end - start)) + h,
    })
    const name = wide ? (snow ? '白雪坡道' : '青草坡道') : snow ? '雪橇栈道' : '藤木长桥'
    bridges.push({
      a: a.id,
      b: b.id,
      name,
      width,
      x1: a.x + u * start,
      z1: a.z + v * start,
      y1: a.y,
      x2: a.x + u * end,
      z2: a.z + v * end,
      y2: b.y,
      wide,
      ux: u,
      uz: v,
    })
    // At the sides of a broad bridge the round shore recedes. The end
    // planks in crossing() continue level for three metres. Their two
    // little rectangular floors close this gap without steepening the ramp.
    for (const [p, d, sign] of [
      [a, start, -1],
      [b, end, 1],
    ]) {
      if (p.r - Math.sqrt(p.r ** 2 - (width * 0.5 + 0.04) ** 2) < 0.17) continue
      const edge = at(d - sign * 0.01, 0),
        inland = at(d + sign * 3, 0)
      aprons.push({
        a: a.id,
        b: b.id,
        name,
        width,
        apron: true,
        x1: edge.x,
        z1: edge.z,
        y1: p.y,
        x2: inland.x,
        z2: inland.z,
        y2: p.y,
      })
    }
    map.paths.push({
      points: [
        [a.x, a.z],
        [b.x, b.z],
      ],
      width: 7,
    })
    if (path) {
      if (i === 0) rings.push({ ...at(-4, 8), name: a.name }, at(43, 12), at(93, 13))
      else rings.push(at(L * 0.5, 9 + 8 * (1 + sin(i * 1.71))))
      rings.push({ ...at(L, 11 + 5 * sin(j * 2.42)), name: b.name })
    }
    const obstacle = path || i % 3 === 0,
      loc = i === 0 && path ? 13 : a.r * 0.62
    if (obstacle)
      obstacles.push({
        kind: (i + j * 2) % 4 === 2 ? 'gate' : 'log',
        ...at(loc, 0),
        scale: 1.85,
        angle: Math.atan2(-v, u),
        forest: !snow,
      })
    const n = Math.round(L / (path ? 12.5 : 22))
    for (let k = 1; k < n; k++) {
      let d = (k * L) / n
      if (obstacle && abs(d - loc) < 4) continue
      const p = at(d, 1.53)
      if (seeds.every((o) => (o.x - p.x) ** 2 + (o.z - p.z) ** 2 > 9)) seeds.push({ ...p, id: seeds.length })
    }
  }
  bridges.push(...aprons)
  seeds.push(
    { id: seeds.length, x: 0, y: 1.53, z: -4 },
    { id: seeds.length + 1, x: 0, y: 1.53, z: -11 },
    { id: seeds.length + 2, x: 0, y: 1.53, z: -18 },
    { id: seeds.length + 3, x: 0, y: 1.53, z: -25 },
  )
  return map
}
