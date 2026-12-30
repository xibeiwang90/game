// Run against the offline build with npm run test:browser.
import assert from 'node:assert/strict'
import { launchPage } from './launch-page.mjs'
import { worlds, route, routeInput } from './worlds.mjs'

const touch = process.argv.includes('--touch')
const { browser, page } = await launchPage(
  touch
    ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
    : { viewport: { width: 960, height: 540 } },
)
const errors = []
try {
  page.setDefaultTimeout(20_000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text())
  })
  page.on('request', (r) => {
    if (/^https?:/i.test(r.url())) errors.push('Unexpected online request: ' + r.url())
  })

  // Queue only animation frames. Each frame is 75 ms, exactly nine physics
  // ticks. All game actions use real browser input, and assertions use the HUD.
  await page.addInitScript(() => {
    let now,
      serial = 0
    const pending = new Map()
    window.requestAnimationFrame = (fn) => {
      pending.set(++serial, fn)
      return serial
    }
    window.cancelAnimationFrame = (id) => pending.delete(id)
    window.advanceFrames = (n) => {
      now ??= performance.now()
      while (n-- > 0) {
        const queue = [...pending.values()]
        pending.clear()
        now += 75
        for (const fn of queue) fn(now)
      }
    }
  })
  const advance = (n) => page.evaluate((n) => window.advanceFrames(n), n)
  const el = (id) => page.locator('#' + id)
  const click = (id) => (touch ? el(id).tap() : el(id).click())
  const visible = (id) => el(id).waitFor({ state: 'visible' })
  const text = (id) => el(id).innerText()
  const speed = async () => Number(await text('speed'))
  const key = (k) => page.keyboard.press(k)
  const down = (k) => page.keyboard.down(k)
  const up = (k) => page.keyboard.up(k)

  // Track the orange centre of the first waypoint on the minimap. Measuring the rendered
  // marker lets us distinguish north, south and strafing without game hooks.
  async function beacon() {
    const marker = await el('map').evaluate((canvas) => {
      const { width: w, height: h } = canvas
      const data = canvas.getContext('2d').getImageData(0, 0, w, h).data
      let x = 0,
        y = 0,
        n = 0
      for (let j = 0; j < data.length; j += 4) {
        if (data[j] === 255 && data[j + 1] === 131 && data[j + 2] === 41) {
          x += (j / 4) % w
          y += Math.floor(j / (4 * w))
          n++
        }
      }
      return { x: x / n, y: y / n, n }
    })
    assert.ok(marker.n > 50, 'Route marker is missing from the minimap')
    return marker
  }

  // Playwright's tap helper only covers single taps. Use Chrome's touchscreen
  // input to hold the analogue joystick and operate a second button together.
  const device = touch && (await page.context().newCDPSession(page))
  const sendTouch = (type, ...touchPoints) => device.send('Input.dispatchTouchEvent', { type, touchPoints })
  const finger = async (id, x = 0, y = 0) => {
    const box = await el(id).boundingBox()
    assert.ok(box, 'Missing touch control ' + id)
    return {
      x: box.x + box.width * (0.5 + 0.35 * x),
      y: box.y + box.height * 0.5 + box.width * 0.35 * y,
      id: id === 'stick' ? 0 : 1,
    }
  }
  const stick = async (x, y) => {
    await sendTouch('touchStart', await finger('stick'))
    await sendTouch('touchMove', await finger('stick', x, y))
  }
  const release = async () => {
    // End the drag with a stationary fingertip. Otherwise Chrome interprets
    // the synthetic one-frame swipe as a fling and consumes the next tap.
    await page.waitForTimeout(150)
    await sendTouch('touchEnd')
  }
  async function drag() {
    if (touch) {
      await sendTouch('touchStart', { id: 0, x: 130, y: 310 })
      await sendTouch('touchMove', { id: 0, x: 270, y: 367 })
      await release()
    } else {
      await page.mouse.move(375, 200)
      await page.mouse.down()
      await page.mouse.move(590, 260, { steps: 3 })
      await page.mouse.up()
    }
    await advance(2)
  }
  async function enter() {
    await visible('start')
    await advance(1)
    assert.ok(await el('title').evaluate((img) => img.naturalWidth > 0))
    assert.ok(await el('world').isVisible())
    assert.deepEqual(errors, [])
  }
  async function reset() {
    await click('pause')
    await visible('rest')
    await click('restart')
    await visible('speed')
    await advance(2)
    assert.equal(await speed(), 0)
    assert.equal(await text('score'), '0')
    assert.match(await text('quest'), /0\s*\/\s*3/)
  }

  await page.goto(new URL('../index.html?scene=island&mode=classic&variant=8642', import.meta.url).href)
  await enter()
  assert.equal(await el('sound').getAttribute('aria-label'), '关闭声音')
  await click('sound')
  assert.equal(await el('sound').getAttribute('aria-label'), '开启声音')
  await click('help')
  await visible('how')
  assert.match(await text('how'), touch ? /摇杆/ : /WASD/)
  assert.match(await text('how'), /换籽/)
  await click('close')
  await visible('start')
  await click('help')
  await click('howStart')
  await visible('speed')
  await visible('map')
  // The directional displacement assertions below use a fixed compass.
  await click('pause')
  await visible('rest')
  assert.match(await text('toggleLook'), /跟随/)
  await click('toggleLook')
  assert.match(await text('toggleLook'), /手动/)
  await click('resume')
  await visible('speed')
  await advance(12)
  const start = await beacon()
  assert.equal(await speed(), 0)
  assert.equal(await text('score'), '0')
  assert.equal(await el('stick').isVisible(), touch)

  if (touch) await stick(0, -0.6)
  else await down('w')
  await advance(1)
  assert.ok((await speed()) > 0 && (await speed()) < 5, 'Movement should accelerate')
  await advance(11)
  if (touch) {
    assert.ok((await speed()) > 7 && (await speed()) < 10)
    await release()
  } else {
    assert.equal(await speed(), 8)
    await up('w')
  }
  await advance(1)
  assert.ok((await speed()) > 0 && (await speed()) < 7, 'Release should brake gradually')
  await advance(5)
  assert.equal(await speed(), 0)
  const ahead = await beacon()
  assert.ok(ahead.y > start.y + 12)
  assert.ok(Number(await text('score')) > 0, 'Moving north should collect seeds')

  if (touch) await stick(0, 1.1)
  else {
    await down('s')
    await down('x')
    await advance(5)
    assert.equal(await speed(), 3.1)
    await up('x')
    await down('Shift')
  }
  await advance(7)
  assert.equal(await speed(), 14)
  if (touch) await release()
  else {
    await up('Shift')
    await up('s')
  }
  await advance(7)
  assert.equal(await speed(), 0)
  const back = await beacon()
  assert.ok(back.y < ahead.y - 10)
  if (touch) await stick(-0.63, 0)
  else await down('a')
  await advance(10)
  if (touch) await release()
  else await up('a')
  await advance(5)
  const left = await beacon()
  assert.ok(left.x > back.x + 10, 'Moving left should shift the map to the right')
  if (touch) await stick(0.63, 0)
  else await down('ArrowRight')
  await advance(10)
  if (touch) await release()
  else await up('ArrowRight')
  await advance(5)
  assert.ok((await beacon()).x < left.x - 10)

  await drag()
  assert.ok((await beacon()).x < back.x - 60, 'Dragging should turn the camera')
  if (!touch) {
    await key('v')
    await advance(2)
    assert.ok(Math.abs((await beacon()).x - back.x) < 4)
    await down('e')
    await advance(8)
    await up('e')
    assert.ok((await beacon()).x < back.x - 60)
    await key('v')
    await advance(1)
    await key(']')
    await down('ArrowUp')
    await advance(6)
    assert.equal(await speed(), 9)
    await page.mouse.move(410, 212)
    await page.mouse.wheel(0, 120)
    await el('message')
      .filter({ hasText: /8\s*米/ })
      .waitFor()
    await advance(2)
    assert.equal(await speed(), 8)
    await up('ArrowUp')
    await advance(5)
  }
  const retained = await text('score')
  await click('pause')
  await visible('rest')
  const paused = await beacon()
  await advance(10)
  if (touch) await click('resume')
  else await key('Escape')
  await visible('speed')
  assert.deepEqual(await beacon(), paused)
  assert.equal(await text('score'), retained)
  await reset()

  // The house route has both a jump hoop and low doors before its first feather.
  await click('pause')
  await click('pauseHome')
  await click('pick-home')
  await visible('start')
  await click('start')
  const home = worlds.find((w) => w.id === 'home')
  const input = routeInput(page, advance, device)
  let goal,
    jumped = false,
    rolled = false
  for (const [k, n] of route(home, false).steps) {
    if (k === 'scene') {
      if (goal?.kind.startsWith('friend')) break
      goal = home.map.route[n]
      continue
    }
    if (k === 'Space' && goal.kind === 'jump') {
      assert.match(await text('trouble'), /跳/)
      assert.equal(await el('trouble').getAttribute('data-action'), 'jump')
      jumped = true
    }
    if (k === 'j' && goal.kind === 'duck') {
      assert.match(await text('navigate'), /翻滚/)
      assert.equal(await el('trouble').getAttribute('data-action'), 'roll')
      rolled = true
    }
    await input(k, n)
    if (k === 'wait' && jumped && goal.kind === 'jump')
      assert.ok(await el('trouble').isHidden(), 'Jump should clear the obstacle warning')
  }
  await input('stop')
  await advance(5)
  assert.ok(jumped && rolled, 'The route should exercise both jump and roll')
  assert.match(await text('quest'), /1\s*\/\s*3/)
  assert.equal(await page.locator('#plumes .got').count(), 1)
  const count = Number(await text('score'))
  assert.ok(count >= 10, 'The first stretch should lead through a trail of seeds')
  if (touch) await click('pause')
  else await key('p')
  await visible('rest')
  assert.ok((await text('summary')).includes(goal.name))
  await click('pauseHome')
  await visible('start')
  await page.reload()
  await enter()
  assert.equal(await el('sound').getAttribute('aria-label'), '开启声音')
  await click('start')
  await visible('speed')
  assert.equal(await text('score'), '0')
  assert.deepEqual(errors, [])
  console.log(
    `Offline ${touch ? 'touch' : 'keyboard and mouse'} checks passed. Collected ${count} seeds and the first feather.`,
  )
} catch (err) {
  if (errors.length) console.error(errors)
  throw err
} finally {
  await browser.close()
}
