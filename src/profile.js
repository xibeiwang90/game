import { reloadInvite } from './invite-code.js'

// Guest saves use the original browser keys. No authenticated player data
// or credentials are written to localStorage. Keep writes ordered per session.
export const account = { online: false, website: false, user: null, problem: '', pending: false }
let session,
  version,
  data,
  dirty = false,
  sending,
  timer,
  conflict = false
const changed = () => window.dispatchEvent(new Event('profilechange'))
function localNetwork() {
  const [a, b] = location.hostname.split('.').map(Number)
  return (
    location.protocol === 'http:' &&
    /^\d+\.\d+\.\d+\.\d+$/.test(location.hostname) &&
    (a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168))
  )
}
const local = () => ['127.0.0.1', 'localhost'].includes(location.hostname) && location.protocol === 'http:'

async function request(path, body) {
  const headers = { 'Content-Type': 'application/json' }
  if (account.website || account.lan) headers['X-Parrot-Client'] = 'game'
  if (session) headers['X-Parrot-Session'] = session
  const controller = new AbortController()
  const stop = setTimeout(() => controller.abort(), 6500)
  try {
    const payload = JSON.stringify(body)
    const res = await fetch('/api/' + path, {
      method: body === undefined ? 'GET' : path === 'save' ? 'PUT' : 'POST',
      body: payload,
      headers,
      cache: 'no-store',
      mode: 'same-origin',
      redirect: 'error',
      signal: controller.signal,
      keepalive: path === 'save' && new TextEncoder().encode(payload).length < 64000,
    })
    // A static copy or a different app at /api/me is still a guest game.
    if (
      (account.lan && res.headers.get('X-Parrot-LAN') !== '1') ||
      ((account.website || account.lan) &&
        (res.headers.get('X-Parrot-Service') !== 'macaw-seed-run/accounts-v1' ||
          res.headers.get('X-Parrot-Origin') !== location.origin))
    ) {
      if (path === 'me') return null
      throw new Error('Unknown account service')
    }
    const reply = await res.json()
    if (!res.ok) throw Object.assign(new Error(reply.error), { status: res.status })
    return reply
  } catch (error) {
    if (error.status) throw error
    throw new Error(
      account.website ? '本站档案服务暂时不可用，请稍后重试。' : '未连接到本机档案服务，请检查启动窗口。',
    )
  } finally {
    clearTimeout(stop)
  }
}
// The account service has already merged durable room earnings on login.
// Pushes carry a running total, so retried receipts cannot add the same beans twice.
export function creditParty(reply) {
  if (!account.user || !Number.isSafeInteger(reply.partyEarned) || reply.partyEarned < account.partyEarned)
    return false
  const delta = reply.partyEarned - account.partyEarned
  const key = 'parrot-shop-v1'
  let purse
  try {
    purse = JSON.parse(data[key])
  } catch {}
  if (!purse || typeof purse !== 'object' || Array.isArray(purse)) purse = {}
  const owned = Array.isArray(purse.owned) ? purse.owned : []
  const prize = reply.prize === 'laurel' && !owned.includes('laurel')
  if (!delta && !prize) return false
  account.partyEarned = reply.partyEarned
  purse.coins = (Number(purse.coins) || 0) + delta
  if (purse.earned !== undefined || !data[key]) purse.earned = (Number(purse.earned) || 0) + delta
  if (prize) purse.owned = [...owned, 'laurel']
  data[key] = JSON.stringify(purse)
  changed()
  return true
}
export async function partyRequest(body) {
  if (!account.user) throw new Error('请先登录')
  const reply = await request('party', body)
  creditParty(reply)
  return reply
}

function accept(reply) {
  account.partyEarned = reply.partyEarned || 0
  account.online = true
  account.user = reply.user
  data = reply.data
  session = reply.session
  version = reply.version
}
export async function loadAccount() {
  account.website = location.protocol === 'https:'
  account.lan = localNetwork()
  if (!local() && !account.website && !account.lan) return
  try {
    const result = await request('me')
    if (!result) return
    accept(result)
    window.addEventListener('pagehide', flush)
    window.addEventListener('online', flush)
  } catch (e) {
    account.problem = e.message
  }
}
function update() {
  dirty = true
  account.pending = true
  clearTimeout(timer)
  timer = setTimeout(flush, 100)
  changed()
}
// Serialize full snapshots, retaining edits made while a request was in flight.
// On a stale session or revision we must never write to the new player's slot.
export async function flush() {
  clearTimeout(timer)
  if (sending) return sending
  if (!dirty || conflict) return !dirty
  sending = (async () => {
    while (dirty) {
      dirty = false
      try {
        const reply = await request('save', { version, data, partyEarned: account.partyEarned })
        version = reply.version
        account.problem = ''
      } catch (e) {
        dirty = true
        conflict = e.status === 401 || e.status === 409
        account.problem = e.message
        if (!conflict) timer = setTimeout(flush, 5000)
        changed()
        return false
      }
    }
    account.pending = false
    changed()
    return true
  })()
  try {
    return await sending
  } finally {
    sending = undefined
  }
}
function guestData() {
  const values = {}
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (
        /^(macaw-world|parrot-team|parrot-journal|parrot-treasure-v1|parrot-shop-v1|(?:parrot-(?:long-walk-v1|sky-v1|openscore|voyages|adventure|dodge-v1)|macaw-3d-explorer)-(?:1|forest|home|island|snow))$/.test(
          key,
        )
      )
        values[key] = localStorage.getItem(key)
    }
  } catch {}
  return values
}
export async function authenticate(method, name, password, copy) {
  if (!(await flush())) throw new Error(account.problem)
  if (method === 'logout') {
    await request(method, {})
  } else {
    const guest = method === 'register' && !account.user && copy ? guestData() : null
    accept(await request(method, { name, password }))
    if (guest) {
      data = guest
      update()
      if (!(await flush())) throw new Error('账号已建立，游客档案复制失败。游客记录仍保存在当前浏览器。')
    }
  }
  if (method !== 'logout' && account.inviteCode) return reloadInvite(account.inviteCode)
  const fromFriends = method !== 'logout' && account.friendLogin
  location.replace(location.pathname + (fromFriends ? '?panel=friends' : ''))
}
export const storage = {
  getItem(key) {
    if (account.user) return Object.hasOwn(data, key) ? data[key] : null
    try {
      return localStorage.getItem(key)
    } catch {
      return null
    }
  },
  setItem(key, value) {
    value = String(value)
    if (account.user) {
      if (data[key] !== value) {
        data[key] = value
        update()
      }
    } else
      try {
        localStorage.setItem(key, value)
      } catch {
        account.problem = '浏览器存储不可用，进度暂时无法保存。'
        changed()
      }
  },
  removeItem(key) {
    if (account.user) {
      if (Object.hasOwn(data, key)) {
        delete data[key]
        update()
      }
    } else
      try {
        localStorage.removeItem(key)
      } catch {}
  },
}
export function saveTeam({ variant, ...options }) {
  storage.setItem('parrot-team', JSON.stringify(options))
}
