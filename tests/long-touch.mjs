// Run against a built offline copy with "node tests/long-touch.mjs".
// Only animation time is synthetic. All control inputs use Chrome touch events.
import { strict as assert } from 'node:assert'
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { campaigns } from '../src/expedition.js'

const game = new URL('../index.html?scene=forest&mode=long', import.meta.url)
const out = new URL('../.tools/long-touch/', import.meta.url)
await mkdir(out, { recursive: true })

async function mobile() {
  // A clean browser profile keeps test saves separate from local players' games.
  for (let i = 0; ; i++) {
    const browser = await chromium.launch({
      headless: true,
      channel: 'chrome',
      args: ['--mute-audio', '--enable-unsafe-swiftshader'],
    })
    let timer
    try {
      const context = await browser.newContext({
        isMobile: true,
        hasTouch: true,
        viewport: { width: 393, height: 852 },
      })
      const page = await Promise.race([
        context.newPage(),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error('Chrome new tab timed out')), 10000)
        }),
      ])
      return { browser, context, page }
    } catch (err) {
      await browser.close()
      if (i >= 2) throw err
    } finally {
      clearTimeout(timer)
    }
  }
}

const { browser, context, page } = await mobile()
const errors = []
let scene = 'forest'
const problem = (msg) => errors.push(scene + ' ' + msg)
const el = (id) => page.locator('#' + id)
const tap = (id) => el(id).tap()
const text = (id) => el(id).innerText()
const step = (n = 1) => page.evaluate((n) => window.advance(n), n)
const mode = async (name) => assert.equal(await page.getAttribute('body', 'data-mode'), name)
const save = () => page.evaluate(() => JSON.parse(localStorage.getItem('parrot-long-walk-v1-forest')))
const shot = (suffix) =>
  page.screenshot({
    path: fileURLToPath(new URL(scene + '-' + suffix + '.jpg', out)),
    quality: 94,
    animations: 'disabled',
  })

async function checkMenu() {
  await el('start').waitFor({ state: 'visible' })
  await step(2)
  await mode('menu')
  assert.equal(await page.getAttribute('body', 'data-long'), 'true')
  for (const id of ['long', 'pick-' + scene]) assert.equal(await el(id).getAttribute('aria-pressed'), 'true')
  assert.match(await text('itinerary'), /路线图/)
  assert.match(await text('itinerary'), /公里/)
  await shot('menu')
  await tap('itinerary')
  await mode('atlas')
  assert.ok((await text('atlasTitle')).includes(campaigns[scene].title))
  assert.ok((await text('detail')).includes(campaigns[scene].minutes))
  assert.equal(await el('toPath').isVisible(), false)
  const chapters = await el('stops').locator('li').count()
  assert.ok(chapters >= 8, scene + ' map only contains ' + chapters + ' chapters')
  assert.equal(await el('stops').locator('li.here').count(), 1)
  const colored = await el('atlasMap').evaluate((canvas) => {
    const { width, height } = canvas
    if (width < 200 || height < 200) return 0
    const pixels = canvas.getContext('2d').getImageData(0, 0, width, height).data
    let count = 0
    for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 100) count++
    return count
  })
  assert.ok(colored > 1000, scene + ' itinerary map was empty')
  await shot('atlas')
  await tap('backToGame')
  await mode('menu')
  assert.deepEqual(errors, [])
  console.log(scene, chapters, 'chapters, touch itinerary passed')
}
async function start(suffix = 'play') {
  await tap('start')
  await step(13)
  await mode('play')
  for (const id of ['stick', 'jump', 'roll', 'navigate', 'atlasOpen', 'pause']) {
    assert.ok(await el(id).isVisible(), id + ' is not visible')
  }
  assert.equal(Number(await text('speed')), 0)
  await shot(suffix)
}

