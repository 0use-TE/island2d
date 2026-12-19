// 沉船残骸的规则：放在哪、翻出什么。纯函数，不碰画面，Node 里能测。
import { TILE } from '../../util.js';
import { DEFS } from '../../world.js';

// 冲上岸的残骸，每处翻一次。loot 是翻出来的东西
// shared：全岛只有一份，谁先翻到算谁的（普通材料）；不写就是每个玩家各一份（没有它玩不下去的东西，比如工具）
export const DEBRIS = [
  { id: 'toolbox', n: '工具箱', loot: { axe: 1, pick: 1, sickle: 1 }, say: '锈迹斑斑的工具箱，斧头、镐和镰刀还能用' },
  { id: 'crate', n: '破木箱', loot: { wood: 4, rope: 2 }, say: '摔散的木箱，木板和绳子都能派上用场', shared: true },
  { id: 'sail', n: '帆布堆', loot: { canvas: 3 }, say: '从桅杆上扯下来的帆布，湿透了，但还算结实', shared: true },
  { id: 'suitcase', n: '行李箱', loot: { coconut: 2, rope: 1 }, say: '谁的行李箱？里面裹着几个椰子', shared: true },
];
export const takeKey = id => 'wreck:' + id;   // 共享残骸在全岛「已拿走」表里的名字

// 在沙滩附近找位置：按固定顺序试，取前 4 个能放的（同一座岛每次都一样）
// beach = 海岸线上最后一格陆地；isFree(tx, ty) 由游戏判断这一格能不能放
const SPOTS = [[-4, -1], [3, -2], [-1, -3], [6, -1], [-6, -3], [5, -4], [1, -1], [-3, -4], [8, -2], [-7, -1], [2, -4], [-2, -2]];
export function placeDebris(beach, isFree) {
  const out = []; let n = 0;
  for (const [dx, dy] of SPOTS) {
    if (n >= DEBRIS.length) break;
    const tx = beach.x + dx, ty = beach.y + dy;
    if (isFree(tx, ty)) out.push({ ...DEBRIS[n++], tx, ty });
  }
  return out;
}

// 只看岛屿种子生成的地形，采集和重连都不会挪动残骸。
export function wreckLayout(world) {
  const spawn = { x: Math.floor(world.spawn.x / TILE), y: Math.floor((world.spawn.y - 3) / TILE) };
  const ring = { x: world.spawn.x - 34, y: world.spawn.y + 4 };
  const ringTile = [Math.floor(ring.x / TILE), Math.floor((ring.y - 3) / TILE)];
  const free = (x, y) => world.walk(x, y) && !world.nat.has(y * world.W + x)
    && !(x === spawn.x && y === spawn.y)
    && !world.fixed.some(s => x >= s.x && x < s.x + DEFS[s.k].w && y >= s.y && y < s.y + DEFS[s.k].h);
  return { spawn, ring, ringTile, free, piles: placeDebris(world.beach, free) };
}

// 大船搁浅在近海的礁石上：往南找一块 6×3 格都是海的地方
export function placeShip(beach, isSea) {
  for (const dy of [5, 6, 7, 8, 4, 9]) for (const dx of [6, 7, 5, 8, 4, -6, -5, 9]) {
    const x = beach.x + dx, y = beach.y + dy; let ok = true;
    for (let j = -2; j <= 0 && ok; j++) for (let i = -3; i <= 2 && ok; i++) if (!isSea(x + i, y + j)) ok = false;
    if (ok) return { tx: x, ty: y };
  }
  return null;
}

// 存档：{ done: [翻过的残骸 id] }
export const fresh = () => ({ done: [] });
export function clean(s) {
  const ids = new Set(DEBRIS.map(d => d.id));
  return { done: [...new Set((s?.done || []).filter(id => ids.has(id)))] };
}
// 翻一处残骸：返回新的存档和翻出来的东西；翻过的再翻什么也没有
export function search(state, id) {
  const s = clean(state), d = DEBRIS.find(x => x.id === id);
  if (!d || s.done.includes(id)) return { state: s, loot: null };
  return { state: { done: [...s.done, id] }, loot: { ...d.loot }, debris: d };
}
export const allDone = s => clean(s).done.length >= DEBRIS.length;
