import test from 'node:test'
import assert from 'node:assert/strict'
import { Room } from '../server/room.mjs'
import { partyMap, partySeeds, partyZones } from '../src/party-map.js'
import { rangeOf } from '../src/ranges.js'
import { Run, ground } from '../src/course.js'
import { occupied, hitWood } from '../src/timber-collision.js'

function fixture({ duration = 180000, snapshot, at = snapshot?.savedAt ?? 1000000 } = {}) {
  const awards = [],
    sent = []
  const room = new Room({
    world: 'forest',
    duration,
    snapshot,
    now: () => at,
    send: (to, msg) => sent.push({ to, ...structuredClone(msg) }),
    dirty: () => {},
    award: (user, reward) => awards.push({ user, ...reward }),
  })
  const advance = (ms) => {
    at += ms
    room.tick()
  }
  const last = (to, type = 'state') => sent.findLast((p) => p.to === to && p.type === type)
  const mine = (name) => last(name).players.find((p) => p.user === name)
  const ready = (...names) => {
    for (const name of names) room.message(name, { type: 'ready', ready: true })
    room.message(names[0], { type: 'start' })
    advance(3000)
  }
  const move = (user, z, x = mine(user).x, y = 0, props = {}) => {
    const raceId = mine(user).racing ? last(user).race.id : ''
    room.message(user, { type: 'move', x, y, z, raceId, ...props })
  }
  function walk(user, z, x = 0) {
    const from = mine(user)
    const steps = Math.ceil(Math.hypot(z - from.z, x - from.x))
    for (let k = 1; k <= steps; k++) {
      move(user, from.z + ((z - from.z) * k) / steps, from.x + ((x - from.x) * k) / steps)
      advance(100)
    }
  }
  return { room, advance, last, ready, move, walk, mine, awards, sent }
}

test('shared forest path and wind gates match the client, every airborne snack has clear space', () => {
  const map = rangeOf({ id: 'forest' }).map
  assert.deepEqual(partyMap.rings, map.rings)
  assert.deepEqual(partyMap.bridges, map.bridges)
  assert.deepEqual(partySeeds().slice(0, map.seeds.length), map.seeds)
  const r = new Run(() => {}, map)
  r.wing = { age: 1 }
  for (const race of [false, true]) {
    const seeds = partySeeds(race)
    assert.ok(seeds.some((p) => p.air))
    assert.ok(seeds.some((p) => !p.air))
    for (const [i, p] of seeds.entries()) {
      assert.equal(p.id, i)
      if (!p.air) continue
      const y = p.y - 2.29
      r.land = ground(p.x, p.z, map)
      if (r.land) assert.ok(r.land.y < y)
      assert.ok(!occupied(r, p.x, y, p.z))
      assert.ok(!hitWood(r.wood, p.x, y, p.z))
    }
  }
})

test('only valid trajectories count; same seed, one credit, one winner and one refresh', () => {
  const { room, walk, last, mine, move, advance, awards, sent } = fixture()
  room.join('甲')
  room.join('乙')
  room.message('甲', {
    type: 'hello',
    user: '乙',
    bird: 'budgie',
    food: 'seed',
    outfit: { eyes: 'round', bad: 'script' },
  })
  assert.deepEqual(mine('甲').outfit, { eyes: 'round' })
  room.message('乙', { type: 'hello', bird: { toString: 'bad' }, food: [], outfit: null })
  assert.equal(mine('乙').bird, 'macaw')
  room.message('乙', { type: 'pickup', id: 370, user: '甲', amount: 999 })
  move('乙', -60)
  assert.equal(last('乙', 'correct').z, 2.8)
  move('乙', NaN)
  move('乙', -40, 0, -3)
  advance(100)
  assert.equal(awards.length, 0)
  walk('甲', -4)
  walk('乙', -4)
  assert.equal(mine('甲').score, 1)
  assert.equal(mine('乙').score, 0)
  assert.deepEqual(last('乙').hidden, [370])
  assert.equal(awards.length, 1)
  assert.equal(sent.filter((p) => p.type === 'pickup').length, 2)
  assert.equal(last('乙', 'pickup').boost, true)
  advance(40_000)
  assert.deepEqual(last('乙').hidden, [])
  move('乙', -4)
  assert.equal(awards.length, 1)
  walk('乙', 0)
  walk('乙', -4)
  assert.equal(awards.length, 2)
  assert.notEqual(awards[0].id, awards[1].id)
  assert.equal(awards[1].user, '乙')
})

