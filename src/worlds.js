import * as islandMap from './map.js'
import { landscape } from './landscape.js'
import { home, homeMap } from './home.js'
import { forest, forestMap } from './forest.js'
import { snow, snowMap } from './snow.js'

// Scene-specific art, navigation and language live together. Physics and the control scheme are shared.
export const worlds = [
  {
    id: 'home',
    name: '阳光小屋',
    cta: '探索小屋',
    build: home,
    data: homeMap,
    fog: [0xffe9c9, 36, 95],
    sky: 0xffebcf,
    bridgeName: '走廊',
    roll: '玩具拱桥',
    jump: '书堆',
    gate: '音符之门',
    tip: '穿过门洞，寻找藏在房间里的彩羽',
    returnTo: '从书房向北，前往音乐厅',
    lost: '回到最近的房间',
    win: '小屋探险完成！',
    death: '失足',
    zoom: 4.36,
    how: '沿路收集蜂蜜厨房、星星卧室和故事书房的彩羽，前往黑白琴廊穿过音符之门。',
  },
  {
    id: 'forest',
    name: '萤光森谷',
    cta: '穿越森林',
    build: forest,
    data: forestMap,
    fog: [0xb9efcb, 15, 75],
    sky: 0xb9efcb,
    bridgeName: '林间木桥',
    gate: '星叶拱门',
    tip: '沿着林间小径，探索两侧花谷',
    returnTo: '经过古树庭院，向北找星叶拱门',
    lost: '滑入溪流，回到林间小径',
    win: '穿越萤光森谷！',
    death: '落水',
    zoom: 3.78,
    how: '沿路收集铃兰溪谷、千年树洞和月影晶窟的彩羽，前往风铃花海穿过星叶拱门。',
  },
  {
    id: 'snow',
    name: '星灯雪村',
    cta: '畅游雪村',
    build: snow,
    data: snowMap,
    fog: [0xbcd7fa, 18, 85],
    sky: 0xbcd7fa,
    bridgeName: '积雪木桥',
    gate: '极光之门',
    tip: '走上两侧的坡桥，寻找彩羽',
    returnTo: '从星灯广场向北，前往极光之门',
    lost: '滑入冰河，回到最近的雪地',
    win: '点亮星灯雪村！',
    death: '落水',
    zoom: 3.32,
    how: '沿路收集云杉滑雪场、山间集市和云端缆车站的彩羽，前往天际雪道穿过极光之门。',
  },
  {
    id: 'island',
    name: '彩羽群岛',
    cta: '探索群岛',
    build: landscape,
    data: islandMap,
    fog: [0xa3eafa, 22, 92],
    sky: 0x80e5ff,
    bridgeName: '海风栈桥',
    gate: '日落之门',
    tip: '任选一条路，寻找三根彩羽',
    returnTo: '从彩羽广场往北，前往日落之门',
    lost: '掉进海里啦，回到最近的岛',
    win: '飞越彩羽群岛！',
    death: '落水',
    zoom: 2.92,
    how: '沿路收集珊瑚花园、蓝鲸瀑布和熔岩海岬的彩羽，前往翡翠泻湖穿过日落之门。',
  },
].map(({ data, ...world }) => ({
  jump: '倒木',
  roll: '低枝',
  ...world,
  map: {
    boxes: [],
    solids: [],
    palms: [],
    bridges: [],
    paths: [],
    transfers: [],
    ...data,
    bridgeName: world.bridgeName,
  },
  key: 'macaw-3d-explorer-' + (world.id === 'island' ? '1' : world.id),
}))
import { storage } from './profile.js'
export function selectedWorld() {
  const requested = new URLSearchParams(location.search).get('scene')
  let last
  try {
    last = storage.getItem('macaw-world')
  } catch {}
  return worlds.find((w) => w.id === (requested || last)) || worlds[0]
}
