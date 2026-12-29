// Three isolated browser contexts on one disposable local forest. Only the
// transport interruption is injected. Movement, menus, scores and resumes
// use the actual offline bundle, the local account service and live sockets.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium } from 'playwright-core'

const base = resolve(tmpdir())
const directory = await mkdtemp(join(base, 'party-rejoin-'))
const env = { ...process.env, PARROT_DATA_DIR: directory, PORT: '0', PARROT_MATCH_MS: '18000' }
delete env.PARROT_PUBLIC_ORIGIN
const service = spawn(process.execPath, [fileURLToPath(new URL('../serve.mjs', import.meta.url))], {
  env,
  cwd: directory,
  windowsHide: true,
  stdio: ['ignore', 'pipe', 'inherit'],
})
const errors = []
const clients = []
let browser, origin
const wait = async (desc, check, timeout = 16000) => {
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    if (check()) return
    await delay(50)
  }
  throw new Error('Timeout waiting for ' + desc)
}
const self = (c, state = c.state) => state?.players.find((p) => p.user === c.name)

async function createClient(name) {
  const page = await browser.newPage({ viewport: { width: 864, height: 486 } })
  page.setDefaultTimeout(20000)
  page.on('pageerror', (error) => errors.push(error.message))
  const account = await page.request.post(origin + '/api/register', {
    headers: { Origin: origin },
    data: { name, password: 'disposable-rejoin-test' },
  })
  assert.equal(account.status(), 200)
  const { session } = await account.json()
  const c = { name, page, starts: [], pickups: [], results: [], offline: new Set() }
  clients.push(c)
  c.api = async (data, status = 200) => {
    const reply = await page.request.post(origin + '/api/party', {
      headers: { Origin: origin, 'X-Parrot-Session': session },
      data,
    })
    assert.equal(reply.status(), status)
    return reply.json()
  }
  // Close the actual socket without pressing the game's leave/quit buttons.
  // The browser must obtain a new ticket and restore the server's snapshot.
  await page.addInitScript(() => {
    const NativeSocket = window.WebSocket
    window.WebSocket = class extends NativeSocket {
      constructor(...args) {
        super(...args)
        if (new URL(this.url).pathname === '/api/party/ws')
          window.interruptParty = () => this.close(4002, 'connection interrupted')
      }
    }
  })
  page.on('websocket', (socket) => {
    if (new URL(socket.url()).pathname !== '/api/party/ws') return
    let initial = true
    socket.on('framereceived', (frame) => {
      const data = JSON.parse(frame.payload)
      if (data.type === 'state') {
        if (initial) c.starts.push(data)
        initial = false
        c.state = data
        for (const p of data.players) if (!p.online) c.offline.add(p.user)
      }
      if (data.type === 'pickup') c.pickups.push(data)
      if (data.type === 'result') c.results.push(data)
    })
  })
  return c
}

async function enter(c, direct = false) {
  const p = c.page
  await p.goto(origin + '/?bird=macaw&food=seed')
  await p.click('#friendsOpen')
  await p.click('[data-world]')
  await p.click(direct ? '#flRace' : '#flJoin')
  await p.waitForSelector('#flReady')
  await wait('first room snapshot for ' + c.name, () => self(c)?.online)
}

async function walkUntil(c, condition) {
  await c.page.keyboard.down('w')
  try {
    await wait('movement by ' + c.name, () => condition(self(c)), 8000)
  } finally {
    await c.page.keyboard.up('w')
  }
  await wait('grounded stop by ' + c.name, () => self(c)?.speed === 0 && !self(c)?.air)
}

function sameSpot(before, after) {
  for (const key of ['x', 'y', 'z', 'score', 'stamina', 'racing']) assert.equal(after[key], before[key], key)
}

