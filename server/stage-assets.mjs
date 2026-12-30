// The project root also contains portable builds, tools and source files.
// Publish only the game and its home-screen installation assets.
import { copyFile, mkdir, readdir } from 'node:fs/promises'
import { gameAssets } from './game-assets.mjs'

const assets = new URL('../.wrangler/game-assets/', import.meta.url)
await mkdir(assets, { recursive: true })
for (const folder of ['', 'icons/']) {
  const dir = new URL(folder, assets)
  await mkdir(dir, { recursive: true })
  for (const item of await readdir(dir, { withFileTypes: true })) {
    if (!folder && item.isDirectory() && item.name === 'icons') continue
    if (!item.isFile() || !gameAssets.has(folder + item.name))
      throw new Error('Unexpected files in the Worker assets directory')
  }
}
for (const name of gameAssets.keys())
  await copyFile(new URL('../' + name, import.meta.url), new URL(name, assets))
