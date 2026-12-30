import { createServer } from 'node:http'
import { createReadStream, existsSync, mkdirSync, realpathSync } from 'node:fs'
import { once } from 'node:events'
import { isIP } from 'node:net'
import { pathToFileURL } from 'node:url'
import { homedir } from 'node:os'
import { isAbsolute, join, relative, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { ApiError, createAccounts, serviceId } from './server/accounts.mjs'
import { nodeParty } from './server/party-node.mjs'
import { lanPolicy, lanNetworks } from './server/lan-policy.mjs'
import { gameAsset } from './server/game-assets.mjs'

export { serviceId }
export { lanNetworks }

function openAccounts(origin, lan) {
  const localDir = join(homedir(), '.parrot-run')
  const configured = process.env.PARROT_DATA_DIR
  const fail = () => {
    throw new Error('网页版需要单独的 PARROT_DATA_DIR 绝对路径，不能使用本机存档目录')
  }
  if (origin && (!configured || !isAbsolute(configured) || !relative(localDir, resolve(configured)))) fail()
  // LAN sessions never inherit PARROT_DATA_DIR or use a regular profile database.
  const directory = lan ? join(homedir(), '.parrot-run-lan') : configured || localDir
  mkdirSync(directory, { recursive: true, mode: 0o700 })
  if (
    lan &&
    (existsSync(join(directory, 'profiles.sqlite')) || existsSync(join(directory, 'site-profiles.sqlite')))
  )
    throw new Error('局域网试玩需要独立数据目录')
  if (!lan && existsSync(join(directory, 'lan-trial.sqlite')))
    throw new Error('该 PARROT_DATA_DIR 只允许局域网试玩使用')
  if (!origin && existsSync(join(directory, 'site-profiles.sqlite')))
    throw new Error('该 PARROT_DATA_DIR 为网站档案目录，请使用单独的本机目录')
  if (
    origin &&
    (existsSync(join(directory, 'profiles.sqlite')) ||
      (existsSync(localDir) && !relative(realpathSync(localDir), realpathSync(directory))))
  )
    fail()
  const db = new DatabaseSync(
    join(directory, lan ? 'lan-trial.sqlite' : origin ? 'site-profiles.sqlite' : 'profiles.sqlite'),
  )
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
  const party = nodeParty(db)
  return { handle: createAccounts(origin, db, transaction, party.kick), party, close: () => db.close() }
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
async function start(port, lan) {
  const site = publicSite(process.env.PARROT_PUBLIC_ORIGIN)
  if (site && lan) throw new Error('请勿在网站代理配置下使用局域网试玩')
  const accounts = openAccounts(site?.origin, lan)
  function allowed(req) {
    if (lan) return lan.allowed(req)
    const suffix = req.socket.localPort === 80 ? '' : ':' + req.socket.localPort
    // Only the TLS proxy may supply the public Host and scheme. Never derive an
    // allowed origin from forwarded headers. The default service stays local.
    return site
      ? req.headers.host === site.host && req.headers['x-forwarded-proto'] === 'https'
      : ['127.0.0.1' + suffix, 'localhost' + suffix].includes(req.headers.host)
  }
  const server = createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
    res.setHeader('X-Frame-Options', 'DENY')
    if (!allowed(req)) {
      req.resume()
      res.writeHead(403, { 'Content-Type': 'application/json;charset=utf-8' })
      res.end(
        JSON.stringify({
          error: site
            ? '请使用本站 HTTPS 游戏地址'
            : lan
              ? '请使用同一局域网的试玩地址'
              : '请使用本机游戏地址',
        }),
      )
      return
    }
    const path = req.url.split('?')[0]
    if (lan) {
      res.setHeader('X-Parrot-LAN', '1')
      res.setHeader('X-Parrot-Origin', lan.origin)
      if (!(await lan.enter(req, res, path))) return
    }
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
    const asset = gameAsset(path, req.method)
    if (!asset) {
      res.writeHead(404)
      res.end()
      return
    }
    res.setHeader('Content-Type', asset.type)
    const stream = createReadStream(new URL(asset.name, import.meta.url))
    stream.once('error', () => {
      if (res.headersSent) res.destroy()
      else res.writeHead(404).end()
    })
    res.once('close', () => stream.destroy())
    stream.pipe(res)
  })
  accounts.party.attach(
    server,
    accounts.handle,
    (req) => allowed(req) && (!lan || lan.authorized(req)),
    site?.origin || lan?.origin,
  )
  const closeServer = server.close.bind(server)
  server.close = (callback) => {
    // HTTP shutdown does not close upgraded WebSockets on its own.
    accounts.party.stop()
    return closeServer(callback)
  }
  try {
    server.listen(port, lan?.address || '127.0.0.1')
    await once(server, 'listening')
  } catch (error) {
    accounts.close()
    throw error
  }
  server.on('close', accounts.close)
  return server
}

export function listen(port) {
  return start(port, null)
}

// This entry point is called only by the separate, interactive LAN launcher.
export async function listenLan(address, port) {
  const network = lanNetworks().find((row) => row.address === address)
  if (!network) throw new Error('只允许选择本机网卡的私有 IPv4 地址')
  const gate = lanPolicy(network, port)
  const server = await start(port, gate)
  return { server, code: gate.code, origin: gate.origin }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const server = await listen(Number(process.env.PORT || 4173))
  console.log('http://127.0.0.1:' + server.address().port)
}
