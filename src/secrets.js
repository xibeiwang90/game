import { chest } from './soar.js'

// Save stable keys, never array indices or coordinates. Location offsets are in
// metres from a named island. A roll target follows its actual obstacle.
const catalog = []
function treasure(world, id, name, zone, kind, clue, points, u, v, extra = {}) {
  catalog.push({
    id: world + '-' + id,
    world,
    name,
    zone,
    kind,
    clue: zone + ' · ' + clue,
    points,
    u,
    v,
    ...extra,
  })
}
treasure('home', 'button', '琥珀纽扣', '欢聚客厅', 'jump', '沙发前的紫印上蓄力跳', 120, -9, 2.8)
treasure('home', 'watch', '小熊的怀表', '欢聚客厅', 'fly', '飞过火车和小熊间的星窗', 250, 13, -19.6, {
  east: true,
})
treasure('home', 'ticket', '首演金票', '小熊剧场', 'roll', '翻滚穿过南边的玩具拱桥', 180, 0, 31)
treasure('home', 'wish', '生日心愿', '生日礼堂', 'fly', '从上往下穿越许愿花环', 300, -8, -22, { dive: true })
treasure('forest', 'dewdrop', '铃兰露珠', '铃兰林口', 'roll', '翻滚穿过东边的低枝', 150, 34, 3)
treasure('forest', 'spore', '夜光孢子', '红伞菇谷', 'jump', '南边大蘑菇前蓄力跳', 200, 3, 23)
treasure('forest', 'amber', '翡翠树心', '天空古树', 'fly', '飞过北边树杈间的叶窗', 300, 4, -22)
treasure('snow', 'bell', '驯鹿铃铛', '星铃广场', 'jump', '右侧木屋后面蓄力跳', 140, 16, 2)
treasure('snow', 'crystal', '极光棱镜', '蓝冰湖', 'fly', '飞过东北冰晶间的雪花窗', 250, 25, -19)
treasure('snow', 'star', '北辰碎片', '云端钟楼', 'roll', '翻滚穿过南边的冰拱门', 230, -3, 38)
treasure('island', 'compass', '水手罗盘', '椰风起飞港', 'fly', '飞过灯塔与椰树间的舷窗', 180, 14, -21.9, {
  east: true,
})
treasure('island', 'pearl', '月光珍珠', '贝壳王国', 'roll', '翻滚穿过西边的拱门', 190, -22, -6)
treasure('island', 'ruby', '船长的红钻', '深海宝库', 'jump', '大宝箱西侧的紫印上蓄力跳', 250, 17, 20)
export const secretCatalog = Object.freeze(catalog.map(Object.freeze))

const byTitle = { 云顶玩具屋: 'home', 森之千岛: 'forest', 星铃雪境: 'snow', 星潮环礁: 'island' }
function locate(map, spec) {
  const land = map.islands.find((a) => a.name === spec.zone)
  const { kind } = spec
  const x = land.x + spec.u,
    z = land.z + spec.v,
    base = land.y
  if (kind === 'roll') {
    const o = map.obstacles.find((p) => p.kind === 'gate' && Math.hypot(p.x - x, p.z - z) < 3)
    return {
      ...spec,
      x: o.x,
      y: o.y + 1.22,
      z: o.z,
      base: o.y,
      nx: Math.cos(o.angle),
      nz: -Math.sin(o.angle),
      radius: 1.18,
    }
  }
  if (kind === 'jump') {
    const lift = 3.35
    return { ...spec, x, y: base + lift + chest, z, base, lift, radius: 2.25 }
  }
  return {
    ...spec,
    x,
    y: base + (spec.dive ? 11 : 8),
    z,
    base,
    radius: spec.world === 'snow' ? 2.1 : 2.62,
    nx: spec.east ? 1 : 0,
    nz: spec.east ? 0 : 1,
  }
}
export function setupSecrets(map, world = byTitle[map.title]) {
  return (map.secrets = map.open
    ? secretCatalog.filter((s) => s.world === world).map((s) => locate(map, s))
    : [])
}

// Require crossing the real aperture. Merely parking under a flying target,
// clipping it sideways, or resuming a save inside the window never scores.
const previous = new WeakMap()
function crossed(p, r, prev, x, z) {
  if (p.kind === 'jump') {
    return (
      !r.wing &&
      r.air &&
      !r.flight &&
      r.y >= p.base + p.lift &&
      r.land?.y === p.base &&
      x * x + z * z <= p.radius * p.radius
    )
  }
  if (!prev || prev.found !== r.foundSecrets || prev.age >= r.age) return false
  const fly = p.kind === 'fly'
  if (fly ? !r.wing || !prev.wing : !r.spin || r.air) return false
  const h = r.y + chest - p.y
  const dh = r.y - prev.y,
    dx = r.x - prev.x,
    dz = r.z - prev.z
  if (dx * dx + dz * dz + dh * dh > 1) return false
  const d = p.dive ? h : x * p.nx + z * p.nz
  const travel = p.dive ? dh : dx * p.nx + dz * p.nz
  if (p.dive ? travel >= 0 : !travel) return false
  const t = d / travel
  if (t < 0 || t > 1) return false
  const u = x - t * dx,
    v = z - t * dz,
    w = fly ? h - t * dh : 0
  return u * u + v * v + w * w <= p.radius * p.radius
}
export function stepSecrets(r) {
  if (!r.map.secrets?.length || !r.started || r.done || r.crash || r.fall || r.ride?.down) return
  const prev = previous.get(r)
  for (const p of r.map.secrets) {
    if (r.foundSecrets.has(p.id)) continue
    const dx = r.x - p.x,
      dz = r.z - p.z
    if (Math.abs(dx) > 4 || Math.abs(dz) > 4 || !crossed(p, r, prev, dx, dz)) continue
    r.foundSecrets.add(p.id)
    r.emit('secret', p)
  }
  const last = prev ?? {}
  last.x = r.x
  last.y = r.y
  last.z = r.z
  last.wing = !!r.wing
  last.found = r.foundSecrets
  last.age = r.age
  if (!prev) previous.set(r, last)
}

const directions = ['前方', '右前', '右侧', '右后', '后方', '左后', '左侧', '左前']
export function nearSecretHint(r) {
  if (!r.map.secrets?.length || !r.started || r.done || r.crash || r.fall || r.ride?.down) return ''
  let target,
    distance = 26
  for (const p of r.map.secrets) {
    if (r.foundSecrets.has(p.id)) continue
    const d = Math.hypot(p.x - r.x, p.z - r.z)
    if (d < distance && Math.abs(p.y - r.y - chest) < 16) {
      target = p
      distance = d
    }
  }
  if (!target) return ''
  const dir = Math.atan2(target.x - r.x, r.z - target.z) - r.heading
  const where =
    distance < 2.25
      ? ''
      : directions[(Math.round((4 * dir) / Math.PI) + 8) & 7] + ' ' + Math.round(distance) + 'm · '
  if (target.kind === 'jump') return where + (r.wing ? '落地后蓄力跳' : '紫印上蓄力跳')
  if (target.kind === 'roll') return where + (r.wing ? '落地后翻滚' : '翻滚穿过紫印')
  if (target.dive) return where + '从花环上方俯冲'
  if (!r.wing) return where + '起飞穿过紫窗'
  const delta = target.y - r.y - chest
  return (
    where +
    (Math.abs(delta) < 1.7
      ? '平飞穿过紫窗'
      : (delta > 0 ? '上升 ' : '下降 ') + Math.round(Math.abs(delta)) + 'm 穿窗')
  )
}
