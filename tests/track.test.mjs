import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Track } from '../src/track.js'

const puzzles = {
  home: {
    moves: [1, 2, 2, 5, 4, 3, 6, 7, 8],
    periods: [2, 2, 4, 4, 2, 4, 4, 2, 2],
  },
  snow: {
    moves: [3, 6, 6, 6, 7, 4, 1, 1, 2, 2, 5, 8, 8],
    periods: [4, 4, 4, 2, 2, 2, 4, 4, 4],
  },
}

for (const [scene, { moves, periods }] of Object.entries(puzzles)) {
  test(scene + ' tracks only matching ports from the start to the flag', () => {
    const puzzle = new Track(scene)
    const initial = puzzle.tile(0)
    assert.equal(puzzle.connected, 1)
    assert.match(initial, /起点/)
    assert.match(puzzle.tile(8), /终点/)
    // The village starts with a bend. Its first turn still admits cargo
    // from the west, even though its other end now runs into the top edge.
    const disconnect = scene === 'snow' ? 2 : 1
    for (let i = 0; i < disconnect; i++) puzzle.turn(0)
    assert.equal(puzzle.connected, 0)
    assert.equal(puzzle.hint(), 0)
    for (let i = disconnect; i < periods[0]; i++) puzzle.turn(0)
    assert.equal(puzzle.tile(0), initial)

    for (const i of moves.slice(0, -1)) {
      assert.equal(puzzle.turn(i), false)
      assert.equal(puzzle.done, false)
      assert.ok(puzzle.connected < 9)
    }
    assert.equal(puzzle.connected, 8)
    assert.equal(puzzle.turn(8), true)
    assert.equal(puzzle.connected, 9)
    assert.equal(puzzle.done, true)
    assert.equal(puzzle.hint(), -1)
    for (let i = 0; i < 9; i++) {
      const svg = puzzle.tile(i)
      assert.match(svg, /^<svg.*width="100%" height="100%"/)
      assert.match(svg, /已连通/)
      assert.match(svg, /#ff9c19/)
      assert.doesNotMatch(svg, /NaN|undefined|<script/)
      assert.equal(puzzle.turn(i), true)
      assert.equal(puzzle.tile(i), svg)
    }
  })

  test(scene + ' hints finish from every possible tile orientation', () => {
    // Rotate the first straight segment last. Its initial orientation cuts
    // the route, so the end lock cannot interfere while constructing a board.
    const blocker = moves[0]
    const states = periods.reduce((p, n) => p * n, 1)
    const target = periods.map((_, i) => moves.filter((k) => k === i).length)
    for (let state = 0; state < states; state++) {
      const puzzle = new Track(scene)
      let code = state,
        remaining = 0
      const turns = periods.map((period, i) => {
        const count = code % period
        code = Math.floor(code / period)
        remaining += (target[i] - count + period) % period
        return count
      })
      for (let i = 0; i < 9; i++) {
        if (i !== blocker) for (let n = 0; n < turns[i]; n++) puzzle.turn(i)
      }
      if (turns[blocker]) puzzle.turn(blocker)
      assert.equal(puzzle.done, remaining === 0)
      while (remaining > 0) {
        const hint = puzzle.hint()
        assert.ok(hint >= 0 && hint <= 8)
        assert.equal(puzzle.turn(hint), --remaining === 0)
      }
      assert.equal(puzzle.connected, 9)
    }
  })
}

test('separate boards keep their own rotations and reject invalid cells', () => {
  const a = new Track('home'),
    b = new Track('home')
  a.turn(0)
  assert.equal(b.connected, 1)
  assert.notEqual(a.tile(0), b.tile(0))
  for (const value of [-1, 9, 1.5, NaN]) {
    assert.throws(() => a.turn(value), RangeError)
    assert.throws(() => a.tile(value), RangeError)
  }
  assert.throws(() => new Track('forest'), RangeError)
})
