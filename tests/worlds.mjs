import { strict as assert } from 'node:assert'
import { chromium } from 'playwright-core'
import { mkdir } from 'node:fs/promises'
import { Run, azimuth, dist, obstacleDistance } from '../src/course.js'
import { worlds } from '../src/worlds.js'
import { stories } from '../src/tasks.js'
import { birds, foods } from '../src/roster.js'
import { solve } from './solve.mjs'

const adventure = process.argv.includes('--adventure')
const options = adventure
  ? { story: true, bird: 'cockatiel', food: 'cheese' }
  : { story: false, bird: 'macaw', food: 'seed' }
const route = {
  home: [[-31, 2.8], 'west', [-31, -28], 'hub', [31, -28], 'east', [31, -28], 'hub'],
  snow: [[0, -5], [-11, -11], 'west', 'east', [11, -68], 'hub'],
  forest: [[0, -12], 'west', 'east', [0, -12], 'hub'],
  island: [[0, 0], 'west', 'hub', 'east', 'hub'],
}
// Plan a sequence of mouse drags and W, Space, J at fixed 75ms intervals.
// Only inputs are replayed in the page. Check progress via the visible UI.
function plan({ map, id }, team = options) {
  const run = new Run(() => {}, map, team)
  const steps = []
  let yaw = 0,
    walking = false
  function action(key) {
    steps.push([key])
    if (key === 'w') walking = !walking
    else run.press(key === 'Space' ? 'jump' : 'roll')
  }
  function wait(n) {
    if (steps.at(-1)?.[0] === 'wait') steps.at(-1)[1] += n
    else steps.push(['wait', n])
    for (let i = 0; i < n * 9; i++) run.tick(1 / 120, walking ? { x: Math.sin(yaw), z: -Math.cos(yaw) } : {})
  }
  function go(point) {
    const to =
      typeof point === 'string'
        ? map.islands.find((i) => i.id === point)
        : Array.isArray(point)
          ? { x: point[0], z: point[1] }
          : point
    const dx = Math.round(azimuth(run, to) / 0.0051)
    yaw = dx * 0.0051
    steps.push(['aim', dx])
    action('w')
    let until = 130
    while (!run.done && dist(run, to) > 1.05) {
      if (map.trees && !run.air && !run.spin)
        for (const timber of map.obstacles) {
          const { along, over } = obstacleDistance(run, timber)
          if (over && Math.abs(along) < 3.4 && along * Math.sin(yaw + timber.angle) < -0.5) {
            action(timber.kind === 'log' ? 'Space' : 'j')
            break
          }
        }
      wait(1)
      assert.ok(!run.crash, 'Hit ' + run.crash?.kind + ' at ' + run.x + ',' + run.z)
      if (run.blocked && !run.spin && !run.air) action(run.blocked === 'log' ? 'Space' : 'j')
      assert.ok(--until > 0, id + ' blocked heading to ' + to.x + ',' + to.z + ' from ' + run.x + ',' + run.z)
    }
    action('w')
    wait(7)
    if (typeof point === 'string') {
      if (adventure && run.nearby) {
        const f = run.nearby
        steps.push(['interact', f.i, point])
        run.award(f)
      }
      steps.push(['check', run.feathers.size, point])
    }
  }
  for (const p of route[id]) go(p)
  for (const pair of map.transfers) {
    go(pair.p)
    steps.push(['ready', pair.a])
    action('Space')
    wait(18)
  }
  go(map.exit)
  wait(6)
  steps.push(['arrive'])
  wait(21)
  assert.ok(run.done)
  assert.equal(run.deaths, 0)
  return steps
}
const runs = worlds.map((w) => plan(w))
if (adventure && process.argv.includes('--matrix')) {
  let combinations = 0
  for (const bird of Object.keys(birds))
    for (const food of Object.keys(foods))
      for (const w of worlds) {
        plan(w, { story: true, bird, food })
        combinations++
      }
  console.log('All', combinations, 'team and level combinations reached the arch in a simulation.')
}
const shots = process.argv.includes('--shots')
if (shots) await mkdir('.tools/qa', { recursive: true })
const touch = process.argv.includes('--touch')
if (process.argv.includes('--plan')) console.log('All four replays reach the goal.')
else await testBuild()
async function testBuild() {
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
    const pic = async (name) => {
      if (shots)
        await page.screenshot({
          path: '.tools/qa/' + (adventure ? 'story-' : '') + (touch ? 'touch-' : '') + name + '.jpg',
          quality: 94,
        })
    }
    await page.goto(
      new URL('../index.html' + (adventure ? '?mode=short' : '?mode=classic'), import.meta.url).href,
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
      await click('start')
      await step(20)
      await pic(id + '-play')
      assert.equal(await control('score').innerText(), '0')
      assert.equal(await control('total').innerText(), '/ ' + w.map.seeds.length)
      if (touch) {
        assert.ok(await control('stick').isVisible())
        await click('jump')
        await step(15)
        await click('pause')
        await click('pauseHome')
        continue
      }
      let walking = false
      for (const [k, arg, zone] of runs[i]) {
        if (k === 'aim') {
          await key('v')
          const x = arg < 0 ? 735 : 120
          await page.mouse.move(x, 204)
          await page.mouse.down()
          await page.mouse.move(x + arg, 204)
          await page.mouse.up()
        } else if (k === 'w') {
          walking = !walking
          await page.keyboard[walking ? 'down' : 'up']('w')
        } else if (k === 'wait') await step(arg)
        else if (k === 'interact') {
          assert.ok(await control('talk').isVisible(), 'No talk at ' + zone)
          const kind = stories[id].tasks[arg][0]
          await pic(id + '-' + zone + '-meet')
          await key('f')
          await step(4)
          assert.equal(await control('panel').getAttribute('data-kind'), kind)
          await page.waitForTimeout(320)
          await pic(id + '-' + kind)
          await solve(kind, { page, step, key, control, click })
          assert.equal(await page.getAttribute('body', 'data-mode'), 'play')
        } else if (k === 'check') {
          assert.equal(await page.locator('#plumes .got').count(), arg)
          await pic(id + '-' + zone)
        } else if (k === 'ready') {
          assert.match(await control('hint').innerText(), adventure ? /换乘/ : /换籽/)
          await pic(id + '-jump-' + arg)
        } else if (k === 'arrive') await pic(id + '-arch')
        else await key(k)
      }
      assert.equal(await page.getAttribute('body', 'data-mode'), 'win')
      assert.equal(await control('winner').innerText(), adventure ? stories[id].end : w.win)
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
