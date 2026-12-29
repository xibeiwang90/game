import { archipelagoLayout } from './grove-layout.js'
import { forestLayout } from './forest-layout.js'

// Same islands, bridge slopes and ground seeds as the rendered forest. No
// terrain meshes or browser-only dependencies are needed in the Worker.
export const partyMap = archipelagoLayout(...forestLayout)
const { islands, rings, seeds } = partyMap
rings[0] = { ...rings[0], z: -20, y: 14 } // launch gate in rangeOf()
export const partyZones = [0, 1, 8, 7].map((i) => {
  const { x, z, name } = islands[i]
  return { x, z, name }
})
const air = rings.map(({ x, y, z }) => ({ x, y, z, air: true }))
// Four unobstructed spans in the race loop. Follow the middle of the
// actual bridges, well above the rails and apart from the wind gate rims.
for (const [i, j] of [
  [0, 1],
  [1, 8],
  [8, 7],
  [7, 0],
]) {
  const a = islands[i],
    b = islands[j]
  for (let k = 1; k < 14; k++) {
    const t = k / 14
    const x = a.x + t * (b.x - a.x),
      z = a.z + t * (b.z - a.z)
    if (air.some((p) => Math.hypot(p.x - x, p.z - z) < 8)) continue
    const y = i === 0 && k <= 4 ? 14 : a.y + (b.y - a.y) * t + 15
    air.push({ x, y, z, air: true })
  }
}

function inCircuit(p) {
  return partyZones.some((a, i) => {
    const b = partyZones[(i + 1) % partyZones.length]
    const u = b.x - a.x,
      v = b.z - a.z
    const t = Math.min(1, Math.max(0, ((p.x - a.x) * u + (p.z - a.z) * v) / (u * u + v * v)))
    return Math.hypot(p.x - a.x - t * u, p.z - a.z - t * v) < 8
  })
}
const index = (p, id) => ({ ...p, id })
const all = [...seeds, ...air].map(index)
// A pair taking off or walking side by side both get an opening snack
// before the contested centre line. Outer lanes for four riders are wider.
const lanes = [-1, 1].flatMap((side) => [
  { x: side * 1.55, y: 1.53, z: -1.5 },
  { x: side * 3.1, y: 1.53, z: -6.5 },
  { x: side * 1.55, y: 14, z: -29, air: true },
  { x: side * 3.1, y: 14, z: -34, air: true },
])
const circuit = all
  .filter((p) => (p.z >= -26 && p.x === 0) || inCircuit(p))
  .concat(lanes)
  .map(index)

export function partySeeds(race = false) {
  return race ? circuit : all
}
