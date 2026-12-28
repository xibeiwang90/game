import * as T from 'three'
import { Craft } from './voyage-art.js'

const { sin, cos, abs, max, min, PI } = Math
const sides = [-1, 1]
const ink = 0x24182f,
  white = 0xfffdf8,
  cream = 0xffe6b8,
  rose = 0xf78082,
  gold = 0xffb424
const velvet = new T.SphereGeometry(1, 20, 13)
const pear = velvet.clone()
const pos = pear.attributes.position
for (let i = 0; i < pos.count; i++) {
  const k = 1 - 0.17 * pos.getY(i)
  pos.setXYZ(i, pos.getX(i) * k, pos.getY(i), pos.getZ(i) * k)
}

// Draw in a single bind pose, facing +Z. Rigid sections meet at round joints.
// Each animal takes one skinned draw call. The marching ants reuse the same skin.
class Rig extends Craft {
  joints = []
  skin = []
  joint(name, x, y, z, parent = 'body') {
    this.index = this.joints.length
    this.joints.push({ name, parent, x, y, z })
  }
  point(...args) {
    this.skin.push(this.index, 0, 0, 0)
    return super.point(...args)
  }
  oval(...args) {
    this.draw(velvet, ...args)
  }
  // A tapered stroke follows a soft spline. Used for whiskers, tails and pincers.
  stroke(tint, points, width, tip = width, count = 9) {
    const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
    const tube = new T.TubeGeometry(curve, count, 1, 8)
    const p = tube.attributes.position
    const v = new T.Vector3()
    for (let i = 0; i <= count; i++) {
      const u = i / count,
        k = width + (tip - width) * u
      const center = curve.getPointAt(u)
      for (let j = 0; j <= 8; j++) {
        const index = i * 9 + j
        v.fromBufferAttribute(p, index).sub(center).multiplyScalar(k).add(center)
        p.setXYZ(index, v.x, v.y, v.z)
      }
    }
    this.draw(tube, tint, 0, 0, 0, 1, 1, 1)
  }
  factory(name, animate) {
    const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.56 })
    const g = this.fin(mat).geometry
    g.setAttribute('skinIndex', new T.Uint16BufferAttribute(this.skin, 4))
    const weights = new Float32Array(this.skin.length)
    for (let i = 0; i < weights.length; i += 4) weights[i] = 1
    g.setAttribute('skinWeight', new T.BufferAttribute(weights, 4))
    const joints = this.joints
    return () => {
      const mesh = new T.SkinnedMesh(g, mat)
      mesh.name = name
      const bones = {},
        rest = {}
      for (const { name, parent, x, y, z } of joints) {
        const joint = new T.Bone()
        joint.name = name
        rest[name] = joint.position.set(x, y, z).clone()
        if (bones[parent]) joint.position.sub(rest[parent])
        const attachment = bones[parent] || mesh
        attachment.add(joint)
        bones[name] = joint
      }
      mesh.bind(new T.Skeleton(Object.values(bones)))
      mesh.frustumCulled = false
      mesh.castShadow = mesh.receiveShadow = true
      return { mesh, pose: (e, m, i, look) => animate(bones, e, m, i, look) }
    }
  }
}

// Ink outlines and a pair of catchlights stay attached when an eye blinks.
function eyes(b, x, y, z, size, yaw, parent = 'head') {
  b.joint('eyes', 0, y, z, parent)
  for (const s of sides) {
    const a = s * yaw
    const lens = (color, u, v, d, w, h, r) => {
      b.ball(
        color,
        s * x + size * (cos(a) * u + sin(a) * d),
        y + size * v,
        z + size * (cos(a) * d - sin(a) * u),
        w * size,
        h * size,
        r * size,
        0,
        a,
      )
    }
    lens(ink, 0, 0, 0, 1.06, 1.31, 0.65)
    lens(0x935253, 0, -0.48, 0.32, 0.81, 0.7, 0.33)
    lens(0x1e142b, 0, 0.15, 0.39, 0.86, 0.95, 0.38)
    lens(white, -0.29, 0.53, 0.73, 0.32, 0.35, 0.13)
    lens(0xfff6e2, 0.39, -0.42, 0.62, 0.148, 0.148, 0.1)
  }
}
function blink(b, t) {
  b.eyes.scale.y = 1 - 0.93 * max(0, cos(t * 4.4 + 1.3)) ** 72
}

