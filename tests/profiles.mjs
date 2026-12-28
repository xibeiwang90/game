// Test the built game with a temporary database and a fresh Chrome profile.
// The UI is the only writer. The game clock advances in 75 ms steps.
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { test } from 'node:test'
import { chromium } from 'playwright-core'
import { secretCatalog } from '../src/secrets.js'

async function chrome() {
  for (let i = 0; ; i++) {
    const browser = await chromium.launch({
      headless: true,
      channel: 'chrome',
      args: ['--mute-audio', '--enable-unsafe-swiftshader'],
    })
    let timer
    try {
      const page = await Promise.race([
        browser.newPage({ viewport: { width: 1152, height: 720 } }),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error('Chrome new tab timed out')), 10000)
        }),
      ])
      return { browser, page }
    } catch (error) {
      await browser.close()
      if (i >= 2) throw error
    } finally {
      clearTimeout(timer)
    }
  }
}

test('游客档案、账号独立存档、刷新和重登后续玩', { timeout: 180000 }, async (t) => {
  const root = resolve(tmpdir())
  const dir = await mkdtemp(join(root, 'parrot-browser-'))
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
  const base = 'http://127.0.0.1:' + server.address().port
  const launch = await chrome()
  browser = launch.browser
  const { page } = launch
  page.setDefaultTimeout(17000)
  const issues = []
  page.on('pageerror', (error) => issues.push(error.message))
  page.on('response', (res) => {
    if (res.url().startsWith(base + '/api/') && !res.ok()) issues.push([res.status(), res.url()])
  })
  await page.addInitScript(() => {
    const frames = new Map()
    let last = 0,
      time
    window.requestAnimationFrame = (fn) => (frames.set(++last, fn), last)
    window.cancelAnimationFrame = (id) => frames.delete(id)
    window.advance = (n) => {
      time ??= performance.now()
      while (n-- > 0) {
        time += 75
        const pending = [...frames.values()]
        frames.clear()
        for (const fn of pending) fn(time)
      }
    }
  })

  const el = (id) => page.locator('#' + id)
  const click = (id) => el(id).click()
  const text = (id) => el(id).innerText()
  const advance = (n) => page.evaluate((count) => window.advance(count), n)
  const active = async (id) => assert.equal(await el(id).getAttribute('aria-pressed'), 'true', id)
  const routeKey = 'parrot-long-walk-v1-forest'
  const treasure = secretCatalog.find((p) => p.id === 'home-button')
  const read = (data) => ({
    team: JSON.parse(data['parrot-team'] || '{}'),
    shop: JSON.parse(data['parrot-shop-v1'] || 'null'),
    forest: JSON.parse(data[routeKey] || 'null'),
    treasures: JSON.parse(data['parrot-treasure-v1'] || '{"found":[]}').found,
    playroom: JSON.parse(data['parrot-sky-v1-home'] || 'null'),
  })
  const guest = async () => read(await page.evaluate(() => ({ ...localStorage })))
  async function account(username) {
    const res = await page.request.get(base + '/api/me')
    assert.ok(res.ok())
    const { user, data } = await res.json()
    assert.equal(user, username)
    return read(data || {})
  }
  async function menu(username = null) {
    await el('start').waitFor()
    await advance(2)
    assert.equal(await text('profileOpen span'), username || '我的档案')
    assert.equal(await text('accountOpen'), username ? '切换账号' : '登录 / 注册')
    assert.equal(await el('storageWarning').isVisible(), false)
  }
  async function switchPage(button, username) {
    await Promise.all([
      page.waitForEvent('framenavigated', (frame) => frame === page.mainFrame()),
      click(button),
    ])
    await menu(username)
  }
  async function signIn(name, copy = null, direct = true) {
    if (direct) await click('accountOpen')
    else {
      await click('profileOpen')
      await click('signIn')
    }
    await active('loginTab')
    if (copy !== null) {
      await click('registerTab')
      await el('copyGuest').setChecked(copy)
    }
    await el('username').fill(name)
    await el('password').fill('Test-' + name + '-1234')
    await switchPage('submitLogin', name)
  }
  async function signOut() {
    await click('profileOpen')
    await switchPage('signOut', null)
    await account(null)
  }
  async function choose(id, pace) {
    await click('birdPick')
    await click('select-' + id)
    await active('select-' + id)
    await click('chosen')
    await click('profileOpen')
    await click(pace)
    await active(pace)
    await click('profileClose')
  }
  async function play(id) {
    await click(id)
    await el('pause').waitFor()
    await advance(12)
  }
  async function home() {
    await click('pause')
    await click('pauseHome')
    await el('start').waitFor()
    assert.match(await text('start'), /继续/)
  }
  async function catchFly(n) {
    for (let attempt = 0; attempt < 3; attempt++) {
      const target = await text('navigate')
      assert.ok(target.includes(n + '/3'), target)
      const metres = Number(target.match(/(\d+)\s*m/)[1])
      await page.keyboard.press('KeyC')
      await page.keyboard.down('KeyW')
      await advance(Math.max(2, Math.round(metres / 0.6)))
      await page.keyboard.up('KeyW')
      await advance(5)
      if (!(await text('navigate')).includes(n + '/3')) return
    }
    assert.fail('Missed firefly ' + n)
  }
  async function saved() {
    await click('profileOpen')
    await el('profileNote').filter({ hasText: '已保存到本机账号' }).waitFor()
    await click('profileClose')
  }

  const a = '萤火甲',
    b = '星光乙'
  // Earn coins on two real routes. Opening the shop must pause physics.
  for (const [id, key] of [
    ['forest', 'Space'],
    ['snow', 'KeyJ'],
  ]) {
    await page.goto(base + '/?scene=' + id + '&mode=open&food=seed&bird=lorikeet')
    await menu()
    await play('start')
    await page.keyboard.down('KeyW')
    await advance(45)
    assert.ok(await el('trouble').isVisible())
    await page.keyboard.press(key)
    await advance(14)
    await page.keyboard.up('KeyW')
    await advance(5)
    assert.match(await text('guard'), /护盾/)
    assert.equal((await guest()).shop.stamps.length, id === 'forest' ? 1 : 2)
  }
  const before = (await guest()).shop.coins
  assert.ok(before >= 12)
  await click('pocket')
  await advance(30)
  assert.equal((await guest()).shop.coins, before)
  await click('bookTab')
  assert.equal(await el('critters .stamped').count(), 2)
  await click('wearTab')
  await page.locator('[data-item="crown"]').click()
  assert.equal(await el('purchase').isDisabled(), true)
  await page.locator('[data-item="round"]').click()
  await click('purchase')
  const purchase = (await guest()).shop
  assert.equal(purchase.coins, before - 12)
  assert.equal(purchase.wearing, 'round')
  assert.deepEqual(purchase.owned, ['round'])
  await click('shopClose')
  assert.equal(await page.getAttribute('body', 'data-mode'), 'play')
  console.log(
    'Guest dodged ants and a hare, earned two stamps, tried on accessories and bought round glasses',
  )

  // Play the living room challenge as a guest. Only actual game inputs
  // should be able to earn points in this test.
  await page.goto(base + '/?scene=home&mode=open')
  await menu()
  await play('start')
  await page.keyboard.down('KeyA')
  await advance(15)
  await page.keyboard.up('KeyA')
  await advance(6)
  await page.keyboard.down('Space')
  await advance(12)
  await page.keyboard.up('Space')
  await advance(22)
  assert.equal(await text('treasureScore'), treasure.points + ' 分')
  await home()
  assert.deepEqual((await guest()).treasures, [treasure.id])
  assert.ok((await guest()).playroom)
  await click('profileOpen')
  assert.equal(await text('pointTotal'), String(treasure.points))
  assert.equal(await text('treasureTotal'), '1 / ' + secretCatalog.length)
  await click('profileClose')
  console.log('Guest collected the hidden living-room treasure and saved the playroom')
  await page.goto(base + '/?scene=forest&mode=long')
  await menu()
  await choose('budgie', 'hard')
  await play('start')
  await catchFly(1)
  await home()
  const original = await guest()
  assert.equal(original.team.bird, 'budgie')
  assert.equal(original.forest.parts, 1)
  assert.equal(original.forest.ride.pace, 'hard')
  console.log('Guest saved one firefly on hard difficulty')

  await signIn(a, true)
  assert.deepEqual(await account(a), original)
  assert.equal(original.shop.wearing, 'round')
  await click('shopLink')
  assert.equal(await text('purchase'), '摘下来')
  await click('purchase')
  await click('shopClose')
  assert.equal(await text('birdPick span'), '虎皮鹦鹉')
  await choose('grey', 'normal')
  await click('profileOpen')
  assert.equal(await text('pointTotal'), String(treasure.points))
  assert.equal(await text('treasureTotal'), '1 / ' + secretCatalog.length)
  assert.equal(await el('routeSlots button').count(), 4)
  assert.match(await text('resume-forest'), /继续/)
  assert.match(await text('resume-forest'), /高手/)
  await play('resume-forest')
  await catchFly(2)
  await catchFly(3)
  assert.match(await text('atlasOpen'), /萤火虫/)
  await home()
  await saved()
  const record = await account(a)
  assert.equal(record.shop.wearing, '')
  assert.equal(record.shop.coins, original.shop.coins)
  assert.deepEqual(record.shop.owned, ['round'])
  assert.equal(record.team.bird, 'grey')
  assert.equal(record.team.pace, 'normal')
  assert.equal(record.forest.ride.pace, 'hard')
  assert.equal(record.forest.next, 2)
  assert.deepEqual(await guest(), original)
  console.log('Copied profile reached first forest marker with original difficulty')

  await page.reload()
  await menu(a)
  assert.equal(await text('birdPick span'), '非洲灰鹦鹉')
  assert.match(await text('start'), /继续/)
  assert.deepEqual(await account(a), record)
  await signOut()
  assert.equal(await text('birdPick span'), '虎皮鹦鹉')
  assert.deepEqual(await guest(), original)
  await signIn(b, false, false)
  assert.equal((await account(b)).forest, null)
  await choose('bluegold', 'easy')
  await saved()
  const other = await account(b)
  assert.equal(other.team.bird, 'bluegold')
  assert.equal(other.team.pace, 'easy')
  assert.equal(other.forest, null)
  assert.equal(other.shop, null)
  assert.deepEqual(other.treasures, [])
  assert.equal(other.playroom, null)
  await click('profileOpen')
  assert.equal(await text('pointTotal'), '0')
  await click('profileClose')
  await signIn(a)
  assert.deepEqual(await account(a), record)
  await click('profileOpen')
  assert.equal(await text('pointTotal'), String(treasure.points))
  await click('profileClose')
  await signIn(b, null, false)
  assert.deepEqual(await account(b), other)
  console.log('Switching between the two named players restored separate scores and saves')
  await signOut()
  assert.deepEqual(await guest(), original)
  console.log('Reload, logout and registration without copying kept all profiles separate')

  await signIn(a)
  assert.deepEqual(await account(a), record)
  assert.equal(await text('birdPick span'), '非洲灰鹦鹉')
  await click('profileOpen')
  await active('normal')
  await play('resume-forest')
  assert.match(await text('atlasOpen'), /萤火虫/)
  assert.equal(Number(await text('score')), record.forest.picked.length)
  assert.doesNotMatch(await text('navigate'), /[123]\/3/)
  assert.deepEqual(await guest(), original)
  assert.deepEqual(issues, [])
  console.log('Original player resumed at the saved trail marker after signing back in')
})
