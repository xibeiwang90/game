import * as T from 'three'
import {
  build,
  TAU,
  PI,
  sin,
  cos,
  down,
  cord,
  bead,
  blossom,
  star,
  milk,
  white,
  gold,
  ruby,
  ink,
  aqua,
  ocean,
} from './friend-forms.js'
export { makePrize } from './friend-prizes.js'

const siblings = [
  { bright: 0xf53153, shadow: 0xb11c47, trim: gold },
  { bright: 0x12afbc, shadow: 0x136aa8, trim: 0xffd92e },
  { bright: 0xff951b, shadow: 0xe54a25, trim: 0x34e3bb },
]
const sides = [-1, 1]

// Each batch has its own pivot. Both eyes including their highlights are
// grouped at eye height, so a blink needs just one scale change.
function eyes(model, head, lift, z, r, separation) {
  const b = build('Bright eyes')
  for (const s of sides) {
    const x = separation * s
    const a = 0.39 * s
    b.oval(x, 0, z, r * 1.04, r * 1.19, r * 0.54, 0x321821, 0, a)
    b.oval(x + 0.011 * s, 0.014, z + 0.024, r * 0.96, r * 1.04, r * 0.464, 0x170e1a, 0, a)
    for (const [u, h, k] of [
      [-0.126, 0.188, 0.319],
      [0.146, -0.162, 0.155],
    ]) {
      const w = r * k
      bead(
        b,
        x + 0.011 * s + r * (u * cos(a) + 0.211 * sin(a)),
        h * r,
        z + 0.024 + r * (0.211 * cos(a) - u * sin(a)),
        w,
        w,
        w * 0.635,
        white,
        0,
        a,
      )
    }
    bead(
      head,
      x - s * 0.032,
      lift + r * 0.83,
      z - (model.bird ? 0.076 : 0.053),
      0.105,
      0.043,
      0.062,
      model.brow,
      0,
      a,
      -s * 0.29,
    )
    const [bx, by, bz, ba] = model.cheek
    head.oval(s * bx, by, bz, 0.195, 0.089, 0.048, model.blush, 0, ba * s)
  }
  const pair = b.finish(false)
  pair.position.y = lift
  return pair
}

function mouth(b, depth, y, r) {
  for (const s of sides) {
    cord(
      b,
      [
        [0, y, depth],
        [s * r * 0.39, y - r * 0.38, depth - 0.008],
        [s * r * 0.81, y - r * 0.33, depth - 0.018],
        [s * r, y - r * 0.12, depth - 0.025],
      ],
      0.016,
      ink,
      7,
    )
  }
  b.oval(0, y + 0.031, depth, 0.133, 0.087, 0.087, ink)
  bead(b, -0.023, y + 0.052, depth + 0.044, 0.046, 0.019, 0.014, 0xffe5db)
}

function birthdayHat(head, c) {
  const b = build('Party hat')
  const crown = 0.547
  b.cone(0, crown * 0.5, 0, 0.016, 0.264, crown, c.bright)
  b.cone(0, 0.158, 0, 0.168, 0.218, 0.102, c.trim)
  b.cone(0, 0.33, 0, 0.096, 0.131, 0.067, milk)
  b.ring(0, 0, 0, 0.252, 0.047, c.shadow, PI / 2)
  for (let i = 0; i < 12; i++) {
    const a = (TAU * i) / 12
    bead(b, 0.244 * sin(a), -0.016, 0.244 * cos(a), 0.113, 0.096, 0.113, milk)
  }
  b.oval(0, crown, 0, 0.176, 0.176, 0.176, c.trim)
  star(b, 0, 0.227, 0.185, 0.103, white)
  const g = b.finish()
  g.position.set(-0.165, 0.548, 0.034)
  g.rotation.set(0.06, 0, 0.294)
  head.group.add(g)
}