function mouse(b) {
  const coat = 0xc47b50,
    mask = 0x35446e,
    paw = 0xef9977
  b.joint('body', 0, 0.53, -0.13)
  b.draw(pear, coat, 0, 0.56, -0.19, 0.462, 0.439, 0.67)
  b.oval(cream, 0, 0.45, 0.09, 0.39, 0.316, 0.45)
  // Two leather straps and a drawstring sack with a stolen gold seed.
  for (const s of sides) {
    b.stroke(
      0x763d39,
      [
        [0.17 * s, 0.91, -0.51],
        [0.39 * s, 0.79, -0.2],
        [0.424 * s, 0.54, 0.02],
        [0.256 * s, 0.31, 0.31],
      ],
      0.042,
    )
    b.soft(gold, 0.438 * s, 0.665, -0.067, 0.063, 0.105, 0.12)
  }
  b.joint('sack', 0, 0.85, -0.37)
  b.draw(pear, 0x168e97, 0, 0.991, -0.42, 0.337, 0.296, 0.316)
  for (const s of sides) {
    const a = s * 0.326
    b.oval(0xffbd32, a, 0.962, -0.424, 0.019, 0.084, 0.094, 0.0, 0, -0.575)
    b.oval(0xffeb91, s * 0.34, 0.964, -0.421, 0.011, 0.066, 0.025, 0, 0.1, -0.575)
    for (let j = -2; j <= 2; j++)
      b.ball(0xffdb8a, s * (0.297 - 0.008 * j * j), 1.096, -0.415 + j * 0.067, 0.012, 0.009, 0.02)
  }
  b.ball(0x21bbae, 0, 1.255, -0.44, 0.131, 0.143, 0.13)
  b.ball(gold, 0, 1.221, -0.44, 0.142, 0.043, 0.136)
  for (const s of sides) b.oval(0xffc340, s * 0.161, 1.212, -0.46, 0.087, 0.156, 0.091, -s * 0.46)
  b.oval(0xfff196, -0.183, 1.252, -0.388, 0.027, 0.067, 0.028, 0.46)
  b.joint('tail', 0, 0.48, -0.724)
  b.stroke(
    0xe6847c,
    [
      [0, 0.48, -0.724],
      [0, 0.256, -1.01],
      [0.205, 0.25, -1.32],
      [0.35, 0.54, -1.5],
      [0.205, 0.714, -1.584],
      [0.056, 0.648, -1.61],
    ],
    0.072,
    0.024,
    18,
  )
  b.joint('head', 0, 0.717, 0.241)
  b.draw(pear, coat, 0, 0.813, 0.42, 0.541, 0.469, 0.49)
  b.oval(mask, 0, 0.881, 0.76, 0.391, 0.132, 0.141)
  for (const s of sides) {
    b.oval(mask, 0.271 * s, 0.862, 0.777, 0.262, 0.195, 0.081, s * 0.17, s * 0.55)
    b.oval(cream, 0.135 * s, 0.698, 0.814, 0.225, 0.157, 0.185)
    b.ball(rose, 0.404 * s, 0.695, 0.709, 0.096, 0.048, 0.047, 0, s * 0.77)
    b.oval(0x542b32, 0.277 * s, 1.046, 0.745, 0.147, 0.036, 0.048, 0.24 * s, 0.57 * s)
    b.soft(white, 0.038 * s, 0.562, 0.937, 0.068, 0.097, 0.052)
    for (let j = 0; j < 2; j++) {
      const y = 0.715 - 0.064 * j
      b.stroke(
        ink,
        [
          [0.221 * s, y, 0.969],
          [0.396 * s, y + 0.024 - 0.044 * j, 1.002],
          [0.596 * s, y + 0.04 - 0.09 * j, 0.96],
        ],
        0.011,
        0.004,
        5,
      )
    }
  }
  b.oval(0x712544, 0, 0.764, 0.976, 0.109, 0.074, 0.071)
  b.ball(0xffb8b5, -0.022, 0.795, 1.034, 0.035, 0.015, 0.012)
  eyes(b, 0.275, 0.871, 0.84, 0.108, 0.5)
  for (const s of sides) {
    b.joint('ear' + s, 0.325 * s, 1.087, 0.311, 'head')
    b.oval(coat, 0.425 * s, 1.208, 0.31, 0.306, 0.317, 0.118, -s * 0.29, s * 0.36)
    b.oval(0xf28587, 0.443 * s, 1.219, 0.377, 0.234, 0.239, 0.083, -s * 0.29, s * 0.36)
    b.oval(0xffb4a0, 0.452 * s, 1.181, 0.414, 0.171, 0.143, 0.066, -s * 0.29, s * 0.36)
    for (const end of sides) {
      const z = end > 0 ? 0.362 : -0.519
      b.joint('leg' + s + ':' + end, 0.285 * s, 0.451, z)
      b.oval(coat, 0.298 * s, 0.298, z, 0.142, 0.198, end > 0 ? 0.122 : 0.187)
      b.ball(paw, 0.317 * s, 0.104, z + 0.073, 0.121, 0.104, 0.195)
    }
  }
  return (b, e, m, i, look) => {
    const t = e.age,
      a = 21 * t
    b.body.position.y = 0.53 + 0.064 * sin(a) ** 2
    b.body.rotation.x = 0.072 * cos(2 * a)
    b.head.rotation.set(-0.085 + 0.05 * sin(2 * a), look * 0.398, 0.054 * sin(a))
    b.sack.rotation.x = 0.12 * cos(2 * a - 0.7)
    b.tail.rotation.set(0.17 * sin(a), 0.36 * sin(0.6 * a), 0.12 * cos(a))
    for (const s of sides) {
      b['ear' + s].rotation.x = -0.22 + 0.138 * sin(2 * a - 0.48 * s)
      for (const end of sides) b['leg' + s + ':' + end].rotation.x = 0.62 * s * end * sin(a)
    }
    blink(b, t)
  }
}

