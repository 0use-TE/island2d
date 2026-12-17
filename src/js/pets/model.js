// 宠物纯逻辑：状态规范化、喂食/抚摸/陪玩、成长结算、栖息地匹配。
// 这里不碰 DOM、不碰游戏对象，可直接在 Node 里做单元测试。
import { BREEDS, BEDS, OUTFITS, outfitAllowed } from './catalog.js';
import { PERSONALITY_IDS, fallbackPersona } from './voice.js';

export const MAX_PETS = 20;
export const TOUCH_COOLDOWN = 6000;       // 毫秒（真实时间）
export const PLAY_COOLDOWN = 25000;
export const ATTENTION_TOUCH = 1;
export const ATTENTION_PLAY = 4;

const asNum = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v)) ? v : d;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const round1 = v => Math.round(v * 10) / 10;
const int = (v, a, b, d = 0) => clamp(Math.round(asNum(v, d)), a, b);
const str = (v, n) => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, '').slice(0, n) : '';
const idOk = v => typeof v === 'string' && /^[\w.-]{1,40}$/.test(v) ? v : null;

export function newId() { return 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1e9).toString(36); }

export function emptyAccount() { return { v: 1, list: [], active: null, codex: {}, wardrobe: {}, beds: {} }; }

export function newPet(breedId, source = 'shop', now = Date.now()) {
  const b = BREEDS[breedId]; if (!b) throw new Error('unknown breed ' + breedId);
  const p = {
    id: newId(), breed: breedId, name: b.name, health: 70, affection: 15, loneliness: 20, fullness: 55,
    attention: 0, day: 1, outfit: {}, bed: null, persona: PERSONALITY_IDS[Math.floor(Math.random() * PERSONALITY_IDS.length)],
    acquiredAt: now, source: str(source, 16) || 'shop',
    lastTouch: 0, lastPlay: 0,
  };
  if (source === 'stray') { p.health = 58; p.affection = 8; p.fullness = 40; p.loneliness = 45; }
  else if (source === 'wild') { p.health = 65; p.affection = 10; p.loneliness = 25; }
  return p;
}

// 把未经信任的存档/联机数据修成合法形状。未知品种或坏条目直接丢弃。
export function normalizePet(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const b = BREEDS[raw.breed]; if (!b) return null;
  const id = idOk(raw.id) || newId();
  const p = {
    id, breed: raw.breed, name: str(raw.name, 12).trim() || b.name,
    health: round1(clamp(asNum(raw.health, 70), 0, 100)), affection: round1(clamp(asNum(raw.affection, 15), 0, 100)),
    loneliness: round1(clamp(asNum(raw.loneliness, 20), 0, 100)), fullness: round1(clamp(asNum(raw.fullness, 55), 0, 100)),
    attention: round1(clamp(asNum(raw.attention, 0), 0, 200)), day: int(raw.day, 1, 1e6, 1),
    persona: PERSONALITY_IDS.includes(raw.persona) ? raw.persona : fallbackPersona(id),
    outfit: {}, bed: raw.bed && BEDS[raw.bed] ? raw.bed : null, acquiredAt: int(raw.acquiredAt, 0, 1e15, 0),
    source: str(raw.source, 16) || 'shop', lastTouch: int(raw.lastTouch, 0, 1e15, 0), lastPlay: int(raw.lastPlay, 0, 1e15, 0),
  };
  if (raw.outfit && typeof raw.outfit === 'object') for (const slot of ['head', 'neck', 'back']) {
    const id = raw.outfit[slot], o = OUTFITS[id];
    if (o && o.slot === slot && outfitAllowed(o, b.species)) p.outfit[slot] = id;
  }
  return p;
}

export function normalizeAccount(raw) {
  const acc = emptyAccount(); if (!raw || typeof raw !== 'object') return acc;
  const seen = new Set();
  for (const rp of Array.isArray(raw.list) ? raw.list.slice(0, MAX_PETS) : []) {
    const p = normalizePet(rp); if (!p || seen.has(p.id)) continue; seen.add(p.id); acc.list.push(p);
  }
  acc.active = typeof raw.active === 'string' && seen.has(raw.active) ? raw.active : null;
  if (raw.codex && typeof raw.codex === 'object') for (const k of Object.keys(raw.codex)) if (BREEDS[k]) acc.codex[k] = int(raw.codex[k], 0, 1e15, 0);
  if (raw.wardrobe && typeof raw.wardrobe === 'object') for (const [k, v] of Object.entries(raw.wardrobe)) if (OUTFITS[k]) acc.wardrobe[k] = int(v, 1, 99, 1);
  if (raw.beds && typeof raw.beds === 'object') for (const [k, v] of Object.entries(raw.beds)) if (BEDS[k]) acc.beds[k] = int(v, 1, 99, 1);
  return acc;
}

export function serializeAccount(acc) { return normalizeAccount(acc); }
export function activePet(acc) { return acc.list.find(p => p.id === acc.active) || null; }
export function isWeak(pet) { return pet.health <= 0; }

// ---------------------------------------------------------------- 栖息地匹配
export function scoreTags(likes, avoid, tags) {
  const has = tags instanceof Set ? tags : new Set(tags);
  const total = likes.length;
  const matched = likes.filter(t => has.has(t));
  const avoided = (avoid || []).filter(t => has.has(t));
  let score = total ? matched.length / total : 0.5;
  score -= avoided.length * 0.25;
  return { score: clamp(score, 0, 1), matched, missing: likes.filter(t => !has.has(t)), avoided };
}

