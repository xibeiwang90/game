import { DurableObject } from 'cloudflare:workers'
import { ApiError, createAccounts, serviceId } from './accounts.mjs'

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
        run: (...args) => sql.exec(query, ...args),
      }
    },
  }
}

export class ParrotAccounts extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    this.handle = createAccounts(env.PARROT_PUBLIC_ORIGIN, database(ctx.storage.sql), (fn) =>
      ctx.storage.transactionSync(fn),
    )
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

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    const origin = env.PARROT_PUBLIC_ORIGIN
    if (url.origin !== origin) {
      if (url.protocol === 'http:' && 'https://' + url.host === origin && ['GET', 'HEAD'].includes(request.method))
        return Response.redirect(origin + url.pathname + url.search, 308)
      return new Response(null, { status: 403 })
    }
    // One SQLite database and one login limiter per site, shared across regions.
    if (url.pathname.startsWith('/api/'))
      return env.ACCOUNTS.getByName(origin).fetch(request)
    if (!['GET', 'HEAD'].includes(request.method) || !['/', '/index.html'].includes(url.pathname))
      return new Response(null, { status: 404 })
    const asset = await env.ASSETS.fetch(request)
    const response = new Response(asset.body, asset)
    for (const [name, value] of Object.entries(security)) response.headers.set(name, value)
    return response
  },
}
