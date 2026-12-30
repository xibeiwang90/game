import { setupParty } from './party.js'
import { LAUNCH_COST, SEED_BOOST, LOW } from './endurance.js'
import { setupShop } from './shop.js'
import { beginRound, currentRound, finishRound } from './purse.js'
import { lifeDisplay, resultCard } from './life-ui.js'
import { KNOCKOUT } from './vitals.js'
import { rangeOf } from './ranges.js'
import { claimTreasure, treasureStats } from './score.js'
import { nearSecretHint } from './secrets.js'
import { resumeSky, saveSky, setupSky, skyHud } from './sky-ui.js'
import { passport } from './passport.js'
import { sprintCup, timed } from './trials.js'
import { finishRace, earn } from './journal.js'
import { account, storage, saveTeam, flush } from './profile.js'
import { takeInvite } from './invite-code.js'
import { contracts, goalLine, paces } from './waves.js'
import { Ride } from './evasion.js'
import { Run, smooth, dist, obstacleDistance, SPRINT, FULL_CHARGE, ground } from './course.js'
import { worlds, selectedWorld } from './worlds.js'
import { destination } from './journeys.js'
import { saveRoute, resumeData, setupRoute, travelUI } from './atlas.js'
import { createView, createRenderer } from './view.js'
import { Sound } from './audio.js'
import { createMap } from './minimap.js'
import { controls } from './controls.js'
import { preferences, foods } from './roster.js'
import { stories } from './tasks.js'
import { teamMenu, missions, medal, stamp } from './panels.js'

const $ = (id) => document.getElementById(id)
const sound = new Sound()
let world = selectedWorld(),
  renderer,
  drawMap
const team = preferences()
const game = new Run(onEvent, world.map, team)
const story = () => stories[world.id]
const nextWorld = () => worlds[(worlds.indexOf(world.base || world) + 1) % worlds.length]
const scoreKey = (w) =>
  team.open
    ? 'parrot-openscore-' + w.id
    : team.dodge
      ? 'parrot-dodge-v1-' + w.id
      : team.long
        ? 'parrot-voyages-' + w.id
        : team.story
          ? 'parrot-adventure-' + w.id
          : w.key
const transfer = () => (team.food === 'seed' ? '换籽' : '换乘')
const phrasing = (s) => s.replaceAll('换籽', transfer())
const mobile = matchMedia('(pointer:coarse)').matches

const input = controls(game, () => mode, {
  start,
  pause: () => {
    if (mode === 'play') pause()
    else if (mode === 'pause') setMode('play')
    else if (mode === 'help') home()
  },
  tip: notice,
})
let goalCount = 0,
  checkGoals = false
const completedGoals = () =>
  world.map.region && !world.map.race ? contracts(game).filter(([, n, target]) => n >= target).length : 0
let view,
  mode = 'loading',
  messageFor = 0,
  lastHint = '',
  elapsedWin = 0,
  fade = null,
  best = null
