// A single instance owns the simulation for a world on either runtime.
// Socket objects never enter the room snapshot.
import { Room } from './room.mjs'

export function handshake(url, headers, origin) {
  const world = url.searchParams.get('world')
  const protocols = String(headers['sec-websocket-protocol'] || '')
    .split(',')
    .map((x) => x.trim())
  const ticket = protocols.find((x) => x.startsWith('ticket.'))?.slice(7)
  if (
    url.pathname !== '/api/party/ws' ||
    headers.origin !== origin ||
    String(headers.upgrade).toLowerCase() !== 'websocket' ||
    !protocols.includes('parrot-v1') ||
    !/^[a-f0-9]{24}$/.test(world) ||
    !/^[a-zA-Z0-9_-]{32}$/.test(ticket)
  )
    return null
  return { world, ticket }
}

export class PartyHost {
  constructor({ world, snapshot, checkpoint, credit, retire, duration }) {
    this.world = world
    this.checkpoint = checkpoint
    this.credit = credit
    this.retire = retire
    this.clients = new Map()
    this.pending = snapshot?.pending || []
    this.room = new Room({
      world,
      snapshot: snapshot?.room || null,
      now: () => Date.now(),
      send: (user, packet) => this.send(user, packet),
      dirty: () => {
        this.changed = true
      },
      award: (user, reward) => {
        this.pending.push({ user, ...reward })
        this.changed = true
      },
      duration,
    })
  }

  send(user, packet) {
    const c = this.clients.get(user)
    if (!c) return
    if (c.socket.readyState !== 1) return
    if (c.socket.bufferedAmount > 512 * 1024) {
      c.socket.close(4002, 'slow connection')
      return
    }
    try {
      c.socket.send(JSON.stringify(packet))
    } catch {
      /* close handles cleanup */
    }
  }

  join(socket, identity) {
    const { user } = identity
    const old = this.clients.get(user)
    if (old) {
      this.send(user, { type: 'error', fatal: true, message: '已在其他窗口打开' })
      this.clients.delete(user)
      old.socket.close(4003, 'other device')
      this.room.leave(user)
    }
    this.clients.set(user, { ...identity, socket, activity: Date.now(), rate: 0, start: Date.now() })
    if (this.room.join(user) === false) {
      this.clients.delete(user)
      socket.close(4003, 'full')
      this.sync()
      return
    }
    if (!this.loop) this.loop = setInterval(() => this.tick(), 100)
    this.sync()
  }

  tick() {
    const now = Date.now()
    for (const c of this.clients.values()) {
      if (now >= c.expires) this.disconnect(c)
      else if (now - c.activity > 45000) {
        c.socket.close(4002, 'idle')
        this.left(c.user, c.socket)
      }
    }
    if (this.clients.size) this.room.tick()
    this.sync()
  }

  receive(user, socket, message) {
    const c = this.clients.get(user)
    if (!c || c.socket !== socket) return
    const now = Date.now()
    if (now >= c.expires) return this.disconnect(c)
    if (now - c.start > 1000) {
      c.start = now
      c.rate = 0
    }
    if (typeof message !== 'string' || message.length > 4096 || ++c.rate > 65) {
      socket.close(4008, 'limit')
      this.left(user, socket)
      return
    }
    let packet
    try {
      packet = JSON.parse(message)
    } catch {
      return
    }
    if (!packet || typeof packet !== 'object' || Array.isArray(packet)) return
    c.activity = now
    if (packet.type === 'ping') return this.send(user, { type: 'pong' })
    // The client selects pieces, but the account decides which it owns.
    if (packet.type === 'hello') {
      const outfit = {}
      for (const slot of ['head', 'eyes', 'neck', 'body', 'plumage']) {
        const id = packet.outfit?.[slot]
        if (c.owned?.includes(id)) outfit[slot] = id
      }
      packet.outfit = outfit
    }
    this.room.message(user, packet)
    this.sync()
  }

  left(user, socket) {
    if (this.clients.get(user)?.socket !== socket) return
    this.clients.delete(user)
    this.room.leave(user)
    this.sync()
  }

  disconnect({ user, stamp, permanent }) {
    const c = this.clients.get(user)
    if (stamp && c?.stamp !== stamp) return
    if (c) {
      this.send(user, {
        type: 'error',
        fatal: true,
        message: permanent ? '已离开这个好友世界' : '连接已在其他设备打开或账号已退出',
      })
      this.clients.delete(user)
      c.socket.close(4003, 'access changed')
    }
    if (permanent) this.room.kick(user)
    else if (c) this.room.leave(user)
    this.sync()
  }

  sync() {
    if (this.changed) {
      this.checkpoint({ room: this.room.dump(), pending: this.pending })
      this.changed = false
    }
    if (this.pending.length && !this.delivering && !this.retry) void this.deliver()
    if (!this.clients.size) {
      clearInterval(this.loop)
      this.loop = null
      if (!this.pending.length && !this.delivering) this.retire?.()
    }
  }

  async deliver() {
    // Persist room state and the outbox together BEFORE contacting accounts.
    // Persist acknowledgement separately. A lost ack simply replays the batch.
    this.delivering = true
    const batch = this.pending.slice(0, 32)
    try {
      const wallets = await this.credit(this.world, batch)
      this.pending.splice(0, batch.length)
      this.changed = true
      for (const { user, ...wallet } of wallets) {
        const c = this.clients.get(user)
        if (wallet.prize && c && !c.owned.includes(wallet.prize)) c.owned.push(wallet.prize)
        this.send(user, { type: 'wallet', ...wallet })
      }
    } catch (error) {
      console.error('Party wallet sync failed', error?.name)
      this.retry = setTimeout(() => {
        this.retry = null
        this.sync()
      }, 3000)
    } finally {
      this.delivering = false
      this.sync()
    }
  }
}
