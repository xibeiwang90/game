// Replay a full sprint through browser controls with the offline build.
// Each 75 ms frame spans nine physics ticks.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { worlds, routeInput } from './worlds.mjs'
import { plan } from './routes.mjs'

const island = worlds.find((w) => w.id === 'island')
const { steps, seconds, r } = plan(island, 'macaw', 'seed', true, 8642, 'normal', false)
assert.ok(seconds >= 120, 'Even a full sprint should take at least two minutes')
const screenshots = process.argv.includes('--shots')
if (screenshots) await mkdir('.tools', { recursive: true })
const errors = []
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--mute-audio', '--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 })
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => {
    let now,
      list = []
    window.requestAnimationFrame = (fn) => list.push(fn)
    window.advance = (n) => {
      now ??= performance.now()
      while (n--) {
        const arr = list
        list = []
        now += 75
        arr.forEach((fn) => fn(now))
      }
    }
  })
  const step = (n) => page.evaluate((n) => window.advance(n), n)
  const snap = async (name) => {
    if (screenshots) await page.screenshot({ path: '.tools/proof-' + name + '.jpg', quality: 93 })
  }
  const input = routeInput(page, step)
  const text = (id) => page.locator('#' + id).innerText()
  await page.goto(new URL('../index.html?scene=island&mode=classic&variant=8642', import.meta.url).href)
  await page.locator('#start').waitFor()
  await step(2)
  await page.keyboard.press('Space')
  // The first C press must recover the route from a manually rotated camera.
  await page.mouse.move(250, 240)
  await page.mouse.down()
  await page.mouse.move(460, 240)
  await page.mouse.up()
  await page.keyboard.down('Shift')
  let goal,
    feathers = 0,
    transfers = 0
  for (const [i, [k, n]] of steps.entries()) {
    if (k === 'scene' || k === 'finish') {
      if (goal?.startsWith('friend')) {
        feathers++
        if (feathers < 3) assert.match(await text('quest'), new RegExp(feathers + '\\s*/\\s*3'))
        else assert.ok((await text('quest')).includes(island.gate))
        await snap('feather-' + feathers)
      }
      if (k === 'finish') {
        assert.equal(await text('quest'), '已穿过' + island.gate)
        await snap('gate')
        await step(23)
      } else goal = island.map.route[n].kind
    } else {
      if (k === 'Space' && goal === 'launch' && steps[i - 1][0] === 'stop') {
        assert.match(await text('navigate'), /跳跃|换籽/)
        await snap('takeoff-' + ++transfers)
      }
      await input(k, n)
    }
  }
  await page.keyboard.up('Shift')
  assert.equal(feathers, 3)
  assert.ok(transfers > 0)
  assert.equal(transfers, island.map.transfers.length)
  assert.equal(await page.getAttribute('body', 'data-mode'), 'win')
  assert.ok((await text('resultLine')).includes(seconds.toFixed(1) + ' 秒'))
  assert.match(await text('resultLine'), new RegExp('换籽 ' + transfers + ' 次.*落水 0 次'))
  assert.equal(await text('result'), r.picked.size + ' / ' + island.map.seeds.length)
  await snap('final')
  console.log('Keyboard and mouse sprint finish:', await text('result'), await text('resultLine'))
  await page.locator('#again').click()
  await step(15)
  assert.equal(await text('score'), '0')
  assert.match(await text('quest'), /0\s*\/\s*3/)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
