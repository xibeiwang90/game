// Drive both transports with the same real cookies, room tickets and WebSocket
// clients. CLOUDFLARE_TEST_PORT means a local wrangler dev instance only.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, dirname, resolve } from 'node:path'
import { spawn } from 'node:child_process'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { setTimeout as sleep } from 'node:timers/promises'
import { WebSocket } from 'ws'

test('好友邀请、身份校验、同豆竞争、奖励、重连与踢出', { timeout: 55000 }, async (t) => {
  let site, processHandle, port
  const worker = process.env.CLOUDFLARE_TEST_PORT
  const clients = new Set()
  const temp = resolve(tmpdir())
  const dir = await mkdtemp(join(temp, 'parrot-room-'))
  async function stop() {
    for (const c of clients) c.terminate()
    clients.clear()
    if (processHandle && processHandle.exitCode === null && !processHandle.signalCode) {
      const closed = once(processHandle, 'close')
      processHandle.kill()
      await closed
    }
  }
  t.after(async () => {
    await stop()
    assert.equal(dirname(resolve(dir)), temp)
    await rm(dir, { recursive: true, force: true, maxRetries: 4 })
  })
  async function start() {
    if (worker) {
      port = Number(worker)
      assert.ok(Number.isInteger(port) && port > 0 && port < 65536)
      site = 'http://127.0.0.1:' + port
      return
    }
    const env = { ...process.env, PARROT_MATCH_MS: '2800', PARROT_DATA_DIR: dir, PORT: String(port || 0) }
    delete env.PARROT_PUBLIC_ORIGIN
    processHandle = spawn(process.execPath, [fileURLToPath(new URL('../serve.mjs', import.meta.url))], {
      cwd: dir,
      windowsHide: true,
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    let errors = ''
    processHandle.stderr.on('data', (d) => {
      errors += String(d)
    })
    const [out] = await Promise.race([
      once(processHandle.stdout, 'data'),
      once(processHandle, 'exit').then(() => {
        throw new Error(errors)
      }),
    ])
    site = String(out).trim()
    assert.match(site, /^http:\/\/127\.0\.0\.1:\d+$/)
    port = new URL(site).port
  }
  await start()
  async function request(path, body, client = {}, expected = 200) {
    const headers = { Origin: site, 'Content-Type': 'application/json', 'X-Parrot-Client': 'game' }
    if (client.cookie) headers.Cookie = client.cookie
    if (client.session) headers['X-Parrot-Session'] = client.session
    const res = await fetch(site + '/api/' + path, {
      method: path === 'me' ? 'GET' : path === 'save' ? 'PUT' : 'POST',
      headers,
      body: JSON.stringify(body),
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
    })
    if (res.headers.has('set-cookie')) client.cookie = res.headers.get('set-cookie').split(';')[0]
    const raw = await res.text()
    assert.ok(
      [expected].flat().includes(res.status),
      path + ' returned ' + res.status + ' ' + (res.ok ? '' : raw.slice(0, 180)),
    )
    return JSON.parse(raw)
  }
  async function account(prefix) {
    const client = { name: prefix + randomBytes(4).toString('hex') }
    client.session = (
      await request('register', { name: client.name, password: randomBytes(16).toString('hex') }, client)
    ).session
    return client
  }
  const owner = await account('房主'),
    friend = await account('同伴'),
    other = await account('访客')
  let world
  const api = (c, action, extra = {}, status) => request('party', { action, world, ...extra }, c, status)
  const purse = 'parrot-shop-v1'
  const oldData = {
    [purse]: JSON.stringify({ coins: 11, owned: ['ink'] }),
    'parrot-sky-v1-forest': '{"stamina":47}',
  }
  await request('save', { version: 0, data: { [purse]: '{"owned":["laurel"]}' } }, owner, 400)
  await request('save', { version: 0, data: oldData }, owner)
  await api({}, 'list', {}, 401)
  await api({ ...owner, session: friend.session }, 'create', { name: '🌴' }, 409)
  const created = await api(owner, 'create', { name: '好友森林' })
  world = created.world
  assert.match(world, /^[a-f0-9]{24}$/)
  const { code } = created.share
  await api({}, 'redeem', { code }, 401)
  await api({ ...other, session: friend.session }, 'redeem', { code }, 409)
  await api(owner, 'invite', { user: friend.name })
  assert.deepEqual((await api(other, 'list')).worlds, [])
  await api(other, 'accept', {}, 403)
  await api(friend, 'ticket', {}, 403)
  assert.equal((await api(friend, 'list')).worlds[0].invited, true)
  await api(friend, 'accept')
  await api(friend, 'invite', { user: other.name }, 403)
  const guest = await request('party', { action: 'redeem', code }, other)
  assert.equal(guest.joined, world)
  assert.equal(guest.worlds[0].invited, false)
  assert.ok(!JSON.stringify(guest).includes(code))
  await api(other, 'share', {}, 403)
  await api(other, 'unshare', {}, 403)
  await api(other, 'rotate', {}, 403)
  await api(other, 'ticket')
  const contenders = [await account('飞羽'), await account('豆豆')]
  const races = await Promise.all(
    contenders.map((c) => request('party', { action: 'redeem', code }, c, [200, 409])),
  )
  assert.equal(races.filter((r) => r.joined === world).length, 1)
  assert.equal(races.filter((r) => r.error?.includes('已满')).length, 1)
  const winner = contenders[races.findIndex((r) => r.joined === world)]
  assert.equal((await api(winner, 'redeem', { code })).worlds[0].members.length, 4)
  await api(winner, 'leave')
  await api(owner, 'remove', { user: other.name })
  await api(other, 'ticket', {}, 403)
  await api(other, 'redeem', { code }, 410)
  assert.equal((await api(owner, 'list')).worlds[0].share, undefined)

  async function connect(user, ticket, allowed = true, origin = site) {
    ticket ??= (await api(user, 'ticket')).ticket
    const socket = new WebSocket(
      'ws://127.0.0.1:' + port + '/api/party/ws?world=' + world,
      ['parrot-v1', 'ticket.' + ticket],
      { origin, headers: { Cookie: user.cookie }, handshakeTimeout: 5000, closeTimeout: 1500 },
    )
    clients.add(socket)
    const packets = []
    socket.on('message', (msg) => packets.push(JSON.parse(String(msg))))
    if (!allowed) {
      await assert.rejects(once(socket, 'open'), /403/)
      return
    }
    await once(socket, 'open')
    assert.equal(socket.protocol, 'parrot-v1')
    const client = {
      socket,
      send: (obj) => socket.send(JSON.stringify(obj)),
      wait: async (kind, condition = () => true, timeout = 5000) => {
        const until = Date.now() + timeout
        while (Date.now() < until) {
          const i = packets.findIndex((p) => p.type === kind && condition(p))
          if (i >= 0) return packets.splice(i, 1)[0]
          await sleep(25)
        }
        throw new Error(
          'No ' + kind + ' for ' + user.name + ' ' + JSON.stringify(packets.slice(-2)).slice(0, 800),
        )
      },
    }
    client.first = await client.wait('state')
    return client
  }

  const { ticket } = await api(owner, 'ticket')
  await connect(friend, ticket, false)
  await connect(owner, ticket, false, 'http://localhost:9999')
  let a = await connect(owner, ticket)
  await connect(owner, ticket, false)
  let b = await connect(friend)
  assert.equal(b.first.players.length, 2)
  b.send({ type: 'hello', bird: 'cockatiel', food: 'seed', outfit: { head: 'laurel' } })
  const present = await a.wait('state', (p) =>
    p.players.some((q) => q.user === friend.name && q.bird === 'cockatiel'),
  )
  assert.deepEqual(present.players.find((p) => p.user === friend.name).outfit, {})
  a.send({ type: 'hello', bird: 'macaw', food: 'seed', outfit: { eyes: 'ink' } })
  await b.wait('state', (p) => p.players.some((q) => q.user === owner.name && q.outfit.eyes === 'ink'))
  const move = (c, z, raceId) => c.send({ type: 'move', x: 0, z, y: 0, raceId })
  for (const s of [a, b]) move(s, 0)
  await sleep(330)
  move(a, -4)
  await a.wait('wallet', (p) => p.partyEarned === 1)
  move(b, -4)
  await b.wait('state', (p) => p.worldScores.find((q) => q.user === owner.name)?.score === 1)
  assert.equal((await api(friend, 'list')).partyEarned, 0)
  assert.equal((await api(owner, 'list')).partyEarned, 1)
  await request('save', { version: 1, data: oldData }, owner)
  const claimed = await request('me', undefined, owner)
  assert.equal(JSON.parse(claimed.data[purse]).coins, 12)
  assert.equal(claimed.data['parrot-sky-v1-forest'], oldData['parrot-sky-v1-forest'])
  const purchase = {
    version: 2,
    data: {
      ...oldData,
      [purse]: JSON.stringify({ coins: 0, owned: ['round', 'ink'], spent: 12, earned: 12 }),
    },
    partyEarned: 1,
  }
  await request('save', { ...purchase, data: { [purse]: JSON.stringify({ owned: ['laurel'] }) } }, owner, 400)
  await request(
    'save',
    { ...purchase, data: { [purse]: JSON.stringify({ owned: ['crown'], coins: 200 }) } },
    owner,
    409,
  )
  await request('save', purchase, owner)
  await request('save', purchase, owner, 409)
  await request('save', { version: 3, data: oldData }, owner)
  const bought = JSON.parse((await request('me', undefined, owner)).data[purse])
  assert.equal(bought.coins, 0)
  assert.ok(bought.owned.includes('round'))

  b.socket.close()
  await once(b.socket, 'close')
  b = await connect(friend)
  assert.equal(b.first.worldScores.find((q) => q.user === owner.name)?.score, 1)
  if (!worker) {
    for (const s of [a, b]) s.send({ type: 'ready', ready: true })
    await a.wait('state', (p) => p.players.every((q) => q.ready) && p.players.length === 2)
    a.send({ type: 'start' })
    const { race } = await b.wait('state', (p) => p.race)
    await sleep(Math.max(1, race.startAt - Date.now() + 100))
    for (const p of [a, b]) move(p, 1, race.id)
    await sleep(420)
    move(a, -4, race.id)
    await a.wait('wallet', (p) => p.partyEarned === 2)
    move(b, -4, race.id)
    await sleep(500)
    move(b, -11, race.id)
    const result = await a.wait('result')
    assert.deepEqual(
      result.results.map((p) => [p.score, p.bonus]),
      [
        [1, 8],
        [1, 8],
      ],
    )
    await b.wait('wallet', (p) => p.partyEarned === 9 && p.prize === 'laurel')
    await a.wait('wallet', (p) => p.partyEarned === 10 && p.prize === 'laurel')
    const purseAfter = JSON.parse((await request('me', undefined, owner)).data[purse])
    assert.ok(purseAfter.owned.includes('laurel'))
    assert.equal(purseAfter.coins, 9)
  }

  const invitation = await api(friend, 'ticket')
  const removed = once(b.socket, 'close')
  await api(owner, 'remove', { user: friend.name })
  assert.equal((await removed)[0], 4003)
  await connect(friend, invitation.ticket, false)
  await api(friend, 'ticket', {}, 403)
  assert.deepEqual((await api(friend, 'list')).worlds, [])
  const original = world
  world = (await api(owner, 'create', { name: '单独空间' })).world
  const replaced = once(a.socket, 'close')
  const next = await connect(owner)
  assert.equal((await replaced)[0], 4003)
  assert.equal(next.first.worldScores[0].score, 0)
  world = original
  const returned = once(next.socket, 'close')
  a = await connect(owner)
  assert.equal((await returned)[0], 4003)
  assert.equal(a.first.worldScores[0].score, 1)
  const loggedOut = once(a.socket, 'close')
  await request('logout', {}, owner)
  assert.equal((await loggedOut)[0], 4003)
  await api(owner, 'ticket', {}, 401)
  if (!worker) {
    await stop()
    await start()
    const me = await request('me', undefined, friend)
    assert.equal(me.partyEarned, 9)
    assert.ok(JSON.parse(me.data[purse]).owned.includes('laurel'))
  }
})
