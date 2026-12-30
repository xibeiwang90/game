// Run after building index.html: node tests/teams.mjs [--shots] [--touch | --desktop]
// Only the game clock is controlled. Selections, movements and dialog actions
// are real user input, checked via the visible UI and the rendered game canvas.
import { strict as assert } from 'node:assert'
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { birds, foods } from '../src/roster.js'
import { stories } from '../src/tasks.js'
import { worlds, route, routeInput } from './worlds.mjs'

const url = new URL('../index.html?scene=home&mode=short&variant=8642', import.meta.url).href
const home = worlds.find((w) => w.id === 'home')
const shots = process.argv.includes('--shots')
const out = new URL('../.tools/teams/', import.meta.url)
if (shots) await mkdir(out, { recursive: true })
const birdIds = [
  'bluegold', 'grey', 'cockatoo', 'budgie',
  'macaw', 'lovebird', 'cockatiel', 'conure',
  'galah', 'lorikeet', 'eclectus', 'hyacinth',
]
const foodIds = ['seed', 'cheese', 'pancake']
assert.deepEqual(new Set(Object.keys(birds)), new Set(birdIds))
assert.deepEqual(new Set(Object.keys(foods)), new Set(foodIds))
const desktop = birdIds.flatMap((bird) => foodIds.map((food) => ({ bird, food })))
const mobile = [
  { bird: 'budgie', food: 'seed' },
  { bird: 'lovebird', food: 'pancake' },
  { bird: 'hyacinth', food: 'cheese' },
]

async function launch(touch) {
  // Some Chrome installations occasionally hang while opening about:blank.
  // Retry only that startup step, never a loaded page or a failed assertion.
  for (let attempt = 0; ; attempt++) {
    const browser = await chromium.launch({
      channel: 'chrome',
      headless: true,
      args: ['--mute-audio', '--enable-unsafe-swiftshader'],
    })
    let timer
    try {
      const context = await browser.newContext(
        touch
          ? { viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true }
          : { viewport: shots ? { width: 1280, height: 768 } : { width: 960, height: 540 } },
      )
      const page = await Promise.race([
        context.newPage(),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error('Chrome did not open its first tab')), 9000)
        }),
      ])
      return { context, page, browser }
    } catch (err) {
      await browser.close()
      if (attempt >= 2) throw err
    } finally {
      clearTimeout(timer)
    }
  }
}