function hamster(body, head, c, index) {
  const coat = [0xe58a38, 0xd37834, 0xffaf48][index]
  down(body, 0, 0.628, 0, 1.29, 1.116, 1.115, coat, milk, 0.66)
  body.oval(0, 0.51, -0.547, 0.31, 0.31, 0.32, milk)
  down(head, 0, 0, 0, 1.667, 1.33, 1.364, coat, 0xffedc4, 0.054, 0.124)
  for (const s of sides) {
    head.oval(s * 0.559, 0.409, -0.073, 0.544, 0.564, 0.356, 0xb95729, 0, s * 0.201, -s * 0.278)
    head.oval(s * 0.567, 0.414, 0.022, 0.487, 0.485, 0.266, coat, 0, s * 0.201)
    head.oval(s * 0.58, 0.442, 0.108, 0.346, 0.33, 0.125, 0xfc8876, 0, s * 0.201)
    head.oval(s * 0.367, -0.209, 0.431, 0.805, 0.521, 0.392, 0xffedc4, 0, s * 0.37)
    head.oval(s * 0.102, -0.115, 0.64, 0.311, 0.218, 0.136, milk)
    body.oval(0.305 * s, 0.133, 0.174, 0.464, 0.271, 0.552, 0xffc58b, 0, -s * 0.18)
    for (let i = 0; i < 2; i++)
      bead(body, s * (0.283 + 0.087 * i), 0.148, 0.433, 0.086, 0.101, 0.073, 0xffd8af)
    body.oval(0.145 * s, 0.807, 0.548, 0.33, 0.262, 0.155, c.bright, 0, 0, 0.225 * s)
  }
  body.oval(0, 0.803, 0.631, 0.168, 0.181, 0.149, c.trim)
  head.box(0, -0.222, 0.703, 0.126, 0.111, 0.053, white, 0.022, -0.09)
  mouth(head, 0.726, -0.133, 0.111)
  birthdayHat(head, c)
  return {
    coat,
    paw: 0xffd5aa,
    brow: 0x8d4422,
    blush: 0xff887d,
    cheek: [0.494, -0.146, 0.594, 0.41],
    y: 1.319,
    z: 0.616,
    ey: 0.041,
    space: 0.323,
    r: 0.262,
  }
}

function chick(body, head, c, index) {
  const coat = [0xffc020, 0xffdb45, 0xffa42e][index],
    tip = 0xff8015
  for (const s of sides) {
    body.oval(0.302 * s, 0.14, 0.142, 0.403, 0.244, 0.56, tip)
    for (let j = -1; j < 2; j++)
      bead(body, 0.304 * s + 0.12 * j, 0.111, 0.326, 0.167, 0.153, 0.293, tip, 0, j * 0.22)
    body.oval(0.136 * s, 0.821, -0.722, 0.28, 0.738, 0.226, coat, -1.138, 0, -s * 0.39)
    head.oval(0.218 * s, 0.693, 0.052, 0.24, 0.65, 0.212, coat, -0.47, 0, -s * 0.58)
    head.oval(0.686 * s, -0.004, 0.02, 0.439, 0.267, 0.629, coat, 0, 0, 0.513 * s)
  }
  down(head, 0, 0, 0, 1.677, 1.77, 1.572, coat, 0xfff3cf, 0.023, 0.188)
  head.oval(0.047, 0.889, -0.023, 0.298, 0.726, 0.262, coat, -0.47, 0, -0.423)
  head.oval(0, -0.051, 0.795, 0.324, 0.178, 0.23, 0xb03c1c)
  head.oval(0, -0.105, 0.814, 0.247, 0.121, 0.182, tip)
  head.oval(0, 0.019, 0.822, 0.37, 0.182, 0.288, 0xff951d)
  for (const s of sides) bead(head, 0.069 * s, 0.077, 0.912, 0.028, 0.021, 0.045, 0xb95c1a)
  head.oval(-0.71, 0.597, 0.166, 0.205, 0.487, 0.125, 0x36a02a, 0, 0, 0.887)
  blossom(head, -0.561, 0.542, 0.353, 0.256, c.bright, milk, 6)
  bead(head, -0.571, 0.549, 0.472, 0.121, 0.109, 0.072, c.trim)
  return {
    coat,
    paw: milk,
    brow: 0xc56b1a,
    blush: 0xff8961,
    cheek: [0.488, -0.027, 0.648, 0.589],
    y: 1.076,
    z: 0.705,
    ey: 0.146,
    space: 0.332,
    r: 0.278,
    bird: true,
  }
}

