import { createServer } from 'node:http'
import { createReadStream } from 'node:fs'
import { once } from 'node:events'
import { isIP } from 'node:net'
import { pathToFileURL } from 'node:url'
import { ApiError, createAccounts } from './server/accounts.mjs'

export const serviceId = 'macaw-seed-run/accounts-v1'
function publicSite(value) {
  if (value === undefined) return null
  const url = URL.parse(value)
  if (
    !url ||
    url.protocol !== 'https:' ||
    url.origin !== value ||
    url.port === '0' ||
    isIP(url.hostname) ||
    !url.hostname.includes('.') ||
    url.hostname.endsWith('.localhost') ||
    url.hostname.length > 253 ||
    url.hostname.split('.').some((label) => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))
  )
    throw new Error(
      'PARROT_PUBLIC_ORIGIN 应为完整的 HTTPS 站点地址，例如 https://play.example.com，不含路径或末尾斜线',
    )
  return url
}
const site = publicSite(process.env.PARROT_PUBLIC_ORIGIN)
const accounts = createAccounts(site?.origin)
const server = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
  res.setHeader('X-Frame-Options', 'DENY')
  const suffix = req.socket.localPort === 80 ? '' : ':' + req.socket.localPort
  // Only the TLS proxy may supply the public Host and scheme. Never derive an
  // allowed origin from forwarded headers. The default service stays local.
  const allowed = site
    ? req.headers.host === site.host && req.headers['x-forwarded-proto'] === 'https'
    : ['127.0.0.1' + suffix, 'localhost' + suffix].includes(req.headers.host)
  if (!allowed) {
    req.resume()
    res.writeHead(403, { 'Content-Type': 'application/json;charset=utf-8' })
    res.end(JSON.stringify({ error: site ? '请使用本站 HTTPS 游戏地址' : '请使用本机游戏地址' }))
    return
  }
  const path = req.url.split('?')[0]
  if (path.startsWith('/api/')) {
    res.setHeader('X-Parrot-Service', serviceId)
    if (site) res.setHeader('X-Parrot-Origin', site.origin)
    res.setHeader('Content-Type', 'application/json;charset=utf-8')
    try {
      const result = await accounts.handle(req, res, path)
      res.end(JSON.stringify(result))
    } catch (error) {
      req.resume()
      res.statusCode = error instanceof ApiError ? error.status : 500
      if (res.statusCode === 500) console.error('Account service error:', error.code || error.name)
      res.end(JSON.stringify({ error: error instanceof ApiError ? error.message : '账号服务暂时不可用' }))
    }
    return
  }
  if (!['GET', 'HEAD'].includes(req.method) || !['/', '/index.html'].includes(path)) {
    res.writeHead(404)
    res.end()
    return
  }
  res.setHeader('Content-Type', 'text/html;charset=utf-8')
  const stream = createReadStream(new URL('./index.html', import.meta.url))
  stream.once('error', () => {
    if (res.headersSent) res.destroy()
    else res.writeHead(404).end()
  })
  res.once('close', () => stream.destroy())
  stream.pipe(res)
})
server.on('close', accounts.close)

export async function listen(port) {
  server.listen(port, '127.0.0.1')
  await once(server, 'listening')
  return server
}

if (pathToFileURL(process.argv[1]).href === import.meta.url) {
  await listen(Number(process.env.PORT || 4173))
  console.log('http://127.0.0.1:' + server.address().port)
}
