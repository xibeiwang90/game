import { strict as assert } from 'node:assert'
import { Run, dist, CRUISE, SPRINT } from '../src/course.js'
import { worlds } from '../src/worlds.js'
import { destination } from '../src/journeys.js'
import { birds, foods } from '../src/roster.js'
export const trials = worlds.map((w) => destination(w, true, true))
export function dash(w, bird = 'macaw', food = 'seed', limit = CRUISE) {
  const events = [],
    log = [],
    r = new Run(
      (name, p) => {
        if (['warning', 'evade', 'spill', 'finish'].includes(name))
          log.push([name, p?.type ?? p, r.age.toFixed(2)])
      },
      w.map,
      { bird, food, story: true, long: true, dodge: true },
    )
  let yaw = 0,
    walking = false,
    travelled = 0,
    prev = 0
  function walk(v) {
    if (walking !== v) events.push([v ? 'go' : 'stop'])
    walking = v
  }
  function step(n) {
    if (events.at(-1)?.[0] === 'wait') events.at(-1)[1] += n
    else events.push(['wait', n])
    for (let j = 0; j < n * 9; j++) {
      const { x, z, flight } = r
      r.tick(1 / 120, walking ? { x: Math.sin(yaw), z: -Math.cos(yaw), limit } : {})
      if (!flight) travelled += Math.hypot(r.x - x, r.z - z)
    }
  }
  function face() {
    events.push(['c'])
    yaw = r.trip.heading
  }
  function action(key) {
    r.press(key)
    events.push([key === 'roll' ? 'j' : 'Space'])
  }
  step(16)
  const captured = new Set()
  for (let i = 0; !r.done; i++) {
    const a = r.ride.attack,
      q = r.trip,
      d = dist(q.aim, r)
    if (i * 0.075 > (2 * w.metrics.length) / limit || r.deaths || r.ride.down)
      throw Error(
        [
          bird,
          food,
          w.id,
          'at',
          q.next,
          r.x,
          r.y,
          r.z,
          'goal',
          q.goal.x,
          q.goal.z,
          'stalled',
          r.blocked,
          'trace',
          JSON.stringify(log),
        ].join(' '),
      )
    if (r.flight) {
      step(1)
      continue
    }
    if (q.next !== prev || (Math.abs(Math.sin((yaw - q.heading) / 2)) > 0.04 && d > 1)) {
      face()
      prev = q.next
    }
    if (q.goal.kind === 'launch' && r.launchPad && d < 2.7) {
      walk(false)
      action('jump')
      step(1)
      continue
    }
    if (r.ride.active) {
      const left = a.duration - a.time
      const shot = (suffix) => {
        const k = a.type + '-' + suffix
        if (!captured.has(k)) {
          captured.add(k)
          events.push(['snap', k])
        }
      }
      if (left < 1.1) shot('approach')
      if (left < 0.74) shot('danger')
      if (left < 0.28) shot('close')
      if (a.type === 'hand' && a.locked) {
        walk(false)
        step(1)
        continue
      }
      if (a.type === 'eagle' && left < 0.37 && !r.spin) action('roll')
      if (a.type === 'monster' && left < 0.42 && !r.air) action('jump')
    }
    walk(true)
    step(1)
  }
  walk(false)
  step(3)
  assert.ok(r.ride.passed)
  assert.equal(r.ride.avoided, w.map.dodge.waves.length)
  assert.equal(r.ride.hits, 0)
  assert.equal(r.ride.spills, 0)
  assert.equal(r.deaths, 0)
  assert.equal(r.feathers.size, 3)
  assert.equal(r.transfers, w.map.transfers.length)
  // Count the actual path after cutting bends, excluding stops and transfer flights.
  assert.ok(travelled >= SPRINT * 120, w.id + ' only covered ' + travelled + ' m')
  assert.ok(r.age >= 120, w.id + ' finished too early at ' + r.age)
  return { events, r, seconds: r.age }
}
if (process.argv[1]?.replaceAll('\\', '/').endsWith('/dodge-plan.mjs')) {
  for (const w of trials) {
    let count = 0
    for (const food of Object.keys(foods))
      for (const bird of Object.keys(birds)) {
        const { seconds } = dash(w, bird, food)
        const sprint = dash(w, bird, food, SPRINT)
        count++
        if (bird === 'macaw' && food === 'seed')
          console.log(w.id, seconds.toFixed(2), 'seconds, sprint', sprint.seconds.toFixed(2))
      }
    console.log('All', count, 'teams succeeded')
  }
}
