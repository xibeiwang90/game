import { storage } from './profile.js'
import { paceOf } from './waves.js'
export const birds = {
  cockatiel: ['玄凤鹦鹉', '空中转向更灵活'],
  macaw: ['金刚鹦鹉', '起跳更高'],
  lovebird: ['牡丹鹦鹉', '吸引远处的麻籽'],
  conure: ['小太阳', '冲刺加速更快'],
  bluegold: ['蓝黄金刚', '翻滚保护延长到 0.9 秒'],
  cockatoo: ['葵花凤头', '急转时更容易保持平衡'],
  grey: ['非洲灰鹦鹉', '提前 0.45 秒察觉袭击'],
  budgie: ['虎皮鹦鹉', '体型小，侧移更容易脱险'],
  galah: ['粉红凤头', '收翼下降更灵活'],
  lorikeet: ['彩虹吸蜜', '飞行转向更敏捷'],
  eclectus: ['折衷鹦鹉', '振翅爬升更快'],
  hyacinth: ['紫蓝金刚', '飞行冲刺更快'],
}
export const foods = {
  seed: ['麻籽', '拐弯时更灵活'],
  cheese: ['奶酪', '松手刹车更快'],
  pancake: ['油饼', '空中再按跳跃，落地弹起'],
}
export function preferences() {
  const p = new URLSearchParams(location.search)
  let prev = {}
  try {
    prev = JSON.parse(storage.getItem('parrot-team')) || {}
  } catch {}
  const open = p.has('mode') ? p.get('mode') === 'open' : !!prev.open
  const dodge = p.has('mode') ? p.get('mode') === 'dodge' : !!prev.dodge
  const long = !open && (dodge || (p.has('mode') ? p.get('mode') === 'long' : prev.long !== false))
  const story = !open && (long || (p.has('mode') ? p.get('mode') !== 'classic' : prev.story !== false))
  const choose = (key, all, def) => [p.get(key), prev[key], def].find((v) => Object.hasOwn(all, v))
  return {
    ...(open ? { open: true } : {}),
    ...(dodge ? { dodge: true } : {}),
    ...(prev.freeLook ? { freeLook: true } : {}),
    balance: prev.balance !== false,
    ...(p.has('variant') ? { variant: Number(p.get('variant')) >>> 0 } : {}),
    ...(p.has('pace') || prev.pace ? { pace: paceOf(p.get('pace') || prev.pace) } : {}),
    ...(['prism', 'star'].includes(prev.trail) ? { trail: prev.trail } : {}),
    story,
    long,
    bird: choose('bird', birds, story ? 'cockatiel' : 'macaw'),
    food: choose('food', foods, story ? 'cheese' : 'seed'),
  }
}
