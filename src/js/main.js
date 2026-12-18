// 启动：登录进岛 → 生成岛屿 → 画地面 → 开始游戏（必须登录，没有离线模式）
import { World } from './world.js';
import { Game } from './game.js';
import { UI } from './ui.js';
import { joinIsland, welcomeToSave, netActions } from './net.js';
import { playIntro } from './intro.js';
import { installPets } from './pets/index.js';
import { startBackground } from './startbg.js';
import './features/index.js';
import './ui-select.js';   // 下拉列表统一成像素风
import { setMode, installFeatures, isOn } from './core/features.js';

Object.assign(Game.prototype, netActions);
setMode('main');      // 正式游戏只启用 status 为 main 的模块（训练场是 sandbox）
const ui = new UI();
startBackground(document.getElementById('loading'));     // 开始界面的动画海边
try {
  if (!window.ISLAND_NET) throw new Error('请通过游戏服务器打开（node src/server/server.mjs），登录后才能玩');
  const join = await joinIsland(ui);
  const save = welcomeToSave(join.w), seed = join.w.seed;
  ui.status('正在生成小岛……');
  await new Promise(r => setTimeout(r, 30));
  const world = new World(seed);
  await world.paint(p => ui.status(`正在画小岛…… ${Math.round(p * 100)}%`));
  const game = new Game({ world, ui, save, look: join.look, canvas: document.getElementById('cv') });
  if (isOn('pets')) installPets(game, join.w.pets?.mine);
  installFeatures(game);
  game.attachNet(join.net, join.w, join.name); game.pets?.onNetReady(join.w);
  window.__game = game;
  ui.loaded();
  if (join.w.first) await playIntro(game.look);      // 第一次进岛：先看开场
  game.start();
  if (join.w.first) game.events.emit('island:first');   // 开场放完：模块接着演（沉船模块让人在沙滩上醒来）
} catch (e) {
  console.error(e);
  ui.status('出错了：' + e.message);
}
