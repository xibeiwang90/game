import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
import { createRegistry } from '../server/party-registry.mjs'

function fixture(t) {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  db.exec(`
    CREATE TABLE players(id INTEGER PRIMARY KEY, name TEXT, name_key TEXT);
    INSERT INTO players VALUES (1,'房主','房主'),(2,'甲','甲'),(3,'乙','乙'),(4,'丙','丙'),(5,'丁','丁');
  `)
  const registry = createRegistry(db, (fn) => {
    db.exec('BEGIN IMMEDIATE')
    try {
      const result = fn()
      db.exec('COMMIT')
      return result
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  })
  const api = (player, action, args) => registry.action(player, 'test', { action, ...args }).reply
  return { db, api }
}

test('只有房主可以查看、关闭或更换链接，链接自签发起 24 小时失效', (t) => {
  let now = Date.now()
  t.mock.method(Date, 'now', () => now)
  const { api } = fixture(t)
  const { world, share, worlds } = api(1, 'create', { name: '森林' })
  assert.match(share.code, /^[a-zA-Z0-9_-]{32}$/)
  assert.equal(share.expires, now + 86_400_000)
  assert.deepEqual(worlds[0].share, share)
  now += 1234
  assert.deepEqual(api(1, 'share', { world }).share, share)
  assert.equal(api(1, 'redeem', share).joined, world)
  for (const code of [null, [], {}, '', share.code.slice(1), ' '.repeat(32)])
    assert.throws(() => api(2, 'redeem', { code }), { status: 400 })
  assert.throws(() => api(2, 'redeem', { code: '0'.repeat(32) }), { status: 410 })
  const rotated = api(1, 'rotate', { world }).share
  assert.notEqual(rotated.code, share.code)
  assert.throws(() => api(2, 'redeem', share), { status: 410 })
  now = rotated.expires - 1
  assert.equal(api(2, 'redeem', rotated).joined, world)
  assert.equal(api(2, 'list').worlds[0].share, undefined)
  now++
  assert.throws(() => api(3, 'redeem', rotated), { status: 410 })
  assert.equal(api(1, 'list').worlds[0].share, undefined)
  const renewed = api(1, 'share', { world }).share
  assert.notEqual(renewed.code, rotated.code)
  assert.equal(api(1, 'unshare', { world }).worlds[0].share, undefined)
  assert.throws(() => api(3, 'redeem', renewed), { status: 410 })
  assert.ok(api(2, 'ticket', { world }).ticket)
  assert.notEqual(api(1, 'share', { world }).share.code, renewed.code)
})

test('链接按原世界入场，保留账号邀请席位，满员仍可重复进入，踢出使旧链接失效', (t) => {
  const { api } = fixture(t)
  const { world, share } = api(1, 'create', { name: '晨光' })
  const other = api(1, 'create', { name: '夜色' })
  api(1, 'invite', { world, user: '甲' })
  assert.equal(api(2, 'list').worlds[0].share, undefined)
  assert.equal(api(3, 'redeem', { ...share, world: other.world }).joined, world)
  assert.equal(api(4, 'redeem', share).joined, world)
  assert.throws(() => api(5, 'redeem', share), { status: 409 })
  assert.equal(api(5, 'list').worlds.length, 0)
  assert.equal(api(2, 'redeem', share).joined, world)
  const again = api(2, 'redeem', share)
  assert.equal(again.joined, world)
  assert.equal(again.worlds[0].members.length, 4)
  assert.deepEqual(again.worlds[0].invites, [])
  api(4, 'leave', { world })
  assert.equal(api(5, 'redeem', share).joined, world)
  api(1, 'remove', { world, user: '丁' })
  assert.throws(() => api(5, 'redeem', share), { status: 410 })
  assert.equal(api(5, 'redeem', other.share).joined, other.world)
})

test('旧世界可补发链接，已受邀 80 个世界的玩家不能借链接超额入场', (t) => {
  const { db, api } = fixture(t)
  db.exec(`
    INSERT INTO party_worlds VALUES('legacy','原世界',1,0);
    INSERT INTO party_members VALUES('legacy',1,1);
  `)
  assert.equal(api(1, 'list').worlds[0].share, undefined)
  const { share } = api(1, 'share', { world: 'legacy' })
  for (let i = 0; i < 80; i++) {
    db.prepare('INSERT INTO party_worlds VALUES(?,?,?,0)').run('w' + i, '森林', 3)
    db.prepare('INSERT INTO party_members VALUES(?,2,0)').run('w' + i)
  }
  assert.throws(() => api(2, 'redeem', share), { status: 409 })
  api(2, 'leave', { world: 'w0' })
  assert.equal(api(2, 'redeem', share).joined, 'legacy')
  assert.equal(api(2, 'redeem', share).worlds.length, 80)
})
