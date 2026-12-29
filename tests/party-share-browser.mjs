// Real game bundle, disposable loopback server, isolated browser accounts.
// Capture the argument of writeText without reading or changing the user's clipboard.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import jsQR from 'jsqr'

const temp = resolve(tmpdir())
const directory = await mkdtemp(join(temp, 'forest-entry-'))
const env = { ...process.env, PARROT_DATA_DIR: directory, PORT: '0' }
delete env.PARROT_PUBLIC_ORIGIN
const server = spawn(process.execPath, [fileURLToPath(new URL('../serve.mjs', import.meta.url))], {
  env,
  cwd: directory,
  windowsHide: true,
  stdio: ['ignore', 'pipe', 'inherit'],
})
let browser, origin, code
const errors = []
const password = 'private-loopback-trial'
const names = ['芒果', '小米']

async function client(mobile = false) {
  const page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1100, height: 670 },
    hasTouch: mobile,
    isMobile: mobile,
    serviceWorkers: 'block',
  })
  page.setDefaultTimeout(20000)
  page.on('pageerror', (error) => errors.push(error.name))
  await page.context().route('**/*', (route) => {
    const req = route.request()
    const url = new URL(req.url())
    if (url.origin !== origin) {
      errors.push('Off-site request')
      return route.abort()
    }
    if (code) {
      if (url.search.includes(code) || url.pathname.includes(code) || req.headers().referer?.includes(code))
        errors.push('Invitation exposed in HTTP URL')
      if (
        req.postData()?.includes(code) &&
        (url.pathname !== '/api/party' || req.postDataJSON().action !== 'redeem')
      )
        errors.push('Invitation sent outside redemption')
    }
    return route.continue()
  })
  await page.context().routeWebSocket(
    (url) => url.origin !== origin.replace('http:', 'ws:'),
    (socket) => {
      errors.push('Off-site socket')
      return socket.close()
    },
  )
  return page
}

async function createAccount(page, name) {
  const response = await page.request.post(origin + '/api/register', {
    headers: { Origin: origin },
    data: { name, password },
  })
  assert.equal(response.status(), 200)
}

async function enterFromPhone(page, link, register) {
  await page.goto(link)
  await page.waitForSelector('#registerTab')
  if (register) await page.tap('#registerTab')
  await page.fill('#username', names[1])
  await page.fill('#password', password)
  await page.tap('#submitLogin')
}

async function verifyQr(qr, link) {
  await qr.waitFor()
  const { pixels, width, height } = await qr.evaluate(async (svg) => {
    const size = svg.getBoundingClientRect()
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(size.width)
    canvas.height = Math.round(size.height)
    const ctx = canvas.getContext('2d')
    const img = new Image()
    const xml = new XMLSerializer().serializeToString(svg)
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml)
    await img.decode()
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height)
    return { pixels: Array.from(data), width, height }
  })
  assert.ok(width >= 120 && Math.abs(width - height) <= 1, 'QR must be a visible square')
  const result = jsQR(Uint8ClampedArray.from(pixels), width, height)
  assert.ok(result?.data === link, 'QR should decode to the copied invitation')
}

async function together(host, friend) {
  for (const page of [host, friend]) {
    await page.waitForSelector('#flReady')
    await page.locator('#flStatus').filter({ hasText: '2/4' }).waitFor()
    for (const name of names) await page.locator('#flRanks .flRank').filter({ hasText: name }).waitFor()
    assert.equal(await page.locator('#flRanks .flRank').count(), 2)
  }
  assert.ok(!friend.url().includes(code), 'The redeemed invitation should be removed from the address bar')
  assert.ok(await friend.evaluate((value) => !JSON.stringify(localStorage).includes(value), code))
}

