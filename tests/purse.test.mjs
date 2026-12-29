import test from 'node:test'
import assert from 'node:assert/strict'
import {
  beginRound,
  currentRound,
  finishRound,
  reward,
  removeAccessory,
  selectAccessory,
  wardrobe,
  items,
} from '../src/purse.js'
import { Run, ground } from '../src/course.js'
import { Mischief } from '../src/mischief.js'
import { worlds } from '../src/worlds.js'
import { destination } from '../src/journeys.js'

function guest() {
  const data = new Map()
  return { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) }
}
test('a seed earns a coin, stamps are unique, and four kinds pay the collection bonus once', () => {
  const store = guest()
  assert.equal(wardrobe(store).coins, 0)
  assert.equal(reward('seed', store).amount, 1)
  assert.equal(reward('other', store), null)
  for (const id of ['mouse', 'ants', 'hare']) {
    assert.equal(reward(id, store).first, true)
    assert.equal(reward(id, store).first, false)
  }
  assert.equal(wardrobe(store).coins, 19)
  assert.equal(reward('crab', store).amount, 23)
  assert.equal(reward('crab', store).amount, 3)
  assert.equal(wardrobe(store).coins, 45)
  assert.equal(wardrobe(store).stamps.length, 4)
})
test('buy at the listed price once, change, remove and re-equip freely', () => {
  const store = guest()
  assert.equal(selectAccessory('missing', store), null)
  for (const item of items) {
    if (item.prize) {
      assert.equal(selectAccessory(item.id, store), null)
      continue
    }
    for (let i = 0; i < item.price - 1; i++) reward('seed', store)
    if (item.price) {
      const before = wardrobe(store)
      assert.equal(selectAccessory(item.id, store), null)
      assert.deepEqual(wardrobe(store), before)
      reward('seed', store)
    }
    assert.ok(selectAccessory(item.id, store).bought)
    assert.equal(wardrobe(store).coins, 0)
    assert.ok(!selectAccessory('', store).bought)
    assert.equal(wardrobe(store).wearing, '')
    assert.ok(!selectAccessory(item.id, store).bought)
    assert.equal(wardrobe(store).wearing, item.id)
  }
  assert.deepEqual(
    wardrobe(store).owned,
    items.filter((i) => !i.prize).map((i) => i.id),
  )
  assert.equal(wardrobe(guest()).owned.length, 0)
})
test('invalid saves cannot equip an unknown or unowned item, or create a negative balance', () => {
  const store = guest()
  store.setItem('parrot-shop-v1', '{')
  assert.equal(wardrobe(store).coins, 0)
  store.setItem(
    'parrot-shop-v1',
    JSON.stringify({
      coins: -2,
      wearing: 'bow',
      owned: ['round', 'round', 'invalid'],
      stamps: ['ants', 'ants', 'bad'],
    }),
  )
  const { coins, wearing, owned, stamps, outfit } = wardrobe(store)
  assert.deepEqual(
    { coins, wearing, owned, stamps, outfit },
    { coins: 0, wearing: '', owned: ['round'], stamps: ['ants'], outfit: {} },
  )
})
test('a journey restores shield charge and the shield blocks a large enemy without dodge points', () => {
  const map = destination(worlds[0], true).map
  const make = () => {
    const r = new Run(() => {}, map, { food: 'seed', bird: 'macaw', balance: true })
    r.mischief = new Mischief('home')
    return r
  }
  const a = make()
  a.ride.start('hand')
  a.ride.strike(a.ride.attack)
  assert.equal(a.ride.avoided, 0)
  assert.equal(a.ride.hits, 0)
  assert.equal(a.ride.down, null)
  assert.equal(a.mischief.charge, 0)
  a.mischief.pickup()
  const b = make()
  assert.ok(b.trip.restore(JSON.parse(JSON.stringify(a.trip.saved)), ground))
  assert.equal(b.mischief.charge, 1)
  b.ride.start('hand')
  b.ride.strike(b.ride.attack)
  assert.equal(b.ride.hits, 1)
  assert.ok(b.ride.down)
})