function ants(b) {
  const lacquer = 0x9d3240,
    shell = 0x562441,
    coral = 0xf85b31
  b.joint('body', 0, 0.314, 0)
  b.oval(shell, 0, 0.354, -0.354, 0.217, 0.218, 0.315)
  b.oval(lacquer, 0, 0.35, -0.221, 0.218, 0.205, 0.118)
  b.oval(lacquer, 0, 0.34, -0.02, 0.161, 0.168, 0.21)
  b.joint('leaf', 0, 0.488, -0.28)
  b.draw(pear, 0x86cd23, 0, 0.578, -0.39, 0.198, 0.302, 0.046, 0.439, 0, -1.014)
  const orientation = new T.Euler(-1.014, 0, 0.439, 'YXZ')
  const leaf = (x, y) => {
    const z = 0.046 * Math.sqrt(max(0, 1 - (x / 0.198) ** 2 - (y / 0.302) ** 2))
    const p = new T.Vector3(x, y, z).applyEuler(orientation)
    return [p.x, 0.578 + p.y, -0.39 + p.z]
  }
  b.stroke(0xecfa8a, [leaf(0, -0.3), leaf(0, 0), leaf(0, 0.285)], 0.015, 0.007, 8)
  for (const s of sides)
    for (const d of [-0.134, -0.029, 0.08])
      b.stroke(
        0xd7f369,
        [leaf(0, d), leaf(0.084 * s, d + 0.051), leaf(0.139 * s, d + 0.112)],
        0.009,
        0.003,
        4,
      )
  b.joint('head', 0, 0.42, 0.145)
  b.draw(pear, coral, 0, 0.457, 0.276, 0.305, 0.273, 0.248)
  b.stroke(
    ink,
    [
      [-0.072, 0.384, 0.519],
      [0, 0.354, 0.522],
      [0.072, 0.384, 0.519],
    ],
    0.014,
  )
  for (const s of sides) {
    b.oval(0xffa061, 0.195 * s, 0.4, 0.461, 0.061, 0.037, 0.031, 0, 0.49 * s)
    b.ball(shell, 0.146 * s, 0.605, 0.459, 0.076, 0.018, 0.025, 0.23 * s, 0.53 * s)
  }
  eyes(b, 0.151, 0.503, 0.486, 0.081, 0.56)
  for (const s of sides) {
    b.joint('feeler' + s, 0.113 * s, 0.671, 0.327, 'head')
    b.stroke(
      shell,
      [
        [0.113 * s, 0.654, 0.29],
        [0.145 * s, 0.812, 0.304],
        [0.224 * s, 0.856, 0.381],
      ],
      0.024,
      0.017,
      6,
    )
    b.ball(gold, 0.224 * s, 0.856, 0.381, 0.041, 0.044, 0.043)
    for (let j = 0; j < 3; j++) {
      const z = (j - 1) * 0.173
      b.joint('leg' + s + ':' + j, 0.081 * s, 0.306, z * 0.55)
      b.stroke(
        shell,
        [
          [0.063 * s, 0.321, z * 0.55],
          [0.241 * s, 0.288, z * 1.13],
          [0.349 * s, 0.049, z * 1.41],
        ],
        0.043,
        0.031,
        6,
      )
      b.ball(ink, 0.349 * s, 0.042, z * 1.41 + 0.012, 0.052, 0.042, 0.071)
    }
  }
  return (b, e, m, i, look) => {
    const t = e.age + 0.133 * i,
      a = 25 * t
    b.body.position.y = 0.314 + 0.026 * sin(a) ** 2
    b.body.rotation.z = 0.093 * cos(a)
    b.head.rotation.set(-0.109, 0.379 * look + 0.091 * sin(a), 0)
    b.leaf.rotation.x = 0.134 * cos(2 * a - 0.6)
    for (const s of sides) {
      b['feeler' + s].rotation.x = 0.29 * sin(a + s)
      for (let j = 0; j < 3; j++) {
        const phase = a + j * PI
        const leg = b['leg' + s + ':' + j]
        leg.rotation.y = 0.435 * sin(phase)
        leg.rotation.z = s * 0.28 * max(0, s * cos(phase))
      }
    }
    blink(b, t)
  }
}

