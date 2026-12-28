import { random } from './forest-ground.js'
import { isTimber, nearTrail } from './wilds-timber.js'

// Place solid scenery once, independently of decorative flowers, particles,
// and the order in which the renderer happens to build the groves.
export function plantLandmarks(map) {
  const rng = random(73081)
  map.sceneryCapsules = []
  // Aim changes as soon as the waypoint is accepted. A rider can still be
  // several metres to the side of the next leg after cutting a corner.
  const route = map.route.slice(1).map(({ x, z }, i) => ({
    points: [
      [map.route[i].x, map.route[i].z],
      [x, z],
    ],
  }))
  // Riders leave a firefly chase up to 8 m away from the route centre.
  // Allow room for this moving target and the turn back towards the trail.
  const multi = (p) => p.kind === 'swarm' || p.kind === 'bloom'
  const chases = route.filter((_, i) => multi(map.route[i]) || multi(map.route[i + 1]))
  function add(owner, type, x, y, z, s, tone) {
    const r = type === 'mushroom' ? s * 0.64 : s
    if (
      nearTrail(map.paths, { x, z }, r + 2.3) ||
      nearTrail(route, { x, z }, r + 4.4) ||
      nearTrail(chases, { x, z }, r + 11)
    )
      return
    owner.landmarks.push({ type, x, y, z, s, tone })
    const body = (radius, offset, h) =>
      map.sceneryCapsules.push({ x, z, y: y + offset, r: radius, h, kind: 'solid' })
    if (type === 'mushroom') {
      body(s * 0.263, 0, s * 0.66)
      body(r, s * 0.66, s * 0.4)
      body(s * 0.48, s * 1.06, s * 0.205)
    } else if (type === 'crystal') {
      body(r, 0, tone.height * 0.81)
      body(r * 0.55, tone.height * 0.81, tone.height * 0.19)
    } else body(r, -s * 0.88, s * 1.64)
  }
  function cluster(owner, x, y, z, s) {
    if (owner.zone === 4) {
      const palette = [0x4beaea, 0x5776f8, 0xbe6dff, 0x60acff]
      for (let i = 0; i < 5; i++) {
        const height = (1 + rng() * 2.8) * s
        const radius = s * (0.2 + rng() * 0.52)
        add(owner, 'crystal', x + (rng() - 0.5) * 2 * s, y, z + (rng() - 0.5) * 2 * s, radius, {
          height,
          ink: palette[i % 4],
        })
      }
    } else if ([2, 7].includes(owner.zone)) add(owner, 'rock', x, y, z, s)
    else add(owner, 'mushroom', x, y, z, s)
  }
  for (const n of map.nodes) {
    n.landmarks = []
    for (const p of n.rim) {
      if (isTimber(n.zone, p.i)) continue
      const size = (0.86 + rng() * 0.7) * ([2, 4, 7].includes(n.zone) ? 1.9 : 3.04)
      cluster(n, n.x + p.u, n.y, n.z + p.v, size)
    }
  }
  for (const e of map.bridges) {
    e.landmarks = []
    if (e.wood || ![0, 2, 3, 4, 11].includes(e.zone)) continue
    const len = Math.hypot(e.x2 - e.x1, e.z2 - e.z1)
    const count = Math.ceil(len / 5.3)
    for (const side of [-1, 1]) {
      const l = side * (e.width / 2 - ([2, 4].includes(e.zone) ? 1.23 : 3.23))
      for (let j = 0; j <= count; j++) {
        const t = j / count
        const size = e.zone === 4 ? 1.2 + rng() * 1.5 : e.zone === 2 ? 2.44 : 1 + rng() * 2.4
        cluster(
          e,
          e.x1 + t * len * e.ux + l * e.uz,
          e.y1 + t * (e.y2 - e.y1),
          e.z1 + t * len * e.uz - l * e.ux,
          size,
        )
      }
    }
    if (e.zone === 2)
      add(
        e,
        'rock',
        (e.x1 + e.x2) / 2 - (e.width / 2 + 6) * e.uz,
        (e.y1 + e.y2) / 2 + 2,
        (e.z1 + e.z2) / 2 + (e.width / 2 + 6) * e.ux,
        9,
      )
  }
}
