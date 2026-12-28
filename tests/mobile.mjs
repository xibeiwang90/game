// Run with node tests/mobile.mjs after building. Only animation time is mocked.
// Touch input comes from Chrome and assertions use the same controls a player sees.
import assert from 'node:assert/strict'
import { launchPage } from './launch-page.mjs'

const portrait = { width: 390, height: 844 }
const { browser, page } = await launchPage({ viewport: portrait, isMobile: true, hasTouch: true })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
try {
  page.setDefaultTimeout(15_000)
  await page.addInitScript(() => {
    let now,
      id = 0
    const callbacks = new Map()
    window.requestAnimationFrame = (fn) => {
      callbacks.set(++id, fn)
      return id
    }
    window.cancelAnimationFrame = (key) => callbacks.delete(key)
    window.step = (frames) => {
      now ??= performance.now()
      while (frames-- > 0) {
        const pending = [...callbacks.values()]
        callbacks.clear()
        now += 75
        for (const fn of pending) fn(now)
      }
    }
  })
  const step = (n = 1) => page.evaluate((n) => window.step(n), n)
  const el = (id) => page.locator('#' + id)
  const speed = async () => Number(await el('speed').innerText())
  const altitude = async () => Number((await el('airHelp').innerText()).match(/\d+/)[0])
  const device = await page.context().newCDPSession(page)
  const send = (type, ...touchPoints) => device.send('Input.dispatchTouchEvent', { type, touchPoints })
  async function finger(target, id, offset = 0) {
    const rect = await el(target).boundingBox()
    assert.ok(rect, 'Missing control ' + target)
    return { id, x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 + offset * rect.width * 0.35 }
  }
  async function checkControls() {
    const errors = await page.evaluate(() => {
      const issues = []
      const ids = ['jump', 'roll', 'takeoff', 'stick', 'navigate']
      const visible = [...ids, 'message', 'hint', 'trouble', 'airHelp', 'radar', 'balance', 'speedometer']
        .map((id) => document.getElementById(id))
        .filter(
          (node) => node.getBoundingClientRect().width && getComputedStyle(node).visibility === 'visible',
        )
      for (const node of visible.filter((el) => ids.includes(el.id))) {
        const r = node.getBoundingClientRect()
        if (
          r.width < 44 ||
          r.height < 44 ||
          r.x < 0 ||
          r.right > innerWidth ||
          r.y < 0 ||
          r.bottom > innerHeight
        )
          issues.push(node.id + ' size or position')
        if (!node.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)))
          issues.push(node.id + ' blocked')
        for (const other of visible) {
          if (node === other) continue
          const b = other.getBoundingClientRect()
          if (r.left < b.right && b.left < r.right && r.top < b.bottom && b.top < r.bottom)
            issues.push(node.id + ' overlaps ' + other.id)
        }
      }
      return issues
    })
    assert.deepEqual(errors, [], JSON.stringify(page.viewportSize()) + ': ' + errors.join(', '))
  }

  await page.goto(
    new URL('../index.html?mode=open&scene=forest&bird=lorikeet&food=seed', import.meta.url).href,
  )
  await el('start').tap()
  await step(14)
  const centre = await finger('stick', 1)
  const slow = await finger('stick', 1, -0.25)
  const sprint = await finger('stick', 1, -1)
  const jump = await finger('jump', 2)
  const second = await finger('stick', 3, 0.8)
  await send('touchStart', centre)
  await step(2)
  assert.equal(await speed(), 0)
  await send('touchMove', slow)
  await step(4)
  assert.ok((await speed()) > 2 && (await speed()) < 5)
  await send('touchMove', sprint)
  await step(9)
  assert.equal(await speed(), 14)
  await send('touchStart', sprint, second, jump)
  await step(10)
  assert.equal(await speed(), 14, 'Another finger on the stick stole the direction')
  assert.equal(await el('jumpMeter').getAttribute('aria-valuenow'), '100')
  await send('touchCancel')
  await step(8)
  assert.equal(await speed(), 0)
  assert.ok(await el('jumpMeter').isHidden())

  // Release only the right thumb. Left stick should keep moving while airborne.
  await send('touchStart', slow, jump)
  await step(10)
  assert.ok(await el('jumpMeter').isVisible(), 'Cancelled gesture launched a jump')
  await send('touchEnd', jump)
  await step(2)
  await send('touchStart', slow, jump)
  await step()
  assert.ok(await el('jumpMeter').isHidden(), 'A mid-air press must not begin a charge')
  assert.ok((await speed()) > 2)
  await send('touchEnd')
  await step(19)
  assert.equal(await speed(), 0)
  await el('takeoff').tap()
  await step(18)
  assert.equal(await el('jump').innerText(), '上升')
  assert.equal(await el('roll').innerText(), '下降')
  const low = await altitude()
  await send('touchStart', slow, jump)
  await step(10)
  const high = await altitude()
  assert.ok(high > low + 2)
  await send('touchEnd', jump)
  await send('touchStart', slow, await finger('roll', 4))
  await step(12)
  assert.ok((await altitude()) < high)
  await send('touchEnd')
  await step(8)
  await checkControls()
  await el('takeoff').tap()
  await step(40)
  assert.equal(await el('jump').innerText(), '跳跃')

  // Rotation during a two-thumb gesture must not trigger a jump or leave a
  // stuck movement vector after the browser drops pointer capture.
  await send('touchStart', centre, jump)
  await step(3)
  assert.ok(await el('jumpMeter').isVisible())
  for (const [width, height] of [
    [844, 390],
    [568, 320],
    [320, 568],
    [360, 640],
    [390, 844],
    [744, 982],
    [1024, 600],
  ]) {
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(80)
    await step(3)
    assert.ok(await el('jumpMeter').isHidden())
    assert.equal(await speed(), 0)
    await checkControls()
  }
  // Chrome's injected contacts outlive the emulated orientation change.
  await send('touchEnd')
  await el('pause').tap()
  assert.ok(await el('touch').isHidden())
  await el('resume').tap()
  await step()
  assert.ok(await el('touch').isVisible())

  // On the short phone the warning should leave the bird visible and the
  // compass tappable. Follow the illuminated jump cue while steering.
  await page.setViewportSize({ width: 320, height: 568 })
  await el('pause').tap()
  await el('restart').tap()
  await step(14)
  const forward = await finger('stick', 1, -0.57)
  const leap = await finger('jump', 2)
  await send('touchStart', forward)
  const cue = page.locator('#trouble.urgent[data-action="jump"]:visible')
  for (let i = 0; i < 35 && !(await cue.isVisible()); i++) await step(2)
  assert.ok(await cue.isVisible())
  assert.match(await cue.innerText(), /蚁队/)
  assert.ok(await el('jump').evaluate((node) => parseFloat(getComputedStyle(node).outlineWidth) >= 3))
  await checkControls()
  await send('touchStart', forward, leap)
  await step(2)
  await send('touchEnd', leap)
  await step(13)
  await send('touchEnd')
  assert.match(await el('message').innerText(), /\+3\s*积分/)
  assert.deepEqual(errors, [])
  console.log(
    'Mobile joystick, touch ownership, cancellation, jumps, flight, rotation, layout and dodge passed.',
  )
} finally {
  await browser.close()
}
