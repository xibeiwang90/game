const { sin, cos, PI } = Math
const tau = 2 * PI,
  center = 210,
  radius = 186
const ink = '#053e51',
  cream = '#fff9d8'

// Use the same accent for each friend above the bird, on the map and in the score list.
const accents = ['#52efff', '#ff91be', '#ffda60', '#ac91ff', '#72f4b2', '#ffa675', '#a0ddff', '#daff70']
export function friendColor(user) {
  let index = 0
  for (const letter of user) index = (index * 31 + letter.codePointAt(0)) % accents.length
  return accents[index]
}

function disk(c, x, y, r, fill, edge, width) {
  c.beginPath()
  c.arc(x, y, r, 0, tau)
  if (fill) {
    c.fillStyle = fill
    c.fill()
  }
  if (edge) {
    c.strokeStyle = edge
    c.lineWidth = width
    c.stroke()
  }
}

function stroke(c, x, z, X, Z, color, width) {
  c.strokeStyle = color
  c.lineWidth = width
  c.beginPath()
  c.moveTo(x, z)
  c.lineTo(X, Z)
  c.stroke()
}

function friendDots(c, friends, run, scale, yaw, occupied) {
  const cs = cos(yaw),
    sn = sin(yaw)
  for (const p of friends.players) {
    if (p.user === friends.me) continue
    const dx = (p.x - run.x) * scale,
      dz = (p.z - run.z) * scale
    const distance = Math.hypot(dx, dz)
    const direction = Math.atan2(dz * cs - dx * sn, dx * cs + dz * sn)
    // The map covers about 300 m. Give adjacent riders enough room to be seen
    // clear of the player's pointer, and keep distant riders on the rim.
    let x, y
    for (const spread of [0, 1, -1, 2, -2, 3, -3]) {
      const r = Math.min(153, Math.max(45, distance))
      const a = direction + spread * (34 / r)
      x = r * cos(a)
      y = r * sin(a)
      if (!occupied.some((q) => Math.hypot(q.x - x, q.y - y) < 33)) break
    }
    occupied.push({ x, y })
    const color = p.online === false ? '#a1b9be' : friendColor(p.user)
    c.save()
    c.translate(x, y)
    c.rotate(distance > 153 ? direction + PI / 2 : (p.heading || 0) - yaw)
    c.beginPath()
    c.moveTo(-10, -8)
    c.lineTo(0, -25)
    c.lineTo(10, -8)
    c.strokeStyle = ink
    c.lineWidth = 6
    c.stroke()
    c.fillStyle = color
    c.fill()
    disk(c, 0, 0, 16, cream, ink, 4)
    disk(c, 0, 0, 12, color, ink, 2)
    c.restore()
  }
}

// Cache the whole chart in world coordinates, including the route through
// each island. The player marker and remaining goals stay crisp as we zoom.

