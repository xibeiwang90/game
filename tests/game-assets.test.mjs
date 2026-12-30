import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { listen } from '../serve.mjs'
import { gameAsset, gameAssets } from '../server/game-assets.mjs'

test('Home-screen game starts on the normal menu, supports both orientations and supplies launcher icons', async (t) => {
  const folder = await mkdtemp(join(tmpdir(), 'parrot-home-screen-'))
  const { PARROT_PUBLIC_ORIGIN, PARROT_DATA_DIR } = process.env
  delete process.env.PARROT_PUBLIC_ORIGIN
  process.env.PARROT_DATA_DIR = folder
  let server
  t.after(async () => {
    if (server) await new Promise((resolve) => server.close(resolve))
    if (PARROT_DATA_DIR === undefined) delete process.env.PARROT_DATA_DIR
    else process.env.PARROT_DATA_DIR = PARROT_DATA_DIR
    if (PARROT_PUBLIC_ORIGIN !== undefined) process.env.PARROT_PUBLIC_ORIGIN = PARROT_PUBLIC_ORIGIN
    await rm(folder, { recursive: true, force: true, maxRetries: 4 })
  })
  server = await listen(0)
  const origin = 'http://127.0.0.1:' + server.address().port + '/'
  const response = await fetch(origin + 'manifest.webmanifest')
  assert.equal(response.status, 200)
  assert.match(response.headers.get('content-type'), /^application\/manifest\+json/)
  const manifest = await response.json()
  assert.equal(manifest.display, 'standalone')
  assert.equal(manifest.short_name, '鹦鹉快跑')
  assert.equal(new URL(manifest.scope, response.url).href, origin)
  assert.equal(new URL(manifest.start_url, response.url).href, origin)
  assert.equal(manifest.orientation ?? 'any', 'any')
  const icons = [...manifest.icons, { src: './icons/apple-touch-icon.png', sizes: '180x180', purpose: 'apple' }]
  assert.deepEqual(
    icons.map((icon) => icon.purpose + ':' + icon.sizes).sort(),
    ['any:192x192', 'any:512x512', 'apple:180x180', 'maskable:512x512'],
  )
  for (const icon of icons) {
    const url = new URL(icon.src, response.url)
    assert.equal(url.origin + '/', origin)
    const result = await fetch(url)
    assert.equal(result.status, 200)
    assert.equal(result.headers.get('content-type'), 'image/png')
    const png = Buffer.from(await result.arrayBuffer())
    assert.equal(png.toString('ascii', 1, 4), 'PNG')
    assert.equal(png.readUInt32BE(16) + 'x' + png.readUInt32BE(20), icon.sizes)
    assert.deepEqual(png, await readFile(new URL('../' + icon.src, import.meta.url)))
  }
  assert.equal((await fetch(origin + 'icons/secret.png')).status, 404)
  assert.equal((await fetch(origin + 'manifest.webmanifest', { method: 'POST' })).status, 404)
})

test('Serving and packaging only allow exact paths for the game, manifest and icons', () => {
  assert.equal(gameAssets.size, 6)
  assert.equal(gameAsset('/', 'GET').name, 'index.html')
  for (const name of gameAssets.keys()) {
    assert.equal(gameAsset('/' + name, 'HEAD').name, name)
    assert.equal(gameAsset('/' + name, 'POST'), undefined)
  }
  for (const path of ['/icons/', '/icons/../serve.mjs', '/package.json', '/icons/unknown.png', '//index.html'])
    assert.equal(gameAsset(path, 'GET'), undefined)
})
