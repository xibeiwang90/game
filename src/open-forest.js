import { archipelago, scenery } from './open-grove-world.js'
import { forestLayout } from './forest-layout.js'
export const fog = [0xb2e4d1, 65, 255],
  sky = 0x75d9ee

export const map = archipelago(...forestLayout)
export const build = (scene, time, sunset) => scenery(scene, time, map, fog)
