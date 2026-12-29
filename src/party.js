import { account, partyRequest, creditParty, flush } from './profile.js'
import { wardrobe } from './purse.js'
import { partySeeds } from './party-map.js'
import { eatSeed } from './endurance.js'
import { ground } from './course.js'
import { partyUI } from './party-ui.js'

// A room is attached only to a disposable flight map. Never reconstruct a
// multiplayer session from single-player picked IDs or a saved sky checkpoint.
export function setupParty({ game, team, mode, setMode, input, enter, exit, reset, notice, shop, sound }) {
  let current,
    socket,
    generation = 0,
    retry,
    timeout,
    failures = 0
  let lastSend = 0,
    lastFrame = '',
    offset = 0
  const maps = [partySeeds(false), partySeeds(true)]
  const ui = partyUI({ mode, setMode, join, leave, send, shop, sound, current: () => current })
  const now = () => performance.now() + offset
  function send(message) {
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify(message))
      return true
    }
    return false
  }
  function hello() {
    const outfit = wardrobe().outfit
    send({ type: 'hello', bird: current.bird, food: current.food, outfit })
  }
  function clearLink() {
    generation++
    clearTimeout(timeout)
    clearTimeout(retry)
    const old = socket
    socket = null
    if (old) old.close()
  }
  async function join(world, ready) {
    if (current || !(await flush())) throw new Error(account.problem || '请稍后重试')
    const auth = await partyRequest({ action: 'ticket', world: world.id })
    shop.balance()
    current = game.multiplayer = {
      me: account.user,
      world,
      players: [],
      worldScores: [],
      target: null,
      locked: true,
      connected: false,
      bird: team.bird,
      food: team.food,
      autoReady: ready,
      space: null,
      racing: false,
      race: null,
      seeds: maps[0],
    }
    failures = 0
    try {
      await enter(current)
      if (!current) return
      notice('正在连接好友世界…', 8)
      connect(auth.ticket)
    } catch (e) {
      await leave(e.message)
    }
  }
  async function leave(reason = '') {
    if (!current) return
    const old = current
    if (old.racing) send({ type: 'quit' })
    clearLink()
    ui.stop()
    current = game.multiplayer = null
    input.release()
    await exit()
    if (mode() !== 'menu') return
    await ui.open(old.world.id, reason)
  }

  async function connect(ticket) {
    clearLink()
    const id = generation
    const room = current
    const reconnect = (error, permanent = false) => {
      if (id !== generation || !room) return
      clearLink()
      room.connected = false
      room.locked = true
      input.release()
      if (permanent || ++failures > 8) {
        leave(error || '未能重连，请重新进入世界')
        return
      }
      notice('连接中断 · 正在重连', 6)
      ui.update(room, now())
      retry = setTimeout(() => connect(), Math.min(4500, 600 * failures))
    }
    try {
      ticket ||= (await partyRequest({ action: 'ticket', world: room.world.id })).ticket
      if (id !== generation) return
      const url = new URL('/api/party/ws', location.href)
      url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
      url.searchParams.set('world', room.world.id)
      const ws = (socket = new WebSocket(url, ['parrot-v1', 'ticket.' + ticket]))
      const arm = () => {
        clearTimeout(timeout)
        timeout = setTimeout(() => reconnect(), 15000)
      }
      arm()
      ws.onopen = () => {
        if (id === generation) hello()
      }
      ws.onclose = (e) =>
        reconnect(e.code === 4003 ? '连接已结束，请检查成员资格或其他设备的登录状态。' : '', e.code === 4003)
      ws.onmessage = (e) => {
        if (id !== generation) return
        arm()
        const data = JSON.parse(e.data)
        switch (data.type) {
          case 'state':
            state(data)
            break
          case 'pickup':
            pickup(data)
            break
          case 'correct':
            if (data.raceId == null || data.raceId === room.space) place(data, false)
            break
          case 'wallet':
            if (creditParty(data)) shop.balance()
            break
          case 'result':
            ui.results(data)
            send({ type: 'ack', id: data.id })
            break
          case 'error':
            if (data.fatal) return reconnect(data.message, true)
            ui.message(data.message)
            notice(data.message, 2)
            break
        }
      }
    } catch (error) {
      reconnect(error.message, [401, 403, 404, 409].includes(error.status))
    }
  }
  function place(p, fresh) {
    const c = current
    if (fresh) {
      game.map.seeds = c.seeds = maps[+c.racing]
      game.options = c.racing ? { ...team, food: 'seed', bird: 'macaw' } : team
      game.reset()
    }
    input.reset()
    game.x = p.x
    game.z = p.z
    game.y = p.y
    game.heading = p.heading || 0
    game.land = ground(p.x, p.z, game.map)
    game.vy = game.vx = game.vz = game.speed = 0
    game.air = !!p.wing || !game.land || p.y > game.land.y + 0.05
    game.wing = null
    game.spin = game.fall = game.recovery = 0
    game.crash = null
    game.ride.down = null
    game.stamina = p.stamina ?? game.stamina
    game.lastFloor = game.land?.y ?? 0
    if (!game.air) {
      game.y = game.lastFloor
      game.checkpoint = { x: game.x, y: game.y, z: game.z, id: game.land.id, heading: game.heading }
    }
    if (p.wing)
      game.wing = {
        age: 1,
        lift: 0,
        trim: null,
        base: game.lastFloor,
        landing: !game.stamina,
        exhausted: !game.stamina,
      }
    game.started = true
    game.intro = 2
    game.impactGrace = 0.35
    lastSend = 0
    lastFrame = ''
    input.look.align(game.heading)
    reset()
  }
  function state(msg) {
    const c = current
    const self = msg.players.find((p) => p.user === c.me)
    if (!self) return
    const space = self.racing ? msg.race.id : ''
    const first = !c.connected
    const changed = space !== c.space
    if (first || changed || Math.abs(now() - msg.now) > 500) offset = msg.now - performance.now()
    c.offset = offset
    c.connected = true
    failures = 0
    c.players = msg.players
    c.self = self
    c.race = msg.race
    c.racing = !!self.racing
    c.space = space
    c.target = msg.target || null
    if (msg.worldScores) c.worldScores = msg.worldScores
    if (first || changed) {
      place(self, true)
      if (c.racing && changed) ui.closeForRace()
      notice(
        c.racing ? '抢豆赛 · 空中豆只加分' : first && changed ? '' : '已回到「' + c.world.name + '」',
        2.2,
      )
      if (c.autoReady && !c.race && !self.ready) send({ type: 'ready', ready: true })
      if (c.autoReady && c.race && !c.racing) notice('比赛正在进行，先自由探索，下一局可报名。', 3)
      c.autoReady = false
    }
    if (msg.hidden) game.picked = new Set(msg.hidden)
    c.locked = c.racing && now() < c.race.startAt
    ui.update(c, now())
  }
  function pickup(p) {
    if (p.raceId != null && p.raceId !== current.space) return
    game.picked.add(p.id)
    const seed = game.map.seeds[p.id]
    if (p.user !== current.me || !seed) return
    if (p.boost) eatSeed(game)
    game.emit('pickup', seed)
  }
  function tick(ms) {
    const c = current
    if (!c) return
    if (c.connected) {
      c.locked = c.racing && (now() < c.race.startAt || now() >= c.race.endAt)
      if (mode() === 'play' && !c.locked && ms - lastSend >= 100 && socket?.bufferedAmount < 8192) {
        const { x, y, z, heading, speed, wing, air, spin, bank, stamina } = game
        const n = (a) => Math.round(a * 1000) / 1000
        const fields = {
          type: 'move',
          raceId: c.space,
          x: n(x),
          y: n(y),
          z: n(z),
          heading: n(heading),
          speed: n(speed),
          wing: !!wing,
          air: !!air,
          spin: !!spin,
          bank: n(bank),
          stamina: n(stamina),
        }
        const frame = JSON.stringify(fields)
        if (frame !== lastFrame || ms - lastSend > 2500) {
          socket.send(frame)
          lastSend = ms
          lastFrame = frame
        }
      }
      if (ms - (c.lastPing || 0) > 5000) {
        c.lastPing = ms
        if (mode() !== 'play' || c.locked) send({ type: 'ping' })
      }
    }
    ui.update(c, now())
  }
  return {
    tick,
    open: ui.open,
    acceptLink: ui.acceptLink,
    panel: ui.panel,
    respawn: () => send({ type: 'respawn', raceId: current?.space }),
  }
}
