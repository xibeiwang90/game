import * as T from 'three'

// Preserve original GLB buffers. A preview may be cloned from a dressed
// bird, so even a clone needs to be able to find the true undyed geometry.
const natural = new WeakMap()
const palettes = new WeakMap()

export function undyed(geometry) {
  return natural.get(geometry) || geometry
}

// The beak and face share the Head bone. Use the connectivity of the
// exported mesh so no triangle on the bill gets cut in half by a colour.
function headParts(g) {
  const p = g.attributes.position
  const root = Int32Array.from({ length: p.count }, (_, i) => i)
  function part(i) {
    while (i !== root[i]) i = root[i] = root[root[i]]
    return i
  }
  const idx = g.index.array
  for (let i = 0; i < idx.length; i += 3) {
    const key = part(idx[i])
    root[part(idx[i + 1])] = key
    root[part(idx[i + 2])] = key
  }
  const bounds = new Map()
  for (let i = 0; i < p.count; i++) {
    const key = part(i),
      x = p.getX(i) * 175
    const edge = bounds.get(key)
    if (edge) {
      edge.low = Math.min(x, edge.low)
      edge.high = Math.max(x, edge.high)
    } else bounds.set(key, { low: x, high: x })
  }
  return (i) => {
    const edge = bounds.get(part(i))
    return (edge.low + edge.high) * 0.5
  }
}

const clamp = (x) => Math.max(0, Math.min(1, x))
function featherMap(mesh, g) {
  if (palettes.has(g)) return palettes.get(g)
  const { position, skinIndex, color } = g.attributes
  const part = skinIndex ? headParts(g) : null
  const map = new Float32Array(position.count * 4)
  for (let i = 0; i < position.count; i++) {
    const n = i * 4
    const x = position.getX(i) * 175,
      y = position.getY(i) * 175
    const bone = skinIndex ? mesh.skeleton.bones[skinIndex.getX(i)].name : mesh.parent.parent.name
    const pixel = color.getX(i) * 0.3 + color.getY(i) * 0.54 + color.getZ(i) * 0.16
    let a = 0,
      b = 0,
      c = 0
    if (bone === 'Head') {
      if (!part || part(i) > 109 || pixel < 0.017) continue
      // Keep the cheek decals and near-white masks legible in every scheme.
      if (part(i) > 57 && part(i) < 103 && pixel > 0.67) continue
      c = 0.22 * clamp((240 - y) / 72)
      b = 0.3 * clamp((x - 48) / 48) * clamp((272 - y) / 60)
      a = 1 - b - c
    } else if (bone === 'Crown') {
      b = clamp((y - 323) / 68) * 0.64
      c = 1 - b
    } else if (bone === 'Chest') {
      b = 0.26 + 0.74 * clamp((x + 19) / 76)
      a = 1 - b
    } else if (bone === 'Tail') {
      b = clamp((-x - 145) / 68) * 0.82
      c = 1 - b
    } else if (bone.startsWith('Wing') || bone.startsWith('Fan')) {
      const outer = bone.startsWith('Fan')
      const t = clamp((156 - y - x * 0.56) / 140)
      c = outer ? 0.55 + 0.45 * t : t
      b = (1 - c) * (outer ? 0.5 : 0.21)
      a = 1 - b - c
    } else continue
    // Modulate the new colour by the source shading, retaining feather edges.
    const shade = 0.7 + 0.43 * Math.sqrt(pixel)
    map[n] = a * shade
    map[n + 1] = b * shade
    map[n + 2] = c * shade
    map[n + 3] = 1
  }
  palettes.set(g, map)
  return map
}

export function tintBird(bird, item) {
  const tones = item?.colors.map((hex) => new T.Color(hex))
  bird.traverse((mesh) => {
    if (
      !mesh.isMesh ||
      (!mesh.isSkinnedMesh &&
        !['Sulphur fan', 'Rose quartz crest', 'Sapphire mantle'].includes(mesh.parent.name))
    )
      return
    if (mesh.isSkinnedMesh && mesh.material.name !== 'Satin feathers') return
    const source = undyed(mesh.geometry)
    if (!tones) {
      if (source !== mesh.geometry) {
        mesh.geometry.dispose()
        mesh.geometry = source
      }
      return
    }
    if (mesh.geometry === source) {
      mesh.geometry = source.clone()
      natural.set(mesh.geometry, source)
    }
    const color = mesh.geometry.attributes.color
    const mask = featherMap(mesh, source)
    const [a, b, c] = tones
    for (let i = 0; i < color.count; i++) {
      const n = i * 4
      if (!mask[n + 3]) continue
      const x = mask[n],
        y = mask[n + 1],
        z = mask[n + 2]
      color.setXYZ(i, a.r * x + b.r * y + c.r * z, a.g * x + b.g * y + c.g * z, a.b * x + b.b * y + c.b * z)
    }
    color.needsUpdate = true
  })
}
