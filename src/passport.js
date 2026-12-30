import { account, authenticate, saveTeam } from './profile.js'
import { journal, levelOf, trails } from './journal.js'
import { paces, paceOf, regions, foes } from './waves.js'
import { portraits } from './panels.js'
import { worlds } from './worlds.js'
import { destination } from './journeys.js'
import { sprintCup } from './trials.js'
import { resumeData } from './atlas.js'
import { treasureStats } from './score.js'
import { wardrobe } from './purse.js'

const $ = (id) => document.getElementById(id)
const pressed = (id, b) => $(id).setAttribute('aria-pressed', String(b))
const instructions = {
  easy: '袭击较少，提前预警，坐骑更稳。',
  normal: '途中有突袭，注意地面的红色预警。',
  hard: '突袭更密集，留给你反应的时间更短。',
}
const guide = { monster: '跳跃', eagle: '翻滚', hand: '锁定后变向' }
const levelTag = (b) => 'Lv.' + levelOf(b)
export function passport({ game, bind, setMode, mode, go }) {
  const team = game.options
  const scope = account.lan ? '局域网试玩' : account.website ? '本站' : '本机'
  if (account.lan) $('accountLocation').textContent = '本次试玩使用独立的局域网账号，与网站账号分开。'
  if (account.website)
    $('accountLocation').textContent =
      '账号和存档保存在本站服务器。请使用专用密码，公用设备上玩完请退出登录。'
  let register = false,
    busy = false
  function refresh() {
    const book = journal()
    $('avatar').src = portraits[team.bird]
    $('profileOpen').querySelector('span').textContent = account.user || '我的档案'
    $('profileOpen').title = (account.user || '游客') + ' · 我的档案、个人积分和计时赛'
    $('profileOpen').classList.toggle('guest', !account.user)
    $('miniLevel').textContent = account.user ? levelTag(book) : '游客'
    $('accountOpen').hidden = !account.online
    $('accountOpen').textContent = account.user ? '切换账号' : '登录 / 注册'
  }
  function status() {
    $('storageWarning').hidden = !account.problem
    $('storageWarning').textContent = account.problem
    if (mode() !== 'profile' || busy || !$('loginPage').hidden) return
    $('profileNote').textContent =
      account.problem ||
      (account.user
        ? account.pending
          ? '正在保存…'
          : '已保存到' + scope + '账号'
        : account.online
          ? '游客进度和积分保存在当前浏览器，注册时可复制到新账号。'
          : account.website
            ? '游客模式 · 本站未连接档案服务，进度仅保存在当前浏览器。'
            : '游客模式 · 双击「启动冒险.cmd」可使用本机账号。')
  }
  function difficulty() {
    const id = paceOf(team.pace)
    for (const p in paces) pressed(p, p === id)
    $('explainPace').textContent = instructions[id] + ' 已有存档沿用原难度。'
  }
  function slots(b) {
    $('routeSlots').replaceChildren()
    for (const world of worlds) {
      const w = destination(world, true)
      const s = resumeData(w)
      const level = s ? paceOf(s.ride?.pace ?? team.pace) : paceOf(team.pace)
      const where = s
        ? Math.floor((w.metrics.metres[s.next - 1] * 100) / w.metrics.length) +
          '% · ' +
          w.map.route[s.next - 1].name
        : regions[w.id].map((k) => foes[k][0]).join(' / ')
      const row = document.createElement('button')
      row.id = 'resume-' + w.id
      const rank = b.records[w.id + '-' + level] || 0
      row.innerHTML =
        '<i></i><span>' +
        w.name +
        '<em>' +
        paces[level][0] +
        '</em><small>' +
        where +
        '</small></span><b>' +
        '★'.repeat(rank) +
        '☆'.repeat(3) +
        '</b><strong>' +
        (s ? '继续' : '出发') +
        ' ›</strong>'
      row.querySelector('i').style.backgroundImage = 'var(--' + w.id + '-img)'
      $('routeSlots').append(row)
      row.addEventListener('click', () => {
        if (!busy) go(world)
      })
    }
  }
  function races(b) {
    const track = $('raceTrack')
    track.replaceChildren()
    for (const world of worlds) {
      const row = document.createElement('div')
      const label = document.createElement('b')
      label.style.backgroundImage = 'linear-gradient(transparent,#03374cc7),var(--' + world.id + '-img)'
      label.textContent = world.name
      row.append(label)
      for (const race of sprintCup.filter((t) => t.world === world.id)) {
        const place = document.createElement('button'),
          result = b.races[race.id],
          stars = result?.stars || 0
        place.id = 'cup-' + race.id
        place.innerHTML =
          '<span>' +
          race.name +
          '</span><small>' +
          (result?.course === race.course
            ? '最佳 ' + result.time.toFixed(2) + ' 秒'
            : '目标 ' + race.par + ' 秒') +
          '</small><strong>' +
          '★'.repeat(stars) +
          '☆'.repeat(3 - stars) +
          '</strong>'
        place.addEventListener('click', () => {
          if (!busy) go(world, race)
        })
        row.append(place)
      }
      track.append(row)
    }
  }
  function collection(b) {
    const n = Object.values(b.records).reduce((x, y) => x + y, 0)
    $('trophies').textContent = '★ ' + n + '/36　通关 ' + b.clears + ' 次　连续闪避最高 ' + b.best + ' 次'
    $('fieldGuide').replaceChildren()
    for (const id in regions) {
      const group = document.createElement('div')
      const picture = document.createElement('i')
      picture.style.backgroundImage = 'var(--' + id + '-img)'
      group.append(picture)
      for (const type of regions[id]) {
        const [name, style] = foes[type]
        const line = document.createElement('small')
        if (b.species[type]) line.className = 'seen'
        line.textContent = (b.species[type] ? '✓ ' : '○ ') + name + ' · ' + guide[style]
        group.append(line)
      }
      $('fieldGuide').append(group)
    }
    for (const id in trails) {
      const [label, level] = trails[id],
        locked = level > levelOf(b)
      $(id).textContent = label + (locked ? ' Lv.' + level : '')
      $(id).disabled = locked
      pressed(id, id === (team.trail || 'dust'))
    }
  }
  function cancelLogin() {
    account.inviteCode = null
    account.friendLogin = false
  }
  function page(tab) {
    const signed = !!account.user,
      auth = tab === 'auth'
    $('profilePages').hidden = auth
    $('loginPage').hidden = !auth
    $('tripPage').hidden = tab !== 'trips'
    $('racePage').hidden = tab !== 'races'
    pressed('showRaces', tab === 'races')
    $('stampPage').hidden = tab !== 'stamps'
    pressed('showTrips', tab === 'trips')
    pressed('showStamps', tab === 'stamps')
    $('profileTitle').textContent = account.user || '游客档案'
    $('rank').hidden = $('xp').hidden = auth
    $('authHint').hidden = !auth
    $('accountActions').hidden = auth || !account.online
    $('signOut').hidden = !signed
    $('signIn').textContent = $('accountOpen').textContent
    $('password').value = ''
    $('profileNote').textContent = ''
    status()
  }
  function open() {
    const b = journal()
    setMode('profile')
    $('passportPhoto').querySelector('img').src = portraits[team.bird]
    const stats = treasureStats()
    const wallet = wardrobe()
    $('profileBalance').textContent = wallet.coins.toLocaleString('zh-CN')
    $('profileRounds').textContent = wallet.rounds.toLocaleString('zh-CN') + ' 局'
    $('pointTotal').textContent = stats.points.toLocaleString('zh-CN')
    $('treasureTotal').textContent = stats.found + ' / ' + stats.total
    $('rank').querySelector('b').textContent = levelTag(b)
    $('rank').querySelector('span').textContent = (b.xp % 100) + ' / 100 经验'
    $('xp').querySelector('i').style.width = (b.xp % 100) + '%'
    slots(b)
    races(b)
    difficulty()
    collection(b)
    page('trips')
    $('profile').scrollTop = 0
  }
  function loginTab(value) {
    register = value
    page('auth')
    pressed('loginTab', !value)
    pressed('registerTab', value)
    $('copyOption').hidden = !value || !!account.user
    $('profileTitle').textContent = value
      ? '新建玩家档案'
      : account.user
        ? '切换账号'
        : '登录' + scope + '账号'
    const points = wardrobe().coins
    $('authHint').textContent = account.user
      ? '当前玩家 · ' + account.user
      : !value
        ? '登录后自动读取进度、积分和宝藏。'
        : points
          ? '勾选下方选项，带上衣橱、进度和 ' + points + ' 积分。'
          : '每位玩家都有独立的进度和积分。'
    $('backProfile').textContent = account.user ? '返回我的档案' : '返回游客档案'
    if (account.lan) {
      $('authHint').textContent = '局域网试玩连接未加密。请只在信任的网络使用，注册独立的试玩账号和专用密码。'
      $('authHint').style.color = '#974203'
    }
    $('submitLogin').textContent = value ? '注册并登录' : account.user ? '切换账号' : '登录'
    if (account.inviteCode) {
      $('profileTitle').textContent = '好友邀请'
      if (!account.lan) $('authHint').textContent = '登录或注册后，直接进入朋友的森林。'
      $('submitLogin').textContent = value ? '注册并加入世界' : '登录并加入世界'
    }
    $('password').autocomplete = value || account.lan ? 'new-password' : 'current-password'
    $('username').focus()
  }
  async function enter(method) {
    if (busy) return
    $('profileNote').textContent = '正在连接…'
    busy = true
    $('profile').querySelector('article').inert = true
    try {
      await authenticate(method, $('username').value, $('password').value, $('copyGuest').checked)
    } catch (e) {
      busy = false
      $('profile').querySelector('article').inert = false
      $('profileNote').textContent = e.message
      $('password').value = ''
    }
  }
  bind('profileOpen', open)
  bind('accountOpen', () => {
    open()
    loginTab(false)
  })
  bind('profileClose', () => {
    if (busy) return
    cancelLogin()
    $('loginForm').reset()
    setMode('menu')
    refresh()
  })
  window.addEventListener('profilechange', status)
  window.addEventListener('keydown', (e) => {
    if (mode() !== 'profile' || e.key !== 'Escape' || e.isComposing || busy) return
    e.preventDefault()
    if (!$('loginPage').hidden) backFromLogin()
    else $('profileClose').click()
  })
  bind('showTrips', () => page('trips'))
  bind('showRaces', () => page('races'))
  bind('showStamps', () => page('stamps'))
  bind('signIn', () => loginTab(false))
  bind('loginTab', () => loginTab(false))
  bind('registerTab', () => loginTab(true))
  function backFromLogin() {
    cancelLogin()
    page('trips')
  }
  bind('backProfile', backFromLogin)
  bind('signOut', () => enter('logout'))
  $('loginForm').addEventListener('submit', (e) => {
    e.preventDefault()
    enter(register ? 'register' : 'login')
  })
  for (const id in paces)
    bind(id, () => {
      team.pace = id
      saveTeam(team)
      difficulty()
      slots(journal())
    })
  for (const id in trails)
    bind(id, () => {
      if (id === 'dust') delete team.trail
      else team.trail = id
      saveTeam(team)
      collection(journal())
    })
  status()
  return refresh
}
