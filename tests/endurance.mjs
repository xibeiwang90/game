// Keep player data out of the test. Only the animation clock is stepped;
// keyboard, touch, saves, pickups and rendering use the offline game itself.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { launchPage } from './launch-page.mjs'
const url = new URL('../index.html?mode=open&scene=forest&bird=macaw&food=seed', import.meta.url)
const shots = process.argv.includes('--shots')
if (shots) await mkdir('.tools', { recursive: true })

async function check(touch) {
  const device = touch ? 'touch' : 'keyboard'
  const { browser, page } = await launchPage(
    {
      viewport: touch ? { width: 390, height: 844 } : { width: 1152, height: 648 },
      hasTouch: touch,
      isMobile: touch,
    },
    process.argv.includes('--edge') ? 'msedge' : 'chrome',
  )
  try {
    page.setDefaultTimeout(12000)
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('request', (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url())
    })
    await page.addInitScript(() => {
      let t = performance.now(),
        next = 0
      const frames = new Map()
      window.requestAnimationFrame = (fn) => {
        frames.set(++next, fn)
        return next
      }
      window.cancelAnimationFrame = (id) => frames.delete(id)
      window.advance = (n, dt) => {
        while (n-- > 0) {
          t += dt
          const all = [...frames.values()]
          frames.clear()
          for (const fn of all) fn(t)
        }
      }
    })
    const step = (n = 1, dt = 75) => page.evaluate(([n, dt]) => window.advance(n, dt), [n, dt])
    const at = (id) => page.locator('#' + id)
    const act = (id) => (touch ? at(id).tap() : at(id).click())
    const fly = () => (touch ? act('takeoff') : page.keyboard.press('k'))
    const mode = (m) => page.locator('body[data-mode="' + m + '"]').waitFor({ state: 'attached' })
    const read = async (name) => {
      const state = await page.evaluate(() => {
        const el = (id) => document.getElementById(id)
        return {
          value: Number(el('stamina').getAttribute('aria-valuenow')),
          seeds: Number(el('score').textContent),
          points: Number(el('pocket').querySelector('b').textContent),
          air: document.body.dataset.air === 'true',
          speed: Number(el('speed').textContent),
          stars: Number(el('health').getAttribute('aria-valuenow')),
        }
      })
      if (name && shots)
        await page.screenshot({
          path: '.tools/endurance-' + device + '-' + name + '.jpg',
          animations: 'disabled',
          quality: 90,
        })
      assert.ok(state.value >= 0 && state.value <= 100, JSON.stringify(state))
      return state
    }
    const cdp = touch ? await page.context().newCDPSession(page) : null
    const walk = async (on) => {
      if (!touch) return on ? page.keyboard.down('w') : page.keyboard.up('w')
      if (!on) return cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      const box = await at('stick').boundingBox()
      const contact = { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [contact] })
      contact.y -= box.width * 0.2
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [contact] })
    }

    await page.goto(url.href)
    await mode('menu')
    await act('start')
    await mode('play')
    await step(14)
    assert.equal(await at('stamina').getAttribute('role'), 'progressbar')
    assert.equal((await read('start')).value, 100)
    await fly()
    await step(140)
    const air = await read('flight')
    assert.equal(air.air, true)
    assert.ok(air.value < 60 && air.value > 25)
    assert.ok(await at('stamina').isVisible())
    assert.equal(air.seeds, 0)
    await act('pocket')
    await mode('shop')
    await step(28)
    await act('shopClose')
    await mode('play')
    await step(1, 16)
    const played = await read()
    assert.ok(Math.abs(played.value - air.value) <= 1)
    await act('pause')
    await mode('pause')
    await step(25)
    await act('resume')
    await mode('play')
    await step(1, 16)
    assert.ok(Math.abs((await read()).value - played.value) <= 1)
    await act('pause')
    await page.reload()
    await mode('menu')
    assert.match(await at('start').textContent(), /继续/)
    await act('start')
    await step(2, 25)
    const resumed = await read()
    assert.equal(resumed.air, true)
    assert.ok(Math.abs(resumed.value - played.value) <= 1)

    await fly()
    await step(21)
    const grounded = await read('ground')
    assert.equal(grounded.air, false)
    await step(10, 50)
    const idle = await read()
    assert.ok(idle.value - grounded.value >= 1 && idle.value - grounded.value <= 2)
    await walk(true)
    await step(10, 50)
    const moved = await read()
    assert.ok(moved.speed > 0 && moved.value - idle.value > idle.value - grounded.value)
    assert.equal(moved.seeds, 0)
    let before = moved,
      next
    for (let i = 0; i < 18; i++) {
      await step(1, 50)
      next = await read()
      if (next.seeds) break
      before = next
    }
    await walk(false)
    assert.equal(next.seeds, 1)
    assert.equal(next.points, 1)
    assert.equal(await at('staminaGain').innerText(), '+25%')
    assert.ok(await at('staminaGain').isVisible())
    assert.ok(
      next.value - before.value >= 24 && next.value - before.value <= 27,
      JSON.stringify({ before, next }),
    )
    assert.ok(next.value - before.value > moved.value - grounded.value)
    await read('seed')
    await step(5)
    await fly()
    await step(12)
    assert.ok((await read()).air)
    // No further actions: even a stationary hover must eventually end.
    for (let i = 0; i < 23 && (await read()).value > 10; i++) await step(12)
    const low = await read('low')
    assert.ok(low.air && low.value <= 10)
    for (let i = 0; i < 16 && (await at('staminaLabel').textContent()) !== '滑翔'; i++) await step(3)
    const gliding = await read('glide')
    assert.equal(await at('staminaLabel').textContent(), '滑翔')
    assert.equal(gliding.value, 0)
    assert.ok(gliding.air)
    for (let i = 0; i < 12 && (await read()).air; i++) await step(3)
    const rested = await read('tired')
    assert.ok(!rested.air && rested.value < 20)
    assert.equal(rested.stars, grounded.stars)
    assert.match(await at('takeoff').textContent(), /回力中/)
    await fly()
    await step(2)
    assert.equal((await read()).air, false)
    await walk(true)
    await step(17)
    await walk(false)
    assert.ok((await read()).value >= 20)
    await fly()
    await step(4)
    assert.ok((await read()).air)
    assert.deepEqual(errors, [])
    console.log(
      device,
      'flight',
      air.value,
      'landing',
      grounded.value,
      'moving',
      moved.value,
      'seed',
      before.value,
      'to',
      next.value,
      'automatic landing',
      rested.value,
      'takeoff OK',
    )
  } finally {
    await browser.close()
  }
}

await check(false)
await check(true)
