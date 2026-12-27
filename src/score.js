import { storage } from './profile.js'
import { secretCatalog } from './secrets.js'

// One claim per permanent treasure ID, independent of restarting a route.
// Derive points from the catalogue instead of trusting saved totals.
const key = 'parrot-treasure-v1'
export function treasureStats(store = storage) {
  let raw
  try {
    raw = JSON.parse(store.getItem(key))?.found
  } catch {}
  const known = new Set(Array.isArray(raw) ? raw : [])
  const prizes = secretCatalog.filter((item) => known.has(item.id))
  return {
    ids: new Set(prizes.map((p) => p.id)),
    points: prizes.reduce((sum, p) => sum + p.points, 0),
    found: prizes.length,
    total: secretCatalog.length,
  }
}

export function claimTreasure(id, store = storage) {
  const prize = secretCatalog.find((p) => p.id === id)
  if (!prize) return 0
  const { ids } = treasureStats(store)
  if (ids.has(id)) return 0
  ids.add(id)
  store.setItem(key, JSON.stringify({ found: [...ids] }))
  return prize.points
}
