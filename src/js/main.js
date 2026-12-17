// 启动：（联机时先进岛）→ 生成岛屿 → 画地面 → 开始游戏
import { World } from './world.js';
import { Game, loadSave } from './game.js';
import { UI } from './ui.js';
import { joinIsland, welcomeToSave, netActions } from './net.js';
import { playIntro } from './intro.js';
import { installPets } from './pets/index.js';

Object.assign(Game.prototype, netActions);
const ui = new UI();
try {
  const join = window.ISLAND_NET ? await joinIsland(ui) : null;
  const save = join ? welcomeToSave(join.w) : loadSave();
  const seed = join ? join.w.seed : save?.seed ?? (1 + Math.random() * 1e6 | 0);
  ui.status('正在生成小岛……');
  await new Promise(r => setTimeout(r, 30));
  const world = new World(seed);
  await world.paint(p => ui.status(`正在画小岛…… ${Math.round(p * 100)}%`));
  const game = new Game({ world, ui, save, look: join?.look || window.__soloLook, canvas: document.getElementById('cv') });
  installPets(game, join ? join.w.pets?.mine : save?.pets);
  if (join) { game.attachNet(join.net, join.w, join.name); game.pets.onNetReady(join.w); }
  window.__game = game;
  ui.loaded();
  if (join ? join.w.first : !save) await playIntro(game.look);      // 第一次进岛：先看开场
  game.start();
} catch (e) {
  console.error(e);
  ui.status('出错了：' + e.message);
}
