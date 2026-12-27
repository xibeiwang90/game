import { pointAtRing, canSoar } from './soar.js'
import { FollowLook } from './chase.js'
import { CRUISE, SPRINT, WALK, clamp } from './course.js'
const $ = (id) => document.getElementById(id)
const mappings = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'ArrowRight']
const mod = ['ShiftLeft', 'ShiftRight', 'KeyX']
const rolls = ['KeyJ', 'ControlLeft', 'ControlRight']
const brackets = ['BracketLeft', 'Minus', 'NumpadSubtract', 'BracketRight', 'Equal', 'NumpadAdd']
const camera = ['KeyK', 'KeyQ', 'KeyE', 'KeyC', 'KeyV']
export function controls(game, mode, commands) {
  const held = new Set()
  const fingers = new Map()
  const look = new FollowLook()
  let speed = CRUISE,
    drag = null,
    stick = null,
    dx = 0,
    dy = 0
  const MOVE = $('stick'),
    KNOB = $('knob'),
    screen = $('world')
  function release() {
    stick = drag = null
    dx = dy = 0
    KNOB.style.transform = ''
    held.clear()
    fingers.clear()
    game.cancelJump()
    look.release()
  }
  function reset() {
    release()
    look.reset()
  }
  function change(n) {
    speed = clamp(speed + n, 3, SPRINT)
    commands.tip('巡航速度  ' + speed + ' 米/秒', 0.82)
  }
  const jumpHeld = () => held.has('Space') || held.has('upTouch')
  function lift(code, cancelled = false) {
    if (!held.delete(code) || (code !== 'Space' && code !== 'upTouch') || jumpHeld()) return
    if (cancelled || mode() !== 'play') game.cancelJump()
    else game.releaseJump()
  }
  function sample(dt) {
    const key = (...codes) => +codes.some((c) => held.has(c))
    const sx = key('KeyD', 'ArrowRight') - key('KeyA', 'ArrowLeft') + dx
    const sy = key('KeyW', 'ArrowUp') - key('KeyS', 'ArrowDown') - dy
    const len = Math.max(1, Math.hypot(sx, sy))
    const side = sx / len,
      forward = sy / len
    const limit =
      stick !== null ? SPRINT : key('KeyX') ? WALK : key('ShiftLeft', 'ShiftRight') ? SPRINT : speed
    const orbit = key('KeyE') - key('KeyQ')
    if (orbit) look.orbit(orbit * 2.44 * dt)
    const angle = look.drive(
      dt,
      side,
      forward,
      !game.options.freeLook &&
        !drag &&
        !game.crash &&
        !game.ride?.down &&
        !game.fall &&
        !game.flight &&
        !game.done,
    )
    const c = Math.cos(angle),
      s = Math.sin(angle)
    return {
      x: side * c + forward * s,
      z: side * s - forward * c,
      side,
      limit,
      ascend: key('Space', 'upTouch'),
      descend: key(...rolls, 'downTouch'),
    }
  }
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.altKey || ['loading', 'choose', 'quest', 'atlas', 'profile'].includes(mode())) return
    const k = e.code,
      active = mode() === 'play'
    if ((k === 'Space' || k === 'Enter') && document.activeElement?.tagName === 'BUTTON') return
    if (
      ![
        ...mappings,
        ...mod,
        ...rolls,
        ...camera,
        ...brackets,
        'Escape',
        'KeyP',
        'KeyR',
        'Enter',
        'Space',
      ].includes(k)
    )
      return
    if (e.ctrlKey && !rolls.includes(k) && !mappings.includes(k)) return
    e.preventDefault()
    if (e.repeat) return
    if (k === 'Escape' || k === 'KeyP') {
      commands.pause()
      return
    }
    if (k === 'KeyR' && mode() !== 'help') {
      commands.start()
      return
    }
    if (!active) {
      if (mode() === 'pause' && ['Enter', 'Space'].includes(k)) commands.pause()
      else if (
        mode() !== 'pause' &&
        (['Enter', 'Space'].includes(k) || (mode() === 'menu' && mappings.includes(k)))
      ) {
        commands.start()
        if (mappings.includes(k)) held.add(k)
      }
      return
    }
    if (k === 'KeyK') {
      if (!canSoar(game))
        commands.tip(game.map.open ? '先在地面稳住坐骑' : '大地图可自由飞行，长途到跳跃点附近可短飞')
      else game.press('fly')
      return
    }
    if (k === 'KeyC' && game.map.open) {
      pointAtRing(game, look)
      return
    }
    if (k === 'KeyC' || k === 'KeyV') {
      look.align(k === 'KeyC' ? (game.trip?.heading ?? game.heading) : 0)
    }
    if (brackets.includes(k)) change(brackets.indexOf(k) > 2 ? 1 : -1)
    if (k === 'Space' && !jumpHeld()) game.beginJump()
    if (rolls.includes(k)) game.press('roll')
    held.add(k)
  })
  window.addEventListener('keyup', (e) => lift(e.code))
  screen.addEventListener(
    'wheel',
    (e) => {
      if (mode() !== 'play' || e.ctrlKey) return
      e.preventDefault()
      if (e.deltaY !== 0) change(-Math.sign(e.deltaY))
    },
    { passive: false },
  )
  screen.addEventListener('contextmenu', (e) => e.preventDefault())
  screen.addEventListener('pointerdown', (e) => {
    if (mode() !== 'play' || drag) return
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
    screen.setPointerCapture(e.pointerId)
  })
  screen.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId || mode() !== 'play') return
    const k = e.pointerType === 'touch' ? 0.008 : 0.0051
    look.orbit((e.clientX - drag.x) * k, (e.clientY - drag.y) * k * 0.66)
    drag.x = e.clientX
    drag.y = e.clientY
  })
  screen.addEventListener('lostpointercapture', (e) => {
    if (drag?.id === e.pointerId) drag = null
  })
  function joystick(e) {
    if (stick !== e.pointerId) return
    const rect = MOVE.getBoundingClientRect(),
      r = rect.width * 0.35
    dx = (e.clientX - rect.left - rect.width * 0.5) / r
    dy = (e.clientY - rect.top - rect.height * 0.5) / r
    const d = Math.hypot(dx, dy)
    if (d < 0.08) {
      dx = dy = 0
    } else if (d > 1) {
      dx /= d
      dy /= d
    }
    KNOB.style.transform = 'translate(' + dx * r + 'px,' + dy * r + 'px)'
  }
  MOVE.addEventListener('pointerdown', (e) => {
    e.preventDefault()
    stick = e.pointerId
    MOVE.setPointerCapture(stick)
    joystick(e)
  })
  MOVE.addEventListener('pointermove', joystick)
  MOVE.addEventListener('lostpointercapture', (e) => {
    if (e.pointerId === stick) {
      stick = null
      dx = dy = 0
      KNOB.style.transform = ''
    }
  })
  for (const k of ['roll', 'jump']) {
    const code = k === 'jump' ? 'upTouch' : 'downTouch'
    $(k).addEventListener('pointerdown', (e) => {
      e.preventDefault()
      if (mode() !== 'play' || fingers.has(k)) return
      fingers.set(k, e.pointerId)
      $(k).setPointerCapture(e.pointerId)
      if (k === 'roll') game.press(k)
      else if (!jumpHeld()) game.beginJump()
      held.add(code)
    })
    function end(e) {
      if (fingers.get(k) !== e.pointerId) return
      fingers.delete(k)
      lift(code, e.type !== 'pointerup')
    }
    $(k).addEventListener('pointerup', end)
    $(k).addEventListener('pointercancel', end)
    $(k).addEventListener('lostpointercapture', end)
    $(k).addEventListener('click', (e) => {
      if (e.detail === 0 && mode() === 'play') game.press(k)
    })
  }
  return { look, sample, release, reset, limit: () => speed }
}
