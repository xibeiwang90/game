import { savedStamina } from './endurance.js'
import { hoops, alongHoop } from './ring-collision.js'
import { throughDoor } from './barriers.js'

// Long routes keep navigation points separate from compulsory interactions.
// Players can cut corners and choose side paths without losing a quest.
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const yaw = (a, b) => Math.atan2(b.x - a.x, a.z - b.z)
const soft = new Set(['path', 'land'])
const use = new Set(['lamp', 'beacon', 'post'])
const verbs = {
  path: '沿着小路前进',
  jump: '跳过金色光圈',
  duck: '翻滚穿过低门',
  bounce: '踩上弹跳垫',
  swarm: '追上三只萤火虫',
  bloom: '按亮光顺序踩花',
  lamp: '点亮蘑菇路灯',
  key: '拿到发条钥匙',
  wind: '翻滚拧紧发条',
  parcel: '接取礼物',
  post: '停在邮箱旁投递',
  ice: '滑入冰面',
  snow: '回到雪地',
  slalom: '穿过旗门',
  shell: '拾取海螺',
  beacon: '吹响海螺',
  gust: '乘风冲刺',
  launch: '在箭头圈跳跃',
  land: '着陆',
  end: '穿过终点拱门',
}
const success = {
  lamp: '蘑菇灯亮了！',
  wind: '咔哒，玩具门开啦！',
  post: '礼物送到了！',
  beacon: '航标亮了！',
  key: '拿到钥匙，去找发条门',
  parcel: '礼物已装好，去找邮箱',
  shell: '捡到海螺，去找信标',
  swarm: '萤火虫到齐啦，带它们去点灯',
  bloom: '花苞全部打开啦！',
  ice: '冰面很滑，提前转弯',
  snow: '离开了冰湖',
  gust: '顺风加速！',
  bounce: '弹起来啦！',
  slalom: '漂亮的过门！',
}
const loads = { swarm: '萤火虫', key: '发条钥匙', parcel: '礼物', shell: '海螺' }
const clear = ['lamp', 'wind', 'post', 'beacon']
export const campaigns = {
  forest: {
    title: '萤火归巢',
    theme: '追萤火 · 点亮森林',
    intro: '追上三只小萤火虫，带它们点亮蘑菇灯。',
    reward: '路灯',
    minutes: '约 10 分钟',
  },
  home: {
    title: '发条奇遇',
    theme: '收钥匙 · 转动发条',
    intro: '穿过玩具房，拿到钥匙后在齿轮门前翻滚。',
    reward: '玩具门',
    minutes: '约 8 分钟',
  },
  snow: {
    title: '雪岭邮差',
    theme: '滑冰湖 · 送礼物',
    intro: '带着礼物滑下雪道，在红色邮箱前停稳投递。',
    reward: '邮件',
    minutes: '约 8 分钟',
  },
  island: {
    title: '追风航线',
    theme: '乘海风 · 唤醒信标',
    intro: '接住海风，捡起海螺，在航标旁吹响它。',
    reward: '信标',
    minutes: '约 9 分钟',
  },
}
// Sections share the scenery, but have their own pickups, usable transfers
// and an arch that faces the final leg of the shorter route.
export function routeSection(terrain, route, seedRadius = 33) {
  const exit = route.at(-1),
    previous = route.at(-2)
  const exitYaw = Math.atan2(previous.x - exit.x, previous.z - exit.z)
  const transfers = terrain.transfers.filter((t) =>
    route.some((p) => p.kind === 'launch' && distance(p, t.p) < 0.1),
  )
  const seeds = terrain.seeds
    .filter((p) => route.some((q) => distance(p, q) < seedRadius))
    .map((p, id) => ({ ...p, id }))
  return { ...terrain, route, exit, exitYaw, transfers, seeds, feathers: [] }
}
export function describeMap(map) {
  const chapters = [],
    metres = [0]
  map.route.forEach((p, i) => {
    if (i) metres.push(metres[i - 1] + distance(p, map.route[i - 1]))
    if (chapters.at(-1)?.name !== p.name) chapters.push({ name: p.name, i })
  })
  return {
    chapters,
    metres,
    length: metres.at(-1),
    total: map.route.filter((p) => clear.includes(p.kind)).length,
  }
}
export function orbit(p, i, t = 0) {
  const flower = p.kind === 'bloom'
  const angle = (i * Math.PI * 2) / 3 + (p.zone || 0) * 0.49 + (flower ? 0.64 : 0.02)
  const r = flower ? 6.1 : 5.85
  return {
    x: p.x + Math.sin(angle) * r + (flower ? 0 : Math.cos(t * 1.22 + i) * 1.39),
    z: p.z + Math.cos(angle) * r + (flower ? 0 : Math.sin(t * 0.76 + i) * 1.42),
    y: p.y,
  }
}
export class Expedition {
  constructor(run) {
    this.run = run
    this.route = run.map.route
    this.info = describeMap(run.map)
    this.next = 1
    this.boost = 0
    this.parts = 0
    this.ice = false
    this.carry = ''
    this.delivered = 0
    this.won = new Set()
  }
  get current() {
    return this.route[this.next - 1]
  }
  get goal() {
    return this.route[this.next]
  }
  get remaining() {
    let j = this.next
    while (soft.has(this.route[j].kind)) j++
    return j
  }
  get task() {
    return this.route[this.remaining]
  }
  get done() {
    return this.goal.kind === 'end'
  }
  get multi() {
    return this.goal.kind === 'bloom' || this.goal.kind === 'swarm'
  }
  get aim() {
    return this.multi ? orbit(this.goal, this.parts, this.run.age) : this.goal
  }
  get action() {
    return (
      !this.run.crash &&
      !this.run.ride?.down &&
      !this.run.ride?.active &&
      use.has(this.goal.kind) &&
      distance(this.goal, this.run) < 5.4 &&
      !this.run.air &&
      !this.run.fall &&
      !this.run.recovery &&
      !this.run.spin
    )
  }
  get label() {
    return verbs[this.task.kind] || '帮助伙伴'
  }
  get covered() {
    if (this.run.done) return this.info.length
    const { metres } = this.info
    const prior = metres[this.next - 1],
      next = metres[this.next]
    return Math.max(prior, next - distance(this.run, this.goal))
  }
  get heading() {
    return yaw(this.run, this.aim)
  }
  get saved() {
    const r = this.run
    return {
      pointId: r.pointId,
      stamina: r.stamina,
      next: this.next,
      ...(r.map.region ? { ride: r.ride.snapshot() } : {}),
      parts: this.parts,
      picked: [...r.picked],
      ...(r.vitals ? { vitality: r.vitals.saved } : {}),
      ...(r.mischief ? { shieldCharge: r.mischief.charge } : {}),
      party: [...r.party],
      time: r.age,
      transfers: r.transfers,
      deaths: r.deaths,
    }
  }
  restore(data, ground) {
    if (!data || !Number.isInteger(data.next) || data.next < 1 || data.next >= this.route.length) return false
    const r = this.run
    this.carry = ''
    this.delivered = 0
    this.won.clear()
    this.ice = false
    r.pointId = data.pointId
    r.stamina = savedStamina(data.stamina)
    this.next = data.next
    this.parts = data.parts || 0
    for (let i = 1; i < this.next; i++) this.apply(this.route[i].kind, i)
    r.party = [...data.party]
    r.feathers = new Set(r.party)
    r.picked = new Set(data.picked)
    r.vitals?.restore(data.vitality)
    if (r.mischief && Number.isInteger(data.shieldCharge))
      r.mischief.charge = Math.max(0, Math.min(8, data.shieldCharge))
    r.transfers = data.transfers
    r.age = data.time
    r.deaths = data.deaths
    if (r.map.region) r.ride.restore(data.ride)
    return this.returnToTrail(ground)
  }
  returnToTrail(ground) {
    const p = this.multi && this.parts ? this.goal : this.current,
      r = this.run
    const floor = ground(p.x, p.z, r.map)
    if (!floor) return false
    // On a bridge a named island can be far away. Recreate the exact slope under the wheels.
    r.checkpoint = { x: p.x, z: p.z, y: floor.y, id: floor.id, heading: yaw(p, this.aim) }
    r.respawn()
    r.land = floor
    r.recovery = 0
    r.pending = 0
    r.justLeft = null
    r.safety = 0.45
    this.boost = 0
    return true
  }
  apply(k, i) {
    if (loads[k]) this.carry = loads[k]
    if (clear.includes(k)) {
      this.carry = ''
      this.delivered++
      this.won.add(i)
    }
    if (k === 'ice') this.ice = true
    if (k === 'snow') this.ice = false
  }
  advance(to = this.next) {
    const r = this.run,
      p = this.route[to],
      k = p.kind
    this.next = to + 1
    this.parts = 0
    this.apply(k, to)
    if (k === 'gust') this.boost = 2.35
    if (k === 'bounce' && !r.air) {
      r.cancelJump()
      r.vy = 14.9
      r.air = true
      r.hopTime = 0
      r.coyote = 0
      r.emit('jump')
    }
    r.emit('progress', { message: success[k], point: p, kind: k })
  }
  interact() {
    if (!this.action) return
    if (this.goal.kind === 'post' && this.run.speed > 1.3) {
      this.run.emit('brake')
      return
    }
    this.advance()
  }
  recruit(i) {
    if (this.task.kind === 'friend' + i) this.advance(this.remaining)
  }
  step(dt) {
    const r = this.run
    this.boost = Math.max(0, this.boost - dt)
    if (r.done || r.fall || r.recovery > 0 || r.flight) return
    let p = this.goal
    // Accept a bend on either approach, or skip ordinary breadcrumbs if a shortcut is taken.
    while (soft.has(p.kind)) {
      const after = this.route[this.next + 1]
      const d = distance(r, p),
        future = distance(r, after)
      const bypass = d < 5.9 || future < Math.min(d, 0.86 * distance(p, after)) || distance(r, this.task) < 6
      if (!bypass) return
      this.advance()
      p = this.goal
    }
    const k = p.kind,
      d = distance(r, p)
    // A flyover can follow the route, but only the gold hoops are airborne tasks.
    if (r.wing && k !== 'jump') return
    if (k === 'launch') {
      const to = this.route[this.next + 1]
      if (!r.air && distance(to, r) < 3.3) this.advance(this.next + 1)
      return
    }
    if (k === 'end' || k.startsWith('friend') || use.has(k)) return
    if (this.multi) {
      if (r.air || d > 12) return
      if (distance(r, this.aim) < 3.12) {
        this.parts++
        if (this.parts === 3) this.advance()
        else r.emit('part', p)
      }
      return
    }
    if (d > 4.65 || Math.abs(r.y - p.y) > 6.25) return
    if (k === 'jump') {
      const h = hoops(r.map).jumps.get(this.next)
      if (!r.air || r.y - p.y < 0.47 || Math.abs(alongHoop(h, r.x, r.z)) > 0.14) return
      if (Math.hypot(d, r.y + (r.wing ? 2.29 : 1.7) - h.y) > h.radius - h.tube) return
    }
    if (k === 'duck' || k === 'wind') {
      if (!r.spin || r.air || (r.map.trees ? d > 1.23 : !throughDoor(r, this.next))) return
    }
    if (k === 'slalom' && d > 3.45) return
    this.advance()
  }
}
