import * as T from 'three'
import { alpineMap, furnishings } from './alpine-route.js'
import { materials } from './alpine-shapes.js'
import { catalog } from './alpine-models.js'
import { terrain } from './alpine-terrain.js'
import { weather, cableCars, banks, fairground } from './alpine-valley.js'

export { alpineMap }
export function alpine(scene, time, sunset) {
  const mats = materials(),
    item = catalog(mats)
  const valley = new T.Group(),
    chunks = [],
    props = []
  scene.add(valley)
  valley.name = 'Snowbell Express'
  const place = (m, x, y, z, a, range) => {
    m.position.set(x, y, z)
    m.rotation.y = a
    m.updateMatrix()
    m.matrixAutoUpdate = false
    m.visible = false
    chunks.push({ m, x, z, r2: range * range })
    valley.add(m)
  }
  const sky = weather(scene, time)
  terrain(place, mats)
  banks(place, mats)
  for (const { x, y, z, angle, scale, type, tone, radius, height } of furnishings) {
    const g = item(type, tone)
    g.position.set(x, y, z)
    g.scale.setScalar(scale)
    g.rotation.y = angle
    g.updateMatrix()
    g.matrixAutoUpdate = false
    g.visible = false
    valley.add(g)
    props.push({ g, x, y, z, radius, height, type })
  }
  const animateWheels = fairground(valley, mats)
  const lines = cableCars(place, item, mats)
  for (const { pods } of lines) for (const { g } of pods) valley.add(g)

  return (camera, run, t) => {
    sky(camera)
    animateWheels(run, t)
    const { x, y, z } = run,
      c = camera.position,
      dx = c.x - x,
      dz = c.z - z,
      d = dx * dx + dz * dz + 0.001
    for (const o of chunks) o.m.visible = (x - o.x) ** 2 + (z - o.z) ** 2 < o.r2
    for (const o of props) {
      const u = o.x - x,
        v = o.z - z
      let show = u * u + v * v < 136 * 136
      // Cut the model away when it would cover a freely orbiting camera.
      if (show && u * u + v * v < 29 * 29) {
        const k = Math.min(1, (u * dx + v * dz) / d)
        const near = o.type === 'festoon' ? 8.4 : o.radius + 0.28
        if (
          k > 0.03 &&
          (u - k * dx) ** 2 + (v - k * dz) ** 2 < near * near &&
          o.y + o.height > y + 1.4 + k * (c.y - y - 1.4)
        )
          show = false
      }
      o.g.visible = show
    }
    for (const line of lines) {
      const { midX, midZ, len, h, x1, z1, dx, dz, pods } = line
      const active = (midX - x) ** 2 + (midZ - z) ** 2 < (len * 0.5 + 85) ** 2
      for (const { g, s, offset } of pods) {
        if (!active) {
          g.visible = false
          continue
        }
        const f = (offset + (((s * t * 5.7) / len) % 1) + 1) % 1
        const u = x1 + dx * f - (3.69 * s * dz) / len,
          v = z1 + dz * f + (3.69 * s * dx) / len
        g.visible = (x - u) ** 2 + (z - v) ** 2 < 82 * 82
        if (g.visible) g.position.set(u, h(f) - 5.61, v)
      }
    }
  }
}
