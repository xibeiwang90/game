import { strict as assert } from 'node:assert'
import { chromium } from 'playwright-core'
import { mkdir } from 'node:fs/promises'
import { CRUISE, SPRINT } from '../src/course.js'
import { trials, dash } from './dodge-plan.mjs'

const sprint = process.argv.includes('--sprint')
const browser = await chromium.launch({
  channel: process.argv.includes('--edge') ? 'msedge' : 'chrome',
  headless: true,
  args: ['--mute-audio', '--enable-unsafe-swiftshader'],
})
await mkdir('.tools/dodge', { recursive: true })
const errors = []
let current, timer
try {
  const page = await Promise.race([
    browser.newPage({ viewport: { width: 1280, height: 720 } }),
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(Error('Browser took too long to open')), 12000)
    }),
  ])
  clearTimeout(timer)
  page.setDefaultTimeout(10000)
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url())
  })
  await page.addInitScript(() => {
    let now,
      frames = []
    window.requestAnimationFrame = (cb) => frames.push(cb)
    window.advance = (n) => {
      now ??= performance.now()
      while (n--) {
        const q = frames
        frames = []
        now += 75
        for (const f of q) f(now)
      }
    }
  })
  const step = (n) => page.evaluate((n) => window.advance(n), n)
  const by = (id) => page.locator('#' + id)
  const click = (id) => by(id).click()
  const key = (k) => page.keyboard.press(k)
  const snap = async (name) =>
    page.screenshot({ path: '.tools/dodge/' + current + '-' + name + '.jpg', quality: 94 })
  async function enter(id, food = 'seed') {
    current = id
    await page.goto(
      new URL('../index.html?mode=dodge&scene=' + id + '&bird=macaw&food=' + food, import.meta.url).href,
    )
    await by('start').waitFor()
    await step(10)
    await page.waitForTimeout(555)
    await snap('menu')
    assert.equal(await by('dodge').getAttribute('aria-pressed'), 'true')
  }
  for (const w of [...trials].sort((a, b) => Number(b.id === 'forest') - Number(a.id === 'forest'))) {
    const { events, r, seconds } = dash(w, 'macaw', 'seed', sprint ? SPRINT : CRUISE)
    await enter(w.id)
    await click('itinerary')
    await page.waitForTimeout(320)
    await snap('atlas')
    await key('Escape')
    await click('start')
    if (sprint) await page.keyboard.down('Shift')
    for (const [k, n] of events) {
      if (k === 'wait') await step(n)
      else if (k === 'go') await page.keyboard.down('w')
      else if (k === 'stop') await page.keyboard.up('w')
      else if (k === 'snap') await snap(n)
      else await key(k)
    }
    if (sprint) await page.keyboard.up('Shift')
    await snap('finish')
    await step(24)
    await page.waitForTimeout(345)
    await snap('result')
    assert.equal(await page.getAttribute('body', 'data-mode'), 'win')
    assert.match(
      await by('resultLine').innerText(),
      new RegExp('躲过 ' + r.ride.avoided + ' 次.*被击中 0 次.*摔倒 0 次'),
    )
    console.log(w.id, seconds.toFixed(1), 's', await by('resultLine').innerText())
  }
  await enter('forest', 'cheese')
  await click('start')
  await step(14)
  const hold = (k) => page.keyboard.down(k),
    release = (k) => page.keyboard.up(k)
  await hold('w')
  await step(39)
  await snap('hit')
  await step(6)
  await snap('down')
  await step(21)
  await step(63)
  await snap('caught')
  await release('w')
  await step(22)
  await key('Escape')
  await page.waitForTimeout(283)
  await snap('stats')
  assert.match(await by('summary').innerText(), /被击中\s*2/)
  await click('pauseHome')
  await click('long')
  await by('start').waitFor()
  assert.equal(await by('long').getAttribute('aria-pressed'), 'true')
  assert.equal(await page.evaluate(() => localStorage.getItem('parrot-long-walk-v1-forest')), null)
  await click('start')
  await step(14)
  assert.equal(await by('balance').isVisible(), true)
  await key('Escape')
  assert.equal(await by('toggleRide').isVisible(), false)
  await click('resume')
  await step(1)
  assert.equal(await by('balance').isVisible(), true)
  await hold('Shift')
  await hold('w')
  await step(8)
  await release('w')
  await hold('s')
  await step(4)
  await snap('tilt')
  await step(12)
  await snap('spilled')
  await release('s')
  await release('Shift')
  await step(28)
  await key('Escape')
  await click('pauseHome')
  await click('dodge')
  await by('start').waitFor()
  assert.equal(await by('dodge').getAttribute('aria-pressed'), 'true')
  assert.deepEqual(errors, [])
  console.log('hits, mode switches, separate saves, long mode balance OK')
} catch (err) {
  console.error(current, errors)
  throw err
} finally {
  clearTimeout(timer)
  await browser.close()
}
