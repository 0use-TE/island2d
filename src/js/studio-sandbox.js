// 训练场：在 Studio 里跑一局真正的游戏，只在内存里，不连服务器、不写数据库。
// 打开方式：/studio/sandbox?scene=<场景 id>（场景由各模块在自己的 sandbox.js 里用 defineScene 登记）
// 这里的模式是 sandbox：status 为 'sandbox' 的模块也会启用，方便还没进主线的功能先在这里练。
import { World } from '/js/world.js';
import { Game } from '/js/game.js';
import { UI, ITEMS } from '/js/ui.js';
import { MW, DEFS } from '/js/world.js';
import { CROPS } from '/js/art.js';
import { TILE } from '/js/util.js';
import '/js/features/index.js';
import '/js/ui-select.js';
import { setMode, installFeatures, FEATURES, isOn } from '/js/core/features.js';
import { SCENES } from '/js/core/sandbox.js';
import { checkRegistry } from '/js/core/registry.js';

setMode('sandbox');
// 只在内存里：游戏写进 localStorage 的进度（图鉴、好感、委托）改存到一个临时表，关掉页面就没了。
// 设置（island-settings）照常读写，方便沿用你平时的缩放和音量。
{
  const mem = new Map(), keep = k => k === 'island-settings';
  const get = Storage.prototype.getItem, set = Storage.prototype.setItem, del = Storage.prototype.removeItem;
  Storage.prototype.getItem = function (k) { return keep(k) ? get.call(this, k) : mem.has(k) ? mem.get(k) : null; };
  Storage.prototype.setItem = function (k, v) { if (keep(k)) set.call(this, k, v); else mem.set(k, String(v)); };
  Storage.prototype.removeItem = function (k) { if (keep(k)) del.call(this, k); else mem.delete(k); };
}
const ui = new UI();
const params = new URLSearchParams(location.search);
const scene = SCENES.get(params.get('scene')) || SCENES.get('wreck.beach');
const bad = checkRegistry(); if (bad.length) console.warn('注册表有问题：', bad);

const world = new World(scene.seed);
await world.paint(p => ui.status(`训练场：正在画地图…… ${Math.round(p * 100)}%`));
const save = { inv: { ...scene.inv }, clock: scene.clock, tiles: {}, structs: [], chests: [] };
const game = new Game({ world, ui, save, look: null, canvas: document.getElementById('cv') });
window.__game = game;
const installed = installFeatures(game);

// ---- 给场景 setup 用的小工具
const ptile = () => ({ x: Math.floor(game.p.x / TILE), y: Math.floor((game.p.y - 3) / TILE) });
function* around(r = 10) {   // 从玩家身边一圈一圈往外找格子
  const { x, y } = ptile();
  for (let d = 2; d <= r; d++) for (let dy = -d; dy <= d; dy++) for (let dx = -d; dx <= d; dx++) if (Math.max(Math.abs(dx), Math.abs(dy)) === d) yield [x + dx, y + dy];
}
const tools = {
  placeNear(k) {   // 在玩家身边找一块空地放下建筑
    const { w = 1, h = 1 } = DEFS[k] || {};
    for (const [x, y] of around()) if (!game.canPlace(k, x, y, w, h)) return game.addStruct(k, x, y, { by: game.me });
  },
  farmNear(crops) {
    const now = Date.now(); let n = 0;
    for (const [x, y] of around()) {
      if (n >= crops.length) break;
      if (game.canPlace('path', x, y, 1, 1)) continue;
      game.setTile(y * MW + x, { k: 'soil', c: crops[n++], p: now, t: now, g: 0 });
    }
  },
};
try { scene.setup?.(game, tools); } catch (e) { console.error('场景准备失败', e); }

ui.loaded();
game.start();
if (scene.id === 'wreck.beach') game.events.emit('island:first');

