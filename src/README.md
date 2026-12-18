# 我们的小岛 · 2D 像素版

两个人共用一座俯视角像素风小岛：一起砍树、敲石头、开垦种菜、钓鱼挖宝，攒材料盖小木屋、路灯、风车、灯塔，
划船去东北边的遗迹岛开宝箱。互相写信、送礼物。
一个人不在线时，岛还在，时间照常流逝；再上线时会看到「你不在的时候」对方做了什么。

画面里的所有东西（人物、树、房子、地形、图标）都是代码一笔一笔画出来的像素图，没有用任何外部素材。

## 目录

```
island2d/
  index.html        游戏页面
  js/               游戏代码（Canvas 2D，不依赖任何库）
    art.js          像素画：人物、树、建筑、作物、图标……
    world.js        随机生成小岛、画地面
    game.js         移动、碰撞、存档
    actions.js      砍树、种田、钓鱼、建造、商店……
    render.js       画面：按前后排序、昼夜光照、雨、萤火虫
    net.js          联机：登录、岛屿列表、同步、聊天、信件
  server/
    server.mjs      联机服务器：账号、岛、后台接口
    db.mjs          PostgreSQL 存档：建表、读入、写回
    package.json    服务器依赖（只有 pg）
    .env.example    管理员账号密码模板，复制成 .env
    data/backups/   每天的备份文件（运行后自动创建）
  admin.html        后台面板（服务器上的 /admin）
```

## 在你的服务器上跑起来

需要 **Node.js 20 或更新版本** 和 **PostgreSQL**（推荐 17）。

1. 把整个 `island2d` 文件夹传到服务器，比如 `/opt/island2d`。
2. 设置管理员：

   ```bash
   cd /opt/island2d
   cp server/.env.example server/.env
   nano server/.env        # 把 ADMIN_PASS 改成一个长密码
   ```

   管理员只有一个，就是 `.env` 里的 `ADMIN_USER` / `ADMIN_PASS`，只用来登录后台面板，不进游戏。改密码 = 改 `.env` 再重启。后台和 Studio 登录一次记住 30 天，重启服务器也不用重新登录；改了 `.env` 里的账号或密码，所有旧登录自动作废。

3. 建数据库，把连接串写进 `server/.env`：

   ```bash
   sudo apt install postgresql
   sudo -u postgres createuser -P island      # 输入一个数据库密码
   sudo -u postgres createdb -O island island2d
   echo 'DATABASE_URL=postgres://island:数据库密码@localhost:5432/island2d' >> server/.env
   (cd server && npm install)
   ```

   表在第一次启动时自动建好。

4. 启动：

   ```bash
   node server/server.mjs
   ```

5. 服务器防火墙 / 云安全组放行 **8790** 端口（TCP）。
6. 大家在浏览器里打开 `http://服务器IP:8790`，**注册一个账号**（英文账号 + 昵称 + 密码），第一次登录先捏人，然后：
   - 每个人自动有一座**「我的小岛」**，一个人就能玩；下线了岛照样在跑（时间、庄稼、洒水器、下雨）。
   - 想一起玩：在岛屿列表点「我的小岛」旁的**设置**，填好友的英文账号邀请，或者设一个口令；也可以把设置里的链接发给好友。
   - 管理员在后台建的**公共岛**，所有人都能在列表里看到。
6. 管理员打开 `http://服务器IP:8790/admin` 进后台。

游戏必须登录才能玩，没有离线模式。直接打开 `index.html` 或用普通静态服务器打开会提示去连游戏服务器。

### 后台面板 `/admin`

| 页签 | 能做什么 |
|---|---|
| 概览 | 在线人数、岛和账号数量、运行时间、内存、正在热闹的岛 |
| 岛 | 新建公共岛（所有账号 / 白名单 / 口令）；所有岛（包括个人小岛）改设置、暂停、重置、删除 |
| 账号 | 重置密码（玩家没有邮箱找回，忘了密码只能找你）、封禁 / 解封、删除 |
| 在线 | 谁在哪座岛、踢出、发全服公告 |
| 服务器设置 | 注册方式（谁都能注册 / 要注册码 / 关闭）、每座岛同时在线上限、新账号有没有个人小岛、备份保留天数 |
| 备份 | 立即备份、下载备份 |

后台的设置改了马上生效，存在数据库的 `settings` 表。

### 启动参数（写在 `server/.env` 或环境变量里）

| 变量 | 默认 | 说明 |
|---|---|---|
| `ADMIN_USER` | `admin` | 后台管理员账号 |
| `ADMIN_PASS` | （空） | 后台管理员密码；不设的话后台打不开 |
| `PORT` | `8790` | 端口 |
| `HOST` | `0.0.0.0` | 只想本机访问（配合 Nginx）就设为 `127.0.0.1` |
| `DATABASE_URL` | （必填） | PostgreSQL 连接串，比如 `postgres://island:密码@localhost:5432/island2d` |
| `DATA_DIR` | `server/data` | 备份文件放在这里的 `backups/` 下 |
| `MAX_PLAYERS` | `8` | 第一次启动时「每座岛同时在线上限」的默认值，之后在后台改 |
| `MAX_ISLANDS` | `1000` | 服务器上最多几座岛（含个人小岛） |
| `ENV_FILE` | `server/.env` | 换一个 .env 文件 |

### 常驻后台（systemd）

`/etc/systemd/system/island.service`：

```ini
[Unit]
Description=Our Island game server
After=network.target postgresql.service

[Service]
WorkingDirectory=/opt/island2d
ExecStart=/usr/bin/node server/server.mjs
Restart=always
Environment=PORT=8790

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now island
```

