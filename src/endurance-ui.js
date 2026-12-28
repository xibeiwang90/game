import { LAUNCH_COST, LOW } from './endurance.js'

const $ = (id) => document.getElementById(id)

export function enduranceHud(r) {
  const meter = $('stamina')
  const visible =
    r.map.open ||
    (r.map.region &&
      !r.map.race &&
      (r.wing || r.stamina < 100 || r.energized > 0 || r.trip?.goal.kind === 'jump'))
  if (!visible) {
    if (!meter.hidden) meter.hidden = true
    return
  }
  if (meter.hidden) meter.hidden = false
  const percent = Math.floor(r.stamina)
  const label = r.wing?.exhausted ? '滑翔' : '耐力'
  const tone = r.wing?.exhausted || r.stamina < LAUNCH_COST ? 'empty' : r.stamina <= LOW ? 'low' : 'ready'
  if (meter.dataset.tone !== tone) meter.dataset.tone = tone
  if ($('staminaLabel').textContent !== label) $('staminaLabel').textContent = label
  if (meter.getAttribute('aria-valuenow') !== String(percent)) {
    meter.setAttribute('aria-valuenow', percent)
    $('staminaValue').textContent = percent + '%'
    $('staminaFill').style.transform = 'scaleX(' + percent / 100 + ')'
  }
  const boost = $('staminaGain')
  const gaining = r.energized > 0 && r.seedGain > 0
  if (boost.hidden === gaining) boost.hidden = !gaining
  if (gaining) {
    const bonus = '+' + Math.max(1, Math.round(r.seedGain)) + '%'
    if (boost.textContent !== bonus) boost.textContent = bonus
  }
}
