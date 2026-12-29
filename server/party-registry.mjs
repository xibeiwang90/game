// Account-side authority. No public endpoint accepts a credit, player ID or score.
import { randomBytes, createHash } from 'node:crypto'
import { byId } from '../src/collection.js'
import { ApiError } from './accounts.mjs'

const wardrobe = 'parrot-shop-v1'
const laurels = 'laurel'
const shareLifetime = 24 * 60 * 60 * 1000
const token = () => randomBytes(24).toString('base64url')
const digest = (v) => createHash('sha256').update(v).digest()
const number = (n) => (Number.isSafeInteger(n) && n > 0 ? Math.min(n, 99999999) : 0)
const ids = (a) => (Array.isArray(a) ? [...new Set(a.filter((x) => byId.has(x)))] : [])
const unavailable = () => new ApiError(403, '尚未获邀或已离开这个世界')
const normalize = (s) => (typeof s === 'string' ? s.normalize('NFKC').trim() : '')

function shop(data) {
  let raw
  try {
    raw = JSON.parse(data[wardrobe])
  } catch {}
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) raw = {}
  raw.coins = number(raw.coins)
  raw.owned = ids(raw.owned)
  raw.spent =
    raw.earned === undefined ? raw.owned.reduce((n, id) => n + byId.get(id).price, 0) : number(raw.spent)
  raw.earned = raw.coins + raw.spent
  return raw
}

// Solo progression still comes from the versioned single-player save. Once
// a player has earned multiplayer points, a snapshot is never allowed to
// overwrite the wallet. Apply solo progress and purchases to the latest
// server balance instead. A concurrent room credit does not invalidate a save.
function mergeShop(before, incoming, earned, clientEarned) {
  const previous = shop(before)
  const next = shop(incoming)
  const additions = next.owned.filter((id) => !previous.owned.includes(id))
  if (additions.includes(laurels)) throw new ApiError(400, '冠军饰品只能由比赛解锁')
  const cost = additions.reduce((n, id) => n + byId.get(id).price, 0)
  const seen = Math.min(earned, number(clientEarned))
  const gain = Math.max(0, next.earned - seen - (previous.earned - earned))
  const solo = Math.max(0, number(next.seeds) - number(previous.seeds))
  const priorBonus = new Map(
    (Array.isArray(previous.history) ? previous.history : []).map((r) => [r?.num, number(r?.bonus)]),
  )
  const bonus = (Array.isArray(next.history) ? next.history : []).reduce(
    (total, row) => total + Math.max(0, number(row?.bonus) - (priorBonus.get(row?.num) || 0)),
    0,
  )
  const available = number(previous.coins + Math.min(gain, solo + bonus))
  if (cost > available) throw new ApiError(409, '衣橱积分已更新，请刷新后再试')
  const merged = {
    ...previous,
    ...next,
    owned: [...previous.owned, ...additions],
    spent: previous.spent + cost,
    coins: available - cost,
    earned: available + previous.spent,
    seeds: Math.max(number(previous.seeds), number(next.seeds)),
  }
  incoming[wardrobe] = JSON.stringify(merged)
}

