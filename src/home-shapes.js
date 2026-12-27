import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export const { PI, sin, cos } = Math
export const TAU = 2 * PI
export const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
export const oak = 0xbb6c3a,
  honey = 0xe19b56,
  cocoa = 0x673a31,
  ivory = 0xffeed1,
  milk = 0xfff8e9,
  marine = 0x156b79,
  moss = 0x428678,
  teal = 0x36b6af,
  lemon = 0xffbc28,
  tomato = 0xeb5742,
  blue = 0x416ca5
const base = new T.BoxGeometry(),
  sphere = new T.SphereGeometry(0.5, 14, 10),
  cylinder = new T.CylinderGeometry(0.5, 0.5, 1, 20)
const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, side: T.DoubleSide })
const bevels = new Map()
let serial = 1
export function resetMaterials() {
  serial = 1
  bevels.clear()
}
export function random() {
  serial = (Math.imul(serial, 1664525) + 1013904223) >>> 0
  return serial / 4294967296
}
export function paint(w, h, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d'), w, h)
  const t = new T.CanvasTexture(canvas)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  return t
}
export function plane(group, map, x, y, z, w, h, rx = 0, lit = true, transparent = false) {
  const M = lit ? T.MeshStandardMaterial : T.MeshBasicMaterial
  const m = new T.Mesh(new T.PlaneGeometry(w, h), new M({ map, transparent, depthWrite: !transparent }))
  m.position.set(x, y, z)
  m.rotation.x = rx
  m.receiveShadow = lit
  group.add(m)
  return m
}

// Static furniture shares vertex colours, with one indexed mesh per occluder.
export function build(name) {
  const group = new T.Group()
  group.name = name
  const xyz = [],
    norm = [],
    rgb = [],
    indices = []
  const p = v(),
    mat = new T.Matrix4(),
    nm = new T.Matrix3()
  function shape(geometry, color, x, y, z, w = 1, h = 1, d = 1, rx = 0, ry = 0, rz = 0) {
    const attrs = geometry.attributes,
      start = xyz.length / 3
    const tint = new T.Color(color)
    mat.makeRotationFromEuler(new T.Euler(rx, ry, rz, 'YXZ'))
    mat.scale(v(w, h, d))
    mat.setPosition(x, y, z)
    nm.getNormalMatrix(mat)
    for (let i = 0; i < attrs.position.count; i++) {
      p.fromBufferAttribute(attrs.position, i).applyMatrix4(mat)
      xyz.push(p.x, p.y, p.z)
      p.fromBufferAttribute(attrs.normal, i).applyMatrix3(nm).normalize()
      norm.push(p.x, p.y, p.z)
      const c = attrs.color ? new T.Color().fromBufferAttribute(attrs.color, i) : tint
      rgb.push(c.r, c.g, c.b)
    }
    if (geometry.index) for (const j of geometry.index.array) indices.push(start + j)
    else for (let i = 0; i < attrs.position.count; i++) indices.push(start + i)
  }
  function box(x, y, z, w, h, d, c, r = 0, rx = 0, ry = 0, rz = 0) {
    if (!r) return shape(base, c, x, y, z, w, h, d, rx, ry, rz)
    const k = [w, h, d, r].join()
    let g = bevels.get(k)
    if (!g) {
      g = new RoundedBoxGeometry(w, h, d, r > 0.27 ? 2 : 1, r)
      bevels.set(k, g)
    }
    shape(g, c, x, y, z, 1, 1, 1, rx, ry, rz)
  }
  function oval(x, y, z, w, h, d, c, rx = 0, ry = 0, rz = 0) {
    shape(sphere, c, x, y, z, w, h, d, rx, ry, rz)
  }
  function cone(x, y, z, rTop, rBottom, h, c, rx = 0, ry = 0, rz = 0, n = 18) {
    shape(new T.CylinderGeometry(rTop, rBottom, h, n), c, x, y, z, 1, 1, 1, rx, ry, rz)
  }
  function disc(x, y, z, w, h, d, c, rx = 0, ry = 0, rz = 0) {
    shape(cylinder, c, x, y, z, w, h, d, rx, ry, rz)
  }
  function line(x, y, z, X, Y, Z, r, c) {
    const a = v(x, y, z),
      b = v(X, Y, Z)
    const q = new T.Quaternion().setFromUnitVectors(v(0, 1, 0), b.clone().sub(a).normalize())
    const e = new T.Euler().setFromQuaternion(q, 'YXZ')
    disc((x + X) * 0.5, (y + Y) * 0.5, (z + Z) * 0.5, r * 2, a.distanceTo(b), r * 2, c, e.x, e.y, e.z)
  }
  function ring(x, y, z, r, t, c, rx = 0, ry = 0, rz = 0) {
    shape(new T.TorusGeometry(r, t, 6, 28), c, x, y, z, 1, 1, 1, rx, ry, rz)
  }
  function finish(shadow = true) {
    const g = new T.BufferGeometry()
    for (const [key, values] of [
      ['position', xyz],
      ['normal', norm],
      ['color', rgb],
    ])
      g.setAttribute(key, new T.Float32BufferAttribute(values, 3))
    g.setIndex(indices)
    const mesh = new T.Mesh(g, material)
    mesh.castShadow = shadow
    mesh.receiveShadow = true
    group.add(mesh)
    return group
  }
  return { group, shape, box, oval, disc, line, cone, ring, finish }
}