const walletKey = 'parrot-shop-v1'
function simple(open = false) {
  return { map: { open }, options: { bird: 'cockatiel' }, picked: new Set() }
}
test('migrate a purchased look and spend only the previously unspent balance', () => {
  const store = guest()
  store.setItem(
    walletKey,
    JSON.stringify({ coins: 24, owned: ['round'], wearing: 'round', stamps: ['crab'] }),
  )
  const old = wardrobe(store)
  assert.equal(old.earned, 36)
  assert.equal(old.spent, 12)
  assert.deepEqual(old.outfit, { eyes: 'round' })
  assert.deepEqual(old.history, [])
  assert.equal(old.rounds, 0)
  const updated = selectAccessory('bow', store).data
  assert.equal(updated.coins, 0)
  assert.equal(updated.earned, 36)
  assert.deepEqual(updated.stamps, ['crab'])
  assert.deepEqual(updated.outfit, { eyes: 'round', head: 'bow' })
  assert.equal(selectAccessory('aviator', store), null)
  assert.equal(removeAccessory('invalid', store), null)
  assert.deepEqual(removeAccessory('head', store).data.outfit, { eyes: 'round' })
  assert.equal(selectAccessory('bow', store).bought, false)
  assert.equal(wardrobe(store).spent, 36)
})
test('every slot can be equipped for free, separately replaced and removed', () => {
  const store = guest()
  assert.equal(new Set(items.map((i) => i.id)).size, items.length)
  const slots = ['eyes', 'head', 'neck', 'body', 'plumage']
  for (const slot of slots) {
    const choices = items.filter((i) => i.slot === slot)
    assert.ok(choices.length >= 10)
    const piece = choices.find((i) => !i.price)
    assert.equal(selectAccessory(piece.id, store).data.outfit[slot], piece.id)
  }
  const look = wardrobe(store)
  assert.equal(look.spent, 0)
  assert.equal(look.owned.length, 5)
  assert.deepEqual(Object.keys(look.outfit).sort(), slots.sort())
  const partial = removeAccessory('neck', store).data
  assert.equal(Object.keys(partial.outfit).length, 4)
  assert.equal(partial.outfit.neck, undefined)
  const cleared = removeAccessory('', store).data
  assert.deepEqual(cleared.outfit, {})
  assert.deepEqual(cleared.owned, look.owned)
  store.setItem(
    walletKey,
    JSON.stringify({ ...cleared, outfit: { eyes: look.outfit.body, head: 'crown', neck: look.outfit.neck } }),
  )
  assert.deepEqual(wardrobe(store).outfit, { neck: look.outfit.neck })
})
test('seed income survives retries and losses and a duplicate event never grants credit', () => {
  const store = guest()
  const w = worlds[1]
  const a = simple()
  beginRound(a, w, store)
  a.picked.add(8)
  assert.equal(reward('seed', store, a).amount, 1)
  assert.equal(reward('seed', store, a), null)
  reward('ants', store, a)
  finishRound(a, 'lost', store)
  assert.equal(reward('seed', store, a), null)
  const b = simple()
  beginRound(b, w, store)
  b.picked.add(8)
  reward('seed', store, b)
  finishRound(b, 'won', store)
  const data = wardrobe(store)
  assert.equal(data.seeds, 2)
  assert.equal(data.earned, 5)
  assert.equal(data.coins, 5)
  assert.equal(data.rounds, 2)
  assert.deepEqual(
    data.history.map((p) => [p.num, p.seeds, p.bonus, p.status]),
    [
      [2, 1, 0, 'won'],
      [1, 1, 3, 'lost'],
    ],
  )
})
test('a saved journey continues in the same wallet row even after 50 short games', () => {
  const store = guest()
  const w = destination(worlds[1], true)
  const make = () => new Run(() => {}, w.map, { bird: 'macaw', food: 'seed', long: true })
  const first = make()
  beginRound(first, w, store)
  first.picked.add(0)
  reward('seed', store, first)
  const save = JSON.parse(JSON.stringify(first.trip.saved))
  for (let i = 0; i < 50; i++) {
    const run = simple()
    beginRound(run, worlds[0], store)
    finishRound(run, 'won', store)
  }
  const resumed = make()
  assert.ok(resumed.trip.restore(save, ground))
  beginRound(resumed, w, store)
  assert.equal(wardrobe(store).rounds, 51)
  assert.equal(currentRound(resumed, store).num, 1)
  assert.equal(reward('seed', store, resumed), null)
  resumed.picked.add(1)
  reward('seed', store, resumed)
  assert.equal(currentRound(resumed, store).seeds, 2)
  finishRound(resumed, 'won', store)
  assert.equal(wardrobe(store).history.length, 30)
  resumed.reset()
  beginRound(resumed, w, store)
  assert.equal(currentRound(resumed, store).num, 52)
})
test('opening a legacy checkpoint starts tracking at the next newly picked seed', () => {
  const store = guest()
  const game = simple(true)
  game.picked = new Set([1, 2, 3])
  beginRound(game, worlds[0], store)
  assert.equal(reward('seed', store, game), null)
  game.picked.add(4)
  reward('seed', store, game)
  assert.equal(wardrobe(store).earned, 1)
  assert.equal(wardrobe(store).seeds, 1)
})
