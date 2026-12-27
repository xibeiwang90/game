import { saveTeam } from './profile.js'
import { Challenge, stories } from './tasks.js'
import { birds, foods } from './roster.js'
import { sticker } from './stickers.js'
import cockatiel from '../assets/portrait-cockatiel.png'
import conure from '../assets/portrait-conure.png'
import macaw from '../assets/portrait-macaw.png'
import lovebird from '../assets/portrait-lovebird.png'
import seed from '../assets/portrait-seed.png'
import cheese from '../assets/portrait-cheese.png'
import pancake from '../assets/portrait-pancake.png'
import bluegold from '../assets/portrait-bluegold.png'
import cockatoo from '../assets/portrait-cockatoo.png'
import grey from '../assets/portrait-grey.png'
import budgie from '../assets/portrait-budgie.png'
import galah from '../assets/portrait-galah.png'
import lorikeet from '../assets/portrait-lorikeet.png'
import eclectus from '../assets/portrait-eclectus.png'
import hyacinth from '../assets/portrait-hyacinth.png'
export const portraits = {
  galah,
  lorikeet,
  eclectus,
  hyacinth,
  bluegold,
  cockatoo,
  grey,
  budgie,
  cockatiel,
  conure,
  macaw,
  lovebird,
  seed,
  cheese,
  pancake,
}
const $ = (id) => document.getElementById(id)
export function teamMenu({ game, bind, setMode, mode, view, refresh }) {
  const team = game.options
  const groups = { bird: birds, food: foods }
  $('birdSkill').setAttribute('aria-live', 'polite')
  $('foodSkill').setAttribute('aria-live', 'polite')
  function display() {
    for (const [key, items] of Object.entries(groups)) {
      const id = team[key],
        label = items[id][0]
      $(key + 'Pick').querySelector('img').src = portraits[id]
      $(key + 'Pick').querySelector('span').textContent = label
      $(key + 'Pick').setAttribute('aria-label', (key === 'bird' ? '换鹦鹉，当前' : '换坐骑，当前') + label)
      $(key + 'Skill').textContent = items[id][1]
      for (const name of Object.keys(items))
        $('select-' + name).setAttribute('aria-pressed', String(id === name))
    }
    $('story').setAttribute('aria-pressed', String(team.story && !team.long))
    $('long').setAttribute('aria-pressed', String(team.long && !team.dodge))
    $('dodge').setAttribute('aria-pressed', String(!!team.dodge))
    $('classic').setAttribute('aria-pressed', String(!team.story && !team.open))
    $('open').setAttribute('aria-pressed', String(!!team.open))
  }
  function save() {
    display()
    try {
      saveTeam(team)
    } catch {}
    refresh()
  }
  for (const [key, items] of Object.entries(groups)) {
    bind(key + 'Pick', () => setMode('choose'))
    for (const [id, [name, skill]] of Object.entries(items)) {
      const b = document.createElement('button')
      b.id = 'select-' + id
      b.title = skill
      b.setAttribute('aria-description', skill)
      b.innerHTML = '<img draggable="false" alt="" src="' + portraits[id] + '"><span>' + name + '</span>'
      $(key + 's').append(b)
      bind(b.id, () => {
        if (team[key] === id) return
        team[key] = id
        if (key === 'bird') view().setBird(id)
        else view().setFood(id)
        save()
      })
    }
  }
  for (const id of ['open', 'dodge', 'long', 'story', 'classic'])
    bind(id, () => {
      if (id === 'open') team.open = true
      else delete team.open
      team.story = id !== 'classic' && !team.open
      team.long = id === 'long' || id === 'dodge'
      if (id === 'dodge') team.dodge = true
      else delete team.dodge
      save()
    })
  bind('chosen', () => setMode('menu'))
  window.addEventListener('keydown', (e) => {
    if (
      mode() === 'choose' &&
      (e.key === 'Escape' || (e.key === 'Enter' && document.activeElement.tagName !== 'BUTTON'))
    ) {
      e.preventDefault()
      $('chosen').click()
    }
  })
  display()
  return display
}
const labels = {
  cake: '蛋糕',
  egg: '鸡蛋',
  cream: '奶油',
  milk: '牛奶',
  berry: '草莓',
  leaf: '叶子',
  fish: '小鱼',
  gift: '礼盒',
  gold: '黄花',
  pink: '粉花',
  blue: '蓝花',
  flagPink: '红旗',
  flagBlue: '蓝旗',
  flagGold: '黄旗',
  duck: '鸭子',
  star: '星星',
  cookie: '饼干',
  car: '汽车',
  bell: '铃铛',
  ball: '皮球',
  candle: '生日蜡烛',
}
const tile = (symbol, cls = '', label = labels[symbol]) => ({ html: sticker(symbol), cls, label })
function piece(c, i) {
  const card = c.cards[i]
  switch (c.kind) {
    case 'track':
      return { html: c.track.tile(i), label: '旋转第' + (i + 1) + '块' }
    case 'lights': {
      const lit = (c.lights >> i) & 1
      return tile(
        c.scene === 'forest' ? 'mushroom' : 'lamp',
        lit ? 'lit' : 'dark',
        lit ? '亮着的灯' : '熄灭的灯',
      )
    }
    case 'recipe':
      return tile(card, c.recipe.slice(0, c.score).includes(card) ? 'paired' : '')
    case 'catch':
      return i === c.flash ? tile('candle', 'lit') : tile(card, 'toy')
    case 'pairs':
      return c.paired.has(i)
        ? tile(card, 'paired')
        : c.flipped.includes(i)
          ? tile(card, 'lit')
          : tile(c.scene === 'snow' ? 'gift' : 'leaf', 'back', '翻开')
    case 'echo':
      return tile(card, i === c.flash ? 'lit' : '')
    case 'aim':
      return { html: c.scene === 'snow' ? '投递松果' : '拉绳升帆', label: '瞄准' }
  }
}
function progress(c) {
  switch (c.kind) {
    case 'echo':
      return c.sequence
        .map(
          (n, i) =>
            '<i class="' +
            (i < c.score ? 'filled' : '') +
            '">' +
            (i < c.score ? sticker(c.cards[n]) : i + 1) +
            '</i>',
        )
        .join('')
    case 'recipe':
      return c.recipe
        .map(
          (v, i) =>
            '<i class="' +
            (i < c.score ? 'filled' : i === c.score ? 'target' : '') +
            '">' +
            sticker(v) +
            '</i>',
        )
        .join('')
    case 'aim': {
      const l = c.targets[c.score],
        w = c.tolerance
      return (
        '<div id="gauge"><i style="left:' +
        100 * (l - w) +
        '%;width:' +
        200 * w +
        '%"></i><strong id="pin"></strong></div>'
      )
    }
    case 'track':
      return '轨道连通　' + c.track.connected + ' / 9'
    case 'lights':
      return '亮灯　' + c.lights.toString(2).replaceAll('0', '').length + ' / 6'
    default:
      return (c.kind === 'pairs' ? '配对成功' : '捉到蜡烛') + '　' + c.score + ' / 3'
  }
}
export function missions({ game, world, bind, mode, setMode, sound, update }) {
  let c, f
  const board = $('board')
  const movePin = () => {
    if (c.kind === 'aim') $('pin').style.left = c.pointer * 100 + '%'
  }
  function paint() {
    $('progress').innerHTML = progress(c)
    $('response').textContent =
      c.status ||
      (c.kind === 'echo'
        ? c.showing
          ? '仔细看，记住顺序'
          : '轮到你啦！'
        : c.kind === 'aim'
          ? '成功　' + c.score + ' / 3'
          : c.kind === 'track'
            ? '点一块，顺时针转动'
            : c.kind === 'lights'
              ? '试着找出联动规律'
              : '')
    $('response').classList.toggle('oops', !!c.status)
    for (let i = 0; i < c.size; i++) {
      const el = board.children[i],
        cell = piece(c, i)
      el.className = (cell.cls || '') + (c.hint === i ? ' target' : '')
      el.setAttribute('aria-label', i + 1 + ' · ' + cell.label)
      el.innerHTML =
        cell.html + (c.kind === 'track' ? '' : '<small>' + (c.kind === 'aim' ? '空格' : i + 1) + '</small>')
      el.disabled = !!c.showing
    }
    movePin()
  }
  function close() {
    c = null
    setMode('play')
    update()
  }
  function answer(i) {
    const status = c.act(i)
    if (status === 'skip') return
    if (status === 'won') {
      game.award(f)
      close()
      return
    }
    sound.cue(status === 'oops' ? 'land' : 'pickup', c.score)
    paint()
  }
  bind('talk', () => {
    f = game.nearby
    if (!f || mode() !== 'play') return
    game.vx = game.vz = game.speed = game.bank = 0
    if (!game.visits.has(f.i)) game.visits.set(f.i, new Challenge(world().id, f.i))
    c = game.visits.get(f.i)
    if (c.kind === 'echo' && c.showing) c.replay()
    $('panel').dataset.kind = c.kind
    $('from').textContent = f.name + '　·　' + c.name + '的心愿'
    $('taskTitle').textContent = c.title
    $('request').textContent = c.intro
    $('suggest').hidden = !['lights', 'echo', 'track'].includes(c.kind)
    $('suggest').textContent = c.kind === 'echo' ? '再看一次' : '给点提示'
    board.replaceChildren()
    for (let i = 0; i < c.size; i++) {
      const b = document.createElement('button')
      b.onclick = () => {
        if (c) answer(i)
      }
      board.append(b)
    }
    paint()
    setMode('quest')
  })
  bind('leave', close)
  bind('suggest', () => {
    c.suggest()
    paint()
  })
  board.addEventListener('pointerdown', (e) => e.preventDefault())
  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.metaKey || e.altKey || e.ctrlKey) return
    if (mode() === 'play' && e.code === 'KeyF' && game.nearby) $('talk').click()
    else if (mode() === 'quest') {
      if (e.key === 'Escape') close()
      else if (e.code === 'Space' && c.kind === 'aim') {
        e.preventDefault()
        answer(0)
      } else if (/^[1-9]$/.test(e.key)) answer(+e.key - 1)
      else if (e.code === 'KeyH' && !$('suggest').hidden) $('suggest').click()
    }
  })
  return (dt) => {
    if (!c || document.hidden) return
    if (c.tick(dt)) {
      if (c.kind === 'echo' && c.flash >= 0) sound.cue('tap')
      paint()
    }
    movePin()
  }
}
export function stamp(world) {
  return sticker(stories[world.id].icon)
}
export function medal(world, total) {
  const { icon, medal } = stories[world.id]
  return '<span>' + sticker(icon) + '</span>' + medal + '纪念章　' + total + ' / 4'
}