export function woodTexture() {
  return paint(1536, 1536, (c, w, h) => {
    c.fillStyle = '#aa6736'
    c.fillRect(0, 0, w, h)
    for (let j = 0; j < 12; j++)
      for (let i = -1; i < 3; i++) {
        const x = i * 512 + ((j * 173) % 512),
          y = j * 128
        const g = c.createLinearGradient(x, y, x, y + 126)
        const t = Math.floor(random() * 20)
        g.addColorStop(0, '#f3bf83')
        g.addColorStop(0.03, 'rgb(' + (223 + t) + ',' + (155 + t) + ',' + (92 + t) + ')')
        g.addColorStop(0.94, 'rgb(' + (211 + t) + ',' + (140 + t) + ',' + (73 + t) + ')')
        g.addColorStop(1, '#c88649')
        c.fillStyle = g
        c.fillRect(x, y, 509, 125)
        c.lineWidth = 1.6
        for (let n = 0; n < 22; n++) {
          const k = y + 9 + random() * 100
          c.strokeStyle = n % 3 === 0 ? '#92451018' : '#fff1cd25'
          c.beginPath()
          c.moveTo(x + 3, k)
          c.bezierCurveTo(x + 128, k + 12 * random(), x + 396, k - 17 * random(), x + 506, k + 3)
          c.stroke()
        }
        if (random() > 0.45) {
          const u = x + 100 + random() * 300
          for (let k = 0; k < 3; k++) {
            c.strokeStyle = '#92451022'
            c.beginPath()
            c.ellipse(u, y + 78, 19 + 14 * k, 3 + 3 * k, 0, 0, TAU)
            c.stroke()
          }
        }
      }
  })
}

