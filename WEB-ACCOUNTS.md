# 《鹦鹉快跑！》网页账号与存档

双击 `启动冒险.cmd` 即可在同一台电脑上使用多个账号。直接双击 `index.html` 只能以游客身份游玩。若要让朋友们在不同设备上用自己的账号续玩，请按下面的步骤单独部署一个网站。

## 玩家怎样登录

1. 在游戏首页点「登录 / 注册」，首次使用选择「注册新账号」。填入玩家名和 8–128 个字符的专用密码。
2. 想带上本浏览器在该网址下的游客进度、积分和宝藏，就勾选「复制游客进度和积分」，再点「注册并登录」。保留游客原件。已有账号直接登录，游戏会读取自己的档案。
3. 点头像可看个人积分、隐藏宝藏和各地图进度。换设备前暂停并返回选关，在档案页确认「已保存到本站账号」。在另一台设备打开同一个游戏网址，登录并点「继续探索」。共用电脑可点「切换账号」或在档案页「退出登录」。

同一账号同时在两台设备游玩时，旧存档会被拒绝写入，请先在一处保存，再在另一处刷新。当前版本没有找回密码功能。网站与本机便携版分别存档，安装包不会自动上传本机玩家的数据。

## 站点管理员怎样启用

准备一个专用域名、有效的 HTTPS 证书和一台能运行 Node.js 22.14 或更高版本的主机。将成品 `index.html`、`serve.mjs`、`server/accounts.mjs` 保持原目录结构放到同一项目目录。在该目录运行服务。下面用示例域名，请替换为自己的域名和数据目录。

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
- Node 仅监听 `127.0.0.1`。在同一主机的 HTTPS 反向代理上转发根路径和 `/api/` 到该端口。代理应仅接受目标域名，保留 Host，并覆盖 `X-Forwarded-Proto` 为当前连接的真实协议。无需对外开放 Node 端口。

以下为 Nginx 的示例片段，放在该域名已配置证书的 HTTPS `server` 块中。另将 HTTP 入口重定向到固定 HTTPS 域名。

```nginx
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

这套服务适合单机托管的小范围试玩。积分由游戏客户端上报的宝藏记录计算，仅用于个人档案。当前版本没有权威排行榜或实时多人同步，正式面向公众运营前还需评估注册限流、容量、隐私与备份恢复。
