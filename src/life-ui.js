import { STAR_CAP } from './vitals.js'
import { forecast } from './hazards.js'
import { ground } from './course.js'

const $ = (id) => document.getElementById(id)
const mobile = matchMedia('(pointer:coarse)').matches
const stars = $('health')
const warning = $('trouble')
const names = {
  rail: '护栏',
  ring: '圆环边缘',
  furniture: '家具',
  building: '墙壁',
  solid: '障碍',
  finish: '门框',
  trunk: '树干',
  gate: '低横梁',
  log: '矮障碍',
  fall: '落水',
  balance: '失衡',
  ants: '蚁队',
  mouse: '小鼠',
  hare: '雪兔',
  crab: '螃蟹',
  hand: '大手',
  eagle: '老鹰',
  monster: '毛刺怪',
  fox: '雪狐',
  owl: '雪鸮',
  tentacle: '触手',
  toy: '发条车',
}
const star =
  '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M13.8 3.1Q16 -.6 18.2 3.1L22 10l7.1 1.35q3.6.65 1 3.65l-5.4 5.65 1.05 7.1q.6 3.45-2.8 2.2L16 26.4l-6.95 3.55q-3.4 1.25-2.8-2.2l1.05-7.1L1.9 15q-2.6-3 1-3.65L10 10Z"/><path d="M13 10l2-4M8 13l-3 .7" fill="none" stroke-linecap="round"/></svg>'
stars.innerHTML = star.repeat(STAR_CAP)
let prior,
  scanIn = 0
export function lifeDisplay(run, dt, world) {
  const v = run.vitals
  stars.hidden = !v
  if (!v) {
    warning.hidden = true
    return
  }
  if (!dt || prior !== v.stars) {
    Array.from(stars.children).forEach((s, i) => {
      s.classList.toggle('empty', i >= v.stars)
      if (dt && i === Math.min(prior, v.stars) && !matchMedia('(prefers-reduced-motion: reduce)').matches)
        s.animate([{ transform: 'scale(1.6) rotate(20deg)' }, { transform: 'none' }], { duration: 350 })
    })
    stars.classList.toggle('last', v.stars === 1)
    stars.setAttribute('aria-valuenow', v.stars)
    stars.setAttribute('aria-valuetext', v.stars + ' 颗生命星，还能补到 ' + STAR_CAP + ' 颗')
    prior = v.stars
  }
  stars.classList.toggle('safe', v.grace > 0 && !v.out)
  const e = run.mischief?.event
  scanIn -= dt
  if (
    (e && !e.resolved) ||
    run.done ||
    v.out ||
    run.crash ||
    run.ride?.active ||
    run.ride?.down ||
    run.air ||
    run.spin ||
    run.speed < 2
  )
    v.hazard = null
  else if (!dt || scanIn <= 0) {
    v.hazard = forecast(run, ground)
    scanIn = 0.065
  }
  const a = e && !e.resolved && !run.ride?.active && !v.out
  const h = v.hazard
  warning.hidden = !a && !h
  if (warning.hidden) return
  const roll = a ? e.type === 'hare' : h.action === 'roll'
  const action = a ? (roll ? 'roll' : 'jump') : h.action
  if (a && (run.air || run.spin || e.eta < -0.12)) {
    warning.hidden = true
    return
  }
  const urgent = a ? e.eta <= (roll ? 0.4 : 0.54) && e.eta > -0.12 : h.urgent
  const thing = !h
    ? ''
    : h.kind === 'gate'
      ? world.roll
      : h.kind === 'log'
        ? world.jump
        : names[h.kind] || '障碍'
  const lead = a
    ? e.from === 'left'
      ? '左侧' + names[e.type] + ' →'
      : '← 右侧' + names[e.type]
    : '前方' + thing
  const cue = !action
    ? '减速绕开'
    : urgent
      ? roll
        ? mobile
          ? '现在翻滚！'
          : '现在按 J 翻滚！'
        : mobile
          ? '现在跳！'
          : '现在按空格跳！'
      : roll
        ? '准备翻滚'
        : '准备跳跃'
  const text = lead + ' · ' + (action === 'jump' && urgent && run.charging ? '现在松手！' : cue)
  if (warning.firstElementChild.textContent !== text) warning.firstElementChild.textContent = text
  if (warning.dataset.action !== action) warning.dataset.action = action
  warning.classList.toggle('urgent', urgent)
  warning.style.setProperty('--left', Math.max(0, a ? e.eta / e.when : h.ratio) * 100 + '%')
}

export function resultCard(run) {
  const cause = run.vitals.cause
  const reason =
    cause === 'fall' ? '失足落水' : cause === 'balance' ? '坐骑失衡' : '撞上' + (names[cause] || '障碍')
  const seconds = Math.floor(run.age)
  $('lifeCause').textContent = reason + ' · 生命星已耗尽'
  $('lifeStats').textContent =
    Math.floor(seconds / 60) + ' 分 ' + (seconds % 60) + ' 秒　·　' + run.picked.size + ' 颗麻籽'
  $('lifeAdvice').textContent =
    (['hare', 'gate', 'eagle', 'owl'].includes(cause)
      ? '靠近时翻滚，从下面钻过。'
      : ['hand', 'tentacle'].includes(cause)
        ? '等红圈锁定后，迅速离开圈内。'
        : ['log', 'ants', 'mouse', 'crab', 'monster', 'fox', 'toy'].includes(cause)
          ? '看到提示后，提前起跳或绕行。'
          : '松开方向减速，稳住后再转弯。') + '捡带加号的星星能补充生命。'
}
