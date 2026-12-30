import { strict as assert } from 'node:assert'
import { Run, dist, ground, SPRINT, CRUISE } from '../src/course.js'
import { worlds } from '../src/worlds.js'
import { destination } from '../src/journeys.js'
import { stories } from '../src/tasks.js'
import { birds, foods } from '../src/roster.js'
export const stages = worlds.map((w) => destination(w, true))
export function plan(
  w,
  bird = 'cockatiel',
  food = 'cheese',
  sprint = false,
  variant = 8642,
  pace = 'normal',
  story = true,
) {
  const steps = []
  const r = new Run(() => {}, w.map, { bird, food, story, long: !w.map.short, balance: true, variant, pace }),
    q = r.trip
  r.beginAdventure(w.id)
  let heading = 0,
    travelled = 0,
    moving = false,
    previous = '',
    visited = 0,
    last = 0
  function push(k, n) {
    steps.push([k, n])
  }
  function walk(on) {
    if (moving !== on) {
      moving = on
      push(on ? 'go' : 'stop')
    }
  }
  function face() {
    heading = q.heading
    push('c')
  }
  function wait(n = 1) {
    if (steps.at(-1)?.[0] === 'wait') steps.at(-1)[1] += n
    else push('wait', n)
    const input = moving ? { x: Math.sin(heading), z: -Math.cos(heading), limit: sprint ? SPRINT : CRUISE } : {}
    for (let i = 0; i < 9 * n; i++) {
      const { x, z, flight } = r
      r.tick(1 / 120, input)
      if (!flight) travelled += Math.hypot(r.x - x, r.z - z)
    }
  }
  function act(k) {
    r.press(k)
    push(k === 'jump' ? 'Space' : 'j')
  }
  function check() {
    if (r.done) return
    if (r.age - last > 36 || r.deaths > 0 || r.vitals?.out)
      throw Error(
        [
          w.id,
          bird,
          food,
          'time',
          r.age,
          'point',
          q.next,
          q.goal.kind,
          q.goal.name,
          'position',
          r.x,
          r.y,
          r.z,
          'wall',
          r.blocked,
          'target',
          q.aim.x,
          q.aim.z,
          'deaths',
          r.deaths,
        ].join(' '),
      )
  }
  wait(16)
  while (!r.done) {
    check()
    const target = q.aim,
      k = q.goal.kind,
      d = dist(target, r)
    if (previous !== q.next + ':' + q.parts) {
      previous = q.next + ':' + q.parts
      last = r.age
      if (k !== 'end' && q.next !== visited) {
        visited = q.next
        push('scene', q.next)
      }
      face()
    }
    if (r.flight) {
      wait()
      continue
    }
    if (r.ride?.active) {
      const a = r.ride.attack
      if (a.style === 'hand' && a.locked) {
        walk(false)
        wait()
        continue
      }
      if (a.style !== 'hand' && a.duration - a.time < 0.41 && !r.spin && !r.air)
        act(a.style === 'eagle' ? 'roll' : 'jump')
    }
    const e = r.mischief?.event
    if (e && !e.resolved && e.eta > 0 && !r.spin && !r.air) {
      const hare = e.type === 'hare'
      if (e.eta < (hare ? 0.41 : 0.5)) act(hare ? 'roll' : 'jump')
    }
    if (r.nearby) {
      walk(false)
      const f = r.nearby
      r.vx = r.vz = r.speed = r.bank = 0
      r.award(f)
      push('help', stories[w.id].tasks[f.i][0])
      wait(2)
      continue
    }
    if (q.action) {
      walk(false)
      if (k === 'post' && r.speed > 1.3) {
        wait()
        continue
      }
      q.interact()
      push('f')
      wait(2)
      continue
    }
    if (k === 'launch' && r.launchPad && d < 2.85) {
      walk(false)
      if (!r.air) act('jump')
      wait(1)
      continue
    }
    if ((k === 'duck' || k === 'wind') && d < 4.4 && !r.air && !r.spin) act('roll')
    if (k === 'jump' && d < 4.6 && !r.air && !r.spin) act('jump')
    if (r.blocked && !r.spin && !r.air) act(r.blocked === 'log' ? 'jump' : 'roll')
    if (Math.abs(Math.sin((heading - q.heading) / 2)) > 0.043 && d > 1) face()
    walk(true)
    wait()
    if (r.age > 1300) throw Error('Stalled')
  }
  walk(false)
  wait(3)
  push('finish')
  assert.equal(r.transfers, w.map.transfers.length)
  assert.equal(r.feathers.size, w.map.race ? 0 : 3)
  assert.equal(r.deaths, 0)
  assert.equal(q.delivered, q.info.total)
  assert.ok(q.done)
  return { seconds: r.age, travelled, steps, r }
}

if (process.argv[1]?.replaceAll('\\', '/').endsWith('/routes.mjs')) {
  for (const w of stages) {
    const { seconds, r } = plan(w)
    console.log(
      w.name,
      seconds.toFixed(2),
      's',
      r.transfers,
      'flights',
      r.trip.delivered,
      'deliveries',
      w.metrics.length.toFixed(1),
      'm',
    )
    for (let i = 0; i < w.map.route.length; i++) {
      const p = w.map.route[i]
      assert.ok(ground(p.x, p.z, w.map), w.id + ' route ' + i + ' is not on the ground')
    }
    if (process.argv.includes('--all')) {
      let count = 0
      for (const bird of Object.keys(birds))
        for (const food of Object.keys(foods)) {
          plan(w, bird, food)
          plan(w, bird, food, true)
          count++
        }
      console.log(count, 'teams OK at cruising and sprint speeds')
    }
  }
}