function circle(c, x, y, r, color) {
  c.fillStyle = color
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  c.fill()
}
export function carpet(colors) {
  const [dark, mid, light, accent] = colors
  return paint(1024, 1024, (c) => {
    c.translate(512, 512)
    for (let n = 0; n < 156; n++) {
      c.rotate(TAU / 156)
      c.fillStyle = '#ffebbf'
      c.fillRect(-5, 473, 10, 33 + random() * 5)
    }
    for (const [r, col] of [
      [490, dark],
      [477, light],
      [468, dark],
      [446, mid],
      [390, light],
      [380, dark],
      [364, light],
      [352, mid],
      [335, light],
    ])
      circle(c, 0, 0, r, col)
    for (let n = 0; n < 36; n++) {
      c.rotate(TAU / 36)
      c.save()
      c.translate(0, 419)
      c.beginPath()
      for (const p of [
        [-32, 0],
        [0, -24],
        [32, 0],
        [0, 24],
      ])
        c.lineTo(...p)
      c.fillStyle = light
      c.fill()
      circle(c, 0, 0, 8, accent)
      c.restore()
    }
    for (let n = 0; n < 24; n++) {
      c.rotate(TAU / 24)
      c.beginPath()
      c.moveTo(0, 328)
      c.quadraticCurveTo(-75, 270, 0, 162)
      c.quadraticCurveTo(75, 270, 0, 328)
      c.fillStyle = n % 2 ? mid : accent
      c.fill()
      circle(c, 0, 277, 9, light)
      circle(c, 0, 245, 12, light)
    }
    circle(c, 0, 0, 202, mid)
    circle(c, 0, 0, 188, dark)
    for (let i = 0; i < 12; i++) {
      c.rotate(TAU / 12)
      c.beginPath()
      c.ellipse(0, 100, 26, 76, 0, 0, TAU)
      c.fillStyle = light
      c.fill()
    }
    circle(c, 0, 0, 83, accent)
    circle(c, 0, 0, 68, light)
    circle(c, 0, 0, 47, mid)
    const data = c.getImageData(0, 0, 1024, 1024)
    for (let i = 0; i < data.data.length; i += 4) {
      const grain = (random() - 0.5) * 14 + (i % 8 ? 2 : -2)
      for (let j = 0; j < 3; j++) data.data[i + j] += grain
    }
    c.putImageData(data, 0, 0)
  })
}

// The houses, trees and fences are painted on the far side of each window.
export function neighborhood(variant) {
  return paint(768, 620, (c, w, h) => {
    function polygon(col, ...pts) {
      c.fillStyle = col
      c.beginPath()
      for (const [x, y] of pts) c.lineTo(x, y)
      c.closePath()
      c.fill()
    }
    const sky = c.createLinearGradient(0, 0, 0, h)
    sky.addColorStop(0, '#66c8ff')
    sky.addColorStop(0.67, '#fff9d7')
    sky.addColorStop(1, '#b3df5a')
    c.fillStyle = sky
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 4; i++) {
      const x = random() * 720 - 60,
        y = 68 + random() * 149
      for (let j = 0; j < 7; j++)
        circle(c, x + j * 36, y + random() * 13, 32 + 39 * sin((PI * j) / 6), '#fffdf0')
    }
    for (let i = 0; i < 7; i++) circle(c, i * 176, 487 + random() * 106, 212, '#96d6b4')
    function cottage(x, y, s, roof, body) {
      c.save()
      c.translate(x, y)
      c.scale(s, s)
      c.fillStyle = body
      c.fillRect(0, 109, 282, 288)
      c.fillStyle = '#cf7a50'
      c.fillRect(183, 9, 34, 99)
      c.fillStyle = '#f6b079'
      c.fillRect(178, 5, 44, 13)
      polygon(roof, [-18, 126], [24, 19], [258, 19], [300, 126])
      polygon('#a94a3c', [-18, 126], [300, 126], [299, 140], [-16, 140])
      polygon(body, [21, 139], [113, 35], [205, 139])
      polygon('#fff1d5', [5, 140], [113, 16], [220, 140], [202, 140], [113, 39], [22, 140])
      circle(c, 113, 95, 25, '#fff9eb')
      circle(c, 113, 95, 16, '#69b2d5')
      for (const px of [22, 100, 201]) {
        c.fillStyle = '#fffcf4'
        c.fillRect(px, 155, 59, 85)
        c.fillStyle = '#6ab2ca'
        c.fillRect(px + 5, 160, 49, 74)
        c.fillStyle = '#fffcf4'
        c.fillRect(px + 27, 160, 5, 74)
        c.fillRect(px + 5, 187, 49, 5)
        c.fillStyle = '#b86945'
        c.fillRect(px - 4, 241, 66, 9)
      }
      c.restore()
    }
    cottage(variant === 2 ? 423 : -46, 278, 0.93, '#679dc2', '#f6b88c')
    cottage([259, 74, 119][variant], [218, 251, 194][variant], 1.18, '#f17154', '#ffedc1')
    for (let j = 0; j < 9; j++) circle(c, j * 104, 545 + random() * 57, 93, '#55b967')
    function tree(x, y, s) {
      c.save()
      c.translate(x, y)
      c.scale(s, s)
      polygon('#ad6c43', [-32, 378], [-12, 83], [-63, 9], [0, 56], [64, -5], [19, 93], [31, 378])
      for (let i = 0; i < 20; i++) {
        const a = (TAU * i) / 20
        const x = 106 * sin(a),
          y = 123 * cos(a)
        circle(c, x, y, 76 + random() * 27, '#54af51')
        circle(c, x, y - 29, 72 + random() * 22, y > 28 ? '#74c54d' : '#98d848')
      }
      circle(c, 0, -42, 132, '#88d24e')
      for (let j = 0; j < 31; j++) {
        const x = random() * 246 - 123,
          y = random() * 284 - 179
        circle(c, x, y, 6 + random() * 6, j % 2 ? '#ffe890' : '#c4ee7b')
      }
      c.restore()
    }
    tree([94, 542, 697][variant], 253, 1.1)
    tree([803, -8, 14][variant], 347, 0.74)
    c.fillStyle = '#fff7e3'
    c.fillRect(0, 534, w, 21)
    for (let j = 0; j < 16; j++) {
      const x = j * 52
      polygon('#fff7e3', [x, 620], [x, 507], [x + 17, 491], [x + 34, 507], [x + 34, 620])
    }
    for (let j = 0; j < 17; j++) {
      circle(c, j * 52, 638 + random() * 45, 87, '#76bf50')
      circle(c, j * 52, 589 + random() * 40, 12, j % 2 ? '#ff945a' : '#ffd651')
    }
    c.fillStyle = '#fff8de1c'
    c.fillRect(0, 0, w, h)
  })
}

