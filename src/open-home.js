import { furnitureBody, furnitureSize as sizes } from './furniture-bounds.js'
import { district } from './open-harbor-network.js'
import { toyWorld } from './open-harbor-house.js'

export const sky = 0xffebbf,
  fog = [0xffefce, 69, 263]
const world = district('云顶玩具屋')
export const { map } = world
// A terraced cutaway dollhouse. The room centres form a public square and four
// corridors. Furniture in the corners leaves a second circuit around the rugs.
const rooms = [
  ['星轨发射台', 'rocket globe clock', 26],
  ['摇篮天文馆', 'globe bear bed', 20],
  ['银河车站', 'engine tower train', 14],
  ['时钟阁楼', 'clock shelf globe', 18],
  ['王冠城堡', 'tower house drum', 25],
  ['星星卧室', 'bed nightstand bear', 17],
  ['小熊剧场', 'bear drum clock', 12],
  ['彩虹积木城', 'tower house train', 7],
  ['柠檬花园', 'lemonTree pot stall', 10],
  ['糖果厨房', 'stove fridge cupcake', 16],
  ['阳光书房', 'shelf desk clock', 9],
  ['彩铅画室', 'easel pot desk', 5],
  ['欢聚客厅', 'sofa bear clock', 0],
  ['蜂蜜餐厅', 'dinner stall chair', 5],
  ['草莓蛋糕坊', 'cupcake cookie fridge', 9],
  ['积木集市', 'house stall engine', 17],
  ['木马音乐厅', 'piano drum bear', 11],
  ['薄荷温室', 'pot lemonTree chair', 7],
  ['茶杯舞厅', 'drum cookie dinner', 10],
  ['睡衣派对', 'bear bed clock', 15],
  ['云朵车库', 'engine rocket shelf', 22],
  ['风车广场', 'tower easel clock', 18],
  ['花果露台', 'lemonTree stall cupcake', 14],
  ['饼干小镇', 'cookie house train', 18],
  ['生日礼堂', 'cupcake piano bear', 23],
]
const order = [12, 7, 8, 13, 18, 17, 16, 11, 6, 1, 2, 3, 4, 9, 14, 19, 24, 23, 22, 21, 20, 15, 10, 5, 0]
const grid = []
for (const id of order) {
  const col = id % 5,
    row = Math.floor(id / 5)
  const [name, toys, y] = rooms[id]
  const w = 100 + ((id * 19) % 11),
    d = 100 + ((id * 7) % 12)
  grid[id] = world.land({
    x: (col - 2) * 148,
    z: (row - 2) * 148,
    y,
    w,
    d,
    r: Math.min(w, d) / 2,
    name,
    theme: id,
    toys: toys.split(' '),
  })
}
const links = new Set()
function connect(i, j) {
  const key = Math.min(i, j) * 25 + Math.max(i, j)
  if (links.has(key)) return
  links.add(key)
  world.ramp(grid[i], grid[j], (i + j) % 3 === 0 ? 13 : 18, ['keys', 'train', 'rug'][i % 3])
}
for (let i = 1; i < order.length; i++) connect(order[i - 1], order[i])
for (let i = 0; i < 25; i++) {
  if (i % 5 !== 4) connect(i, i + 1)
  if (i < 20) connect(i, i + 5)
}
world.tour(map.islands, 1)
for (const o of map.obstacles) o.toy = true
for (const room of map.islands) {
  const start = room.index === 0
  room.walls = []
  for (const side of [-1, 1]) {
    const z = side * (room.d / 2 - 1.2)
    for (const sx of [-1, 1]) {
      const u = sx * (room.w / 4 + 7),
        w = room.w / 2 - 14
      const h = 14 + ((room.theme + (side === 1 ? 2 : 0)) % 4) * 3
      const bounds = { x: room.x + u, z: room.z + z, y: room.y, w, d: 2.35, h }
      room.walls.push({ u, z, w, h, side, bounds })
      map.boxes.push(bounds)
    }
  }
  function item(type, u, v, s = 1, k = 0) {
    const [w, , d] = sizes[type]
    const bounds = {
      x: room.x + u,
      z: room.z + v,
      ...furnitureBody(type, room.y, s),
      w: (k % 2 ? d : w) * s,
      d: (k % 2 ? w : d) * s,
    }
    room.props.push({ type, u, v, s, k, bounds })
    map.boxes.push(bounds)
  }
  if (start) {
    item('sofa', -17, -13, 1.55)
    item('bear', 12, -12, 1.54)
    item('presents', 8.6, -7, 0.72)
    item('table', -11, -6.5, 1.24)
    item('lamp', -8.5, -14.3, 1.15)
    item('palm', 19, -11, 1.6)
    item('tower', -22, -32, 2.65)
    item('clock', 13, -33, 2.23)
    item('train', 27, -27, 1.68)
    item('house', -39, -38, 1.9)
    item('shelf', 37, -40, 1.75)
    item('presents', -12, -26)
    item('presents', 11, -24, 1.21)
  }
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      if (start && sz < 0) continue
      const i = room.theme + (sx === 1 ? 1 : 0) + (sz === 1 ? 2 : 0)
      const [main, second, third] = room.toys
      const type = [main, second, third, main][i % 4]
      const scale = Math.min(21 / sizes[type][0], (17 + 4 * (i % 3)) / sizes[type][1], 2.48)
      item(type, sx * 31, sz * 35, scale, sz < 0 ? 0 : 2)
      item(['lamp', 'presents', 'palm', 'chair'][i % 4], sx * 14, sz * 16, 1.08, sz < 0 ? 0 : 2)
      item([third, 'presents', second, 'table'][i % 4], sx * 36, sz * 14, 1.1, sx < 0 ? 1 : 3)
      if (i % 3 !== 0) item('presents', sx * 14, sz * 37, 1.05)
      world.coin(room.x + sx * 21, room.y, room.z + sz * 21)
    }
}
export function build(scene, time, sunset) {
  return toyWorld(scene, time, sunset, map)
}