async function run(touch) {
  const { context, page, browser } = await launch(touch)
  const errors = []
  const prefix = touch ? 'touch' : 'desktop'
  let current = prefix
  const problem = (msg) => errors.push(current + ' ' + msg)
  page.setDefaultTimeout(18000)
  page.on('pageerror', (err) => problem(err.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') problem(msg.text())
  })
  page.on('crash', () => problem('Browser tab crashed'))
  page.on('requestfailed', (r) => problem(r.url().slice(0, 120) + ' ' + r.failure()?.errorText))
  await context.route(/^https?:/i, (route) => {
    problem('Unexpected network request ' + route.request().url())
    return route.abort()
  })
  await page.addInitScript(() => {
    let serial = 0,
      now
    const callbacks = new Map()
    window.requestAnimationFrame = (f) => {
      callbacks.set(++serial, f)
      return serial
    }
    window.cancelAnimationFrame = (id) => callbacks.delete(id)
    window.advance = (count, delta = 75) => {
      now ??= performance.now()
      while (count-- > 0) {
        now += delta
        const queue = [...callbacks.values()]
        callbacks.clear()
        for (const f of queue) f(now)
      }
    }
  })
  const step = (n) => page.evaluate((n) => window.advance(n), n)
  const el = (id) => page.locator('#' + id)
  const text = (id) => el(id).innerText()
  const pressed = async (id) => (await el(id).getAttribute('aria-pressed')) === 'true'
  const click = (id) => (touch ? el(id).tap() : el(id).click())
  const mode = async (name) => assert.equal(await page.getAttribute('body', 'data-mode'), name, current)
  const speed = async () => Number(await text('speed'))
  const shot = async (suffix) => {
    if (shots)
      await page.screenshot({
        path: fileURLToPath(new URL(current + '-' + suffix + '.jpg', out)),
        quality: 94,
      })
  }

  // Copy pixels immediately after WebGL renders, before Chrome clears its
  // drawing buffer. Freeze the idle motion so it cannot fake a costume swap.
  async function swatch(key) {
    return page.evaluate((key) => {
      window.advance(1, 0)
      const source = document.getElementById('world')
      const thumb = document.createElement('canvas')
      thumb.width = thumb.height = 40
      const ctx = thumb.getContext('2d')
      const portrait = source.width < source.height
      const x = portrait ? 0.5 : 0.707
      // In portrait the chooser lifts the preview above the bottom sheet.
      const y = key === 'bird' ? (portrait ? 0.235 : 0.321) : portrait ? 0.378 : 0.575
      const size = source.height * (key === 'bird' ? (portrait ? 0.14 : 0.233) : portrait ? 0.072 : 0.117)
      ctx.drawImage(
        source,
        x * source.width - size / 2,
        y * source.height - size / 2,
        size,
        size,
        0,
        0,
        40,
        40,
      )
      return Array.from(ctx.getImageData(0, 0, 40, 40).data)
    }, key)
  }
  async function select(key, id) {
    const button = 'select-' + id
    const changed = !(await pressed(button))
    const before = changed && (await swatch(key))
    await click(button)
    assert.ok(await pressed(button), current + ' ' + button)
    assert.equal(await page.locator('#' + key + 's [aria-pressed=true]').count(), 1)
    assert.equal(await text(key + 'Skill'), (key === 'bird' ? birds : foods)[id][1])
    if (changed) {
      const after = await swatch(key)
      let different = 0
      for (let i = 0; i < after.length; i += 4) {
        if (
          Math.abs(after[i] - before[i]) +
            Math.abs(after[i + 1] - before[i + 1]) +
            Math.abs(after[i + 2] - before[i + 2]) >
          30
        )
          different++
      }
      assert.ok(different > 120, current + ' ' + key + ' preview changed only ' + different + '/1600 pixels')
    }
  }
  async function selection({ bird, food }) {
    await mode('menu')
    assert.ok(await pressed('story'))
    assert.ok(!(await pressed('classic')))
    assert.ok(await pressed('pick-home'))
    assert.equal(await text('start'), stories.home.title)
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('parrot-team')))
    assert.deepEqual(stored, { bird, food, story: true, long: false, balance: true })
    for (const [key, id, catalog] of [
      ['bird', bird, birds],
      ['food', food, foods],
    ]) {
      assert.ok(await pressed('select-' + id))
      const pick = el(key + 'Pick')
      assert.ok(await pick.isVisible())
      assert.equal(await pick.locator('span').textContent(), catalog[id][0])
      assert.ok((await pick.getAttribute('aria-label')).includes(catalog[id][0]))
      const image = await pick.locator('img').getAttribute('src')
      assert.equal(
        image,
        await el('select-' + id)
          .locator('img')
          .getAttribute('src'),
      )
      assert.ok(image.startsWith('data:image/'), 'Portrait is not embedded')
    }
  }

  const device = touch && (await context.newCDPSession(page))
  const input = routeInput(page, step, device)
  // Use the actual first leg, including the hoop and low doors. Check the
  // pancake's extra bounce separately so it doesn't change the replay timing.
  async function adventure({ bird, food }) {
    await click('start')
    await step(13)
    await mode('play')
    assert.equal(await text('score'), '0')
    assert.equal(await text('area'), '阳光客厅')
    assert.ok((await text('quest')).includes(stories.home.title))
    assert.equal(await speed(), 0)
    if (touch) assert.ok(await el('stick').isVisible())
    if (food === 'pancake') {
      await input('Space')
      await step(5)
      await input('Space')
      assert.match(await text('message'), /油饼蓄力/)
      await click('pause')
      await click('restart')
    }
    let goal,
      jumped = false
    for (const [k, n] of route(home, true, bird, food).steps) {
      if (k === 'help') break
      if (k === 'scene') goal = home.map.route[n]
      else if (k === 'Space' && !jumped) {
        assert.ok((await speed()) > 6, current + ' did not move')
        assert.ok(Number(await text('score')) > 0, current + ' did not collect a seed')
        await input(k)
        jumped = true
      } else if (k === 'wait' && jumped && goal.kind === 'jump' && n >= 5) {
        await step(5)
        await shot('jump')
        await step(n - 5)
      } else await input(k, n)
    }
    assert.ok(jumped)
    await step(5)
    assert.equal(await speed(), 0)
    assert.equal(await text('area'), goal.name, current + ' did not reach the kitchen')
    assert.ok(await el('talk').isVisible(), current + ' did not reach the first friend')
    if (touch) {
      await click('talk')
      await step(2)
      await mode('quest')
      assert.equal(await text('taskTitle'), stories.home.tasks[1][1])
      assert.equal(await el('board').locator('button').count(), 6)
      const ingredient = (name) => el('board').locator('[aria-label*="' + name + '"]').tap()
      await ingredient('小鱼')
      assert.match(await text('response'), /食谱/)
      await page.waitForTimeout(300)
      await shot('quest')
      await click('leave')
      await mode('play')
      await click('talk')
      await step(2)
      for (const name of ['鸡蛋', '牛奶', '奶油', '草莓']) await ingredient(name)
      await step(2)
      assert.equal(await page.locator('#plumes .got').count(), 1)
      await shot('reward')
      await mode('play')
      await click('roll')
    } else await page.keyboard.press('j')
    await step(4)
    assert.ok((await speed()) > 7, current + ' roll did not propel the bird')
    await shot('roll')
    if (bird === 'bluegold') {
      // The blue-and-gold macaw is still rolling after 0.75 s, then brakes.
      await step(6)
      assert.ok((await speed()) > 7, current + ' lost its extended roll')
      await step(8)
    } else await step(10)
    assert.equal(await speed(), 0)
    await click('pause')
    await mode('pause')
    assert.ok((await text('summary')).includes(goal.name))
    await click('pauseHome')
    await step(2)
    await mode('menu')
  }

  try {
    await page.goto(url)
    await el('start').waitFor()
    await step(2)
    await click('classic')
    assert.ok(await pressed('classic'))
    await click('story')
    assert.ok(await pressed('story'))
    const cases = touch ? mobile : desktop
    for (const [i, team] of cases.entries()) {
      current = [prefix, team.bird, team.food].join('-')
      await click(i % 2 ? 'foodPick' : 'birdPick')
      await mode('choose')
      await el('chosen').waitFor()
      if (i === 0) {
        const images = page.locator('#choose button img')
        assert.equal(await el('birds').locator('button').count(), birdIds.length)
        assert.equal(await el('foods').locator('button').count(), foodIds.length)
        assert.equal(await images.count(), birdIds.length + foodIds.length)
        assert.ok(
          await images.evaluateAll(async (nodes) => {
            await Promise.all(nodes.map((node) => node.decode()))
            return (
              nodes.every((node) => node.naturalWidth > 0) &&
              new Set(nodes.map((i) => i.src)).size === nodes.length
            )
          }),
        )
        if (touch) {
          // Exercise all three rows on a phone, including the rightmost buttons.
          for (const bird of birdIds) await select('bird', bird)
          for (const food of foodIds) await select('food', food)
        }
      }
      await select('bird', team.bird)
      await select('food', team.food)
      await shot('picker')
      await click('chosen')
      await step(3)
      await selection(team)
      await shot('menu')
      await adventure(team)
      await selection(team)
      assert.deepEqual(errors, [])
      console.log(current, 'preview, pickup, jump, roll and return passed')
    }
    await page.reload()
    await el('start').waitFor()
    await step(2)
    await selection(cases.at(-1))
    assert.deepEqual(errors, [])
    console.log(prefix, 'reload restored the last selection')
  } catch (err) {
    console.error(current, errors)
    throw err
  } finally {
    await browser.close()
  }
}

if (!process.argv.includes('--touch')) await run(false)
if (!process.argv.includes('--desktop')) await run(true)
