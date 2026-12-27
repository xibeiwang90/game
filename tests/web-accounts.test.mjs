// Use an isolated DB and speak to the loopback socket only. The domain is
// deliberately not resolved; these headers are what a TLS proxy would send.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { request } from 'node:http'
import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const script = fileURLToPath(new URL('../serve.mjs', import.meta.url))
const host = 'game.example.test'
const origin = 'https://' + host

test('HTTPS 网站账号只认本站代理，重启后读取独立积分，和便携版隔离', { timeout: 45000 }, async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'parrot-site-'))
  const local = join(root, 'pc'),
    site = join(root, 'site')
  let server, port
  async function stop() {
    if (server && server.exitCode === null && server.signalCode === null) {
      const closed = once(server, 'close')
      server.kill()
      await closed
    }
  }
  t.after(async () => {
    await stop()
    await rm(root, { recursive: true, force: true, maxRetries: 4 })
  })
  async function start(directory, address) {
    const env = { ...process.env, PORT: '0' }
    delete env.PARROT_PUBLIC_ORIGIN
    delete env.PARROT_DATA_DIR
    if (address !== undefined) env.PARROT_PUBLIC_ORIGIN = address
    if (directory) env.PARROT_DATA_DIR = directory
    server = spawn(process.execPath, [script], { cwd: root, windowsHide: true, env })
    let errors = ''
    server.stderr.on('data', (chunk) => {
      errors += chunk
    })
    const [line] = await Promise.race([
      once(server.stdout, 'data'),
      once(server, 'close').then(() => {
        throw new Error(errors || '服务启动失败')
      }),
    ])
    const url = new URL(line.toString().trim())
    assert.equal(url.hostname, '127.0.0.1')
    port = Number(url.port)
  }
  async function send(path, { body, headers = {}, cookie, session, localMode = false } = {}) {
    const method = body === undefined ? 'GET' : path === '/api/save' ? 'PUT' : 'POST'
    const h = {
      Host: localMode ? '127.0.0.1:' + port : host,
      'Sec-Fetch-Site': 'same-origin',
      'Content-Type': 'application/json',
      ...(localMode ? {} : { 'X-Forwarded-Proto': 'https' }),
      ...(body ? { Origin: localMode ? 'http://127.0.0.1:' + port : origin } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
      ...(session ? { 'X-Parrot-Session': session } : {}),
      ...headers,
    }
    for (const key of Object.keys(h)) if (h[key] === null) delete h[key]
    return new Promise((resolve, reject) => {
      const req = request({ hostname: '127.0.0.1', port, path, method, headers: h, agent: false }, (res) => {
        let raw = ''
        res.setEncoding('utf8')
        res.on('data', (chunk) => {
          raw += chunk
        })
        res.on('end', () =>
          resolve({
            status: res.statusCode,
            headers: res.headers,
            result: path.startsWith('/api/') ? JSON.parse(raw) : null,
          }),
        )
      })
      req.on('error', reject)
      req.end(JSON.stringify(body))
    })
  }

  for (const bad of [
    '',
    'http://' + host,
    origin + '/',
    origin + '/api',
    origin + '?x=1',
    'https://*.' + host,
    'https://x@' + host,
    'https://127.0.0.1',
    'https://localhost',
  ]) {
    await assert.rejects(start(site, bad), /PARROT_PUBLIC_ORIGIN/)
  }
  await assert.rejects(start(undefined, origin), /PARROT_DATA_DIR/)
  await assert.rejects(start('./relative', origin), /PARROT_DATA_DIR/)
  assert.deepEqual(await readdir(root), [])
  const body = { name: '测试小队', password: 'site-test-only-567' }
  await start(local)
  assert.equal((await send('/api/register', { body, localMode: true })).status, 200)
  await stop()
  await assert.rejects(start(local, origin), /PARROT_DATA_DIR/)
  assert.deepEqual(await readdir(local), ['profiles.sqlite'])
  await start(site, origin)
  const me = await send('/api/me')
  assert.equal(me.status, 200)
  assert.equal(me.headers['x-parrot-origin'], origin)
  assert.equal(me.headers['x-parrot-service'], 'macaw-seed-run/accounts-v1')
  for (const headers of [
    { Host: 'other.example.test', 'X-Forwarded-Host': host },
    { 'X-Forwarded-Proto': 'http' },
    { 'X-Forwarded-Proto': null },
    { Origin: origin + '.other.test' },
    { 'Sec-Fetch-Site': 'same-site' },
  ])
    assert.equal((await send('/api/me', { headers })).status, 403)
  assert.equal((await send('/', { localMode: true })).status, 403)
  for (const headers of [
    { Origin: null },
    { Origin: 'http://' + host },
    { Origin: origin + ':8443' },
    { Origin: 'https://other.example.test' },
    { 'Sec-Fetch-Site': 'cross-site' },
  ])
    assert.equal((await send('/api/register', { body, headers })).status, 403)

  const reg = await send('/api/register', { body })
  assert.equal(reg.status, 200)
  const setCookie = reg.headers['set-cookie'][0]
  assert.match(setCookie, /^__Host-parrot_session=/)
  assert.match(setCookie, /; Path=\/; Secure; HttpOnly; SameSite=Strict;/)
  assert.doesNotMatch(setCookie, /Domain=/i)
  const identity = { cookie: setCookie.split(';')[0], session: reg.result.session }
  const data = { 'parrot-treasure-v1': '{"found":["home-button"]}' }
  assert.equal((await send('/api/save', { ...identity, body: { version: 0, data } })).status, 200)
  await stop()
  assert.deepEqual(await readdir(site), ['site-profiles.sqlite'])
  await assert.rejects(start(site), /PARROT_DATA_DIR/)
  await assert.rejects(start(site, 'https://other.example.test'), /PARROT_PUBLIC_ORIGIN/)
  await start(site, origin)
  assert.deepEqual((await send('/api/me', identity)).result.data, data)
  const second = await send('/api/login', { body })
  assert.deepEqual(second.result.data, data)
  assert.notEqual(second.result.session, identity.session)
  const logout = await send('/api/logout', { ...identity, body: {} })
  assert.match(logout.headers['set-cookie'][0], /Secure; HttpOnly; SameSite=Strict; Max-Age=0/)
  assert.deepEqual((await send('/api/me', identity)).result, { user: null })
  await stop()
  await start(local)
  assert.deepEqual((await send('/api/login', { body, localMode: true })).result.data, {})
})
