import { timberRails, brookRails } from './bridge-rails.js'
import { routeRails } from './route-rails.js'
import { openRails } from './open-rails.js'

export function railSegments(map) {
  if (map.open) return openRails(map)
  if (map.region || map.route) return routeRails(map)
  if (map.bridgeStyle === 'brook') return map.bridges.flatMap(brookRails)
  if (map.bridgeStyle === 'timber' || map.bridgeStyle === 'snow')
    return map.bridges.flatMap((b) => timberRails(b, map.bridgeStyle === 'snow'))
  return []
}
