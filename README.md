# 我们的小岛 · island2d

[MIT License](LICENSE) · Copyright © 2026 0use-TE

一款必须登录游玩的 2D 像素沙盒游戏，一个人在自己的小岛上玩，也可以多人联机。玩家乘坐「海鸥号」遭遇暴风雨，醒来后在岛上采集、种植、建造和探索。美术由 JavaScript 绘制，客户端使用 Canvas 2D，服务端使用 Node.js 内置模块。

**给接手项目的人和 AI**　仓库根目录下的 `src/` 是应用目录。先读本页，再按任务定位源码。当前重点是角色编辑器、外观图鉴和开场剧情。其他玩法已有部分实现，不能仅凭代码存在就认定体验已经过开发者确认。

**玩法设计**　[14 个核心系统](docs/核心玩法系统.md) 记录已确认的 5 大分类、系统分工和后续 Studio 设计模板。规划新玩法时先查这份清单，具体实现进度以源码和实际体验为准。开发顺序和当前进度见 [路线图](docs/路线图.md)。

## 从仓库根目录启动

需要 Node.js 20 或更新版本和 PostgreSQL（推荐 17）。没有前端构建步骤；服务器只依赖 `pg` 驱动。

```sh
cd src/server && npm install && cd ../..
node src/server/server.mjs
```

`src/server/.env` 里要有 `DATABASE_URL=postgres://用户:密码@localhost:5432/island2d`，表在第一次启动时自动建好。

