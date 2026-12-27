import * as T from 'three'
import { random, dataFor } from './forest-ground.js'
const { sin, cos, PI, floor, hypot } = Math
const tau = 2 * PI,
  V = (x, y, z) => new T.Vector3(x, y, z)

// The renderer and the collision pass visit the very same wood profiles.
// Keep the tree seed independent of the floor textures and decorative flowers.
export function drawOak(variant, b) {
  const rng = random(187443 + variant * 9053),
    sx = variant % 2 === 0 ? 1 : -1
  const bark = [0x95512f, 0xa85d34, 0x874632, 0x885238][variant]
  const leaves = [0x67b32d, 0x9fce28, 0x5abb47, 0x88c62c][variant]
  const middle = [0x399330, 0x79b727, 0x39a55b, 0x4aab37][variant]
  const dark = [0x0c6541, 0x267335, 0x0b7753, 0x187943][variant]
  b.shape(
    0,
    0,
    0,
    [
      [-0.1, 1.59, 0x3b3825, 0.54],
      [0.36, 1.38, 0x5f6330, 0.72],
      [0.76, 1.17, 0x855337, 0.82],
      [1.82, 0.97, bark, 0.97, 0.13 * sx],
      [3.64, 0.86, bark, 1.08, 0.41 * sx, 0.22],
      [5.38, 0.97, bark, 0.9, 0.29 * sx, 0.34],
      [6.1, 0.85, bark, 0.78, 0.1 * sx, 0.24],
      [8.9, 0.53, bark, 0.72, -0.74 * sx, 0],
      [10.18, 0.18, bark, 0.69, -0.32 * sx, 0],
    ],
    17,
    0.14,
  )
  for (let i = 0; i < 6; i++) {
    const a = (tau * (i + 0.31)) / 6,
      c = cos(a),
      s = sin(a),
      d = 1.9 + rng() * 0.7
    const root = V(c * 0.72, 1.24 + rng() * 0.69, s * 0.72)
    const foot = V(c * 1.28, 0.36, s * 1.28)
    b.branch(root, foot, 0.18, 0.48, bark)
    b.branch(foot, V(c * d, -0.1, s * d), 0.48, 0.09, 0x795037)
    b.ball(c * 1.25, 0.32, s * 1.25, 0.82, 0.39, 0.56, 0x699a30, 0, a)
  }
  // Long curving boughs break out of the trunk at staggered heights.
  for (let i = 0; i < 4; i++) {
    const a = (tau * (i + 0.04)) / 4 + variant * 0.32,
      c = cos(a),
      s = sin(a),
      h = 3.6 + rng() * 1.74
    const fork = V(c * 2.17, h + 1.68, s * 2.17),
      tip = V(c * 3.24, h + 3.99, s * 3.24)
    b.branch(V(0.22 * sx, h, 0.1), fork, 0.72, 0.47, bark, 9)
    b.branch(fork, tip, 0.49, 0.27, bark)
    b.branch(
      fork.clone().lerp(tip, 0.24),
      V(c * 3.6 + s * 1.45, h + 3.57, s * 3.6 - c * 1.45),
      0.28,
      0.11,
      bark,
    )
    // Narrow trailing vines and alternating leaves.
    if (i % 2 === 0) {
      const base = V(c * 2.36, h + 1.91, s * 2.36)
      const d = 1.32 + rng() * 0.98
      b.branch(base, base.clone().add(V(0.07, -d, 0)), 0.051, 0.024, 0x2b762c, 4)
      for (let j = 0; j < 6; j++) {
        const k = (j % 2 ? 1 : -1) * 0.14
        b.ball(
          base.x + k + 0.06,
          base.y - (d * (j + 1)) / 6,
          base.z,
          0.18,
          0.23,
          0.078,
          j % 2 ? middle : leaves,
          0,
          a,
        )
      }
    }
    b.ball(tip.x, tip.y + 0.24, tip.z, 2.18, 1.92, 2.11, dark, 1, a, 0.115)
    for (let j = 0; j < 5; j++) {
      const u = a + (tau * j) / 5
      b.ball(
        tip.x + 1.65 * cos(u),
        tip.y + 0.65 + rng() * 0.86,
        tip.z + 1.65 * sin(u),
        1.52,
        1.43,
        1.86,
        j % 2 ? middle : leaves,
        0,
        u,
        0.11,
      )
    }
  }
  b.ball(0, 10.52, 0, 4.61, 3.38, 4.12, middle, 1, 0, 0.13)
  for (let i = 0; i < 7; i++) {
    const a = (tau * i) / 7
    b.ball(2.64 * cos(a), 11.49 + rng() * 0.9, 2.64 * sin(a), 2.11, 2, 2.16, leaves, 1, a, 0.12)
  }
  // Warm shelf fungi on the bark.
  for (let i = 0; i < 4; i++) {
    const a = 0.77 + i * 0.46
    b.ball(0.29 * sx + 0.95 * cos(a), 1.91 + i * 0.39, 0.12 + 0.94 * sin(a), 0.45, 0.12, 0.36, 0xffbc53, 0, a)
    b.ball(
      0.29 * sx + 0.95 * cos(a),
      1.989 + i * 0.39,
      0.12 + 0.94 * sin(a),
      0.44,
      0.126,
      0.35,
      0xd85e20,
      0,
      a,
    )
  }
}

