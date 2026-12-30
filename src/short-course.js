import { ground } from './course.js'
import { routeSection } from './expedition.js'

// Stops are on solid ground. Put the blue, gold and red feathers in the
// order the player reaches them, leaving a final stretch to the arch.
const stops = {
  home: [13, 47, 70, 83],
  forest: [13, 23, 36, 42],
  snow: [8, 24, 36, 41],
  island: [12, 26, 41, 49],
}

export function shortCourse(id, terrain) {
  const [blue, gold, red, end] = stops[id]
  const friends = [red, blue, gold]
  const route = terrain.route.slice(0, end + 1).map((point, i) => {
    let kind = point.kind
    if (i === end) kind = 'end'
    else if (friends.includes(i)) kind = 'friend' + friends.indexOf(i)
    else if (kind === 'wind') kind = 'duck'
    else if (!['start', 'jump', 'duck', 'launch', 'land'].includes(kind)) kind = 'path'
    return { ...point, kind }
  })
  const feathers = friends.map((index, i) => {
    const { x, y, z, name } = route[index]
    return { x, y, z, name, i, id: ground(x, z, terrain).id }
  })
  return { ...routeSection(terrain, route), short: true, feathers }
}