打开 [游戏](http://localhost:8790/) 或 [健康检查](http://localhost:8790/health)。默认监听 `0.0.0.0:8790`，只在本机开发可将 `HOST` 设为 `127.0.0.1`。浏览器使用 localhost 或实际主机 IP 访问。

**启用 Studio 和运营后台**　首次配置时将 [配置模板](src/server/.env.example) 复制为 `src/server/.env`，已有文件请保留。设置 `ADMIN_USER` 和新的随机 `ADMIN_PASS`，替换模板中的示例密码，然后重启服务。环境变量优先于文件。管理员与玩家使用不同账号。未配置密码时无法登录后台和 Studio。

| 入口 | 使用场景 |
| --- | --- |
| [游戏首页](http://localhost:8790/) | 玩家登录、选岛（没有离线模式） |
| [开发者工作台](http://localhost:8790/studio) | 登录后浏览素材、试穿、播放剧情、预览 UI |
| [运营后台](http://localhost:8790/admin) | 管理账号、岛屿、服务器设置和备份 |

请通过 Node 服务访问。直接打开 HTML 或使用普通静态服务器会缺少联机接口、管理员鉴权和 Studio 路由。部署、反向代理和玩法说明见 [运行手册](src/README.md)，其中的相对命令以 `src/` 为工作目录。

## 先找对要改的地方

[服务端入口](src/server/server.mjs) 提供 HTTP 页面、API 和 WebSocket `/ws`，在游戏首页注入 `window.ISLAND_NET`。[客户端入口](src/js/main.js) 先登录进岛，按服务器发来的种子生成世界，创建 Game，在首次进岛时播放开场，随后启动游戏循环。

| 开发任务 | 先读这些文件 | 需要一起检查的地方 |
| --- | --- | --- |
| 发型、衣服、脸部、动作 | [farmer.js](src/js/farmer.js)、[creator.js](src/js/creator.js) | [art.js](src/js/art.js) 中的 LOOK_OPTS、LOOK_DEF，服务端 cleanLook，图鉴和实际角色 |
| 树木、建筑、作物、道具 | [art.js](src/js/art.js)、[render.js](src/js/render.js) | [world.js](src/js/world.js) 的 DEFS、[ui.js](src/js/ui.js) 的 ITEMS、图鉴变体 |
| 地图、移动、碰撞、存档 | [world.js](src/js/world.js)、[game.js](src/js/game.js) | 岛屿种子、已有建筑坐标、服务器存档读写 |
| 采集、制作、建造、经营 | [actions.js](src/js/actions.js) | 物品定义、背包、网络同步和服务器校验 |
| 开场分镜、字幕、声音 | [intro.js](src/js/intro.js)、[intro.html](src/intro.html) | playIntro、shots、LINES，第二镜头的邮轮客房由 cabinWall 绘制 |
| 游戏界面、设置 | [index.html](src/index.html)、[ui.js](src/js/ui.js)、[settings.js](src/js/settings.js) | 游戏样式在 HTML 内，检查窄屏、滚动和触摸操作 |
| 登录、进岛、重连、同步 | [net.js](src/js/net.js)、[server.mjs](src/server/server.mjs) | welcomeToSave、netActions、消息收发、持久化、两名玩家的观察结果 |
| Studio 导航、图鉴、预览 | [studio.html](src/studio.html)、[studio.js](src/js/studio.js)、[studio-assets.js](src/js/studio-assets.js)、[studio-ui.js](src/js/studio-ui.js) | [登录页](src/studio-login.html)、服务端资源白名单和登录检查 |
| 运营管理 | [admin.html](src/admin.html)、[server.mjs](src/server/server.mjs) | /api/admin/、管理员会话、备份范围 |
| 宠物系统 | [pets/README.md](src/js/pets/README.md)、[pets/index.js](src/js/pets/index.js)、[server/pets.mjs](src/server/pets.mjs) | 在游戏里按 P 打开；接入点见宠物模块说明 |

### 角色与美术约定

- 正式角色使用 **farmer.js 的 charSheet**。每帧 20 × 34 像素，方向行依次为正面、左侧、右侧、背面。修改时检查静止、行走、举工具和挥动帧，特别留意帽檐、发梢和手臂。
- 外观使用数字下标，例如 `hs` 发型、`ss` 上衣、`ps` 下装。新增款式尽量追加，同步更新选项、绘制逻辑和服务端校验。重排已有下标会改变老玩家的样貌。
- 默认没有 NPC，开关为 [world.js](src/js/world.js) 的 `NPC_ON = false`。保留相关代码不代表要默认生成居民或店主。
- 图鉴的发型缩略图只展示头发，选中后可看角色四向试穿。图鉴和编辑器应复用正式绘制逻辑。像素图缩放保持清晰，避免平滑插值。

## Studio 导航与预览

左侧一级导航选择工作区，二级导航选择页面。下表链接指向本地默认端口。登录后可复制当前地址给能访问同一服务器的开发者，跨设备时将 localhost 换成服务器地址。

| 工作区 | 可直接打开的页面 |
| --- | --- |
| 素材 | [全部素材](http://localhost:8790/studio?view=assets&category=all) · [自然](http://localhost:8790/studio?view=assets&category=nature) · [作物](http://localhost:8790/studio?view=assets&category=crops) · [建筑](http://localhost:8790/studio?view=assets&category=buildings) · [工具](http://localhost:8790/studio?view=assets&category=tools) · [物品](http://localhost:8790/studio?view=assets&category=items) |
| 角色 | [角色编辑器](http://localhost:8790/studio?view=characters&category=creator) · [外观图鉴](http://localhost:8790/studio?view=characters&category=gallery) |
| 宠物 | [全部宠物](http://localhost:8790/studio?view=pets&category=all) · [狗](http://localhost:8790/studio?view=pets&category=dog) · [猫](http://localhost:8790/studio?view=pets&category=cat) · [刺猬](http://localhost:8790/studio?view=pets&category=hedgehog) · [鸟](http://localhost:8790/studio?view=pets&category=bird) · [蛇](http://localhost:8790/studio?view=pets&category=snake) |
| 剧情 | [主线总览](http://localhost:8790/studio?view=story&category=overview) · [开场剧情](http://localhost:8790/studio?view=story&category=intro) · [求救进度](http://localhost:8790/studio?view=story&category=rescue) · [循环线索](http://localhost:8790/studio?view=story&category=loops) |
| UI | [游戏主界面](http://localhost:8790/studio?view=ui&category=hud) · [建造面板](http://localhost:8790/studio?view=ui&category=build) |

- `view` 和 `category` 控制导航，`type`、`q`、`asset`、`variant` 分别对应分类、搜索、选中项和变体。新增页面时更新 studio.js 的 modules 与 routes，检查刷新、前进、后退和登录后返回。
- 素材库供开发者直接浏览，不展示审批状态。角色单独管理。UI 预览使用示例数据，不应启动游戏循环或写入玩家存档。
- 剧情中的开场动画可播放。主线总览、求救条件和循环线索是 [游玩设计草案](src/游玩设计.md) 的交互原型，数据在 studio.js 的 chapters、objectives 和 clues 中。模拟进度仅存在当前页面内存，刷新即重置，不写入游戏。
- Studio 页面和专用脚本由服务器校验登录。新增预览资源时沿用受保护的路由，避免将配置和存档目录作为静态目录公开。

## 存档与升级风险

| 数据 | 默认位置 |
| --- | --- |
| 账号、岛屿、服务器设置、素材验收记录 | PostgreSQL（`DATABASE_URL`）的 `users`、`islands`、`settings`、`studio_reviews` 表 |
| 备份 | `src/server/data/backups/`（`DATA_DIR` 可改） |

**开发期不考虑存档兼容。** 存档格式可以随时改，不写迁移；格式变了就清空数据库（`DROP TABLE users, islands, settings, studio_reviews;`）重新开始。正式上线前再定版本和迁移规则，见 [路线图](docs/路线图.md)。

**一个数据库同一时间只能有一个游戏服务器连。** 岛上的实时状态在服务器内存里，两个服务器同时写会互相覆盖。服务器启动时用 PostgreSQL 的 advisory lock 占住数据库，已经被占就拒绝启动；进程退出、连接断开锁就自动释放。想同时开两个服务器，就给它们各配一个数据库。

修改地形算法时，比较相同种子在更新前后的海岸线、出生点和建筑位置。升级前备份并验证恢复，代码回退不会自动回退存档。不要提交 `src/server/.env`、运行数据、玩家凭据或真实备份。

## 本地验证

以下 PowerShell 命令在**新终端**中启动独立测试服，使用临时目录和另一端口。临时密码只供本机测试，不写入项目。

```powershell
$env:HOST = '127.0.0.1'
$env:PORT = '18790'
$env:DATA_DIR = Join-Path ([IO.Path]::GetTempPath()) ("island2d-" + [guid]::NewGuid())
$env:DATABASE_URL = 'postgres://island:密码@localhost:5432/island2d_test'   # 用单独的测试库
$env:ENV_FILE = Join-Path $env:DATA_DIR '.env'
$env:ADMIN_USER = 'admin'
$env:ADMIN_PASS = [guid]::NewGuid().ToString('N')
$env:ADMIN_PASS
node src/server/server.mjs
```

打开 [测试服 Studio](http://127.0.0.1:18790/studio)，用终端显示的临时密码登录。按 Ctrl+C 停服。测试数据留在该临时目录，关闭终端后环境变量失效。

当前仓库未配置统一测试命令。按改动范围选择验证步骤。

1. 在仓库根目录运行 `node --check src/server/server.mjs`。客户端使用浏览器 ES 模块，还要实际打开页面检查控制台。
2. 改角色时，在编辑器搜索款式、试穿，在图鉴检查四个方向，再进入游戏检查动作与重进后的外观。
3. 改剧情时，检查 Studio 播放、点击切镜、Esc 跳过以及首次进岛后的衔接。
4. 改联机或存档时，用独立浏览器会话模拟两位玩家，验证同步、断线重连、重启后读档。旧档测试使用副本。
5. 交付时说明修改文件、验证结果、可直接打开的预览链接，以及未验证的部分和数据影响。

## 给 AI 的任务上下文

可以把下面这段连同具体需求交给新的 AI 会话。

> 请先阅读根目录 README.md，检查 git status 和相关源码，保留现有本地修改。先确认需求属于游戏、Studio 还是运营后台。沿用现有像素风、原生 JavaScript 和现有路由，默认关闭 NPC。用独立数据验证涉及存档的改动。开发期不考虑存档兼容，可以直接删档。完成后说明实际测试结果和预览入口。不要根据设计草案推断功能已经实现。

进一步阅读 [游玩设计草案](src/游玩设计.md)、[服务器与账号设计](src/服务器设计.md)、[玩法说明](src/玩法说明.md)。文档记录了不同阶段的设想，遇到差异时，以当前源码和运行结果判断现状，以开发者最新确认的需求决定修改方向。
