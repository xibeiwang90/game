import { createServer } from 'node:http'
import { createReadStream, existsSync, mkdirSync, realpathSync } from 'node:fs'
import { once } from 'node:events'
import { isIP } from 'node:net'
import { pathToFileURL } from 'node:url'
import { homedir } from 'node:os'
import { isAbsolute, join, relative, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { ApiError, createAccounts, serviceId } from './server/accounts.mjs'

export { serviceId }

function openAccounts(origin) {
  const localDir = join(homedir(), '.parrot-run')
  const configured = process.env.PARROT_DATA_DIR
  const fail = () => {
    throw new Error('网页版需要单独的 PARROT_DATA_DIR 绝对路径，不能使用本机存档目录')
  }
  if (origin && (!configured || !isAbsolute(configured) || !relative(localDir, resolve(configured)))) fail()
  const directory = configured || localDir
  mkdirSync(directory, { recursive: true, mode: 0o700 })
  if (!origin && existsSync(join(directory, 'site-profiles.sqlite')))
    throw new Error('该 PARROT_DATA_DIR 为网站档案目录，请使用单独的本机目录')
  if (
    origin &&
    (existsSync(join(directory, 'profiles.sqlite')) ||
      (existsSync(localDir) && !relative(realpathSync(localDir), realpathSync(directory))))
  )
    fail()
  const db = new DatabaseSync(join(directory, origin ? 'site-profiles.sqlite' : 'profiles.sqlite'))
  if (origin) {
    // Prevent a misconfigured second site from opening a different site's accounts.
    db.exec('CREATE TABLE IF NOT EXISTS website(id INTEGER PRIMARY KEY, origin TEXT NOT NULL) STRICT')
    db.prepare('INSERT OR IGNORE INTO website(id, origin) VALUES(1, ?)').run(origin)
    if (db.prepare('SELECT origin FROM website WHERE id = 1').get().origin !== origin) {
      db.close()
      throw new Error('PARROT_DATA_DIR 已绑定另一个站点，请检查 PARROT_PUBLIC_ORIGIN')
    }
  }
  db.exec('PRAGMA busy_timeout = 3000')
  function transaction(fn) {
    db.exec('BEGIN IMMEDIATE')
    try {
      const result = fn()
      db.exec('COMMIT')
      return result
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }
  return { handle: createAccounts(origin, db, transaction), close: () => db.close() }
}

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
const accounts = openAccounts(site?.origin)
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
