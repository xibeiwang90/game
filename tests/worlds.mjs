import { strict as assert } from 'node:assert'
import { chromium } from 'playwright-core'
import { mkdir } from 'node:fs/promises'
import { destination } from '../src/journeys.js'
import { worlds as scenes } from '../src/worlds.js'
import { plan } from './routes.mjs'
import { stories } from '../src/tasks.js'
import { birds, foods } from '../src/roster.js'
import { solve } from './solve.mjs'

const adventure = process.argv.includes('--adventure')
const shots = process.argv.includes('--shots')
const touch = process.argv.includes('--touch')
export const worlds = scenes.map((w) => destination(w, false))
export function route(w, story, bird = story ? 'cockatiel' : 'macaw', food = story ? 'cheese' : 'seed') {
  const run = plan(w, bird, food, false, 8642, 'normal', story)
  assert.ok(run.seconds >= 120, w.id + ' ended after only ' + run.seconds + ' seconds')
  return run
}

// Replay the same 75 ms actions at 8 m/s with the keyboard or the touch controls.
export function routeInput(page, step, device) {
  let finger
  const send = (type, ...touchPoints) => device.send('Input.dispatchTouchEvent', { type, touchPoints })
  async function walk() {
    const { x, y, width, height } = await page.locator('#stick').boundingBox()
    finger = { x: x + width / 2, y: y + height / 2, id: 1 }
    await send('touchStart', finger)
    finger.y -= 0.2 * width
    await send('touchMove', finger)
  }
  return async (k, n) => {
    if (k === 'wait') return step(n)
    if (!device) {
      if (k === 'go') return page.keyboard.down('w')
      if (k === 'stop') return page.keyboard.up('w')
      return page.keyboard.press(k)
    }
    if (k === 'go') return walk()
    if (k === 'stop') {
      finger = null
      return send('touchEnd')
    }
    const id = { c: 'navigate', Space: 'jump', j: 'roll' }[k]
    assert.ok(id, 'No matching touch button for ' + k)
    const control = page.locator('#' + id)
    if (!finger) return control.tap()
    if (k === 'c') {
      // Hold still before lifting the finger. A fling can consume the next compass tap.
      await page.waitForTimeout(150)
      await send('touchEnd')
      await control.tap()
      return walk()
    }
    const { x, y, width, height } = await control.boundingBox()
    const button = { x: x + width / 2, y: y + height / 2, id: 2 }
    await send('touchStart', finger, button)
    await send('touchEnd', button)
  }
}

