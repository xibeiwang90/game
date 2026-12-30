// Run against an already built local index.html with "node tests/dodge-touch.mjs".
// Advance only the animation clock. Steering and rolling are genuine multi-touch
// gestures. The assertions observe the player's HUD, never internal game state.
import { strict as assert } from 'node:assert'
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { trials } from './dodge-plan.mjs'

const waveCount = trials.find((w) => w.id === 'forest').map.dodge.waves.length
const game = new URL('../index.html?scene=forest&mode=dodge&bird=macaw&food=seed', import.meta.url)
const out = new URL('../.tools/dodge-touch/', import.meta.url)
const viewport = { width: 393, height: 852 }
await mkdir(out, { recursive: true })

async function launch() {
  // Retry Chrome only when it fails to open its first blank tab.
  for (let attempt = 0; ; attempt++) {
    const browser = await chromium.launch({
      channel: process.argv.includes('--edge') ? 'msedge' : 'chrome',
      headless: true,
      args: ['--mute-audio', '--enable-unsafe-swiftshader'],
    })
    let timer
    try {
      const context = await browser.newContext({ viewport, isMobile: true, hasTouch: true })
      const page = await Promise.race([
        context.newPage(),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error('Chrome tab startup timed out')), 10000)
        }),
      ])
      return { browser, context, page }
    } catch (err) {
      await browser.close()
      if (attempt >= 2) throw err
    } finally {
      clearTimeout(timer)
    }
  }
}

const { browser, context, page } = await launch()
const errors = []
const el = (id) => page.locator('#' + id)
const tap = (id) => el(id).tap()
const text = (id) => el(id).innerText()
const step = (n = 1) => page.evaluate((n) => window.advance(n), n)
const mode = async (name) => assert.equal(await page.getAttribute('body', 'data-mode'), name)
const shot = (suffix) =>
  page.screenshot({
    path: fileURLToPath(new URL(suffix + '.jpg', out)),
    quality: 94,
    animations: 'disabled',
  })
const score = async () => Number((await text('quest')).match(/\d+/)?.[0])
const speed = async () => Number(await text('speed'))
const readout = async () =>
  Object.fromEntries(
    await Promise.all(
      ['navigate', 'atlasOpen', 'quest', 'balance', 'message', 'speed'].map(async (id) => [
        id,
        await text(id),
      ]),
    ),
  )

async function inside(id, interactive = false) {
  const control = el(id)
  assert.ok(await control.isVisible(), id + ' is hidden')
  const box = await control.boundingBox()
  assert.ok(
    box.x >= -1 &&
      box.y >= -1 &&
      box.x + box.width <= viewport.width + 1 &&
      box.y + box.height <= viewport.height + 1,
    id + ' is clipped: ' + JSON.stringify(box),
  )
  if (interactive) {
    assert.ok(
      await control.evaluate((node) => {
        const r = node.getBoundingClientRect()
        return node.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
      }),
      id + ' is blocked',
    )
  }
  return box
}

async function visibleHUD() {
  await mode('play')
  for (const id of ['stick', 'roll', 'jump', 'pause']) await inside(id, true)
  for (const id of ['balance', 'quest', 'atlasOpen']) await inside(id)
  assert.match(await text('balance'), /平衡/)
}

async function joystick() {
  const session = await context.newCDPSession(page)
  const send = (type, ...touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints })
  const rect = await inside('stick', true)
  const origin = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2, id: 1 }
  let finger
  async function move(x, y, strength = 0.25) {
    if (!finger) await send('touchStart', origin)
    const range = rect.width * strength
    finger = { x: origin.x + x * range, y: origin.y + y * range, id: 1 }
    await send('touchMove', finger)
    // Chrome can coalesce two successive touchmove events. Observe the knob
    // before advancing physics so a direction change is applied on this frame.
    await page.waitForFunction(
      ([x, y, range]) => {
        const node = document.getElementById('knob')
        const pos = new DOMMatrix(getComputedStyle(node).transform)
        return pos.e * x + pos.f * y > range * 0.7 && Math.abs(pos.e * y - pos.f * x) < range * 0.12
      },
      [x, y, range],
      { polling: 12, timeout: 1500 },
    )
  }
  async function release() {
    // End with a short stationary hold to avoid a synthetic high-velocity fling.
    await page.waitForTimeout(180)
    await send('touchEnd')
    finger = null
  }
  async function roll() {
    assert.ok(finger, 'keep steering while rolling')
    const b = await inside('roll', true)
    const button = { x: b.x + b.width / 2, y: b.y + b.height / 2, id: 2 }
    await send('touchStart', finger, button)
    await send('touchEnd', button)
  }
  return { move, release, roll, close: () => session.detach() }
}

