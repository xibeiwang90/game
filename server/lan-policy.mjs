import { randomBytes, randomInt } from 'node:crypto'
import { isIPv4 } from 'node:net'
import { networkInterfaces } from 'node:os'

const bits = (address) => address.split('.').reduce((n, octet) => (n << 8) | Number(octet), 0) >>> 0

// Return the minimum prefix for each private block. Reject loopback,
// link-local, carrier NAT, public, unspecified and IPv6 addresses.
function privatePrefix(address) {
  if (typeof address !== 'string' || !isIPv4(address)) return 0
  const [a, b] = address.split('.').map(Number)
  if (a === 10) return 8
  if (a === 172 && b >= 16 && b <= 31) return 12
  if (a === 192 && b === 168) return 16
  return 0
}

export function lanNetworks(interfaces = networkInterfaces()) {
  const candidates = []
  for (const [name, entries] of Object.entries(interfaces)) {
    for (const { address, family, netmask, internal } of entries || []) {
      const min = privatePrefix(address)
      if (!min || internal || family !== 'IPv4' || !isIPv4(netmask)) continue
      const mask = bits(netmask)
      const prefix = Math.clz32(~mask)
      if (prefix < min || prefix > 30 || (0xffffffff << (32 - prefix)) >>> 0 !== mask) continue
      const network = (bits(address) & mask) >>> 0
      const broadcast = (network | ~mask) >>> 0
      if (bits(address) <= network || bits(address) >= broadcast) continue
      candidates.push({ name, address, netmask })
    }
  }
  return candidates
}

function prompt(message, nonce) {
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>鹦鹉快跑 · 局域网试玩</title>
  <style>
  *{box-sizing:border-box}body{margin:0;min-height:100svh;display:grid;place-items:center;padding:22px;background:radial-gradient(circle at 80% 10%,#ddf6a9,transparent 45%),linear-gradient(155deg,#6bd5fa,#22b7a0);font:16px/1.65 system-ui,sans-serif;color:#15484e}
  main{width:min(100%,410px);background:#fffef4;border:3px solid white;border-radius:28px;padding:clamp(20px,6vw,34px);box-shadow:0 9px 0 #08898855,0 20px 58px #10576f44}
  h1{font-size:29px;margin:0}b{color:#007b70}label{display:block;font-weight:700}input,button{width:100%;font:inherit;border-radius:14px;margin-top:8px;padding:10px 0}input{border:2px solid #90d7cf;letter-spacing:.16em;font-size:24px;text-align:center}button{font-weight:800;color:#453506;background:#ffda54;border:0;border-bottom:4px solid #f6ac38;cursor:pointer}small{display:block;margin-top:22px}strong{color:#b13223}
  </style><main><b>鹦鹉快跑 · 森林联机</b><h1>加入局域网试玩</h1>
  <p>与房主连接同一个家庭 Wi-Fi，输入房主电脑启动窗口里的试玩码。</p>
  <form method="post" action="/lan-join" autocomplete="off">
  <label for="code">8 位试玩码</label>
  <input name="code" id="code" maxlength="8" minlength="8" pattern="[0-9]{8}" inputmode="numeric" autocomplete="one-time-code" required>
  <strong role="alert">${message}</strong><button>进入游戏</button></form>
  <script nonce="${nonce}">
    // The browser carries the fragment across the 303 after the LAN gate.
    if (/^#invite=[a-zA-Z0-9_-]{32}$/.test(location.hash))
      document.forms[0].action = '/lan-join' + location.hash
  </script>
  <small>仅限可信家庭网络。连接未加密，试玩档案独立保存。请使用全新的试玩账号和专用密码，勿输入网站密码。</small></main></html>`
}

export function lanPolicy(network, port) {
  const { address, netmask } = network
  if (
    !lanNetworks({ local: [{ address, netmask, family: 'IPv4' }] }).length ||
    !Number.isInteger(port) ||
    port < 1024 ||
    port > 65535
  )
    throw new Error('需要有效的私有 IPv4 网卡和本地端口')
  const mask = bits(netmask)
  const start = (bits(address) & mask) >>> 0,
    end = (start | ~mask) >>> 0
  const host = address + ':' + port
  const origin = 'http://' + host
  const code = String(randomInt(100000000)).padStart(8, '0')
  const pass = 'parrot_trial_' + port + '=' + randomBytes(24).toString('base64url')
  let tries = []
  function allowed(req) {
    const ip = req.socket.remoteAddress
    return (
      req.socket.localAddress === address &&
      req.socket.localPort === port &&
      req.headers.host === host &&
      !('forwarded' in req.headers) &&
      !Object.keys(req.headers).some((k) => k.startsWith('x-forwarded-')) &&
      privatePrefix(ip) > 0 &&
      bits(ip) > start &&
      bits(ip) < end
    )
  }
  function authorized(req) {
    return req.headers.cookie?.split(';').some((p) => p.trim() === pass) === true
  }
  async function enter(req, res, path) {
    const deny = () => {
      req.resume()
      res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' })
      res.end(JSON.stringify({ error: '请从房主提供的局域网地址重新输入试玩码' }))
    }
    const source = req.headers['sec-fetch-site']
    if (
      (req.headers.origin && req.headers.origin !== origin) ||
      (source && source !== 'same-origin' && source !== 'none')
    )
      return deny()
    if (authorized(req) && path !== '/lan-join') {
      if (path.startsWith('/api/') && req.method === 'GET' && req.headers['x-parrot-client'] !== 'game')
        return deny()
      return true
    }
    const nonce = randomBytes(18).toString('base64')
    res.setHeader(
      'Content-Security-Policy',
      `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'`,
    )
    function show(status, message = '') {
      res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8' })
      res.end(prompt(message, nonce))
    }
    if ((path === '/' || path === '/index.html') && ['GET', 'HEAD'].includes(req.method)) return show(200)
    const length = Number(req.headers['content-length'])
    if (
      path !== '/lan-join' ||
      req.method !== 'POST' ||
      req.headers.origin !== origin ||
      req.headers['content-type']?.split(';')[0] !== 'application/x-www-form-urlencoded' ||
      !Number.isSafeInteger(length) ||
      length < 1 ||
      length > 96
    )
      return deny()
    let body = ''
    try {
      for await (const piece of req) body += piece.toString('utf8')
    } catch {
      return
    }
    const now = Date.now()
    tries = tries.filter((t) => t > now - 60000)
    if (tries.length >= 30) return show(429, '尝试次数较多，请稍等一分钟。')
    if (new URLSearchParams(body).get('code') !== code) {
      tries.push(now)
      return show(403, '请核对本次启动的 8 位试玩码。')
    }
    res.writeHead(303, {
      Location: '/?panel=friends',
      'Set-Cookie': pass + '; Path=/; HttpOnly; SameSite=Strict',
    })
    res.end()
  }
  return { code, origin, address, allowed, authorized, enter }
}
