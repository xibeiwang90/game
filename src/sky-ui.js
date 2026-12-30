import { storage } from './profile.js'
import { treasureStats } from './score.js'
import { supportsFlight, flightControl, chest } from './soar.js'
import { LAUNCH_COST, SEED_BOOST, savedStamina } from './endurance.js'
import { enduranceHud } from './endurance-ui.js'
import { ground } from './course.js'
import { hitWood, occupied } from './timber-collision.js'
import { chart as terrainChart } from './minimap.js'

const $ = (id) => document.getElementById(id)
const key = (w) => 'parrot-sky-v1-' + w.id
const touch = matchMedia('(pointer:coarse)').matches
function saved(w) {
  try {
    const d = JSON.parse(storage.getItem(key(w)))
    if (d && Array.isArray(d.rings) && Array.isArray(d.picked)) return d
  } catch {}
}
export function saveSky(w, r) {
  if (!w.map.open || r?.multiplayer) return
  if (!r || r.vitals?.out) {
    storage.removeItem(key(w))
    return
  }
  if (!r.started && !r.pointId) return
  // Resume in the air if the player left in mid-flight. Ground saves are
  // always a safe checkpoint, never a half-completed roll or a collision.
  let at = r.checkpoint
  if (
    r.wing ||
    (!r.air &&
      !r.crash &&
      !r.ride.down &&
      !r.spin &&
      r.land &&
      !r.recovery &&
      !hitWood(r.wood, r.x, r.y, r.z, 3.5, 0.07) &&
      !occupied(r, r.x, r.y, r.z))
  )
    at = { x: r.x, y: r.y, z: r.z, heading: r.heading, wing: !!r.wing }
  storage.setItem(
    key(w),
    JSON.stringify({
      pointId: r.pointId,
      stamina: r.stamina,
      stalled: r.wing?.stalled,
      landing: r.wing?.landing,
      rings: [...r.rings],
      picked: [...r.picked],
      shieldCharge: r.mischief?.charge,
      vitality: r.vitals?.saved,
      at,
      focus: r.focus,
      checkpoint: r.checkpoint,
      spills: r.ride.spills,
      age: r.age,
    }),
  )
}
export function resumeSky(w, r) {
  const data = saved(w)
  if (!data) return false
  const { at, checkpoint: cp } = data
  r.pointId = data.pointId
  r.stamina = savedStamina(data.stamina)
  r.rings = new Set(data.rings.filter((i) => Number.isInteger(i) && w.map.rings[i]))
  r.focus =
    w.map.rings[data.focus] && !r.rings.has(data.focus)
      ? data.focus
      : w.map.rings.findIndex((p, i) => !r.rings.has(i))
  // A previous build may have saved the player inside a newly solid rim
  // or support. Restore credit first, then validate the saved body pose.
  const clear = (p) => {
    const land = ground(p.x, p.z, w.map)
    if (land && p.y < land.y - 0.001) return false
    const pose = p.wing ? { ...r, land, wing: { age: 1 } } : r
    return !hitWood(r.wood, p.x, p.y, p.z) && !occupied(pose, p.x, p.y, p.z)
  }
  const valid = (p) =>
    p &&
    [p.x, p.y, p.z, p.heading].every(Number.isFinite) &&
    p.x >= w.map.bounds.left &&
    p.x <= w.map.bounds.right &&
    p.z >= w.map.bounds.near &&
    p.z <= w.map.bounds.far &&
    p.y >= -2 &&
    p.y < w.map.ceiling &&
    clear(p)
  const onGround = (p) => valid(p) && Math.abs(ground(p.x, p.z, w.map)?.y - p.y) < 0.1
  if (onGround(cp)) r.checkpoint = { x: cp.x, y: cp.y, z: cp.z, id: cp.id, heading: cp.heading }
  const pos = (at?.wing ? valid(at) : onGround(at)) ? at : r.checkpoint
  r.x = pos.x
  r.y = pos.y
  r.z = pos.z
  r.heading = pos.heading
  r.land = ground(r.x, r.z, w.map)
  r.lastFloor = r.land?.y ?? r.checkpoint.y
  if (pos.wing) {
    r.air = true
    r.wing = {
      age: 1,
      lift: 0,
      trim: null,
      landing: !r.stamina || data.landing === true,
      exhausted: !r.stamina,
      stalled: !r.stamina && Number.isFinite(data.stalled) ? Math.max(0, data.stalled) : 0,
    }
  }
  if (r.mischief && Number.isInteger(data.shieldCharge))
    r.mischief.charge = Math.max(0, Math.min(8, data.shieldCharge))
  r.vitals?.restore(data.vitality)
  r.picked = new Set(data.picked.filter((i) => Number.isInteger(i) && w.map.seeds[i]))
  r.ride.spills = Number.isSafeInteger(data.spills) ? data.spills : 0
  r.age = Number.isFinite(data.age) ? data.age : 0
  r.intro = 2
  r.started = true
  return true
}

