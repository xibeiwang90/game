// Each trial follows a continuous stretch of the full-size level. Stretches
// overlap so even a sprint lasts two minutes, with transfers and errands intact.
import { describeMap, routeSection } from './expedition.js'

export const races = {
  home: [
    ['草莓发条门', 0, 73, 180],
    ['火箭弹跳赛', 13, 86, 170],
    ['琴廊飞驰', 16, 92, 165],
  ],
  forest: [
    ['溪谷追萤', 0, 37, 180],
    ['晶窟花径', 23, 56, 165],
    ['树冠滑翔', 48, 86, 155],
  ],
  snow: [
    ['松果急件', 0, 38, 165, 36],
    ['蓝镜冰湖', 5, 48, 180],
    ['极光速递', 18, 57, 150],
  ],
  island: [
    ['海风跳台', 0, 42, 165, 41],
    ['瀑布航标', 12, 54, 165],
    ['灯塔飞渡', 24, 72, 175],
  ],
}
export const sprintCup = Object.entries(races).flatMap(([world, stages], z) =>
  stages.map(([name, from, to, par, skipPickup], i) => ({
    id: world + '-' + i,
    course: from + '-' + to,
    world,
    name,
    from,
    to,
    par,
    skipPickup,
    pace: ['easy', 'normal', 'hard'][i],
    seed: 1741 + 133 * i + z,
  })),
)
export function timed(w, race) {
  const { from, to, par } = race
  const route = w.map.route.slice(from, to + 1).map((point, i) => ({
    ...point,
    // Keep the bends, but skip friends and items whose delivery lies beyond the finish.
    kind: point.kind.startsWith('friend') || from + i === race.skipPickup ? 'path' : point.kind,
  }))
  route[0].kind = 'start'
  route.at(-1).kind = 'end'
  const map = { ...routeSection(w.map, route, 36), race }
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