function rabbit(body, head, c, index) {
  const coat = [0xfbfafa, 0xf8faff, 0xfff5e5][index]
  down(body, 0, 0.591, 0, 1.199, 1.078, 1.096, 0xdceaf7, coat, 0.57)
  body.oval(0, 0.482, -0.558, 0.478, 0.421, 0.463, white)
  down(head, 0, 0, 0, 1.514, 1.206, 1.313, coat, white, -0.019, 0.119)
  for (const s of sides) {
    const lean = s < 0 ? 0.431 : -0.166
    head.oval(0.373 * s, 0.686, -0.123, 0.422, 1.057, 0.349, 0xeaf3ff, -0.15, 0, lean)
    head.oval(0.379 * s, 0.731, 0.019, 0.266, 0.752, 0.137, 0xfb9eac, -0.145, 0, lean)
    head.oval(0.378 * s, 0.732, 0.063, 0.165, 0.589, 0.083, 0xffc1bb, -0.145, 0, lean)
    body.oval(0.289 * s, 0.149, 0.207, 0.433, 0.293, 0.606, coat, 0, -s * 0.146)
    body.oval(0.289 * s, 0.157, 0.46, 0.254, 0.149, 0.118, 0xffb9b7)
    head.oval(s * 0.093, -0.101, 0.637, 0.226, 0.182, 0.09, white)
  }
  mouth(head, 0.687, -0.119, 0.094)
  head.oval(0, -0.083, 0.72, 0.102, 0.064, 0.047, 0xed6b69)
  body.oval(0, 0.847, 0.019, 1.287, 0.311, 1.201, c.shadow)
  body.oval(0, 0.881, 0.026, 1.312, 0.289, 1.231, c.bright)
  // Striped scarf with a gathered knot and a short fringe.
  const scarf = build('Scarf')
  scarf.box(0, -0.193, 0, 0.262, 0.577, 0.127, c.bright, 0.052)
  for (let j = 0; j < 2; j++) scarf.box(0, -0.293 - j * 0.094, 0, 0.263, 0.044, 0.138, milk, 0.015)
  for (let i = -2; i <= 2; i++) bead(scarf, i * 0.049, -0.505, 0, 0.044, 0.127, 0.085, c.shadow)
  const end = scarf.finish()
  end.position.set(0.312, 0.866, 0.554)
  end.rotation.z = 0.264
  body.group.add(end)
  body.oval(0.339, 0.833, 0.567, 0.333, 0.28, 0.239, c.bright)
  star(body, 0.33, 0.835, 0.694, 0.106, c.trim)
  return {
    coat,
    paw: 0xf9fbff,
    brow: 0xaf7e7c,
    blush: 0xff91a3,
    cheek: [0.448, -0.105, 0.529, 0.526],
    y: 1.345,
    z: 0.587,
    ey: 0.055,
    space: 0.304,
    r: 0.236,
  }
}

function otter(body, head, c, index) {
  const coat = [0xa55732, 0xb76536, 0xc07a48][index]
  const cocoa = 0x663327,
    cream = 0xffd99a
  down(body, 0, 0.639, 0, 1.259, 1.169, 1.075, coat, cream, 0.59)
  body.oval(-0.125, 0.341, -0.639, 0.453, 0.447, 1.061, coat, -0.295, 0.373)
  down(head, 0, 0, 0, 1.626, 1.309, 1.382, coat, cream, -0.012, 0.075)
  for (const s of sides) {
    head.oval(0.69 * s, 0.196, -0.024, 0.403, 0.409, 0.328, cocoa)
    head.oval(0.706 * s, 0.203, 0.042, 0.347, 0.351, 0.236, coat)
    head.oval(0.719 * s, 0.199, 0.122, 0.226, 0.226, 0.129, 0x6d3b30)
    head.oval(0.121 * s, -0.132, 0.635, 0.431, 0.364, 0.188, 0xffeab8)
    for (let i = 0; i < 3; i++)
      bead(
        head,
        s * (0.197 + (i === 1 ? 0.061 : 0)),
        -0.128 + 0.055 * (i - 1),
        0.718,
        0.029,
        0.026,
        0.028,
        cocoa,
      )
    body.oval(0.324 * s, 0.137, 0.186, 0.409, 0.271, 0.569, cocoa, 0, -0.249 * s)
    body.oval(0.202 * s, 0.776, 0.509, 0.249, 0.606, 0.139, c.bright, -0.473, 0, -s * 0.894)
  }
  body.oval(0, 0.673, 0.557, 0.214, 0.193, 0.134, c.shadow)
  body.oval(0.05, 0.526, 0.551, 0.133, 0.282, 0.108, c.bright, 0, 0, 0.268)
  mouth(head, 0.735, -0.166, 0.089)
  head.oval(0, -0.033, 0.78, 0.247, 0.162, 0.135, ink)
  bead(head, -0.043, 0.007, 0.84, 0.06, 0.032, 0.019, milk)
  const hat = build('Sailor cap')
  hat.oval(0, 0.035, 0, 0.904, 0.27, 0.798, ocean)
  hat.oval(0, 0.111, 0, 0.913, 0.227, 0.812, c.bright)
  hat.oval(0, 0.241, -0.031, 1.011, 0.417, 0.968, white)
  hat.oval(0, 0.061, 0.312, 0.741, 0.081, 0.461, ocean, 0.057)
  hat.oval(0, 0.251, 0.438, 0.266, 0.266, 0.069, 0x0f4d8c)
  star(hat, 0, 0.246, 0.482, 0.105, gold)
  const cap = hat.finish()
  cap.position.set(0.072, 0.544, 0.027)
  cap.rotation.z = -0.151
  head.group.add(cap)
  return {
    coat,
    paw: cocoa,
    brow: cream,
    blush: 0xf58567,
    cheek: [0.474, -0.129, 0.552, 0.619],
    y: 1.333,
    z: 0.627,
    ey: 0.071,
    space: 0.326,
    r: 0.247,
  }
}