function hare(b) {
  const fur = 0xe1e6fb,
    boot = 0x8895c4,
    scarf = 0xe72455
  b.joint('body', 0, 0.634, -0.103)
  b.draw(pear, fur, 0, 0.638, -0.181, 0.497, 0.531, 0.673)
  b.oval(white, 0, 0.531, 0.105, 0.403, 0.41, 0.435)
  b.oval(white, 0, 0.766, -0.858, 0.226, 0.219, 0.198)
  b.oval(scarf, 0, 0.848, 0.204, 0.514, 0.173, 0.456)
  b.ball(0xff4d65, -0.363, 0.879, -0.041, 0.155, 0.155, 0.126)
  b.joint('ribbon', -0.363, 0.879, -0.049)
  b.oval(scarf, -0.405, 1.037, -0.434, 0.139, 0.056, 0.504, -0.078, 0.081, 0.359)
  b.oval(0xffbc46, -0.442, 1.173, -0.79, 0.126, 0.061, 0.047, 0, 0.081, 0.359)
  b.oval(0xc7194c, -0.442, 0.922, -0.344, 0.135, 0.065, 0.398, 0.06, 0.28, 0.115)
  b.joint('head', 0, 1.021, 0.273)
  b.draw(pear, fur, 0, 1.151, 0.385, 0.542, 0.492, 0.486)
  b.oval(white, 0, 1.052, 0.703, 0.394, 0.223, 0.184)
  b.oval(0xe27283, 0, 1.097, 0.885, 0.071, 0.05, 0.043)
  for (const s of sides) {
    b.stroke(
      ink,
      [
        [0, 1.069, 0.888],
        [s * 0.044, 1.011, 0.888],
        [s * 0.1, 1.022, 0.865],
      ],
      0.012,
      0.008,
      5,
    )
    b.oval(0xff999e, 0.399 * s, 1.057, 0.723, 0.108, 0.053, 0.043, 0, 0.745 * s)
    b.oval(boot, 0.27 * s, 1.403, 0.721, 0.094, 0.027, 0.032, -0.2 * s, 0.545 * s)
    b.ball(white, 0.054 * s, 1.603, 0.439, 0.065, 0.127, 0.064, -s * 0.53)
  }
  eyes(b, 0.266, 1.229, 0.784, 0.106, 0.506)
  for (const s of sides) {
    b.joint('ear' + s, s * 0.213, 1.444, 0.311, 'head')
    b.draw(pear, boot, 0.344 * s, 1.923, 0.163, 0.162, 0.503, 0.13, -0.236 * s, 0, -0.307)
    b.oval(fur, 0.32 * s, 1.817, 0.196, 0.171, 0.449, 0.131, -0.236 * s, 0, -0.307)
    b.oval(0xff92a7, 0.34 * s, 1.905, 0.276, 0.097, 0.343, 0.057, -0.236 * s, 0, -0.307)
    b.oval(0xffbdba, 0.339 * s, 1.837, 0.331, 0.056, 0.226, 0.024, -0.236 * s, 0, -0.307)
    b.joint('front' + s, s * 0.264, 0.604, 0.272)
    b.oval(fur, s * 0.271, 0.402, 0.339, 0.133, 0.267, 0.154, 0, 0, -0.224)
    b.oval(white, s * 0.267, 0.199, 0.458, 0.145, 0.162, 0.177)
    b.joint('hip' + s, s * 0.318, 0.555, -0.381)
    b.oval(fur, s * 0.371, 0.396, -0.358, 0.228, 0.304, 0.307)
    b.joint('foot' + s, s * 0.36, 0.189, -0.472, 'hip' + s)
    b.oval(white, s * 0.369, 0.125, -0.29, 0.152, 0.127, 0.31)
    b.oval(0xffacb5, s * 0.369, 0.022, -0.232, 0.086, 0.032, 0.132)
  }
  return (b, e, m, i, look) => {
    const t = e.age,
      h = min(1, max(0, (m.y - m.groundY) / 3.18))
    const spring = max(0, 1 - abs(abs(e.eta) - 0.89) / 0.18)
    const stretch = Math.sqrt(h),
      pitch = -0.31 * e.eta * stretch
    b.body.position.y = 0.634 - 0.079 * spring + 0.037 * (1 - h) * abs(sin(t * 14))
    b.body.scale.y = 1 - 0.115 * spring
    b.body.rotation.x = pitch
    b.head.rotation.set(-0.095 - pitch * 0.48, 0.38 * look, 0.065 * cos(7 * t))
    b.ribbon.rotation.x = 0.157 * sin(17 * t) + 0.25 * stretch
    for (const s of sides) {
      b['ear' + s].rotation.x = -0.23 - 0.68 * stretch + 0.167 * sin(10 * t - s * 0.46)
      b['ear' + s].rotation.z = s * (0.11 * stretch + 0.087 * cos(t * 8))
      b['front' + s].rotation.x = -0.16 - 0.71 * stretch + 0.158 * sin(12 * t) * s
      b['hip' + s].rotation.x = 0.94 * stretch
      b['foot' + s].rotation.x = 0.84 * stretch
    }
    blink(b, t)
  }
}

