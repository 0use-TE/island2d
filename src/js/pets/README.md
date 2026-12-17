# 宠物系统

宠物是挂在 `game` 上的独立可选子系统：`game.pets`。核心文件只在少数固定位置调用它，宠物规则、数据、美术、界面和联机都在本目录 + `src/server/pets.mjs` 里。

## 怎么玩

- 游戏里按 **P** 或菜单里的「宠物」打开宠物面板；靠近宠物按 **E** 交互。
- 五个种类、14 个品类：狗（柯基/柴犬/拉布拉多）、猫（橘猫/狸花猫/布偶猫）、刺猬（非洲迷你刺猬/杏色刺猬）、鸟（虎皮鹦鹉/玄凤鹦鹉/文鸟）、蛇（玉米蛇/球蟒/加州王蛇）。
- 获取：宠物商店购买、离家探索遇到野生宠物后用喜欢的食物提高成功率再收服、有时家门口会出现流浪宠物由你选择是否收留。
- 同一时间只有 1 只随行宠物，其余留在家。只有随行且健康值大于 0 的宠物提供加成（移动速度或采集额外产量）。
- 三属性：健康值（吃饱 + 栖息合适时回升）、好感度（陪它做爱好、吃最爱食物时上升）、孤独感。每个品类有自己的每日舒适陪伴区间，低于下限会孤独、跨天还扣好感；超过上限还强行陪它也会掉好感。
- 留在家里的宠物按你在面板里选的「宠物窝」判定室内栖息地；随行时按脚边实时算出的户外环境标签（草地/家门口/水边/树荫/晴天等）判定。
- 健康值归零后停止加成、不会自动恢复，需要喂食照顾才能重新站起来；不会死亡。
- 装扮可购买或制作，存在宠物自己的衣柜里，不占普通背包格。图鉴首次获得某品类时点亮，按种类分块展示所有资料。
- 每只宠物领养时随机获得一种**性格**（活泼 / 温顺 / 傲娇 / 贪吃 / 胆小 / 好奇 / 慵懒），显示在宠物详情里并随存档、联机保存。每只都有按自身性格说的情境语录：三高、三低、虚弱、饥饿、孤独、撒娇、强行陪伴、喂食/最爱食物、陪玩、装扮、改名，以及主人砍树/敲石/钓鱼/收获/挖宝/乘船上岸、雨天/夜晚/水边/森林/遗迹、遇见野生或别家宠物等 40 种情境。语录显示在头顶气泡和面板的“刚刚说”。

## 文件

| 文件 | 作用 |
|---|---|
| `catalog.js` | 纯数据：种类、品类、属性偏好、爱好、陪伴区间、加成、装扮、宠物窝 |
| `model.js` | 纯逻辑：规范化、喂食/抚摸/陪玩、成长结算、栖息地打分（可脱离 DOM 单测） |
| `art.js` | 32×32 四方向像素精灵与装扮图层。猫狗的 0 帧为站姿，1–8 帧为完整步态，其他宠物使用两帧。游戏和 Studio 共用 `motionFrame` 选帧。 |
| `index.js` | `installPets(game, saved)` / `PetSystem`：运行时位置、AI、获取、装扮/窝、效果、联机 |
| `panel.js` | 我的宠物 / 图鉴 / 装扮 / 宠物窝 / 宠物商店 界面 |
| `voice.js` | 七种性格、14 个品类专属语录、40 种情境 × 7 性格的台词库与取句函数 |
| `../../server/pets.mjs` | 服务端白名单清洗、账号级持久化、公开摘要 |

## 对核心的接入点