export function createRegistry(db, transaction) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS party_worlds (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, owner INTEGER NOT NULL, created INTEGER NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS party_members (
      world TEXT NOT NULL, player INTEGER NOT NULL, joined INTEGER NOT NULL,
      PRIMARY KEY(world, player)
    ) STRICT;
    CREATE INDEX IF NOT EXISTS party_player ON party_members(player);
    CREATE TABLE IF NOT EXISTS party_shares (
      world TEXT PRIMARY KEY, code TEXT UNIQUE NOT NULL, expires INTEGER NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS party_tickets (
      digest BLOB PRIMARY KEY, world TEXT NOT NULL, player INTEGER NOT NULL,
      session TEXT NOT NULL, expires INTEGER NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS party_ticket_expiry ON party_tickets(expires);
    CREATE TABLE IF NOT EXISTS party_connections (
      player INTEGER PRIMARY KEY, world TEXT NOT NULL, session TEXT NOT NULL, stamp TEXT NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS party_awards (
      world TEXT NOT NULL, event TEXT NOT NULL, player INTEGER NOT NULL,
      PRIMARY KEY(world,event,player)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS party_wallets (
      player INTEGER PRIMARY KEY, earned INTEGER NOT NULL, champion INTEGER NOT NULL
    ) STRICT;
  `)
  const get = (q, ...args) => db.prepare(q).get(...args)
  const all = (q, ...args) => db.prepare(q).all(...args)
  const run = (q, ...args) => db.prepare(q).run(...args)
  const wallet = (player) => {
    const row = get('SELECT earned,champion FROM party_wallets WHERE player=?', player)
    return row ? { partyEarned: row.earned, prize: row.champion ? laurels : null } : {}
  }
  function list(player, now) {
    // A share can grant membership. Only the owner can recover it on a later visit.
    const worlds = all(
      `SELECT w.id,w.name,owner.name AS owner,m.joined,s.code,s.expires FROM party_members m
      JOIN party_worlds w ON w.id=m.world JOIN players owner ON owner.id=w.owner
      LEFT JOIN party_shares s ON w.owner=m.player AND s.world=w.id AND s.expires>?
      WHERE m.player=? ORDER BY m.joined,w.created DESC`,
      now,
      player,
    )
    return worlds.map(({ id, name, owner, joined, code, expires }) => {
      const members = [],
        invites = []
      if (joined)
        for (const other of all(
          `SELECT p.name,m.joined FROM party_members m
        JOIN players p ON p.id=m.player WHERE m.world=? ORDER BY p.name`,
          id,
        )) {
          ;(other.joined ? members : invites).push(other.name)
        }
      const world = { id, name, owner, members, invites, invited: !joined }
      if (code) world.share = { code, expires }
      return world
    })
  }
  function shareWorld(world, now, rotate = false) {
    if (!rotate) {
      const active = get('SELECT code,expires FROM party_shares WHERE world=? AND expires>?', world, now)
      if (active) return { code: active.code, expires: active.expires }
    }
    const code = token()
    const expires = now + shareLifetime
    run(
      `INSERT INTO party_shares(world,code,expires) VALUES(?,?,?)
      ON CONFLICT(world) DO UPDATE SET code=excluded.code,expires=excluded.expires`,
      world,
      code,
      expires,
    )
    return { code, expires }
  }
  // Named invitations reserve seats. The reusable link does not. Check limits
  // and insert in the same transaction so simultaneous joins cannot overbook.
  function addMember(world, player, joined) {
    if (get('SELECT count(*) n FROM party_members WHERE world=?', world).n >= 4)
      throw new ApiError(409, '世界已满，含邀请最多 4 人')
    if (get('SELECT count(*) n FROM party_members WHERE player=?', player).n >= 80)
      throw new ApiError(
        409,
        joined ? '已加入或受邀的世界过多，请先退出其他世界' : '对方收到的邀请太多，请稍后再试',
      )
    run('INSERT INTO party_members VALUES(?,?,?)', world, player, joined)
  }
  const current = (session) =>
    get(
      'SELECT world,stamp,p.name AS user FROM party_connections c JOIN players p ON p.id=c.player WHERE c.session=?',
      session,
    )

  function action(player, session, body) {
    return transaction(() => {
      let world = typeof body.world === 'string' ? body.world : ''
      const what = body.action,
        reply = {},
        now = Date.now()
      let kick
      if (what === 'create') {
        const name = normalize(body.name)
        if (!name || [...name].length > 24 || /[\x00-\x1f\x7f]/u.test(name))
          throw new ApiError(400, '世界名为 1–24 个字符')
        if (get('SELECT count(*) n FROM party_worlds WHERE owner=?', player).n >= 12)
          throw new ApiError(409, '已创建 12 个世界，请使用已有世界')
        world = randomBytes(12).toString('hex')
        run('INSERT INTO party_worlds VALUES(?,?,?,?)', world, name, player, now)
        run('INSERT INTO party_members VALUES(?,?,1)', world, player)
        reply.world = world
        reply.share = shareWorld(world, now)
      } else if (what === 'redeem') {
        if (typeof body.code !== 'string' || !/^[a-zA-Z0-9_-]{32}$/.test(body.code))
          throw new ApiError(400, '邀请链接有误，请向房主索取新链接')
        const link = get('SELECT world FROM party_shares WHERE code=? AND expires>?', body.code, now)
        if (!link) throw new ApiError(410, '邀请链接已失效，请向房主索取新链接')
        world = link.world
        const member = get('SELECT joined FROM party_members WHERE world=? AND player=?', world, player)
        if (!member) addMember(world, player, 1)
        else if (!member.joined)
          run('UPDATE party_members SET joined=1 WHERE world=? AND player=?', world, player)
        reply.joined = world
      } else if (what !== 'list') {
        const mine = get(
          `SELECT joined,owner FROM party_members m JOIN party_worlds w ON m.world=w.id
          WHERE m.player=? AND m.world=?`,
          player,
          world,
        )
        if (!mine || (!mine.joined && !['accept', 'leave'].includes(what))) throw unavailable()
        if (['share', 'rotate', 'unshare'].includes(what)) {
          if (player !== mine.owner) throw new ApiError(403, '仅房主可管理邀请链接')
          if (what === 'unshare') run('DELETE FROM party_shares WHERE world=?', world)
          else reply.share = shareWorld(world, now, what === 'rotate')
        } else if (what === 'accept') {
          run('UPDATE party_members SET joined=1 WHERE world=? AND player=?', world, player)
        } else if (what === 'ticket') {
          const ticket = token()
          run('DELETE FROM party_tickets WHERE expires<=? OR session=?', now, session)
          run(
            'INSERT INTO party_tickets VALUES(?,?,?,?,?)',
            digest(ticket),
            world,
            player,
            session,
            now + 30000,
          )
          reply.ticket = ticket
        } else if (['invite', 'remove', 'leave'].includes(what)) {
          if (what !== 'leave' && player !== mine.owner) throw new ApiError(403, '仅房主可管理成员')
          const other =
            what === 'leave'
              ? get('SELECT id,name FROM players WHERE id=?', player)
              : get('SELECT id,name FROM players WHERE name_key=?', normalize(body.user).toLowerCase())
          if (!other) throw new ApiError(404, '找不到这个游戏账号')
          if (other.id === mine.owner) throw new ApiError(400, '房主不能邀请或移除自己')
          if (what === 'invite') {
            if (get('SELECT 1 FROM party_members WHERE world=? AND player=?', world, other.id))
              throw new ApiError(409, '该好友已加入或已受邀')
            addMember(world, other.id, 0)
          } else {
            if (!get('SELECT 1 FROM party_members WHERE world=? AND player=?', world, other.id))
              throw unavailable()
            run('DELETE FROM party_tickets WHERE world=? AND player=?', world, other.id)
            run('DELETE FROM party_members WHERE world=? AND player=?', world, other.id)
            run('DELETE FROM party_connections WHERE world=? AND player=?', world, other.id)
            if (what === 'remove') run('DELETE FROM party_shares WHERE world=?', world)
            kick = { world, user: other.name, permanent: true }
          }
        } else throw new ApiError(400, '无效的世界操作')
      }
      return {
        reply: { worlds: list(player, now), partyEarned: 0, prize: null, ...wallet(player), ...reply },
        kick,
      }
    })
  }

  function redeem(world, ticket, sessionDigest) {
    return transaction(() => {
      const now = Date.now()
      if (!/^[a-f0-9]{24}$/.test(world) || !/^[a-zA-Z0-9_-]{32}$/.test(ticket)) return null
      const row = get(
        `SELECT p.name AS user,p.id AS player,p.data,s.tag AS session,s.expires
        FROM party_tickets t JOIN sessions s ON s.tag=t.session AND s.player=t.player
        JOIN players p ON p.id=t.player
        JOIN party_members m ON m.player=t.player AND m.world=t.world
        WHERE t.digest=? AND t.world=? AND s.digest=? AND t.expires>? AND s.expires>? AND m.joined=1`,
        digest(ticket),
        world,
        sessionDigest,
        now,
        now,
      )
      if (!row) return null
      run('DELETE FROM party_tickets WHERE digest=?', digest(ticket))
      const kick = get('SELECT world,stamp FROM party_connections WHERE player=?', row.player)
      const stamp = token()
      run('INSERT OR REPLACE INTO party_connections VALUES(?,?,?,?)', row.player, world, row.session, stamp)
      const owned = shop(JSON.parse(row.data)).owned
      return {
        identity: { user: row.user, stamp, expires: row.expires, owned },
        kick: kick && kick.world !== world ? { ...kick, user: row.user } : undefined,
      }
    })
  }

  function credit(world, batch) {
    // The room keeps an outbox until this transaction is acknowledged. Replays
    // after process restarts and dropped connections therefore cannot pay twice.
    return transaction(() => {
      const updated = new Set()
      for (const { user, id, amount, champion } of batch) {
        if (!Number.isInteger(amount) || amount < 1 || amount > 100 || !id || id.length > 160)
          throw new Error('Invalid room reward')
        const player = get('SELECT id,data FROM players WHERE name=?', user)
        if (!player) continue
        updated.add(player.id)
        if (
          !get(
            `INSERT INTO party_awards(world,event,player) VALUES(?,?,?)
          ON CONFLICT DO NOTHING RETURNING player`,
            world,
            id,
            player.id,
          )
        )
          continue
        run(
          `INSERT INTO party_wallets VALUES(?,?,?) ON CONFLICT(player) DO UPDATE SET
          earned=earned+excluded.earned, champion=max(champion,excluded.champion)`,
          player.id,
          amount,
          champion ? 1 : 0,
        )
        const data = JSON.parse(player.data)
        const purse = shop(data)
        purse.coins = number(purse.coins + amount)
        purse.earned = purse.coins + purse.spent
        if (champion && !purse.owned.includes(laurels)) purse.owned.push(laurels)
        data[wardrobe] = JSON.stringify(purse)
        run('UPDATE players SET data=? WHERE id=?', JSON.stringify(data), player.id)
      }
      return Array.from(updated, (id) => ({
        user: get('SELECT name FROM players WHERE id=?', id).name,
        ...wallet(id),
      }))
    })
  }
  function guardPrize(data) {
    if (shop(data).owned.includes(laurels)) throw new ApiError(400, '冠军饰品只能由比赛解锁')
  }
  return { action, redeem, credit, current, wallet, mergeShop, guardPrize }
}
