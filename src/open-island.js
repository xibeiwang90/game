import { district } from './open-harbor-network.js'
import { reef } from './open-harbor-sea.js'
import { rand } from './voyage-land.js'

export const sky = 0x7ad9ff,
  fog = [0xc2edfc, 72, 268]
const world = district('星潮环礁')
export const { map } = world
const { sin, cos, PI, hypot, round, abs, min } = Math
const start = world.land({ x: 0, y: 0, z: 0, r: 50, zone: 'beach', name: '椰风起飞港' })
const bands = [
  ['红帆浮屿 蓝鲸瀑布 桃心礁 糖沙湾 海星花园 绿松集市', 'port falls coral beach lagoon plaza'],
  [
    '海豚邮局 贝壳王国 蓝晶洞口 火山营地 霞光台 黑帆旧港 潮汐旅馆 椰子农场 甜橙码头 金币绿洲 彩虹泉 云上灯塔',
    'port coral arch lava crater wreck beach lagoon plaza gold falls sky',
  ],
  [
    '太阳钟楼 鲸歌岬 蜜桃沙洲 玛瑙石林 熔岩高台 赤焰山 星火村 流浪船坞 深海宝库 薄荷栈道 海燕驿站 风车湾 花冠礁 西风长廊 极光渔港 白浪天梯 双子瀑布 北极星哨站',
    'plaza arch beach arch lava crater lava wreck gold lagoon sky beach coral arch port sky falls port',
  ],
]
const rings = bands.map(([names, zones], j) => {
  const orbit = [114, 224, 344][j]
  return names.split(' ').map((name, i, list) => {
    const a = (2 * PI * i) / list.length
    return world.land({
      name,
      zone: zones.split(' ')[i],
      x: orbit * sin(a),
      z: -orbit * cos(a),
      y: round(5 + 8 * j + (2 + j * 1.5) * sin(a * 2 + 0.48 * j)),
      r: 37 + ((j * 5 + i * 3) % 6),
    })
  })
})
for (const [j, row] of rings.entries()) {
  const inner = rings[j - 1]
  for (const [i, o] of row.entries()) {
    const a = inner ? inner[round((i * inner.length) / row.length) % inner.length] : start
    world.ramp(a, o, 12, ['planks', 'grass', 'sand', 'tile', 'rock', 'coral'][i % 6])
    world.ramp(o, row[(i + 1) % row.length], 10, ['tile', 'sand', 'planks', 'grass'][i % 4])
  }
}
const spiral = [start, ...rings[0]]
for (let i = 0; i < 12; i++) spiral.push(rings[1][(22 - i) % 12])
for (let i = 0; i < 18; i++) spiral.push(rings[2][(i + 17) % 18])
world.tour(spiral, 3)
const sizes = {
  tower: [4.1, 24],
  pearl: [6.1, 7],
  cabin: [5, 6.5],
  chest: [1.4, 2.34],
  stone: [1.7, 2],
  crystals: [1.55, 4.3],
  palm: [0.47, 6.4],
  coral: [1.44, 3.2],
  stall: [1.65, 3],
  ship: [9.3, 15.4],
  volcano: [19, 30],
  wreck: [9.5, 11],
}
const focal = {
  beach: 'cabin',
  coral: 'pearl',
  wreck: 'wreck',
  arch: 'crystals',
  falls: 'tower',
  sky: 'tower',
  lava: 'volcano',
  crater: 'volcano',
  lagoon: 'cabin',
  port: 'ship',
  gold: 'chest',
  plaza: 'tower',
}
for (const o of map.islands) {
  const rng = rand(o.index * 311 + 4801)
  o.dress = []
  function plant(key, u, v, s, a) {
    const [r, h] = sizes[key],
      x = o.x + u,
      z = o.z + v
    const space = key === 'palm' ? 1.5 * s : r * s
    if (o.dress.some((p) => hypot(x - p.x, z - p.z) < space + p.space + 1.5)) return false
    o.dress.push({ key, x, z, a, s, space, k: Math.floor(rng() * 4) })
    const impact = ['cabin', 'tower', 'stall'].includes(key) ? 'building' : 'solid'
    map.solids.push({ x, z, r: r * s + 0.53, y: o.y, h: h * s, impact })
    return true
  }
  if (o === start) {
    plant('tower', 16, -32, 1.19, -0.34)
    plant('cabin', -18, -31, 1.6, 0.35)
    plant('palm', -10.4, -17.45, 1.72, 0.5)
    plant('palm', 9.5, -16.4, 1.44, -0.6)
    plant('coral', 6.8, -10, 1.27, -0.6)
    plant('chest', -6.25, -10.31, 1.08, 0.4)
  }
  const hot = o.zone === 'crater' || o.zone === 'lava'
  const palette = hot
    ? ['stone', 'crystals', 'chest', 'crystals']
    : ['palm', 'coral', 'palm', 'chest', 'stone', 'stall', 'palm', 'crystals']
  for (let i = 0; i < 440 && o.dress.length < 20; i++) {
    const main = o.dress.length === 0
    const key = main ? focal[o.zone] : palette[Math.floor(rng() * palette.length)]
    const s = main
      ? {
          volcano: 0.66,
          ship: 1.12,
          wreck: 1.12,
          crystals: 4,
          tower: 1.36,
          cabin: 2,
          pearl: 1.63,
          chest: 3.6,
        }[key]
      : 0.89 + rng() * 1.24
    const radius = key === 'palm' ? 1.3 * s : sizes[key][0] * s
    const a = rng() * PI * 2,
      d = main ? o.r - radius - 0.8 : 13 + rng() * (o.r - radius - 13)
    const gap = min(...o.trails.map((t) => (cos(a - t.h) > 0 ? abs(sin(a - t.h)) * d : d)))
    if (gap < radius + 6.2) continue
    plant(key, d * sin(a), -d * cos(a), s, -a)
  }
}
export function build(scene, time, sunset) {
  return reef(scene, time, sunset, map)
}
