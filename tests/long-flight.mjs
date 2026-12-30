// Exercise the ordinary home screen, without forcing the free-flight game mode.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { launchPage } from './launch-page.mjs'

const portrait = { width: 390, height: 844 }
const landscape = { width: 844, height: 390 }
const scenes = ['home', 'forest', 'snow', 'island']
const shots = process.argv.includes('--shots')
if (shots) await mkdir('.tools/long-flight', { recursive: true })

async function check(touch) {
  const { browser, page } = await launchPage({
    viewport: touch ? portrait : { width: 1100, height: 640 },
    hasTouch: touch,
    isMobile: touch,
  })
  const device = touch ? 'Touch' : 'Keyboard'
  try {
    page.setDefaultTimeout(15000)
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.route(/^https?:/, (route) => {
      errors.push(route.request().url())
      return route.abort()
    })
    // Drive only the clock. All taps, keypresses and altitude readings use the built game.
    await page.addInitScript(() => {
      const frames = new Map()
      let time,
        id = 0
      window.requestAnimationFrame = (fn) => {
        frames.set(++id, fn)
        return id
      }
      window.cancelAnimationFrame = (key) => frames.delete(key)
      window.advance = (n) => {
        time ??= performance.now()
        while (n-- > 0) {
          const pending = [...frames.values()]
          frames.clear()
          time += 75
          for (const fn of pending) fn(time)
        }
      }
    })
    const step = (n) => page.evaluate((n) => window.advance(n), n)
    const el = (id) => page.locator('#' + id)
    const press = (id) => (touch ? el(id).tap() : el(id).click())
    const fly = () => (touch ? press('takeoff') : page.keyboard.press('k'))
    const altitude = async () => {
      const label = await el('airHelp').innerText()
      assert.match(label, /高度\s*-?\d+\s*m/)
      return Number(label.match(/-?\d+/)[0])
    }
    const air = async (yes) => assert.equal(await page.getAttribute('body', 'data-air'), String(yes))
    const cdp = touch ? await page.context().newCDPSession(page) : null

    async function hold(id, key, n) {
      if (touch) {
        const r = await el(id).boundingBox()
        const point = { x: r.x + r.width / 2, y: r.y + r.height / 2, id: 1 }
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] })
        if (id === 'stick') {
          point.y -= r.width * 0.2
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point] })
        }
      } else await page.keyboard.down(key)
      await step(n)
      if (id === 'stick') assert.ok(Number(await el('speed').innerText()) > 4, 'Unable to fly forward')
      if (touch) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      else await page.keyboard.up(key)
      await step(4)
    }

    async function capture(scene, state) {
      if (!shots) return
      await page.screenshot({
        path: '.tools/long-flight/' + device + '-' + scene + '-' + state + '.jpg',
        animations: 'disabled',
        quality: 93,
      })
    }

    async function button(label) {
      const target = el('takeoff')
      assert.ok(await target.isVisible(), 'Flight control disappeared')
      if (label) assert.equal(await target.locator('span').innerText(), label)
      if (!touch) return
      const reachable = await target.evaluate((node) => {
        const r = node.getBoundingClientRect()
        return (
          r.width >= 44 &&
          r.height >= 44 &&
          r.left >= 0 &&
          r.right <= innerWidth &&
          r.top >= 0 &&
          r.bottom <= innerHeight &&
          node.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
        )
      })
      assert.ok(reachable, 'Flight control clipped or blocked at ' + JSON.stringify(page.viewportSize()))
    }

    await page.goto(new URL('../index.html', import.meta.url).href)
    await el('start').waitFor()
    for (const [i, scene] of scenes.entries()) {
      if (touch) await page.setViewportSize(i % 2 ? landscape : portrait)
      if (i) await press('pick-' + scene)
      await el('start').waitFor()
      assert.equal(await el('long').getAttribute('aria-pressed'), 'true')
      assert.equal(await el('pick-' + scene).getAttribute('aria-pressed'), 'true')
      await press('start')
      await step(14)
      await air(false)
      await button('起飞')
      await capture(scene, 'ground')
      if (touch) {
        // A normal jump temporarily prevents takeoff but must not remove the button.
        await press('jump')
        await step(4)
        await button()
        await step(16)
      }
      await fly()
      await step(20)
      await air(true)
      await button('落地')
      if (touch) {
        assert.equal(await el('jump').innerText(), '上升')
        assert.equal(await el('roll').innerText(), '下降')
      }
      const low = await altitude()
      await hold('jump', 'Space', 9)
      const high = await altitude()
      assert.ok(high > low + 2, scene + ' failed to climb')
      await hold('roll', 'j', 6)
      assert.ok((await altitude()) < high - 1, scene + ' failed to descend')
      // Remain aloft past both the old 4.8 s auto-landing and 6.6 s forced drop.
      await step(60)
      await air(true)
      assert.ok(await el('navigate').isVisible(), 'Missing route guidance')
      if (touch) {
        await page.setViewportSize(i % 2 ? portrait : landscape)
        await step(2)
      }
      await button('落地')
      await hold('stick', 'w', 6)
      await air(true)
      await capture(scene, 'air')
      await fly()
      await step(28)
      await air(false)
      await button('起飞')
      if (touch && scene === 'forest') {
        // Exhaustion should replace the label, not remove the control.
        await fly()
        await step(200)
        await air(false)
        await button('回力中')
        await step(92)
        await button('起飞')
      }
      await press('pause')
      await press('pauseHome')
      await el('start').waitFor()
      assert.deepEqual(errors, [])
      console.log(device, scene, 'long flight, altitude controls and landing OK')
    }
  } finally {
    await browser.close()
  }
}

await check(true)
await check(false)
