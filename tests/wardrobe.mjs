// Run after building index.html. The temporary game service and both browser
// profiles are isolated. All points and purchases come from player controls.
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import test from 'node:test'
import { items } from '../src/collection.js'
import { launchPage } from './launch-page.mjs'

const wallet = 'parrot-shop-v1'
const first = '锦羽甲'
const second = '桃桃乙'
const outfit = { eyes: 'round' }
for (const slot of ['head', 'neck', 'body', 'plumage']) {
  const free = items.find((item) => item.slot === slot && item.price === 0)
  assert.ok(free, 'missing free ' + slot)
  outfit[slot] = free.id
}

async function player(page, host, errors, touch = false) {
  page.setDefaultTimeout(15000)
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (entry) => {
    if (entry.text().includes('无法试穿')) errors.push(entry.text())
  })
  page.on('response', (res) => {
    if (res.url().startsWith(host + '/api/') && !res.ok()) errors.push([res.status(), res.url()])
  })
  await page.addInitScript(() => {
    // Slow GPUs should not change the position where the player jumps.
    const frames = new Map()
    let id = 0,
      t = performance.now()
    window.requestAnimationFrame = (fn) => (frames.set(++id, fn), id)
    window.cancelAnimationFrame = (n) => frames.delete(n)
    window.advance = (n) => {
      while (n-- > 0) {
        const fns = [...frames.values()]
        frames.clear()
        t += 75
        for (const fn of fns) fn(t)
      }
    }
  })
  const step = (n) => page.evaluate((n) => window.advance(n), n)
  const shot = async (name) => {
    if (!process.argv.includes('--shots')) return
    await mkdir('.tools', { recursive: true })
    await step(2)
    await page.screenshot({ path: '.tools/wardrobe-qa-' + name + '.png', animations: 'disabled' })
  }
  const el = (selector) => page.locator(selector)
  const press = (selector) => (touch ? el(selector).tap() : el(selector).click())
  const number = async (selector) => {
    const value = (await el(selector).innerText()).replaceAll(',', '')
    assert.match(value, /^\d+$/, selector)
    return Number(value)
  }
  const slot = (s) => press('#closetTabs [data-slot="' + s + '"]')
  const item = (id) => press('#shelf [data-item="' + id + '"]')
  async function menu(name) {
    await el('#start').waitFor()
    await step(2)
    assert.equal(await el('#profileOpen span').innerText(), name || '我的档案')
    assert.ok(!(await el('#storageWarning').isVisible()))
  }
  async function navigate(button, name) {
    await Promise.all([
      page.waitForEvent('framenavigated', (frame) => frame === page.mainFrame()),
      press(button),
    ])
    await menu(name)
  }
  async function login(name, copy) {
    await press('#accountOpen')
    if (copy !== undefined) {
      await press('#registerTab')
      await el('#copyGuest').setChecked(copy)
    }
    await el('#username').fill(name)
    await el('#password').fill('Test-wardrobe-' + name)
    await navigate('#submitLogin', name)
  }
  async function saved(name) {
    await press('#profileOpen')
    await el('#profileNote').filter({ hasText: '已保存到本机账号' }).waitFor()
    await press('#profileClose')
    const res = await page.request.get(host + '/api/me')
    assert.ok(res.ok())
    const { user, data } = await res.json()
    assert.equal(user, name)
    return JSON.parse(data[wallet] || 'null')
  }
  async function record(expected) {
    await el('#pointBook').waitFor()
    for (const k of ['Rounds', 'Earned', 'Seeds', 'Spent'])
      assert.equal(await number('#points' + k), expected[k.toLowerCase()], k)
    const rows = el('#pointRows > li[data-run]')
    assert.equal(await rows.count(), expected.rounds)
    for (const [i, run] of expected.history.entries()) {
      const row = rows.nth(i)
      assert.equal(Number(await row.getAttribute('data-run')), run.num)
      assert.equal(await row.locator('.pointIn strong').innerText(), '+' + (run.seeds + run.bonus))
    }
  }
  return { step, el, press, number, slot, item, menu, navigate, login, saved, record, shot }
}

