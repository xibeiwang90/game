import { account } from './profile.js'
import { birds } from './roster.js'
import { worlds } from './worlds.js'
import { portraits } from './panels.js'
import { historyLimit, wardrobe } from './purse.js'

const modes = {
  classic: '经典跑酷',
  story: '伙伴冒险',
  open: '飞行大地图',
  long: '长途冒险',
  race: '计时赛',
  dodge: '躲避挑战',
}
const status = { won: '通关', lost: '挑战结束', saved: '可继续', played: '已游玩' }
const names = Object.fromEntries(worlds.map((w) => [w.id, w.name]))
const num = (n) => n.toLocaleString('zh-CN')
const time = new Intl.DateTimeFormat('zh-CN', {
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

function entry(row) {
  const total = row.seeds + row.bonus
  const when = row.at > 0 && row.at <= 8640000000000000 ? time.format(row.at) : ''
  const bird = Object.hasOwn(birds, row.bird) ? row.bird : 'cockatiel'
  return (
    '<li data-run="' +
    row.num +
    '">' +
    '<span class="pointScene" style="background-image:var(--' +
    row.world +
    '-img)"><img alt="" src="' +
    portraits[bird] +
    '"></span>' +
    '<div class="pointPlace"><strong>' +
    names[row.world] +
    '</strong><span>' +
    modes[row.mode] +
    '</span>' +
    '<small>第 ' +
    num(row.num) +
    ' 局 · ' +
    when +
    ' · ' +
    birds[bird][0] +
    '</small></div>' +
    '<span class="pointState" data-state="' +
    row.status +
    '">' +
    status[row.status] +
    '</span>' +
    '<div class="pointIn"><strong>+' +
    num(total) +
    '</strong><small>麻籽 ' +
    num(row.seeds) +
    (row.bonus ? ' · 奖励 ' + num(row.bonus) : '') +
    '</small></div></li>'
  )
}

export function drawPointBook() {
  const box = document.getElementById('pointBook')
  const data = wardrobe()
  const stats = [
    ['pointsEarned', '累计获得', data.earned],
    ['pointsSpent', '兑换花费', data.spent],
    ['pointsSeeds', '收集麻籽', data.seeds],
    ['pointsRounds', '游玩局数', data.rounds],
  ]
  box.innerHTML =
    '<div class="pointStats">' +
    stats
      .map(
        ([id, label, n]) =>
          '<div><span>' + label + '</span><strong id="' + id + '">' + num(n) + '</strong></div>',
      )
      .join('') +
    '</div>' +
    '<div class="pointHead"><strong>最近 ' +
    historyLimit +
    ' 局</strong><span class="pointAccount"></span></div>' +
    (data.legacy ? '<div class="pointMigration">已保留旧余额和装扮。局数与麻籽从新版开始记录。</div>' : '') +
    '<ol id="pointRows">' +
    data.history.slice(0, historyLimit).map(entry).join('') +
    '</ol>' +
    (data.history.length
      ? ''
      : '<div class="pointEmpty"><span class="bean"></span><strong>从第一颗麻籽开始</strong>进入任意地图，吃到的每颗麻籽都能攒 1 积分。<br>兑换装扮后，累计获得的积分仍会保留。</div>')
  box.querySelector('.pointAccount').textContent = account.user
    ? account.user + ' · ' + (account.website ? '本站账号' : '本机账号')
    : '游客 · 仅保存在此浏览器'
  box.scrollTop = 0
}
