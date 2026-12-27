import test from 'node:test'
import { worlds } from '../src/worlds.js'
import assert from 'node:assert/strict'
import { Run, WALK, CRUISE, SPRINT, dist, ground, nearPad, obstacleDistance } from '../src/course.js'
import { islands, bridges, exit, feathers, obstacles, transfers } from '../src/map.js'

const DT = 1 / 120
const north = { x: 0, z: -1 }
const island = Object.fromEntries(islands.map((i) => [i.id, i]))

function session() {
  const events = []
  const run = new Run((name, detail) => events.push({ name, detail }))
  return { run, events, of: (name) => events.filter((e) => e.name === name) }
}

function advance(run, seconds, input = {}) {
  for (let i = 0; i < Math.round(seconds / DT); i++) run.tick(DT, input)
}

function until(run, ready, controls = () => ({})) {
  for (let i = 0; i < 12 / DT; i++) {
    if (ready()) return
    run.tick(DT, controls())
  }
  assert.fail(
    `Timed out at (${run.x.toFixed(2)}, ${run.z.toFixed(2)}), ` +
      `surface=${run.land?.id}, blocked=${run.blocked}, falls=${run.deaths}`,
  )
}

function close(actual, expected, tolerance = 1e-6) {
  assert.ok(Math.abs(expected - actual) <= tolerance, `expected ${expected}, got ${actual}`)
}

// Drive exclusively through the player controls, even when travelling between
// islands. Release the stick just before the destination and let the seed coast.
function travel(run, target) {
  until(
    run,
    () => run.done || dist(run, target) < 0.94,
    () => {
      const d = dist(run, target)
      const x = (target.x - run.x) / d,
        z = (target.z - run.z) / d
      if (!run.air && !run.spin) {
        for (const o of run.map.obstacles) {
          const ahead = (o.x - run.x) * x + (o.z - run.z) * z
          if (ahead > 0 && dist(o, run) < 2.72) run.press(o.kind === 'log' ? 'jump' : 'roll')
        }
      }
      return { x, z }
    },
  )
  advance(run, 0.55)
  close(run.speed, 0)
  if (!run.done) assert.ok(dist(run, target) < 0.45, 'missed the intended stopping place')
}

function cross(run, pair, back = false) {
  const [takeoff, landing, destination] = back ? [pair.q, pair.p, pair.a] : [pair.p, pair.q, pair.b]
  travel(run, takeoff)
  assert.equal(nearPad(run)?.dest, destination)
  const before = run.transfers
  run.press('jump')
  assert.equal(run.flight?.dest, destination)
  assert.ok(run.loose, 'the old seed should keep moving independently')
  run.press('jump')
  run.press('roll')
  until(run, () => run.flight?.t >= 0.45)
  assert.ok(run.y > Math.max(takeoff.y, landing.y) + 1)
  assert.equal(run.transfers, before)
  until(run, () => !run.flight)
  assert.equal(run.transfers, before + 1)
  assert.equal(run.land.id, destination)
  assert.equal(run.checkpoint.id, destination)
  assert.equal(run.air, false)
  close(run.y, landing.y)
  close(dist(run, landing), 0)
  advance(run, 0.7)
  assert.equal(run.loose, null)
}

test('standing still does not start the timer or move the seed', () => {
  const { run } = session()
  const start = { x: run.x, z: run.z }
  advance(run, 2)
  assert.equal(run.started, false)
  close(run.age, 0)
  close(dist(run, start), 0)
})

for (const [name, x, z] of [
  ['north', 0, -1],
  ['south', 0, 1],
  ['east', 1, 0],
  ['west', -1, 0],
  ['north-east', 1, -1],
  ['north-west', -1, -1],
  ['south-east', 1, 1],
  ['south-west', -1, 1],
]) {
  test(`travel ${name} at normal speed, then coast to rest`, () => {
    const { run } = session()
    const d = Math.hypot(x, z),
      input = { x: x / d, z: z / d }
    const start = { x: run.x, z: run.z }
    advance(run, 0.7, input)
    const travelled = dist(run, start)
    assert.ok(travelled > 4)
    close(run.x - start.x, input.x * travelled)
    close(run.z - start.z, input.z * travelled)
    close(run.speed, 8)
    advance(run, 0.08)
    assert.ok(run.speed > 0 && run.speed < CRUISE)
    assert.ok(dist(run, start) > travelled)
    advance(run, 0.5)
    close(run.speed, 0)
    const stopped = { x: run.x, z: run.z }
    advance(run, 1)
    close(dist(run, stopped), 0)
  })
}

