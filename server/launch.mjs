import { execFile } from 'node:child_process'
import { access } from 'node:fs/promises'
import { join } from 'node:path'
import { listen, serviceId } from '../serve.mjs'

const local = (port) => 'http://127.0.0.1:' + port + '/'

async function isOurGame(port) {
  try {
    const response = await fetch(local(port) + 'api/me', {
      redirect: 'error',
      signal: AbortSignal.timeout(1200),
    })
    await response.body?.cancel()
    return response.ok && response.headers.get('x-parrot-service') === serviceId
  } catch {
    return false
  }
}

async function findGame() {
  const first = Number(process.env.PORT || 4173)
  if (!Number.isInteger(first) || first < 1 || first > 65535) throw new Error('Invalid PORT')
  for (let port = first; port < first + 10 && port <= 65535; port++) {
    try {
      const server = await listen(port)
      return { port, server }
    } catch (error) {
      if (!['EADDRINUSE', 'EACCES'].includes(error.code)) throw error
      if (await isOurGame(port)) return { port }
      console.log('Port %d is busy. Trying another local port...', port)
    }
  }
  throw new Error('No free local port found. Set PORT and try again.')
}

async function run() {
  await access(new URL('../index.html', import.meta.url))
  const { port, server } = await findGame()
  const url = local(port)
  console.log(server ? 'Game running at ' + url : 'Game already running at ' + url)
  if (server) {
    // Keep the HTTP server in this process so closing the window also stops it.
    console.log('Keep this window open while playing. Press Enter to stop the game server.')
    const stop = () => {
      process.stdin.destroy()
      server.close()
    }
    process.stdin.once('data', stop)
    process.once('SIGINT', stop)
  }
  if (process.env.PARROT_NO_OPEN === '1') return
  const cmd = join(process.env.SystemRoot, 'System32', 'cmd.exe')
  execFile(cmd, ['/d', '/c', 'start', '', url], { windowsHide: true }, (error) => {
    if (error) console.error('Open this address in your browser: ' + url)
  })
}

run().catch((error) => {
  console.error('Could not launch the game. ' + error.message)
  process.exitCode = 1
})
