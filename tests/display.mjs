// Use the actual offline bundle and a local account server. Simulate the
// system controls Chrome on desktop cannot rotate or install on our behalf.
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { listen } from '../serve.mjs'
import { launchPage } from './launch-page.mjs'

const portrait = { width: 390, height: 844 }
const landscape = { width: 844, height: 390 }
const shots = process.argv.includes('--shots')
if (shots) await mkdir('.tools/display', { recursive: true })
const folder = await mkdtemp(join(tmpdir(), 'parrot-display-'))
delete process.env.PARROT_PUBLIC_ORIGIN
process.env.PARROT_DATA_DIR = folder
const server = await listen(0)
const origin = 'http://127.0.0.1:' + server.address().port + '/'
const file = new URL('../index.html', import.meta.url).href

async function check(kind) {
  const touch = kind !== 'desktop'
  const { page, browser } = await launchPage({
    viewport: touch ? portrait : { width: 1280, height: 720 },
    hasTouch: touch,
    isMobile: touch,
  })
  page.setDefaultTimeout(12000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const el = (name) => page.locator('#' + name)
  const press = (name) => touch ? el(name).tap() : el(name).click()
  const visible = (name) => el(name).isVisible()
  const mode = (name) => page.waitForSelector('body[data-mode="' + name + '"]')
  const capture = async (name) => {
    if (!shots) return
    await page.waitForTimeout(550)
    await page.screenshot({ path: '.tools/display/' + name + '.jpg', quality: 91 })
  }
  try {
    await page.addInitScript((device) => {
      window.actions = []
      if (device === 'desktop') return
      if (device === 'standalone') Object.defineProperty(navigator, 'standalone', { value: true })
      if (device === 'ios') {
        Object.defineProperty(navigator, 'platform', { value: 'MacIntel' })
        Object.defineProperty(navigator, 'maxTouchPoints', { value: 5 })
      }
      const available = device === 'android' || device === 'denied'
      Object.defineProperty(document, 'fullscreenEnabled', { value: available })
      let active = false
      const change = (value) => {
        active = value
        document.dispatchEvent(new Event('fullscreenchange'))
      }
      Object.defineProperty(document, 'fullscreenElement', { get: () => active ? document.documentElement : null })
      Element.prototype.requestFullscreen = async (options) => {
        window.actions.push('full-' + options.navigationUI)
        if (device === 'denied') throw new DOMException('Denied', 'NotAllowedError')
        change(true)
      }
      document.exitFullscreen = async () => change(false)
      screen.orientation.lock = async (name) => window.actions.push(name)
      screen.orientation.unlock = () => window.actions.push('unlock')
    }, kind)
    await page.goto(kind === 'denied' ? file : origin)
    await mode('menu')
    await capture(kind + '-menu')
    assert.equal(await visible('landscapeStart'), touch)
    assert.equal(await visible('installOpen'), touch && kind !== 'standalone')
    if (kind === 'desktop') {
      await press('full')
      await page.waitForFunction(() => !!document.fullscreenElement)
      await press('full')
      await page.waitForFunction(() => !document.fullscreenElement)
      await press('start')
      await mode('play')
      await press('pause')
      assert.equal(await visible('screenOpen'), false)
      return
    }
    if (kind === 'denied') {
      assert.equal(await page.locator('link[rel=manifest]').count(), 0)
      await press('landscapeStart')
      await mode('play')
      assert.match(await el('rotateTip').innerText(), /横过来/)
      assert.deepEqual(await page.evaluate(() => window.actions), ['full-hide'])
      await page.setViewportSize(landscape)
      await el('rotateTip').waitFor({ state: 'hidden' })
      assert.ok(await visible('takeoff'))
      return
    }
    if (kind === 'ios') {
      await press('installOpen')
      assert.match(await el('installSteps').innerText(), /Safari.*分享.*添加到主屏幕/)
      await capture('ios-install')
      await press('screenClose')
      await press('start')
      await mode('play')
      assert.deepEqual(await page.evaluate(() => window.actions), [])
      await press('pause')
      await mode('pause')
      await press('screenOpen')
      await press('wideMode')
      assert.match(await el('rotateTip').innerText(), /横过来/)
      await page.setViewportSize(landscape)
      await el('rotateTip').waitFor({ state: 'hidden' })
      await press('resume')
      await mode('play')
      assert.ok(await visible('takeoff'))
      return
    }
    if (kind === 'android') {
      await page.evaluate(() => {
        const prompt = new Event('beforeinstallprompt', { cancelable: true })
        prompt.prompt = async () => {
          window.actions.push('install')
          return { outcome: 'accepted' }
        }
        window.dispatchEvent(prompt)
      })
      await press('installOpen')
      await press('installNow')
      assert.equal(await visible('installNow'), false)
      await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')))
      assert.match(await el('installStatus').innerText(), /安装完成/)
      await press('screenClose')
      assert.equal(await visible('installOpen'), false)
    }
    await press('landscapeStart')
    await mode('play')
    const initial = kind === 'android' ? ['install', 'full-hide', 'landscape'] : ['landscape']
    assert.deepEqual(await page.evaluate(() => window.actions), initial)
    await page.setViewportSize(landscape)
    await capture(kind + '-play')
    await press('pause')
    await mode('pause')
    await press('screenOpen')
    await capture(kind + '-settings')
    await press('tallMode')
    assert.deepEqual(await page.evaluate(() => window.actions), [...initial, 'unlock', 'portrait'])
    await page.setViewportSize(portrait)
    await press('screenOpen')
    if (kind === 'android') {
      await press('leaveWide')
      assert.equal(await page.evaluate(() => document.fullscreenElement), null)
      assert.equal(await page.evaluate(() => window.actions.at(-1)), 'unlock')
    } else {
      assert.equal(await visible('leaveWide'), false)
      await press('screenClose')
    }
    await press('resume')
    await mode('play')
    assert.ok(await visible('takeoff'))
  } finally {
    await browser.close()
    assert.deepEqual(errors, [])
  }
}
try {
  for (const kind of ['android', 'ios', 'denied', 'standalone', 'desktop']) {
    await check(kind)
    console.log(kind, 'display and launch controls passed')
  }
} finally {
  await new Promise((resolve) => server.close(resolve))
  await rm(folder, { recursive: true, force: true, maxRetries: 4 })
}
