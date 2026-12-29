import { storage } from './profile.js'
import { byId, items } from './collection.js'
export { items }

export const critters = {
  mouse: {
    name: '背包小鼠',
    where: '阳光小屋',
    cue: '刹车或跳起',
    tip: '看准它冲出来的方向，松开前进键让它先过。',
  },
  ants: {
    name: '搬运蚁队',
    where: '萤光森谷',
    cue: '跳过蚁队',
    tip: '等蚁队靠近再跳。绕行时，记得避开队尾。',
  },
  hare: { name: '围巾雪兔', where: '星灯雪村', cue: '翻滚钻过', tip: '雪兔蹬地跃起时，翻滚从它下方钻过去。' },
  crab: {
    name: '横行小蟹',
    where: '彩羽群岛',
    cue: '绕开或跳起',
    tip: '横着走的螃蟹会突然停下，朝空的一侧转弯。',
  },
}

const key = 'parrot-shop-v1'
const max = 99999999
const slots = [...new Set(items.map((item) => item.slot))]
export const historyLimit = 30
const tracked = new Set(['open', 'long'])
const count = (n) => (Number.isSafeInteger(n) && n > 0 ? n : 0)
const known = (list, values) => list.filter((id) => Array.isArray(values) && values.includes(id))
const write = (data, store) => store.setItem(key, JSON.stringify(data))

// Keep recent activity plus one resumable journey per map and mode.
// A long break spent playing other maps must never turn a resume into a new run.
function trimHistory(history) {
  const reserved = new Set()
  return history.filter((row, i) => {
    if (row.status === 'saved') {
      const k = row.world + '-' + row.mode
      if (!reserved.has(k) && reserved.size < 8) {
        reserved.add(k)
        return true
      }
    }
    return i < historyLimit
  })
}

export function wardrobe(store = storage) {
  let raw
  try {
    raw = JSON.parse(store.getItem(key))
  } catch {}
  const owned = known(
    items.map((i) => i.id),
    raw?.owned,
  )
  const outfit = {}
  for (const slot of slots) {
    const id = raw?.outfit ? raw.outfit[slot] : raw?.wearing
    if (owned.includes(id) && byId.get(id).slot === slot) outfit[slot] = id
  }
  const equipped = Object.values(outfit)
  const coins = Math.min(max, count(raw?.coins))
  // The original four items were sold at fixed prices. Their value plus
  // the unspent balance gives the old lifetime earnings, but not a seed count.
  const legacy = !!raw && raw.earned === undefined
  const spent = legacy ? owned.reduce((n, id) => n + byId.get(id).price, 0) : count(raw?.spent)
  const rounds = count(raw?.rounds)
  const history = []
  const seen = new Set()
  if (Array.isArray(raw?.history))
    for (const row of raw.history) {
      if (!count(row?.num) || row.num > rounds || seen.has(row.num)) continue
      if (
        !['forest', 'home', 'island', 'snow'].includes(row.world) ||
        !['classic', 'story', 'open', 'long', 'race', 'dodge'].includes(row.mode)
      )
        continue
      seen.add(row.num)
      history.push({
        num: row.num,
        world: row.world,
        mode: row.mode,
        bird: typeof row.bird === 'string' ? row.bird.slice(0, 20) : '',
        at: count(row.at),
        status: ['saved', 'won', 'lost'].includes(row.status) ? row.status : 'played',
        seeds: count(row.seeds),
        bonus: count(row.bonus),
        seen: count(row.seen),
      })
    }
  return {
    coins,
    owned,
    outfit,
    // Keep one equipped id for saves opened by older copies of the game.
    wearing: equipped.includes(raw?.wearing) ? raw.wearing : equipped[0] || '',
    stamps: known(Object.keys(critters), raw?.stamps),
    earned: coins + spent,
    spent,
    seeds: count(raw?.seeds),
    rounds,
    legacy: legacy || raw?.legacy === true,
    history: trimHistory(history),
  }
}

function runMode({ map, options }) {
  if (map.race) return 'race'
  if (map.dodge) return 'dodge'
  if (map.open) return 'open'
  if (map.region) return 'long'
  return options.story ? 'story' : 'classic'
}

function touch(data, row) {
  row.at = Date.now()
  data.history = trimHistory([row, ...data.history.filter((p) => p.num !== row.num)])
}

// Called only when entering gameplay, never on a scene/menu preview. A save
// contains a small link to its wallet row instead of a second copy of totals.
export function beginRound(game, world, store = storage) {
  const data = wardrobe(store),
    mode = runMode(game)
  let row = data.history.find(
    (p) => p.num === game.pointId && p.world === world.id && p.mode === mode && p.status === 'saved',
  )
  if (!row) {
    for (const prev of data.history) {
      if (prev.world === world.id && prev.mode === mode && prev.status === 'saved') prev.status = 'played'
    }
    row = {
      num: ++data.rounds,
      world: world.id,
      mode,
      bird: game.options.bird,
      status: tracked.has(mode) ? 'saved' : 'played',
      seeds: 0,
      bonus: 0,
      seen: game.picked.size,
    }
  }
  game.pointId = row.num
  row.bird = game.options.bird
  touch(data, row)
  write(data, store)
  return row
}

export function currentRound(game, store = storage) {
  return wardrobe(store).history.find((p) => p.num === game.pointId)
}

export function finishRound(game, status, store = storage) {
  const data = wardrobe(store)
  const row = data.history.find((p) => p.num === game.pointId)
  if (!row || !['saved', 'played'].includes(row.status)) return
  row.status = status
  touch(data, row)
  write(data, store)
  return row
}

// Inventory, balance and the activity log are written as a single snapshot.
// picked is filled before the pickup event, including after a checkpoint.
export function reward(type, store = storage, game) {
  const seed = type === 'seed'
  if (!seed && !Object.hasOwn(critters, type)) return null
  const data = wardrobe(store)
  const row = game && data.history.find((p) => p.num === game.pointId)
  if (
    game &&
    (!row || row.status === 'won' || row.status === 'lost' || (seed && game.picked.size <= row.seen))
  )
    return null
  const first = !seed && !data.stamps.includes(type)
  if (first) data.stamps.push(type)
  const complete = first && data.stamps.length === Object.keys(critters).length
  const amount = Math.min(max - data.coins, (seed ? 1 : 3) + (complete ? 20 : 0))
  data.coins += amount
  data.earned += amount
  if (seed) data.seeds++
  if (row) {
    if (seed) {
      row.seen = game.picked.size
      row.seeds++
    } else row.bonus += amount
    touch(data, row)
  }
  write(data, store)
  return { amount, first, complete, data }
}

export function selectAccessory(id, store = storage) {
  if (id === '') return removeAccessory('', store)
  const item = byId.get(id)
  if (!item) return null
  const data = wardrobe(store)
  const bought = !data.owned.includes(id)
  if (bought) {
    if (item.prize || data.coins < item.price) return null
    data.coins -= item.price
    data.spent += item.price
    data.owned.push(id)
  }
  data.outfit[item.slot] = id
  data.wearing = id
  write(data, store)
  return { data, bought }
}

export function removeAccessory(slot, store = storage) {
  if (slot !== '' && !slots.includes(slot)) return null
  const data = wardrobe(store)
  if (slot === '') data.outfit = {}
  else delete data.outfit[slot]
  data.wearing = Object.values(data.outfit)[0] || ''
  write(data, store)
  return { data, bought: false }
}