async function waitForWarning(regex, frames) {
  for (let i = 0; i < frames; i++) {
    await step()
    const warning = await text('navigate')
    if (!regex.test(warning)) continue
    await inside('navigate')
    await visibleHUD()
    return warning
  }
  assert.fail('missing attack warning ' + regex + ': ' + JSON.stringify(await readout()))
}

async function start(button = 'start') {
  await tap(button)
  await step(13)
  await visibleHUD()
  assert.equal(await speed(), 0)
  assert.equal(await score(), 0)
  assert.ok((await text('atlasOpen')).includes('0/' + waveCount))
}

async function escapeBoth(stick) {
  await stick.move(0, -1)
  await waitForWarning(/猛禽|老鹰|俯冲/, 18)
  assert.ok((await speed()) > 7)
  await step(17)
  await shot('02-eagle')
  // First warning lasts 2.05 s. One frame is 75 ms. After 23 frames
  // the bird should have about 300 ms left to duck the talons.
  await step(6)
  await stick.roll()
  await step(3)
  await shot('03-roll')
  await step(4)
  await visibleHUD()
  assert.equal(await score(), 1, 'eagle caught a rolling player')
  assert.ok((await speed()) > 7, 'rolling cancelled the steering finger')
  assert.ok((await text('atlasOpen')).includes('1/' + waveCount))
  await waitForWarning(/大手|手掌|抓捕/, 48)
  await step(14)
  assert.match(await text('navigate'), /红圈|躲开|离开/)
  await shot('04-hand-lock')
  // Once the hand has locked onto the predicted position, release the
  // joystick so the wheels stop short of the target circle.
  await stick.release()
  await step(5)
  assert.equal(await speed(), 0)
  await step(7)
  await shot('05-brake')
  await step(4)
  await visibleHUD()
  assert.equal(await score(), 2, 'braking after lock did not evade the hand')
  assert.ok((await text('atlasOpen')).includes('2/' + waveCount))
  await shot('06-safe')
  console.log('multi-touch eagle roll and hand braking passed')
}

async function turns(stick) {
  const balance = () =>
    el('balance').evaluate((node) => [
      node.innerText,
      node.getAttribute('style'),
      node.querySelector('i')?.getAttribute('style'),
    ])
  const steady = await balance()
  // The route needle rotates in the opposite direction as the camera pans.
  const bearing = () => el('needle').evaluate((n) => parseFloat(n.style.transform.slice(7)))
  const before = await bearing()
  await stick.move(1, 0)
  await step(6)
  assert.ok((await speed()) > 7)
  const panned = before - (await bearing())
  assert.ok(panned > 50 && panned < 98, 'camera did not turn right with the stick: ' + panned)
  // After about 70 degrees of pan, lower right on screen turns the
  // original world-space direction another quarter turn under power.
  await stick.move(0.94, 0.342)
  await step(3)
  assert.ok((await speed()) > 3)
  await visibleHUD()
  assert.notDeepEqual(await balance(), steady, 'balance meter stayed still in a sharp turn')
  await shot('07-turn')
  await stick.release()
  await step(18)
  assert.equal(await speed(), 0)
  assert.equal(await text('balance'), steady[0], 'releasing the stick did not restore balance')
  const right = await bearing()
  await stick.move(-1, 0)
  await step(6)
  assert.ok((await speed()) > 7)
  const left = (await bearing()) - right
  assert.ok(left > 50 && left < 98, 'camera did not turn left with the stick: ' + left)
  await stick.release()
  await step(6)
  assert.equal(await speed(), 0)
  await visibleHUD()
  console.log('four directions and balance recovery passed')
}