function record(key) {
  try {
    return JSON.parse(storage.getItem(key))
  } catch {
    return null
  }
}
function updateSceneLabels() {
  refreshProfile()
  best = record(scoreKey(world))
  document.body.dataset.race = String(!!world.map.race)
  $('winHome').lastChild.textContent = world.map.race ? '计时赛选关' : '选择场景'
  $('pauseHome').lastChild.textContent = world.map.race ? '计时赛选关' : '选择场景'
  document.body.dataset.dodge = String(!!team.dodge)
  document.body.dataset.story = String(team.story)
  $('total').textContent = '/ ' + world.map.seeds.length
  $('winner').textContent = team.dodge ? '成功突围！' : team.story ? story().end : world.win
  $('next').querySelector('span').textContent = '去' + nextWorld().name
  $('routeHelp').textContent = team.story
    ? story().intro +
      ' 跟着彩羽找伙伴，靠近后' +
      (mobile ? '点提示按钮' : '按 F') +
      '帮忙。完成三件心愿，穿过' +
      world.gate +
      '。'
    : phrasing(world.how)
  $('how').querySelectorAll('p span')[2].innerHTML = phrasing(
    mobile
      ? '<b>翻滚和跳跃</b>轻点跳跃，按住蓄力，松开跳得更高。箭头圈点跳跃换籽。'
      : '<b>翻滚和跳跃</b>轻点空格跳，按住蓄力，松开跳得更高。J 翻滚，箭头圈按空格换籽。',
  )
  $('world').setAttribute('aria-label', world.name + '，鹦鹉快跑 3D')
  for (const id of ['start', 'howStart'])
    $(id).querySelector('span').textContent = team.story ? story().title : world.cta
  setupRoute(world)
  document.body.dataset.open = String(!!world.map.open)
  if (world.map.open) {
    document.body.dataset.long = 'true'
    setupSky(world)
  }
  $('healthHelp').hidden = !!(world.map.dodge || world.map.race)
  $('staminaHelp').hidden = !!world.map.short
  $('guide').lastElementChild.innerHTML = game.trip ? '<kbd>C</kbd> 对准目标' : '滚轮调速'
  for (const w of worlds) {
    const btn = $('pick-' + w.id)
    const result = record(scoreKey(w))
    btn.setAttribute('aria-pressed', String(w.id === world.id))
    btn.setAttribute('aria-label', w.name)
    btn.classList.toggle('complete', !!result)
    btn.querySelector('.stamp')?.remove()
    if (team.story && result) {
      const icon = document.createElement('div')
      icon.className = 'stamp'
      icon.innerHTML = stamp(w)
      btn.append(icon)
    }
    btn.title = w.name
    if (!result) continue
    if ((team.dodge || world.map.short) && !result.metres) {
      btn.title += ' · 旧路线已通关'
      continue
    }
    const stat = team.dodge
      ? result.mistakes + ' 次失误'
      : result.score + ' / ' + (result.total ?? w.map.seeds.length) + ' 颗'
    btn.title += ' · 最佳 ' + stat + ' · ' + result.time + ' 秒'
  }
}
function setMode(next) {
  mode = next
  $('atlas').hidden = mode !== 'atlas'
  document.body.dataset.mode = next
  if (mode !== 'play') input.release()
  $('overlay').hidden = !['pause', 'win', 'help', 'lost'].includes(mode)
  for (const [id, name] of [
    ['how', 'help'],
    ['rest', 'pause'],
    ['win', 'win'],
    ['lost', 'lost'],
  ])
    $(id).hidden = mode !== name
  if (['pause', 'win', 'lost'].includes(mode)) {
    const round = currentRound(game)
    const button = $(mode + 'Points')
    button.hidden = !round
    if (round) button.querySelector('strong').textContent = '本局 +' + (round.seeds + round.bonus) + ' 积分'
  }
  if (mode === 'pause') {
    $('summary').textContent =
      (game.land?.name || world.name) +
      '　·　彩羽 ' +
      game.feathers.size +
      ' / 3　·　' +
      game.picked.size +
      ' 颗麻籽'
    $('quickHelp').textContent = mobile
      ? '左手推摇杆，推得越远越快。右手拖动画面转视角，走到箭头圈点跳跃换籽。'
      : 'WASD 移动，Shift 冲刺，X 慢走。滚轮调速，当前设为 ' +
        input.limit() +
        ' 米/秒。拖动或按 Q / E 调整视角，V 朝北。空格跳跃或换籽，J 翻滚。'
    $('quickHelp').textContent =
      phrasing($('quickHelp').textContent) +
      (team.story ? (mobile ? ' 靠近彩羽，点提示帮助伙伴。' : ' 靠近彩羽，按 F 帮助伙伴。') : '')
  }
  if (mode === 'pause' && world.map.short) {
    const help = mobile ? '靠近彩羽后点提示帮助伙伴。' : '靠近彩羽后按 F 帮助伙伴。'
    $('quickHelp').textContent =
      (mobile ? '点方向箭头对准目标，点进度条看全图。' : '按 C 对准下个路标，M 看全图。') +
      (team.story ? help : '沿路收集三根彩羽。') +
      '返回选关会结束本局。'
  }
  if (mode === 'pause') {
    $('toggleLook').textContent = '镜头 · ' + (team.freeLook ? '手动' : '跟随')
    $('toggleRide').hidden = !!team.long || !!team.open
    $('crossWorld').hidden = (!team.open && !world.map.region) || !!world.map.race
    $('crossWorld').textContent = team.open ? '去长途冒险' : '去飞行大地图'
    if (team.open) {
      $('summary').textContent =
        world.map.title +
        ' · 风环 ' +
        game.rings.size +
        '/' +
        world.map.rings.length +
        ' · 摔倒 ' +
        game.ride.spills +
        ' 次'
      $('quickHelp').textContent =
        (mobile
          ? '点起飞，按住上升或下降，点落地。点箭头对准风环。'
          : 'K 起飞或落地，空格上升，J 下降，Shift 加速。C 对准风环并辅助调高，M 选择航点。') +
        (mobile ? '点紫宝石看寻宝线索。' : '按 T 看寻宝线索。') +
        '重新开始保留宝藏积分，重置本图风环和麻籽。'
    }
    $('toggleRide').textContent = '坐骑平衡 · ' + (game.ride ? '已开启' : '已关闭')
    if (world.map.region) {
      $('summary').textContent =
        paces[game.ride.pace][0] +
        ' · 闪避 ' +
        game.ride.avoided +
        ' 次 · 被击中 ' +
        game.ride.hits +
        ' 次 · 摔倒 ' +
        game.ride.spills +
        ' 次'
      $('quickHelp').textContent =
        goalLine(game) +
        '。' +
        (mobile
          ? '点起飞，长按上升或下降。点落地后做任务。'
          : 'K 起降，空格上升，J 下降。C 对准路标，M 看全图，落地后按 F 互动。') +
        '回选关可续玩，重新开始会重置本局。'
    }
    if (world.map.race) {
      $('quickHelp').textContent =
        '★ 冲过拱门　★ ' +
        world.map.race.par +
        ' 秒内完成　★ 无失误。' +
        (mobile ? '点箭头对准路标。' : '按 C 对准路标，Shift 加速。') +
        '退出后可重新挑战。'
    }
    if (team.dodge) {
      $('summary').textContent =
        '闪避 ' + game.ride.avoided + '次　被击中 ' + game.ride.hits + '次　摔倒 ' + game.ride.spills + '次'
      $('quickHelp').textContent =
        (mobile ? '点箭头对准路线。' : 'C 对准路线。') +
        '迎战全部袭击，至少躲过 3 次。猛禽靠近时翻滚，毛刺怪靠近时跳跃，大手锁定后离开红圈。急转失衡时松开方向。'
    }
  }
  if (mode === 'pause')
    $('quickHelp').textContent += mobile ? ' 长按跳跃蓄力，松手起跳。' : ' 按住空格蓄力，松开起跳。'
  if (mode === 'pause' && (world.map.open || (world.map.region && !world.map.race)))
    $('quickHelp').textContent +=
      ' 耐力 ' + Math.floor(game.stamina) + '/100，走动恢复，吃麻籽 +' + SEED_BOOST + '。'
  if (mode === 'pause' && game.vitals)
    $('quickHelp').textContent += ' 星星 ' + game.vitals.stars + '/4，捡带加号的星星补血，归零后本局重开。'
  sound.music((mode === 'play' || mode === 'quest') && !game.done)
}
function notice(str, duration = 1.3) {
  $('message').textContent = str
  messageFor = duration
}
function refreshTreasure() {
  const { ids, points } = treasureStats()
  game.foundSecrets = ids
  $('treasureScore').textContent = points + ' 分'
  $('treasureButton').setAttribute('aria-label', '宝藏积分 ' + points + ' 分，查看寻宝线索')
}
function start() {
  if (game.multiplayer || mode === 'party' || mode === 'faint') return
  const resume = mode === 'menu' || mode === 'help'
  const data = resume ? resumeData(world) : null
  if (!view) return
  sound.unlock()
  sound.music(false, true)
  sound.cue('tap')
  input.reset()
  saveTeam(team)
  const preview = resume && world.map.region ? game.ride.seed : null
  game.reset()
  game.beginAdventure(world.id)
  if (preview !== null && !data) game.ride.restore({ seed: preview })
  if (game.trip && !resume) saveRoute(world)
  acc = 0
  view.event('reset', game)
  if (game.trip && data && game.trip.restore(data, ground)) {
    input.look.align(game.heading)
    game.intro = 2
    game.started = true
    view.event('reset', game)
    notice('已回到' + game.trip.current.name, 1.24)
  } else notice(team.long ? world.campaign.intro : team.story ? story().intro : '', team.story ? 3.5 : 0)
  if (world.map.open) {
    refreshTreasure()
    $('use').hidden = true
    if (!resume) saveSky(world)
    if (resume && resumeSky(world, game)) {
      input.look.align(game.heading)
      view.event('reset', game)
      notice('继续探索 · ' + world.map.title, 1.4)
    } else notice(mobile ? '点起飞穿环 · 点紫宝石看寻宝线索' : 'K 起飞 · C 对准风环 · T 寻宝线索', 3)
  }
  if (team.dodge) notice(mobile ? '推摇杆前进，点箭头对准路线' : 'W 前进 · C 对准路线 · J 翻滚 · 空格跳跃', 4)
  if (world.map.race) {
    input.look.align(game.heading)
    notice(world.map.race.name + ' · ' + world.map.race.par + ' 秒内冲过拱门', 2.5)
  }
  beginRound(game, world)
  if (world.map.open) saveSky(world, game)
  else if (world.map.region) saveRoute(world, game)
  shop.begin()
  elapsedWin = 0
  goalCount = completedGoals()
  checkGoals = false
  $('score').textContent = String(game.picked.size)
  setMode('play')
  updateHud(0)
}
async function home() {
  if (world.map.race) {
    await select(world.base)
    if (mode === 'menu') {
      $('profileOpen').click()
      $('showRaces').click()
    }
    return
  }
  if (mode === 'pause' && game.trip) saveRoute(world, game)
  if (mode === 'pause' && world.map.open) saveSky(world, game)
  input.reset()
  game.reset()
  view.event('reset', game)
  updateSceneLabels()
  setMode('menu')
}
function pause() {
  if (game.multiplayer) {
    if (mode === 'play') party.panel()
    return
  }
  if (mode === 'play' && !game.done) {
    if (world.map.region) saveRoute(world, game)
    if (world.map.open) saveSky(world, game)
    setMode('pause')
    flush()
  }
}
function onEvent(name, p) {
  view.event(name, game, p)
  sound.cue(name === 'feather' ? 'checkpoint' : name, game.picked.size)
  if (game.multiplayer) {
    if (name === 'respawn') party.respawn()
    if (name === 'pickup') {
      $('score').animate([{ transform: 'scale(1.3)' }, { transform: 'scale(1)' }], { duration: 210 })
      return
    }
    if (name === 'secret' || name === 'finish') return
  }
  if (name === 'hurt' || name === 'heal') {
    const healed = name === 'heal'
    if (world.map.open) saveSky(world, game)
    if (world.map.region) saveRoute(world, game)
    if (healed) notice('生命星 +1　·　' + p.stars + ' / 4', 1.45)
    else if (!p.stars) {
      finishRound(game, 'lost')
      flush()
      setMode('faint')
    }
    if (healed) sound.cue('checkpoint')
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
      $('lifeFlash').animate(
        [
          { opacity: 0.88, color: healed ? '#39ffd6' : '#ff314c' },
          { opacity: 0, color: healed ? '#39ffd6' : '#ff314c' },
        ],
        { duration: 430 },
      )
    return
  }
  if (name === 'pickup' || name === 'shield' || name === 'mischief') {
    shop.event(name, p)
    if (world.map.region && !world.map.race) saveRoute(world, game)
    if (world.map.open && name === 'shield') saveSky(world, game)
    if (name !== 'pickup') return
  }
  if (name === 'secret') {
    const bonus = claimTreasure(p.id)
    if (!bonus) return
    refreshTreasure()
    saveSky(world, game)
    flush()
    sound.cue('checkpoint')
    notice('发现「' + p.name + '」　+' + bonus + ' 分', 2.45)
    $('treasureButton').animate([{ scale: 1 }, { scale: 1.12 }, { scale: 1 }], { duration: 380 })
    return
  }
  if (world.map.open && ['pickup', 'spill', 'ring', 'perch', 'crash'].includes(name)) saveSky(world, game)
  if (name === 'ring') {
    const left = world.map.rings.length - game.rings.size
    if (!left) notice('风环全亮啦！可以继续自由探索', 4)
    else if (p.name || game.rings.size === 1)
      notice((p.name || '穿环成功') + ' · ' + game.rings.size + ' / ' + world.map.rings.length, 1.23)
    sound.cue('evade')
    return
  }
  if (name === 'lowEnergy') {
    notice('耐力偏低 · 找地方落脚，吃麻籽补充', 2)
    return
  }
  if (name === 'tired') {
    notice('耐力不足 ' + LAUNCH_COST + '% · 走动恢复，吃麻籽 +' + SEED_BOOST + '%', 1.6)
    return
  }
  if (name === 'glide' || name === 'seekLand' || name === 'safeReturn') {
    if (world.map.open) saveSky(world, game)
    if (name === 'safeReturn') notice('已回到安全点 · 走动恢复耐力', 1.8)
    else notice(name === 'glide' ? '耐力耗尽 · 转向滑翔寻找落脚点' : '这里无法落地 · 请移向地面', 1.9)
    return
  }
  if (name === 'takeoff') {
    if (!mobile && game.map.open) notice('', 0)
    else notice(mobile ? '按住上升或下降，点落地收翼' : '空格上升 · J 下降 · K 落地', 1.6)
    sound.cue('jump')
    return
  }
  if (name === 'roof') {
    notice('飞到空地再收翼', 1.45)
    return
  }
  if (name === 'water') {
    notice('下方没有落脚点，飞到陆地再降落', 1.7)
    return
  }
  if (name === 'refuel') {
    notice('麻籽补充了耐力 · 可以继续飞行', 1.3)
    return
  }
  if (name === 'perch') {
    if (game.stamina <= LOW) notice('平稳落地 · 走动或吃麻籽恢复耐力', 1.6)
    sound.cue('land')
    return
  }
  if (name === 'crash') {
    input.release()
    if (world.map.region) saveRoute(world, game)
    const impact = {
      rail: '撞到护栏啦！减速绕行，矮栏可以跳过',
      ring: '碰到环边啦！对准圆心再穿过',
      building: '撞到建筑啦！沿着墙边绕过去',
      furniture: '撞到家具啦！减速绕行或提前跳起',
      solid: '撞上障碍啦！先减速再转弯',
    }[p]
    if (impact) {
      notice(impact, 1.62)
      return
    }
    if (!world.map.trees && (p === 'gate' || p === 'log')) {
      notice(p === 'gate' ? '撞到横梁啦！靠近时翻滚' : '撞上矮障碍！提前跳起或绕行', 1.55)
      return
    }
    const action =
      p === 'gate'
        ? mobile
          ? '低枝下要翻滚'
          : '靠近低枝时按 J 翻滚'
        : p === 'log'
          ? mobile
            ? '跳过倒木'
            : '靠近倒木时按空格跳跃'
          : '换个方向绕过树干'
    notice('撞树啦！' + action, 1.56)
    return
  }
  const upgrade = !game.multiplayer && earn(game, name, p)
  if (['progress', 'feather', 'evade', 'pickup'].includes(name)) checkGoals = true
  if (world.map.region && ['spill', 'evade'].includes(name)) saveRoute(world, game)
  if (name === 'progress' || name === 'part') {
    saveRoute(world, game)
    if (name === 'part' || p.message) sound.cue('pickup', game.trip.parts)
    if (p.message) notice(p.message, 1.66)
    if (upgrade) notice((p.message || '抵达路标') + ' · Lv.' + upgrade, 1.36)
    return
  }
  if (name === 'warning') notice('', 0)
  if (upgrade && name !== 'finish') notice('升到 Lv.' + upgrade + '！', 1.3)
  if (name === 'savedTilt' && !game.ride.active) notice('稳住了！', 0.85)
  if (name === 'evade')
    notice(
      world.map.region
        ? upgrade
          ? '闪避成功 · 升到 Lv.' + upgrade + '！'
          : game.ride.streak > 1
            ? '连续闪避 × ' + game.ride.streak
            : '闪避成功！'
        : game.ride.passed
          ? '突破包围，冲向终点！'
          : game.ride.avoided <= 3
            ? '闪避成功！收获彩羽 ' + game.ride.avoided + '/3'
            : '漂亮的闪避！',
      1.2,
    )
  if (name === 'spill')
    notice(
      {
        balance: '摔倒了！转弯前先减速',
        eagle: '被鹰爪击中！快靠近时翻滚',
        hand: '被抓住啦！红圈锁定后变向',
        monster: '被撞翻啦！试试跳过去',
        toy: '撞上发条车啦！快靠近时跳跃',
        fox: '雪狐扑来时跳跃',
        owl: '雪鸮靠近时翻滚',
        crab: '跳过巨蟹的钳子',
        tentacle: '被缠住啦！锁定后离开红圈',
      }[p],
      1.62,
    )
  if (name === 'brake') notice('松开方向，停稳后再投递', 1.35)
  if (name === 'charge') notice('油饼蓄力，落地弹起！', 0.94)
  else if (name === 'pickup') {
    $('score').textContent = game.picked.size
    $('score').animate([{ transform: 'scale(1.23)' }, { transform: 'scale(1)' }], { duration: 150 })
  } else if (name === 'feather') {
    notice(
      game.feathers.size === 3
        ? game.trip
          ? (team.story ? '三位伙伴到齐！' : '彩羽集齐！') + '继续沿路线前进'
          : (team.story ? story().tasks[p.i][3] + ' ' : '彩羽集齐！') + world.returnTo
        : team.story
          ? story().tasks[p.i][3] + '　' + story().friends[p.i] + '加入队伍'
          : '找到了' + ['珊瑚红', '海水蓝', '阳光金'][p.i] + '羽！',
      2.35,
    )
  } else if (name === 'checkpoint') {
    notice(transfer() + '成功　·　' + game.land.name, 1.05)
  } else if (name === 'fail') {
    input.release()
    notice(world.lost, 1.08)
  } else if (name === 'respawn') {
    fade?.cancel()
    fade = $('fade').animate([{ opacity: 0.83 }, { opacity: 0 }], { duration: 510, easing: 'ease-out' })
  } else if (name === 'finish') {
    finishRound(game, 'won')
    if (world.map.race) {
      const { current, best, bonus } = finishRace(game)
      $('medal').hidden = true
      $('winner').textContent = world.map.race.name + '完赛！'
      $('result').textContent = current.time.toFixed(2) + ' 秒'
      $('resultLine').textContent =
        '★'.repeat(current.stars) +
        '☆'.repeat(3 - current.stars) +
        '　失误 ' +
        current.mistakes +
        ' 次　闪避 ' +
        game.ride.avoided +
        ' 次'
      $('best').textContent =
        '目标 ' +
        world.map.race.par +
        ' 秒　·　最佳 ' +
        best.time.toFixed(2) +
        ' 秒' +
        (bonus ? '　+' + bonus + ' 经验' : '')
      $('next').querySelector('span').textContent = '下一赛段'
      flush()
      return
    }
    if (game.trip) saveRoute(world)
    const result = { score: game.picked.size, total: world.map.seeds.length, time: Number(game.age.toFixed(1)) }
    if (world.map.short || team.dodge) {
      result.metres = Math.round(world.metrics.length)
      if (best) result.legacy = best.metres ? best.legacy : best
    }
    if (team.dodge) result.mistakes = game.ride.hits + game.ride.spills + game.deaths
    const isBest =
      !best ||
      result.metres !== best.metres ||
      (team.dodge && result.mistakes !== best.mistakes
        ? result.mistakes < best.mistakes
        : best.score < result.score || (best.score === result.score && best.time > result.time))
    if (isBest) {
      best = result
      try {
        storage.setItem(scoreKey(world), JSON.stringify(result))
      } catch {}
    }
    updateSceneLabels()
    best ??= result
    $('medal').hidden = !team.story
    if (team.story)
      $('medal').innerHTML = medal(
        world,
        worlds.filter((w) => w.id === world.id || record(scoreKey(w))).length,
      )
    $('result').textContent = result.score + ' / ' + world.map.seeds.length
    $('resultLine').textContent =
      (team.story ? '跑酷 ' : '') +
      result.time.toFixed(1) +
      ' 秒　·　' +
      transfer() +
      ' ' +
      game.transfers +
      ' 次　·　' +
      world.death +
      ' ' +
      game.deaths +
      ' 次'
    $('best').textContent =
      (isBest ? '新纪录！' : '最佳成绩　') + best.score + ' 颗麻籽，' + best.time.toFixed(1) + ' 秒'
    if (team.dodge) {
      $('resultLine').textContent =
        '躲过 ' +
        game.ride.avoided +
        ' 次　被击中 ' +
        game.ride.hits +
        ' 次　摔倒 ' +
        game.ride.spills +
        ' 次'
      $('best').textContent =
        (isBest ? '新纪录！' : '') + result.time.toFixed(1) + ' 秒　·　最佳 ' + best.mistakes + ' 次失误'
    }
    if (world.map.region) {
      const stars = completedGoals()
      $('resultLine').textContent =
        '★'.repeat(stars) +
        '☆'.repeat(3 - stars) +
        '　' +
        result.time.toFixed(1) +
        ' 秒 · 闪避 ' +
        game.ride.avoided +
        ' 次 · 最长连闪 ' +
        game.ride.best +
        ' 次 · 摔倒 ' +
        game.ride.spills +
        ' 次'
      $('best').textContent = '通关 +' + (50 + 25 * stars) + ' 经验　·　' + $('best').textContent
    }
    flush()
    notice('穿过' + world.gate + '！', 1.5)
  }
}
function contextual() {
  if (game.map.open && game.wing) return nearSecretHint(game)
  if (game.flight || game.air || game.done || game.fall || game.recovery > 0 || game.spin) return ''
  const pos = game.land?.id
  const { exit, obstacles } = world.map
  if (game.launchPad)
    return mobile ? '点跳跃，飞向前面的' + foods[team.food][0] : '空格  ·  飞跃' + transfer()
  if (pos === 'goal' && game.feathers.size < 3 && dist(game, exit) < 6)
    return '还差 ' + (3 - game.feathers.size) + ' 根彩羽，跟着小地图找一找'
  for (const o of obstacles) {
    if (dist(o, game) > 6.2) continue
    const { along, over } = obstacleDistance(game, o)
    if (over && (Math.abs(along) < 1.3 || along * Math.sin(game.heading + o.angle) < -0.1)) {
      const jump = o.train ? '玩具火车' : world.jump
      return o.kind === 'log'
        ? mobile
          ? '跳过' + jump + '或绕开'
          : '空格  ·  跳过' + jump
        : mobile
          ? '翻滚通过' + world.roll
          : 'J  ·  翻滚过' + world.roll
    }
  }
  if (game.map.open) return nearSecretHint(game)
  if (game.trip) return ''
  if (!game.started && game.intro > 0.74)
    return mobile ? '推摇杆移动，拖动画面转视角' : team.story ? '跟着彩羽找伙伴，靠近后按 F 帮忙' : world.tip
  if (team.story && game.feathers.size < 3 && game.age > 3 && game.target && dist(game, game.target) > 5.1)
    return (
      '去' +
      game.target.name +
      '找' +
      story().friends[game.target.i] +
      '　·　' +
      Math.round(dist(game, game.target)) +
      ' 米'
    )
  if (game.feathers.size === 3 && ['start', 'east', 'west'].includes(pos)) return world.returnTo
  return ''
}
function showJumpCharge() {
  const meter = $('jumpMeter')
  const power = game.jumpCharge
  if (!game.charging) {
    if (!meter.hidden) {
      meter.hidden = true
      $('jump').style.removeProperty('--charge')
    }
    return
  }
  const pct = Math.floor(power * 100)
  meter.hidden = false
  meter.classList.toggle('full', power >= 1)
  meter.setAttribute('aria-valuenow', pct)
  $('jumpLabel').textContent = '蓄力 ' + pct + '%'
  $('jumpHeight').textContent = '↑' + game.jumpHeight.toFixed(1) + 'm'
  $('jumpClock').textContent = game.jumpHeld.toFixed(2) + ' / ' + FULL_CHARGE + ' 秒'
  $('jumpFill').style.transform = 'scaleX(' + power + ')'
  $('jump').style.setProperty('--charge', pct + '%')
}
function updateHud(dt) {
  showJumpCharge()
  shop.update()
  lifeDisplay(game, dt, world)
  if (!team.dodge || game.started) messageFor -= dt
  // A short bridge can start inside a reward's display time. Always surface the takeoff prompt there.
  if (game.launchPad && !game.air && !game.done) messageFor = 0
  if (messageFor <= 0 && $('message').textContent) $('message').textContent = ''
  if (
    checkGoals &&
    world.map.region &&
    !world.map.race &&
    goalCount < 3 &&
    !game.done &&
    !game.ride.active &&
    !game.ride.down &&
    !game.launchPad &&
    !game.nearby &&
    !game.trip.action &&
    messageFor <= 0
  ) {
    checkGoals = false
    const n = completedGoals()
    if (n > goalCount) {
      goalCount = n
      notice('★'.repeat(n) + '☆'.repeat(3 - n) + '　冒险目标达成 ' + n + '/3', 1.64)
      sound.cue('evade')
      view.event('evade', game)
    }
  }
  const f = game.nearby
  $('talk').hidden = !f
  if (f) {
    $('talk').querySelector('span').textContent =
      '帮' + story().friends[f.i] + '　·　' + story().tasks[f.i][1]
    $('message').textContent = ''
  }
  // Keep the instruction available when a reward briefly shares the approach.
  const nearbyHint = f || game.trip ? '' : contextual()
  const urgentHint =
    !game.map.open && (game.blocked || nearbyHint.includes('跳过') || nearbyHint.includes('翻滚'))
  if (urgentHint && messageFor > 0) {
    messageFor = 0
    $('message').textContent = ''
  }
  const hint = messageFor > 0 ? '' : nearbyHint
  if (hint !== lastHint) {
    $('hint').textContent = hint
    $('hint').hidden = !hint
    $('hint').classList.toggle('hot', hint.includes(' · ') || hint.includes('点跳跃'))
    lastHint = hint
  }
  $('quest').textContent =
    game.feathers.size === 3
      ? (game.done ? '已穿过' : '前往') + world.gate
      : (team.story ? (world.campaign?.title ?? story().title) + '　' : '收集彩羽  ') +
        game.feathers.size +
        ' / 3'
  Array.from($('plumes').children).forEach((el, i) => el.classList.toggle('got', game.feathers.has(i)))
  $('guide').hidden = game.age > (game.trip ? 12 : 6)
  if (game.trip) tripHud()
  if (team.dodge) {
    const r = game.ride
    $('quest').textContent = game.done
      ? '成功突围！'
      : r.passed
        ? '冲向终点'
        : r.avoided >= 3
          ? '彩羽集齐'
          : '闪避 ' + r.avoided + '/3'
  }
  if (world.map.race) {
    $('quest').textContent = game.age.toFixed(1) + ' / ' + world.map.race.par + ' 秒'
  }
  const ride = game.ride
  $('balance').hidden = !ride || game.done
  if (ride) {
    const risk = game.crash ? 1 - smooth((game.crash.age - 0.85) / 0.6) : ride.strain
    $('balance').classList.toggle('danger', risk >= 0.68)
    $('balance').style.setProperty('--tilt', 50 + 45 * ride.side * risk + '%')
    $('stability').textContent = game.crash
      ? game.crash.age < 0.88
        ? '撞倒啦'
        : '爬起中'
      : ride.down
        ? ride.down.age < 0.92
          ? ['hand', 'tentacle'].includes(ride.down.reason)
            ? '被抓住'
            : '摔倒啦'
          : '爬起中'
        : risk >= 0.68
          ? mobile
            ? '松开摇杆'
            : '松开方向 / X 减速'
          : Math.round(100 - risk * 100) + '%'
  }
  const speed = game.flight ? dist(game.flight, game.flight.to) / game.flight.duration : game.speed
  $('speedCap').hidden = !!(game.wing || game.flight)
  $('speed').textContent = speed.toFixed(1)
  $('throttle').style.width = Math.min(100, (speed / SPRINT) * 100) + '%'
  const area = game.land?.name || (game.flight ? '飞跃' + transfer() : null)
  if (area && $('area').textContent !== area) $('area').textContent = area
  if (game.wing && !game.land) $('area').textContent = '空中'
  skyHud(game, input.look)
  drawMap(game, input.look.yaw)
}
function setIcon(id, icon, title) {
  const el = $(id)
  el.querySelector('use').setAttribute('href', '#i-' + icon)
  el.title = title
  el.setAttribute('aria-label', title)
}
function soundIcon() {
  setIcon('sound', sound.on ? 'volume' : 'mute', sound.on ? '关闭声音' : '开启声音')
}
function bind(id, fn) {
  $(id).addEventListener('click', (e) => {
    e.currentTarget.blur()
    sound.unlock()
    if (id !== 'sound' && fn !== start) sound.cue('tap')
    fn()
  })
}
const context = { game, bind, setMode, mode: () => mode }
const shop = setupShop({ ...context, view: () => view, notice, sound })
for (const id of ['pausePoints', 'lostPoints', 'winPoints']) bind(id, () => shop.open())
bind('profileRecords', () => {
  if (mode !== 'profile') return
  $('profileClose').click()
  shop.openRecords()
})
const showTeam = teamMenu({
  ...context,
  view: () => view,
  refresh: () => {
    if (
      !!world.map.open !== !!team.open ||
      !!world.campaign !== team.long ||
      !!world.map.dodge !== !!team.dodge
    )
      select(world)
    else updateSceneLabels()
  },
})
const refreshProfile = passport({
  ...context,
  go: async (w, race) => {
    delete team.dodge
    delete team.open
    team.story = team.long = true
    saveTeam(team)
    showTeam()
    await select(w, race)
    if (mode === 'menu') start()
  },
})
const tripHud = travelUI({ ...context, world: () => world, input, refresh: () => updateHud(0) })
const taskTick = missions({ ...context, world: () => world, sound, update: () => updateHud(0) })
bind('crossWorld', async () => {
  if (mode !== 'pause') return
  const open = !team.open
  if (team.open) saveSky(world, game)
  else if (world.map.region) saveRoute(world, game)
  delete team.dodge
  if (open) team.open = true
  else delete team.open
  team.long = team.story = !open
  showTeam()
  saveTeam(team)
  await select(world.base || world)
  if (mode === 'menu') start()
})
bind('start', start)
bind('next', async () => {
  if (world.map.race) {
    const race = sprintCup[(sprintCup.indexOf(world.map.race) + 1) % sprintCup.length]
    await select(
      worlds.find((w) => w.id === race.world),
      race,
    )
  } else await select(nextWorld())
  if (mode === 'menu') start()
})
bind('howStart', start)
bind('again', start)
bind('restart', start)
bind('pauseHome', home)
bind('winHome', home)
bind('retryRun', start)
bind('lostHome', home)
bind('sound', () => {
  sound.toggle()
  soundIcon()
  sound.cue('tap')
  sound.music(mode === 'play')
})
bind('toggleLook', () => {
  if (mode !== 'pause') return
  if (team.freeLook) delete team.freeLook
  else team.freeLook = true
  input.look.release()
  saveTeam(team)
  setMode('pause')
})
bind('toggleRide', () => {
  if (team.long || mode !== 'pause') return
  team.balance = !team.balance
  game.ride = team.balance ? new Ride(game) : null
  try {
    saveTeam(team)
  } catch {}
  setMode('pause')
})
bind('pause', pause)
bind('resume', () => setMode('play'))
bind('help', () => setMode('help'))
bind('close', home)
bind('full', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    $('full').hidden = true
  }
})
document.addEventListener('fullscreenchange', () =>
  setIcon(
    'full',
    document.fullscreenElement ? 'exit' : 'full',
    document.fullscreenElement ? '退出全屏' : '全屏',
  ),
)
if (!document.fullscreenEnabled) $('full').hidden = true
window.addEventListener('blur', () => (game.multiplayer ? input.release() : pause()))
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (game.multiplayer) input.release()
    else pause()
    flush()
  }
})
soundIcon()
for (const w of worlds)
  bind('pick-' + w.id, () => {
    if (mode === 'menu' && world.id !== w.id) select(w)
  })
