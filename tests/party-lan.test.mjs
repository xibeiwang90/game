// Synthetic interfaces and in-memory HTTP requests. No private address is
// bound by this suite. The actual account and WS tests use loopback only.
import assert from 'node:assert/strict'
import { Readable } from 'node:stream'
import { test } from 'node:test'
import { lanNetworks, lanPolicy } from '../server/lan-policy.mjs'
const row = (address, netmask = '255.255.255.0') => ({ address, netmask, family: 'IPv4', internal: false })
const target = row('192.168.33.1')
const port = 4177
const host = target.address + ':' + port

test('LAN launcher only offers one valid local private IPv4 per bind', () => {
  const addresses = lanNetworks({
    WiFi: [
      ...[
        '10.30.40.2',
        '172.16.1.2',
        '172.31.255.1',
        target.address,
        '0.0.0.0',
        '127.0.0.1',
        '127.0.0.2',
        '192.169.10.4',
        '172.15.3.5',
        '172.32.1.2',
        '169.254.1.2',
        '8.8.8.8',
        '::',
        '::1',
        '192.168.0.255',
        '192.168.0.0',
        '100.67.0.1',
      ].map((a) => row(a)),
      { ...target, internal: true },
      { ...target, family: 'IPv6' },
      row('192.168.2.1', '255.0.0.0'),
      row('10.0.0.1', '0.0.0.0'),
      row('10.2.3.4', '255.0.255.0'),
    ],
  })
  assert.deepEqual(
    addresses.map((n) => n.address),
    ['10.30.40.2', '172.16.1.2', '172.31.255.1', target.address],
  )
  for (const v of ['127.0.0.1', '0.0.0.0', '1.2.3.4', '::ffff:192.168.33.1'])
    assert.throws(() => lanPolicy(row(v), port))
  for (const invalid of [0, 80, 65536, '4177']) assert.throws(() => lanPolicy(target, invalid))
})

test('LAN enforces peer subnet, host, origin, code rotation and separate API gate', async () => {
  const gate = lanPolicy(target, port)
  assert.equal(gate.origin, 'http://' + host)
  assert.match(gate.code, /^\d{8}$/)
  const socket = { localAddress: target.address, localPort: port, remoteAddress: '192.168.33.57' }
  const req = { socket, headers: { host } }
  assert.ok(gate.allowed(req))
  for (const remoteAddress of [
    '127.0.0.1',
    '10.0.0.1',
    '0.0.0.0',
    '192.168.33.255',
    '192.168.34.57',
    '::1',
    '1.2.3.4',
  ]) {
    assert.equal(gate.allowed({ ...req, socket: { ...socket, remoteAddress } }), false)
  }
  assert.equal(gate.allowed({ ...req, socket: { ...socket, localAddress: '192.168.33.2' } }), false)
  assert.equal(gate.allowed({ ...req, headers: { host: 'localhost:4177' } }), false)
  assert.equal(gate.allowed({ ...req, headers: { host, 'x-forwarded-for': '192.168.33.22' } }), false)
  const walk = async (path, headers = {}, body) => {
    const request = Readable.from(body ? [Buffer.from(body)] : [])
    request.headers = {
      host,
      ...(body && { 'content-type': 'application/x-www-form-urlencoded', 'content-length': body.length }),
      ...headers,
    }
    request.method = body ? 'POST' : 'GET'
    const reply = {
      setHeader() {},
      writeHead(status, values) {
        this.status = status
        this.headers = values
      },
      end(text) {
        this.text = text
      },
    }
    reply.proceed = await gate.enter(request, reply, path)
    return reply
  }
  const gatepage = await walk('/')
  assert.equal(gatepage.status, 200)
  assert.ok(!gatepage.text.includes(gate.code))
  assert.match(gatepage.text, /连接未加密/)
  assert.equal((await walk('/api/me')).status, 403)
  const header = { origin: gate.origin }
  assert.equal((await walk('/lan-join', {}, 'code=' + gate.code)).status, 403)
  assert.equal((await walk('/lan-join', header, 'code=bad')).status, 403)
  const ok = await walk('/lan-join', header, 'code=' + gate.code)
  assert.equal(ok.status, 303)
  assert.equal(ok.headers.Location, '/?panel=friends')
  assert.match(ok.headers['Set-Cookie'], /HttpOnly; SameSite=Strict/)
  const cookie = ok.headers['Set-Cookie'].split(';')[0]
  const token = { headers: { cookie } }
  assert.equal(gate.authorized(token), true)
  assert.equal(lanPolicy(target, port).authorized(token), false)
  assert.equal((await walk('/api/me', { cookie })).status, 403)
  assert.equal((await walk('/api/me', { cookie, 'x-parrot-client': 'game' })).proceed, true)
  assert.equal(
    (await walk('/api/me', { cookie, 'x-parrot-client': 'game', origin: 'https://elsewhere.invalid' }))
      .status,
    403,
  )
  assert.equal((await walk('/', { cookie })).proceed, true)
})
