// Browser coverage using only player controls. Advance the real requestAnimationFrame
// callbacks deterministically so a slow GPU cannot change the inputs.
import { launchPage } from './launch-page.mjs'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
const { browser, page } = await launchPage({ viewport: { width: 1280, height: 720 } })
const url = pathToFileURL(resolve('index.html')).href + '?mode=open&scene=forest&bird=macaw&food=seed'
const issues = []
page.on('pageerror', (e) => issues.push(e.message))
page.setDefaultTimeout(12000)
await page.addInitScript(() => {
  const q = new Map()
  let n = 0,
    t = performance.now()
  window.requestAnimationFrame = (fn) => {
    q.set(++n, fn)
    return n
  }
  window.cancelAnimationFrame = (id) => q.delete(id)
  window.advance = (ticks) => {
    while (ticks-- > 0) {
      const a = [...q.values()]
      q.clear()
      t += 75
      for (const fn of a) fn(t)
    }
  }
})
const wait = (n) => page.evaluate((n) => window.advance(n), n)
const read = async () =>
  page.evaluate(() => ({
    stars: Number(document.getElementById('health').getAttribute('aria-valuenow')),
    mode: document.body.dataset.mode,
    message: document.getElementById('message').textContent,
    trouble: document.getElementById('trouble').hidden ? '' : document.getElementById('trouble').textContent,
    coins: document.querySelector('#pocket b').textContent,
    shield: document.getElementById('guard').textContent.trim(),
  }))
const snap = async (name) => {
  const state = await read()
  console.log(name, state.stars, state.mode, state.shield, state.trouble, state.message)
  if (process.argv.includes('--shots'))
    await page.screenshot({ path: '.tools/health-' + name + '.jpg', quality: 88 })
  return state
}
const start = async () => {
  await page.goto(url)
  await page.locator('#start').click()
  await wait(13)
}
try {
  await start()
  assert.equal((await snap('start')).stars, 3)
  await page.keyboard.down('w')
  await wait(23)
  assert.equal((await snap('supply')).stars, 4)
  await wait(17)
  assert.match((await snap('warning')).trouble, /蚁队/)
  await wait(13)
  assert.equal((await snap('shield')).stars, 4)
  await wait(13)
  assert.match((await snap('hazard')).trouble, /翻滚/)
  await wait(11)
  let cur = await snap('hit')
  assert.equal(cur.stars, 3)
  await page.keyboard.up('w')
  assert.equal(cur.shield, '0/8')
  await page.locator('#pause').click()
  await wait(12)
  assert.equal((await read()).mode, 'pause')
  await start()
  assert.equal((await snap('resume')).stars, 3)
  for (let attempt = 0; attempt < 5 && cur.stars; attempt++) {
    await page.keyboard.down('w')
    for (let i = 0; i < 25; i++) {
      await wait(4)
      if ((await read()).stars !== cur.stars) break
    }
    await page.keyboard.up('w')
    const next = await snap('life' + (cur.stars - 1))
    assert.equal(next.stars, cur.stars - 1)
    cur = next
    if (cur.stars) await wait(38)
  }
  assert.equal(cur.mode, 'faint')
  await wait(22)
  assert.equal((await snap('end')).mode, 'lost')
  await page.locator('#retryRun').click()
  await wait(16)
  const reset = await snap('restart')
  assert.equal(reset.stars, 3)
  assert.equal(reset.mode, 'play')
  assert.equal(reset.coins, cur.coins)
  assert.equal(reset.shield, '护盾')
  assert.deepEqual(issues, [])
  console.log('Supplies, shield, obstacle cue, pause, save, zero, game over and restart passed.')
} finally {
  await browser.close()
}
