import { access } from 'node:fs/promises'
import { createInterface } from 'node:readline/promises'
import { lanNetworks, listenLan } from '../serve.mjs'

async function launch() {
  await access(new URL('../index.html', import.meta.url))
  const networks = lanNetworks()
  if (!networks.length) throw new Error('没有可用的私有 IPv4 地址。请连接家庭 Wi-Fi 后再试。')
  const ui = createInterface({ input: process.stdin, output: process.stdout })
  let server
  try {
    console.log('\n鹦鹉快跑 · 森林局域网试玩\n')
    console.log('只在可信家庭网络中使用。连接未加密，请使用独立的试玩账号和密码。')
    console.log('请选择和朋友手机处于同一网段的 Wi-Fi 或有线网卡，勿选 VPN 或虚拟网卡。')
    for (const [i, n] of networks.entries()) console.log('  ' + (i + 1) + '. ' + n.name + '   ' + n.address)
    const answer = (await ui.question('\n输入网卡序号并回车启动，直接回车取消：')).trim()
    if (!answer) return
    if (!/^\d+$/.test(answer) || !networks[Number(answer) - 1]) throw new Error('网卡序号无效。')
    const { address } = networks[Number(answer) - 1]
    let active
    for (let port = 4177; port <= 4186; port++) {
      try {
        active = await listenLan(address, port)
        break
      } catch (error) {
        if (!['EADDRINUSE', 'EACCES'].includes(error.code)) throw error
      }
    }
    if (!active) throw new Error('没有可用的试玩端口。请检查是否已启动。')
    server = active.server
    console.log('\n房主和朋友都在浏览器中打开以下地址')
    console.log('  ' + active.origin + '/')
    console.log('\n本次启动的 8 位试玩码    ' + active.code)
    console.log('\n进站后各自注册试玩账号，在「好友联机」里邀请对方。')
    console.log('试玩码仅用于进入页面，进入私人森林仍需房主邀请。')
    console.log('保持此窗口打开。试玩档案只保存在房主电脑，不与网站或单机版互通。')
    await ui.question('\n按回车停止本次试玩。')
  } finally {
    ui.close()
    server?.close()
    server?.closeAllConnections()
  }
}
launch().catch((error) => {
  console.error('启动失败：' + error.message)
  process.exitCode = 1
})
