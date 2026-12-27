import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { existsSync, mkdirSync, realpathSync } from 'node:fs'
import { homedir } from 'node:os'
import { isAbsolute, join, relative, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { promisify } from 'node:util'

const derive = promisify(scrypt)
const cost = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }
const ttl = 14 * 24 * 60 * 60
const hash = (token) => createHash('sha256').update(token).digest()
const dictionary = (data) => data && typeof data === 'object' && !Array.isArray(data)

export class ApiError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

function credentials(body) {
  const name = typeof body.name === 'string' ? body.name.normalize('NFKC').trim() : ''
  if (!/^[\p{L}\p{N}_-]{2,20}$/u.test(name))
    throw new ApiError(400, '账号名限 2–20 个字母、汉字、数字、下划线或短横线')
  const { password } = body
  if (
    typeof password !== 'string' ||
    !password.trim() ||
    !password.isWellFormed() ||
    [...password].length < 8 ||
    [...password].length > 128
  )
    throw new ApiError(400, '密码需为 8–128 个字符，不能全是空白')
  return { name, key: name.toLowerCase(), password }
}

function validateSave({ data, version }) {
  if (!Number.isSafeInteger(version) || version < 0 || !dictionary(data))
    throw new ApiError(400, '存档格式不正确')
  const keys = Object.keys(data)
  if (keys.length > 256) throw new ApiError(400, '存档项目过多')
  for (const key of keys) {
    if (
      !key ||
      [...key].length > 128 ||
      /[\x00-\x1f]/u.test(key) ||
      ['__proto__', 'prototype', 'constructor'].includes(key) ||
      typeof data[key] !== 'string'
    )
      throw new ApiError(400, '存档项目格式不正确')
  }
}

async function readJSON(req, limit) {
  const type = req.headers['content-type']?.split(';')[0].trim().toLowerCase()
  if (type !== 'application/json') throw new ApiError(415, '请使用 JSON 格式')
  const oversized = () => new ApiError(413, '请求内容过大')
  if (Number(req.headers['content-length']) > limit) throw oversized()
  const parts = []
  let size = 0
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length
    if (size > limit) throw oversized()
    parts.push(chunk)
  }
  try {
    const value = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(parts)))
    if (dictionary(value)) return value
  } catch {}
  throw new ApiError(400, '请求格式不正确')
}

// One service process, so cap total work as well as failed attempts per account.
function authLimiter() {
  const attempts = []
  let pending = 0
  return async (key, callback) => {
    const now = Date.now()
    while (attempts.length && attempts[0].time <= now - 60000) attempts.shift()
    if (pending >= 2 || attempts.length >= 30 || attempts.filter((a) => a.key === key).length >= 8)
      throw new ApiError(429, '尝试次数过多，请稍后再试')
    const attempt = { key, time: now }
    attempts.push(attempt)
    pending++
    try {
      const result = await callback()
      for (const a of attempts) if (a.key === key) a.key = null
      return result
    } finally {
      pending--
    }
  }
}

