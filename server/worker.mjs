import { DurableObject } from 'cloudflare:workers'
import { ApiError, createAccounts, serviceId } from './accounts.mjs'
import { PartyHost, handshake } from './party-host.mjs'
import { gameAsset } from './game-assets.mjs'

const security = {
  'X-Content-Type-Options': 'nosniff',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'X-Frame-Options': 'DENY',
}

// Match the subset of node:sqlite used by the shared account service.
function database(sql) {
  return {
    exec: (query) => sql.exec(query),
    prepare(query) {
      return {
        get: (...args) => sql.exec(query, ...args).toArray()[0],
        all: (...args) => sql.exec(query, ...args).toArray(),
        run: (...args) => sql.exec(query, ...args),
      }
    },
  }
}

export class ParrotAccounts extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    this.handle = createAccounts(
      env.PARROT_PUBLIC_ORIGIN,
      database(ctx.storage.sql),
      (fn) => ctx.storage.transactionSync(fn),
      (event) => env.ROOMS.getByName(event.world).remove(event),
    )
  }

  // RPCs between DOs only. Public HTTP calls can never post their own payouts.
  redeem(cookie, world, ticket) {
    return this.handle.redeem({ headers: { cookie } }, world, ticket)
  }

  credit(world, batch) {
    return this.handle.credit(world, batch)
  }

  async fetch(request) {
    const headers = new Headers({
      ...security,
      'Cache-Control': 'no-store',
      'X-Parrot-Service': serviceId,
      'X-Parrot-Origin': this.env.PARROT_PUBLIC_ORIGIN,
    })
    const req = {
      method: request.method,
      headers: Object.fromEntries(request.headers),
      iterator: () => request.body || [],
    }
    try {
      const res = { setHeader: (name, value) => headers.set(name, value) }
      const result = await this.handle(req, res, new URL(request.url).pathname)
      return Response.json(result, { headers })
    } catch (err) {
      const known = err instanceof ApiError
      if (!known) console.error('Account service error:', err.code || err.name)
      return Response.json(
        { error: known ? err.message : '账号服务暂时不可用' },
        { status: known ? err.status : 500, headers },
      )
    }
  }
}

export class ForestRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    this.sql = ctx.storage.sql
    this.sql.exec('CREATE TABLE IF NOT EXISTS room (id INTEGER PRIMARY KEY, snapshot TEXT NOT NULL) STRICT')
    const sockets = ctx.getWebSockets()
    for (const socket of sockets) {
      const identity = socket.deserializeAttachment()
      if (identity && socket.readyState === 1) this.open(identity.world).join(socket, identity)
    }
  }

  open(world) {
    if (!this.host) {
      const saved = this.sql.exec('SELECT snapshot FROM room WHERE id=1').toArray()[0]
      this.host = new PartyHost({
        world,
        snapshot: saved ? JSON.parse(saved.snapshot) : null,
        checkpoint: (state) =>
          this.sql.exec('INSERT OR REPLACE INTO room VALUES(1,?)', JSON.stringify(state)),
        credit: (id, batch) => this.env.ACCOUNTS.getByName(this.env.PARROT_PUBLIC_ORIGIN).credit(id, batch),
      })
    }
    return this.host
  }

  async fetch(req) {
    const url = new URL(req.url)
    const headers = Object.fromEntries(req.headers)
    const check = handshake(url, headers, this.env.PARROT_PUBLIC_ORIGIN)
    if (!check) return new Response(null, { status: 403 })
    const accounts = this.env.ACCOUNTS.getByName(this.env.PARROT_PUBLIC_ORIGIN)
    const identity = await accounts.redeem(headers.cookie || '', check.world, check.ticket)
    if (!identity) return new Response(null, { status: 403 })
    const [client, server] = Object.values(new WebSocketPair())
    this.ctx.acceptWebSocket(server)
    server.serializeAttachment({ world: check.world, ...identity })
    this.open(check.world).join(server, identity)
    return new Response(null, {
      status: 101,
      webSocket: client,
      headers: { 'Sec-WebSocket-Protocol': 'parrot-v1' },
    })
  }

  webSocketMessage(socket, data) {
    const { world, user } = socket.deserializeAttachment()
    this.open(world).receive(user, socket, data)
  }

  webSocketClose(socket) {
    this.host?.left(socket.deserializeAttachment().user, socket)
    if (socket.readyState < 3) socket.close(1000, 'closed')
  }

  webSocketError(socket) {
    this.host?.left(socket.deserializeAttachment().user, socket)
  }

  remove(event) {
    this.open(event.world).disconnect(event)
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    const origin = env.PARROT_PUBLIC_ORIGIN
    if (url.origin !== origin) {
      if (
        url.protocol === 'http:' &&
        'https://' + url.host === origin &&
        ['GET', 'HEAD'].includes(request.method)
      )
        return Response.redirect(origin + url.pathname + url.search, 308)
      return new Response(null, { status: 403 })
    }
    if (url.pathname === '/api/party/ws') {
      const check = handshake(url, Object.fromEntries(request.headers), origin)
      if (!check || request.method !== 'GET') return new Response(null, { status: 403 })
      return env.ROOMS.getByName(check.world).fetch(request)
    }
    // One SQLite database and one login limiter per site, shared across regions.
    if (url.pathname.startsWith('/api/')) return env.ACCOUNTS.getByName(origin).fetch(request)
    const file = gameAsset(url.pathname, request.method)
    if (!file) return new Response(null, { status: 404 })
    const asset = await env.ASSETS.fetch(request)
    const response = new Response(asset.body, asset)
    if (asset.ok) response.headers.set('Content-Type', file.type)
    for (const [name, value] of Object.entries(security)) response.headers.set(name, value)
    return response
  },
}
