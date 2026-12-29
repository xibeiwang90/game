// Fresh private accounts and a temporary server only. No production data.
import { chromium } from 'playwright-core'
import { spawn } from 'node:child_process'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtemp, rm, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, dirname, resolve } from 'node:path'
const directory = await mkdtemp(join(tmpdir(), 'flock-test-'))
const portable = process.argv.includes('--portable')
const server = spawn(
  portable ? resolve('.tools', 'forest-portable', 'runtime', 'node.exe') : process.execPath,
  ['serve.mjs'],
  {
    windowsHide: true,
    cwd: portable ? resolve('.tools', 'forest-portable') : process.cwd(),
    stdio: ['ignore', 'pipe', 'inherit'],
    env: {
      ...process.env,
      PORT: '0',
      PARROT_PUBLIC_ORIGIN: undefined,
      PARROT_MATCH_MS: '13000',
      PARROT_DATA_DIR: directory,
    },
  },
)
let browser
const errors = []
const delay = (ms) => new Promise((r) => setTimeout(r, ms))
const shots = process.argv.includes('--shots')
async function snap(p, name) {
  if (shots) await p.screenshot({ path: '.tools/party-' + name + '.jpg', quality: 88 })
}
try {
  const [port] = await once(server.stdout, 'data')
  const url = port.toString().trim()
  assert.match(url, /^http:\/\/127\.0\.0\.1:\d+$/)
  if (shots) await mkdir('.tools', { recursive: true })
  browser = await chromium.launch({
    channel: process.argv.includes('--edge') ? 'msedge' : 'chrome',
    args: ['--mute-audio', '--enable-unsafe-swiftshader'],
  })
  const make = async (name, mobile) => {
    const page = await browser.newPage({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1152, height: 648 },
      hasTouch: mobile,
      isMobile: mobile,
    })
    page.setDefaultTimeout(14000)
    page.on('pageerror', (e) => {
      console.log('error', e.message, e.stack?.slice(0, 230))
      errors.push(e)
    })
    page.on('console', (m) => {
      if (m.type() === 'error') console.log('console', m.text().slice(0, 130))
    })
    page.on('websocket', (ws) => {
      ws.on('framereceived', (e) => {
        const d = JSON.parse(e.payload)
        if (['result', 'error', 'wallet', 'correct'].includes(d.type))
          console.log(name, d.type, JSON.stringify(d).slice(0, 260))
      })
    })
    await page.goto(url + (mobile ? '/?panel=friends' : '/'))
    if (!mobile) {
      await page.waitForSelector('#friendsOpen')
      await snap(page, name + '-menu')
      await page.click('#friendsOpen')
    }
    await page.click('#flLogin')
    await page.click('#registerTab')
    await page.fill('#username', name)
    await page.fill('#password', 'temporary-room-321')
    await page.click('#submitLogin')
    await page.waitForSelector('#flCreate')
    return page
  }
  const a = await make('青芒', false),
    b = await make('小莓', true)
  await a.click('#flCreate')
  await a.fill('#flName', '萤火虫小队')
  await a.click('#flNameSubmit')
  await a.fill('#flFriend', '小莓')
  await a.click('#flFriendSubmit')
  await a.waitForSelector('#flNote')
  await snap(a, 'invite')
  await b.tap('#flRefresh')
  await b.waitForSelector('[data-accept]')
  await snap(b, 'inbox')
  await b.tap('[data-accept]')
  await b.waitForSelector('#flJoin')
  await a.click('#flJoin')
  await a.waitForSelector('#flReady')
  await b.tap('#flRace')
  await b.waitForSelector('#flReady')
  await a.waitForFunction(() => document.querySelectorAll('#flRanks .flRank').length === 2)
  await delay(480)
  await snap(a, 'play')
  await snap(b, 'touch')
  for (const p of [a, b]) {
    assert.equal(
      await p.evaluate(() => {
        const node = document.getElementById('takeoff')
        const box = node.getBoundingClientRect()
        return node.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2))
      }),
      true,
      'takeoff is reachable',
    )
  }
  await a.keyboard.press('k')
  await a.waitForSelector('body[data-air="true"]')
  await delay(1000)
  await snap(b, 'friend-up')
  await a.click('#flReady')
  await a.waitForSelector('#flGo')
  await a.click('#flGo')
  await b.waitForSelector('#flCount')
  await snap(a, 'countdown')
  await a.waitForSelector('#flCount', { state: 'hidden' })
  await a.keyboard.down('w')
  const box = await b.locator('#stick').boundingBox()
  const cdp = await b.context().newCDPSession(b)
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] })
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [{ x, y: y - box.height * 0.3, id: 1 }],
  })
  await delay(2500)
  await a.keyboard.up('w')
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await snap(a, 'racing')
  await snap(b, 'racing-touch')
  console.log('Live scores', await a.locator('#flRanks').innerText(), await b.locator('#flRanks').innerText())
  await a.waitForSelector('#flReturn', { timeout: 22000 })
  await b.waitForSelector('#flReturn')
  await snap(a, 'result')
  await snap(b, 'result-touch')
  const rows = async (p) => p.locator('#flContent .flRank').allTextContents()
  console.log(await rows(a), await rows(b))
  assert.deepEqual(
    (await rows(a)).map((s) => s.replace(' · 我', '')),
    (await rows(b)).map((s) => s.replace(' · 我', '')),
  )
  assert.ok((await rows(a)).every((s) => s.includes('奖励 +')))
  for (const p of [a, b]) {
    await p.click('#flReturn')
    await p.click('#flPanelOpen')
    await p.click('#flExit')
    await p.waitForSelector('#flJoin')
    const data = await (await p.request.get(url + '/api/me')).json()
    assert.ok(!Object.hasOwn(data.data, 'parrot-sky-v1-forest'))
    const wallet = JSON.parse(data.data['parrot-shop-v1'])
    assert.ok(wallet.coins >= 4)
    assert.equal(data.partyEarned, wallet.coins)
    assert.equal(Number(await p.locator('#shopLink b').textContent()), wallet.coins)
    console.log(data.user, 'coins', wallet.coins, 'prize', data.prize)
    await p.click('#flClose')
    await p.click('#flClose')
    await p.click('#shopLink')
    await p.click('#shelf [data-item="laurel"]')
    if (data.prize === 'laurel') {
      assert.ok(wallet.owned.includes('laurel'))
      const saved = p.waitForResponse((r) => r.url().endsWith('/api/save') && r.request().method() === 'PUT')
      await p.click('#purchase')
      assert.equal((await saved).status(), 200)
      await delay(450)
      await snap(p, 'prize')
      const after = await (await p.request.get(url + '/api/me')).json()
      const equipped = JSON.parse(after.data['parrot-shop-v1'])
      assert.equal(equipped.outfit.head, 'laurel')
      assert.equal(equipped.coins, wallet.coins)
    } else assert.ok(await p.isDisabled('#purchase'))
    await p.click('#shopClose')
  }
  assert.deepEqual(errors, [])
  console.log('Desktop and touch party match passed.')
} catch (e) {
  for (const [i, ctx] of (browser?.contexts() || []).entries()) {
    const p = ctx.pages()[0]
    if (!p) continue
    console.log(
      'At failure',
      await p.locator('body').getAttribute('data-mode'),
      (await p.locator('#flock:visible, #flHud:visible').allInnerTexts()).join(' ').slice(0, 380),
    )
    await snap(p, 'fail' + i).catch(() => {})
  }
  throw e
} finally {
  await browser?.close()
  if (server.exitCode === null) {
    const done = once(server, 'exit')
    server.kill()
    await done
  }
  assert.equal(dirname(resolve(directory)), resolve(tmpdir()))
  await rm(directory, { force: true, recursive: true, maxRetries: 3 })
}