// A framed memento of the islands.
export function scenery(warm = false) {
  return paint(768, 620, (c, w, h) => {
    const grad = c.createLinearGradient(0, 0, 0, h)
    grad.addColorStop(0, warm ? '#ff955c' : '#55c6ef')
    grad.addColorStop(0.65, warm ? '#fff6ce' : '#e3fffa')
    grad.addColorStop(1, '#57ccdb')
    c.fillStyle = grad
    c.fillRect(0, 0, w, h)
    circle(c, 484, 219, 86, '#fff8bc')
    for (let i = 0; i < 6; i++) {
      const x = random() * 850 - 40,
        y = 55 + random() * 240
      for (let j = 0; j < 7; j++)
        circle(c, x + j * 25, y + random() * 13, 19 + 35 * sin((PI * j) / 6), '#fffced')
    }
    for (const [y, ink] of [
      [426, '#91d9c5'],
      [476, '#4aa77e'],
      [559, '#127071'],
    ]) {
      for (let i = 0; i < 10; i++) circle(c, i * 102, y + random() * 92, 112, ink)
    }
    c.fillStyle = '#7ce8dc'
    c.fillRect(0, 516, w, 104)
    for (let i = 0; i < 64; i++) {
      c.fillStyle = i % 2 ? '#fff9d6' : '#b3f3ec'
      c.fillRect(random() * w, 525 + random() * 93, random() * 82, 3)
    }
    for (const s of [1, -1]) {
      c.save()
      c.translate(s === 1 ? 0 : w, 0)
      c.scale(s, 1)
      c.fillStyle = '#b96d39'
      c.beginPath()
      c.moveTo(47, h)
      c.quadraticCurveTo(66, 256, 167, 208)
      c.lineTo(189, 208)
      c.quadraticCurveTo(108, 306, 111, h)
      c.fill()
      c.translate(172, 224)
      for (let i = 0; i < 12; i++) {
        c.rotate(0.56)
        c.beginPath()
        c.moveTo(0, 0)
        c.quadraticCurveTo(80, -91, 180 + random() * 32, 13)
        c.quadraticCurveTo(52, 0, 0, 0)
        c.fillStyle = ['#2ea664', '#4ab764', '#7fd155'][i % 3]
        c.fill()
      }
      c.restore()
    }
  })
}
