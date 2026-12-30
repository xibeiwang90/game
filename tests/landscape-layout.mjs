// Real touch controls in the built game. Shrink the viewport to simulate the
// browser's title bar and use Chromium's safe-area emulation for the notch.
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { launchPage } from './launch-page.mjs'

const sizes = [
  [568, 260],
  [667, 278],
  [844, 300],
  [844, 390],
  [916, 412],
  [568, 260, 44, 21],
  [667, 278, 44, 21],
  [731, 320, 44, 21],
  [844, 300, 47, 21],
  [844, 390, 47, 21],
  [932, 430, 59, 21],
  [1024, 600],
  [1024, 768],
]
const menu = 'title start modes itinerary outfit picker tools shopLink friendsOpen installOpen'
const hud = 'tools pocket health navigate atlasOpen counter treasureButton objective speedometer stamina ' +
  'radar balance message hint trouble talk use takeoff airHelp stick roll jump'
const pause = 'summary pausePoints quickHelp crossWorld toggleLook screenOpen toggleRide pauseAtlas ' +
  'resume pauseHome restart'
const chart = 'atlasTitle detail atlasClose atlasMap atlasTabs stops atlasTip backToGame'
const { browser, page } = await launchPage({
  viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true,
})
const device = await page.context().newCDPSession(page)
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
const tap = (id) => page.locator('#' + id).tap()

async function check(ids, mode, viewports = sizes) {
  for (const [width, height, edge = 0, bottom = 0] of viewports) {
    await page.setViewportSize({ width, height })
    await device.send('Emulation.setSafeAreaInsetsOverride', { insets: { left: edge, right: edge, bottom } })
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
    const issues = await page.evaluate(({ ids, edge, bottom }) => {
      const issues = []
      const controls = ids.split(' ').map((id) => document.getElementById(id)).filter((el) =>
        el.getBoundingClientRect().width && getComputedStyle(el).visibility === 'visible',
      )
      for (const [i, el] of controls.entries()) {
        const r = el.getBoundingClientRect()
        if (r.x < edge - 0.5 || r.right > innerWidth - edge + 0.5 || r.y < 0 || r.bottom > innerHeight - bottom + 0.5)
          issues.push(el.id + ' outside the safe area')
        if (el.matches('button, #stick') && !el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)))
          issues.push(el.id + ' cannot be tapped')
        if (el.matches('#takeoff,#stick,#jump,#roll,#navigate') && Math.min(r.width, r.height) < 44)
          issues.push(el.id + ' below 44 px')
        for (const other of controls.slice(i + 1)) {
          if (el.contains(other) || other.contains(el)) continue
          const b = other.getBoundingClientRect()
          if (r.x < b.right - 0.5 && r.right > b.x + 0.5 && r.y < b.bottom - 0.5 && r.bottom > b.y + 0.5)
            issues.push(el.id + ' covers ' + other.id)
        }
      }
      return issues
    }, { ids, edge, bottom })
    if (issues.length) errors.push(mode + ' ' + [width, height, edge] + ' ' + issues.join(', '))
  }
}

try {
  page.setDefaultTimeout(15000)
  // Include the wider account toolbar without touching any local player's data.
  const file = fileURLToPath(new URL('../index.html', import.meta.url))
  await page.route('**/*', (route) => {
    const { pathname } = new URL(route.request().url())
    if (pathname === '/') return route.fulfill({ path: file, contentType: 'text/html' })
    if (pathname === '/api/me') return route.fulfill({ json: { user: null } })
    return route.fulfill({ status: 204 })
  })
  for (const mode of ['long', 'open', 'classic']) {
    await page.goto('http://127.0.0.1/?scene=forest&mode=' + mode)
    await page.locator('#start').waitFor()
    await page.locator('#accountOpen').waitFor()
    await page.waitForTimeout(550)
    await check(menu, mode + ' menu')
    if (mode !== 'classic') {
      await tap('itinerary')
      await page.locator('#atlasMap').waitFor()
      await page.waitForTimeout(350)
      await check(chart, mode + ' chart', [[568, 260, 44, 21], [844, 300], [844, 390, 47, 21]])
      await tap('atlasClose')
    }
    await tap('start')
    await page.locator('#stick').waitFor()
    await check(hud, mode + ' play')
    if (mode !== 'classic') {
      await tap('takeoff')
      await page.locator('body[data-air=true]').waitFor()
      await check(hud, mode + ' flight')
    }
    await tap('pause')
    await page.locator('#resume').waitFor()
    await page.waitForTimeout(350)
    await check(pause, mode + ' pause')
    await tap('resume')
    await page.locator('#stick').waitFor()
  }
  assert.deepEqual(errors, [])
  console.log('Landscape menu, flight, ground controls and pause passed at', sizes.length, 'screen sizes/insets.')
} finally {
  await browser.close()
}