try {
  const [line] = await Promise.race([
    once(service.stdout, 'data'),
    once(service, 'exit').then(() => {
      throw new Error('Local test service could not start')
    }),
  ])
  origin = String(line).trim()
  assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/)
  browser = await chromium.launch({
    channel: process.argv.includes('--edge') ? 'msedge' : 'chrome',
    args: ['--mute-audio', '--enable-unsafe-swiftshader'],
  })
  const host = await createClient('林笛'),
    friend = await createClient('蓝雪'),
    explorer = await createClient('樱桃')
  const { world } = await host.api({ action: 'create', name: '小溪森林' })
  for (const c of [friend, explorer]) {
    await host.api({ action: 'invite', world, user: c.name })
    await c.api({ action: 'accept', world })
  }
  // The first visitor spawns in front of the original row of forest seeds.
  await enter(explorer)
  await enter(host)
  await enter(friend, true)
  await wait('three online players', () => clients.every((c) => c.state.players.length === 3))
  await walkUntil(host, (p) => p.z < -2)
  const home = self(host)
  await host.page.click('#flReady')
  await host.page.click('#flGo')
  await wait('race or independent exploration', () => clients.every((c) => !!c.state.race))
  const { id, endAt } = host.state.race
  assert.equal(host.state.players.length, 2)
  assert.deepEqual(
    explorer.state.players.map((p) => p.user),
    [explorer.name],
  )
  assert.equal(self(explorer).racing, false)
  // Ignore any pickups that the host made before starting the race.
  for (const c of clients) c.pickups.length = 0
  await host.page.waitForSelector('#flCount')
  await host.page.waitForSelector('#flCount', { state: 'hidden' })
  await Promise.all(
    clients.map((c) => {
      const initial = self(c).score
      return walkUntil(c, (p) => p.score > initial)
    }),
  )
  assert.ok(self(explorer).score > 0)
  assert.ok(explorer.pickups.length > 0 && explorer.pickups.every((p) => p.raceId === ''))
  assert.ok(friend.pickups.length > 0 && friend.pickups.every((p) => p.raceId === id))
  assert.ok(host.state.race && explorer.state.race)
  console.log('Two contestants and one independent explorer collected in their own fields.')

  const before = self(friend),
    hidden = friend.state.hidden
  await friend.page.evaluate(() => window.interruptParty())
  await wait('friend reported offline by host', () => host.offline.has(friend.name))
  await wait('actual reconnection', () => friend.starts.length > 1)
  const restored = friend.starts[1]
  assert.equal(restored.race.id, id)
  assert.equal(restored.race.endAt, endAt)
  sameSpot(before, self(friend, restored))
  assert.deepEqual(restored.hidden, hidden)
  await friend.page.waitForFunction(() => document.querySelector('#flStatus').textContent.includes('抢豆赛'))
  await Promise.all([host, friend].map((c) => c.page.waitForSelector('#flReturn', { timeout: 28000 })))
  await wait('world restored', () => clients.every((c) => !c.state.race && c.state.players.length === 3))
  assert.equal(friend.starts.length, 2)
  assert.equal(friend.results.length, 1)
  assert.deepEqual(friend.results, host.results)
  assert.equal(explorer.results.length, 0)
  assert.equal(friend.results[0].id, id)
  assert.ok(friend.results[0].results.every((p) => p.bonus > 0))
  const result = friend.results[0].results.find((p) => p.user === friend.name)
  assert.equal(result.score, before.score)
  sameSpot(home, self(host))
  const saved = await (await friend.page.request.get(origin + '/api/me')).json()
  assert.equal(saved.partyEarned, result.score + result.bonus)
  assert.equal(Object.hasOwn(saved.data, 'parrot-sky-v1-forest'), false)
  console.log(
    'Reconnect retained pose, stamina, score, countdown and pickups, with one payout and return to the original landing.',
  )

  await host.page.click('#flReturn')
  await host.page.click('#flPanelOpen')
  const remove = host.page.locator('.flMember').filter({ hasText: explorer.name }).locator('button')
  await remove.click()
  await remove.click()
  await explorer.page.waitForSelector('#flock[data-page="library"] #flCreate')
  assert.equal(await explorer.page.locator('[data-world]').count(), 0)
  await explorer.api({ action: 'ticket', world }, 403)
  await wait('removed player disappears', () => !host.state.worldScores.some((x) => x.user === explorer.name))
  assert.equal(explorer.starts.length, 1)
  assert.deepEqual(errors, [])
  console.log('Owner removal closed the active browser session and denied re-entry.')
} catch (error) {
  for (const c of clients)
    console.log(
      c.name,
      'connections',
      c.starts.length,
      'self',
      self(c),
      'race',
      c.state?.race,
      await c.page
        .locator('#flock:visible, #flHud:visible')
        .allInnerTexts()
        .catch(() => []),
    )
  throw error
} finally {
  await browser?.close()
  if (service.exitCode === null && !service.signalCode) {
    const stopped = once(service, 'close')
    service.kill()
    await stopped
  }
  assert.equal(dirname(resolve(directory)), base)
  await rm(directory, { force: true, recursive: true, maxRetries: 4 })
}