function arm(model, s) {
  const b = build(s === 1 ? 'Left paw' : 'Right paw')
  const { coat, paw, bird } = model
  if (bird) {
    b.oval(0, -0.197, 0, 0.436, 0.696, 0.55, coat)
    for (let i = -1; i <= 1; i++)
      b.oval(
        s * i * 0.084,
        -0.411 + 0.061 * i,
        0.124 * i,
        0.249,
        0.381,
        0.242,
        i === -1 ? 0xff9314 : coat,
        0,
        0,
        i * s * 0.37,
      )
  } else {
    b.oval(0, -0.191, 0, 0.347, 0.53, 0.353, coat)
    b.oval(0, -0.338, 0.074, 0.302, 0.314, 0.322, paw)
    bead(b, 0, -0.36, 0.221, 0.154, 0.122, 0.049, 0xff9e89)
    for (let i = -1; i < 2; i++)
      bead(b, 0.083 * i, -0.432 + 0.026 * i * i, 0.19, 0.069, 0.081, 0.079, 0xffb598)
  }
  const group = b.finish()
  group.position.set(s * (bird ? 0.679 : 0.556), bird ? 1.042 : 0.804, bird ? 0.03 : 0.184)
  return group
}

const contact = new T.CircleGeometry(1.14, 32)
const center = new Float32Array(contact.attributes.position.count)
center[0] = 1
contact.setAttribute('shade', new T.BufferAttribute(center, 1))
function shadow() {
  const m = new T.ShaderMaterial({
    uniforms: { alpha: { value: 0.51 } },
    transparent: true,
    depthWrite: false,
    vertexShader: `varying float mask;attribute float shade;
    void main(){mask=shade;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying float mask;uniform float alpha;
    void main(){gl_FragColor=vec4(.105,.056,.077,smoothstep(.03,.94,mask)*alpha);}`,
  })
  const mesh = new T.Mesh(contact, m)
  mesh.rotation.x = -PI / 2
  mesh.position.y = 0.032
  return mesh
}

export function createFriend(sceneId, index = 0) {
  const root = new T.Group(),
    puppet = new T.Group()
  const base = build('Body'),
    face = build('Face')
  const sculpt = { home: hamster, forest: chick, snow: rabbit, island: otter }[sceneId]
  const model = sculpt(base, face, siblings[index], index)
  const eyesGroup = eyes(model, face, model.ey, model.z, model.r, model.space)
  const body = base.finish(),
    head = face.finish()
  head.add(eyesGroup)
  head.position.y = model.y
  const arms = sides.map((s) => arm(model, s))
  const shade = shadow()
  puppet.add(body, head, ...arms)
  root.add(puppet, shade)
  root.name = ['栗栗', '小啾', '雪球', '海獭'][['home', 'forest', 'snow', 'island'].indexOf(sceneId)]

  function update(t, happy = false) {
    const u = t + index * 1.257,
      breathe = sin(3.83 * u)
    const beat = (u * 1.399) % 1
    const hop = happy ? Math.max(0, 1 - ((beat - 0.47) / 0.419) ** 2) : 0
    const crouch = happy ? 0.092 * (1 - hop) ** 2 : 0
    const bob = 1 + breathe * 0.021 - crouch + 0.031 * hop
    puppet.position.y = 0.288 * hop
    puppet.scale.set(1 / Math.sqrt(bob), bob, 1 / Math.sqrt(bob))
    puppet.rotation.z = (happy ? 0.105 : 0.034) * sin(u * (happy ? 8.79 : 2.42))
    head.rotation.x = (model.bird ? -0.089 : -0.184) + 0.048 * sin(u * 2.47) - 0.079 * hop
    head.rotation.z = (happy ? 0.061 : 0.077) * sin(2.54 * u + 0.61)
    head.rotation.y = 0.119 * sin(1.88 * u)
    const blink = Math.abs((u % 3.28) - 2.78)
    eyesGroup.scale.y = Math.max(0.065, T.MathUtils.smoothstep(blink, 0.019, 0.124))
    const wave = T.MathUtils.smoothstep(sin(u * 2.31), -0.17, 0.49)
    for (let i = 0; i < 2; i++) {
      const s = sides[i]
      const lift = happy
        ? 1.76 + 0.398 * sin(12 * u + i * 0.63)
        : (model.bird ? 0.424 : 0.156) + 0.086 * breathe + (i === 1 ? wave * (1.57 + 0.315 * sin(14 * u)) : 0)
      arms[i].rotation.set(-0.402 + 0.08 * breathe, 0, s * lift)
    }
    shade.material.uniforms.alpha.value = 0.51 - 0.246 * hop
  }
  update(0, false)
  return { root, update }
}
