import { hitWood } from './timber-collision.js'
import { barrierAt } from './barriers.js'
import { hitRing } from './ring-collision.js'
import { propAt } from './prop-impact.js'

// Reuse the physics shapes, including rail capsules and the actual gate opening.
// Only query a short strip in front of the rider, never the camera direction.
export function forecast(r, ground) {
  if (
    r.speed < 2 ||
    !r.land ||
    r.air ||
    r.wing ||
    r.spin ||
    r.flight ||
    r.crash ||
    r.fall ||
    r.ride?.down ||
    r.ride?.active ||
    r.recovery > 0 ||
    r.launchPad ||
    r.nearby ||
    r.trip?.action ||
    (r.mischief?.event && !r.mischief.event.resolved) ||
    r.done ||
    r.vitals?.out
  )
    return null
  const max = Math.max(4.25, r.speed * 1.28)
  const ux = r.vx / r.speed,
    uz = r.vz / r.speed
  const local = {
    solids: r.solids.filter((p) => Math.abs(p.x - r.x) < max + p.r && Math.abs(p.z - r.z) < max + p.r),
    boxes: r.boxes.filter(
      (p) => Math.abs(p.x - r.x) < max + p.w / 2 + 1 && Math.abs(p.z - r.z) < max + p.d / 2 + 1,
    ),
  }
  for (let d = 0.34; d <= max; d += 0.34) {
    const x = r.x + ux * d,
      z = r.z + uz * d
    const floor = ground(x, z, r.map)
    if (!floor || Math.abs(floor.y - r.y) > 1.65) return null
    const y = floor.y
    const wood = hitWood(r.wood, x, y, z) || hitRing(r, x, y, z)
    const obj = propAt(local, x, y, z)
    const bar =
      !wood &&
      !obj &&
      r.barriers.find((o) => {
        const v = barrierAt({ x, z }, o)
        return v && y < v.high && y + 3.4 > v.low
      })
    if (!wood && !obj && !bar) continue
    const kind = wood ? wood.kind || 'trunk' : obj ? obj.impact || (obj.w ? 'building' : 'solid') : bar.kind
    let action = ''
    if (kind === 'gate' && !hitWood(r.wood, x, y, z, 2.77)) action = 'roll'
    if (kind === 'log' || (obj?.h > 0 && obj.h < 1.35) || wood?.hoop?.kind === 'jump') action = 'jump'
    if (action === 'jump' && r.speed < 6.8) action = ''
    const eta = d / r.speed
    return {
      kind,
      action,
      eta,
      ratio: d / max,
      urgent: eta <= (action === 'roll' ? 0.35 : 0.48),
      x: x - 0.33 * ux,
      z: z - 0.33 * uz,
      y,
      angle: Math.atan2(ux, uz),
    }
  }
  return null
}