查看日志：`journalctl -u island -f`。如果给服务配了 `User=`，记得让这个用户能写 `server/data`。

不想写 systemd 的话，用 pm2 也行：`pm2 start server/server.mjs --name island`。

### 用域名 + HTTPS（Nginx 反向代理）

```nginx
server {
    server_name island.example.com;
    location / {
        proxy_pass http://127.0.0.1:8790;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;     # WebSocket 必需
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_read_timeout 3600s;
    }
}
```

再用 certbot 之类的签个证书即可。页面在 https 下会自动改用 `wss://` 连接。

## 怎么玩

- **移动**：WASD / 方向键，Shift 跑；手机用左下摇杆。朝向只跟键盘走，鼠标不会让角色转身
- **互动**：E / 空格，对着面前那一格 —— 砍树、摇苹果和椰子、敲石头、摘花、捡贝壳、挖闪光点、钓鱼
- **种田**：对着草地按 E 开垦 → 再按 E 种下（Q 换种子）→ 浇水 → 长好了收获。浇过水长得快一倍，下雨时自动浇水
  - 萝卜约 2.5 分钟、胡萝卜约 3.5 分钟、草莓约 4 分钟、番茄约 5 分钟、南瓜约 6 分钟、玉米约 7.5 分钟（现实时间，没浇水时）
  - **洒水器**（建造菜单）会自动给周围 8 块庄稼浇水
- **杂货铺**：村口，买种子和果树苗，收你采到的东西
- **告示牌委托**：村口告示牌上每 4 小时（现实时间）贴出 3 个委托，交上东西换贝壳币；有没交的委托时牌子上会跳感叹号
- **篝火做饭**：盖一个篝火，对着它按 E，把收获做成烤鱼、椰汁、草莓酱、蔬菜汤、烤玉米、南瓜派，卖得更贵
- **图鉴**：按 C 或在菜单里打开，记录你找到过的作物、采集物、鱼、宝物和料理
- **建造**：B 打开菜单。只能拆自己盖的东西
- **缩放画面**：鼠标滚轮，或 `+` / `-`
- **说话**（联机）：Enter 或 T；手机点右上「聊天」
- **挥手**（联机）：走到朋友面前按 E
- **写信、送礼物**：村口的信箱。礼物从你的背包里扣，对方点「收下礼物」才到账
- **出海**：码头有一条船，同一时间只能一个人开；往东北能找到遗迹岛，那里有三个宝箱
- **睡觉**：傍晚以后在帐篷里按 E，全岛直接到天亮（对方也会跟着天亮）

岛上的时间：现实 1 秒 = 游戏 1 分钟，一整天 24 分钟。天气跟着现实时间走，两个人看到的雨是同一场。

背包和钱是每个人各自的；房子、田、树、石头、宝箱、船、时间是全岛共享的。
委托进度和图鉴记在各自的浏览器里（换设备会从头开始）。

居民（NPC）暂时关掉了：`js/world.js` 里的 `NPC_ON` 改成 `true` 就能打开（盖小木屋搬来居民、散步、聊天、送礼和好感）。

另外几个页面：`guide.html` 玩法大全和流程图；`intro.html` 开场动画预览；`characters.html` 预设角色和角色编辑；`hands.html` 手型设计对比。

工具和别的东西一样放在物品栏里，点它或按数字键 1–9、0 选中再用。一开始只有斧头和镐；锄头、水壶、镰刀、铲子按 K 用木材和石头制作。

## 存档与备份

- 存档都在 PostgreSQL：`settings`（后台设置）、`users`（账号，密码是加盐哈希）、`islands`（每座岛一行，`state` 里有世界和每个人的背包）、`studio_reviews`（素材验收记录）。
- 启动时全部读进内存；岛改动后约 1.5 秒内写回，账号约 0.8 秒，关服务器（Ctrl+C / systemctl stop）时会等全部写完再退出。
- 一个数据库同一时间只许一个游戏服务器连（advisory lock），第二个会拒绝启动。
- **每天自动备份**一次到 `server/data/backups/`（账号 + 所有岛打成一个文件），保留天数在后台设。重置、删除岛之前也会先备份。后台可以下载。
- 恢复：停服务器，从备份文件里取出 `accounts` / `islands` 写回数据库对应的表。也可以直接用 `pg_dump` / `pg_restore` 备份整个库。

## 安全说明

- 玩家要注册登录；密码用 scrypt 加盐哈希保存，登录状态 30 天，输错 5 次锁 1 分钟。后台登录输错 5 次锁 5 分钟。
- **要放到公网的话一定要上 HTTPS**（见上面的 Nginx 配置），否则密码在网上是明文。
- `server/.env` 里有管理员密码，不要提交到 git（已经写进 `.gitignore`）。
- 服务器会清洗所有数据，坏数据弄不坏存档；但它还信任客户端的背包数量，不防作弊。

## 常见问题

- **提示「连不上服务器」**：检查端口有没有放行；走 Nginx 的话检查 `Upgrade` / `Connection` 两行。
- **刷新页面会不会让朋友看到我下线了？** 不会。断开 5 秒内回来都算没离开过，而且会自动回到刚才那座岛。
- **忘了密码**：找管理员在后台「账号」里重置。
- **想换一座岛**：菜单 →「回到岛屿列表」。
- **字体**：时钟的像素字体从 Google Fonts 加载，加载不到会自动用系统字体，不影响游戏。
