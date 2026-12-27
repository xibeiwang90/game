import test from 'node:test'
import assert from 'node:assert/strict'
import { Run, SPRINT } from '../src/course.js'
import { rangeOf } from '../src/ranges.js'
import { worlds } from '../src/worlds.js'

const dt = 1 / 120
function advance(run, seconds, input) {
  for (let i = 0; i < Math.round(seconds / dt); i++) run.tick(dt, input)
}

// Compare actual trajectories through landing, including the original instant jump.
function peak(hold, bird = 'lorikeet') {
  const run = new Run(undefined, undefined, { bird, food: 'seed' })
  let predicted = run.jumpHeight
  if (hold == null) run.press('jump')
  else {
    run.beginJump()
    advance(run, hold)
    assert.ok(run.charging && !run.air)
    assert.ok(run.jumpCharge >= 0 && run.jumpCharge <= 1)
    if (hold >= 0.65) assert.ok(run.jumpCharge > 0.999)
    predicted = run.jumpHeight
    run.releaseJump()
    assert.ok(!run.charging && run.air)
  }
  let top = 0
  for (let i = 0; run.air && i < 3 / dt; i++) {
    run.tick(dt)
    top = Math.max(top, run.y)
  }
  assert.ok(!run.air && run.y === run.land.y && top > 0)
  assert.ok(Math.abs(predicted - top) < 0.01)
  return top
}

test('hold duration controls peak height up to 0.65 s and keeps the macaw jump advantage', () => {
  const tap = peak(0)
  const medium = peak(0.32)
  const full = peak(0.65)
  assert.equal(tap, peak(null))
  assert.equal(tap, peak(0.05))
  assert.ok(tap < medium && medium < full)
  assert.ok(Math.abs(2 * tap - full) < 0.01)
  assert.ok(Math.abs(2 * peak(0, 'macaw') - peak(0.65, 'macaw')) < 0.01)
  assert.ok(Math.abs(full - peak(2)) < 1e-6)
  assert.ok(peak(0.32, 'macaw') > medium)
  assert.ok(peak(0.65, 'macaw') > full)
})

test('interrupted holds do not jump on a late key release', () => {
  for (const interrupt of ['cancelJump', 'respawn', 'reset', 'roll']) {
    const run = new Run()
    run.beginJump()
    advance(run, 0.4)
    assert.ok(run.jumpCharge > 0)
    if (interrupt === 'roll') run.press('roll')
    else run[interrupt]()
    advance(run, 1)
    assert.ok(!run.charging, interrupt)
    run.releaseJump()
    assert.ok(!run.air && !run.vy && !run.pending, interrupt)
  }
})

test('losing balance cancels a fully charged jump through recovery', () => {
  const run = new Run(undefined, rangeOf(worlds[1]).map, { food: 'seed' })
  run.beginJump()
  advance(run, 0.65, { z: -1, limit: SPRINT })
  assert.ok(run.jumpCharge > 0.999)
  advance(run, 0.525, { x: 0.866, z: 0.5, limit: SPRINT })
  advance(run, 0.8, { x: -0.866, z: 0.5, limit: SPRINT })
  assert.ok(run.ride.down && !run.charging)
  advance(run, 2)
  run.releaseJump()
  assert.ok(!run.ride.down && !run.air)
})

test('switching to wing flight discards jump charge even if released after landing', () => {
  const run = new Run(undefined, rangeOf(worlds[0]).map)
  run.beginJump()
  advance(run, 0.3)
  run.press('fly')
  assert.ok(run.wing && !run.charging)
  advance(run, 1)
  run.press('fly')
  advance(run, 2)
  assert.ok(!run.air && !run.wing)
  run.releaseJump()
  assert.ok(!run.air && !run.pending)
})

test('a second press in midair preserves only the pancake landing bounce', () => {
  for (const food of ['seed', 'pancake']) {
    const jumps = []
    const run = new Run(
      (event) => {
        if (event === 'jump') jumps.push(run.y)
      },
      undefined,
      { food },
    )
    run.beginJump()
    run.releaseJump()
    advance(run, 0.25)
    run.beginJump()
    advance(run, 0.25)
    run.releaseJump()
    assert.ok(!run.charging && run.air)
    advance(run, 2)
    assert.deepEqual(jumps, food === 'seed' ? [0] : [0, 0])
    assert.ok(!run.air && !run.bounce)
  }
})

test('transfer pads take off immediately and ignore the eventual release', () => {
  const run = new Run()
  const pad = run.pads[0]
  Object.assign(run, pad.at)
  run.beginJump()
  assert.equal(run.flight?.dest, pad.dest)
  assert.ok(!run.charging)
  advance(run, 1.5)
  run.releaseJump()
  assert.ok(!run.air && !run.flight)
  assert.equal(run.transfers, 1)
})
