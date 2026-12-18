// 内容注册表：物品、建筑、作物、配方、商店都从这里读。
// 各功能模块在自己的 data.js 里调用 define*() 把内容登记进来，不要再去改别人的文件。
// 这里不引任何别的文件、不碰 DOM，Node 里也能直接测。
//
// 升级规则（上线后必须遵守，开发期也尽量遵守）：
// - 物品、建筑等的 id 一旦用过就不能换成别的东西；不要了就用 retire() 标成退役，老存档里还能认出来。
// - 同一个 id 不能被两个模块登记（会直接报错），避免两个人/两个 AI 撞名。

export const ITEMS = {};          // id → { n: 名字, p?: 售价, tool?: 1 }
export const BUILDINGS = {};      // id → { n, w, h, cost?, d?, fixed?, floor? }（老代码里叫 DEFS）
export const CROPS = {};          // id → { n, seed, grow(秒), item }
export const TOOL_RECIPES = [];   // [工具, 材料, 用途]
export const RECIPES = [];        // 篝火料理：[成品, 材料]
export const SHOP = [];           // 杂货铺：[物品, 一次买几个, 价格]（老代码里叫 BUY）
export const RETIRED = new Set(); // 退役的 id（'item:xxx' 这种带种类前缀的）

const owners = new Map();         // 'item:wood' → 'base'：谁登记的
const own = (kind, id, mod) => {
  const key = kind + ':' + id;
  if (owners.has(key)) throw new Error(`${key} 已经被模块「${owners.get(key)}」登记过了，模块「${mod}」不能再登记同一个 id`);
  owners.set(key, mod);
};
export const ownerOf = (kind, id) => owners.get(kind + ':' + id) || null;

function defineMap(kind, target, mod, defs) {
  for (const [id, v] of Object.entries(defs)) { own(kind, id, mod); target[id] = v; }
}
export const defineItems = (mod, defs) => defineMap('item', ITEMS, mod, defs);
export const defineBuildings = (mod, defs) => defineMap('building', BUILDINGS, mod, defs);
export const defineCrops = (mod, defs) => defineMap('crop', CROPS, mod, defs);
// 配方按成品登记：同一个成品只能有一个模块管它的配方
export function defineToolRecipes(mod, list) { for (const r of list) { own('tool-recipe', r[0], mod); TOOL_RECIPES.push(r); } }
export function defineRecipes(mod, list) { for (const r of list) { own('recipe', r[0], mod); RECIPES.push(r); } }
export function defineShop(mod, list) { for (const r of list) { own('shop', r[0], mod); SHOP.push(r); } }
export function retire(kind, id) { RETIRED.add(kind + ':' + id); }

// 自检：配方、商店、作物、建筑引用到的物品都必须存在。测试里会调用。
export function checkRegistry() {
  const bad = [], has = k => k in ITEMS;
  for (const [k, cost] of TOOL_RECIPES) { if (!has(k)) bad.push('工具配方的成品 ' + k); for (const m in cost) if (!has(m)) bad.push(`工具 ${k} 的材料 ${m}`); }
  for (const [k, cost] of RECIPES) { if (!has(k)) bad.push('料理 ' + k); for (const m in cost) if (!has(m)) bad.push(`料理 ${k} 的材料 ${m}`); }
  for (const [k] of SHOP) if (!has(k)) bad.push('商店里的 ' + k);
  for (const [id, c] of Object.entries(CROPS)) { if (!has(c.seed)) bad.push(`作物 ${id} 的种子 ${c.seed}`); if (!has(c.item)) bad.push(`作物 ${id} 的收成 ${c.item}`); }
  for (const [id, d] of Object.entries(BUILDINGS)) for (const m in d.cost || {}) if (!has(m)) bad.push(`建筑 ${id} 的材料 ${m}`);
  return bad;
}
