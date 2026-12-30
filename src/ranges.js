import * as home from './open-home.js'
import * as forest from './open-forest.js'
import * as snow from './open-snow.js'
import * as island from './open-island.js'
import { setupSecrets } from './secrets.js'

export function skyBounds(ground) {
  return {
    left: Math.min(...ground.map((p) => p.x - (p.w / 2 || p.r))) - 15,
    right: Math.max(...ground.map((p) => p.x + (p.w / 2 || p.r))) + 15,
    near: Math.min(...ground.map((p) => p.z - (p.d / 2 || p.r))) - 15,
    far: Math.max(...ground.map((p) => p.z + (p.d / 2 || p.r))) + 15,
  }
}

export function rangeOf(w) {
  const base = w.base || w
  const { map: data, fog, sky, build } = { home, forest, snow, island }[base.id]
  const ground = data.islands
  const map = {
    boxes: [],
    solids: [],
    obstacles: [],
    paths: [],
    palms: [],
    transfers: [],
    feathers: [],
    ...data,
    // A solid gate must leave room for charged jumps over the first animal.
    rings: data.rings.map((p, i) => (i === 0 ? { ...p, z: -20, y: 14 } : p)),
    open: true,
    bounds: skyBounds(ground),
    bridgeName: base.bridgeName,
    ceiling: data.ceiling ?? Math.max(...ground.map((p) => p.y), ...data.rings.map((p) => p.y)) + 40,
    exit: { x: 0, y: 0, z: 2.8 },
  }
  setupSecrets(map, base.id)
  const distance = map.rings.reduce((total, p, i) => {
    const q = map.rings[i - 1] || map.exit
    return total + Math.hypot(p.x - q.x, p.z - q.z, p.y - q.y)
  }, 0)
  return { ...base, base, fog, sky, build, map, zoom: 1.23, distance }
}
