const $ = (id) => document.getElementById(id)
const touch = matchMedia('(pointer: coarse)').matches
const portrait = matchMedia('(orientation: portrait)')
const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches
const website = ['http:', 'https:'].includes(location.protocol)
let installPrompt
let installed = standalone

// Register before account loading. The one-file game also runs directly from
// disk, where requesting a manifest would generate a failed network request.
if (website) {
  const manifest = document.createElement('link')
  manifest.rel = 'manifest'
  manifest.href = './manifest.webmanifest'
  manifest.crossOrigin = 'use-credentials'
  const icon = document.createElement('link')
  icon.rel = 'apple-touch-icon'
  icon.sizes = '180x180'
  icon.href = './icons/apple-touch-icon.png'
  document.head.append(manifest, icon)
}
if (touch && website && !standalone) {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    installPrompt = e
    renderInstall()
  })
  window.addEventListener('appinstalled', () => {
    installed = true
    installPrompt = null
    renderInstall()
    $('installStatus').textContent = '安装完成，可以从手机桌面打开游戏了。'
  })
}

function renderInstall() {
  const apple = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  $('installOpen').hidden = installed
  $('installNow').hidden = installed || !installPrompt
  $('installOptions').hidden = installed && !$('screenPanel').open
  $('installOptions').querySelector('h3').hidden = $('screenOptions').hidden
  const steps = $('installSteps')
  if (installed) steps.textContent = ''
  else if (!website || !window.isSecureContext)
    steps.textContent = '请用手机浏览器打开游戏的 HTTPS 网址。本地文件或局域网试玩地址可能只能保存书签。'
  else if (installPrompt)
    steps.textContent = '安装后，从桌面轻点鹦鹉图标，就能用独立窗口玩游戏。'
  else if (apple)
    steps.textContent = '用 Safari 打开游戏，点「分享」→「添加到主屏幕」。如有「作为网页 App 打开」，请开启它，再点「添加」。'
  else
    steps.textContent = '在手机浏览器菜单中选择「添加到主屏幕」或「安装应用」。如果没有这个选项，请用 Chrome 打开游戏网址。'
}

async function install() {
  if (!installPrompt) return
  // The browser permits a single prompt for each install event.
  const offer = installPrompt
  installPrompt = null
  $('installNow').hidden = true
  try {
    const result = await offer.prompt()
    const choice = result ?? await offer.userChoice
    if (!installed) $('installStatus').textContent =
      choice?.outcome === 'accepted' ? '正在安装，请查看手机桌面。' : '已取消安装，仍可在浏览器中玩。'
  } catch {
    $('installStatus').textContent = '请用浏览器菜单添加游戏。'
  }
  renderInstall()
}

const full = () => document.fullscreenElement || document.webkitFullscreenElement
const root = document.documentElement
const request = root.requestFullscreen || root.webkitRequestFullscreen
const exit = document.exitFullscreen || document.webkitExitFullscreen
const supported = request && (document.fullscreenEnabled ?? document.webkitFullscreenEnabled)
let locked = false
let attempt = 0
let pendingRotation
let timer

function hint(text, direction) {
  clearTimeout(timer)
  pendingRotation = direction
  $('rotateTip').textContent = text
  $('rotateTip').hidden = !text
  if (text) timer = setTimeout(() => hint(''), 4500)
}

function releaseLock() {
  if (!locked) return
  locked = false
  try { screen.orientation.unlock() } catch {}
}

async function orient(direction) {
  const id = ++attempt
  hint('')
  releaseLock()
  // Request fullscreen directly from the tap, before yielding to the game.
  if (direction === 'landscape' && !full() && supported) {
    try { await request.call(root, { navigationUI: 'hide' }) } catch {}
  }
  if (id !== attempt) return
  if ((full() || standalone) && screen.orientation?.lock) {
    try {
      locked = true
      await screen.orientation.lock(direction)
      return
    } catch {
      if (id !== attempt) return
      locked = false
    }
  }
  if (portrait.matches !== (direction === 'portrait'))
    hint('请关闭方向锁定，把手机' + (direction === 'portrait' ? '竖起来' : '横过来'), direction)
  else if (direction === 'landscape' && !standalone && !full())
    hint('浏览器保留了工具栏，已按可用空间显示')
}

export function setupDisplay({ start, bind, setIcon }) {
  function changed() {
    if (!full()) {
      ++attempt
      releaseLock()
    }
    setIcon('full', full() ? 'exit' : 'full', full() ? '退出全屏' : '全屏')
    $('leaveWide').hidden = !full()
  }
  async function toggle() {
    try {
      if (full()) await exit.call(document)
      else if (touch) await request.call(root, { navigationUI: 'hide' })
      else await request.call(root)
    } catch {
      if (touch) hint('当前浏览器无法切换全屏，可从手机桌面打开游戏')
      else $('full').hidden = true
    }
  }
  bind('full', toggle)
  $('full').hidden = !supported
  document.addEventListener('fullscreenchange', changed)
  document.addEventListener('webkitfullscreenchange', changed)
  if (!touch) return
  $('screenOpen').hidden = false
  $('landscapeStart').hidden = false
  const panel = $('screenPanel')
  const show = (settings) => {
    $('screenTitle').textContent = settings ? '屏幕设置' : '添加到桌面'
    $('screenOptions').hidden = !settings
    $('installStatus').textContent = ''
    $('leaveWide').hidden = !full()
    renderInstall()
    panel.showModal()
  }
  renderInstall()
  bind('screenOpen', () => show(true))
  bind('installOpen', () => show(false))
  bind('screenClose', () => panel.close())
  bind('installNow', install)
  bind('leaveWide', () => {
    panel.close()
    toggle()
  })
  for (const [button, direction] of [['wideMode', 'landscape'], ['tallMode', 'portrait']]) {
    bind(button, () => {
      panel.close()
      orient(direction)
    })
  }
  // Keep the native dialog's focus and Escape handling separate from the
  // game's shortcuts and pause key.
  window.addEventListener('keydown', (e) => {
    if (panel.open) e.stopImmediatePropagation()
  }, true)
  $('landscapeStart').addEventListener('click', () => {
    $('landscapeStart').blur()
    orient('landscape')
    start()
  })
  $('start').addEventListener('click', () => {
    if (!portrait.matches) orient('landscape')
    else if (locked) orient('portrait')
  }, true)
  function rotate() {
    if (pendingRotation && portrait.matches === (pendingRotation === 'portrait')) hint('')
    if (portrait.matches) $('start').setAttribute('aria-label', '竖屏玩')
    else $('start').removeAttribute('aria-label')
  }
  portrait.addEventListener('change', rotate)
  rotate()
  window.addEventListener('pagehide', () => {
    ++attempt
    releaseLock()
  })
}