window.addEventListener('keydown', (e) => {
  if (mode !== 'menu' || e.metaKey || e.altKey || e.ctrlKey || e.repeat) return
  const n = worlds.findIndex((w) => w.id === world.id)
  const idx =
    e.code === 'KeyQ'
      ? (n + worlds.length - 1) % worlds.length
      : e.code === 'KeyE'
        ? (n + 1) % worlds.length
        : Number(e.key) - 1
  if (worlds[idx]) {
    e.preventDefault()
    $('pick-' + worlds[idx].id).click()
  }
})
if (mobile) {
  const tips = $('how').querySelectorAll('p span')
  tips[0].innerHTML = '<b>自由移动</b>用左下角摇杆移动。推得越远越快，松开停下。'
  tips[1].innerHTML = '<b>转弯跟拍</b>右手拖动可环视或调整俯仰，暂停可切换手动镜头。'
}
let savedAt = 0
window.addEventListener('pagehide', () => {
  if (game.done || (mode !== 'play' && !(mode === 'shop' && shop.inGame()))) return
  if (world.map.open) saveSky(world, game)
  else if (world.map.region) saveRoute(world, game)
  flush()
})
let last = 0,
  acc = 0
const step = 1 / 120
function frame(ms) {
  const dt = last ? Math.max(0, Math.min(0.085, (ms - last) * 0.001)) : 0
  last = ms
  if (game.multiplayer) party.tick(ms)
  if (mode === 'play' || mode === 'faint') {
    if (!game.multiplayer?.locked) acc += dt
    while (acc >= step) {
      game.tick(step, game.vitals?.out ? {} : input.sample(step))
      acc -= step
    }
    if (game.vitals?.out && game.vitals.deadAge >= KNOCKOUT) {
      resultCard(game)
      setMode('lost')
    }
    if (mode === 'play' && game.map.open && game.started && ms - savedAt >= 4500) {
      savedAt = ms
      saveSky(world, game)
    }
    updateHud(dt)
    if (game.done && (elapsedWin += dt) > 1.6) setMode('win')
  }
  if (mode === 'quest') taskTick(dt)
  if (!view) {
    requestAnimationFrame(frame)
    return
  }
  if (mode === 'atlas' || mode === 'profile' || mode === 'shop' || mode === 'party') {
    requestAnimationFrame(frame)
    return
  }
  const freeze = ['pause', 'help', 'win', 'lost'].includes(mode)
  const b = ['menu', 'help', 'choose', 'profile'].includes(mode) ? 0 : smooth(game.intro / 0.82)
  view.draw(mode, game, freeze ? 0 : dt, b, input.look)
  requestAnimationFrame(frame)
}
async function select(next, race) {
  setMode('loading')
  $('loading').querySelector('b').textContent = '正在前往' + next.name + '…'
  try {
    if (view) {
      shop.clearPreview()
      view.dispose()
      view = null
      await new Promise((resolve) => setTimeout(resolve, 25))
    }
    renderer ??= createRenderer($('world'))
    world = team.open ? rangeOf(next) : destination(next, team.long, team.dodge)
    if (game.multiplayer) {
      world.map.seeds = game.multiplayer.seeds
      world.map.secrets = []
    }
    if (race) world = timed(world, race)
    game.reset(world.map)
    $('navigate').hidden = false
    $('navigate').classList.remove('attacking', 'now')
    $('atlasOpen').classList.remove('attacking')
    input.reset()
    drawMap = createMap($('map'), world)
    updateSceneLabels()
    view = await createView(renderer, world, team)
    game.reset(world.map)
    try {
      if (!race && !game.multiplayer) storage.setItem('macaw-world', world.id)
    } catch {}
    view.draw('menu', game, 0, 0, input.look)
    if (!game.multiplayer) setMode('menu')
    $('shade').animate([{ backgroundColor: '#fff5d798' }, { backgroundColor: 'transparent' }], {
      duration: 380,
    })
  } catch (e) {
    console.error(e)
    setMode('loading')
    $('loading').querySelector('b').textContent =
      '无法加载 3D 画面，请用支持 WebGL 2 的 Chrome 或 Edge 打开。'
  }
}
// Keep the single-player selection, loadout and checkpoint outside the network session.
let previous
const party = setupParty({
  game,
  team,
  input,
  setMode,
  mode: () => mode,
  notice,
  shop,
  sound,
  enter: async (c) => {
    previous = { team: { ...team }, world: world.base || world }
    Object.assign(team, { open: true, story: false, long: false, dodge: false })
    document.body.dataset.party = 'true'
    await select(worlds.find((w) => w.id === 'forest'))
    if (!view) throw new Error('无法进入森林')
    shop.begin()
    $('score').textContent = '0'
    $('total').textContent = ' 积分'
    $('use').hidden = true
    game.intro = 2
    setMode('play')
    sound.unlock()
    updateHud(0)
  },
  reset() {
    acc = 0
    view.event('reset', game)
    updateHud(0)
  },
  exit: async () => {
    delete document.body.dataset.party
    for (const k of Object.keys(team)) delete team[k]
    Object.assign(team, previous.team)
    game.options = team
    showTeam()
    await select(previous.world)
    previous = null
  },
})
// A second link pasted into the open lobby can change only the fragment.
window.addEventListener('hashchange', () => {
  if (game.multiplayer || (mode !== 'menu' && mode !== 'party')) return
  const code = takeInvite()
  if (code !== null) party.acceptLink(code)
})
select(world).then(() => {
  frame(performance.now())
  if (mode !== 'menu') return
  if (account.inviteCode !== null) return party.acceptLink(account.inviteCode)
  const panel = new URLSearchParams(location.search).get('panel')
  if (panel === 'friends') party.open()
  if (panel === 'wardrobe') shop.open()
})
