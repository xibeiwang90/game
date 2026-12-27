// Each pair has a distinct silhouette and a different counter.
export const regions = {
  forest: ['eagle', 'monster'],
  home: ['hand', 'toy'],
  snow: ['fox', 'owl'],
  island: ['crab', 'tentacle'],
}
export const foes = {
  eagle: ['老鹰俯冲', 'eagle'],
  monster: ['毛刺怪冲撞', 'monster'],
  hand: ['大手抓捕', 'hand'],
  toy: ['发条车冲撞', 'monster'],
  fox: ['雪狐扑击', 'monster'],
  owl: ['雪鸮俯冲', 'eagle'],
  crab: ['巨蟹横扫', 'monster'],
  tentacle: ['触手缠绕', 'hand'],
}
export const paces = {
  easy: ['悠闲', 300, 0.48, 0.6],
  normal: ['冒险', 175, 0, 0.9],
  hard: ['高手', 92, -0.25, 1],
}
export const paceOf = (value) => (Object.hasOwn(paces, value) ? value : 'normal')

// Avoid take-off, landing, wind boosts, short bends and the final approach.
export function patrols(q, region, seed, pace) {
  let state = seed >>> 0
  const random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
  const waves = []
  const types = regions[region],
    gap = paces[pace][1]
  const { metres } = q.info
  let after = 0
  for (let i = 1; i < metres.length; i++) {
    const prev = q.route[i - 1].kind
    if (metres[i] - metres[i - 1] < 43 || prev === 'gust' || q.route[i].kind === 'end') continue
    const at = metres[i - 1] + (waves.length === 0 ? 9 : 6 + random() * 7)
    if (at < after) continue
    const same = waves.length >= 2 && waves.at(-2).type === waves.at(-1).type
    const type =
      waves.length === 0
        ? types[0]
        : waves.length === 1
          ? types[1]
          : same
            ? types.find((t) => t !== waves.at(-1).type)
            : types[random() < 0.55 ? 0 : 1]
    waves.push({ i, metres: at, type })
    after = at + gap * (0.79 + random() * 0.48)
  }
  return waves
}
export function contracts(r) {
  const a = r.ride,
    n = a.seed
  const tier = ['easy', 'normal', 'hard'].indexOf(a.pace)
  const signature = regions[r.map.region][0]
  const label = { home: '躲开大手', forest: '躲开老鹰', snow: '躲开雪狐', island: '躲开巨蟹' }[r.map.region]
  const sightings = a.waves.filter((w) => w.type === signature).length
  return [
    ['连续闪避', a.best, 2 + tier],
    n % 2
      ? ['收集麻籽', r.picked.size, 15 + tier * 15]
      : ['招募伙伴', r.feathers.size, 2 + Math.min(1, tier)],
    n % 5 === 0
      ? [label, a.byType[signature] || 0, Math.min(sightings, 2 + tier)]
      : n % 3
        ? ['躲过袭击', a.avoided, 4 + tier * 2]
        : [
            r.map.region === 'forest'
              ? '点亮路灯'
              : r.map.region === 'home'
                ? '开启玩具门'
                : r.map.region === 'snow'
                  ? '送达邮件'
                  : '点亮信标',
            r.trip.delivered,
            3 + tier,
          ],
  ]
}
export const goalLine = (r) =>
  contracts(r)
    .map(([name, n, total]) => (n >= total ? '★' : '☆') + name + ' ' + Math.min(n, total) + '/' + total)
    .join('　')
