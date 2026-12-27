import { dodgeCourse } from './evasion.js'
import { wilds } from './wilds-scene.js'
import { wildMap } from './wilds.js'
import { alpine, alpineMap } from './alpine.js'
import { estate, estateMap } from './estate.js'
import { voyage, voyageMap } from './voyage.js'
import { campaigns, describeMap } from './expedition.js'
const settings = {
  home: [estateMap, estate, 0xffe5c7, 47, 120],
  forest: [wildMap, wilds, 0xb6efcb, 24, 88],
  snow: [alpineMap, alpine, 0xcce6ff, 32, 123],
  island: [voyageMap, voyage, 0xabe8ff, 24, 106],
}
export function destination(world, long, dodge = false) {
  const base = world.base || world
  if (!long) return base
  const [data, build, ...fog] = settings[world.id]
  const challenge = dodge ? dodgeCourse(base.id, data) : null
  const map = {
    boxes: [],
    region: dodge ? null : base.id,
    ...(challenge?.map ?? data),
    bridgeName: base.bridgeName,
  }
  return {
    ...base,
    base,
    build,
    map,
    fog,
    zoom: 2.35,
    campaign: challenge?.campaign ?? campaigns[base.id],
    metrics: describeMap(map),
  }
}
