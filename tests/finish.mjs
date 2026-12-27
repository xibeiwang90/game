// Replay a complete run through browser controls with the offline build.
// Mouse offsets are pixels from north. Each 75 ms frame spans nine physics ticks.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright-core'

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
  const press = (k) => page.keyboard.press(k)
  const text = (id) => page.locator('#' + id).innerText()
  async function travel(dx, frames, action, after = 0) {
    await press('v')
    const x = dx < 0 ? 754 : 150
    await page.mouse.move(x, 240)
    await page.mouse.down()
    await page.mouse.move(x + dx, 240)
    await page.mouse.up()
    await page.keyboard.down('w')
    await step(frames)
    if (action) {
      await press(action)
      await step(after)
    }
    await page.keyboard.up('w')
    await step(7)
  }
  await page.goto(new URL('../index.html?scene=island&mode=classic', import.meta.url).href)
  await page.locator('#start').waitFor()
  await press('Space')
  await step(15)
  await travel(0, 5)
  await travel(-192, 52, 'Space', 21)
  assert.match(await text('quest'), /1\s*\/\s*3/)
  await snap('west')
  await travel(196, 48, 'j', 21)
  assert.match(await text('quest'), /2\s*\/\s*3/)
  await snap('hub')
  await travel(421, 20, 'Space', 52)
  assert.match(await text('quest'), /日落之门/)
  await snap('east')
  await travel(-195, 48, 'Space', 24)
  for (const [name, dx, frames] of [
    ['hub', -2, 23],
    ['hop', 18, 17],
    ['high', 5, 16],
  ]) {
    await travel(dx, frames)
    assert.match(await text('hint'), /换籽/)
    await snap(name + '-takeoff')
    await press('Space')
    await step(18)
  }
  await travel(-22, 13, 'Space', 15)
  await step(7)
  await snap('gate')
  await step(23)
  assert.equal(await page.getAttribute('body', 'data-mode'), 'win')
  assert.match(await text('resultLine'), /换籽 3 次.*落水 0 次/)
  assert.match(await text('result'), /^\d+ \/ 153$/)
  await snap('final')
  console.log('Keyboard and mouse finish:', await text('result'), await text('resultLine'))
  await page.locator('#again').click()
  await step(15)
  assert.equal(await text('score'), '0')
  assert.match(await text('quest'), /0\s*\/\s*3/)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
