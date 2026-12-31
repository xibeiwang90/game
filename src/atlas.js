import { chartSky, skyStops, resumeSky } from './sky-ui.js'
import { treasureStats } from './score.js'
import { pointAtRing, supportsFlight } from './soar.js'
import { timberLead } from './limbs.js'
import { doorLead } from './barriers.js'
import { storage } from './profile.js'
import { ground, dist } from './course.js'
import { foes, goalLine, paces, regions } from './waves.js'
import { stories } from './tasks.js'

const $ = (id) => document.getElementById(id)
const key = (w) => 'parrot-long-walk-v1-' + w.id
export function saveRoute(w, r) {
  if (!w.map.region || w.map.race) return
  try {
    if (r?.trip && !r.vitals?.out) storage.setItem(key(w), JSON.stringify(r.trip.saved))
    else storage.removeItem(key(w))
  } catch {}
}
export function resumeData(w) {
  if (!w.campaign || w.map.dodge || w.map.race) return
  try {
    const data = JSON.parse(storage.getItem(key(w)))
    if (
      Number.isInteger(data?.next) &&
      data.next >= 1 &&
      data.next < w.map.route.length &&
      Array.isArray(data.picked) &&
      Array.isArray(data.party)
    )
      return data
  } catch {}
}
const km = (d) => (Math.round(Math.round(d) / 10) / 100).toFixed(2) + ' 公里'
const pct = (n, total) => Math.min(100, Math.max(0, Math.floor((100 * n) / total))) + '%'
function showItinerary(length, duration) {
  $('itinerary').innerHTML =
    '<span>路线图</span><div>' + km(length) + '<div class="routeTime">' + duration + '</div></div>'
}
export function setupRoute(w) {
  document.body.dataset.long = String(!!w.map.route)
  if (w.map.short) {
    showItinerary(w.metrics.length, '冲刺约 2 分半')
    $('routeHelp').textContent += matchMedia('(pointer:coarse)').matches
      ? '点箭头对准下个路标，点进度条看全图。'
      : '按 C 对准下个路标，M 看全图。'
  }
  if (!w.campaign) return
  const saved = resumeData(w)
  const label = saved ? '继续 · ' + pct(w.metrics.metres[saved.next - 1], w.metrics.length) : w.campaign.title
  for (const id of ['start', 'howStart']) $(id).querySelector('span').textContent = label
  $('routeHelp').textContent =
    w.campaign.intro +
    ' ' +
    (matchMedia('(pointer:coarse)').matches
      ? '点方向箭头对准目标，点进度条看全图。'
      : 'C 对准目标，M 打开全图，F 互动。') +
    (w.map.race ? '退出后可重新挑战。' : '每过一个路标自动存档。') +
    (w.map.region
      ? ' 注意' + regions[w.id].map((id) => foes[id][0]).join('和') + '，急转失衡时松开方向。'
      : '')
  if (supportsFlight(w.map))
    $('routeHelp').textContent += matchMedia('(pointer:coarse)').matches
      ? '点「起飞」自由飞行，长按升降键调高度，点「落地」做任务。'
      : 'K 起飞或落地，空格上升，J 下降。落地后做任务。'
  if (w.map.dodge)
    $('routeHelp').textContent = w.campaign.intro + ' 猛禽可翻滚躲开，大手要离开红圈，毛刺怪可以跳过去。'
  showItinerary(w.metrics.length, w.campaign.minutes)
}
function chart(w, r) {
  const { route, info } = r.trip
  const canvas = $('atlasMap'),
    ctx = canvas.getContext('2d')
  const width = canvas.clientWidth,
    height = canvas.clientHeight
  canvas.width = width * 2
  canvas.height = height * 2
  ctx.scale(2, 2)
  const x0 = Math.min(...route.map((p) => p.x)),
    x1 = Math.max(...route.map((p) => p.x)),
    z0 = Math.min(...route.map((p) => p.z)),
    z1 = Math.max(...route.map((p) => p.z))
  const scale = Math.min((width - 48) / (x1 - x0), (height - 45) / (z1 - z0))
  const xy = (p) => [
    width * 0.5 + (p.x - 0.5 * (x0 + x1)) * scale,
    height * 0.5 + (p.z - 0.5 * (z0 + z1)) * scale,
  ]
  const disk = (x, z, d, color) => {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(x, z, d, 0, 2 * Math.PI)
    ctx.fill()
  }
  ctx.lineJoin = ctx.lineCap = 'round'
  const stroke = (line, c, s) => {
    ctx.beginPath()
    for (const [j, p] of line.entries()) ctx[j ? 'lineTo' : 'moveTo'](...xy(p))
    ctx.strokeStyle = c
    ctx.lineWidth = s
    ctx.stroke()
  }
  // Keep the full terrain and its side paths on the long campaign chart.
  // Sections end earlier, so drawing the rest of the trail is misleading.
  const terrain = w.map.region && !w.map.race
  for (const p of terrain ? w.map.islands : []) {
    const [x, z] = xy(p)
    if (p.w) {
      ctx.fillStyle = '#effada45'
      ctx.fillRect(x - p.w * scale * 0.5, z - p.d * scale * 0.5, p.w * scale, p.d * scale)
    } else disk(x, z, p.r * scale + 1, '#84f0b748')
  }
  for (const p of terrain ? w.map.bridges : []) {
    const a = xy({ x: p.x1, z: p.z1 }),
      b = xy({ x: p.x2, z: p.z2 })
    ctx.strokeStyle = '#c4ffe65c'
    ctx.lineWidth = Math.max(1, p.width * scale)
    ctx.beginPath()
    ctx.moveTo(...a)
    ctx.lineTo(...b)
    ctx.stroke()
  }
  // Highlight optional shortcuts and treasure islands independently of the quest line.
  const nodes = new Map(w.map.islands.map((p) => [p.id, p]))
  ctx.setLineDash([2, 3])
  for (const b of w.map.bridges) {
    if (terrain && (b.fork || b.branch)) stroke([nodes.get(b.a), nodes.get(b.b)], '#8affef', 2.7)
  }
  ctx.setLineDash([])
  for (const p of w.map.islands) {
    if (terrain && p.kind === 'detour') disk(...xy(p), 3.3, '#ffd65a')
  }
  stroke(route, '#194e56', 6)
  stroke(route, '#b0d8bf', 3)
  stroke(route.slice(0, r.trip.next), '#ffc529', 4)
  const compact = height < 235 && matchMedia('(pointer:coarse)').matches
  if (w.map.dodge)
    for (const [number, wave] of w.map.dodge.waves.entries()) {
      const i = info.metres.findIndex((d) => d >= wave.metres),
        a = route[i - 1],
        b = route[i],
        p = (wave.metres - info.metres[i - 1]) / (info.metres[i] - info.metres[i - 1])
      const [x, y] = xy({ x: a.x + p * (b.x - a.x), z: a.z + p * (b.z - a.z) })
      const current = number === r.ride.count
      disk(x, y, current ? 5.5 : compact ? 2.7 : 3.8, number < r.ride.count ? '#ffdf3b' : '#ff6e60')
      if (!current && (number + 1) % (compact ? 10 : 5) !== 0) continue
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font = 'bold 11px Arial'
      ctx.fillStyle = '#fff8df'
      ctx.fillText(number + 1, x + (x < width * 0.5 ? -13 : 13), y + (number === 0 ? 14 : -2))
    }
  if (!w.map.dodge)
    for (const [j, p] of info.chapters.entries()) {
      const [x, z] = xy(route[p.i])
      if (compact && info.chapters.length > 8) {
        const here = p.i < r.trip.next && (info.chapters[j + 1]?.i ?? Infinity) >= r.trip.next
        if (!here && j !== info.chapters.length - 1 && (j + 1) % 3 !== 0) {
          disk(x, z, 2.6, p.i < r.trip.next ? '#ffe558' : '#fffbec')
          continue
        }
      }
      const size = compact || (width < 220 && info.chapters.length > 12) ? 6.25 : 7.2
      const finish = w.map.short && p.i === route.length - 1
      disk(x, z, size + 1.4, '#063846')
      disk(x, z, size, finish ? '#ffb736' : p.i < r.trip.next ? '#ffe558' : '#fffbec')
      ctx.fillStyle = '#054c5c'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font = 'bold ' + (size < 7 ? 9 : 10) + 'px Arial'
      ctx.fillText(j + 1, x, z + 0.55)
    }
  if (w.map.dodge || (w.map.short && info.chapters.at(-1).i !== route.length - 1)) {
    const [x, y] = xy(route.at(-1))
    disk(x, y, 7, '#fff9b1')
    disk(x, y, 4, '#f59312')
  }
  const [x, y] = xy(r)
  ctx.shadowColor = '#ffd837'
  ctx.shadowBlur = 12
  disk(x, y, 9, '#f85428')
  disk(x, y, 5.8, '#fffef3')
  disk(x, y, 3.45, '#ff4829')
  ctx.shadowBlur = 0
}
export function travelUI({ game: r, world, mode, setMode, bind, input, refresh }) {
  const touch = matchMedia('(pointer:coarse)').matches
  const moves = { jump: '空格', launch: '空格', duck: 'J', wind: 'J' }
  let origin = 'play'
  const go = () => {
    if (r.map.open) pointAtRing(r, input.look)
    else if (r.trip) input.look.align(r.trip.heading)
  }
  function open() {
    if (r.multiplayer || (!r.trip && !r.map.open) || !['menu', 'play', 'pause'].includes(mode()) || r.done)
      return
    origin = mode()
    const w = world()
    $('atlasTabs').hidden = !w.map.open
    $('clueCards').hidden = true
    $('chart').hidden = false
    if (w.map.open) {
      r.foundSecrets = treasureStats().ids
      if (origin === 'menu') resumeSky(w, r)
      setMode('atlas')
      skyStops(
        w,
        r,
        (i) => {
          r.focus = i
          go()
          close()
        },
        origin === 'menu',
      )
      return
    }
    $('toPath').textContent = '回到上个路标'
    if (origin === 'menu') {
      const data = resumeData(w)
      if (data) r.trip.restore(data, ground)
      else if (w.map.region && r.options.pace) r.ride.restore({ seed: r.ride.seed })
    }
    setMode('atlas')
    if (w.map.short) {
      $('atlasTitle').textContent = w.name + ' · ' + (r.options.story ? stories[w.id].title : '自由跑酷')
      $('detail').textContent = km(w.metrics.length) + '　彩羽 ' + r.feathers.size + '/3'
      $('atlasTip').textContent =
        (r.options.story ? '沿路帮助三位伙伴' : '沿路收集三根彩羽') + '，穿过' + w.gate + '。'
    } else {
      $('atlasTitle').textContent = w.name + ' · ' + w.campaign.title
      $('detail').textContent =
        km(w.metrics.length) +
        '　' +
        w.campaign.minutes +
        '　' +
        w.campaign.reward +
        ' ' +
        r.trip.delivered +
        '/' +
        w.metrics.total
    }
    if (w.map.region) {
      $('detail').textContent += '　' + paces[r.ride.pace][0] + ' · 闪避 ' + r.ride.avoided + ' 次'
      $('atlasTip').textContent = w.map.race
        ? '★ 通过拱门　★ 零失误　★ 用时不超过 ' + w.map.race.par + ' 秒'
        : goalLine(r)
    }
    if (w.map.dodge) {
      $('detail').textContent =
        Math.round(w.metrics.length) + ' 米　' + w.campaign.minutes + '　红点为袭击位置'
      $('atlasTip').textContent = w.campaign.intro
    }
    $('backToGame').textContent = origin === 'menu' ? '返回选关' : '继续冒险'
    $('toPath').hidden = origin === 'menu' || !!r.crash || !!r.ride?.down || !!r.ride?.active
    $('stops').replaceChildren()
    let last
    const stops = w.map.dodge ? w.map.dodge.waves : w.metrics.chapters
    for (const [i, p] of stops.entries()) {
      const li = document.createElement('li')
      const action = p.type && { eagle: '老鹰俯冲', hand: '大手抓捕', monster: '毛刺怪' }[p.type]
      li.innerHTML =
        '<b>' + (i + 1) + '</b>' + (action ? action + '<small>' + p.metres + ' m</small>' : p.name)
      if (w.map.dodge ? i < r.ride.count : p.i < r.trip.next) {
        li.classList.add('seen')
        last = li
      }
      $('stops').append(li)
    }
    if (w.map.dodge) last = $('stops').children[r.ride.count] || last
    last?.classList.add('here')
    if (last) $('stops').scrollTop = last.offsetTop - $('stops').clientHeight / 3
    chart(w, r)
  }
  window.addEventListener('resize', () => {
    if (mode() === 'atlas' && !$('chart').hidden) r.map.open ? chartSky(world(), r) : chart(world(), r)
  })
  function close() {
    $('atlasMap').onclick = null
    if (origin === 'menu') {
      const seed = r.ride?.seed
      r.reset()
      if (r.map.region) r.ride.restore({ seed })
      input.reset()
    }
    setMode(origin === 'menu' ? 'menu' : 'play')
    refresh()
  }
  for (const id of ['atlasOpen', 'itinerary', 'pauseAtlas']) bind(id, open)
  function openTreasures() {
    if (!r.map.open) return
    if (mode() !== 'atlas') open()
    if (mode() === 'atlas') $('treasureTab').click()
  }
  bind('treasureButton', openTreasures)
  for (const id of ['atlasClose', 'backToGame']) bind(id, close)
  bind('toPath', () => {
    if (r.map.open) {
      r.checkpoint = { x: 0, y: 0, z: 2.8, id: r.map.islands[0].id, heading: 0 }
      r.respawn()
      input.reset()
      close()
      return
    }
    if (!r.trip) return
    r.trip.returnToTrail(ground)
    go()
    close()
  })
  bind('navigate', go)
  bind('use', () => {
    r.trip?.interact()
    refresh()
  })
  window.addEventListener('keydown', (e) => {
    if (
      r.multiplayer ||
      mode() === 'party' ||
      mode() === 'profile' ||
      mode() === 'shop' ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      e.repeat ||
      (!r.trip && !r.map.open)
    )
      return
    if (e.code === 'KeyT' && r.map.open) {
      e.preventDefault()
      if (mode() === 'atlas' && !$('clueCards').hidden) close()
      else openTreasures()
    } else if (e.code === 'KeyM' || (mode() === 'atlas' && e.code === 'Escape')) {
      e.preventDefault()
      if (mode() === 'atlas') close()
      else open()
    } else if (e.code === 'KeyF' && mode() === 'play' && r.trip?.action) $('use').click()
  })
  return () => {
    const w = world(),
      q = r.trip
    if (!q) return
    const d = dist(q.aim, r),
      k = q.goal.kind,
      active = q.action
    const roll = k === 'duck' || k === 'wind'
    const timber = r.map.trees && (roll || k === 'jump')
    const gap = Math.max(0, d - (timber ? timberLead : roll ? doorLead : 0))
    const cue =
      !r.wing &&
      (timber || roll) &&
      gap <= Math.max(2.9, Math.min(r.speed * (k === 'jump' ? 0.43 : 0.47), 5.5)) &&
      !(roll ? r.spin : r.air)
    const title = timber
      ? k === 'duck'
        ? '翻滚过低枝'
        : '跳过倒木'
      : q.task.kind.startsWith('friend')
        ? r.options.story
          ? '帮助' + stories[w.id].friends[+q.task.kind.at(-1)]
          : '收集' + ['珊瑚红', '海水蓝', '阳光金'][+q.task.kind.at(-1)] + '羽'
        : q.label
    const direction = Math.round(((q.heading - input.look.yaw) * 180) / Math.PI)
    $('needle').style.transform = 'rotate(' + direction + 'deg)'
    $('navigate').hidden = r.done || !!r.crash || active || !!r.nearby || !!r.flight
    let prompt =
      k === 'path'
        ? '沿路前往' + q.goal.name
        : q.multi
          ? (k === 'swarm' ? '追萤火虫' : '踩亮花朵') + ' ' + (q.parts + 1) + '/3'
          : (!r.wing && !touch && moves[k] ? moves[k] + ' · ' : '') + title
    if (r.wing && k !== 'path') {
      if (k === 'jump') prompt = '飞过金色光圈'
      else if (k === 'launch') prompt = '落地后跳跃换乘'
      else if (d < 22) prompt = '落地后' + prompt
    }
    $('navigate').querySelector('span').textContent = cue
      ? (touch ? '现在' : '现在按 ' + moves[k] + ' ') + title
      : prompt + '　' + Math.round(gap) + '\u00a0m'
    $('navigate').classList.toggle('now', timber || roll ? cue : d < 7 && k !== 'path')
    $('atlasOpen').textContent =
      (w.map.short ? km(q.covered) : q.carry || w.campaign.reward + ' ' + q.delivered + '/' + w.metrics.total) +
      '　' +
      pct(q.covered, w.metrics.length)
    if (w.map.dodge || r.ride?.active || r.ride?.down) {
      const ride = r.ride,
        a = ride.attack
      if (w.map.dodge)
        $('atlasOpen').textContent =
          (ride.count >= ride.waves.length && !ride.passed
            ? '追加袭击'
            : '袭击 ' +
              Math.min(ride.count + (ride.active ? 1 : 0), ride.waves.length) +
              '/' +
              ride.waves.length) +
          '　' +
          pct(q.covered, w.metrics.length)
      if (ride.active) {
        const left = a.duration - a.time
        const key = a.style === 'eagle' ? (touch ? '翻滚' : 'J 翻滚') : touch ? '跳跃' : '空格跳跃'
        const now = a.style !== 'hand' && left <= (a.style === 'eagle' ? 0.56 : 0.74)
        const wording =
          a.style === 'hand'
            ? a.locked
              ? (a.type === 'hand' ? '大手' : '触手') + '锁定 · 急停或离开红圈'
              : foes[a.type][0] + ' · 准备变向'
            : now
              ? (touch ? '现在' : '现在按 ') + key + '！'
              : foes[a.type][0] + (a.style === 'eagle' ? ' · 侧移或 ' : ' · ') + key
        $('navigate').querySelector('span').textContent =
          wording + '　' + Math.max(0.1, left).toFixed(1) + ' 秒'
      }
      if (w.map.dodge && q.done && !ride.passed && !ride.active && dist(q.goal, r) < 14)
        $('navigate').querySelector('span').textContent = '等待下一波，躲满 3 次再过门'
      $('navigate').hidden = r.done || !!r.crash || !!ride.down || !!r.flight
    }
    $('atlasOpen').classList.toggle('attacking', !!r.ride?.active)
    $('navigate').classList.toggle('attacking', !!r.ride?.active)
    $('atlasOpen').style.setProperty('--done', pct(q.covered, w.metrics.length))
    $('use').hidden = !active
    if (active) $('use').querySelector('span').textContent = title
  }
}
