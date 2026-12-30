// Run after changing the original vector artwork. The generated PNGs are
// checked in, so normal builds and server deployments don't require Chrome.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'

const art = await readFile(new URL('../assets/app-icon.svg', import.meta.url), 'utf8')
const folder = new URL('../icons/', import.meta.url)
await mkdir(folder, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const page = await browser.newPage()
  for (const [name, size, maskable] of [
    ['apple-touch-icon', 180],
    ['icon-192', 192],
    ['icon-512', 512],
    ['maskable-512', 512, true],
  ]) {
    // Android launcher masks can crop everything outside the central 80% circle.
    const source = maskable ? art.replace('0 0 512 512', '-84 -84 680 680') : art
    const png = await page.evaluate(async ({ source, size }) => {
      const image = new Image()
      image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(source)
      await image.decode()
      const art = document.createElement('canvas')
      art.width = art.height = size * 3
      art.getContext('2d', { alpha: false }).drawImage(image, 0, 0, art.width, art.height)
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = size
      const ctx = canvas.getContext('2d', { alpha: false })
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(art, 0, 0, size, size)
      return canvas.toDataURL('image/png').split(',')[1]
    }, { source, size })
    await writeFile(new URL(name + '.png', folder), Buffer.from(png, 'base64'))
  }
} finally {
  await browser.close()
}
