// Check the built page in Chrome, using a fresh profile. Incognito contexts
// disable installation. Stop at the install button before any OS interaction.
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { chromium } from 'playwright-core'
import { listen } from '../serve.mjs'

const folder = await mkdtemp(join(tmpdir(), 'parrot-install-'))
process.env.PARROT_DATA_DIR = join(folder, 'data')
delete process.env.PARROT_PUBLIC_ORIGIN
let server, browser
try {
  server = await listen(0)
  const origin = 'http://127.0.0.1:' + server.address().port + '/'
  browser = await chromium.launchPersistentContext(join(folder, 'chrome'), {
    channel: 'chrome',
    headless: true,
    args: ['--mute-audio', '--enable-unsafe-swiftshader'],
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  })
  const page = browser.pages()[0] || (await browser.newPage())
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.route(/^https?:/, (route) =>
    route.request().url().startsWith(origin) ? route.continue() : route.abort(),
  )
  const cdp = await browser.newCDPSession(page)
  await cdp.send('Page.enable')
  await page.goto(origin + '?scene=forest&mode=long')
  await page.locator('body[data-mode="menu"]').waitFor()
  const info = await cdp.send('Page.getAppManifest')
  assert.equal(info.url, origin + 'manifest.webmanifest')
  assert.deepEqual(info.errors, [])
  const manifest = JSON.parse(info.data)
  assert.equal(manifest.display, 'standalone')
  assert.equal(new URL(manifest.start_url, info.url).href, origin)
  const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors')
  assert.deepEqual(installabilityErrors, [])
  assert.ok((await cdp.send('Page.getManifestIcons')).primaryIcon)
  const sizes = await page.evaluate(async (icons) => {
    const urls = [...icons.map((i) => i.src), document.querySelector('link[rel="apple-touch-icon"]').href]
    return Promise.all(urls.map(async (src) => {
      const image = new Image()
      image.src = src
      await image.decode()
      return image.naturalWidth + 'x' + image.naturalHeight
    }))
  }, manifest.icons)
  assert.deepEqual(sizes.sort(), ['180x180', '192x192', '512x512', '512x512'])
  await page.locator('#installOpen').tap()
  await page.locator('#installNow').waitFor({ state: 'visible' })
  await page.locator('#screenClose').tap()
  assert.deepEqual(errors, [])
  console.log('Standalone manifest, four decoded icons, Chrome installability and touch installation menu passed')
} finally {
  await browser?.close()
  if (server) await new Promise((resolve) => server.close(resolve))
  await rm(folder, { recursive: true, force: true, maxRetries: 4 })
}