async function missedDodge(stick) {
  await tap('pause')
  await mode('pause')
  assert.deepEqual((await text('summary')).match(/\d+/g)?.map(Number), [2, 0, 0])
  await start('restart')
  await stick.move(0, -1)
  await waitForWarning(/猛禽|老鹰|俯冲/, 18)
  await step(29)
  assert.equal(await score(), 0)
  assert.equal(await speed(), 0, 'undefended eagle strike did not stop the player')
  assert.match(await text('message'), /鹰爪|猛禽/)
  await shot('08-caught')
  await step(30)
  assert.ok((await speed()) > 6, 'player did not recover')
  await waitForWarning(/大手|手掌|抓捕/, 54)
  await step(29)
  assert.equal(await score(), 0)
  assert.equal(await speed(), 0, 'running straight through the hand should trigger a catch')
  assert.match(await text('message'), /抓住|大手/)
  await shot('09-grabbed')
  await stick.release()
  await step(26)
  await visibleHUD()
  console.log('both unopposed hits stopped the player and allowed recovery')
}

async function fallAndRecover(stick) {
  assert.equal(await text('stability'), '100%')
  await stick.move(0, -1, 0.36)
  await step(8)
  assert.ok((await speed()) > 13)
  await stick.move(0, 1, 0.36)
  await step(2)
  assert.match(await text('stability'), /松开摇杆/)
  await shot('10a-wobble')
  await stick.release()
  await step(4)
  assert.match(await text('message'), /稳住/)
  await step(14)
  assert.equal(await text('stability'), '100%')
  // A single full reversal also slows the wheel. Two 120-degree turns under
  // power keep enough momentum to carry the player past the recovery window.
  await stick.move(0, -1, 0.36)
  await step(8)
  await stick.move(0.866, 0.5, 0.36)
  await step(7)
  await stick.move(-0.866, 0.5, 0.36)
  await step(3)
  assert.match(await text('stability'), /松开摇杆/)
  await step(9)
  assert.equal(await speed(), 0, 'sustained sharp turns should tip the bird off the seed')
  assert.match(await text('message'), /摔倒|失去平衡/)
  assert.ok(await el('balance').evaluate((node) => node.classList.contains('danger')))
  await shot('10-fallen')
  await stick.release()
  await step(22)
  assert.equal(await text('stability'), '100%')
  await visibleHUD()
  console.log('braking during the grace period, falling and automatic recovery passed')
}

try {
  page.setDefaultTimeout(16000)
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  page.on('requestfailed', (r) => errors.push(r.url().slice(0, 125) + ' ' + r.failure()?.errorText))
  await context.route(/^https?:/i, (route) => {
    errors.push('External request ' + route.request().url())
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
  await el('start').waitFor()
  await step(2)
  await mode('menu')
  await inside('dodge', true)
  assert.equal(await el('dodge').getAttribute('aria-pressed'), 'true')
  assert.match(await text('birdPick'), /金刚/)
  assert.match(await text('foodPick'), /麻/)
  await shot('00-menu')
  await start()
  await shot('01-start')
  const stick = await joystick()
  await escapeBoth(stick)
  await turns(stick)
  await missedDodge(stick)
  await fallAndRecover(stick)
  await stick.close()
  await tap('pause')
  await mode('pause')
  assert.deepEqual((await text('summary')).match(/\d+/g)?.map(Number), [0, 2, 1])
  await shot('11-summary')
  await tap('pauseHome')
  await mode('menu')
  assert.equal(await el('dodge').getAttribute('aria-pressed'), 'true')
  assert.deepEqual(errors, [])
  console.log('dodge mobile controls passed without page errors or external requests')
} catch (err) {
  console.error(errors, await readout().catch(() => 'HUD unavailable'))
  await shot('error').catch(() => {})
  throw err
} finally {
  await browser.close()
}
