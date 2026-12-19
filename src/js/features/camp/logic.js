// 营地的规则：帐篷、篝火放在哪，修要什么，草纤维搓绳子。纯函数，不碰画面，Node 里能测。
import { TILE } from '../../util.js';
import { wreckLayout } from '../wreck/logic.js';

export const COST = {
  tent: { canvas: 3, rope: 4, wood: 8 },      // 修帐篷：沉船只给 3 根绳子，得自己搓一根
  fire: { wood: 5, stone: 3 },                // 生篝火
};
export const ROPE_FIBER = 3;                  // 几根草纤维搓一根绳子
export const WARM_R = 3;                      // 篝火几格内算「烤着火」
export const TENT_W = 3, TENT_H = 2;
export const takeKey = k => 'camp:' + k;      // 全岛「已修好」表里的名字
export const canSleep = clock => clock >= 1080 || clock < 300;

// 帐篷和篝火放在醒来的地方附近：按固定顺序试（同一座岛每次都一样）。
// 帐篷占 3×2 格，篝火在帐篷门口正下方隔两格（站在门口按 E 不会和篝火抢）；isFree(tx, ty) 由游戏判断这一格能不能放
const SPOTS = [[-5, -5], [2, -5], [-2, -6], [4, -6], [-7, -6], [-1, -8], [5, -8], [-6, -8], [1, -9], [-4, -9], [6, -3], [-8, -3]];
export function placeCamp(spawn, isFree) {
  function at(dx, dy) {
    const x = spawn.x + dx, y = spawn.y + dy, fire = { tx: x + 1, ty: y + TENT_H + 2 };
    for (let j = -1; j <= TENT_H + 3; j++) for (let i = -1; i <= TENT_W; i++) if (!isFree(x + i, y + j)) return null;
    return { tent: { tx: x, ty: y }, fire };
  }
  for (const [dx, dy] of SPOTS) {
    const site = at(dx, dy);
    if (site) return site;
  }
  // 预选点都不合适时，从沙滩往岛内扩大搜索。
  for (let dy = -3; dy >= -24; dy--) for (let dx = 0; dx <= 16; dx++) {
    const site = at(dx, dy) || (dx && at(-dx, dy));
    if (site) return site;
  }
  return null;
}
export const inTent = (c, tx, ty) => tx >= c.tent.tx && tx < c.tent.tx + TENT_W && ty >= c.tent.ty && ty < c.tent.ty + TENT_H;

export function campForWorld(world) {
  const { spawn, free, piles, ringTile } = wreckLayout(world);
  return placeCamp(spawn, (x, y) => free(x, y) && !world.water(x, y)
    && (x !== ringTile[0] || y !== ringTile[1]) && !piles.some(p => p.tx === x && p.ty === y));
}

export function nearCamp(camp, kind, player) {
  if (!camp || !player || player.boat) return false;
  const { tx, ty } = camp[kind];
  const x = Math.floor(player.x / TILE), y = Math.floor((player.y - 3) / TILE);
  const [w, h] = kind === 'tent' ? [TENT_W, TENT_H] : [1, 1];
  return x >= tx - 1 && x <= tx + w && y >= ty - 1 && y <= ty + h;
}

// 还差什么：{ 物品: 还差几个 }，够了返回 null
export function missing(inv, cost) {
  const o = {};
  for (const [k, n] of Object.entries(cost)) { const have = inv[k] || 0; if (have < n) o[k] = n - have; }
  return Object.keys(o).length ? o : null;
}
// 搓绳子：返回能搓几根（一次搓一根）
export const ropesFrom = fiber => Math.floor((fiber || 0) / ROPE_FIBER);
// 割一丛草掉几根草纤维：r 是 0~1 的随机数
export const fiberDrop = r => (r < .35 ? 2 : 1);
// 离篝火够不够近（像素坐标，TILE 由调用方给）
export function warm(px, py, fire, tile) {
  const fx = (fire.tx + .5) * tile, fy = (fire.ty + .5) * tile;
  return (px - fx) ** 2 + (py - fy) ** 2 <= (WARM_R * tile) ** 2;
}

// 存档（每个玩家一份）：{ night1: 睡过第一晚了吗, hints: 看过的提示 }
export const fresh = () => ({ night1: false, hints: [] });
export const clean = s => ({ night1: !!s?.night1, hints: [...new Set((Array.isArray(s?.hints) ? s.hints : []).filter(h => typeof h === 'string' && h.length < 20))].slice(0, 20) });
