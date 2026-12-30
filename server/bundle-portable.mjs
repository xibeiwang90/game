// Build a portable Windows folder without npm, user profiles or build caches.
import { build } from 'esbuild'
import { copyFile, mkdir } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gameAssets } from './game-assets.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const output = resolve(root, '.tools', 'forest-portable')
const bundle = [
  '启动冒险.cmd',
  '局域网试玩.cmd',
  '开始游戏.txt',
  ...gameAssets.keys(),
  'server/launch.mjs',
  'server/lan.mjs',
  'runtime/node.exe',
  'runtime/LICENSE',
]
for (const name of bundle) {
  const dest = join(output, name)
  await mkdir(dirname(dest), { recursive: true })
  await copyFile(join(root, name), dest)
}
await copyFile(join(root, 'node_modules/ws/LICENSE'), join(output, 'runtime/ws-LICENSE'))
await build({
  absWorkingDir: root,
  entryPoints: ['serve.mjs'],
  outfile: join(output, 'serve.mjs'),
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  banner: {
    js: "import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);",
  },
  define: { 'process.env.WS_NO_BUFFER_UTIL': '"1"', 'process.env.WS_NO_UTF_8_VALIDATE': '"1"' },
  external: ['bufferutil', 'utf-8-validate'],
})
console.log('Built Windows portable folder · ' + output)
