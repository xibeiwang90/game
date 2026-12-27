import { chromium } from 'playwright-core'

export async function launchPage(options, channel = 'chrome') {
  // A Windows Chrome child process can occasionally stall opening about:blank.
  // Retry that launch only, before the game is loaded or any test runs.
  for (let attempt = 0; ; attempt++) {
    const browser = await chromium.launch({
      channel,
      headless: true,
      args: ['--mute-audio', '--enable-unsafe-swiftshader'],
    })
    let timer
    try {
      const page = await Promise.race([
        browser.newPage(options),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error('Chrome failed to open a blank page')), 8000)
        }),
      ])
      return { browser, page }
    } catch (e) {
      await browser.close()
      if (attempt >= 2) throw e
    } finally {
      clearTimeout(timer)
    }
  }
}