test('walk, cruise and sprint accelerate to distinct limits and respond to steering', () => {
  assert.deepEqual([WALK, CRUISE, SPRINT], [3.1, 8, 14])
  for (const limit of [WALK, CRUISE, SPRINT]) {
    const { run } = session()
    run.tick(DT, { ...north, limit })
    assert.ok(run.speed > 0 && run.speed < limit)
    advance(run, 0.55, { ...north, limit })
    close(run.speed, limit)
    advance(run, 0.8, { x: 1, z: 0, side: 1, limit: WALK })
    close(run.vx, WALK)
    close(run.vz, 0)
    assert.ok(run.bank > 0)
    advance(run, 0.6)
    close(run.bank, 0)
  }
})

test('the five piers have continuous centre lines, slopes, and exposed sides', () => {
  assert.equal(bridges.length, 5)
  for (const b of bridges) {
    const dx = b.x2 - b.x1,
      dz = b.z2 - b.z1,
      length = Math.hypot(dx, dz)
    for (let i = 0; i <= 100; i++) {
      const t = i / 100
      const surface = ground(b.x1 + t * dx, b.z1 + t * dz)
      assert.ok(surface, `gap between ${b.a} and ${b.b}`)
      if (surface.id === 'pier') close(surface.y, b.y1 + t * (b.y2 - b.y1))
    }
    const x = b.x1 + dx / 2,
      z = b.z1 + dz / 2
    for (const side of [-1, 1]) {
      const offset = ((b.width / 2 + 0.3) * side) / length
      assert.equal(ground(x + dz * offset, z - dx * offset), null)
    }
  }
})

test('a jump rises once, does not double-jump or roll in midair, and lands on the seed', () => {
  const { run, of } = session()
  const y = run.y
  run.press('jump')
  advance(run, 0.3, north)
  run.press('jump')
  run.press('roll')
  assert.ok(run.air && run.y > y + 1.6)
  until(run, () => !run.air)
  close(run.y, y)
  assert.equal(of('jump').length, 1)
  assert.equal(of('roll').length, 0)
  assert.equal(of('land').length, 1)
})

test('a blocked log needs a jump and the low branch needs a roll', () => {
  const { run, of } = session()
  until(
    run,
    () => run.blocked === 'log',
    () => north,
  )
  const atLog = run.z
  run.press('roll')
  advance(run, 1, north)
  close(run.z, atLog)
  run.press('jump')
  until(
    run,
    () => run.blocked === 'gate',
    () => north,
  )
  const atGate = run.z
  assert.ok(atGate < atLog - 10)
  run.press('jump')
  advance(run, 1.1, north)
  close(run.z, atGate)
  run.press('roll')
  run.press('roll')
  advance(run, 0.5, north)
  assert.ok(run.spin > 0 && run.z < atGate - 2)
  advance(run, 0.5, north)
  assert.equal(run.spin, 0)
  assert.equal(of('roll').length, 2)
  assert.equal(run.deaths, 0)
})

test('a fall returns to the saved island without losing or duplicating seeds or feathers', () => {
  const { run, of } = session()
  travel(run, island.hub)
  assert.equal(run.checkpoint.id, 'hub')
  assert.equal(run.feathers.size, 1)
  until(
    run,
    () => run.fall > 0,
    () => ({ x: 1, z: 0, limit: SPRINT }),
  )
  const picked = new Set(run.picked),
    saved = new Set(run.feathers)
  assert.ok(picked.size > 0)
  run.press('jump')
  until(run, () => !run.fall)
  assert.equal(run.deaths, 1)
  assert.equal(of('respawn').length, 1)
  assert.equal(run.land.id, 'hub')
  close(dist(run, run.checkpoint), 0)
  close(run.y, island.hub.y)
  close(run.speed, 0)
  assert.deepEqual(run.picked, picked)
  assert.deepEqual(run.feathers, saved)
  run.press('roll')
  until(run, () => run.recovery <= 0)
  assert.equal(run.spin, 0)
  travel(run, island.hub)
  assert.equal(of('feather').length, 1)
  assert.equal(of('pickup').length, run.picked.size)
})

