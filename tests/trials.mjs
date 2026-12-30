import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { plan, stages } from './routes.mjs'
import { timed, sprintCup, podium } from '../src/trials.js'
import { Run } from '../src/course.js'

const browser = await chromium.launch({
  channel: process.argv.includes('--edge') ? 'msedge' : 'chrome',
  headless: true,
  args: ['--mute-audio', '--enable-unsafe-swiftshader'],
})
const errors = []
try {
  const p = await browser.newPage({ viewport: { width: 980, height: 560 } })
  p.setDefaultTimeout(12000)
  p.on('pageerror', (err) => errors.push(err.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await p.addInitScript(() => {
    let t,
      q = []
    window.requestAnimationFrame = (cb) => q.push(cb)
    window.step = (n) => {
      t ??= performance.now()
      while (n--) {
        const set = q
        q = []
        t += 75
        for (const f of set) f(t)
      }
    }
  })
  const step = (n) => p.evaluate((n) => window.step(n), n)
  const el = (id) => p.locator('#' + id)
  const click = (id) => el(id).click()
  const shot = async (label) => {
    if (!process.argv.includes('--shots')) return
    await p.waitForTimeout(400)
    await p.screenshot({ path: '.tools/trials/' + label + '.jpg', quality: 93 })
  }
  await mkdir('.tools/trials', { recursive: true })
  const base = new URL('../index.html?scene=forest&mode=long&bird=cockatiel&food=cheese', import.meta.url)
  await p.goto(base.href)
  await el('start').waitFor()
  const record = new Run(() => {}, stages[1].map, {
    story: true,
    long: true,
    bird: 'cockatiel',
    food: 'cheese',
  })
  record.trip.advance()
  const saved = JSON.stringify(record.trip.saved)
  await p.evaluate((value) => {
    localStorage.setItem('parrot-long-walk-v1-forest', value)
    localStorage.setItem(
      'parrot-journal',
      JSON.stringify({ xp: 165, races: { 'home-0': { stars: 3, time: 18 } } }),
    )
  }, saved)
  await step(13)
  await click('profileOpen')
  await click('showRaces')
  await shot('select')
  assert.equal(await p.locator('#raceTrack button').count(), 12)
  assert.match(await p.locator('#cup-home-0 small').innerText(), /目标/)
  assert.equal(await p.locator('#cup-home-0 strong').innerText(), '★★★')
  await click('cup-home-0')
  const times = new Map()
  for (const stage of sprintCup) {
    const w = timed(
      stages.find((w) => w.id === stage.world),
      stage,
    )
    const { r, steps } = plan(w, 'cockatiel', 'cheese', true)
    const result = podium(r)
    assert.ok(result.time >= 120, stage.name)
    await el('pause').waitFor()
    assert.equal(await p.getAttribute('body', 'data-race'), 'true')
    await p.keyboard.down('Shift')
    let shotDone = false,
      elapsed = 0
    for (const [k, n] of steps) {
      if (k === 'wait') {
        elapsed += n
        await step(n)
        if (elapsed > 60 && !shotDone) {
          await shot(stage.id)
          shotDone = true
        }
      } else if (k === 'go') await p.keyboard.down('w')
      else if (k === 'stop') await p.keyboard.up('w')
      else if (k === 'finish') await step(26)
      else if (k !== 'scene') await p.keyboard.press(k)
    }
    await p.keyboard.up('Shift')
    if ((await p.getAttribute('body', 'data-mode')) !== 'win')
      console.log(await el('navigate').textContent(), errors)
    assert.equal(await p.getAttribute('body', 'data-mode'), 'win')
    const title = await el('winner').innerText()
    assert.ok(title.includes(stage.name), title)
    const label = result.time.toFixed(2) + ' 秒'
    assert.equal(await el('result').innerText(), label)
    assert.ok((await el('best').innerText()).includes('最佳 ' + label))
    times.set(stage.id, label)
    const book = await p.evaluate(() => JSON.parse(localStorage.getItem('parrot-journal')))
    const best = book.races[stage.id]
    assert.equal(best.time, result.time)
    if (stage === sprintCup[0]) {
      assert.equal(best.legacyTime, 18)
      assert.equal(best.stars, 3)
      assert.equal(book.xp, 165)
    } else assert.equal(best.stars, result.stars)
    assert.equal(await p.evaluate(() => localStorage.getItem('parrot-long-walk-v1-forest')), saved)
    console.log(stage.name, await el('result').innerText(), await el('resultLine').innerText())
    if (stage !== sprintCup.at(-1)) await click('next')
  }
  await shot('result')
  await click('winHome')
  await el('raceTrack').waitFor()
  await shot('medals')
  for (const [id, label] of times)
    assert.equal(await p.locator('#cup-' + id + ' small').innerText(), '最佳 ' + label)
  await click('showStamps')
  await click('prism')
  await click('showTrips')
  await click('resume-forest')
  await el('pause').waitFor()
  await step(5)
  assert.equal(await p.getAttribute('body', 'data-race'), 'false')
  assert.match(await el('atlasOpen').innerText(), /萤火虫/)
  assert.deepEqual(errors, [])
  console.log('12 time trials and original resume without save overwrite OK')
} finally {
  await browser.close()
}
