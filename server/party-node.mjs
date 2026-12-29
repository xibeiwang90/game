import { WebSocketServer } from 'ws'
import { PartyHost, handshake } from './party-host.mjs'

export function nodeParty(db) {
  const rooms = new Map()
  db.exec('CREATE TABLE IF NOT EXISTS party_rooms (id TEXT PRIMARY KEY, snapshot TEXT NOT NULL) STRICT')
  const load = db.prepare('SELECT snapshot FROM party_rooms WHERE id=?')
  const save = db.prepare(
    'INSERT INTO party_rooms(id,snapshot) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET snapshot=excluded.snapshot',
  )
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 8192,
    perMessageDeflate: false,
    handleProtocols: () => 'parrot-v1',
  })
  const duration = Number(process.env.PARROT_MATCH_MS)
  let service
  function host(world) {
    if (rooms.has(world)) return rooms.get(world)
    const snapshot = JSON.parse(load.get(world)?.snapshot || 'null')
    const instance = new PartyHost({
      world,
      snapshot,
      duration:
        Number.isSafeInteger(duration) && duration >= 1000 && duration <= 600000 ? duration : undefined,
      checkpoint: (state) => save.run(world, JSON.stringify(state)),
      credit: (id, rewards) => service.credit(id, rewards),
      retire: () => {
        if (rooms.get(world) === instance) rooms.delete(world)
      },
    })
    rooms.set(world, instance)
    return instance
  }
  return {
    kick(event) {
      const current = event.permanent ? host(event.world) : rooms.get(event.world)
      current?.disconnect(event)
    },
    attach(server, accounts, allowed, origin) {
      service = accounts
      server.on('upgrade', async (req, socket, head) => {
        const reject = () =>
          socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\nContent-Length: 0\r\n\r\n')
        const fail = () => socket.destroy()
        socket.on('error', fail)
        try {
          if (req.method !== 'GET' || !allowed(req)) return reject()
          const site = origin || 'http://' + req.headers.host
          const check = handshake(new URL(req.url, site), req.headers, site)
          if (!check) return reject()
          const identity = await service.redeem(req, check.world, check.ticket)
          if (!identity) return reject()
          socket.off('error', fail)
          wss.handleUpgrade(req, socket, head, (ws) => {
            const room = host(check.world)
            const close = () => room.left(identity.user, ws)
            ws.on('error', close)
            ws.on('close', close)
            ws.on('message', (data, binary) =>
              room.receive(identity.user, ws, binary ? null : data.toString()),
            )
            room.join(ws, identity)
          })
        } catch {
          fail()
        }
      })
    },
    stop() {
      for (const room of rooms.values()) {
        for (const { user, socket } of room.clients.values()) room.left(user, socket)
      }
      for (const c of wss.clients) c.terminate()
    },
  }
}
