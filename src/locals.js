import { fox, owl } from './local-snow.js'
import { crab, tentacle } from './local-sea.js'
import { toy } from './local-toy.js'

const makers = { fox, owl, crab, tentacle, toy }

/** Mounted at the lowest point, facing +Z. Travel and elevation belong to the caller. */
export function makeLocal(id) {
  const { root, pose } = makers[id]()
  pose(0, 0)
  return { root, pose }
}