// ---------------------------------------------------------------- 调试面板
const css = document.createElement('style');
css.textContent = `
#sbx{position:fixed;left:10px;top:60px;z-index:50;width:236px;max-height:calc(100% - 140px);overflow:auto;background:rgba(255,250,240,.96);border:2px solid #5a3a20;border-radius:10px;padding:10px;font:13px/1.45 "PingFang SC","Microsoft YaHei","Noto Sans SC",system-ui,sans-serif;color:#2e2012;box-shadow:0 4px 14px rgba(0,0,0,.25)}
#sbx :where(*){all:revert;box-sizing:border-box}
#sbx.min>*:not(header){display:none}
#sbx header{display:flex;align-items:center;gap:6px;cursor:pointer;font-weight:700}
#sbx header small{font-weight:400;color:#7a6448;margin-left:auto}
#sbx h4{display:block;margin:10px 0 4px;font-size:12px;color:#7a6448}
#sbx .sbx-row{display:flex;gap:4px;flex-wrap:wrap;align-items:center}
#sbx header{all:unset;display:flex;align-items:center;gap:6px;cursor:pointer;font-weight:700}
#sbx button{font:inherit;font-size:12px;padding:3px 8px;border:1.5px solid #8a5a2a;border-radius:6px;background:#fff3d6;cursor:pointer}
#sbx button.on{background:#8a5a2a;color:#fff}
#sbx select,#sbx input{font:inherit;font-size:12px;padding:2px 4px;border:1.5px solid #b8955e;border-radius:5px;background:#fff;min-height:0}
#sbx select{max-width:120px}#sbx input{width:52px}
#sbx .log{font:11px/1.5 ui-monospace,monospace;background:#fff;border:1px solid #e2cfa6;border-radius:6px;padding:4px 6px;max-height:130px;overflow:auto;white-space:pre-wrap}
#sbx .f{display:flex;justify-content:space-between;font-size:12px}
#sbx .f b{font-weight:400}#sbx .f i{font-style:normal;color:#3f7a3a}#sbx .f i.no{color:#b8321e}
#sbx p{margin:4px 0;color:#7a6448;font-size:12px}`;
document.head.append(css);
const box = document.createElement('div'); box.id = 'sbx';
box.innerHTML = `<header title="点一下收起 / 展开">🧪 训练场 · ${scene.name}<small>只在内存里</small></header>
  <p>${scene.desc || ''}</p>
  <h4>场景</h4><div class="sbx-row"><select id="sbScene">${[...SCENES.values()].map(s => `<option value="${s.id}"${s === scene ? ' selected' : ''}>${s.name}（${s.feature}）</option>`).join('')}</select><button id="sbReset">重来</button></div>
  <h4>给物品</h4><div class="sbx-row"><select id="sbItem">${Object.entries(ITEMS).map(([k, v]) => `<option value="${k}">${v.n}</option>`).join('')}</select><input id="sbN" type="number" value="10" min="1"><button id="sbGive">给</button><button id="sbClear">清空背包</button></div>
  <h4>时间</h4><div class="sbx-row"><button data-t="360">清晨</button><button data-t="720">中午</button><button data-t="1080">傍晚</button><button data-t="1320">夜里</button></div>
  <div class="sbx-row" style="margin-top:4px"><button data-s="1" class="on">×1</button><button data-s="10">×10</button><button data-s="60">×60</button></div>
  <h4>农田</h4><div class="sbx-row"><button id="sbGrow">作物立刻成熟</button><button id="sbWater">全部浇水</button></div>
  <h4>事件（模块之间的通知）</h4><div class="log" id="sbLog">（还没有）</div>
  <h4>功能模块</h4><div id="sbFeat"></div>`;
document.body.append(box);
const $ = id => box.querySelector('#' + id);
box.querySelector('header').onclick = () => box.classList.toggle('min');
box.addEventListener('keydown', e => e.stopPropagation());    // 在面板里打字不要让角色乱走
box.addEventListener('keyup', e => e.stopPropagation());
const go = id => { const u = new URL(location.href); u.searchParams.set('scene', id); location.href = u; };
$('sbScene').onchange = () => go($('sbScene').value);
$('sbReset').onclick = () => go(scene.id);
$('sbGive').onclick = () => { game.give($('sbItem').value, Math.max(1, +$('sbN').value || 1)); };
$('sbClear').onclick = () => { for (const k in game.inv) if (!ITEMS[k]?.tool) delete game.inv[k]; game.inv.coin = 0; game.dirtyHud = true; };
box.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { game.clock = +b.dataset.t; });
let speed = 1;
box.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { speed = +b.dataset.s; box.querySelectorAll('[data-s]').forEach(x => x.classList.toggle('on', x === b)); });
let last = performance.now();
(function tick(now) { const dt = Math.min(.1, (now - last) / 1000); last = now; if (speed > 1) game.clock = (game.clock + dt * (speed - 1)) % 1440; requestAnimationFrame(tick); })(last);
$('sbGrow').onclick = () => { const now = Date.now(); for (const [i, s] of game.ts) if (s.k === 'soil' && s.c && CROPS[s.c]) game.setTile(i, { ...s, g: CROPS[s.c].grow * 1000 + 1, t: now }); };
$('sbWater').onclick = () => { for (const [i, s] of game.ts) if (s.k === 'soil') game.waterTile(i, true); };
// 事件日志：看模块发出了什么
const lines = [];
for (const t of ['item:gain', 'item:spend', 'craft', 'cook', 'harvest', 'build']) game.events.on(t, p => {
  const d = new Date(), s = `${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')} ${t} ${JSON.stringify(p).replace(/"/g, '')}`;
  lines.unshift(s); lines.length = Math.min(lines.length, 30); $('sbLog').textContent = lines.join('\n');
});
$('sbFeat').innerHTML = [...FEATURES.values()].map(m => `<div class="f"><b>${m.name}（${m.id}）· ${m.status}</b><i class="${isOn(m.id) ? '' : 'no'}">${installed.includes(m.id) || isOn(m.id) ? '启用' : '没启用'}</i></div>`).join('');