const charts = new WeakMap()
export function chart({ id, map }) {
  if (charts.has(map)) return charts.get(map)
  const { islands, bridges, palms, paths, transfers, boxes, solids } = map
  const density = map.open ? 1.42 : map.route ? 1.9 : 7
  const ice = id === 'snow',
    woods = id === 'forest',
    indoor = id === 'home'
  const left = Math.min(...islands.map((i) => i.x - (i.w ? i.w / 2 : i.r))) - 5
  const top = Math.min(...islands.map((i) => i.z - (i.d ? i.d / 2 : i.r))) - 5
  const width = Math.ceil(Math.max(...islands.map((i) => i.x + (i.w ? i.w / 2 : i.r))) - left + 5)
  const height = Math.ceil(Math.max(...islands.map((i) => i.z + (i.d ? i.d / 2 : i.r))) - top + 5)
  const layer =
    typeof OffscreenCanvas === 'function'
      ? new OffscreenCanvas(width * density, height * density)
      : document.createElement('canvas')
  layer.width = width * density
  layer.height = height * density
  const c = layer.getContext('2d')
  c.scale(density, density)
  c.translate(-left, -top)
  c.lineCap = 'round'
  for (const { x, z, r, w, d } of islands) {
    if (w) {
      c.fillStyle = indoor ? '#f6c684' : ice ? '#c0e4ff' : '#80cc84'
      c.fillRect(x - w / 2, z - d / 2, w, d)
      c.save()
      c.beginPath()
      c.rect(x - w / 2, z - d / 2, w, d)
      c.clip()
    } else {
      disk(c, x, z, r + 2.8, '#5ff3e239')
      disk(c, x, z + 0.45, r + 0.85, '#52dccf', '#075268', 0.85)
      disk(c, x, z, r, '#ffdf8e', '#fff7cc', 0.51)
      const grass = c.createLinearGradient(x - r, z - r, x + 0.3 * r, z + r)
      grass.addColorStop(0, ice ? '#fff' : woods ? '#ceef76' : '#d5f673')
      grass.addColorStop(0.42, ice ? '#cbf2ff' : woods ? '#76c867' : '#9cd968')
      grass.addColorStop(1, ice ? '#9fcaf9' : woods ? '#36a583' : '#4eb863')
      disk(c, x, z, r - 1.6, grass, ice ? '#81cef5' : '#7bbe4c', 0.54)
      c.save()
      c.clip()
    }
    for (const { points, width } of paths) {
      for (let j = 1; j < points.length; j++)
        stroke(c, ...points[j - 1], ...points[j], '#ffe7a3', width * 0.81)
    }
    c.restore()
  }
  for (const { x, z, w, d } of boxes) {
    c.fillStyle = indoor ? (Math.min(w, d) < 1.1 ? '#773d31' : '#bd794b') : '#497397'
    c.fillRect(x - w / 2, z - d / 2, Math.max(0.85, w), Math.max(0.85, d))
  }
  for (const { x, z, r } of solids) disk(c, x, z, Math.max(0.35, r - 0.46), indoor ? '#c78a5b' : '#365b51a6')
  for (const p of palms) {
    disk(c, p.x, p.z, p.s * 1.12, '#32845194')
    disk(c, p.x - 0.56, p.z - 0.6, p.s * 0.81, '#62ad49')
  }
  for (const { x1, z1, x2, z2, width: w } of bridges) {
    c.save()
    c.translate(x1, z1)
    c.rotate(Math.atan2(z2 - z1, x2 - x1))
    const length = Math.hypot(x2 - x1, z2 - z1)
    c.lineCap = 'butt'
    stroke(c, 0, 0, length, 0, '#824c25', w + 0.65)
    stroke(c, -0.5, 0, length + 0.5, 0, '#ffb255', w - 0.56)
    for (let i = 0.6; i < length; i += 2.45) stroke(c, i, -0.48 * w, i, 0.48 * w, '#bc7438', 0.54)
    for (const side of [-0.38, 0.38]) stroke(c, 0, w * side, length, w * side, '#ffe096', 0.5)
    c.restore()
  }
  c.lineCap = 'round'
  for (const { p, q } of transfers) {
    stroke(c, p.x, p.z, q.x, q.z, '#075368', 2.54)
    c.setLineDash([1.03, 2.88])
    stroke(c, p.x, p.z, q.x, q.z, '#ffdf56', 1.64)
    c.setLineDash([])
    for (const a of [p, q]) disk(c, a.x, a.z, 1.17, '#ffec73', '#855327', 0.38)
  }
  const result = { layer, left, top, width, height }
  charts.set(map, result)
  return result
}

// Upright icons rotate with neither the camera nor the island artwork.
const plumes = [
  ['#fb163d', '#ff9762', '#a5102a'],
  ['#0070f6', '#44efff', '#003884'],
  ['#ffbe00', '#fff946', '#bb5802'],
]
function plume(c, i) {
  const [body, tip, border] = plumes[i]
  const fill = c.createLinearGradient(-14, 15, 13, -24)
  fill.addColorStop(0, border)
  fill.addColorStop(0.42, body)
  fill.addColorStop(1, tip)
  c.beginPath()
  c.moveTo(-12, 13)
  c.bezierCurveTo(-23, -5, -7, -24, 16, -25)
  c.quadraticCurveTo(22, -18, 15, -7)
  c.lineTo(8, -4)
  c.lineTo(14, -4)
  c.quadraticCurveTo(13, 1, 5, 4)
  c.lineTo(9, 5)
  c.quadraticCurveTo(4, 16, -12, 13)
  c.closePath()
  for (const [color, w] of [
    [ink, 12],
    [cream, 8],
    [border, 3],
  ]) {
    c.strokeStyle = color
    c.lineWidth = w
    c.stroke()
  }
  c.fillStyle = fill
  c.fill()
  c.beginPath()
  c.moveTo(-19, 21)
  c.quadraticCurveTo(-11, 3, 10, -18)
  c.quadraticCurveTo(-1, -1, -15, 24)
  c.closePath()
  c.fillStyle = '#fff7b7'
  c.fill()
}