if (process.argv[1]?.replaceAll('\\', '/').endsWith('/worlds.mjs')) {
  const runs = worlds.map((w) => route(w, adventure))
  if (adventure && process.argv.includes('--matrix')) {
    let combinations = 0
    for (const bird of Object.keys(birds))
      for (const food of Object.keys(foods))
        for (const w of worlds) {
          route(w, true, bird, food)
          combinations++
        }
    console.log('All', combinations, 'team and level combinations reached the arch in a simulation.')
  }
  if (shots) await mkdir('.tools/qa', { recursive: true })
  if (process.argv.includes('--plan')) console.log('All four replays reach the goal.')
  else await testBuild(runs)
}
async function testBuild(runs) {
  let browser, page
  const errors = []
  for (let attempt = 0; attempt < 3; attempt++) {
    browser = await chromium.launch({
      channel: 'chrome',
      headless: true,
      args: ['--mute-audio', '--enable-unsafe-swiftshader'],
    })
    let timer
    try {
      page = await Promise.race([
        browser.newPage(
          touch
            ? { viewport: { width: 393, height: 852 }, hasTouch: true, isMobile: true }
            : { viewport: shots ? { width: 1360, height: 816 } : { width: 870, height: 520 } },
        ),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error('Chrome first tab timed out')), 9000)
        }),
      ])
      break
    } catch (e) {
      await browser.close()
      if (attempt === 2) throw e
    } finally {
      clearTimeout(timer)
    }
  }
  try {
    page.setDefaultTimeout(14000)
    page.on('pageerror', (err) => errors.push(err.message))
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text())
    })
    page.on('request', (request) => {
      if (/^https?:/.test(request.url())) errors.push(request.url())
    })
    await page.addInitScript(() => {
      let now,
        q = []
      window.requestAnimationFrame = (cb) => q.push(cb)
      window.advance = (n) => {
        now ??= performance.now()
        while (n--) {
          const current = q
          q = []
          now += 75
          for (const cb of current) cb(now)
        }
      }
    })
    const step = (n) => page.evaluate((n) => window.advance(n), n)
    const control = (id) => page.locator('#' + id)
    const click = (id) => (touch ? control(id).tap() : control(id).click())
    const key = (k) => page.keyboard.press(k)
    const input = routeInput(page, step)
    const pic = async (name) => {
      if (shots)
        await page.screenshot({
          path: '.tools/qa/' + (adventure ? 'story-' : '') + (touch ? 'touch-' : '') + name + '.jpg',
          quality: 94,
        })
    }
    await page.goto(
      new URL('../index.html?variant=8642&mode=' + (adventure ? 'short' : 'classic'), import.meta.url).href,
    )
    await control('start').waitFor()
    for (const [i, w] of worlds.entries()) {
      const { id } = w
      if (i) await click('pick-' + id)
      await control('start').waitFor({ state: 'visible' })
      assert.equal(await control('pick-' + id).getAttribute('aria-pressed'), 'true')
      assert.equal(await control('start').innerText(), adventure ? stories[id].title : w.cta)
      await step(11)
      if (shots) {
        await page.waitForTimeout(630)
        await pic(id + '-menu')
      }
      if (touch) {
        assert.match(await control('itinerary').innerText(), /公里/)
        await click('itinerary')
        assert.equal(await page.getAttribute('body', 'data-mode'), 'atlas')
        assert.equal(await page.locator('#stops li').count(), w.metrics.chapters.length)
        assert.ok((await control('atlasTitle').innerText()).includes(adventure ? stories[id].title : '自由跑酷'))
        assert.match(await control('detail').innerText(), /公里.*彩羽 0\/3/)
        await click('backToGame')
      }
      await click('start')
      await step(20)
      await pic(id + '-play')
      assert.equal(await control('score').innerText(), '0')
      assert.equal(await control('total').innerText(), '/ ' + w.map.seeds.length)
      assert.ok(await control('navigate').isVisible())
      if (touch) {
        assert.ok(await control('stick').isVisible())
        assert.match(await control('atlasOpen').innerText(), /0%/)
        await click('navigate')
        await click('jump')
        await step(15)
        await click('pause')
        await click('pauseHome')
        continue
      }
      let goal,
        feathers = 0
      for (const [k, arg] of runs[i].steps) {
        if (k === 'scene' || k === 'finish') {
          if (goal?.startsWith('friend')) {
            assert.equal(await page.locator('#plumes .got').count(), ++feathers)
            await pic(id + '-' + goal)
          }
          if (k === 'finish') {
            assert.equal(feathers, 3)
            await pic(id + '-arch')
            await step(23)
          } else goal = w.map.route[arg].kind
        } else if (k === 'help') {
          assert.ok(adventure && (await control('talk').isVisible()), 'No talk at ' + goal)
          assert.equal(arg, stories[id].tasks[+goal.at(-1)][0])
          await pic(id + '-' + goal + '-meet')
          await key('f')
          await step(2)
          assert.equal(await page.getAttribute('body', 'data-mode'), 'quest')
          assert.equal(await control('panel').getAttribute('data-kind'), arg)
          if (shots) await page.waitForTimeout(320)
          await pic(id + '-' + arg)
          await solve(arg, { page, step, key, control, click })
          assert.equal(await page.getAttribute('body', 'data-mode'), 'play')
        } else {
          if (k === 'Space' && goal === 'launch') {
            assert.match(await control('navigate').innerText(), /跳跃|换乘|换籽/)
            await pic(id + '-jump-' + feathers)
          }
          await input(k, arg)
        }
      }
      assert.equal(await page.getAttribute('body', 'data-mode'), 'win')
      assert.equal(await control('winner').innerText(), adventure ? stories[id].end : w.win)
      assert.ok((await control('resultLine').innerText()).includes(runs[i].seconds.toFixed(1) + ' 秒'))
      if (adventure) {
        assert.ok((await control('medal').innerText()).includes(stories[id].medal))
        await page.waitForTimeout(340)
        await pic(id + '-win')
      }
      assert.ok(
        (await control('resultLine').innerText()).includes(
          (adventure ? '换乘 ' : '换籽 ') + w.map.transfers.length + ' 次',
        ),
      )
      console.log(w.name, await control('result').innerText(), await control('resultLine').innerText())
      if (adventure && i === worlds.length - 1) {
        await click('next')
        await control('pause').waitFor()
        await step(12)
        assert.match(await control('quest').innerText(), /生日会/)
        await click('pause')
        await click('pauseHome')
        await page.reload()
        await control('start').waitFor()
        await step(8)
        assert.equal(await page.locator('#picker .stamp').count(), 4)
        await click('classic')
        assert.equal(await page.locator('#picker .complete').count(), 0)
        await click('story')
        if (shots) await page.waitForTimeout(600)
        await pic('medals')
      } else await click('winHome')
      assert.equal(await page.locator('#picker .complete').count(), i + 1)
    }
    await click('pick-home')
    await control('start').waitFor()
    await click('start')
    await step(14)
    assert.equal(await control('score').innerText(), '0')
    assert.deepEqual(errors, [])
    console.log(touch ? 'Touch scene picker passed' : 'Desktop scene picker and four finishes passed')
  } finally {
    await browser.close()
  }
}