export function createAccounts(origin) {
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
  db.exec(`
    PRAGMA busy_timeout = 3000;
    CREATE TABLE IF NOT EXISTS players (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      name_key TEXT UNIQUE NOT NULL,
      salt BLOB NOT NULL,
      verifier BLOB NOT NULL,
      data TEXT NOT NULL DEFAULT '{}',
      version INTEGER NOT NULL DEFAULT 0
    ) STRICT;
    CREATE TABLE IF NOT EXISTS sessions (
      digest BLOB PRIMARY KEY,
      player INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
      tag TEXT NOT NULL,
      expires INTEGER NOT NULL
    ) STRICT;
  `)
  const player = db.prepare('SELECT id, salt, verifier FROM players WHERE name_key = ?')
  const insert = db.prepare(`INSERT INTO players(name, name_key, salt, verifier)
    VALUES (?, ?, ?, ?) ON CONFLICT(name_key) DO NOTHING RETURNING id`)
  const revoke = db.prepare('DELETE FROM sessions WHERE digest = ? OR expires <= ?')
  const issue = db.prepare('INSERT INTO sessions(digest, player, tag, expires) VALUES (?, ?, ?, ?)')
  const lookup = db.prepare(`SELECT name, data, version, tag FROM sessions
    JOIN players ON players.id = sessions.player WHERE digest = ? AND expires > ?`)
  // Check both the browser's cookie and the originating tab's tag at commit time.
  // A late save cannot follow an account switch, even if both versions are zero.
  const update = db.prepare(`UPDATE players SET data = ?, version = version + 1
    WHERE version = ? AND id = (
      SELECT player FROM sessions WHERE digest = ? AND tag = ? AND expires > ?
    ) RETURNING version`)
  const limited = authLimiter()
  const noMatch = randomBytes(16)

  function current(digest) {
    const row = lookup.get(digest, Date.now())
    return row
      ? { user: row.name, version: row.version, data: JSON.parse(row.data), session: row.tag }
      : { user: null }
  }

  async function handle(req, res, path) {
    const cookie = origin ? '__Host-parrot_session' : 'parrot_session_' + req.socket.localPort
    const pair = req.headers.cookie
      ?.split(';')
      .map((c) => c.trim())
      .find((c) => c.startsWith(cookie + '='))
    const digest = hash(pair?.slice(cookie.length + 1) || '')
    const tag = req.headers['x-parrot-session']
    const setCookie = (token, seconds) =>
      res.setHeader(
        'Set-Cookie',
        cookie +
          '=' +
          token +
          (origin ? '; Path=/; Secure' : '; Path=/api') +
          '; HttpOnly; SameSite=Strict; Max-Age=' +
          seconds,
      )
    const expected = origin || 'http://' + req.headers.host
    const source = req.headers['sec-fetch-site']
    if (
      origin &&
      ((req.headers.origin !== undefined && req.headers.origin !== expected) ||
        (source !== undefined && source !== 'same-origin') ||
        (req.method === 'GET' &&
          !req.headers.origin &&
          source !== 'same-origin' &&
          req.headers['x-parrot-client'] !== 'game'))
    )
      throw new ApiError(403, '请从本站游戏页面操作')
    if (path === '/api/me' && req.method === 'GET') return current(digest)
    if (!['/api/register', '/api/login', '/api/logout', '/api/save', '/api/me'].includes(path))
      throw new ApiError(404, '没有这个接口')
    if (path === '/api/me' || req.method !== (path === '/api/save' ? 'PUT' : 'POST'))
      throw new ApiError(405, '请求方式不正确')
    if (req.headers.origin !== expected || (source && source !== 'same-origin'))
      throw new ApiError(403, origin ? '请从本站游戏页面操作' : '请从本机游戏页面操作')
    const body = await readJSON(req, path === '/api/save' ? 512 * 1024 : 4096)
    const switched = () => new ApiError(409, '登录状态已变化，请刷新页面')
    if (path === '/api/logout') {
      if (tag !== undefined && tag !== current(digest).session) throw switched()
      revoke.run(digest, Date.now())
      setCookie('', 0)
      return { user: null }
    }
    if (path === '/api/save') {
      const identity = current(digest)
      if (!identity.user) throw new ApiError(401, '请先登录')
      if (tag !== identity.session) throw switched()
      validateSave(body)
      const changed = update.get(JSON.stringify(body.data), body.version, digest, tag, Date.now())
      if (!changed) throw new ApiError(409, '存档已更新，请刷新后再试')
      return { version: changed.version }
    }

    const { name, key, password } = credentials(body)
    return limited(key, async () => {
      const register = path === '/api/register'
      const found = register ? null : player.get(key)
      const salt = register ? randomBytes(16) : found?.salt || noMatch
      const verifier = await derive(password, salt, 32, cost)
      if (!register && (!found || !timingSafeEqual(verifier, found.verifier)))
        throw new ApiError(401, '账号名或密码不正确')
      const token = randomBytes(32).toString('base64url')
      const next = hash(token)
      db.exec('BEGIN IMMEDIATE')
      try {
        const row = register ? insert.get(name, key, salt, verifier) : found
        if (!row) throw new ApiError(409, '这个账号名已被使用')
        const now = Date.now()
        revoke.run(digest, now)
        issue.run(next, row.id, randomBytes(16).toString('hex'), now + ttl * 1000)
        db.exec('COMMIT')
      } catch (error) {
        db.exec('ROLLBACK')
        throw error
      }
      setCookie(token, ttl)
      return current(next)
    })
  }
  return { handle, close: () => db.close() }
}