test('ready pair enters a separate race, spectators still collect, bonuses settle once and preserve world ranks', () => {
  const { room, ready, mine, last, move, walk, advance, awards, sent } = fixture({ duration: 20000 })
  for (const n of ['甲', '乙', '丙']) room.join(n)
  walk('甲', -4)
  walk('甲', -2)
  ready('甲', '乙')
  const race = last('甲').race
  assert.deepEqual(race.entrants, ['甲', '乙'])
  assert.equal(mine('甲').score, 0)
  assert.equal(mine('甲').z, 4)
  assert.equal(last('甲').target.name, partyZones[0].name)
  assert.equal(last('丙').players.length, 1)
  assert.ok(!mine('丙').racing)
  assert.equal(last('乙').players.length, 2)
  assert.deepEqual(last('乙').hidden, [])
  assert.deepEqual(last('丙').hidden, [370])
  move('甲', -1, 0, 0, { raceId: '' })
  advance(100)
  assert.equal(mine('甲').z, 4)
  walk('甲', 0)
  walk('乙', 0)
  walk('甲', -4)
  walk('乙', -11)
  walk('甲', -18)
  assert.equal(mine('甲').score, 2)
  assert.equal(mine('乙').score, 1)
  assert.deepEqual(last('丙').hidden, [370])
  walk('丙', -11)
  assert.equal(mine('丙').score, 1)
  assert.equal(last('丙', 'pickup').user, '丙')
  assert.notEqual(last('乙', 'pickup').user, '丙')
  advance(1000)
  assert.equal(last('甲').target.name, partyZones[1].name)
  advance(20000)
  const result = last('乙', 'result')
  assert.deepEqual(result.results, [
    { user: '甲', score: 2, bonus: 8, rank: 1 },
    { user: '乙', score: 1, bonus: 3, rank: 2 },
  ])
  assert.equal(last('丙', 'result'), undefined)
  assert.equal(mine('甲').score, 1)
  assert.equal(mine('甲').z, -2)
  assert.equal(last('乙').race, null)
  assert.deepEqual(
    last('丙').worldScores.map((p) => p.score),
    [1, 1, 0],
  )
  assert.equal(awards.filter((p) => p.id === race.id).length, 2)
  assert.ok(awards.find((p) => p.user === '甲' && p.champion))
  room.message('甲', { type: 'ack', id: result.id })
  room.leave('甲')
  room.join('甲')
  room.leave('乙')
  room.join('乙')
  assert.equal(sent.filter((s) => s.to === '甲' && s.type === 'result').length, 1)
  assert.equal(sent.filter((s) => s.to === '乙' && s.type === 'result').length, 2)
  assert.equal(awards.filter((p) => p.id === race.id).length, 2)
})

test('countdown, no bonus for idle players, ready checks and capacity', () => {
  const { room, advance, move, mine, awards, last } = fixture({ duration: 5000 })
  for (const n of ['甲', '乙', '丙', '丁']) assert.equal(room.join(n), true)
  assert.equal(room.join('戊'), false)
  room.message('甲', { type: 'start' })
  assert.ok(last('甲', 'error'))
  room.message('甲', { type: 'ready', ready: true })
  room.message('甲', { type: 'start' })
  assert.equal(last('甲').race, null)
  room.message('乙', { type: 'ready', ready: true })
  room.message('乙', { type: 'start' })
  move('甲', 3)
  advance(2000)
  assert.equal(mine('甲').z, 4)
  advance(6000)
  assert.equal(last('乙').race, null)
  assert.deepEqual(awards, [])
  assert.ok(last('甲', 'result').results.every((r) => !r.bonus))
})

test('valid tie earns two champion awards; early quit does not', () => {
  const { room, advance, awards, walk, last, ready } = fixture({ duration: 5000 })
  room.join('甲')
  room.join('乙')
  ready('甲', '乙')
  walk('甲', 0)
  walk('乙', 0)
  walk('甲', -4)
  walk('乙', -11)
  advance(5000)
  assert.equal(awards.filter((p) => p.champion && p.amount === 8).length, 2)
  ready('甲', '乙')
  walk('甲', 0)
  walk('乙', 0)
  walk('甲', -4)
  walk('乙', -11)
  room.message('甲', { type: 'quit' })
  assert.equal(last('乙').race, null)
  assert.equal(awards.filter((p) => p.champion).length, 2)
})

test('disconnect, restore and expired race seats are independent of socket presence', () => {
  const { room, ready, last, walk, advance, mine } = fixture()
  room.join('甲')
  room.join('乙')
  room.join('丙')
  ready('甲', '乙', '丙')
  walk('乙', -4)
  const { endAt } = last('甲').race
  room.leave('乙')
  assert.equal(last('甲').players.find((p) => p.user === '乙').online, false)
  advance(19000)
  room.join('乙')
  assert.equal(mine('乙').score, 1)
  assert.equal(last('甲').race.endAt, endAt)
  room.leave('乙')
  advance(30001)
  room.join('乙')
  assert.equal(mine('乙').racing, false)
  assert.deepEqual(last('丙').race.entrants, ['甲', '丙'])
  room.kick('甲')
  assert.equal(last('丙').race, null)
  assert.ok(!last('乙').worldScores.some((p) => p.user === '甲'))
  walk('乙', -4)
  room.leave('乙')
  room.leave('丙')
  const restored = fixture({ snapshot: room.dump() })
  restored.advance(150000)
  restored.room.join('乙')
  assert.equal(restored.mine('乙').score, 1)
  assert.deepEqual(restored.last('乙').hidden, [])
  assert.equal(restored.mine('乙').z, -4)
})

