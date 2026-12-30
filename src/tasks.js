import { Track } from './track.js'

// Indices match the feather colours. Each route sets the order of the encounters.
export const stories = {
  home: {
    title: '栗栗的生日会',
    intro: '小仓鼠要过生日啦！去厨房、卧室和书房帮忙吧。',
    end: '开生日派对啦！',
    medal: '草莓蛋糕',
    icon: 'cake',
    friends: ['栗栗', '布丁', '米粒'],
    tasks: [
      ['track', '蛋糕小火车', '小火车还差一段路！转动轨道，从左上角一路接到右下角。', '送蛋糕的车出发啦！'],
      ['recipe', '草莓奶油塔', '从左到右看食谱，依次放进四样食材。', '草莓塔做好啦！'],
      ['catch', '捉住小蜡烛', '玩具堆里藏着生日蜡烛，趁它探头时点三次。', '蜡烛找齐啦！'],
    ],
  },
  forest: {
    title: '小啾回家记',
    intro: '小鸟迷路啦！去铃兰溪谷、千年树洞和月影晶窟接它们回家。',
    end: '小鸟们到家啦！',
    medal: '萤光小蘑菇',
    icon: 'mushroom',
    friends: ['小啾', '铃铛', '点点'],
    tasks: [
      ['echo', '树梢的呼唤', '记住小鸟的呼唤顺序，再依次点亮相同的花。', '小啾听见啦！'],
      ['pairs', '蓝铃花花束', '翻开叶子，把三对相同的花找出来。', '回家的花路铺好啦！'],
      ['lights', '蘑菇路灯', '点一下会切换自己和上下左右的灯。把它们全点亮吧！', '小路亮起来啦！'],
    ],
  },
  snow: {
    title: '雪兔送礼物',
    intro: '雪兔忙不过来啦！去滑雪场、山间集市和缆车站帮忙送礼物。',
    end: '礼物都送到啦！',
    medal: '星光礼盒',
    icon: 'gift',
    friends: ['雪球', '糯糯', '小麦'],
    tasks: [
      ['track', '雪橇快递', '礼物要坐雪橇去广场。旋转雪道，连通左上和右下。', '雪橇出发啦！'],
      ['aim', '投递松果', '等指针进入金色区域时投递，把三份松果送进烟囱。', '松果送到啦！'],
      ['pairs', '成双的礼物', '翻开礼盒，找到三对相同的节日挂饰。', '礼物配好对啦！'],
    ],
  },
  island: {
    title: '小海獭出航',
    intro: '海獭船长准备出航！去珊瑚花园、蓝鲸瀑布和熔岩海岬召集船员。',
    end: '迎着海风出航啦！',
    medal: '日落帆船',
    icon: 'boat',
    friends: ['泡泡', '贝贝', '小浪'],
    tasks: [
      ['aim', '一起拉起帆', '风向标划过金色区域时拉绳。合力拉三次就能升起船帆。', '满帆，准备启航！'],
      ['lights', '珊瑚灯塔', '开关会切换自己和上下左右的灯。让六座灯塔同时亮起来。', '航道亮起来啦！'],
      ['echo', '出航的旗语', '记住小旗升起的顺序，再按顺序挥旗回应。', '船长收到信号啦！'],
    ],
  },
}
const mixed = (values) => {
  const items = [...values]
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[items[i], items[j]] = [items[j], items[i]]
  }
  return items
}
function toggle(lights, i) {
  for (let j = 0; j < 6; j++)
    if (Math.abs((i % 3) - (j % 3)) + Math.abs(Math.floor(i / 3) - Math.floor(j / 3)) <= 1) lights ^= 1 << j
  return lights
}
// Every board is reachable. Enumerate the 64 press patterns to find a shortest hint even after mistakes.
function switchHint(lights) {
  let best = []
  for (let n = 1; n < 64; n++) {
    const set = []
    let test = lights
    for (let j = 0; j < 6; j++)
      if ((n >> j) & 1) {
        set.push(j)
        test = toggle(test, j)
      }
    if (test === 63 && (!best.length || best.length > set.length)) best = set
  }
  return best[0]
}
export class Challenge {
  constructor(scene, index) {
    this.scene = scene
    this.index = index
    this.story = stories[scene]
    this.name = this.story.friends[index]
    ;[this.kind, this.title, this.intro, this.thanks] = this.story.tasks[index]
    this.time = 0
    this.score = 0
    this.status = ''
    this.done = false
    this.hint = -1
    this.misses = 0
    this.cards = []
    this.flash = -1
    this.size = 6
    switch (this.kind) {
      case 'track':
        this.track = new Track(scene)
        this.size = 9
        break
      case 'recipe':
        this.recipe = ['egg', 'milk', 'cream', 'berry']
        this.cards = mixed([...this.recipe, 'leaf', 'fish'])
        break
      case 'lights':
        this.lights = (scene === 'forest' ? [0, 4] : [2, 3, 5]).reduce(toggle, 63)
        break
      case 'pairs': {
        const faces = scene === 'forest' ? ['pink', 'blue', 'gold'] : ['cookie', 'star', 'bell']
        this.cards = mixed([...faces, ...faces])
        this.paired = new Set()
        this.flipped = []
        break
      }
      case 'echo':
        this.size = 3
        this.cards = scene === 'forest' ? ['pink', 'blue', 'gold'] : ['flagPink', 'flagBlue', 'flagGold']
        this.sequence = mixed([0, 1, 2])
        if (scene === 'island') this.sequence.push(this.sequence[1])
        this.replay()
        break
      case 'aim':
        this.size = 1
        this.targets = scene === 'snow' ? [0.65, 0.32, 0.58] : [0.36, 0.74, 0.48]
        break
      case 'catch':
        this.cards = mixed(['duck', 'car', 'gift', 'star', 'cookie', 'ball'])
        this.moveTarget()
    }
  }
  moveTarget() {
    this.flash = (this.flash + 1 + Math.floor(Math.random() * 5)) % 6
    this.until = this.time + 1.55 + Math.min(1, this.misses * 0.2)
  }
  replay() {
    this.score = 0
    this.time = 0
    this.flash = -1
    this.showing = true
    this.status = ''
  }
  get pointer() {
    return 0.5 - 0.49 * Math.cos(this.time * (this.scene === 'snow' ? 2.3 : 2.65))
  }
  get tolerance() {
    return 0.145 + Math.min(0.135, this.misses * 0.035)
  }
  tick(dt) {
    if (this.done) return false
    this.time += dt
    if (this.kind === 'pairs' && this.flipped.length === 2 && this.time >= this.until) {
      this.flipped = []
      this.status = ''
      return true
    }
    if (this.kind === 'catch' && this.time >= this.until) {
      this.moveTarget()
      return true
    }
    if (this.kind === 'echo' && this.showing) {
      const beat = (this.time - 0.38) / 0.85
      if (beat >= this.sequence.length) {
        this.flash = -1
        this.showing = false
        return true
      }
      const prev = this.flash
      this.flash = beat < 0 || beat % 1 > 0.76 ? -1 : this.sequence[Math.floor(beat)]
      return prev !== this.flash
    }
    return false
  }
  suggest() {
    if (this.kind === 'lights') this.hint = switchHint(this.lights)
    else if (this.kind === 'track') this.hint = this.track.hint()
    else if (this.kind === 'echo') this.replay()
  }
  act(i) {
    if (this.done || i < 0 || i >= this.size || !Number.isInteger(i) || this.showing) return 'skip'
    this.hint = -1
    this.status = ''
    let error = ''
    switch (this.kind) {
      case 'track':
        this.done = this.track.turn(i)
        break
      case 'lights':
        this.lights = toggle(this.lights, i)
        this.done = this.lights === 63
        break
      case 'pairs': {
        if (this.paired.has(i) || this.flipped.includes(i) || this.flipped.length >= 2) return 'skip'
        this.flipped.push(i)
        if (this.flipped.length === 2) {
          const first = this.flipped[0]
          if (this.cards[first] === this.cards[i]) {
            this.paired.add(first)
            this.paired.add(i)
            this.flipped = []
            this.done = ++this.score === 3
          } else {
            this.until = this.time + 0.94
            error = '记住它们的位置，再试试'
          }
        }
        break
      }
      case 'recipe':
        if (this.cards[i] === this.recipe[this.score]) this.done = ++this.score === 4
        else error = '再看看食谱里发光的那一格'
        break
      case 'echo':
        if (this.sequence[this.score] === i) this.done = ++this.score === this.sequence.length
        else {
          error = '试试发光的那一个'
          this.hint = this.sequence[this.score]
        }
        break
      case 'catch':
        if (i === this.flash) {
          this.done = ++this.score === 3
          this.moveTarget()
        } else error = '蜡烛会换位置，等它露头！'
        break
      case 'aim':
        if (Math.abs(this.pointer - this.targets[this.score]) <= this.tolerance) {
          this.done = ++this.score === 3
          this.time = 0
        } else error = '再来一次，瞄准金色区域！'
        break
    }
    if (error) {
      this.misses++
      this.status = error
      return 'oops'
    }
    return this.done ? 'won' : 'ok'
  }
}
