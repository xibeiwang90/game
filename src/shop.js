import { flush } from './profile.js'
import { birds } from './roster.js'
import { previewBird, disposePreview } from './accessories.js'
import { items, critters, wardrobe, reward, selectAccessory, removeAccessory } from './purse.js'
import { sign, illustration, icons, portraits } from './shop-art.js'
import { drawPointBook } from './point-book.js'

const $ = (id) => document.getElementById(id)
const coin = '<i class="coinArt" aria-hidden="true"></i>'
const labels = { all: '全部', eyes: '眼镜', head: '头饰', neck: '项圈', body: '服饰', plumage: '羽色' }
const slots = Object.keys(labels).slice(1)
const byId = new Map(items.map((item) => [item.id, item]))

// Lead with the original pieces, followed by a starter look and a mix of all five slots.
const starter = items.filter((p) => !p.price)
const racks = slots.map((slot) => items.slice(4).filter((p) => p.slot === slot && p.price))
const catalog = [...items.slice(0, 4), ...starter]
while (racks.some((rack) => rack.length)) {
  for (const rack of racks) if (rack.length) catalog.push(rack.shift())
}

export function setupShop({ game, bind, mode, setMode, view, notice, sound }) {
  const modal = $('shop'),
    canvas = $('outfitPreview'),
    guard = $('guard'),
    trouble = $('trouble'),
    shelf = $('shelf')
  let selected, origin, data, priorCharge, source, page, category, filter, trial, yaw, drag, request
  const stock = new Map()
  const thumbs = new Map(items.map((p) => [p.id, illustration(p)]))
  const slotButton = new Map()
  for (const s of document.querySelectorAll('.storeSign')) s.innerHTML = sign
  for (const [slot, label] of Object.entries(labels)) {
    const button = document.createElement('button')
    button.innerHTML = icons[slot] + label
    button.dataset.slot = slot
    button.onclick = () => browse(slot, filter)
    $('closetTabs').append(button)
    if (slot === 'all') continue
    const part = document.createElement('button')
    part.dataset.part = slot
    part.onclick = () => browse(slot, '')
    $('wornSlots').append(part)
    slotButton.set(slot, part)
  }
  for (const item of catalog) {
    const card = document.createElement('button')
    card.dataset.item = item.id
    card.style.setProperty('--tone', '#' + item.colors[0].toString(16).padStart(6, '0'))
    card.innerHTML = thumbs.get(item.id) + '<strong>' + item.name + '</strong><small></small>'
    card.onclick = () => {
      sound.cue('tap')
      selected = item
      if (data.outfit[item.slot] === item.id) delete trial[item.slot]
      else trial[item.slot] = item.id
      render()
    }
    shelf.append(card)
    stock.set(item.id, card)
  }

  function balance(next = wardrobe()) {
    data = next
    $('shopLink').querySelector('.menuCoins').classList.toggle('large', data.coins >= 1000000)
    for (const el of document.querySelectorAll('.menuCoins b'))
      el.textContent = data.coins.toLocaleString('en-US')
    $('pocket').setAttribute('aria-label', data.coins + ' 积分，打开鸟宝衣橱')
    $('bookTab').querySelector('b').textContent = data.stamps.length + '/4'
  }
  balance()

  // Trying on is local to this dialog. Buying a piece commits only its slot.
  function look() {
    return { ...data.outfit, ...trial }
  }
  function paintPreview() {
    if (!modal.open || page !== 'wear' || request) return
    request = requestAnimationFrame(() => {
      request = null
      if (!modal.open || page !== 'wear') return
      previewBird(canvas, game.options.bird, look(), yaw).catch((err) => {
        console.warn('无法试穿', err)
        $('previewStatus').textContent = '暂时无法预览'
      })
    })
  }
  new ResizeObserver(paintPreview).observe(canvas)
  canvas.addEventListener('pointerdown', (e) => {
    if (drag || e.button !== 0) return
    canvas.setPointerCapture(e.pointerId)
    drag = { id: e.pointerId, x: e.clientX, yaw }
  })
  canvas.addEventListener('pointermove', (e) => {
    if (drag?.id !== e.pointerId) return
    yaw = drag.yaw + ((e.clientX - drag.x) * Math.PI * 2) / canvas.clientWidth
    paintPreview()
  })
  canvas.addEventListener('lostpointercapture', (e) => {
    if (drag?.id === e.pointerId) drag = null
  })
  for (const [id, dir] of [
    ['turnLeft', -1],
    ['turnRight', 1],
  ])
    bind(id, () => {
      yaw += (dir * Math.PI) / 4
      paintPreview()
    })

  function included(p) {
    return (
      (category === 'all' || category === p.slot) &&
      (!filter || (filter === 'owned' ? data.owned.includes(p.id) : !p.prize && p.price === 0))
    )
  }
  function current() {
    const outfit = look()
    if (category !== 'all') return byId.get(outfit[category])
    if (selected && outfit[selected.slot] === selected.id) return selected
    return (
      byId.get(Object.values(trial)[0]) ||
      byId.get(data.wearing) ||
      items.find((p) => outfit[p.slot] === p.id)
    )
  }
  function revealSelected() {
    shelf.scrollTop = 0
    if (!selected) return
    const card = stock.get(selected.id)
    if (!card.hidden && card.offsetTop + card.offsetHeight > shelf.clientHeight)
      shelf.scrollTop = card.offsetTop - 4
  }
  function browse(slot, nextFilter) {
    sound.cue('tap')
    category = slot
    filter = nextFilter
    selected = current()
    if (selected && !included(selected)) selected = null
    render()
    revealSelected()
  }
  function render(confirmation) {
    const outfit = look()
    let count = 0
    for (const p of items) {
      const card = stock.get(p.id)
      card.hidden = !included(p)
      if (card.hidden) continue
      count++
      const owned = data.owned.includes(p.id)
      const equipped = data.outfit[p.slot] === p.id
      card.setAttribute('aria-pressed', String(p === selected))
      card.classList.toggle('owned', owned)
      card.classList.toggle('free', !p.prize && !p.price && !owned)
      const label = equipped
        ? p.slot === 'plumage'
          ? '已换上'
          : '已穿上'
        : trial[p.slot] === p.id && owned
          ? '试穿中'
          : owned
            ? '已拥有'
            : p.prize
              ? '冠军专属'
              : p.price
                ? coin + p.price
                : '免费'
      if (card.dataset.label !== label) {
        card.dataset.label = label
        card.querySelector('small').innerHTML = label
      }
    }
    $('shelfEmpty').hidden = !!count
    for (const button of $('closetTabs').children)
      button.setAttribute('aria-pressed', String(button.dataset.slot === category))
    $('ownedOnly').setAttribute('aria-pressed', String(filter === 'owned'))
    $('freeOnly').setAttribute('aria-pressed', String(filter === 'free'))
    $('collectionCount').textContent = '已收集 ' + data.owned.length + ' / ' + items.length
    for (const [slot, button] of slotButton) {
      const item = byId.get(outfit[slot])
      if (button.dataset.shown !== (item?.id || '')) {
        button.dataset.shown = item?.id || ''
        button.innerHTML = item ? thumbs.get(item.id) : icons[slot]
      }
      button.title = labels[slot] + ' · ' + (item ? item.name : '未搭配')
      button.setAttribute('aria-label', button.title)
      button.classList.toggle('filled', !!item)
      button.classList.toggle('trial', !!trial[slot])
    }
    const changed = Object.keys(trial).length
    $('clearOutfit').disabled = !Object.values(data.outfit).some(Boolean) && !changed
    $('cancelTry').hidden = !changed
    $('previewStatus').textContent = changed ? '试穿 ' + changed + ' 件' : '当前造型'
    $('birdCaption').textContent = birds[game.options.bird][0]
    const action = $('purchase')
    if (selected) {
      const item = selected
      const dye = item.slot === 'plumage'
      const wearing = data.outfit[item.slot] === item.id,
        owned = data.owned.includes(item.id)
      action.disabled = !owned && (item.prize || data.coins < item.price)
      $('itemName').textContent = item.name
      $('itemStatus').textContent =
        confirmation ||
        (wearing
          ? '使用中，所有鹦鹉通用'
          : owned
            ? '已拥有，随时可以更换'
            : item.prize
              ? '在好友抢豆赛夺冠后解锁'
              : action.disabled
                ? '还差 ' + (item.price - data.coins) + ' 积分'
                : changed > 1
                  ? '只兑换这件，其余继续试穿'
                  : item.price
                    ? '兑换一次，所有鹦鹉通用'
                    : '领取后永久拥有')
      action.innerHTML = wearing
        ? dye
          ? '恢复原色'
          : '摘下来'
        : owned
          ? dye
            ? '换上羽色'
            : '穿上它'
          : item.prize
            ? '冠军专属'
            : action.disabled
              ? '积分不足'
              : item.price
                ? coin + item.price + (dye ? '　兑换并换色' : '　兑换并穿上')
                : dye
                  ? '免费领取并换色'
                  : '免费领取并穿上'
    } else {
      $('itemName').textContent = changed ? '试穿搭配' : '当前造型'
      $('itemStatus').textContent =
        confirmation || (changed ? '点选试穿中的单品，逐件穿上' : '选择喜欢的装扮试穿')
      action.textContent = '选择单品'
      action.disabled = true
    }
    paintPreview()
  }
  function drawBook() {
    $('critters').innerHTML = Object.entries(critters)
      .map(([id, a]) => {
        const got = data.stamps.includes(id)
        return (
          '<div class="species ' +
          (got ? 'stamped' : '') +
          '"><div>' +
          portraits[id] +
          '</div><section><small>' +
          a.where +
          '</small><strong>' +
          a.name +
          '</strong><p>' +
          a.tip +
          '</p></section><em>' +
          (got ? '已盖章' : '待挑战') +
          '</em></div>'
        )
      })
      .join('')
    $('stampGoal').innerHTML =
      data.stamps.length === 4
        ? '四地印章已集齐，20 积分已入账！'
        : '每躲过一次 ' + coin + ' +3　集齐四枚章再得 ' + coin + ' +20'
  }
  function tab(next) {
    page = next
    $('tryOn').hidden = page !== 'wear'
    $('pointBook').hidden = page !== 'record'
    $('stampBook').hidden = page !== 'book'
    for (const id of ['wear', 'record', 'book'])
      $(id + 'Tab').setAttribute('aria-pressed', String(id === page))
    $('shopFoot').textContent =
      page === 'book'
        ? '护盾自动挡一次袭击，捡 8 颗麻籽补满。无盾受到袭击会掉 1 颗星。'
        : page === 'record'
          ? '每颗麻籽得 1 积分，兑换装扮不会减少累计所得。'
          : '每颗麻籽得 1 积分，成功躲避小动物再得 3 积分。'
    if (page === 'book') drawBook()
    else if (page === 'record') drawPointBook()
    else render()
  }
  function open(start = 'wear') {
    if (game.multiplayer) return
    if (!['menu', 'play', 'pause', 'win', 'lost'].includes(mode()) || (game.done && mode() === 'play')) return
    origin = mode()
    source = document.activeElement
    setMode('shop')
    balance()
    category = 'all'
    filter = ''
    trial = {}
    yaw = 0
    selected = byId.get(data.wearing)
    modal.showModal()
    tab(start)
    revealSelected()
  }
  function close() {
    if (!modal.open) return
    modal.close()
    drag = null
    setMode(origin)
    if (origin === 'play') document.activeElement?.blur()
    else if (source?.isConnected) source.focus({ preventScroll: true })
    flush()
  }
  bind('shopLink', open)
  bind('pocket', open)
  bind('shopClose', close)
  for (const id of ['wear', 'record', 'book']) bind(id + 'Tab', () => tab(id))
  for (const name of ['free', 'owned']) {
    $(name + 'Only').onclick = () => browse(category, filter === name ? '' : name)
  }
  $('showAll').onclick = () => browse('all', '')
  bind('cancelTry', () => {
    trial = {}
    selected = current()
    if (selected && !included(selected)) selected = null
    render('已取消试穿')
    revealSelected()
  })
  function commit(result, message) {
    if (!result) {
      balance()
      render('积分或物品状态已更新，请重新选择')
      return
    }
    balance(result.data)
    view().setAccessory(data.outfit)
    if (result.bought) {
      sound.cue('checkpoint')
      canvas.animate([{ transform: 'scale(.94)' }, { transform: 'scale(1.04)' }, { transform: 'scale(1)' }], {
        duration: 350,
      })
    }
    render(message)
    flush()
  }
  bind('clearOutfit', () => {
    trial = {}
    selected = null
    commit(removeAccessory(''), '已恢复原貌，装扮都留在衣橱里')
  })
  bind('purchase', () => {
    if (!modal.open || page !== 'wear' || !selected) return
    const { id, slot, price } = selected
    const wearing = data.outfit[slot] === id
    const result = wearing ? removeAccessory(slot) : selectAccessory(id)
    if (result) {
      if (wearing) selected = null
      delete trial[slot]
    }
    commit(
      result,
      wearing
        ? slot === 'plumage'
          ? '已恢复原色，随时可以更换'
          : '已取下，可随时穿回'
        : result?.bought
          ? price
            ? '兑换成功，已换上'
            : '领取成功，已换上'
          : '已换好，回到场景看看',
    )
  })
  modal.addEventListener('cancel', (e) => {
    e.preventDefault()
    close()
  })
  window.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.repeat || e.isComposing || e.code !== 'KeyB') return
    if (mode() === 'shop') close()
    else if (['menu', 'play', 'pause'].includes(mode())) open()
  })
  window.addEventListener('storage', (e) => {
    if (e.key === 'parrot-shop-v1') {
      balance()
      view()?.setAccessory(data.outfit)
      if (modal.open) tab(page)
    }
  })

  function event(name, p) {
    if (name === 'mischief' && p.kind === 'warning') {
      sound.cue('warning')
      return
    }
    if (name === 'shield') {
      sound.cue('lock')
      notice('护盾挡住了！捡 8 颗麻籽补满', 1.85)
      return
    }
    if (name === 'mischief' && p.kind === 'hit') {
      sound.cue('wobble')
      notice(critters[p.type].name + '撞到了你！生命星 −1', 1.9)
      return
    }
    if (name !== 'pickup' && p?.kind !== 'clear') return
    const bonus = reward(name === 'pickup' ? 'seed' : p.type, undefined, game)
    if (!bonus) return
    balance(bonus.data)
    const target = $('pocket').querySelector('b')
    target.animate([{ transform: 'scale(1.28)' }, { transform: 'scale(1)' }], { duration: 190 })
    if (name === 'mischief') {
      sound.cue('evade')
      view().event('evade', game)
      notice(
        (bonus.complete ? '四地集齐！' : bonus.first ? critters[p.type].name + '盖章啦！' : '闪避成功！') +
          '　+' +
          bonus.amount +
          ' 积分',
        2.2,
      )
    }
  }
  function update() {
    const m = game.mischief
    if (!m) return
    if (m.charge !== priorCharge) {
      if (priorCharge === 7 && m.shield) {
        sound.cue('evade')
        guard.animate([{ transform: 'scale(1.17)' }, { transform: 'scale(1)' }], { duration: 360 })
      }
      guard.lastElementChild.textContent = m.shield ? '护盾' : m.charge + '/8'
      guard.classList.toggle('spent', !m.shield)
      priorCharge = m.charge
    }
  }
  return {
    event,
    update,
    begin() {
      balance()
      priorCharge = null
      $('pocket').hidden = !game.mischief
      guard.hidden = !game.mischief
      trouble.hidden = true
    },
    open,
    openRecords: () => open('record'),
    inGame: () => origin === 'play',
    balance,
    clearPreview: () => disposePreview(canvas),
  }
}