async function catchFireflies() {
  const device = await context.newCDPSession(page)
  const send = (type, ...touchPoints) => device.send('Input.dispatchTouchEvent', { type, touchPoints })
  const needle = () => el('needle').evaluate((n) => Number(n.style.transform.match(/-?\d+/)[0]))
  // Hold at the end of each drag so Chrome does not classify compressed
  // synthetic input as a fling and suppress the next tap.
  const release = async () => {
    await page.waitForTimeout(170)
    await send('touchEnd')
  }
  await send('touchStart', { x: 140, y: 382, id: 1 })
  await send('touchMove', { x: 278, y: 382, id: 1 })
  await release()
  await step()
  assert.ok(Math.abs(await needle()) > 35, 'swipe did not turn the camera')
  const box = await el('stick').boundingBox()
  const finger = { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 }
  for (let i = 1; i <= 3; i++) {
    const target = await text('navigate')
    assert.ok(target.includes(i + '/3'), 'Unexpected firefly target ' + target)
    const metres = Number(target.match(/(\d+)\s*m/)[1])
    await tap('navigate')
    await step()
    assert.ok(Math.abs(await needle()) < 5, 'arrow did not point the camera at the firefly')
    await send('touchStart', finger)
    await send('touchMove', { ...finger, y: finger.y - box.width * 0.25 })
    // Quarter-width deflection gives 10 m/s, about 0.75 m per frame.
    await step(Math.round(metres / 0.75))
    assert.ok(Number(await text('speed')) > 6, 'touch stick did not propel the bird')
    await release()
    await step(4)
    assert.equal(Number(await text('speed')), 0)
    const progress = await save()
    assert.ok(progress, 'no automatic save at firefly ' + i)
    if (i < 3) assert.equal(progress.parts, i)
    else assert.equal(progress.next, 2)
    await shot('firefly-' + i)
  }
  await device.detach()
  assert.match(await text('atlasOpen'), /萤火虫/)
  assert.ok(Number(await text('score')) > 0)
  await tap('atlasOpen')
  await mode('atlas')
  assert.ok(await el('toPath').isVisible())
  await shot('progress')
  await tap('backToGame')
  await mode('play')
  await tap('pause')
  await mode('pause')
  await shot('pause')
  await tap('pauseHome')
  await mode('menu')
  assert.match(await text('start'), /继续/)
  const record = await save()
  assert.equal(record.next, 2)
  assert.equal(record.deaths, 0)
  console.log('swipe, target alignment, three fireflies, pause and save passed')
  return record
}

try {
  page.setDefaultTimeout(16000)
  page.on('pageerror', (err) => problem(err.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') problem(msg.text())
  })
  page.on('requestfailed', (r) => problem(r.url().slice(0, 125) + ' ' + r.failure()?.errorText))
  await context.route(/^https?:/i, (route) => {
    problem('External request ' + route.request().url())
    return route.abort()
  })
  await page.addInitScript(() => {
    const frames = new Map()
    let id = 0,
      now
    window.requestAnimationFrame = (cb) => {
      frames.set(++id, cb)
      return id
    }
    window.cancelAnimationFrame = (id) => frames.delete(id)
    window.advance = (count) => {
      now ??= performance.now()
      while (count-- > 0) {
        now += 75
        const queue = [...frames.values()]
        frames.clear()
        for (const f of queue) f(now)
      }
    }
  })
  await page.goto(game.href)
  await checkMenu()
  await start()
  const record = await catchFireflies()
  for (const id of ['home', 'snow', 'island']) {
    scene = id
    await tap('pick-' + scene)
    await checkMenu()
    await start()
    await tap('pause')
    await tap('pauseHome')
    await mode('menu')
  }
  scene = 'forest'
  await tap('pick-forest')
  await el('start').waitFor()
  assert.match(await text('start'), /继续/)
  await page.reload()
  await el('start').waitFor()
  await step(2)
  assert.match(await text('start'), /继续/)
  assert.deepEqual(await save(), record)
  await start('resumed')
  assert.match(await text('atlasOpen'), /萤火虫/)
  assert.equal(Number(await text('score')), record.picked.length)
  assert.doesNotMatch(await text('navigate'), /[123]\/3/)
  assert.deepEqual(errors, [])
  console.log('all four long maps and forest reload/resume passed without external requests')
} catch (err) {
  console.error(scene, errors, await page.getAttribute('body', 'data-mode').catch(() => 'no page'))
  await shot('error').catch(() => {})
  throw err
} finally {
  await browser.close()
}
