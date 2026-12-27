// The project root also contains portable builds, tools and source files.
// Publish only the self-contained browser game.
import { copyFile, mkdir, readdir } from 'node:fs/promises'

const assets = new URL('../.wrangler/game-assets/', import.meta.url)
await mkdir(assets, { recursive: true })
if ((await readdir(assets)).some((name) => name !== 'index.html'))
  throw new Error('Unexpected files in the Worker assets directory')
await copyFile(new URL('../index.html', import.meta.url), new URL('index.html', assets))
