# 《鹦鹉快跑！》网页账号与存档

打开 [鹦鹉快跑网页版](https://runrunbird.wanglp.org/) 可在不同设备上登录同一账号续玩。双击 `启动冒险.cmd` 使用本机账号，直接双击 `index.html` 则以游客身份游玩。三个入口各自保存进度。

## 玩家怎样登录

1. 在游戏首页点「登录 / 注册」，首次使用选择「注册新账号」。填入玩家名和 8–128 个字符的专用密码。
2. 想带上本浏览器在该网址下的游客进度、积分和宝藏，就勾选「复制游客进度和积分」，再点「注册并登录」。保留游客原件。已有账号直接登录，游戏会读取自己的档案。
3. 点头像可看个人积分、隐藏宝藏和各地图进度。换设备前暂停并返回选关，在档案页确认「已保存到本站账号」。在另一台设备打开同一个游戏网址，登录并点「继续探索」。共用电脑可点「切换账号」或在档案页「退出登录」。

同一账号同时在两台设备游玩时，旧存档会被拒绝写入，请先在一处保存，再在另一处刷新。当前版本没有找回密码功能。网站与本机便携版分别存档，安装包不会自动上传本机玩家的数据。

## 森林联机测试版

`ACCOUNTS` 继续负责登录、存档、世界成员和积分。保留 v1 迁移，v2 新增 `ROOMS` 对应的 `ForestRoom`，每个世界使用独立的 SQLite Durable Object。好友可以通过房主的有效链接、二维码或按账号邀请加入。客户端通过 `/api/party` 取得短时单次凭证，再通过同源 `/api/party/ws` 建立 WebSocket。仅复制 HTML 无法启用这些功能。[进入网页版好友联机](https://runrunbird.wanglp.org/?panel=friends)，用不同账号创建和接受邀请。网页玩家不需要局域网试玩码。

世界邀请由账号服务签发，存放在同一数据库的 `party_shares` 表中。链接使用 `#invite=` 片段，网页读取后从地址栏移除。二维码在浏览器本地绘制。登录成功后客户端向同源 `/api/party` 提交邀请，服务端在同一事务中核对有效期、成员和空位。分享 24 小时后到期，房主可随时关闭或换新。已经加入的账号在链接失效后仍保留世界成员资格。若要取消其资格，请在世界成员列表移除对方，现有分享也会同时失效。

Windows 便携版的 `局域网试玩.cmd` 使用独立数据库和本次启动的 8 位试玩码，限同网段的可信家庭网络。连接没有加密，使用专用测试密码。不要把该入口转发到公网。

## 更新 Cloudflare 上的网页版

`wrangler.jsonc` 将 Worker `runrunbird` 绑定到 `runrunbird.wanglp.org`。`server/stage-assets.mjs` 按 `server/game-assets.mjs` 的清单复制 6 个公开文件，包括 `index.html`、`manifest.webmanifest` 和 `icons/` 下的 4 张 PNG。清单以游戏首页启动，支持横竖屏切换。重新绘制图标后可用 `node server/render-app-icons.mjs` 从 `assets/app-icon.svg` 生成各尺寸文件。

`server/worker.mjs` 和本机服务共用账号逻辑，网站数据保存在 `ParrotAccounts` 的 SQLite Durable Object 中。对象以完整的 HTTPS 站点地址命名。更改站点地址、Worker 名称或数据库绑定前，请先规划存档迁移。

当前使用 Wrangler 直接发布。更新 GitHub 仓库不会触发部署。修改游戏源码后先运行 `npm run build` 更新 `index.html`，只更新账号服务时可跳过构建。在项目根目录运行以下命令，核对登录账号和目标域名后再执行最后一行。

```sh
npx wrangler@4.172.1 whoami
npx wrangler@4.172.1 deploy --dry-run
npx wrangler@4.172.1 deploy
```

要在本机验证 Worker，先启动本地服务，再在另一个终端运行 `node --test --test-concurrency=1 tests/cloudflare.mjs tests/party-server.mjs`。测试使用独立的本地数据库，不会写入线上账号。

```sh
npx wrangler@4.172.1 dev --local --ip 127.0.0.1 --port 8787 --infer-origin-from-routes=false --var PARROT_PUBLIC_ORIGIN:http://127.0.0.1:8787
```

## 在自己的 Node.js 服务器上部署

准备一个专用域名、有效的 HTTPS 证书和一台能运行 Node.js 22.14 或更高版本的主机。保留成品 `index.html`、`manifest.webmanifest`、`icons/`、`serve.mjs`、`server/`、`src/`、`package.json` 和 `package-lock.json` 的原目录结构，运行 `npm ci --omit=dev` 后在该目录启动服务。下面用示例域名，请替换为自己的域名和数据目录。

以 Linux 终端为例，仅给这个服务进程设置环境变量。

```sh
PARROT_PUBLIC_ORIGIN=https://play.example.com \
PARROT_DATA_DIR=/var/lib/parrot-web \
PORT=4173 node serve.mjs
```

Windows 可在独立的 PowerShell 窗口运行。

```powershell
$env:PARROT_PUBLIC_ORIGIN = 'https://play.example.com'
$env:PARROT_DATA_DIR = 'D:\ParrotWebData'
$env:PORT = '4173'
node serve.mjs
```

- 站点地址使用小写完整域名，不含末尾斜线、路径、查询参数或通配符。默认 443 端口省略。使用其他 HTTPS 端口时，站点地址与代理保留的 Host 均要带该端口。
- 给网站单独的可写持久化目录，使用绝对路径，放在网页目录外。首次启动会创建 `site-profiles.sqlite` 并绑定该站点。不要复用本机的 `profiles.sqlite` 所在目录。请定期停服备份网站数据目录。
- 标准部署下 Node 仅监听 `127.0.0.1`。在同一主机的 HTTPS 反向代理上转发根路径和 `/api/` 到该端口。代理应仅接受目标域名，保留 Host，并覆盖 `X-Forwarded-Proto` 为当前连接的真实协议。无需对外开放 Node 端口。

以下为 Nginx 的示例片段，放在该域名已配置证书的 HTTPS `server` 块中。另将 HTTP 入口重定向到固定 HTTPS 域名。

```nginx
location = /api/party/ws {
    proxy_pass http://127.0.0.1:4173;
    proxy_http_version 1.1;
    proxy_set_header Host $http_host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_cache off;
}
location / {
    proxy_pass http://127.0.0.1:4173;
    proxy_set_header Host $http_host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_cache off;
}
```

代理需原样转发浏览器的 Origin、Cookie 和游戏请求头，以及服务端的 Set-Cookie 和 `X-Parrot-*` 响应头。可查阅 [Nginx 代理请求头配置](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_set_header) 和 [MDN 的 Cookie 前缀说明](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie#cookie_prefixes)。

## 上线前核对

先用两个独立浏览器在同一 HTTPS 地址登录。确认一端新建账号、获取积分并保存后，另一端能登录读取。若页面只显示游客，请检查代理、域名、服务进程和上述响应头。仅把 HTML 上传到静态托管空间无法提供账号服务。

工程内运行 `node --test tests/web-accounts.test.mjs` 可在本机验证站点配置、会话、数据隔离与重启读档。装好开发依赖和 Chrome 后运行 `node --test tests/site-browser.mjs` 可用两个独立浏览器上下文模拟站点登录。测试全部使用临时数据库，不连接公网。

这套服务适合单机托管的小范围试玩。单人进度依赖客户端存档。联机房间由服务器裁定豆子归属、排名和奖励，校验位置和速度，但没有完整重演所有障碍碰撞。正式面向公众运营前还需评估防作弊、注册限流、容量、隐私与备份恢复。
