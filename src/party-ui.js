import { account, partyRequest } from './profile.js'
import { friendColor } from './minimap.js'
import { inviteUrl, reloadInvite } from './invite-code.js'
import { inviteQr } from './invite-qr.js'

const $ = (id) => document.getElementById(id)
const people =
  '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="4"/><path d="M2 20v-2q0-5 7-5t7 5v2zM16 5a3.5 3.5 0 0 1 0 7m2 2q5 1 4 6h-3"/></svg>'
const arrow = '<svg viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg>'
const cup =
  '<svg viewBox="0 0 24 24"><path d="M6 3h12v6a6 6 0 0 1-12 0zM6 5H2q0 7 5 7M18 5h4q0 7-5 7m-5 3v6m-5 0h10"/></svg>'
function el(parent, tag, cls, text) {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text != null) e.textContent = text
  parent.append(e)
  return e
}
function button(parent, text, id, fn, kind = '') {
  const e = el(parent, 'button', 'flBtn ' + kind, text)
  e.type = 'button'
  if (id) e.id = id
  e.onclick = () => {
    e.blur()
    fn(e)
  }
  return e
}
function time(ms) {
  const n = Math.max(0, Math.ceil(ms / 1000))
  return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0')
}
function badge(parent, name) {
  const e = el(parent, 'i', 'flDot')
  e.style.backgroundColor = friendColor(name)
  return e
}
function expiresAt(ms) {
  const date = new Date(ms)
  return date.toLocaleString('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}
function linkField(parent, id) {
  const input = el(parent, 'input', 'flShareField')
  input.id = id
  input.hidden = input.readOnly = true
  input.setAttribute('aria-label', '邀请链接')
  input.onclick = () => input.select()
  return input
}
async function copyInvite(url, field, notify) {
  try {
    await navigator.clipboard.writeText(url)
    field.hidden = true
  } catch {
    // Safari may require a second gesture after generating a fresh link.
    // Plain HTTP on a home network can lack the Clipboard API entirely.
    field.value = url
    field.hidden = false
    field.focus()
    field.select()
    field.setSelectionRange(0, url.length)
    let copied = false
    try {
      copied = document.execCommand('copy')
    } catch {}
    if (!copied) return notify('链接已选中，请长按或按 Ctrl+C 复制。')
    field.hidden = true
  }
  notify('邀请链接已复制，可以发给朋友了。')
}
function qrDialog(parent, name, share) {
  const url = inviteUrl(share.code)
  const pop = el(parent, 'dialog')
  pop.id = 'flQrCode'
  pop.setAttribute('aria-label', '邀请二维码')
  const image = inviteQr(url)
  image.setAttribute('aria-label', '扫码加入' + name)
  pop.append(image)
  const words = el(pop, 'div', 'flQrWords')
  el(words, 'strong', '', name)
  el(words, 'span', '', '手机扫码，登录后加入森林')
  const note = el(words, 'small', '', '有效至 ' + expiresAt(share.expires))
  note.setAttribute('role', 'status')
  const input = linkField(words, 'flQrUrl')
  const row = el(words, 'div', 'flShareActions')
  button(row, '关闭', 'flHideQr', () => pop.close(), 'secondary')
  button(row, '复制链接', 'flQrCopy', () => {
    if (share.expires <= Date.now()) {
      note.textContent = '已过期，请关闭后重新生成二维码。'
      return
    }
    copyInvite(url, input, (t) => (note.textContent = t))
  })
  pop.onclose = () => pop.remove()
  pop.showModal()
}
function rankRows(list, rows, me, results = false) {
  list.replaceChildren()
  for (const p of [...rows].sort((a, b) => b.score - a.score)) {
    const row = el(list, 'div', p.user === me ? 'flRank me' : 'flRank')
    badge(row, p.user)
    const rank = results ? p.rank + '  ' : ''
    el(row, 'strong', '', rank + p.user + (results && p.user === me ? ' · 我' : ''))
    if (!results) el(row, 'small', '', p.online === false ? '离线' : p.ready && !p.racing ? '✓' : '')
    el(row, 'b', '', p.score + ' 分')
    if (results) el(row, 'small', '', p.bonus ? '奖励 +' + p.bonus : '无额外奖励')
  }
}
export function partyUI({ mode, setMode, join, leave, send, shop, sound, current }) {
  $('passportMenu').insertAdjacentHTML(
    'beforeend',
    '<button id="friendsOpen" title="好友专属世界与抢豆赛">' + people + '好友联机</button>',
  )
  $('hud').insertAdjacentHTML(
    'beforeend',
    `
    <div id="flHud">
      <button id="flRoster" aria-label="好友与世界排名"><span id="flStatus"></span><div id="flRanks"></div></button>
      <div id="flActions"><button id="flPanelOpen">${people}<span>好友</span></button>
        <button id="flReady">${cup}<span>报名抢豆赛</span></button>
        <button id="flGo" hidden>开赛</button></div>
      <div id="flCount" hidden></div>
    </div>`,
  )
  document.body.insertAdjacentHTML(
    'beforeend',
    `
    <dialog id="flock" aria-labelledby="flTitle">
      <header><div><small id="flKicker"></small><h2 id="flTitle"></h2></div>
        <button id="flClose" aria-label="关闭">×</button></header>
      <section id="flContent"></section>
      <div id="flNote" role="status" hidden></div>
      <footer id="flFooter"></footer>
    </dialog>`,
  )
  const dialog = $('flock'),
    content = $('flContent'),
    footer = $('flFooter')
  let worlds = [],
    selected = '',
    busy = false,
    kind = '',
    last = '',
    version = 0,
    refresher,
    cache = '',
    secretary = '',
    pending = null,
    confirm = null
  function message(t = '') {
    $('flNote').textContent = t
    $('flNote').hidden = !t
  }
  function heading(title, sub) {
    $('flTitle').textContent = title
    $('flKicker').textContent = sub
  }
  function page(name, title, sub) {
    kind = name
    dialog.dataset.page = name
    heading(title, sub)
    content.replaceChildren()
    footer.replaceChildren()
    message()
    cache = ''
    confirm = null
    content.scrollTop = 0
    if (!dialog.open) {
      setMode('party')
      dialog.showModal()
    }
  }
  function close() {
    $('flQrCode')?.close()
    version++
    clearInterval(refresher)
    dialog.close()
    if (mode() === 'party') setMode(current() ? 'play' : 'menu')
    $('flClose').blur()
    kind = ''
  }
  function back() {
    if (busy) return
    if (kind === 'detail' || kind === 'new') library()
    else close()
  }
  $('flClose').onclick = back
  dialog.oncancel = (e) => {
    e.preventDefault()
    back()
  }
  function updateWorlds(result) {
    worlds = result.worlds || []
    shop.balance()
    secretary = JSON.stringify(worlds)
  }
  async function task(fn) {
    if (busy) return
    busy = true
    dialog.setAttribute('aria-busy', 'true')
    message()
    try {
      await fn()
    } catch (e) {
      if (!dialog.open && !current()) library()
      message(e.message || '暂时无法连接，请稍后重试')
    } finally {
      busy = false
      dialog.removeAttribute('aria-busy')
    }
  }
  function form(prompt, placeholder, id, value, label, submit) {
    const f = el(content, 'form', 'flForm')
    const l = el(f, 'label', '', prompt)
    const field = el(l, 'input', '')
    field.id = id
    field.maxLength = 24
    field.placeholder = placeholder
    field.value = value
    field.required = true
    field.autocomplete = 'off'
    const b = el(f, 'button', 'flBtn', label)
    b.type = 'submit'
    b.id = id + 'Submit'
    f.onsubmit = (e) => {
      e.preventDefault()
      if (!field.value.trim()) {
        message('请填写' + prompt)
        return
      }
      submit(field.value.trim())
    }
  }
  function hero(title, text) {
    const h = el(content, 'div', 'flHero')
    el(h, 'strong', '', title)
    el(h, 'span', '', text)
  }
  function library() {
    page('library', '好友联机', '森之千岛   /   ' + account.user)
    hero('一起飞过森林', '自由探索  ·  限时抢豆  ·  仅限好友')
    const invites = worlds.filter((w) => w.invited)
    if (invites.length) {
      el(content, 'h3', '', '收到的邀请')
      for (const w of invites) {
        const row = el(content, 'div', 'flRow')
        const t = el(row, 'div')
        el(t, 'strong', '', w.name)
        el(t, 'small', '', w.owner + ' 邀请你加入')
        button(
          row,
          '接受',
          '',
          () =>
            task(async () => {
              updateWorlds(await partyRequest({ action: 'accept', world: w.id }))
              detail(w.id)
            }),
          'sun',
        ).dataset.accept = w.id
        button(
          row,
          '拒绝',
          '',
          () =>
            task(async () => {
              updateWorlds(await partyRequest({ action: 'leave', world: w.id }))
              library()
            }),
          'link',
        )
      }
    }
    el(content, 'h3', '', '我的世界')
    const joined = worlds.filter((w) => !w.invited)
    if (!joined.length)
      el(content, 'p', 'flHint', '创建一片森林，把邀请链接或二维码发给朋友。收到的账号邀请也会出现在这里。')
    for (const w of joined) {
      const btn = el(content, 'button', 'flRow flWorld')
      btn.dataset.world = w.id
      const t = el(btn, 'div')
      el(t, 'strong', '', w.name)
      el(t, 'small', '', w.owner === account.user ? '我是房主' : '房主 · ' + w.owner)
      el(btn, 'b', '', w.members.length + ' / 4')
      btn.insertAdjacentHTML('beforeend', arrow)
      btn.onclick = () => detail(w.id)
    }
    button(footer, '刷新', 'flRefresh', () => open(), 'secondary')
    button(footer, '＋ 创建世界', 'flCreate', create, 'sun')
  }
  function create() {
    page('new', '创建好友世界', '森之千岛   /   私人世界')
    hero('森林由你命名', '最多 4 人 · 房主离线后仍可进入')
    form('世界名称', '给森林起个名字', 'flName', (account.user + '的森林').slice(0, 24), '创建', (name) =>
      task(async () => {
        const result = await partyRequest({ action: 'create', name })
        updateWorlds(result)
        detail(result.world)
      }),
    )
    button(footer, '返回列表', null, library, 'secondary')
    $('flName').select()
  }
  function sharing(w, active, full) {
    const card = el(content, 'section', 'flShare')
    const share = w.share?.expires > Date.now() ? w.share : null
    const title = el(card, 'div', 'flShareTitle')
    el(title, 'strong', '', '邀请好友')
    el(title, 'small', '', full ? '名额已满' : share ? '有效至 ' + expiresAt(share.expires) : '链接未开启')
    const row = el(card, 'div', 'flShareActions')
    function resetConfirm() {
      confirm = null
      for (const b of card.querySelectorAll('[data-label]')) b.textContent = b.dataset.label
    }
    async function change(action) {
      version++
      const result = await partyRequest({ action, world: w.id })
      updateWorlds(result)
      active ? panel() : detail(w.id)
      return result.share
    }
    function useLink(qr) {
      resetConfirm()
      task(async () => {
        const invite = share?.expires > Date.now() ? share : await change('share')
        if (qr) qrDialog(content, w.name, invite)
        else await copyInvite(inviteUrl(invite.code), $('flShareUrl'), message)
      })
    }
    const copy = button(row, '复制邀请链接', 'flCopyLink', () => useLink(false))
    const qr = button(row, '邀请二维码', 'flShowQr', () => useLink(true), 'secondary')
    copy.disabled = qr.disabled = full
    copy.insertAdjacentHTML(
      'afterbegin',
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2"/></svg>',
    )
    qr.insertAdjacentHTML(
      'afterbegin',
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3h6v6H3zM15 3h6v6h-6zM3 15h6v6H3zM15 15h2v2h-2zM21 15v6h-3M15 21h.2"/></svg>',
    )
    linkField(card, 'flShareUrl')
    el(
      card,
      'p',
      '',
      full
        ? '成员和待接受的邀请已占满 4 个名额。'
        : share
          ? '拿到链接的人登录后即可加入，请只发给朋友。'
          : '点击上方按钮生成 24 小时邀请。对方登录即可加入。',
    )
    if (!account.website)
      el(
        card,
        'p',
        '',
        account.lan ? '同一局域网的朋友还需要本次试玩码。' : '本机链接仅限这台电脑使用。跨设备请使用网页版。',
      )
    if (!share) return
    const tools = el(card, 'div', 'flShareTools')
    el(tools, 'small', '', '有效期 24 小时')
    function manage(action, id, label) {
      const btn = button(
        tools,
        label + '链接',
        id,
        () => {
          if (confirm !== ':' + action) {
            resetConfirm()
            confirm = ':' + action
            btn.textContent = '确认' + label
            message('原链接和二维码会立即失效。已加入的朋友仍会保留。')
            return
          }
          task(async () => {
            await change(action)
            message(action === 'rotate' ? '已更换链接和二维码，请重新分享。' : '已关闭邀请链接和二维码。')
          })
        },
        'link',
      )
      btn.dataset.label = btn.textContent
    }
    if (!full) manage('rotate', 'flRotate', '更换')
    manage('unshare', 'flUnshare', '关闭')
  }
  function members(w, active) {
    const host = w.owner === account.user
    const all = [...w.members, ...w.invites]
    if (host) sharing(w, active, all.length >= 4)
    el(content, 'h3', '', '世界成员  ' + w.members.length + ' / 4')
    const list = el(content, 'div', 'flMembers')
    for (const name of all) {
      const row = el(list, 'div', 'flMember')
      badge(row, name)
      el(row, 'strong', '', name)
      el(
        row,
        'small',
        '',
        name === w.owner
          ? '房主'
          : w.invites.includes(name)
            ? '待接受'
            : name === account.user
              ? '我'
              : '好友',
      )
      if (host && name !== w.owner)
        button(
          row,
          w.invites.includes(name) ? '撤回' : '移除',
          null,
          (btn) => {
            if (confirm !== name) {
              confirm = name
              btn.textContent = '确认移除'
              if (w.share) message('移除后，当前邀请链接和二维码也会失效。')
              return
            }
            task(async () => {
              updateWorlds(await partyRequest({ action: 'remove', world: w.id, user: name }))
              active ? panel() : detail(w.id)
            })
          },
          'link',
        )
    }
    if (host && all.length < 4)
      form('按账号邀请', '输入朋友的游戏账号', 'flFriend', '', '发送邀请', (user) =>
        task(async () => {
          updateWorlds(await partyRequest({ action: 'invite', world: w.id, user }))
          active ? panel() : detail(w.id)
          message('邀请已发出，请朋友登录后点「好友联机」接受。')
        }),
      )
    else if (host && w.invites.length)
      el(content, 'p', 'flHint', '待接受的邀请占用席位，撤回后可邀请其他好友。')
    if (!host && !active)
      button(
        content,
        '退出此世界',
        null,
        (b) => {
          if (confirm !== 'quit') {
            b.textContent = '确认退出并取消成员资格'
            confirm = 'quit'
            return
          }
          task(async () => {
            updateWorlds(await partyRequest({ action: 'leave', world: w.id }))
            library()
          })
        },
        'link',
      )
  }
  function detail(id) {
    const w = worlds.find((w) => w.id === id && !w.invited)
    if (!w) return library()
    selected = id
    page('detail', w.name, '森之千岛   /   私人世界')
    members(w, false)
    el(content, 'p', 'flHint', '探索时随时可以报名。选择「直接参赛」会自动准备，至少 2 人准备好后即可开赛。')
    button(footer, '返回', null, library, 'link')
    function go(ready) {
      task(async () => {
        close()
        await join(w, ready)
      })
    }
    button(footer, '直接参赛', 'flRace', () => go(true), 'secondary')
    button(footer, '一起探索', 'flJoin', () => go(false), 'sun')
    watch()
  }
  function watch() {
    clearInterval(refresher)
    refresher = setInterval(async () => {
      if (
        !dialog.open ||
        busy ||
        document.hidden ||
        !['library', 'detail', 'panel'].includes(kind) ||
        document.activeElement?.tagName === 'INPUT' ||
        $('flFriend')?.value ||
        confirm
      )
        return
      const token = version
      try {
        const result = await partyRequest({ action: 'list' })
        if (
          token !== version ||
          busy ||
          !dialog.open ||
          JSON.stringify(result.worlds) === secretary ||
          $('flFriend')?.value
        )
          return
        // Leave the QR visible for the next friend while seats remain.
        if ($('flQrCode')?.open) {
          const before = worlds.find((item) => item.id === selected)
          const after = result.worlds.find((item) => item.id === selected)
          if (
            after?.share &&
            before?.share?.code === after.share.code &&
            after.members.length + after.invites.length < 4
          )
            return
        }
        updateWorlds(result)
        if (kind === 'detail') detail(selected)
        else if (kind === 'library') library()
        else if (kind === 'panel') panel()
      } catch {}
    }, 4500)
  }
  async function acceptLink(code) {
    if (current() || busy) return
    if (dialog.open) close()
    account.inviteCode = null
    if (code && account.online && !account.user) {
      account.inviteCode = code
      $('accountOpen').click()
      return
    }
    const failed = (description, retry) => {
      page('error', '未能加入好友世界', '森之千岛   /   好友邀请')
      el(content, 'p', 'flHint', description)
      button(footer, '返回首页', null, close, 'secondary')
      if (retry) button(footer, '重试', 'flRetryInvite', retry, 'sun')
      else if (account.user) button(footer, '我的世界', 'flWorlds', () => open(), 'sun')
    }
    if (!code) return failed('邀请链接不完整，请朋友重新发送链接或二维码。')
    if (!account.online) return failed('暂时无法连接账号服务，请检查网络。', () => reloadInvite(code))
    page('loading', '好友邀请', '森之千岛')
    el(content, 'p', 'flHint', '正在加入朋友的森林…')
    await task(async () => {
      try {
        const result = await partyRequest({ action: 'redeem', code })
        updateWorlds(result)
        const w = worlds.find((item) => item.id === result.joined && !item.invited)
        if (!w) throw new Error('暂时无法读取好友世界，请重试。')
        selected = w.id
        close()
        await join(w, false)
      } catch (error) {
        const retry =
          error.status === 401
            ? () => reloadInvite(code)
            : [403, 404, 410].includes(error.status)
              ? null
              : () => acceptLink(code)
        failed(error.message, retry)
      }
    })
  }
  async function open(id = '', reason = '') {
    if (current()) return
    if (!account.user) {
      page('guest', '好友联机', '森之千岛   /   仅限好友')
      hero('与朋友一起抢豆豆', '邀请好友 · 一起飞行 · 赛后加奖')
      el(
        content,
        'p',
        'flHint',
        account.online
          ? '登录后创建世界，把邀请链接或二维码发给朋友。朋友用自己的账号登录就能加入。'
          : '请通过「启动冒险」或支持联机的游戏网址进入。直接打开 HTML 文件只能单人游玩。',
      )
      button(footer, '返回', null, close, 'secondary')
      if (account.online)
        button(
          footer,
          '登录 / 注册',
          'flLogin',
          () => {
            account.friendLogin = true
            close()
            $('accountOpen').click()
          },
          'sun',
        )
      return
    }
    const token = ++version
    page('loading', '好友联机', '森之千岛')
    el(content, 'p', 'flHint', '正在读取好友世界…')
    try {
      const result = await partyRequest({ action: 'list' })
      if (version !== token || !dialog.open) return
      updateWorlds(result)
      if (id) detail(id)
      else library()
      watch()
      if (reason) message(reason)
    } catch (e) {
      if (version !== token) return
      page('error', '暂时无法连接', '好友联机')
      el(content, 'p', 'flHint', e.message)
      button(footer, '重试', null, () => open(), 'sun')
    }
  }
  $('friendsOpen').onclick = () => {
    sound.unlock()
    open()
  }

  function toggle() {
    const c = current()
    if (c?.connected && !c.race) send({ type: 'ready', ready: !c.self.ready })
  }
  function panel() {
    const c = current()
    if (!c) return
    const w = worlds.find((w) => w.id === c.world.id) || c.world
    page('panel', w.name, '好友世界   /   ' + account.user)
    el(content, 'div', 'flCredit').id = 'flCredit'
    el(content, 'h3', '', c.racing ? '本局排名' : '世界累计排名')
    el(content, 'div', 'flStandings').id = 'flStandings'
    el(
      content,
      'p',
      'flHint',
      c.racing
        ? '比赛计时仍在继续。空中豆加分，地面豆还能回耐力。至少两人有效完赛，完赛 +3，第一名再 +5。'
        : '每颗豆可加 1 积分。两人准备好后可开启 3 分钟比赛，不参赛的朋友可以继续探索。',
    )
    if (!c.racing) members(w, true)
    else
      button(
        content,
        '退出比赛，返回探索',
        'flQuit',
        () => {
          send({ type: 'quit' })
          close()
        },
        'link',
      )
    button(footer, '离开世界', 'flExit', () => leave(), 'secondary')
    button(footer, '继续游戏', 'flResume', close, 'sun')
    watch()
    cache = ''
    last = ''
    update(c, performance.now() + (c.offset || 0))
  }
  function results(msg) {
    if (!current() || pending === msg.id) return
    pending = msg.id
    page('result', '抢豆赛结束', '森之千岛   /   最终排名')
    const own = msg.results.find((p) => p.user === account.user)
    if (own) {
      hero(
        own.rank === 1 && own.bonus ? '恭喜夺冠！' : '本局获得 ' + (own.score + own.bonus) + ' 积分',
        '抢豆 +' + own.score + '   ·   赛后奖励 +' + own.bonus,
      )
    }
    rankRows(el(content, 'div', 'flStandings'), msg.results, account.user, true)
    el(
      content,
      'p',
      'flHint',
      own?.bonus
        ? own.rank === 1
          ? '冠军限定「翡翠桂冠」已解锁，可在鸟宝衣橱穿戴。'
          : '本局积分可在主菜单的「鸟宝衣橱」兑换装扮。'
        : '保留抢到的豆豆。至少两名玩家有效完赛才有额外奖励。',
    )
    button(footer, '返回探索', 'flReturn', close, 'secondary')
    button(
      footer,
      '再来一局',
      'flReplay',
      () => {
        send({ type: 'ready', ready: true })
        close()
      },
      'sun',
    )
    sound.cue('checkpoint')
  }
  $('flPanelOpen').onclick = panel
  $('flRoster').onclick = panel
  $('flReady').onclick = (e) => {
    e.currentTarget.blur()
    toggle()
  }
  $('flGo').onclick = (e) => {
    e.currentTarget.blur()
    send({ type: 'start' })
  }
  function update(c, now) {
    if (!c) return
    if (!c.self) {
      $('flStatus').textContent = '正在连线'
      $('flReady').hidden = true
      $('flGo').hidden = true
      return
    }
    const p = c.self
    const ready = c.players.filter((a) => a.online && a.ready).length
    const remain = c.racing ? Math.ceil((c.race.startAt - now) / 1000) : 0
    const status = !c.connected
      ? '重连中…'
      : c.racing
        ? '抢豆赛  ' + time(c.race.endAt - now)
        : c.race
          ? '好友比赛中'
          : '好友世界  ' + c.players.filter((a) => a.online).length + '/4'
    const brief = [
      status,
      remain,
      c.target?.name,
      ...c.players.map((a) => [a.user, a.score, a.ready, a.online, a.racing].join(':')),
    ].join('|')
    if (brief !== last) {
      last = brief
      $('score').textContent = p.score
      $('flStatus').textContent = status
      rankRows($('flRanks'), c.players, account.user)
      $('flCount').hidden = !(remain > 0)
      if (remain > 0) $('flCount').textContent = remain
      $('flPanelOpen').querySelector('span').textContent = c.racing ? c.target?.name || '排名' : '好友'
      $('flReady').hidden = !!c.race || !c.connected
      $('flReady').querySelector('span').textContent = p.ready ? '取消准备 · ' + ready : '报名抢豆赛'
      $('flGo').hidden = !!c.race || !p.ready || ready < 2 || !c.connected
    }
    if (kind === 'panel') {
      const label = '衣橱积分  ' + $('shopLink').querySelector('b').textContent
      if ($('flCredit').textContent !== label) $('flCredit').textContent = label
    }
    if (kind === 'panel' && cache !== brief) {
      cache = brief
      const rows =
        c.racing || !c.worldScores?.length
          ? c.players
          : c.worldScores.map((row) => ({
              ...row,
              online: c.players.some((p) => p.user === row.user && p.online),
            }))
      rankRows($('flStandings'), rows, account.user)
    }
  }
  return {
    open,
    acceptLink,
    panel,
    update,
    results,
    message,
    closeForRace: () => {
      if (dialog.open) close()
    },
    stop() {
      close()
      pending = null
      last = ''
      $('flRanks').replaceChildren()
      $('flCount').hidden = true
      $('flGo').hidden = true
    },
  }
}
