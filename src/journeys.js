import { dodgeCourse } from './evasion.js'
import { shortCourse } from './short-course.js'
import { wilds } from './wilds-scene.js'
import { wildMap } from './wilds.js'
import { alpine, alpineMap } from './alpine.js'
import { estate, estateMap } from './estate.js'
import { voyage, voyageMap } from './voyage.js'
import { campaigns, describeMap } from './expedition.js'
import { skyBounds } from './ranges.js'
const settings = {
  home: [estateMap, estate, 0xffe5c7, 47, 120],
  forest: [wildMap, wilds, 0xb6efcb, 24, 88],
  snow: [alpineMap, alpine, 0xcce6ff, 32, 123],
  island: [voyageMap, voyage, 0xabe8ff, 24, 106],
}
export function destination(world, long, dodge = false) {
  const base = world.base || world
  const [data, build, ...fog] = settings[world.id]
  const challenge = dodge ? dodgeCourse(base.id, data) : null
  const map = {
    boxes: [],
    region: long && !dodge ? base.id : null,
    bridgeStyle: base.map.bridgeStyle,
    ...(challenge?.map ?? (long ? data : shortCourse(base.id, data))),
    bridgeName: base.bridgeName,
  }
  if (map.region) {
    map.bounds = skyBounds(map.islands)
    map.ceiling = Math.max(...map.islands.map((p) => p.y)) + 40
  }
  return {
    ...base,
    base,
    build,
    map,
    fog,
    zoom: 2.35,
    campaign: challenge?.campaign ?? (long ? campaigns[base.id] : null),
    metrics: describeMap(map),
  }
}