export function setupSky(w) {
  const d = saved(w)
  for (const id of ['start', 'howStart'])
    $(id).querySelector('span').textContent = d ? '继续探索' : w.map.title
  $('itinerary').innerHTML =
    '<span>空域图</span>' + (w.distance / 1000).toFixed(1) + ' 公里 · ' + w.map.rings.length + ' 环'
  $('how').querySelectorAll('p span')[2].innerHTML = touch
    ? '<b>地面和空中</b>长按跳跃蓄力，松手跳得更高。起飞后跳跃和翻滚改为升降。'
    : '<b>地面和空中</b>按住空格蓄力，松开起跳，J 翻滚。飞行时空格上升、J 下降。'
  $('routeHelp').textContent =
    '耐力达到 ' +
    LAUNCH_COST +
    '% 可起飞。走动恢复，吃麻籽 +' +
    SEED_BOOST +
    '%，耗尽会滑翔。' +
    (touch
      ? '点起飞，长按上升或下降，再点落地。点导航对准风环。'
      : 'K 起飞或落地，空格上升，J 下降。C 对准风环、辅助调高，M 选目的地。')
}

export function skyHud(r, look) {
  const map = r.map,
    air = !!r.wing,
    supported = supportsFlight(map)
  const gliding = !!r.wing?.exhausted
  const resting = !air && r.stamina < LAUNCH_COST
  const ready = flightControl(r)
  enduranceHud(r, supported)
  const button = $('takeoff')
  // Keep the thumb target in place during jumps, rolls and recovery.
  if (button.hidden === supported) button.hidden = !supported
  const verb = gliding ? '滑翔' : resting ? '回力中' : air ? (r.wing.landing ? '平飞' : '落地') : '起飞'
  button.classList.toggle('fatigued', resting || gliding || !ready)
  if (button.lastElementChild.textContent !== verb) button.lastElementChild.textContent = verb
  if (document.body.dataset.air !== String(air)) {
    document.body.dataset.air = String(air)
    $('roll').lastChild.textContent = air ? '下降' : '翻滚'
  }
  const jumpLabel = gliding ? '滑翔' : air ? '上升' : '跳跃'
  if ($('jump').lastChild.textContent !== jumpLabel) $('jump').lastChild.textContent = jumpLabel
  $('jump').classList.toggle('fatigued', gliding)
  if (air) {
    $('guide').hidden = true
    $('balance').hidden = true
    $('airHelp').textContent = gliding
      ? touch
        ? '滑翔 · 转向'
        : '滑翔中 · 转向找落脚点'
      : '高度 ' + Math.round(r.y + chest) + ' m' + (touch ? '' : '　空格 ↑　J ↓')
  }
  $('airHelp').hidden = !air
  if (!map.open) return
  const next = r.target,
    number = r.rings.size
  $('quest').textContent = next ? '风环　' + number + ' / ' + map.rings.length : '全部风环已点亮'
  $('atlasOpen').textContent = '空域图'
  $('atlasOpen').style.setProperty('--done', (number * 100) / map.rings.length + '%')
  $('navigate').hidden = !next || !!r.crash || !!r.ride.down
  if (!next) return
  const dx = next.x - r.x,
    dz = next.z - r.z,
    dy = next.y - r.y - chest
  const degrees = Math.round(((Math.atan2(dx, -dz) - look.yaw) * 180) / Math.PI)
  $('needle').style.transform = 'rotate(' + degrees + 'deg)'
  const distance = Math.round(Math.hypot(dx, dz))
  const hint = gliding
    ? '找陆地'
    : resting
      ? '走动恢复'
      : !air
        ? touch
          ? '点起飞'
          : 'K 起飞'
        : Math.abs(dy) < 2
          ? '平飞'
          : (dy > 0 ? '↑ ' : '↓ ') + Math.round(Math.abs(dy)) + 'm'
  const safe = $('trouble').hidden && ready
  $('navigate').querySelector('span').textContent =
    (next.name || '风环 ' + (r.focus + 1)) + ' · ' + distance + 'm' + (safe ? '　' + hint : '')
  $('navigate').classList.toggle('now', safe && distance < 20)
}