export function outdoorHabitat(breed, tags) {
  return scoreTags(breed.habitat.outdoor, breed.habitat.avoid, tags);
}

export function indoorHabitat(breed, bed) {
  if (!bed) return { score: 0.15, matched: [], missing: breed.habitat.indoor, avoided: [], noBed: true };
  const r = scoreTags(breed.habitat.indoor, [], bed.tags);
  return { ...r, noBed: false, bed };
}

export function habitatWord(score) { return score >= 0.67 ? '很舒适' : score >= 0.34 ? '还可以' : '不太适应'; }

// ---------------------------------------------------------------- 互动
export function feedPet(pet, breed, itemId, now = Date.now()) {
  if (!breed.diet.foods.includes(itemId)) return { ok: false, reason: 'diet' };
  if (pet.fullness >= 97) return { ok: false, reason: 'full' };
  const fav = breed.diet.favorites.includes(itemId);
  pet.fullness = round1(clamp(pet.fullness + (fav ? 32 : 22), 0, 100));
  pet.health = round1(clamp(pet.health + (fav ? 6 : 2), 0, 100));
  if (fav) pet.affection = round1(clamp(pet.affection + 3, 0, 100));
  return { ok: true, fav, full: pet.fullness, health: pet.health, affection: pet.affection };
}

export function touchPet(pet, breed, now = Date.now()) {
  const left = TOUCH_COOLDOWN - (now - (pet.lastTouch || 0));
  if (left > 0) return { ok: false, reason: 'cooldown', waitMs: left };
  const over = pet.attention >= breed.social.max;
  pet.attention = round1(clamp(pet.attention + ATTENTION_TOUCH, 0, breed.social.max + 12));
  pet.lastTouch = now;
  if (over) {
    pet.affection = round1(clamp(pet.affection - 2, 0, 100));
    pet.loneliness = round1(clamp(pet.loneliness - 1, 0, 100));
    return { ok: true, over: true, msg: '它想自己待一会儿，强行贴近反而让好感下降了。' };
  }
  pet.affection = round1(clamp(pet.affection + 1, 0, 100));
  pet.loneliness = round1(clamp(pet.loneliness - 3, 0, 100));
  return { ok: true, over: false, msg: '它舒服地眯起了眼睛。' };
}

export function playPet(pet, breed, hobby, now = Date.now()) {
  const left = PLAY_COOLDOWN - (now - (pet.lastPlay || 0));
  if (left > 0) return { ok: false, reason: 'cooldown', waitMs: left };
  const over = pet.attention >= breed.social.max;
  pet.attention = round1(clamp(pet.attention + ATTENTION_PLAY, 0, breed.social.max + 12));
  pet.lastPlay = now;
  if (over) {
    pet.affection = round1(clamp(pet.affection - 2, 0, 100));
    pet.loneliness = round1(clamp(pet.loneliness - 2, 0, 100));
    return { ok: true, over: true, msg: `它已经不想再「${hobby}」了——强行陪伴让它有点烦。` };
  }
  pet.affection = round1(clamp(pet.affection + 4, 0, 100));
  pet.loneliness = round1(clamp(pet.loneliness - 6, 0, 100));
  return { ok: true, over: false, msg: `你们一起「${hobby}」，它开心极了，好感 +4。` };
}

// 分钟级结算：dt 单位是游戏分钟（单机/联机都是 1 现实秒 = 1 游戏分钟）
export function advancePet(pet, breed, { minutes, clock, habitat }) {
  if (!(minutes > 0)) return pet;
  const hours = minutes / 60;
  pet.fullness = round1(clamp(pet.fullness - 3 * (breed.metabolism || 1) * hours, 0, 100));
  const fullOK = pet.fullness >= 20, habOK = habitat >= 0.5;
  if (pet.health > 0) {
    const d = fullOK && habOK ? 2.2 * hours : !fullOK && !habOK ? -3.5 * hours : -1.2 * hours;
    pet.health = round1(clamp(pet.health + d, 0, 100));
  } // 健康归零后不会自动恢复：要喂食/照顾才能重新站起来
  if (pet.attention >= breed.social.min) pet.loneliness = round1(clamp(pet.loneliness - 2.2 * hours, 0, 100));
  else {
    const expected = breed.social.min * clamp(clock / 1440, 0, 1);
    if (pet.attention < expected) pet.loneliness = round1(clamp(pet.loneliness + breed.social.lonely * hours, 0, 100));
  }
  return pet;
}

// 跨天结算：陪伴不足的高需求宠物会掉好感；然后清空今日陪伴计数。
export function endDay(pet, breed) {
  let loss = 0;
  if (pet.attention < breed.social.min) loss = Math.min(8, Math.max(1, Math.ceil((breed.social.min - pet.attention) * 0.6)));
  if (loss) pet.affection = round1(clamp(pet.affection - loss, 0, 100));
  pet.attention = 0; pet.day = (pet.day || 1) + 1;
  return { loss };
}

export function socialHint(pet, breed) {
  if (pet.attention >= breed.social.max) return '今天的陪伴已经超过它的上限了，让它自己待一会儿吧。';
  if (pet.attention >= breed.social.min) return '今天的陪伴量刚刚好。';
  return `今天还差 ${round1(breed.social.min - pet.attention)} 点陪伴（每天 ${breed.social.min}–${breed.social.max} 点最舒服）。`;
}

// 给界面显示的每日舒适区文本与当前状态颜色（不改数据）。
export function socialZone(pet, breed) {
  if (pet.attention < breed.social.min) return 'under';
  if (pet.attention > breed.social.max) return 'over';
  return 'good';
}