export function rimForest(map, brush) {
  const data = dataFor(map),
    rng = random(35762)
  const cells = new Map()
  for (let i = 0; i < 890; i++) {
    const x = rng() * 141 - 70,
      z = rng() * 183 - 138,
      d = data.distance(x, z)
    if (d < 6.8 || d > 48) continue
    const key = floor(x / 24) + ':' + floor(z / 24)
    if (!cells.has(key)) cells.set(key, brush())
    const b = cells.get(key)
    const near = d < 14,
      y = data.hill(x, z) - 1.1,
      h = 10 + rng() * 12,
      r = 0.76 + rng() * 1.32
    const lean = (rng() - 0.5) * 2.9
    const bark = near ? 0x835338 : 0x50513a
    b.shape(
      x,
      y,
      z,
      [
        [0, r * 1.29, bark, 0.63],
        [h * 0.31, r * 0.88, bark, 0.89],
        [h, r * 0.55, bark, 0.6, lean],
      ],
      near ? 9 : 6,
      0.11,
    )
    for (let j = 0; j < (near ? 4 : 2); j++) {
      const a = 2.39 * j + x,
        dx = cos(a) * 3.29,
        dz = sin(a) * 3.29
      b.branch(V(x, y + h * 0.39, z), V(x + dx, y + h * 0.72, z + dz), r * 0.56, 0.11, bark, 5)
      b.ball(x + dx, y + h * 0.74, z + dz, 4.18, 2.66, 4, near ? 0x498c28 : 0x236740, 0, a, 0.11)
    }
    b.ball(x + lean, y + h, z, 5.27, 4.37, 5.61, near ? 0x649e26 : 0x297447, 0, x, 0.14)
    b.ball(x, y + 1.18, z, 3.4, 2.7, 3.41, 0x277a39, 0, x, 0.18)
  }
  return cells.values()
}

// Only wood is solid. Foliage, fruit, the soft moss tufts and thin hanging
// vines remain permeable. No player-dependent clearance is baked in here.
export function timberBrush(out, origin = { x: 0, y: 0, z: 0 }, scale = 1, yaw = 0) {
  const u = cos(yaw) * scale,
    w = sin(yaw) * scale
  const vertex = (x, y, z) => V(origin.x + x * u + z * w, origin.y + y * scale, origin.z + z * u - x * w)
  function shape(x, y, z, rows, n, ridges = 0) {
    let last
    for (const [h, r, , , dx = 0, dz = 0] of rows) {
      const p = vertex(x + dx, y + h, z + dz)
      if (last) {
        const q = last.p,
          shift = hypot(p.x - q.x, p.z - q.z)
        // Approximate the slight lean with short offset cylinders. The
        // profile's wide foot must not follow the player into the air.
        const count = Math.min(
          4,
          Math.max(1, Math.ceil(shift / 0.54), Math.ceil(Math.abs(r - last.r) / 0.49)),
        )
        for (let i = 0; i < count; i++) {
          const f = (i + 0.5) / count
          const radius = last.r + (r - last.r) * f
          out.push({
            x: q.x + (p.x - q.x) * f,
            z: q.z + (p.z - q.z) * f,
            y: q.y + ((p.y - q.y) * i) / count,
            h: (p.y - q.y) / count,
            r:
              (radius + (Math.abs(r - last.r) * 0.23) / count) * scale * (1 + ridges * 0.77) +
              (0.33 * shift) / count,
          })
        }
      }
      last = { p, r }
    }
  }
  function branch(start, end, r, s) {
    if (Math.max(r, s) < 0.08) return
    const a = vertex(start.x, start.y, start.z),
      b = vertex(end.x, end.y, end.z)
    const count = Math.abs(r - s) > 0.19 ? 2 : 1
    for (let i = 0; i < count; i++) {
      const p = V().lerpVectors(a, b, i / count),
        q = V().lerpVectors(a, b, (i + 1) / count)
      const radius = r + ((s - r) * (i + 0.5)) / count + (Math.abs(r - s) * 0.16) / count
      out.push({ ax: p.x, ay: p.y, az: p.z, bx: q.x, by: q.y, bz: q.z, r: radius * scale })
    }
  }
  return { shape, branch, ball() {} }
}

export function shortTrees(map) {
  const trees = [],
    rng = random(561441)
  for (const p of map.palms) {
    p.angle = (rng() - 0.5) * 2.9
    p.tree = true
    drawOak(p.v, timberBrush(trees, p, p.s / 2.79, p.angle))
  }
  rimForest(map, () => timberBrush(trees))
  return trees
}

// The dominant sight line changes as the camera orbits. Only clip the
// fragments on the camera's side of the parrot, never the next tree ahead.
// This works for individual oak meshes and for verges batched into one mesh.
export function forestOcclusion() {
  const target = { value: new T.Vector3() },
    back = { value: new T.Vector3() }
  const material = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.89 })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.parrotView = target
    shader.uniforms.towardLens = back
    shader.fragmentShader =
      'uniform vec3 parrotView, towardLens;\n' +
      shader.fragmentShader.replace(
        '#include <clipping_planes_fragment>',
        `
        #include <clipping_planes_fragment>
        vec3 ray=-vViewPosition;
        float along=dot(ray,parrotView)/max(.01,dot(parrotView,parrotView));
        float behind=dot(ray-parrotView,towardLens);
        if(behind>.025 && along<1.14){
          float radius=mix(5.65,1.95,smoothstep(.22,.95,along));
          float distanceToRay=length(ray-clamp(along,0.,1.)*parrotView);
          float coverage=smoothstep(radius-.28,radius+.52,distanceToRay);
          float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
          if(coverage<=noise)discard;
        }`,
      )
  }
  function update(camera, run) {
    camera.updateMatrixWorld()
    const p = camera.position
    target.value.set(run.x, run.y + 1.82, run.z).applyMatrix4(camera.matrixWorldInverse)
    back.value.set(p.x - run.x, 0, p.z - run.z).transformDirection(camera.matrixWorldInverse)
  }
  return { material, update }
}
