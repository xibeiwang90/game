import { qrcode } from 'qrcode-generator'

export function inviteQr(url) {
  const qr = qrcode(0, 'Q')
  qr.addData(url, 'Byte')
  qr.make()
  const n = qr.getModuleCount()
  const size = n + 8 // Four white modules on every side for phone cameras.
  let path = ''
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (qr.isDark(y, x)) path += 'M' + (x + 4) + ' ' + (y + 4) + 'h1v1h-1z'
    }
  }
  const node = (tag, attrs) => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag)
    for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value)
    return el
  }
  const svg = node('svg', {
    viewBox: '0 0 ' + size + ' ' + size,
    width: size * 6,
    height: size * 6,
    role: 'img',
    'aria-label': '好友世界邀请二维码',
    'shape-rendering': 'crispEdges',
  })
  svg.append(
    node('rect', { width: size, height: size, fill: '#fff' }),
    node('path', { d: path, fill: '#062b33' }),
  )
  return svg
}