try {
  const [line] = await Promise.race([
    once(server.stdout, 'data'),
    once(server, 'exit').then(() => {
      throw new Error('The local game server failed to start')
    }),
  ])
  origin = String(line).trim()
  assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/)
  browser = await chromium.launch({
    channel: process.argv.includes('--edge') ? 'msedge' : 'chrome',
    args: ['--mute-audio', '--enable-unsafe-swiftshader', '--disable-background-networking'],
  })
  const host = await client()
  await host.addInitScript(() => {
    document.execCommand = () => false
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        async writeText(text) {
          if (window.denyClipboard) throw new DOMException('Test blocked clipboard', 'NotAllowedError')
          window.copiedLink = text
        },
      },
    })
  })
  await createAccount(host, names[0])
  await host.goto(origin + '/?panel=friends')
  await host.click('#flCreate')
  await host.fill('#flName', '海棠森林')
  await host.click('#flNameSubmit')
  await host.click('#flCopyLink')
  await host.waitForFunction(() => !!window.copiedLink)
  const link = await host.evaluate(() => window.copiedLink)
  const url = new URL(link)
  assert.equal(url.origin, origin)
  assert.equal(url.search, '?panel=friends')
  assert.ok(/^#invite=[A-Za-z0-9_-]{32}$/.test(url.hash), 'Expected one private invitation in the fragment')
  code = url.hash.slice('#invite='.length)
  await host.click('#flShowQr')
  await verifyQr(host.locator('#flQrCode svg'), link)
  await host.evaluate(() => (window.denyClipboard = true))
  await host.click('#flQrCopy')
  const manual = host.locator('#flQrUrl')
  await manual.waitFor()
  assert.ok((await manual.inputValue()) === link, 'Copy fallback should select the same invitation')
  assert.ok(
    await manual.evaluate((field) => field.selectionStart === 0 && field.selectionEnd === field.value.length),
  )
  await host.click('#flHideQr')
  await host.click('#flJoin')
  await host.waitForSelector('#flReady')

  const phone = await client(true)
  await enterFromPhone(phone, link, true)
  await together(host, phone)
  console.log('Copied invitation, local QR and mobile registration joined the same forest.')

  // Reopen as a returning player, first with a session and then through login.
  await phone.goto('about:blank')
  await phone.goto(link)
  await together(host, phone)
  // Pasting a link into an existing friends tab can be a hash-only navigation.
  await phone.goto('about:blank')
  await phone.goto(origin + '/?panel=friends')
  await phone.waitForSelector('#flCreate')
  await phone.goto(link)
  await together(host, phone)
  await phone.goto('about:blank')
  await phone.context().clearCookies()
  await enterFromPhone(phone, link, false)
  await together(host, phone)
  await phone.tap('#flPanelOpen')
  await phone.waitForSelector('#flExit')
  assert.equal(await phone.locator('#flCopyLink, #flShowQr, #flUnshare').count(), 0)
  await phone.tap('#flResume')
  console.log('Signed-in and returning players rejoined without another seat or host controls.')

  await host.click('#flPanelOpen')
  await host.waitForSelector('#flShowQr')
  await host.click('#flExit')
  await host.waitForSelector('#flJoin')
  assert.equal(await host.locator('.flMember').count(), 2)
  await host.click('#flUnshare')
  await host.click('#flUnshare')
  await host.waitForSelector('#flUnshare', { state: 'hidden' })

  const other = await client(true)
  await createAccount(other, '椰子')
  const rejected = other.waitForResponse(
    (r) => r.url() === origin + '/api/party' && r.request().postDataJSON()?.action === 'redeem',
  )
  await other.goto(link)
  assert.equal((await rejected).status(), 410)
  await other.locator('#flock').getByText(/失效|过期|已关闭/).first().waitFor()
  assert.equal(await other.isVisible('#flReady'), false)
  await host.click('#flCopyLink')
  await host.waitForSelector('#flShareUrl')
  const replacement = await host.inputValue('#flShareUrl')
  assert.ok(replacement !== link, 'Reopening sharing should not revive revoked links')
  await host.click('#flRotate')
  await host.click('#flRotate')
  await host.waitForSelector('#flShareUrl', { state: 'hidden' })
  await host.click('#flCopyLink')
  await host.waitForSelector('#flShareUrl')
  const rotated = await host.inputValue('#flShareUrl')
  assert.ok(rotated !== link && rotated !== replacement)
  await host.setViewportSize({ width: 360, height: 720 })
  await host.click('#flShowQr')
  await verifyQr(host.locator('#flQrCode svg'), rotated)
  await host.click('#flHideQr')
  await host.fill('#flFriend', '椰子')
  await host.click('#flFriendSubmit')
  await host.locator('.flMember').filter({ hasText: '椰子' }).waitFor()
  await other.goto('about:blank')
  await other.goto(origin + '/?panel=friends')
  await other.tap('[data-accept]')
  await other.waitForSelector('#flJoin')
  assert.equal(await other.locator('.flMember').count(), 3)
  assert.deepEqual(errors, [])
  console.log('Revoked link denied access. Name-based invitation succeeded. No off-site requests.')
} catch (error) {
  const report = error.stack || error.message
  throw new Error(code ? report.replaceAll(code, '[private]') : report)
} finally {
  await browser?.close()
  if (server.exitCode === null && !server.signalCode) {
    const done = once(server, 'close')
    server.kill()
    await done
  }
  assert.equal(dirname(resolve(directory)), temp)
  await rm(directory, { recursive: true, force: true, maxRetries: 4 })
}