- `js/main.js`：创建 `Game` 后 `installPets(game, 存档.pets)`；联机时 `attachNet` 后调用 `pets.onNetReady(join.w)`。
- `js/game.js`：`update()` 调 `this.pets?.update(dt)`；`updatePlayer()` 的陆地速度乘 `pets.speedMul()`；`findTarget()` 询问 `pets.target(wx, wy)`；`save()` 加可选 `pets` 字段；菜单和 P 键打开宠物面板。
- `js/actions.js`：`primary()` 的 `case 'pet'`；`gather(k, n)` 是采集结算唯一入口，`pets.bonusGather(k, n)` 在这里生效。
- `js/render.js`：NPC 之后、Y 排序之前 `G.pets?.drawWorld(this, E)`；气泡函数里 `G.pets?.bubbles(add, t)`。
- `js/net.js`：H 表里转发 `petState` / `petPos` 到 `pets.onNet`；`netSave()` 末尾 `pets.syncNow()`。
- `server/server.mjs`：静态路由允许 `js/` 子目录；`hello` 欢迎包带 `pets: { mine, others }`；`handle()` 新增 `petState` / `petPos` 两个消息类型；离开/重连时维护每岛的宠物公开状态与位置。**不动原有 `op` 协议和 `world` 结构**。

原有存档 `v` 保持 2。没有 `pets` 字段的老存档按空账户处理；老宠物没有 `persona` 时会按宠物 id 稳定派生一个性格，不随刷新变化。宠物的长期数据是**角色级**的：离线存 localStorage 的 `our-island-2d.pets`，联机存在 `accounts.json` 的 `users[k].pets`，跨岛保留；岛屿里只保留在线的临时位置。

## 联机模型

- 主人客户端是权威：自己的整套宠物数据随 `petState` 消息（变化时 + 约 6 秒周期）发给服务器；服务器白名单清洗后写入账号并广播摘要 `{ id, breed, name, outfit, weak }`。
- 随行宠物的位置单独用 `petPos` 约 6.7 次/秒广播，其他客户端做插值显示。
- 野生遭遇和上门流浪是每位玩家本地的个人事件；收留/收服后进入自己的账号数据，随行时其他人才看得到。
- 服务端不跑宠物 AI。`publicPet` 不暴露健康、好感等内务数值。

## 添加/调整内容

- 加品类：往 `catalog.js` 的 `B` 数组加一条（可复用已有 `pattern` 和配色），图鉴、面板、购买列表自动出现；若要全新外形，在 `art.js` 的 `DRAW` 对应种类函数加分支。
- 调规则：只改 `catalog.js` 的数值/列表，核心代码不用动。
- 加一个新效果类型：在 `catalog.js` 写 `effect`，在 `index.js` 的 `speedMul` / `bonusGather`（或新增一个效果查询方法）里解释；若是新的作用点，再在核心公共计算处加一次调用。
- 新装扮：加到 `OUTFITS`，在 `art.js` 的 `drawOutfit` 加绘制风格；新窝只需加到 `BEDS` 和标签。
- 宠物数据形状有变化时，同步改 `model.js` 的 `normalizePet/normalizeAccount` 与 `server/pets.mjs` 的 `cleanPet*`（服务端只认白名单）。

## 验证

在仓库根目录：

```powershell
node --test tests/pets.test.mjs       # 纯逻辑 + 服务端清洗
node --check tests/...                 # 不是必须，所有脚本都过 node --check
```

要跑浏览器/联机冒烟测试：先用独立端口和数据目录启动服务器（见根 README 的「本地验证」），再运行（默认 `http://127.0.0.1:8791`，可不设 `GAME_URL`/`PORT`）：

```powershell
node tests/pets-online-test.mjs
node tests/cdp-smoke.mjs          # 离屏 Edge，不需要 npm 依赖
node tests/cdp-online-smoke.mjs   # 真实浏览器登录、联机同步、刷新还原
node tests/pets-art-preview.mjs after   # 品类 × 方向 × 帧的放大接触页（默认走 8790）
```

三个浏览器脚本都会写 `tests/shots/` 截图；`tests/.edge-*-profile*/` 是它们的临时浏览器配置目录。
