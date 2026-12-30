// The repository also contains private tools and archives. Share the exact
// public file list across the local server, Worker and both packaging paths.
export const gameAssets = new Map([
  ['index.html', 'text/html;charset=utf-8'],
  ['manifest.webmanifest', 'application/manifest+json;charset=utf-8'],
  ['icons/apple-touch-icon.png', 'image/png'],
  ['icons/icon-192.png', 'image/png'],
  ['icons/icon-512.png', 'image/png'],
  ['icons/maskable-512.png', 'image/png'],
])

export function gameAsset(path, method) {
  if (method !== 'GET' && method !== 'HEAD') return
  if (!path.startsWith('/')) return
  const name = path === '/' ? 'index.html' : path.slice(1)
  if (gameAssets.has(name)) return { name, type: gameAssets.get(name) }
}
