// Run against an already running wrangler dev with a local database. Only the
// loopback port is configurable, so the test never creates a production player.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { test } from 'node:test'

const port = Number(process.env.CLOUDFLARE_TEST_PORT || 8787)
assert.ok(Number.isInteger(port) && port > 0 && port <= 65535)
const origin = 'http://127.0.0.1:' + port
const local = (path, options) =>
  fetch(origin + path, { ...options, redirect: 'error', signal: AbortSignal.timeout(15000) })

async function api(path, { cookie, session, body, headers, expected = 200 } = {}) {
  const method = path === 'me' ? 'GET' : path === 'save' ? 'PUT' : 'POST'
  const res = await local('/api/' + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'Sec-Fetch-Site': 'same-origin',
      'X-Parrot-Client': 'game',
      ...(method === 'GET' ? {} : { Origin: origin }),
      ...(cookie ? { Cookie: cookie } : {}),
      ...(session ? { 'X-Parrot-Session': session } : {}),
      ...headers,
    },
    body: JSON.stringify(body),
  })
  assert.equal(res.status, expected, method + ' /api/' + path + ' returned ' + res.status)
  assert.match(res.headers.get('content-type'), /^application\/json/i)
  assert.match(res.headers.get('cache-control'), /\bno-store\b/i)
  assert.equal(res.headers.get('x-parrot-service'), 'macaw-seed-run/accounts-v1')
  assert.equal(res.headers.get('x-parrot-origin'), origin)
  const result = await res.json()
  if (!res.ok) assert.ok(result.error)
  return { result, setCookie: res.headers.get('set-cookie') }
}

// Emulate two browsers manually. The site must issue a Secure cookie even
// though this test sends the cookie back over the loopback HTTP connection.
function identity({ result, setCookie }) {
  assert.match(setCookie, /^__Host-parrot_session=[^;]+;/)
  for (const attribute of ['Path=/', 'Secure', 'HttpOnly', 'SameSite=Strict'])
    assert.ok(setCookie.split(/;\s*/).includes(attribute), attribute)
  assert.doesNotMatch(setCookie, /;\s*Domain=/i)
  assert.ok(typeof result.session === 'string' && result.session.length > 0)
  const cookie = setCookie.split(';')[0]
  assert.ok(!cookie.includes(result.session))
  return { cookie, session: result.session }
}

const me = async (client) => (await api('me', { cookie: client?.cookie })).result
const save = (client, version, data, expected) =>
  api('save', { ...client, body: { version, data }, expected })

test('Worker 提供游戏首页及游客档案', async () => {
  const page = await local('/')
  assert.equal(page.status, 200)
  assert.match(page.headers.get('content-type'), /^text\/html/i)
  const html = await page.text()
  assert.ok(html.includes('<title>鹦鹉快跑') && html.includes('id="accountOpen"'))
  assert.deepEqual(await me(), { user: null })
  await save({}, 0, {}, 401)
})

test('两个客户端读写同一档案，拒绝跨源、标签错配和过期版本', async () => {
  const name = '云端' + randomBytes(7).toString('hex')
  const body = { name, password: randomBytes(24).toString('hex') }
  const reg = await api('register', { body })
  const first = identity(reg)
  assert.deepEqual(reg.result, { user: name, data: {}, version: 0, session: first.session })
  assert.deepEqual(await me(first), reg.result)
  const data = { 'parrot-team': '{"pace":"hard"}', 'parrot-treasure-v1': '{"found":["home-button"]}' }
  assert.deepEqual((await save(first, 0, data)).result, { version: 1 })

  const login = await api('login', { body })
  const second = identity(login)
  assert.notEqual(second.cookie, first.cookie)
  assert.notEqual(second.session, first.session)
  assert.deepEqual(login.result, { user: name, data, version: 1, session: second.session })
  await api('me', { ...second, headers: { 'Sec-Fetch-Site': 'cross-site' }, expected: 403 })
  await api('save', {
    ...second,
    headers: { Origin: 'https://other.example.test' },
    body: { version: 1, data: {} },
    expected: 403,
  })
  const staleTab = { cookie: second.cookie, session: first.session }
  await save(staleTab, 1, {}, 409)
  await save({ cookie: second.cookie }, 1, {}, 409)
  await api('logout', { ...staleTab, body: {}, expected: 409 })
  assert.deepEqual(await me(second), login.result)

  const updated = { ...data, 'parrot-team': '{"pace":"easy"}' }
  assert.deepEqual((await save(second, 1, updated)).result, { version: 2 })
  await save(first, 1, data, 409)
  assert.deepEqual(await me(first), { user: name, data: updated, version: 2, session: first.session })
  const logout = await api('logout', { ...first, body: {} })
  assert.match(logout.setCookie, /;\s*Max-Age=0(?:;|$)/i)
  assert.deepEqual(await me(first), { user: null })
  await save(first, 2, {}, 401)
  assert.deepEqual(await me(second), { user: name, data: updated, version: 2, session: second.session })
  await api('logout', { ...second, body: {} })
  assert.deepEqual(await me(second), { user: null })
})