test('entering the hub from a side bridge never sets the checkpoint inside a barrier', () => {
  for (const side of [island.west, island.east]) {
    const { run } = session()
    travel(run, side)
    close(dist(run.checkpoint, side), 0)
    const length = dist(side, island.hub)
    until(
      run,
      () => run.checkpoint.id === 'hub',
      () => ({
        x: (island.hub.x - side.x) / length,
        z: (island.hub.z - side.z) / length,
      }),
    )
    const cp = run.checkpoint
    assert.equal(ground(cp.x, cp.z)?.id, 'hub')
    for (const o of obstacles) {
      const { over, along } = obstacleDistance(cp, o)
      assert.ok(!over || Math.abs(along) >= 1.48)
    }
  }
})

test('the arch stays locked before three feathers and every seed transfer works both ways', () => {
  const { run, of } = session()
  travel(run, island.east)
  travel(run, island.start)
  travel(run, island.hub)
  for (const t of transfers) cross(run, t)
  travel(run, exit)
  assert.equal(run.feathers.size, 2)
  assert.equal(run.done, false)
  for (const t of [...transfers].reverse()) cross(run, t, true)
  assert.equal(run.land.id, 'hub')
  assert.equal(run.transfers, 6)
  assert.equal(of('checkpoint').length, 6)
  assert.equal(of('finish').length, 0)
  assert.equal(run.deaths, 0)
})

test('a player can earn the three feathers and finish through the arch using only controls', () => {
  const { run, events, of } = session()
  for (const id of ['west', 'hub', 'east', 'hub']) travel(run, island[id])
  assert.deepEqual(run.feathers, new Set(feathers.map((f) => f.i)))
  assert.equal(of('feather').length, 3)
  assert.equal(run.done, false)
  for (const t of transfers) cross(run, t)
  travel(run, exit)
  assert.equal(run.done, true)
  assert.ok(dist(run, exit) < 1.2)
  assert.equal(run.deaths, 0)
  assert.equal(run.transfers, 3)
  assert.equal(of('pickup').length, run.picked.size)
  assert.equal(of('finish').length, 1)
  const age = run.age,
    eventCount = events.length
  run.press('jump')
  run.press('roll')
  advance(run, 1, north)
  assert.equal(run.age, age)
  assert.equal(events.length, eventCount)
  run.reset()
  assert.deepEqual(run, new Run(run.emit))
})

const routes = {
  home: [[-31, 2.8], 'west', [-31, -28], 'hub', [31, -28], 'east', [31, -28], 'hub'],
  forest: [[0, -12], 'west', 'east', [0, -12], 'hub'],
  snow: [[0, -5], [-11, -11], 'west', 'east', [11, -68], 'hub'],
  island: ['west', 'hub', 'east', 'hub'],
}
for (const world of worlds) {
  test(world.id + ' has a complete route across all feathers and launches', () => {
    const { map } = world,
      run = new Run(() => {}, map)
    assert.equal(ground(run.x, run.z, map).id, 'start')
    assert.deepEqual(
      map.seeds.map((s) => s.id),
      map.seeds.map((_, i) => i),
    )
    for (const dest of routes[world.id]) {
      travel(
        run,
        typeof dest === 'string' ? map.islands.find((o) => o.id === dest) : { x: dest[0], z: dest[1] },
      )
    }
    assert.equal(run.feathers.size, 3)
    for (const pair of map.transfers) cross(run, pair)
    travel(run, map.exit)
    assert.ok(run.done)
    assert.equal(run.transfers, map.transfers.length)
    assert.equal(run.deaths, 0)
    assert.ok(run.picked.size > 10)
  })
}
test('the house has open doors and recovers from impacts with walls and furniture', () => {
  const map = worlds.find((w) => w.id === 'home').map
  const run = new Run(() => {}, map)
  until(run, () => run.crash, () => ({ x: 0, z: 1 }))
  assert.equal(run.crash.kind, 'building')
  assert.ok(run.z > 14 && run.z < 16)
  advance(run, 1.5)
  assert.ok(!run.crash && run.z < 14 && run.land)
  assert.equal(run.deaths, 0)
  run.reset()
  travel(run, { x: -7.5, z: 2.8 })
  until(run, () => run.crash, () => north)
  assert.equal(run.crash.kind, 'furniture')
  assert.ok(run.z > -4.25 && run.z < -3)
  advance(run, 1.5)
  assert.ok(!run.crash && run.z > -3 && run.land)
  assert.equal(run.speed, 0)
  run.reset()
  travel(run, { x: 31, z: 2.8 })
  assert.equal(run.land.id, 'east')
  advance(run, 1.7, north)
  assert.equal(run.blocked, 'gate')
  run.press('roll')
  advance(run, 0.66, north)
  assert.ok(run.z < -7)
})
