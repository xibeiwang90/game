import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const entry = fileURLToPath(new URL('../serve.mjs', import.meta.url))

test('本机账号与独立存档', { timeout: 45000 }, async (t) => {
  const root = resolve(tmpdir())
  const dir = await mkdtemp(join(root, 'parrot-accounts-'))
  const database = join(dir, 'profiles.sqlite')
  let child, base
  async function stop() {
    if (child && child.exitCode === null && child.signalCode === null) {
      const closed = once(child, 'close')
      child.kill()
      await closed
    }
  }
  t.after(async () => {
    await stop()
    assert.equal(dirname(resolve(dir)), root)
    await rm(dir, { recursive: true, force: true, maxRetries: 5 })
  })
  async function start() {
    const port = base ? new URL(base).port : '0'
    child = spawn(process.execPath, [entry], {
      cwd: dir,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, PORT: port, PARROT_DATA_DIR: dir },
    })
    let errors = ''
    child.stderr.on('data', (chunk) => {
      errors += chunk
    })
    const [line] = await Promise.race([
      once(child.stdout, 'data'),
      once(child, 'exit').then(() => {
        throw new Error(errors || '启动失败')
      }),
    ])
    base = line.toString().trim()
    assert.match(base, /^http:\/\/127\.0\.0\.1:\d+$/)
  }
  async function api(path, options = {}) {
    const {
      body,
      raw,
      cookie,
      session,
      origin = base,
      type = 'application/json; charset=UTF-8',
      expected = 200,
      method = path === 'me' ? 'GET' : path === 'save' ? 'PUT' : 'POST',
    } = options
    const headers = { Connection: 'close', 'Content-Type': type }
    if (origin) headers.Origin = origin
    if (session) headers['X-Parrot-Session'] = session
    if (cookie) headers.Cookie = cookie
    const res = await fetch(base + '/api/' + path, {
      method,
      headers,
      body: raw ?? JSON.stringify(body),
    })
    assert.equal(res.headers.get('cache-control'), 'no-store')
    assert.match(res.headers.get('content-type'), /^application\/json/)
    const result = await res.json()
    if (expected !== null) assert.equal(res.status, expected, path + ': ' + (result.error || res.status))
    if (!res.ok) assert.match(result.error, /\p{Script=Han}/u)
    const setCookie = res.headers.get('set-cookie')
    return {
      status: res.status,
      result,
      session: result.session,
      cookie: setCookie?.split(';')[0],
      setCookie,
    }
  }
  const me = async (login) => (await api('me', { cookie: login?.cookie, origin: null })).result
  const save = (login, version, data, expected) =>
    api('save', { cookie: login.cookie, session: login.session, body: { version, data }, expected })
  const a = { name: '海风A1', password: 'parrot-海洋-771' }
  const b = { name: '森林B2', password: a.password }
  const dataA = { 'parrot-long-walk-v1-forest': '{"index":4}', 'parrot-bird': 'macaw' }
  const dataB = { 'parrot-bird': 'cockatiel', 'parrot-treasure-v1': '{"found":["home-button"]}' }

  await start()
  await t.test('游戏入口、同源、JSON 和输入长度限制', async () => {
    for (const path of ['/', '/index.html?mode=dodge']) {
      const page = await fetch(base + path, { method: 'HEAD' })
      assert.equal(page.status, 200)
      assert.match(page.headers.get('content-type'), /^text\/html/)
    }
    assert.equal((await fetch(base + '/profiles.sqlite')).status, 404)
    assert.deepEqual(await me(), { user: null })
    await api('register', { body: a, origin: null, expected: 403 })
    await api('register', { body: a, origin: 'http://localhost:1234', expected: 403 })
    await api('register', { body: a, type: 'text/plain', expected: 415 })
    await api('register', { raw: '{', expected: 400 })
    await api('register', { raw: ' '.repeat(4100), expected: 413 })
    await api('save', { method: 'POST', body: {}, expected: 405 })
    for (const invalid of [
      { name: '短' },
      { name: '不 合法' },
      { name: '长'.repeat(21) },
      { password: '1234567' },
      { password: '        ' },
      { password: '长'.repeat(129) },
    ]) {
      await api('register', { body: { ...a, ...invalid }, expected: 400 })
    }
    await save({}, 0, dataA, 401)
  })

  const first = await api('register', { body: { ...a, name: '　海风Ａ1　' } })
  await t.test('规范化与密码验证、会话、版本和存档格式', async () => {
    assert.deepEqual(first.result, { user: a.name, data: {}, version: 0, session: first.session })
    assert.ok(first.session && !first.cookie.includes(first.session))
    assert.match(first.setCookie, /HttpOnly/)
    assert.match(first.setCookie, /SameSite=Strict/)
    await api('register', { body: { ...a, name: '海风a1' }, expected: 409 })
    await api('login', { body: { ...a, password: 'some-incorrect-password' }, expected: 401 })
    assert.deepEqual(await me(first), first.result)
    await save({ cookie: first.cookie }, 0, dataA, 409)
    await save(first, '0', dataA, 400)
    for (const invalid of [
      null,
      [],
      { a: 0 },
      { b: {} },
      { '': '' },
      { ['__proto__']: 'x' },
      { ['k'.repeat(129)]: 'x' },
      Object.fromEntries(Array.from({ length: 257 }, (_, i) => [i, ''])),
    ]) {
      await save(first, 0, invalid, 400)
    }
    await save(first, 0, { big: '鸟'.repeat(180000) }, 413)
    assert.deepEqual((await save(first, 0, dataA)).result, { version: 1 })
    await save(first, 0, dataB, 409)
    assert.deepEqual((await me(first)).data, dataA)
  })

  await t.test('切换账号拒绝旧标签页的存档和退出，退出后旧凭据失效', async () => {
    const second = await api('register', { cookie: first.cookie, body: b })
    assert.notEqual(second.session, first.session)
    assert.deepEqual(second.result, { user: b.name, data: {}, version: 0, session: second.session })
    await save(first, 1, dataA, 401)
    const stale = { cookie: second.cookie, session: first.session }
    await save(stale, 0, dataA, 409)
    await api('logout', { ...stale, body: {}, expected: 409 })
    assert.deepEqual(await me(second), second.result)
    await save(second, 0, dataB)
    const logout = await api('logout', { cookie: second.cookie, session: second.session, body: {} })
    assert.match(logout.setCookie, /Max-Age=0/)
    assert.deepEqual(await me(second), { user: null })
  })

  const login = await api('login', { body: { ...a, name: '海风a1' } })
  await t.test('两个浏览器同时提交，只有一个完整存档能写入', async () => {
    assert.deepEqual(login.result, { user: a.name, session: login.session, version: 1, data: dataA })
    const other = await api('login', { body: a })
    const outcomes = await Promise.all(
      [login, other].map((account, i) => save(account, 1, { winner: String(i) }, null)),
    )
    assert.deepEqual(outcomes.map((o) => o.status).sort(), [200, 409])
    const expected = { winner: String(outcomes.findIndex((o) => o.status === 200)) }
    assert.deepEqual((await me(other)).data, expected)
    assert.deepEqual((await me(login)).data, expected)
  })

  await t.test('独立盐、凭据不存明文，重启保留会话和两份进度', async () => {
    const snapshot = await me(login)
    await stop()
    const db = new DatabaseSync(database, { readOnly: true })
    try {
      const rows = db.prepare('SELECT salt, verifier FROM players').all()
      assert.equal(rows.length, 2)
      assert.notDeepEqual(rows[0].salt, rows[1].salt)
      assert.notDeepEqual(rows[0].verifier, rows[1].verifier)
    } finally {
      db.close()
    }
    const bytes = await readFile(database)
    assert.equal(bytes.includes(a.password), false)
    assert.equal(bytes.includes(login.cookie.split('=')[1]), false)
    await start()
    assert.deepEqual(await me(login), snapshot)
    const second = await api('login', { body: b })
    assert.deepEqual(second.result, { user: b.name, version: 1, data: dataB, session: second.session })
    await api('logout', { cookie: second.cookie, body: {} })
    assert.deepEqual(await me(second), { user: null })
    assert.deepEqual(await me(login), snapshot)
  })

  await t.test('连续失败限速', async () => {
    for (let i = 0; i < 8; i++) await api('login', { body: { ...a, password: 'incorrect' }, expected: 401 })
    await api('login', { body: a, expected: 429 })
  })
})
