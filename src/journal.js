import { podium } from './trials.js'
import { storage } from './profile.js'
import { contracts } from './waves.js'

export const trails = { dust: ['原味', 1], star: ['星芒', 2], prism: ['彩虹', 4] }
export function journal() {
  let value
  try {
    value = JSON.parse(storage.getItem('parrot-journal'))
  } catch {}
  return { xp: 0, clears: 0, best: 0, evades: 0, species: {}, records: {}, races: {}, ...value }
}
export const levelOf = (book) => 1 + Math.floor(book.xp / 100)
// Record only real gameplay events. Looking up an existing checkpoint in the
// atlas, restoring it, or switching tabs never awards the same points twice.
export function earn(r, name, p) {
  const a = r.ride,
    id = r.map.region
  if (!id || r.map.race || !['progress', 'evade', 'feather', 'finish'].includes(name)) return
  const b = journal()
  let xp = 0
  if (name === 'progress') xp = 1 + (['beacon', 'wind', 'post', 'lamp'].includes(p.kind) ? 8 : 0)
  else if (name === 'feather') xp = 12
  else if (name === 'evade') {
    xp = { easy: 5, normal: 8, hard: 11 }[a.pace]
    b.best = Math.max(b.best, a.best)
    b.evades++
    b.species[p] = (b.species[p] || 0) + 1
  } else if (name === 'finish') {
    const goals = contracts(r).filter(([, n, total]) => n >= total).length
    const key = id + '-' + a.pace
    b.records[key] = Math.max(goals, b.records[key] || 0)
    b.clears++
    xp = 50 + goals * 25
  }
  if (!xp) return
  const before = levelOf(b)
  b.xp += xp
  storage.setItem('parrot-journal', JSON.stringify(b))
  return levelOf(b) > before ? levelOf(b) : 0
}
// Fastest time and most stars are independent personal records.
export function finishRace(r) {
  const current = podium(r),
    book = journal(),
    key = r.map.race.id
  const prev = book.races[key]
  const best = {
    stars: Math.max(prev?.stars || 0, current.stars),
    time: Math.min(prev?.time ?? Infinity, current.time),
  }
  const bonus = 15 * (best.stars - (prev?.stars || 0))
  book.xp += bonus
  book.races[key] = best
  storage.setItem('parrot-journal', JSON.stringify(book))
  return { current, best, bonus }
}
