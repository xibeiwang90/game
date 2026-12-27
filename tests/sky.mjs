// Exercise only the offline bundle with a new, disposable browser profile.
import { launchPage } from './launch-page.mjs'
import assert from 'node:assert/strict'
const touch = process.argv.includes('--touch')
const { browser, page: p } = await launchPage(
  {
    viewport: touch ? { width: 390, height: 844 } : { width: 1100, height: 640 },
    hasTouch: touch,
    isMobile: touch,
  },
  process.argv.includes('--edge') ? 'msedge' : 'chrome',
)
try {
  p.setDefaultTimeout(12000)
  const errors = []
  p.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url())
  })
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await p.addInitScript(() => {
    const frames = new Map()
    let t = performance.now(),
      i = 0
    window.requestAnimationFrame = (f) => {
      frames.set(++i, f)
      return i
    }
    window.cancelAnimationFrame = (id) => frames.delete(id)
    window.step = (n) => {
      while (n-- > 0) {
        t += 50
        const all = [...frames.values()]
        frames.clear()
        for (const f of all) f(t)
      }
    }
  })
  const at = (id) => p.locator('#' + id)
  const action = (id) => (touch ? at(id).tap() : at(id).click())
  const tick = (n = 1) => p.evaluate((n) => window.step(n), n)
  const mode = async (m) => {
    await p.locator('body[data-mode="' + m + '"]').waitFor({ state: 'attached' })
    await tick(2)
  }
  const fly = () => (touch ? action('takeoff') : p.keyboard.press('k'))
  const air = async (b) => assert.equal(await p.getAttribute('body', 'data-air'), String(b))
  const height = async () => Number((await at('airHelp').textContent()).match(/\d+/)?.[0])
  async function checkNavigation() {
    const original = p.viewportSize()
    try {
      for (const [width, height] of [
        [1266, 1261],
        [1024, 1366],
        [760, 900],
        [641, 680],
        [640, 780],
        [390, 844],
        [1280, 720],
      ]) {
        await p.setViewportSize({ width, height })
        const rect = await at('navigate').boundingBox()
        const label = 'Navigation at ' + width + '×' + height + ': ' + JSON.stringify(rect)
        assert.ok(rect && rect.height >= 26 && rect.height <= 48, label)
        assert.ok(rect.x >= 0 && rect.x + rect.width <= width, label)
        assert.ok(width > 640 ? rect.y + rect.height < height * 0.3 : rect.y > height * 0.66, label)
      }
    } finally {
      await p.setViewportSize(original)
    }
  }
  const cdp = touch ? await p.context().newCDPSession(p) : null
  async function hold(id, code, n, during) {
    if (touch) {
      const rect = await at(id).boundingBox()
      const point = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2, id: 1 }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] })
      if (id === 'stick')
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [{ ...point, y: point.y - rect.width * 0.2 }],
        })
    } else await p.keyboard.down(code)
    await tick(n)
    if (during) await during()
    if (touch) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    else await p.keyboard.up(code)
    await tick(7)
  }
  await p.goto(new URL('../index.html?mode=open&bird=lorikeet&food=seed&scene=forest', import.meta.url).href)
  await mode('menu')
  assert.equal(await at('open').getAttribute('aria-pressed'), 'true')
  await action('itinerary')
  await mode('atlas')
  assert.ok((await p.locator('#stops li').count()) >= 8)
  await action('atlasClose')
  await mode('menu')
  await action('start')
  await mode('play')
  await tick(18)
  await air(false)
  assert.ok(await at('balance').isVisible())
  const meter = at('jumpMeter')
  await hold('jump', 'Space', 7, async () => {
    assert.ok(await meter.isVisible())
    const pct = Number(await meter.getAttribute('aria-valuenow'))
    assert.ok(pct > 40 && pct < 55)
    const box = await meter.boundingBox()
    assert.ok(box.x + box.width < p.viewportSize().width * 0.4 && box.height < 55)
    await tick(11)
    assert.equal(await meter.getAttribute('aria-valuenow'), '100')
    assert.equal(await at('jumpHeight').textContent(), '↑4.9m')
    assert.equal(await at('jumpLabel').textContent(), '蓄力 100%')
    assert.equal(await at('jumpClock').textContent(), '0.65 / 0.65 秒')
  })
  assert.ok(await meter.isHidden())
  // Still airborne after the release. A second press must not start a new charge.
  await hold('jump', 'Space', 4, async () => assert.ok(await meter.isHidden()))
  await tick(15)
  await fly()
  await tick(18)
  await air(true)
  assert.ok((await height()) >= 7)
  await hold('stick', 'w', 31)
  assert.match(await at('quest').innerText(), /1\s*\//)
  const alt = await height()
  await hold('jump', 'Space', 16, async () => assert.ok(await meter.isHidden()))
  assert.ok((await height()) >= alt + 4)
  await hold('roll', 'j', 10)
  assert.ok((await height()) < alt + 4)
  await action('pause')
  await mode('pause')
  const resumed = await height()
  await p.reload()
  await mode('menu')
  assert.match(await at('start').textContent(), /继续/)
  await action('start')
  await mode('play')
  await air(true)
  assert.equal(await height(), resumed)
  assert.match(await at('quest').innerText(), /1\s*\//)
  await fly()
  await tick(42)
  await air(false)
  assert.ok(await at('balance').isVisible())
  await action('atlasOpen')
  await mode('atlas')
  await p.locator('#stops button:enabled').first().click()
  await mode('play')
  await action('pause')
  await mode('pause')
  await action('crossWorld')
  await mode('play')
  assert.equal(await p.getAttribute('body', 'data-open'), 'false')
  assert.ok(await at('navigate').isVisible())
  assert.match(await at('navigate').textContent(), /追萤火虫/)
  await action('pause')
  await mode('pause')
  await action('crossWorld')
  await mode('play')
  assert.match(await at('quest').innerText(), /1\s*\//)
  await action('pause')
  await mode('pause')
  await action('pauseHome')
  await mode('menu')
  for (const scene of ['home', 'island', 'snow']) {
    await action('pick-' + scene)
    await mode('menu')
    await action('start')
    await mode('play')
    await tick(18)
    if (scene === 'home') {
      assert.match(await at('navigate').textContent(), /欢聚客厅/)
      await checkNavigation()
      if (touch) await action('treasureButton')
      else await p.keyboard.press('t')
      await mode('atlas')
      assert.ok(await at('clueCards').isVisible())
      assert.match(await at('clueCards').textContent(), /沙发/)
      assert.equal(await p.locator('#clueCards .clue').count(), 4)
      await action('flightTab')
      assert.ok(await at('atlasMap').isVisible())
      await action('atlasClose')
      await mode('play')
    }
    await fly()
    await tick(18)
    await air(true)
    await hold('stick', 'w', 31)
    assert.match(await at('quest').innerText(), /1\s*\//)
    await fly()
    await tick(42)
    if ((await p.getAttribute('body', 'data-air')) !== 'false')
      console.log(
        scene,
        await at('message').textContent(),
        await at('takeoff').textContent(),
        await at('speed').textContent(),
        await at('airHelp').textContent(),
        await at('navigate').textContent(),
      )
    await air(false)
    await action('pause')
    await mode('pause')
    await action('pauseHome')
    await mode('menu')
  }
  assert.deepEqual(errors, [])
  console.log(
    touch ? 'Touch' : 'Keyboard',
    'flight, 4 districts, roll controls, map selection, landing, save and cross-mode resume OK',
  )
} finally {
  await browser.close()
}
