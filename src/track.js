// Bits follow compass order. One cyclic shift is a clockwise quarter turn.
const N = 1,
  E = 2,
  S = 4,
  W = 8
const clockwise = (mask) => ((mask << 1) & 15) | (mask >> 3)
const opposite = (side) => clockwise(clockwise(side))
const ports = {
  [N]: [50, 0, '上'],
  [E]: [100, 50, '右'],
  [S]: [50, 100, '下'],
  [W]: [0, 50, '左'],
}
const steps = { [N]: -3, [E]: 1, [S]: 3, [W]: -1 }
function next(i, side) {
  if ((side === W && i % 3 === 0) || (side === E && i % 3 === 2)) return -1
  return i + steps[side]
}

// Both deliveries enter the upper left from the west and leave the lower
// right to the east. The library wraps across shelves, the village down lanes.
const levels = {
  home: {
    route: [0, 1, 2, 5, 4, 3, 6, 7, 8],
    tiles: [W | E, N | S, N | E, N | E, N | S, S | W, W | N, N | S, N | S],
  },
  snow: {
    route: [0, 3, 6, 7, 4, 1, 2, 5, 8],
    tiles: [W | S, W | N, E | N, W | E, W | E, W | E, E | S, W | S, S | W],
  },
}
function target(route) {
  const result = []
  let enter = W
  route.forEach((i, k) => {
    const exit = k === 8 ? E : [N, E, S, W].find((side) => next(i, side) === route[k + 1])
    result[i] = enter | exit
    enter = opposite(exit)
  })
  return result
}

const cake = `
  <path d="M-1 -8V-11" stroke="#ffe868" stroke-width="3" stroke-linecap="round"/>
  <rect x="-11" y="-5" width="21" height="13" rx="3" fill="#ff9d39"/>
  <path d="M-11 3H10" stroke="#f33759" stroke-width="3"/>
  <path d="M-11 0V-4Q-11-7-8-7H7Q10-7 10-4V0Q7 3 4 0Q0 3-4 0Q-7 3-11 0Z" fill="#fff8dd"/>
  <path d="M-12 9H11" stroke="white" stroke-width="3" stroke-linecap="round"/>`
const parcel = `
  <path d="M0-5C-13-4-8-17 0-6C8-17 13-4 0-5" fill="none" stroke="#ffe469" stroke-width="2.8"/>
  <rect x="-10" y="-5" width="20" height="16" rx="2" fill="#ff4a66"/>
  <rect x="-12" y="-6" width="24" height="6" rx="2" fill="#fff1cc"/>
  <path d="M0-6V11" stroke="#ffcc26" stroke-width="5"/>`
const flag = `
  <path d="M-8 11V-10" stroke="white" stroke-linecap="round" stroke-width="3.5"/>
  <path d="M-8-10H10V4H-8Z" fill="#fff6da"/>
  <path d="M-5-9H2V-3H-5ZM2-3H9V3H2Z" fill="#21394d"/>`
function badge(left, scene) {
  const icon = left ? (scene === 'home' ? cake : parcel) : flag
  return `<g transform="translate(${left ? 19 : 81} 50)">
    <circle cy="1" r="18.5" fill="#a46531" opacity=".2"/>
    <circle r="17" fill="${left ? '#087e85' : '#dd4b38'}" stroke="#fffdf0" stroke-width="3"/>
    ${icon}</g>`
}
const lit = ['#ad4718', '#ff9c19', '#ffd46c', '#f7790f']
const dim = ['#486979', '#84a5ad', '#c4d6d1', '#65919c']

export class Track {
  constructor(scene) {
    if (scene !== 'home' && scene !== 'snow') throw new RangeError('Unknown track')
    this.scene = scene
    this.route = levels[scene].route
    this.goal = target(this.route)
    this.tiles = [...levels[scene].tiles]
    this.trace()
  }

  trace() {
    this.entry = Array(9).fill(0)
    this.connected = 0
    let i = 0,
      enter = W
    while (i >= 0 && i < 9 && !this.entry[i] && this.tiles[i] & enter) {
      const exit = this.tiles[i] ^ enter
      // Don't count a delivery when the final bend faces away from the flag.
      if (i === 8 && (exit !== E || this.connected !== 8)) break
      this.entry[i] = enter
      this.connected++
      enter = opposite(exit)
      i = next(i, exit)
    }
    this.done = this.connected === 9
  }

  turn(i) {
    if (!Number.isInteger(i) || i < 0 || i >= 9) throw new RangeError('Invalid tile')
    if (!this.done) {
      this.tiles[i] = clockwise(this.tiles[i])
      this.trace()
    }
    return this.done
  }

  hint() {
    if (this.done) return -1
    return this.route.find((i) => this.tiles[i] !== this.goal[i])
  }

  tile(i) {
    if (!Number.isInteger(i) || i < 0 || i >= 9) throw new RangeError('Invalid tile')
    const on = Boolean(this.entry[i])
    const a = this.entry[i] || this.tiles[i] & -this.tiles[i]
    const b = this.tiles[i] ^ a
    const [x, y, source] = ports[a],
      [u, v, dest] = ports[b]
    const straight = a === opposite(b)
    const path = straight
      ? `M${x} ${y}L${u} ${v}`
      : `M${x} ${y}C${34 + x * 0.32} ${34 + y * 0.32} ${34 + u * 0.32} ${34 + v * 0.32} ${u} ${v}`
    const [outline, rail, light, inner] = on ? lit : dim
    const direction = (Math.atan2(v - y, u - x) * 180) / Math.PI
    const shift = straight ? 0 : i === 0 ? 0.128 : i === 8 ? -0.128 : 0
    const cx = 50 + (x + u - 100) * 0.245 + (u - x) * shift,
      cy = 50 + (y + v - 100) * 0.245 + (v - y) * shift
    const label =
      (i === 0 ? '起点，' : i === 8 ? '终点，' : '') + source + '接' + dest + (on ? '，已连通' : '，未连通')
    return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 100 100"
      role="img" aria-label="${label}" style="display:block;pointer-events:none">
      <rect width="100" height="100" rx="11" fill="#ecdcb7"/>
      <rect width="100" height="97" rx="11" fill="${on ? '#fff1ca' : '#fff9e9'}"/>
      <path d="M12 6H88" stroke="#fff" stroke-opacity=".9" stroke-width="3" stroke-linecap="round"/>
      <path d="M13 12v7M9.5 15.5h7M85 80v7M81.5 83.5h7" stroke="${on ? '#ffbe48' : '#e1d5bd'}" stroke-width="3" stroke-linecap="round"/>
      <g fill="none">
        <path d="${path}" stroke="#b99b69" stroke-opacity=".36" stroke-width="41" transform="translate(0 3)"/>
        <path d="${path}" stroke="${outline}" stroke-width="40"/>
        <path d="${path}" stroke="${rail}" stroke-width="34"/>
        <path d="${path}" stroke="${light}" stroke-width="29"/>
        <path d="${path}" stroke="${inner}" stroke-width="22"/>
        <path d="${path}" stroke="${outline}" stroke-opacity=".32" stroke-width="21" stroke-dasharray="3 14"/>
      </g>
      ${
        on
          ? `<g transform="translate(${cx} ${cy}) rotate(${direction})">
        <path d="M-6-8L5 0L-6 8" stroke="white" fill="none" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/></g>`
          : ''
      }
      ${i === 0 || i === 8 ? badge(i === 0, this.scene) : ''}
    </svg>`
  }
}
