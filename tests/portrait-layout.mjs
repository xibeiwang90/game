import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { launchPage } from './launch-page.mjs'

// Include short webviews, a notched display and an enlarged browser text default.
const webview = [390, 760, 0, 0, 130]
const sizes = [
  [320, 568],
  [375, 620],
  [390, 760],
  webview,
  [390, 760, 0, 0, 200],
  [393, 766],
  [430, 838],
  [390, 844, 47, 34],
  [430, 932, 59, 34, 130],
  [768, 1024, 24, 20],
]
const { browser, page } = await launchPage({
  viewport: { width: 390, height: 760 }, isMobile: true, hasTouch: true,
})
const device = await page.context().newCDPSession(page)
const errors = []
page.on('pageerror', (error) => errors.push(error.message))

async function check(mode, [width, height, top = 0, bottom = 0, scale = 100]) {
  await page.setViewportSize({ width, height })
  await device.send('Emulation.setSafeAreaInsetsOverride', { insets: { top, bottom } })
  const issues = await page.evaluate(async ({ top, bottom, scale }) => {
    // A low-priority default lets the game's own text-size-adjust take precedence.
    const style = document.getElementById('browserText') || document.createElement('style')
    style.id = 'browserText'
    style.textContent = scale === 100 ? '' : '@layer browser { html { -webkit-text-size-adjust: ' + scale + '% } }'
    document.head.prepend(style)
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
    const issues = []
    const controls = [...document.querySelectorAll('#title, #lobbyPreview, button')].filter((el) =>
      el.getBoundingClientRect().width && getComputedStyle(el).visibility === 'visible',
    )
    for (const id of ['lobbyPreview', 'start', 'landscapeStart', 'profileOpen', 'accountOpen', 'friendsOpen', 'installOpen'])
      if (!controls.includes(document.getElementById(id))) issues.push(id + ' missing')
    if (document.getElementById('lobbyPreview').clientHeight < innerHeight * 0.18)
      issues.push('not enough space to preview the bird')
    for (const [i, el] of controls.entries()) {
      const r = el.getBoundingClientRect()
      if (r.left < -0.5 || r.right > innerWidth + 0.5 || r.top < top - 0.5 || r.bottom > innerHeight - bottom + 0.5)
        issues.push(el.id + ' outside the safe area')
      for (const other of controls.slice(i + 1)) {
        const b = other.getBoundingClientRect()
        if (r.x < b.right - 0.5 && r.right > b.x + 0.5 && r.y < b.bottom - 0.5 && r.bottom > b.y + 0.5)
          issues.push(el.id + ' covers ' + other.id)
      }
      if (!el.matches('button')) continue
      if (!el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)))
        issues.push(el.id + ' cannot be tapped')
      // Measure the rendered lines, including the smaller subtitle under 横屏畅玩.
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
      const range = document.createRange()
      while (walker.nextNode()) {
        const node = walker.currentNode
        if (!node.textContent.trim() || getComputedStyle(node.parentElement).clipPath !== 'none') continue
        range.selectNodeContents(node)
        const t = range.getBoundingClientRect()
        if (t.width && (t.x < r.x - 1 || t.right > r.right + 1 || t.y < r.y - 1 || t.bottom > r.bottom + 1))
          issues.push(el.id + ' text overflows')
      }
      if (el.matches('#launchRow button') && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1))
        issues.push(el.id + ' launch content overflows')
    }
    return issues
  }, { top, bottom, scale })
  if (issues.length) errors.push(mode + ' ' + [width, height, scale] + ' ' + issues.join(', '))
}

try {
  page.setDefaultTimeout(15000)
  const file = fileURLToPath(new URL('../index.html', import.meta.url))
  let user = null
  await page.route('**/*', (route) => {
    const { pathname } = new URL(route.request().url())
    if (pathname === '/') return route.fulfill({ path: file, contentType: 'text/html' })
    if (pathname === '/api/me') {
      const data = user ? { 'parrot-shop-v1': JSON.stringify({ coins: 99999999 }) } : {}
      return route.fulfill({ json: { user, data } })
    }
    return route.fulfill({ status: 204 })
  })
  for (user of [null, '小鹦鹉']) {
    await page.goto('http://127.0.0.1/?scene=island&mode=open')
    await page.locator('#accountOpen').waitFor()
    await page.locator('#itinerary').waitFor()
    await page.waitForTimeout(550)
    assert.equal(await page.locator('#accountOpen').innerText(), user ? '切换账号' : '登录 / 注册')
    if (user) assert.equal(await page.locator('#shopLink b').innerText(), '99,999,999')
    for (const size of sizes) await check(user ? 'signed in' : 'guest', size)
  }
  assert.deepEqual(errors, [])
  for (const mode of ['long', 'dodge', 'story', 'classic']) {
    await page.locator('#' + mode).tap()
    await page.locator('#' + mode + '[aria-pressed=true]').waitFor()
    for (const size of [sizes[0], webview, sizes[4]]) await check(mode, size)
  }
  assert.deepEqual(errors, [])
  console.log('Portrait menu, accounts, mode selection and launch labels passed at', sizes.length, 'sizes/insets.')
} finally {
  await browser.close()
}
