import { pointAtRing, flightControl, supportsFlight } from './soar.js'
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
    dial = $('speedometer'),
    screen = $('world')
  // A pointer owns its control until that same finger lifts or is cancelled.
  // iOS can cancel a gesture on rotation and Chrome can drop capture on pause.
  function onEnd(node, fn) {
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) node.addEventListener(event, fn)
  }
  function stopMoving() {
    stick = null
    dx = dy = 0
    KNOB.style.transform = ''
    MOVE.classList.remove('steering', 'boosting')
    delete dial.dataset.pace
  }
  function release() {
    drag = null
    stopMoving()
    for (const key of fingers.keys()) $(key).classList.remove('held')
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
  function toggleFlight() {
    if (mode() !== 'play' || game.multiplayer?.locked) return
    if (!supportsFlight(game.map)) return commands.tip('请在长途冒险或飞行大地图中起飞')
    if (game.ride?.active) return commands.tip('先躲开袭击，再起飞')
    if (!flightControl(game)) return commands.tip('落地站稳后再起飞')
    game.press('fly')
  }
  $('takeoff').addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return
    e.preventDefault()
    toggleFlight()
  })
  $('takeoff').addEventListener('click', (e) => {
    e.currentTarget.blur()
    if (e.detail === 0) toggleFlight()
  })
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
    if (
      e.metaKey ||
      e.altKey ||
      ['loading', 'choose', 'quest', 'atlas', 'profile', 'shop', 'party'].includes(mode()) ||
      game.multiplayer?.locked
    )
      return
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
    if (k === 'KeyK') return toggleFlight()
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
  onEnd(screen, (e) => {
    if (drag?.id === e.pointerId) drag = null
  })
  function joystick(e) {
    if (stick?.id !== e.pointerId) return
    const { x, y, r } = stick
    dx = (e.clientX - x) / r
    dy = (e.clientY - y) / r
    const d = Math.hypot(dx, dy)
    const moving = d >= 0.1
    if (!moving) {
      dx = dy = 0
    } else if (d > 1) {
      dx /= d
      dy /= d
    }
    KNOB.style.transform = 'translate(' + dx * r + 'px,' + dy * r + 'px)'
    MOVE.classList.toggle('steering', moving)
    MOVE.classList.toggle('boosting', d >= 0.95)
    if (moving) MOVE.style.setProperty('--bearing', Math.atan2(dx, -dy) + 'rad')
    const pace = !moving
      ? '停下'
      : d >= 0.95
        ? '冲刺'
        : d * SPRINT > CRUISE
          ? '加速'
          : d < 0.36
            ? '慢走'
            : '巡航'
    if (dial.dataset.pace !== pace) dial.dataset.pace = pace
  }
  MOVE.addEventListener('pointerdown', (e) => {
    e.preventDefault()
    if (mode() !== 'play' || stick || e.button !== 0) return
    const { left, top, width, height } = MOVE.getBoundingClientRect()
    stick = { id: e.pointerId, x: left + width / 2, y: top + height / 2, r: width * 0.35 }
    MOVE.setPointerCapture(stick.id)
    joystick(e)
  })
  MOVE.addEventListener('pointermove', joystick)
  onEnd(MOVE, (e) => {
    if (e.pointerId === stick?.id) stopMoving()
  })
  matchMedia('(orientation: portrait)').addEventListener('change', () => {
    if (stick || fingers.size || drag) release()
  })
  for (const k of ['roll', 'jump']) {
    const code = k === 'jump' ? 'upTouch' : 'downTouch'
    $(k).addEventListener('pointerdown', (e) => {
      e.preventDefault()
      if (mode() !== 'play' || fingers.has(k) || e.button !== 0) return
      fingers.set(k, e.pointerId)
      $(k).setPointerCapture(e.pointerId)
      $(k).classList.add('held')
      if (k === 'roll') game.press(k)
      else if (!jumpHeld()) game.beginJump()
      held.add(code)
    })
    onEnd($(k), (e) => {
      if (fingers.get(k) !== e.pointerId) return
      fingers.delete(k)
      $(k).classList.remove('held')
      lift(code, e.type !== 'pointerup')
    })
    $(k).addEventListener('click', (e) => {
      if (e.detail === 0 && mode() === 'play') game.press(k)
    })
  }
  return { look, sample, release, reset, limit: () => speed }
}
