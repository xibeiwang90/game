import island from '../assets/island.mp3'

export class Sound {
  constructor() {
    this.track = new Audio(island)
    this.track.preload = 'auto'
    this.track.loop = true
    this.track.volume = 0.26
    this.on = true
    try {
      this.on = localStorage.getItem('island-audio') !== '0'
    } catch {}
  }
  unlock() {
    try {
      this.ctx ??= new AudioContext()
      if (this.ctx.state === 'suspended') this.ctx.resume()
    } catch {}
  }
  toggle() {
    this.on = !this.on
    try {
      localStorage.setItem('island-audio', this.on ? '1' : '0')
    } catch {}
  }
  music(playing, reset = false) {
    if (reset) this.track.currentTime = 0
    if (playing && this.on) this.track.play().catch(() => {})
    else this.track.pause()
  }
  // Short non-musical interaction cues use a local Web Audio envelope.
  cue(event, n = 0) {
    if (!this.on || !this.ctx) return
    const ctx = this.ctx
    function pop(a, b, duration, volume, delay = 0, type = 'sine') {
      const time = ctx.currentTime + delay,
        o = ctx.createOscillator(),
        v = ctx.createGain()
      o.type = type
      o.frequency.setValueAtTime(a, time)
      o.frequency.exponentialRampToValueAtTime(b, time + duration)
      v.gain.setValueAtTime(0.00001, time)
      v.gain.exponentialRampToValueAtTime(volume, time + 0.009)
      v.gain.exponentialRampToValueAtTime(0.00001, time + duration)
      o.connect(v)
      v.connect(ctx.destination)
      o.start(time)
      o.stop(time + duration + 0.012)
    }
    switch (event) {
      case 'warning':
        pop(745, 365, 0.31, 0.071, 0, 'triangle')
        pop(745, 365, 0.31, 0.071, 0.26, 'triangle')
        break
      case 'lock':
        pop(1200, 490, 0.2, 0.074)
        break
      case 'evade':
        pop(740, 1650, 0.23, 0.07)
        break
      case 'wobble':
        pop(490, 270, 0.17, 0.09, 0, 'triangle')
        pop(370, 220, 0.19, 0.086, 0.19, 'triangle')
        break
      case 'crash':
      case 'spill':
        pop(240, 49, 0.34, 0.23, 0, 'triangle')
        pop(160, 41, 0.19, 0.12, 0.27)
        break
      case 'tap':
        pop(420, 760, 0.115, 0.084)
        break
      case 'pickup': {
        const k = 1 + (n % 5) * 0.065
        pop(1000 * k, 1330 * k, 0.16, 0.047)
        pop(2000 * k, 2600 * k, 0.115, 0.019, 0.016)
        break
      }
      case 'jump':
      case 'transfer':
        pop(240, 890, 0.28, 0.115)
        pop(480, 1550, 0.18, 0.045, 0.05)
        if (event === 'transfer') pop(470, 1860, 0.32, 0.055, 0.16)
        break
      case 'roll':
        pop(375, 65, 0.37, 0.1, 0, 'triangle')
        pop(205, 460, 0.26, 0.042, 0.27)
        break
      case 'fail':
        pop(220, 48, 0.57, 0.16, 0, 'triangle')
        pop(430, 115, 0.37, 0.056, 0.16)
        break
      case 'land':
        pop(135, 55, 0.14, 0.12)
        break
      case 'checkpoint':
      case 'finish':
        pop(220, 80, 0.19, 0.12)
        pop(900, 1780, 0.38, 0.075, 0.06)
        pop(1540, 2780, 0.55, 0.041, 0.19)
        break
    }
  }
}
