// Independent time trials use disjoint sections of a full-size level. Anchors
// are always walkable, with take-off/landing and pickup/delivery pairs intact.
import { describeMap } from './expedition.js'

export const races = {
  home: [
    ['草莓发条门', 2, 11, 32],
    ['火箭弹跳赛', 30, 46, 55],
    ['琴廊飞驰', 75, 92, 45],
  ],
  forest: [
    ['溪谷追萤', 0, 10, 80],
    ['晶窟花径', 27, 37, 67],
    ['树冠滑翔', 55, 68, 76],
  ],
  snow: [
    ['松果急件', 0, 5, 36],
    ['蓝镜冰湖', 5, 18, 85],
    ['极光速递', 49, 57, 32],
  ],
  island: [
    ['海风跳台', 0, 8, 50],
    ['瀑布航标', 24, 35, 60],
    ['灯塔飞渡', 56, 72, 57],
  ],
}
export const sprintCup = Object.entries(races).flatMap(([world, stages], z) =>
  stages.map(([name, from, to, par], i) => ({
    id: world + '-' + i,
    world,
    name,
    from,
    to,
    par,
    pace: ['easy', 'normal', 'hard'][i],
    seed: 1741 + 133 * i + z,
  })),
)
export function timed(w, race) {
  const { from, to, par } = race
  const route = w.map.route
    .slice(from, to + 1)
    .map((point, i) => ({ ...point, kind: i === 0 ? 'start' : i === to - from ? 'end' : point.kind }))
  const near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
  const exit = route.at(-1)
  const transfers = w.map.transfers.filter((pair) =>
    route.some((p) => p.kind === 'launch' && near(p, pair.p) < 0.1),
  )
  const seeds = w.map.seeds.filter((s) => route.some((p) => near(p, s) < 36)).map((s, id) => ({ ...s, id }))
  const map = { ...w.map, route, exit, transfers, seeds, feathers: [], race }
  const campaign = {
    ...w.campaign,
    title: race.name,
    minutes: '目标 ' + par + ' 秒',
    intro: '按导航冲过拱门，争取 ' + par + ' 秒内零失误。',
  }
  return { ...w, map, campaign, metrics: describeMap(map) }
}
export function podium(r) {
  const mistakes = r.ride.spills + r.ride.hits + r.deaths
  return {
    time: Math.round(r.age * 100) / 100,
    stars: 1 + Number(r.age <= r.map.race.par) + Number(mistakes === 0),
    mistakes,
  }
}
