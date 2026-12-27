// Simulate the proxy boundary without connecting to a public host. Chromium
// treats the requests as HTTPS; the test sends all bytes to loopback.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { request } from 'node:http'
import { launchPage } from './launch-page.mjs'

const origin = 'https://game.example.test'
const player = '网页测试玩家'

async function mount(page, server) {
  page.setDefaultTimeout(17000)
  await page.route('**/*', async (route, req) => {
    if (!req.url().startsWith(origin + '/')) return route.abort()
    const headers = await req.allHeaders()
    headers.host = new URL(origin).host
    headers['x-forwarded-proto'] = 'https'
    delete headers['accept-encoding']
    const response = await new Promise((resolve, reject) => {
      const options = {
        hostname: '127.0.0.1',
        port: server.address().port,
        path: req.url().slice(origin.length),
        method: req.method(),
        headers,
      }
      const proxy = request(options, (res) => {
        const chunks = []
        res.on('data', (chunk) => chunks.push(chunk))
        res.on('end', () =>
          resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }),
        )
      })
      proxy.on('error', reject)
      proxy.end(req.postDataBuffer())
    })
    const setCookie = response.headers['set-cookie']
    if (setCookie) response.headers['set-cookie'] = setCookie[0]
    delete response.headers['transfer-encoding']
    delete response.headers.connection
    await route.fulfill(response)
  })
  await page.goto(origin + '/')
  await page.locator('#accountOpen').waitFor()
  assert.equal(await page.locator('#accountOpen').innerText(), '登录 / 注册')
}

async function signIn(page, register) {
  await page.locator('#accountOpen').click()
  assert.match(await page.locator('#profileTitle').innerText(), /本站/)
  assert.match(await page.locator('#accountLocation').innerText(), /本站服务器/)
  if (register) await page.locator('#registerTab').click()
  await page.locator('#username').fill(player)
  await page.locator('#password').fill('test-for-temp-site-only')
  await Promise.all([page.waitForEvent('framenavigated'), page.locator('#submitLogin').click()])
  await page.locator('#accountOpen').waitFor()
  assert.equal(await page.locator('#profileOpen span').innerText(), player)
  await page.locator('#profileOpen').click()
  await page.locator('#profileNote').filter({ hasText: '已保存到本站账号' }).waitFor()
}

test('同一 HTTPS 站点在两个独立浏览器环境中注册、保存、重登续玩', { timeout: 120000 }, async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'parrot-site-browser-'))
  const env = { ...process.env }
  let server, browser
  t.after(async () => {
    await browser?.close()
    if (server) await new Promise((resolve) => server.close(resolve))
    for (const key of ['PARROT_PUBLIC_ORIGIN', 'PARROT_DATA_DIR']) {
      if (env[key] === undefined) delete process.env[key]
      else process.env[key] = env[key]
    }
    await rm(dir, { recursive: true, force: true, maxRetries: 4 })
  })
  process.env.PARROT_PUBLIC_ORIGIN = origin
  process.env.PARROT_DATA_DIR = dir
  const { listen } = await import('../serve.mjs')
  server = await listen(0)
  const opts = { viewport: { width: 1024, height: 720 } }
  const launch = await launchPage(opts)
  browser = launch.browser
  const first = launch.page
  await mount(first, server)
  await signIn(first, true)
  await first.locator('#hard').click()
  await first.locator('#profileNote').filter({ hasText: '已保存到本站账号' }).waitFor()
  const second = await browser.newPage(opts)
  await mount(second, server)
  await signIn(second, false)
  assert.equal(await second.locator('#hard').getAttribute('aria-pressed'), 'true')
})