function arch(c, open) {
  c.beginPath()
  c.moveTo(-16, 16)
  c.lineTo(-16, -3)
  c.arc(0, -3, 16, PI, tau)
  c.lineTo(16, 16)
  c.closePath()
  c.fillStyle = open ? '#087577' : ink
  c.fill()
  c.strokeStyle = ink
  c.lineWidth = 14
  c.stroke()
  c.strokeStyle = cream
  c.lineWidth = 9
  c.stroke()
  c.strokeStyle = open ? '#ffbc0a' : '#ae9362'
  c.lineWidth = 5
  c.stroke()
  disk(c, 0, -18, 6, open ? '#ff662b' : '#fff1b2', ink, 2)
  if (open) {
    c.fillStyle = '#fff983'
    c.beginPath()
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4,
        r = i % 2 ? 4 : 11
      c.lineTo(cos(a) * r, sin(a) * r)
    }
    c.fill()
  } else {
    disk(c, 0, -1, 5, cream)
    stroke(c, 0, 0, 0, 8, cream, 5)
  }
}

export function createMap(canvas, world) {
  const { feathers, exit } = world.map
  canvas.width = canvas.height = 420
  const c = canvas.getContext('2d')
  const atlas = chart(world)
  const ocean = c.createRadialGradient(-35, -10, 8, 0, 0, radius)
  const colors = {
    home: ['#985f5c', '#72465a', '#453a56'],
    forest: ['#3bab8b', '#117b67', '#125553'],
    snow: ['#65a9e1', '#476bbe', '#385790'],
  }[world.id] || ['#22c5c3', '#058aa1', '#07607d']
  colors.forEach((color, i) => ocean.addColorStop([0, 0.79, 1][i], color))
  const cone = c.createLinearGradient(0, -8, 0, -116)
  cone.addColorStop(0, '#fffcd79a')
  cone.addColorStop(1, '#fffcd700')
  const light = c.createRadialGradient(0, 0, 3, 0, 0, 42)
  light.addColorStop(0, '#ffffbf')
  light.addColorStop(1, '#ffed7200')
  const arrow = c.createLinearGradient(0, -26, 0, 20)
  arrow.addColorStop(0, '#ffcb29')
  arrow.addColorStop(0.6, '#ff7112')
  arrow.addColorStop(1, '#e54216')
  c.translate(center, center)
  c.lineJoin = c.lineCap = 'round'
  c.imageSmoothingQuality = 'high'

  let lastX, lastZ, lastHeading, lastYaw, lastMask, lastFriends
  return (run, yaw = 0) => {
    let mask = run.trip ? (run.trip.next * 4 + run.trip.parts) * 8 : 0
    if (run.map.open) mask = (run.focus + 1) * 1024 + run.rings.size
    for (const i of run.feathers) mask |= 1 << i
    const friends = run.multiplayer?.players && run.multiplayer
    const goal = run.map.open && (friends?.target || (friends?.racing ? null : run.target))
    // A stationary player still needs updates when a friend moves or a scoring area rotates.
    const dots =
      friends &&
      [
        goal?.x,
        goal?.z,
        ...friends.players.map((p) => [p.user, p.x, p.z, p.heading, p.online].join(',')),
      ].join('|')
    if (
      run.x === lastX &&
      run.z === lastZ &&
      run.heading === lastHeading &&
      yaw === lastYaw &&
      mask === lastMask &&
      dots === lastFriends &&
      !run.trip?.multi
    )
      return
    lastX = run.x
    lastZ = run.z
    lastHeading = run.heading
    lastYaw = yaw
    lastMask = mask
    lastFriends = dots
    const scale =
      run.trip || run.map.open
        ? world.zoom
        : world.zoom +
          (world.id === 'home'
            ? 0
            : 1.84 * Math.max(0, Math.min(1, (world.map.transfers[0].p.z + 13.75 - run.z) / 30)))
    const sn = sin(yaw),
      cs = cos(yaw)
    c.clearRect(-center, -center, 420, 420)
    disk(c, 0, 2, 203, ink)
    disk(c, 0, -1, 197, cream)
    disk(c, 0, 0, 190, '#095569')
    c.save()
    disk(c, 0, 0, radius, ocean)
    c.clip()
    for (let i = 0; i < 15; i++) {
      const r = 89 + ((i * 61) % 90),
        x = cos(i * 2.4) * r,
        y = sin(i * 2.4) * r
      stroke(c, x - 9, y, x + 4, y, '#b3faff3d', 3)
      stroke(c, x + 2, y + 6, x + 9, y + 6, '#b3faff38', 2)
    }
    c.save()
    c.rotate(-yaw)
    c.scale(scale, scale)
    c.drawImage(atlas.layer, atlas.left - run.x, atlas.top - run.z, atlas.width, atlas.height)
    c.restore()
    c.beginPath()
    c.moveTo(0, 0)
    c.arc(0, 0, 118, -2.13, -1.01)
    c.fillStyle = cone
    c.fill()

    const open =
      (run.map.dodge ? run.ride.passed : run.feathers.size === feathers.length) &&
      (!run.trip || run.trip.done)
    if (run.trip) {
      const points = [run.trip.aim, ...run.trip.route.slice(run.trip.next + 1, run.trip.next + 6)]
      c.save()
      c.rotate(-yaw)
      const draw = (ink, size) => {
        c.strokeStyle = ink
        c.lineWidth = size
        c.beginPath()
        for (const [j, p] of points.entries())
          c[j ? 'lineTo' : 'moveTo']((p.x - run.x) * scale, (p.z - run.z) * scale)
        c.stroke()
      }
      draw('#0c5362', 12)
      draw('#fff28b', 7)
      c.restore()
    }
    if (run.map.open) {
      for (const [i, p] of run.map.rings.entries()) {
        const dx = (p.x - run.x) * scale,
          dz = (p.z - run.z) * scale
        if (Math.hypot(dx, dz) > 180) continue
        disk(c, dx * cs + dz * sn, dz * cs - dx * sn, 10, run.rings.has(i) ? '#0adfb2' : '#fff6d7', ink, 3)
      }
    }
    if (run.vitals && run.vitals.stars < 4)
      for (const p of run.vitals.items) {
        if (run.vitals.taken.has(p.id)) continue
        const dx = (p.x - run.x) * scale,
          dz = (p.z - run.z) * scale
        if (dx * dx + dz * dz > 164 ** 2) continue
        const x = dx * cs + dz * sn,
          y = dz * cs - dx * sn
        disk(c, x, y, 13, '#ef4262', '#fff5c5', 3)
        c.fillStyle = '#fff'
        c.fillRect(x - 8, y - 2.6, 16, 5.2)
        c.fillRect(x - 2.6, y - 8, 5.2, 16)
      }
    const occupied = []
    for (const target of run.map.open
      ? goal
        ? [goal]
        : []
      : run.trip
        ? open
          ? [exit]
          : [run.trip.aim]
        : [...feathers, exit]) {
      if (run.feathers.has(target.i)) continue
      const dx = (target.x - run.x) * scale,
        dz = (target.z - run.z) * scale
      const d = Math.hypot(dx, dz)
      if (target === exit && !open && d > radius) continue
      // Keep objectives from being covered by the compass when due north.
      const cap = dz < 0 ? 141 + 15 * Math.min(1, (4 * Math.abs(dx)) / d) : 156
      const k = cap / Math.max(cap, d)
      const x = (dx * cs + dz * sn) * k,
        y = (dz * cs - dx * sn) * k
      if (target === exit && !open && occupied.some((p) => Math.hypot(x - p.x, y - p.y) < 48)) continue
      occupied.push({ x, y })
      c.save()
      c.translate(x, y)
      if (d > 156) {
        c.save()
        c.rotate(Math.atan2(y, x))
        c.fillStyle = cream
        c.beginPath()
        c.moveTo(28, 0)
        c.lineTo(12, -11)
        c.lineTo(12, 11)
        c.fill()
        c.restore()
        c.scale(0.8, 0.8)
      }
      if (target !== exit || open) disk(c, 0, 0, 42, light)
      if (target === exit) arch(c, open)
      else if (run.trip || run.map.open) {
        if (target.kind?.startsWith('friend')) plume(c, +target.kind.at(-1))
        else {
          disk(c, 0, 0, 19, '#ffdf32', ink, 5)
          disk(c, 0, 0, 8, '#ff8329', cream, 3)
        }
      } else plume(c, target.i)
      c.restore()
    }
    if (friends) friendDots(c, friends, run, scale, yaw, occupied)
    c.save()
    c.rotate(run.heading - yaw)
    c.beginPath()
    c.moveTo(0, -25)
    c.lineTo(19, 18)
    c.lineTo(0, 10)
    c.lineTo(-19, 18)
    c.closePath()
    c.strokeStyle = ink
    c.lineWidth = 15
    c.stroke()
    c.strokeStyle = '#fff'
    c.lineWidth = 9
    c.stroke()
    c.fillStyle = arrow
    c.fill()
    c.restore()
    c.restore()

    const nx = -sn * 187,
      ny = -cs * 187
    disk(c, nx, ny, 20, ink, cream, 5)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = '#fff8be'
    c.font = '900 29px Arial, sans-serif'
    c.fillText('N', nx, ny + 1)
  }
}
