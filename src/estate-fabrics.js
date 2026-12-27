import * as T from 'three'
import { woodTexture, neighborhood, carpet, paint } from './home-shapes.js'

// Wallpaper, wainscot, curtains, runner pile and edging.
const colorways = [
  [0xffdda1, 0x4ba5a4, 0xff8647, '#238990', '#125467'],
  [0xc3efc2, 0x569d76, 0xffbf42, '#58a56f', '#227167'],
  [0xffdcbe, 0xd36f64, 0xf65368, '#d55a45', '#983f3c'],
  [0xa5d5ff, 0x506db8, 0xf8794f, '#4a86c7', '#345294'],
  [0xecceff, 0x9276bf, 0xf3739b, '#ba69aa', '#804991'],
  [0x728abe, 0x364373, 0xffc552, '#6769ad', '#38407b'],
  [0xeba86e, 0x9a5340, 0x2fb5a4, '#bc5341', '#732e42'],
  [0xffefa8, 0xeb922b, 0x4ba8b5, '#e08137', '#b94634'],
]
const themes = [
  'lounge vista',
  'garden kitchen orchard',
  'dinner tea theatre final',
  'station sky town',
  'dolls bedroom dance',
  'space stars',
  'library music clock',
  'art bakery piano',
]
export function style(room) {
  return themes.findIndex((list) => list.split(' ').includes(room.theme))
}
export const colors = (room) => colorways[style(room)]

function wrap(texture) {
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.anisotropy = 4
  return texture
}
function runner(mid, dark) {
  return wrap(
    paint(384, 256, (c, w, h) => {
      c.fillStyle = mid
      c.fillRect(0, 0, w, h)
      for (const [x, a, color] of [
        [0, 35, dark],
        [4, 4, '#fff4bc'],
        [12, 14, mid],
        [30, 4, '#ffcb62'],
        [41, 3, '#fff0b8'],
      ]) {
        c.fillStyle = color
        c.fillRect(x, 0, a, h)
        c.fillRect(w - x - a, 0, a, h)
      }
      for (let i = 0; i < 8; i++)
        for (const x of [19, w - 19]) {
          c.save()
          c.translate(x, i * 32 + 16)
          c.rotate(Math.PI / 4)
          c.fillStyle = '#ffdc89'
          c.fillRect(-5, -5, 10, 10)
          c.restore()
        }
      for (let j = -1; j < 4; j++)
        for (let i = -1; i < 4; i++) {
          const x = i * 128 + (j % 2) * 64,
            y = j * 64 + 32
          if (x < 49 || x > w - 49) continue
          c.beginPath()
          for (const [u, v] of [
            [0, -23],
            [18, 0],
            [0, 23],
            [-18, 0],
          ])
            c.lineTo(x + u, y + v)
          c.closePath()
          c.strokeStyle = '#fff2d228'
          c.lineWidth = 3
          c.stroke()
          c.fillStyle = '#ffd69426'
          c.fillRect(x - 4, y - 4, 8, 8)
        }
      for (let j = 1; j < h; j += 3) {
        c.fillStyle = '#ffffff0c'
        c.fillRect(0, j, w, 1)
      }
    }),
  )
}
function tiles(color) {
  return wrap(
    paint(256, 256, (c) => {
      c.fillStyle = '#c17c40'
      c.fillRect(0, 0, 256, 256)
      for (let i = 0; i < 4; i++) {
        const x = (i % 2) * 128,
          y = Math.floor(i / 2) * 128
        c.fillStyle = i === 0 || i === 3 ? '#ffebc9' : color
        c.fillRect(x + 1, y + 1, 126, 126)
        c.fillStyle = '#fff4d75a'
        c.fillRect(x + 1, y + 1, 126, 4)
        c.fillRect(x + 1, y + 1, 4, 126)
      }
    }),
  )
}
function skyline(n) {
  return paint(768, 620, (c, w, h) => {
    const gradient = c.createLinearGradient(0, 0, w, h)
    gradient.addColorStop(0, '#242668')
    gradient.addColorStop(0.57, '#3a62b6')
    gradient.addColorStop(1, '#60c5d3')
    c.fillStyle = gradient
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 245; i++) {
      const x = (31 + i * 83) % w,
        y = (i * i * 13 + i * 7) % h,
        r = 1.3 + 1.16 * Math.sin(i * 3.74)
      c.fillStyle = '#fffacd'
      c.fillRect(x, y, r, r)
      if (i % 13 === 0) {
        c.fillRect(x - 5, y, 11, 2)
        c.fillRect(x, y - 5, 2, 11)
      }
    }
    c.save()
    c.translate([180, 483, 309][n], [240, 168, 331][n])
    c.rotate(-0.57)
    c.fillStyle = ['#f8b647', '#51dfcf', '#ff8564'][n]
    c.beginPath()
    c.arc(0, 0, 108, 0, Math.PI * 2)
    c.fill()
    c.strokeStyle = '#ffefbd'
    c.lineWidth = 17
    c.beginPath()
    c.ellipse(0, 0, 172, 37, 0, 0, Math.PI * 2)
    c.stroke()
  })
}

export function fabrics() {
  const mats = colorways.map(([, , , mid, dark]) => runner(mid, dark))
  const rugs = colorways
    .filter((p, i) => [0, 2, 4].includes(i))
    .map(([, , , mid, dark]) => carpet([dark, mid, '#ffe8b1', '#ff9450']))
  const shade = paint(96, 96, (c) => {
    const g = c.createRadialGradient(48, 48, 6, 48, 48, 48)
    g.addColorStop(0, '#331223a1')
    g.addColorStop(0.45, '#4c242c59')
    g.addColorStop(1, '#4c242c00')
    c.fillStyle = g
    c.fillRect(0, 0, 96, 96)
  })
  const beam = paint(256, 256, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 256)
    g.addColorStop(0, '#ffcf7e00')
    g.addColorStop(0.35, '#fff3b686')
    g.addColorStop(1, '#ffcf7e00')
    c.filter = 'blur(3px)'
    c.fillStyle = g
    c.transform(1, 0, -0.26, 1, 68, 0)
    for (const x of [0, 91]) for (const y of [0, 137]) c.fillRect(x, y, 84, 126)
  })
  return {
    wood: wrap(woodTexture()),
    mint: tiles('#74caba'),
    blue: tiles('#a4c9e4'),
    berry: tiles('#f3a977'),
    day: [0, 1, 2].map(neighborhood),
    night: [0, 1, 2].map(skyline),
    shade,
    beam,
    mats,
    rugs,
  }
}

export function nameplate(text) {
  return paint(512, 104, (c, w, h) => {
    c.fillStyle = '#104d60'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#fff3cb'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = 'bold 67px "Microsoft YaHei", sans-serif'
    c.fillText(text, w * 0.5, h * 0.53, 459)
    for (const x of [25, w - 25]) {
      c.beginPath()
      c.arc(x, 52, 7, 0, Math.PI * 2)
      c.fillStyle = '#ffc943'
      c.fill()
    }
  })
}
