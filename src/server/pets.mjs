// 服务端宠物数据：只做白名单清洗、数量上限与公开摘要，不跑宠物 AI，也不碰岛屿地图/背包。
// 宠物的长期数据属于“账号角色”（跨岛保留），存到 accounts.json 的 users[k].pets；
// 其它玩家只需要看到当前随行宠物的公开外观与位置。
const SLOTS = ['head', 'neck', 'back'];
const PET_ID = /^[\w.-]{1,40}$/;
const BREED_ID = /^[a-z][a-z0-9_-]{1,12}\.[a-z0-9_-]{1,24}$/;
const OUTFIT_ID = /^[a-z][a-z0-9_-]{0,39}$/;
const MAX_PETS = 20, MAX_OWNED = 200, MAX_CODE = 200;

const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v, d = 0) => typeof v === 'number' && Number.isFinite(v) ? v : d;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const int = (v, a, b, d = 0) => Math.round(clamp(num(v, d), a, b));
const stat = (v, d = 0) => Math.round(clamp(num(v, d), 0, 100) * 10) / 10;
const str = (v, n) => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, '').slice(0, n) : '';
const ident = v => typeof v === 'string' && PET_ID.test(v) ? v : null;

function cleanOutfit(v) {
  const o = {}; if (!isObj(v)) return o;
  for (const slot of SLOTS) { const id = v[slot]; if (typeof id === 'string' && OUTFIT_ID.test(id)) o[slot] = id; }
  return o;
}

export function cleanPet(raw) {
  if (!isObj(raw)) return null;
  const id = ident(raw.id), breed = typeof raw.breed === 'string' && BREED_ID.test(raw.breed) ? raw.breed : null;
  if (!id || !breed) return null;
  const p = {
    id, breed, name: str(raw.name, 12).trim() || '宠物',
    health: stat(raw.health, 70), affection: stat(raw.affection, 15), loneliness: stat(raw.loneliness, 20), fullness: stat(raw.fullness, 55),
    attention: stat(raw.attention, 0) || 0, day: int(raw.day, 1, 1000000, 1),
    persona: typeof raw.persona === 'string' && /^[a-z]{2,20}$/.test(raw.persona) ? raw.persona : 'lively',
    outfit: cleanOutfit(raw.outfit), bed: typeof raw.bed === 'string' && OUTFIT_ID.test(raw.bed) ? raw.bed : null,
    acquiredAt: int(raw.acquiredAt, 0, 1e15, 0), source: str(raw.source, 16) || 'shop',
    lastTouch: int(raw.lastTouch, 0, 1e15, 0), lastPlay: int(raw.lastPlay, 0, 1e15, 0),
  };
  return p;
}

// 把客户端发来的完整宠物账户状态清洗后返回；完全非法时返回 null。
export function cleanPetAccount(raw) {
  if (!isObj(raw) || !Array.isArray(raw.list)) return null;
  const list = [], ids = new Set();
  for (const rp of Array.isArray(raw.list) ? raw.list.slice(0, MAX_PETS) : []) {
    const p = cleanPet(rp); if (!p || ids.has(p.id)) continue; ids.add(p.id); list.push(p);
  }
  const acc = { v: 1, list, active: typeof raw.active === 'string' && ids.has(raw.active) ? raw.active : null, codex: {}, wardrobe: {}, beds: {} };
  let n = 0;
  if (isObj(raw.codex)) for (const [k, v] of Object.entries(raw.codex)) { if (n++ >= MAX_CODE) break; if (BREED_ID.test(k)) acc.codex[k] = int(v, 0, 1e15, 0); }
  n = 0; if (isObj(raw.wardrobe)) for (const [k, v] of Object.entries(raw.wardrobe)) { if (n++ >= MAX_OWNED) break; if (OUTFIT_ID.test(k)) acc.wardrobe[k] = int(v, 1, 99, 1); }
  n = 0; if (isObj(raw.beds)) for (const [k, v] of Object.entries(raw.beds)) { if (n++ >= MAX_OWNED) break; if (OUTFIT_ID.test(k)) acc.beds[k] = int(v, 1, 99, 1); }
  return acc;
}

// 给同一座岛上的其他玩家看：只暴露随行宠物的外形信息，不暴露体力/背包。
export function publicPet(acc) {
  if (!isObj(acc) || !Array.isArray(acc.list)) return null;
  const p = acc.list.find(x => x.id === acc.active); if (!p) return null;
  return { id: p.id, breed: p.breed, name: p.name, outfit: p.outfit || {}, weak: num(p.health) <= 0 };
}

const PXW = 112 * 16, PXH = 92 * 16;
export function cleanPetPos(p) {
  if (!isObj(p)) return null;
  const id = ident(p.id); if (!id || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return null;
  return { id, x: Math.round(clamp(p.x, 0, PXW) * 10) / 10, y: Math.round(clamp(p.y, 0, PXH) * 10) / 10, d: int(p.d, 0, 3), m: p.m ? 1 : 0 };
}
