import { strict as assert } from 'node:assert'
import { chromium } from 'playwright-core'
import { mkdir } from 'node:fs/promises'
import { solve } from './solve.mjs'
import { plan, stages } from './routes.mjs'
import { stories } from '../src/tasks.js'

const args = process.argv.slice(2),
  shots = args.includes('--shots')
const selected = stages.filter((w) => args.includes(w.id))
if (shots) await mkdir('.tools/long', { recursive: true })
async function launch() {
  // Retry only opening a clean browser. Never retry gameplay or an assertion.
  for (let attempt = 0; ; attempt++) {
    const browser = await chromium.launch({
      channel: args.includes('--edge') ? 'msedge' : 'chrome',
      headless: true,
      args: ['--mute-audio', '--enable-unsafe-swiftshader'],
    })
    let timer
    try {
      const page = await Promise.race([
        browser.newPage({ viewport: shots ? { width: 1280, height: 720 } : { width: 740, height: 420 } }),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(Error('First tab')), 15000)
        }),
      ])
      return { browser, page }
    } catch (error) {
      await browser.close()
      if (attempt >= 2) throw error
    } finally {
      clearTimeout(timer)
    }
  }
}
const { browser, page } = await launch()
const errors = []
try {
  page.setDefaultTimeout(10000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url())
  })
  await page.addInitScript(() => {
    let now,
      q = []
    window.requestAnimationFrame = (cb) => q.push(cb)
    window.advance = (n) => {
      now ??= performance.now()
      while (n--) {
        const pending = q
        q = []
        now += 75
        for (const fn of pending) fn(now)
      }
    }
  })
  const step = (n) => page.evaluate((n) => window.advance(n), n)
  const key = (k) => page.keyboard.press(k)
  const control = (id) => page.locator('#' + id)
  const click = (id) => control(id).click()
  const mode = () => page.getAttribute('body', 'data-mode')
  const snap = async (name) => {
    if (shots) await page.screenshot({ path: '.tools/long/' + name + '.jpg', quality: 93 })
  }
  for (const w of selected.length ? selected : stages) {
    const { id } = w
    const { steps, seconds } = plan(w)
    await page.goto(
      new URL(
        '../index.html?scene=' + id + '&mode=long&variant=8642&bird=cockatiel&food=cheese',
        import.meta.url,
      ).href,
    )
    await control('start').waitFor()
    await step(8)
    if (shots) await page.waitForTimeout(615)
    await snap(id + '-menu')
    await click('itinerary')
    assert.equal(await page.locator('#stops li').count(), w.metrics.chapters.length)
    if (shots) await page.waitForTimeout(300)
    await snap(id + '-atlas')
    await key('Escape')
    await click('start')
    let prior = '',
      visited = 0,
      chapter = '',
      delay = 0,
      frames = 0
    const capture = async () => {
      if (!delay) return
      delay = 0
      await snap(id + '-' + visited + '-' + w.map.route[visited].kind)
    }
    try {
      for (const [k, n] of steps) {
        if (k === 'wait') {
          frames += n
          if (delay && n >= delay) {
            const d = delay
            await step(d)
            await capture()
            await step(n - d)
          } else {
            await step(n)
            delay = Math.max(0, delay - n)
          }
        } else if (k === 'scene') {
          visited = n
          const p = w.map.route[n]
          if (n === 1) await snap(id + '-play')
          if (p.name !== chapter) {
            chapter = p.name
            console.log(w.name, n, p.name)
            delay = 26
          }
          if (shots && p.kind !== 'path' && !delay) delay = 10
        } else if (k === 'go') await page.keyboard.down('w')
        else if (k === 'stop') await page.keyboard.up('w')
        else if (k === 'help') {
          assert.ok(await control('talk').isVisible())
          await key('f')
          await step(2)
          assert.equal(await mode(), 'quest')
          assert.equal(await control('panel').getAttribute('data-kind'), n)
          if (shots) await page.waitForTimeout(315)
          await snap(id + '-' + n)
          await solve(n, { page, step, key, control, click })
        } else if (k === 'finish') {
          assert.match(await control('atlasOpen').innerText(), /100%/)
          assert.equal(await control('quest').innerText(), '已穿过' + w.gate)
          await snap(id + '-gate')
          await step(23)
          assert.equal(await mode(), 'win')
          assert.equal(await control('winner').innerText(), stories[id].end)
          assert.ok((await control('resultLine').innerText()).includes(seconds.toFixed(1) + ' 秒'))
          if (shots) await page.waitForTimeout(325)
          await snap(id + '-win')
        } else await key(k)
        prior = k
      }
    } catch (e) {
      console.log(
        id,
        prior,
        visited,
        frames,
        await mode(),
        await control('navigate').textContent(),
        await control('area').textContent(),
        errors,
      )
      await page.screenshot({ path: '.tools/failure-' + id + '.jpg' })
      throw e
    }
    console.log(id, 'finished', await control('resultLine').innerText())
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