function crab(b) {
  const shell = 0xf33c28,
    orange = 0xff722a,
    shadow = 0xba2435
  b.joint('body', 0, 0.571, 0)
  b.oval(cream, 0, 0.468, 0.034, 0.576, 0.274, 0.441)
  b.oval(shell, 0, 0.619, 0, 0.67, 0.336, 0.506)
  b.oval(orange, 0, 0.694, -0.065, 0.618, 0.286, 0.456)
  b.stroke(
    ink,
    [
      [-0.12, 0.621, 0.5],
      [-0.068, 0.584, 0.515],
      [0.003, 0.58, 0.516],
      [0.107, 0.634, 0.504],
    ],
    0.018,
    0.015,
  )
  for (const s of sides) {
    b.oval(rose, 0.339 * s, 0.641, 0.433, 0.109, 0.057, 0.04, 0, 0.575 * s)
    b.ball(cream, 0.29 * s, 0.93, -0.076, 0.082, 0.03, 0.107, s * 0.26)
    b.ball(cream, 0.324 * s, 0.894, -0.223, 0.048, 0.025, 0.051, s * 0.24)
    b.ball(cream, 0.166 * s, 0.932, -0.26, 0.044, 0.026, 0.069)
    b.oval(shell, s * 0.227, 0.937, 0.227, 0.09, 0.218, 0.09)
    b.oval(white, s * 0.234, 1.077, 0.249, 0.169, 0.19, 0.149)
    b.ball(0x72233a, s * 0.226, 1.252, 0.296, 0.13, 0.034, 0.049, s * 0.28)
  }
  eyes(b, 0.222, 1.095, 0.372, 0.107, 0.172, 'body')
  for (const s of sides) {
    for (let i = 0; i < 4; i++) {
      const z = 0.216 - i * 0.163,
        x = 0.884 - 0.053 * abs(i - 1.5)
      b.joint('leg' + s + ':' + i, 0.464 * s, 0.456, z)
      b.stroke(
        shadow,
        [
          [0.423 * s, 0.471, z],
          [0.663 * s, 0.321, z * 1.48],
          [x * s, 0.039, z * 1.86],
        ],
        0.101,
        0.034,
        6,
      )
      b.ball(orange, 0.672 * s, 0.319, z * 1.5, 0.091, 0.088, 0.089)
      b.ball(0x8e2c3b, x * s, 0.039, z * 1.86, 0.041, 0.04, 0.049)
    }
    b.joint('arm' + s, 0.477 * s, 0.61, 0.198)
    b.stroke(
      shadow,
      [
        [0.45 * s, 0.6, 0.191],
        [0.666 * s, 0.534, 0.28],
        [0.821 * s, 0.709, 0.408],
      ],
      0.11,
      0.094,
    )
    b.oval(shell, 0.833 * s, 0.792, 0.389, 0.217, 0.204, 0.166, -s * 0.18)
    b.stroke(
      shell,
      [
        [0.886 * s, 0.818, 0.382],
        [0.982 * s, 1.04, 0.359],
        [0.886 * s, 1.233, 0.335],
      ],
      0.146,
      0.015,
    )
    b.oval(0xff9b4b, 0.915 * s, 0.926, 0.507, 0.061, 0.098, 0.024, 0.274 * s)
    b.joint('pinch' + s, 0.801 * s, 0.815, 0.399, 'arm' + s)
    b.stroke(
      orange,
      [
        [0.787 * s, 0.827, 0.399],
        [0.678 * s, 0.955, 0.405],
        [0.713 * s, 1.127, 0.371],
      ],
      0.125,
      0.018,
    )
  }
  return (b, e, m, i, look) => {
    const t = e.age,
      snap = max(0, 1 - abs(e.eta) * 2.36),
      step = 1 - min(1, snap * 2)
    const phase = t * 24
    b.body.position.y = 0.571 + 0.031 * step * abs(sin(phase))
    b.body.rotation.z = 0.055 * step * sin(phase)
    for (const s of sides) {
      b['arm' + s].rotation.z = s * (0.156 * sin(9 * t + s) + 0.405 * snap)
      b['pinch' + s].rotation.z = s * (0.114 - 0.244 * cos(17 * t))
      for (let i = 0; i < 4; i++) {
        const a = phase + i * PI + s * 1.35
        const leg = b['leg' + s + ':' + i]
        leg.rotation.z = s * 0.29 * max(0, sin(a)) * step
        leg.rotation.y = 0.197 * cos(a) * step
      }
    }
    blink(b, t)
  }
}

export function animalFactory(type) {
  const b = new Rig()
  return b.factory(type, { mouse, ants, hare, crab }[type](b))
}