test('a cold restart restores a live race only inside the original reconnect window', () => {
  const { room, ready, walk } = fixture()
  room.join('甲')
  room.join('乙')
  ready('甲', '乙')
  walk('甲', 0)
  walk('乙', 0)
  walk('甲', -4)
  walk('乙', -11)
  const snapshot = room.dump()
  const resumed = fixture({ snapshot: structuredClone(snapshot), at: snapshot.savedAt + 17000 })
  resumed.room.join('甲')
  resumed.room.join('乙')
  assert.equal(resumed.mine('乙').score, 1)
  assert.equal(resumed.mine('甲').racing, true)
  assert.deepEqual(resumed.awards, [])
  const abandoned = fixture({ snapshot, at: snapshot.savedAt + 190000 })
  abandoned.room.join('甲')
  assert.equal(abandoned.mine('甲').racing, false)
  assert.equal(abandoned.mine('甲').score, 0)
  assert.deepEqual(abandoned.awards, [])
})

test('a 300 ms network stall permits queued sprint samples without granting unlimited travel', () => {
  const { room, advance, mine, move, last } = fixture()
  room.join('甲')
  const start = mine('甲')
  const airborne = { wing: true, air: true, speed: 27.3 }
  move('甲', start.z, start.x, start.y, airborne)
  // Four 100 ms packets arrive together, including ascent at 13 m/s.
  advance(400)
  for (let i = 1; i <= 4; i++) move('甲', start.z - i * 2.73, 0, i * 1.3, airborne)
  advance(0)
  assert.equal(last('甲', 'correct'), undefined)
  const after = mine('甲')
  assert.equal(after.z, start.z - 4 * 2.73)
  assert.equal(after.y, 5.2)

  // Spending a backlog must not mint more distance. Test each axis without
  // advancing the clock, including many individually plausible packets.
  for (let i = 1; i <= 100; i++) move('甲', after.z, i / 4, after.y, airborne)
  advance(0)
  const side = mine('甲')
  assert.ok(side.x <= 10.45)
  assert.equal(last('甲', 'correct').x, side.x)
  for (let i = 1; i <= 100; i++) move('甲', side.z, side.x, after.y + i / 4, airborne)
  advance(0)
  assert.ok(mine('甲').y <= after.y + 6)
  assert.equal(last('甲', 'correct').y, mine('甲').y)
  move('甲', side.z, 300, 0, airborne)
  assert.equal(last('甲', 'correct').x, side.x)
})

test('real 120 Hz sprint through launch gate collects air seeds in both fields with race boost disabled', () => {
  for (const race of [false, true]) {
    const { room, ready, mine, advance, move, last, sent } = fixture()
    room.join('甲')
    room.join('乙')
    if (race) ready('甲', '乙')
    const map = rangeOf({ id: 'forest' }).map
    const run = new Run(() => {}, map, { bird: 'macaw', food: 'seed' })
    run.x = mine('甲').x
    run.z = mine('甲').z
    run.press('fly')
    for (let n = 1; n <= 360; n++) {
      run.tick(1 / 120, { x: 0, z: -1, limit: 14 })
      if (n % 12) continue
      const { x, y, z, stamina } = run
      const wing = !!run.wing
      move('甲', z, x, y, { wing, air: !!run.air, stamina })
      advance(100)
    }
    assert.equal(last('甲', 'correct'), undefined)
    assert.ok(mine('甲').score >= 1)
    const gateId = partySeeds(race).find((p) => p.air && p.z === -20).id
    const gate = sent.find((p) => p.type === 'pickup' && p.id === gateId)
    assert.ok(gate)
    assert.equal(gate.boost, !race)
  }
})

test('two, three and four simultaneous keyboard starts all have an accessible snack on foot or in flight', () => {
  const map = rangeOf({ id: 'forest' }).map
  for (const flight of [false, true])
    for (const count of [2, 3, 4]) {
      const { room, ready, move, mine, last, advance } = fixture({ duration: 3500 })
      const users = ['甲', '乙', '丙', '丁'].slice(0, count)
      for (const name of users) room.join(name)
      const arrivals = users.map((name) => [mine(name).x, mine(name).z].join(','))
      assert.equal(new Set(arrivals).size, count)
      ready(...users)
      const pilots = users.map((name) => {
        const run = new Run(() => {}, map, { bird: 'macaw', food: 'seed' })
        run.x = mine(name).x
        run.z = mine(name).z
        if (flight) run.press('fly')
        return run
      })
      for (let step = 1; step <= 360; step++) {
        pilots.forEach((run, i) => {
          run.tick(1 / 120, { x: 0, z: -1, limit: 8 })
          if (step % 12) return
          const { x, y, z, stamina } = run
          move(users[i], z, x, y, { wing: !!run.wing, air: !!run.air, stamina })
        })
        if (!(step % 12)) advance(100)
      }
      for (const name of users) {
        assert.equal(last(name, 'correct'), undefined)
        assert.ok(mine(name).score > 0)
      }
      advance(500)
      const result = last(users[0], 'result')
      assert.ok(result.results.every((p) => p.bonus === (p.rank === 1 ? 8 : 3)))
    }
})
