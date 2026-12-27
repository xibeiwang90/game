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
  await p.evaluate((value) => localStorage.setItem('parrot-long-walk-v1-forest', value), saved)
  await step(13)
  await click('profileOpen')
  await click('showRaces')
  await shot('select')
  assert.equal(await p.locator('#raceTrack button').count(), 12)
  await click('cup-home-0')
  for (const stage of sprintCup) {
    const w = timed(
      stages.find((w) => w.id === stage.world),
      stage,
    )
    const { r, steps } = plan(w)
    const result = podium(r)
    await el('pause').waitFor()
    assert.equal(await p.getAttribute('body', 'data-race'), 'true')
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
    if ((await p.getAttribute('body', 'data-mode')) !== 'win')
      console.log(await el('navigate').textContent(), errors)
    assert.equal(await p.getAttribute('body', 'data-mode'), 'win')
    const title = await el('winner').innerText()
    assert.ok(title.includes(stage.name), title)
    assert.match(await el('result').innerText(), new RegExp(result.time.toFixed(2) + ' 秒'))
    const book = await p.evaluate(() => JSON.parse(localStorage.getItem('parrot-journal')))
    assert.equal(book.races[stage.id].stars, result.stars)
    assert.equal(await p.evaluate(() => localStorage.getItem('parrot-long-walk-v1-forest')), saved)
    console.log(stage.name, await el('result').innerText(), await el('resultLine').innerText())
    if (stage !== sprintCup.at(-1)) await click('next')
  }
  await shot('result')
  await click('winHome')
  await el('raceTrack').waitFor()
  await shot('medals')
  assert.equal(await p.locator('#raceTrack small', { hasText: '最佳' }).count(), 12)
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