test('麻籽入账、跨局记录、五件混搭、旧装扮迁移及触屏换号', { timeout: 210000 }, async (t) => {
  const root = resolve(tmpdir())
  const dir = await mkdtemp(join(root, 'parrot-wardrobe-'))
  const old = process.env.PARROT_DATA_DIR
  process.env.PARROT_DATA_DIR = dir
  let server, browser
  t.after(async () => {
    if (old === undefined) delete process.env.PARROT_DATA_DIR
    else process.env.PARROT_DATA_DIR = old
    await browser?.close()
    if (server) await new Promise((resolve) => server.close(resolve))
    assert.equal(dirname(resolve(dir)), root)
    await rm(dir, { recursive: true, force: true, maxRetries: 5 })
  })
  const { listen } = await import('../serve.mjs')
  server = await listen(0)
  const host = 'http://127.0.0.1:' + server.address().port
  const launch = await launchPage({ viewport: { width: 1170, height: 760 } })
  browser = launch.browser
  const { page } = launch
  const errors = []
  const d = await player(page, host, errors)
  await page.goto(host)
  await d.menu()
  await d.login(first, false)
  let seeds = 0,
    earned = 0,
    totals
  for (const [scene, key] of [
    ['forest', 'Space'],
    ['snow', 'KeyJ'],
  ]) {
    await page.goto(host + '/?scene=' + scene + '&mode=open&food=seed&bird=lorikeet')
    await d.menu(first)
    await d.press('#start')
    await d.step(12)
    await page.keyboard.down('KeyW')
    await d.step(45)
    assert.ok(await d.el('#trouble').isVisible())
    await page.keyboard.press(key)
    await d.step(14)
    await page.keyboard.up('KeyW')
    await d.step(5)
    const picked = await d.number('#score')
    assert.ok(picked > 0)
    seeds += picked
    earned += picked + 3
    assert.equal(await d.number('#pocket b'), earned)
    await d.press('#pause')
    assert.equal(await d.el('#pausePoints strong').innerText(), '本局 +' + (picked + 3) + ' 积分')
    await d.press('#pauseHome')
    totals = await d.saved(first)
    assert.equal(totals.seeds, seeds)
    assert.equal(totals.earned, earned)
    assert.equal(totals.coins, earned)
    assert.equal(totals.rounds, scene === 'forest' ? 1 : 2)
    const run = totals.history[0]
    assert.equal(run.seeds, picked)
    assert.equal(run.bonus, 3)
    assert.equal(run.world, scene)
    if (scene === 'forest') {
      await d.press('#start')
      await d.step(12)
      assert.equal(await d.number('#score'), picked)
      await d.press('#pause')
      await d.press('#pauseHome')
      const resume = await d.saved(first)
      assert.equal(resume.rounds, 1)
      assert.equal(resume.coins, earned)
      assert.equal(resume.seeds, seeds)
    }
  }
  await d.press('#profileOpen')
  assert.equal(await d.number('#profileBalance'), earned)
  assert.equal(await d.el('#profileRounds').innerText(), '2 局')
  await d.press('#profileRecords')
  await d.record(totals)
  await d.press('#wearTab')
  await d.item('crown')
  assert.ok(await d.el('#purchase').isDisabled())
  await d.press('#cancelTry')
  assert.ok(earned >= 12)
  for (let n = 0; n < 3; n++) {
    await d.item('round')
    await d.press('#purchase') // buy, take off, put back on
    await d.step(2)
    assert.equal(await d.number('#shop .menuCoins b'), earned - 12)
  }
  for (const [slot, id] of Object.entries(outfit)) {
    if (slot === 'eyes') continue
    await d.slot(slot)
    await d.item(id)
    await d.step(2)
    await d.press('#purchase')
  }
  await d.slot('all')
  await d.shot('outfit')
  await d.press('#ownedOnly')
  assert.equal(await d.el('#shelf [data-item]:visible').count(), 5)
  await d.press('#turnLeft')
  await d.step(2)
  assert.doesNotMatch(await d.el('#previewStatus').innerText(), /无法预览/)
  await d.press('#recordTab')
  await d.record({ ...totals, spent: 12 })
  await d.shot('record')
  await d.press('#shopClose')
  if (await d.el('#profileClose').isVisible()) await d.press('#profileClose')
  const look = await d.saved(first)
  assert.deepEqual(look.outfit, outfit)
  assert.deepEqual(new Set(look.owned), new Set(Object.values(outfit)))
  assert.equal(look.spent, 12)
  assert.equal(look.earned, earned)
  assert.equal(look.coins, earned - 12)
  assert.equal(await page.evaluate((key) => localStorage.getItem(key), wallet), null)
  await d.press('#profileOpen')
  await d.navigate('#signOut')
  await d.login(first)
  assert.deepEqual(await d.saved(first), look)
  t.diagnostic(
    '2 runs, ' + seeds + ' seeds, ' + earned + ' points. Re-equipping and switching accounts cost nothing.',
  )

  // Simulate a returning guest with the original four-item store. Copy the
  // guest wallet during registration in a second, touch-only browser profile.
  const mobile = await browser.newPage({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 360, height: 640 },
  })
  const m = await player(mobile, host, errors, true)
  await mobile.goto(host)
  await m.menu()
  const legacy = { coins: 40, owned: ['round', 'crown'], wearing: 'round', stamps: ['ants'] }
  await mobile.evaluate(({ key, value }) => localStorage.setItem(key, JSON.stringify(value)), {
    key: wallet,
    value: legacy,
  })
  await mobile.reload()
  await m.menu()
  await m.login(second, true)
  await m.press('#shopLink')
  assert.equal(await m.number('#shop .menuCoins b'), legacy.coins)
  assert.equal(await m.el('#purchase').innerText(), '摘下来')
  await m.press('#recordTab')
  await m.record({ rounds: 0, earned: 120, seeds: 0, spent: 80, history: [] })
  assert.ok(await m.el('#pointBook .pointMigration').isVisible())
  await m.press('#wearTab')
  await m.slot('head')
  await m.press('#ownedOnly')
  await m.item('crown')
  await m.press('#purchase')
  await m.press('#ownedOnly')
  await m.slot('neck')
  await m.press('#freeOnly')
  await m.item(outfit.neck)
  await m.press('#purchase')
  await m.shot('portrait')
  await m.press('#turnRight')
  await m.press('#freeOnly')
  await mobile.setViewportSize({ width: 640, height: 360 })
  await m.step(3)
  await m.slot('eyes')
  await m.item('aviator')
  await m.press('#purchase')
  assert.equal(await m.number('#shop .menuCoins b'), 0)
  await m.shot('landscape')
  await m.press('#shopClose')
  const other = await m.saved(second)
  assert.equal(other.outfit.head, 'crown')
  assert.equal(other.outfit.eyes, 'aviator')
  assert.equal(other.outfit.neck, outfit.neck)
  assert.deepEqual(other.stamps, legacy.stamps)
  assert.ok(other.owned.includes('round'))
  assert.equal(other.rounds, 0)
  assert.equal(other.coins, 0)
  assert.equal(other.earned, legacy.coins + 12 + 68)
  assert.equal(other.spent, 12 + 68 + 40)
  // Clearing the outfit must keep the entire inventory. Try on another
  // piece after re-equipping, then close without committing the preview.
  await m.press('#shopLink')
  await m.press('#clearOutfit')
  await m.press('#ownedOnly')
  assert.equal(await m.el('#shelf [data-item]:visible').count(), other.owned.length)
  await m.item('aviator')
  await m.press('#purchase')
  await m.item('crown')
  await m.step(2)
  await m.press('#shopClose')
  const cleaned = await m.saved(second)
  assert.deepEqual(cleaned.outfit, { eyes: 'aviator' })
  assert.deepEqual(new Set(cleaned.owned), new Set(other.owned))
  assert.equal(cleaned.spent, other.spent)
  assert.equal(cleaned.coins, other.coins)
  await m.login(first)
  assert.deepEqual(await m.saved(first), look)
  assert.deepEqual(JSON.parse(await mobile.evaluate((key) => localStorage.getItem(key), wallet)), legacy)
  assert.deepEqual(errors, [])
  t.diagnostic('Legacy gear, touch filters, portrait/landscape redemption and separate balances passed.')
})