export function chartSky(w, r) {
  const c = $('atlasMap'),
    box = c.getBoundingClientRect(),
    ctx = c.getContext('2d')
  const a = terrainChart(w),
    m = w.map
  c.width = box.width * 2
  c.height = box.height * 2
  const k = Math.min((c.width - 32) / a.width, (c.height - 32) / a.height)
  const X = (x) => (x - a.left - a.width / 2) * k + c.width / 2,
    Z = (z) => (z - a.top - a.height / 2) * k + c.height / 2
  ctx.drawImage(a.layer, X(a.left), Z(a.top), a.width * k, a.height * k)
  ctx.beginPath()
  ctx.moveTo(X(0), Z(2.8))
  for (const p of m.rings) ctx.lineTo(X(p.x), Z(p.z))
  ctx.lineWidth = 3
  ctx.setLineDash([6, 4])
  ctx.strokeStyle = '#fff7c4'
  ctx.stroke()
  ctx.setLineDash([])
  function dot(p, tint, radius, txt) {
    ctx.beginPath()
    ctx.arc(X(p.x), Z(p.z), radius, 0, Math.PI * 2)
    ctx.fillStyle = tint
    ctx.fill()
    ctx.lineWidth = 2.4
    ctx.strokeStyle = '#05475b'
    ctx.stroke()
    if (txt) {
      ctx.font = 'bold 18px Arial'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = '#07485e'
      ctx.fillText(txt, X(p.x), Z(p.z) + 0.5)
    }
  }
  let n = 0
  m.rings.forEach((p, i) =>
    dot(
      p,
      r.rings.has(i) ? '#49f9c8' : i === r.focus ? '#ffd02a' : '#fff1ce',
      p.name ? 15 : i === r.focus ? 11 : 6,
      p.name ? String(++n) : '',
    ),
  )
  dot(r, '#ff542f', 10)
}

export function skyStops(w, r, go, fromMenu) {
  const spots = $('stops')
  $('atlasTitle').textContent = w.map.title + ' · 空域图'
  $('detail').textContent =
    '推荐航线 ' +
    (w.distance / 1000).toFixed(1) +
    ' 公里　已点亮 ' +
    r.rings.size +
    '/' +
    w.map.rings.length +
    ' 环'
  $('atlasTip').textContent = fromMenu
    ? '金色为目标，薄荷色为已点亮的风环。起飞后可自由选择顺序。'
    : '选择未点亮的地标，或点地图中的风环导航。红点是你。'
  $('toPath').hidden = fromMenu
  $('toPath').textContent = '返回起点'
  $('backToGame').textContent = fromMenu ? '返回选关' : '继续探索'
  const routeTip = $('atlasTip').textContent
  const routeDetail = $('detail').textContent
  const gems = w.map.secrets
  const claimed = gems.filter((p) => r.foundSecrets.has(p.id)).length
  const progress = claimed + '/' + gems.length
  $('treasureTab').textContent = '寻宝线索　' + progress
  const panel = $('clueCards')
  panel.replaceChildren()
  for (const p of gems) {
    const earned = r.foundSecrets.has(p.id)
    const card = document.createElement('div')
    card.className = 'clue' + (earned ? ' found' : '')
    const kind = { jump: '蓄力跳', fly: '穿越', roll: '翻滚' }[p.kind]
    const tag = document.createElement('span')
    tag.textContent = earned ? '✓ 已找到' : '◆ ' + kind
    const score = document.createElement('b')
    score.textContent = '+' + p.points + ' 分'
    const clue = document.createElement('p')
    clue.textContent = earned ? p.name + ' · ' + p.zone : p.clue
    card.append(tag, score, clue)
    panel.append(card)
  }
  function showClues(show) {
    $('treasureTab').setAttribute('aria-pressed', String(show))
    $('flightTab').setAttribute('aria-pressed', String(!show))
    $('chart').hidden = show
    panel.hidden = !show
    $('atlasTitle').textContent = w.map.title + (show ? ' · 隐藏宝藏' : ' · 空域图')
    $('detail').textContent = show
      ? '本图发现 ' + progress + '　个人宝藏积分 ' + treasureStats().points
      : routeDetail
    $('atlasTip').textContent = show ? '寻找紫色标记，按提示完成动作。每件宝藏只计分一次。' : routeTip
    if (!show) chartSky(w, r)
  }
  $('treasureTab').onclick = () => showClues(true)
  $('flightTab').onclick = () => showClues(false)
  spots.replaceChildren()
  let n = 0
  w.map.rings.forEach((p, i) => {
    if (!p.name) return
    const li = document.createElement('li')
    const target = document.createElement('button')
    target.innerHTML = '<b>' + ++n + '</b>' + p.name
    li.classList.toggle('here', i === r.focus)
    li.classList.toggle('seen', r.rings.has(i))
    target.disabled = fromMenu || r.rings.has(i)
    target.onclick = () => go(i)
    li.append(target)
    spots.append(li)
  })
  showClues(false)
  $('atlasMap').onclick = fromMenu
    ? null
    : (e) => {
        const c = $('atlasMap'),
          box = c.getBoundingClientRect(),
          a = terrainChart(w)
        const k = Math.min((c.width - 32) / a.width, (c.height - 32) / a.height)
        const x = ((e.clientX - box.left - box.width / 2) * 2) / k + a.left + a.width / 2
        const z = ((e.clientY - box.top - box.height / 2) * 2) / k + a.top + a.height / 2
        let near = 26 / k,
          index = -1
        w.map.rings.forEach((p, i) => {
          const d = Math.hypot(p.x - x, p.z - z)
          if (d < near && !r.rings.has(i)) {
            near = d
            index = i
          }
        })
        if (index >= 0) go(index)
      }
}
