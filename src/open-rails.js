// Independent posts, not continuous walls. The deck builders and these
// capsules use the same station counts, edge offsets and cap heights.
const { sin, cos, hypot, ceil } = Math
export const grovePost = { shaft: 0.23, crown: 0.29, tip: 1.35 }
export const reefPost = { shaft: 0.188, crown: 0.16, tip: 1.22 }
export const flagPost = { spacing: 5.7, shaft: 0.17, foot: 0.38, tip: 7.47, crown: 0.33 }

export function groveLayout(length, width) {
  return { count: ceil(length / 10), edge: width / 2 - 0.34 }
}
export function reefLayout(length, width, planks) {
  return {
    count: ceil(length / (planks ? 0.85 : 2.76)),
    edge: width / 2 - 0.16,
    hasPost: (i) => !planks || i % 5 === 2,
  }
}

function upright(x, y, z, r, height) {
  return { x1: x, y1: y + r, z1: z, x2: x, y2: y + height - r, z2: z, r }
}

function posts(bridge, layout, style) {
  const { x1, y1, z1, x2, y2, z2, width } = bridge
  const dx = x2 - x1,
    dz = z2 - z1,
    length = hypot(dx, dz)
  if (!length) return []
  const { count, edge, hasPost } = layout(length, width, bridge.type === 'planks')
  const out = []
  for (let i = 0; i < count; i++) {
    if (hasPost && !hasPost(i)) continue
    const t = (i + 0.5) / count
    const x = x1 + dx * t,
      y = y1 + (y2 - y1) * t,
      z = z1 + dz * t
    for (const s of [-1, 1]) {
      const offset = (s * edge) / length
      out.push(upright(x - dz * offset, y, z + dx * offset, style.shaft, style.tip + style.crown))
    }
  }
  return out
}

export function reefRails(b) {
  return b.type === 'tile' || b.type === 'planks' ? posts(b, reefLayout, reefPost) : []
}

// A bunting cord is soft; only the two poles and their weighted feet block
// the rider. The same local model is used on the main voyage and the reef.
export function festoonRails(x, y, z, scale, yaw) {
  const out = []
  for (const side of [-1, 1]) {
    const d = side * scale * flagPost.spacing,
      u = x + cos(yaw) * d,
      v = z - sin(yaw) * d
    out.push(
      upright(u, y, v, scale * flagPost.shaft, scale * (flagPost.tip + flagPost.crown)),
      upright(u, y + 0.11 * scale, v, scale * flagPost.foot, 1.57 * scale),
    )
  }
  return out
}
export function reefFlags({ key, x, z, s, a }, y) {
  if (key === 'tower' || key === 'cabin') return [x + sin(a) * 5 * s, y, z + cos(a) * 5 * s, 1.14, a]
}

export function openRails(map) {
  if (!map.open) return []
  const out = []
  for (const b of map.bridges) {
    if (b.apron) continue
    // The broad slopes and the toy room corridors only have painted curbs.
    if (b.wide === false) out.push(...posts(b, groveLayout, grovePost))
    else out.push(...reefRails(b))
  }
  for (const land of map.islands)
    for (const o of land.dress ?? []) {
      const flags = reefFlags(o, land.y)
      if (flags) out.push(...festoonRails(...flags))
    }
  return out
}
