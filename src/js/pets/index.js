// 宠物系统入口：把宠物作为挂在 game 上的独立可选子系统。
// 核心只通过 pets?.update / drawWorld / bubbles / target / interact / save 等少数钩子接入。
import { TILE, clamp, SFX } from '../util.js';
import { MW, MH, T } from '../world.js';
import { BREEDS, BREED_LIST, SPECIES, OUTFITS, BEDS, outfitAllowed, foodName } from './catalog.js';
import * as M from './model.js';
import * as A from './art.js';
import { openPetPanel } from './panel.js';
import { personaOf, pickVoiceLine, VOICE_CONTEXTS } from './voice.js';

function advanceStride(r,breed,moved,dt){
  // Keep animation tied to distance, but don't spin paws during catch-up.
  const delta=A.hasStride(breed)?Math.min(moved/18,dt*3.75):moved/7;
  r.anim=(r.anim+delta)%1;
}

export function installPets(game, saved) {
  const pets = new PetSystem(game, saved);
  game.pets = pets;
  pets.panel = tab => openPetPanel(pets, tab, null);
  return pets;
}

export class PetSystem {
  constructor(game, saved) {
    this.g = game;
    this.state = M.normalizeAccount(saved || null);
    this.rt = new Map();              // 自己宠物的运行时位置
    this.wild = [];                   // 每位玩家自己的野生遭遇（不写世界格，不需要服务端）
    this.stray = null;                // 家门口的流浪宠物
    this.remote = new Map();          // 其他玩家的随行宠物（name -> { pub, x,y,tx,ty,... }）
    this.timers = { wild: 18 + Math.random() * 18, stray: 35 + Math.random() * 30, sync: 0, pos: 0 };
    this._careAcc = 0; this._lastClock = game.clock; this._dirty = false; this._lastSent = ''; this._seq = 0;
    this._posLast = '';
    this._voiceAcc = 0;
  }

  // ------------------------------------------------------------ 基础访问
  get list() { return this.state.list; }
  activePet() { return M.activePet(this.state); }
  pet(id) { return this.state.list.find(p => p.id === id) || null; }
  breedOf(pet) { return pet ? BREEDS[pet.breed] : null; }
  toast(msg) { if (msg) this.g.ui.toast(msg); }
  // 单机会写 localStorage 的 pets 字段；联机会走 netSave 把背包（喂食扣除）和宠物状态一起发出去。
  persist() { this._dirty = true; this.g.save?.(); }

  save() { return M.serializeAccount(this.state); }

  // ------------------------------------------------------------ 主更新
  update(dt) {
    const g = this.g; if (!g || !g.W) return;
    if (g.clock < this._lastClock - 300) this.newDay();
    this._lastClock = g.clock;
    this._ensureRuntime();
    this.updateOwned(dt);
    this.updateSpawns(dt);
    this.updateRemote(dt);
    this.careTick(dt);
    this.updateVoice(dt);
    if (g.net) {
      if (this._dirty && (this.timers.sync -= dt) <= 0) { this.timers.sync = 6; this.syncNow(false); }
      this._sendPos(dt);
    }
  }

  newDay() {
    let any = false;
    for (const p of this.state.list) {
      const b = this.breedOf(p); if (!b) continue;
      const before = p.attention;
      const r = M.endDay(p, b);
      if (r.loss > 0) { any = true; this.toast(`${p.name} 昨天陪伴不够，好感度 -${r.loss}（${before}/${b.social.min}）`); this.speak(p, 'lonely_high', {}, true); }
    }
    if (this.state.list.length) this._dirty = true;
    return any;
  }

  careTick(dt) {
    this._careAcc += dt;
    if (this._careAcc < 1) return;                       // 累积到 1 游戏分钟再算，数值更稳
    const minutes = this._careAcc; this._careAcc = 0;
    for (const p of this.state.list) {
      const b = this.breedOf(p); if (!b) continue;
      const h = this.habitatInfo(p);
      const was = M.isWeak(p);
      M.advancePet(p, b, { minutes, clock: this.g.clock, habitat: h.score });
      if (!was && M.isWeak(p)) { this.toast(`${p.name} 病倒了：停止提供加成，需要喂食和照顾。`); this.speak(p, 'weak', {}, true); }
      this._dirty = true;
    }
  }

  // ------------------------------------------------------------ 性格与语录
  speak(pet, ctx, vars = {}, force = false) {
    const r = this.rt.get(pet.id); if (!r) return false;
    const now = this.g.T0;
    if (!force && (r.vcd?.[ctx] || 0) > now) return false;
    const line = pickVoiceLine(pet, ctx, vars, r.lastLine || '');
    if (!line) return false;
    r.say = { text: line, until: now + Math.max(4.5, Math.min(8, line.length * 0.18 + 3)) };
    r.lastLine = line; r.vcd = r.vcd || {};
    const cd = { adopt: 5, out: 8, stay: 8, fed: 6, favorite: 6, touch: 4, over_touch: 10, over_play: 10, play: 6, dressed: 5, renamed: 5, recover: 6, health_low: 120, weak: 100, hungry: 120, full: 120, all_good: 150, all_bad: 90, affection_high: 150, affection_low: 100, lonely_high: 100, lonely_low: 150, morning: 300, night: 300, rain: 180, waterside: 240, forest: 240, ruins: 240, wild_seen: 30, stray_seen: 30, meet_pet: 90, boat: 30, land: 30, idle: 45 };
    r.vcd[ctx] = now + (cd[ctx] ?? 20);
    return true;
  }
  sayActive(ctx, vars = {}, force = false) {
    const p = this.activePet(); return p ? this.speak(p, ctx, vars, force) : false;
  }
  voiceText(pet) { const r = this.rt.get(pet.id); return r?.say && r.say.until > this.g.T0 ? r.say.text : ''; }
  pickVoiceContext(pet, b, r) {
    const g = this.g, p = pet, c = [], T0 = g.T0;
    if (M.isWeak(p)) c.push('weak');
    else {
      if (p.fullness < 25) c.push('hungry');
      if (p.fullness >= 90) c.push('full');
      if (p.loneliness >= 70) c.push('lonely_high');
      if (p.loneliness <= 15) c.push('lonely_low');
      if (p.affection < 20) c.push('affection_low');
      if (p.affection >= 70) c.push('affection_high');
      if (p.health < 30) c.push('health_low');
      if (p.health >= 70 && p.affection >= 70 && p.loneliness <= 30) c.unshift('all_good');
      if (p.health < 30 && p.affection < 20 && p.loneliness >= 70) c.unshift('all_bad');
    }
    if (p.id === this.state.active) {
      const h = g.clock / 60;
      if (h >= 6 && h < 10) c.push('morning');
      if (g.night() > .5) c.push('night');
      if (g.rainK > .3) c.push('rain');
      const tags = this.envTags(r.x, r.y);
      if (tags.has('waterside')) c.push('waterside');
      if (tags.has('forest')) c.push('forest');
      if (g.where?.() === '遗迹岛') c.push('ruins');
      for (const q of this.remote.values()) if (q.has && Math.hypot(q.x - r.x, q.y - r.y) < 64) { c.push('meet_pet'); break; }
    }
    c.push('idle');
    for (const k of c) if (!((r.vcd?.[k] || 0) > T0)) return k;
    return null;
  }
  updateVoice(dt) {
    this._voiceAcc += dt; if (this._voiceAcc < 2) return; this._voiceAcc = 0;
    const g = this.g, now = g.T0;
    if (g.ui.modalOpen || g.chatOpen) return;                // 不打断界面操作；点“听它说一句”会强制触发
    for (const pet of this.state.list) {
      const r = this.rt.get(pet.id), b = this.breedOf(pet); if (!r || !b) continue;
      if (r.say && r.say.until > now) continue;
      if ((r.voiceGap || 0) > now) continue;
      if (pet.id !== this.state.active && Math.hypot(r.x - g.p.x, r.y - g.p.y) > 12 * TILE) continue;
      const ctx = this.pickVoiceContext(pet, b, r); if (!ctx) continue;
      if (this.speak(pet, ctx)) r.voiceGap = now + 10;
    }
  }
  chat(petId) {
    const p = this.pet(petId), b = this.breedOf(p); if (!p || !b) return false;
    const r = this.rt.get(p.id); if (!r) return false;
    return this.speak(p, this.pickVoiceContext(p, b, r) || 'idle', {}, true);
  }
  onGather(itemId) {
    const map = {
      wood: 'owner_chop', stone: 'owner_mine', gem: 'owner_mine', fossil: 'owner_dig', relic: 'owner_dig', coin: 'owner_dig',
      fish: 'owner_fish', bigfish: 'owner_fish', flower: 'owner_pick', shell: 'owner_pick',
      apple: 'owner_harvest', coconut: 'owner_harvest', radish: 'owner_harvest', carrot: 'owner_harvest', berry: 'owner_harvest',
      tomato: 'owner_harvest', pumpkin: 'owner_harvest', corn: 'owner_harvest', radishseed: 'owner_harvest', carrotseed: 'owner_harvest',
      berryseed: 'owner_harvest', tomatoseed: 'owner_harvest', pumpkinseed: 'owner_harvest', cornseed: 'owner_harvest',
    };
    const ctx = map[itemId]; if (ctx) this.sayActive(ctx);
  }

  // ------------------------------------------------------------ 找家、找位置
  homePoint() {
    const g = this.g, all = g.structs || [];
    const mine = all.filter(s => s.k === 'house' && (s.by === g.me || (!s.by && !g.net)));
    const s = mine[mine.length - 1] || all.find(x => x.k === 'tent');
    if (!s) return { x: g.W.spawn?.x || 16 * 40, y: g.W.spawn?.y || 16 * 40 };
    return { x: (s.x + s.w / 2) * TILE, y: (s.y + s.h) * TILE + 4 };
  }

  canAt(x, y) {
    const g = this.g, tx = Math.floor(x / TILE), ty = Math.floor((y - 4) / TILE);
    return g.W.land(tx, ty) && !g.blocked(tx, ty);
  }

  spotNear(x, y, maxR = 6) {
    const g = this.g, W = g.W, tx0 = Math.floor(x / TILE), ty0 = Math.floor((y - 4) / TILE);
    for (let r = 0; r <= maxR; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
      const tx = tx0 + i, ty = ty0 + j;
      if (tx < 1 || ty < 1 || tx >= MW - 1 || ty >= MH - 1) continue;
      if (W.land(tx, ty) && !g.blocked(tx, ty) && g.W.type(tx, ty) !== T.DOCK) {
        return { x: tx * TILE + 8, y: ty * TILE + 14 };
      }
    }
    const sp = g.W.spawn || { x: x, y: y };
    return { x: sp.x, y: sp.y };
  }

  _spawnRuntime(pet) {
    const g = this.g, r = { x: 0, y: 0, d: 0, anim: 0, mv: 0, stuck: 0 };
    const s = pet.id === this.state.active ? this.spotNear(g.p.x, g.p.y, 5) : this._homeSpot(pet);
    r.x = s.x; r.y = s.y; this.rt.set(pet.id, r); return r;
  }

  // 留在家里的宠物各占一个不重叠的位置；优先挑离门近的空地。
  _homeSpot(pet) {
    const g = this.g, h = this.homePoint(), tx0 = Math.floor(h.x / TILE), ty0 = Math.floor((h.y - 4) / TILE);
    const used = [];
    for (const [id, r] of this.rt) if (id !== pet.id && Math.hypot(r.x - h.x, r.y - h.y) < 12 * TILE) used.push(r);
    for (let rad = 0; rad <= 6; rad++) for (let j = -rad; j <= rad; j++) for (let i = -rad; i <= rad; i++) {
      if (Math.max(Math.abs(i), Math.abs(j)) !== rad) continue;
      const tx = tx0 + i, ty = ty0 + j;
      if (tx < 1 || ty < 1 || tx >= MW - 1 || ty >= MH - 1) continue;
      if (!g.W.land(tx, ty) || g.blocked(tx, ty) || g.W.type(tx, ty) === T.DOCK) continue;
      const x = tx * TILE + 8, y = ty * TILE + 14;
      if (used.some(u => Math.hypot(u.x - x, u.y - y) < 17)) continue;
      return { x, y };
    }
    return this.spotNear(h.x, h.y, 6);
  }

  _ensureRuntime() {
    for (const p of this.state.list) if (!this.rt.has(p.id)) this._spawnRuntime(p);
    for (const id of [...this.rt.keys()]) if (!this.pet(id)) this.rt.delete(id);
  }

  // ------------------------------------------------------------ 自己的宠物
  updateOwned(dt) {
    const g = this.g, p = g.p;
    for (const pet of this.state.list) {
      const r = this.rt.get(pet.id); if (!r) continue;
      if (pet.id !== this.state.active) { r.mv = 0; continue; }        // 留在家里的宠物待在窝边
      if (g.boat.on || p.act || p.sit) { r.mv = 0; continue; }
      // 面朝左右时待在身后；面朝上下时待在右侧，避免和角色的像素完全重叠。
      const targetX = p.fx ? p.x - p.fx * 22 : p.x + 20, targetY = p.fx ? p.y - p.fy * 14 : p.y + 1;
      const dx = targetX - r.x, dy = targetY - r.y, dist = Math.hypot(dx, dy), far = Math.hypot(p.x - r.x, p.y - r.y);
      if (far > 26 * TILE || (r.stuck > 2.4 && far > 42)) { this._warp(r, p.x, p.y); continue; }
      if (dist > 11) {
        const species = this.breedOf(pet).species;
        const factor = species === 'snake' ? 0.88 : species === 'bird' ? 1.22 : species === 'hedgehog' ? 0.95 : 1;
        const speed = (far > 95 ? 138 : dist > 32 ? 92 : 68) * factor * (M.isWeak(pet) ? 0.62 : 1);
        const step = Math.min(dist, speed * dt), vx = dx / dist * step, vy = dy / dist * step;
        let moved = 0;
        if (this.canAt(r.x + vx, r.y + vy)) { r.x += vx; r.y += vy; moved = step; }
        else if (this.canAt(r.x + vx, r.y)) { r.x += vx; moved = Math.abs(vx); }
        else if (this.canAt(r.x, r.y + vy)) { r.y += vy; moved = Math.abs(vy); }
        r.stuck = moved > step * .12 ? 0 : r.stuck + dt;
        r.mv = moved / dt; advanceStride(r,pet.breed,moved,dt);
        r.d = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 1 : 2) : (dy < 0 ? 3 : 0);
      } else { r.mv = 0; r.stuck = 0; }
      if (r.mv <= 1 && p.mv < 1 && dist <= 30) r.d = Math.abs(p.x - r.x) > Math.abs(p.y - r.y) ? (p.x < r.x ? 1 : 2) : (p.y < r.y ? 3 : 0);
    }
    // 家里的宠物偶尔转头，看起来别像摆设
    if (!this._turnT || this.g.T0 - this._turnT > 5) {
      this._turnT = this.g.T0;
      for (const pet of this.state.list) if (pet.id !== this.state.active) { const r = this.rt.get(pet.id); if (r) r.d = Math.floor(Math.random() * 4); }
    }
  }

  _warp(r, px, py) {
    const s = this.spotNear(px, py, 5); r.x = s.x; r.y = s.y; r.mv = 0; r.stuck = 0;
  }

  setActive(id) {
    const pet = id == null ? null : this.pet(id);
    if (id != null && !pet) return;
    if (this.state.active === id) return;
    const old = this.state.active;
    if (old) {
      const oldPet = this.pet(old), r = this.rt.get(old);
      if (r && oldPet) { const s = this._homeSpot(oldPet); r.x = s.x; r.y = s.y; r.mv = 0; r.stuck = 0; }
    }
    this.state.active = id;
    if (pet) {
      let r = this.rt.get(id); if (!r) r = this._spawnRuntime(pet);
      const s = this.spotNear(this.g.p.x, this.g.p.y, 4); r.x = s.x; r.y = s.y; r.mv = 0; r.stuck = 0;
      this.toast(`${pet.name} 现在跟着你了。`);
    } else if (old) this.toast(`${this.pet(old)?.name || '它'} 留在家里了。`);
    if (pet) this.speak(pet, 'out', {}, true);
    if (old) { const oldPet = this.pet(old); if (oldPet) this.speak(oldPet, 'stay', {}, true); }
    this._dirty = true; this.persist();
  }

  // ------------------------------------------------------------ 栖息地
  envTags(x, y) {
    const g = this.g, W = g.W, tags = new Set();
    const tx = clamp(Math.floor(x / TILE), 0, MW - 1), ty = clamp(Math.floor((y - 4) / TILE), 0, MH - 1);
    const k = W.type(tx, ty);
    if (k === T.GRASS || k === T.DIRT) tags.add('grass');
    if (k === T.SAND) tags.add('beach');
    if (k === T.STONE) tags.add('stone');
    let water = false, trees = 0;
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
      const xx = tx + i, yy = ty + j; if (xx < 0 || yy < 0 || xx >= MW || yy >= MH) continue;
      const w = W.type(xx, yy); if (w === T.SEA || w === T.DEEP || w === T.POND) water = true;
      if (g.obj(yy * MW + xx)?.k === 'tree') trees++;
    }
    if (water) tags.add('waterside'); if (trees >= 2) tags.add('forest'); if (trees >= 1) tags.add('shade');
    const h = this.homePoint(); if (Math.hypot(x - h.x, y - h.y) < 9 * TILE) tags.add('yard');
    if (g.night() < .3 && g.rainK < .3) tags.add('sun'); if (g.rainK > .3) tags.add('rain'); if (g.night() > .5) tags.add('night');
    return tags;
  }

  habitatInfo(pet) {
    const b = this.breedOf(pet); if (!b) return { score: 0, kind: 'indoor', matched: [], missing: [], avoided: [], tags: [] };
    if (pet.id === this.state.active) {
      const r = this.rt.get(pet.id) || { x: this.g.p.x, y: this.g.p.y }, tags = this.envTags(r.x, r.y);
      return { ...M.outdoorHabitat(b, tags), kind: 'outdoor', tags: [...tags] };
    }
    const bed = pet.bed ? BEDS[pet.bed] : null;
    return { ...M.indoorHabitat(b, bed), kind: 'indoor', tags: bed ? bed.tags : [], bed };
  }

  // ------------------------------------------------------------ 互动
  target(wx, wy) {
    if (this.g.boat.on) return null;
    let best = null, bd = 21;
    const chk = (x, y, t) => { const d = Math.hypot(wx - x, wy - y); if (d < bd) { bd = d; best = t; } };
    for (const pet of this.state.list) { const r = this.rt.get(pet.id); if (!r) continue; chk(r.x, r.y, { kind: 'pet', ref: 'own', id: pet.id, label: (M.isWeak(pet) ? '照顾虚弱的' : '看看') + pet.name }); }
    for (const e of this.wild) chk(e.x, e.y, { kind: 'pet', ref: 'wild', uid: e.uid, label: `试着收服野生的${BREEDS[e.breed].name}` });
    if (this.stray) chk(this.stray.x, this.stray.y, { kind: 'pet', ref: 'stray', uid: this.stray.uid, label: `看看流浪的${BREEDS[this.stray.breed].name}` });
    return best;
  }

  interact(t) {
    if (!t || t.kind !== 'pet') return;
    if (t.ref === 'own') return this.openPanel('pets', t.id);
    if (t.ref === 'wild') return this.openTame(t.uid);
    if (t.ref === 'stray') return this.askStray();
  }

  openPanel(tab = 'pets', selectedId = null) { openPetPanel(this, tab, selectedId); }

  rename(id, name) {
    const p = this.pet(id); if (!p) return;
    const s = String(name || '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 12);
    if (!s) return this.toast('名字不能是空的。');
    p.name = s; this.speak(p, 'renamed', { name: s }, true); this.persist(); this._dirty = true;
  }

  feed(id, itemId) {
    const p = this.pet(id), b = this.breedOf(p); if (!p || !b || !(this.g.inv[itemId] > 0)) return { ok: false, reason: 'noitem' };
    const wasWeak = M.isWeak(p);
    const r = M.feedPet(p, b, itemId);
    if (!r.ok) { this.toast(r.reason === 'full' ? `${p.name}现在不饿。` : `${p.name}不爱吃这个。`); SFX.no(); return r; }
    this.g.inv[itemId]--; this.g.dirtyHud = true; SFX.pop();
    this.toast(`${p.name}吃了${foodName(itemId)}${r.fav ? '，是最喜欢的！' : '。'} 好感${r.fav ? '+3，' : ''}健康 +${r.fav ? 6 : 2}`);
    this.speak(p, wasWeak ? 'recover' : r.fav ? 'favorite' : 'fed', { food: foodName(itemId) }, true);
    this.persist(); return r;
  }

  touch(id) {
    const p = this.pet(id), b = this.breedOf(p); if (!p || !b) return { ok: false };
    const r = M.touchPet(p, b, Date.now());
    if (!r.ok) { if (r.reason === 'cooldown') this.toast(`它刚被摸过，再等 ${Math.ceil(r.waitMs / 1000)} 秒。`); return r; }
    this.toast(`${p.name}：${r.msg}`); if (r.over) SFX.no(); else SFX.pop();
    this.speak(p, r.over ? 'over_touch' : 'touch', {}, true);
    this.persist(); return r;
  }

  play(id, hobby) {
    const p = this.pet(id), b = this.breedOf(p); if (!p || !b) return { ok: false };
    if (!b.hobbies.includes(hobby)) return { ok: false };
    const r = M.playPet(p, b, hobby, Date.now());
    if (!r.ok) { if (r.reason === 'cooldown') this.toast(`刚玩过，让它歇 ${Math.ceil(r.waitMs / 1000)} 秒。`); return r; }
    this.toast(`陪${p.name}${r.msg}`); if (r.over) SFX.no(); else SFX.open();
    this.speak(p, r.over ? 'over_play' : 'play', { hobby }, true);
    this.persist(); return r;
  }

  // ------------------------------------------------------------ 获取：购买 / 收服 / 流浪
  adopt(breedId, source = 'shop') {
    if (this.state.list.length >= M.MAX_PETS) { this.toast(`最多只能养 ${M.MAX_PETS} 只宠物。`); return null; }
    if (!BREEDS[breedId]) return null;
    const pet = M.newPet(breedId, source);
    this.state.list.push(pet);
    this.state.codex[breedId] = Date.now();
    if (!this.state.active) this.state.active = pet.id;
    this.rt.set(pet.id, this._spawnRuntime(pet));
    this.speak(pet, 'adopt', {}, true);
    this._dirty = true;
    return pet;
  }

  buyPet(breedId) {
    const b = BREEDS[breedId]; if (!b) return;
    if (this.state.list.length >= M.MAX_PETS) return this.toast(`最多只能养 ${M.MAX_PETS} 只宠物。`);
    if ((this.g.inv.coin || 0) < b.price) return this.toast(`${b.name}要 ${b.price} 贝壳币，不够。`);
    const fresh = !this.state.codex[breedId];
    this.g.inv.coin -= b.price; this.g.dirtyHud = true;
    const pet = this.adopt(breedId, 'shop');
    if (pet) { this.toast(`带回了${pet.name}！${fresh ? `图鉴解锁：${b.name}。` : ''}`); SFX.coin(); this.persist(); }
  }

  _weightedBreed(tags = null) {
    const w = BREED_LIST.map(b => {
      let x = b.rarity === 1 ? 5 : b.rarity === 2 ? 2.6 : 1.1;
      if (tags) { const h = M.outdoorHabitat(b, tags); x *= 0.25 + h.score; }
      return x;
    });
    let n = Math.random() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < w.length; i++) { n -= w[i]; if (n <= 0) return BREED_LIST[i]; }
    return BREED_LIST[0];
  }

  _spawnWild() {
    const g = this.g, p = g.p; if (g.boat.on) return;
    let spot = null;
    for (let i = 0; i < 30; i++) {
      const a = Math.random() * 6.28, d = (4 + Math.random() * 7) * TILE;
      const x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
      const tx = Math.floor(x / TILE), ty = Math.floor((y - 4) / TILE);
      if (tx < 1 || ty < 1 || tx >= MW - 1 || ty >= MH - 1) continue;
      if (!g.W.land(tx, ty) || g.blocked(tx, ty) || g.W.type(tx, ty) === T.DOCK) continue;
      if (Math.hypot(x - this.homePoint().x, y - this.homePoint().y) < 5 * TILE) continue;
      spot = { x: tx * TILE + 8, y: ty * TILE + 14 }; break;
    }
    if (!spot) return false;
    const tags = this.envTags(spot.x, spot.y);
    const b = this._weightedBreed(tags);
    this.wild.push({ uid: 'w' + (++this._seq), breed: b.id, x: spot.x, y: spot.y, d: 0, fed: null, boost: 0 });
    this.toast(`草丛里传来动静——野生的${b.name}出现了！`);
    this.sayActive('wild_seen');
    return true;
  }

  _spawnStray() {
    if (this.stray) return false;
    const h = this.homePoint(), s = this.spotNear(h.x, h.y, 4);
    const b = this._weightedBreed(this.envTags(s.x, s.y));
    this.stray = { uid: 's' + (++this._seq), breed: b.id, x: s.x, y: s.y, d: 0 };
    this.toast(`门口来了一只流浪的${b.name}，去看看它吧。`);
    this.sayActive('stray_seen');
    return true;
  }

  updateSpawns(dt) {
    const g = this.g;
    this.timers.wild -= dt; this.timers.stray -= dt;
    if (this.timers.wild <= 0) {
      this.timers.wild = 48 + Math.random() * 38;
      const far = Math.hypot(g.p.x - this.homePoint().x, g.p.y - this.homePoint().y) > 13 * TILE;
      if (!this.wild.length && !g.boat.on && far) this._spawnWild();
    }
    if (this.timers.stray <= 0) {
      this.timers.stray = 95 + Math.random() * 50;
      if (!this.stray && !g.boat.on && g.T0 > 20 && Math.random() < .62) this._spawnStray();
    }
  }

  _tameChance(e) { const b = BREEDS[e.breed]; return clamp(b.tame + e.boost, 0.05, 0.95); }

  openTame(uid) {
    const e = this.wild.find(x => x.uid === uid); if (!e) return this.g.ui.closeModal();
    const b = BREEDS[e.breed], ui = this.g.ui, box = document.createElement('div');
    const title = `野生的${b.name}`;
    const img = document.createElement('img'); img.src = A.spriteURL(e.breed, null, 0, 3); img.alt = b.name; img.className = 'pet-pic';
    const info = document.createElement('div'); info.className = 'pet-modal-info';
    info.innerHTML = `<p>${b.desc}</p><p><b>${b.rarity === 1 ? '常见' : b.rarity === 2 ? '少见' : '稀有'}</b> · 收服成功率 <b id="petTameChance"></b></p><p class="muted">喂它喜欢的食物可以提高成功率（每次遭遇一次）。</p>`;
    const favs = b.diet.favorites.filter(k => (this.g.inv[k] || 0) > 0);
    const feedRow = document.createElement('div'); feedRow.className = 'pet-feedrow';
    for (const k of favs) { const btn = document.createElement('button'); btn.type = 'button'; btn.textContent = `喂 ${foodName(k)}（有 ${this.g.inv[k]}）`; btn.disabled = !!e.fed || e.boost > 0; btn.onclick = () => { if (e.fed) return; this.g.inv[k]--; this.g.dirtyHud = true; e.fed = k; e.boost = Math.min(.35, 0.18 + b.rarity * .03); this.toast(`${b.name}被${foodName(k)}吸引住了，成功率提高了！`); this.persist(); this.openTame(uid); }; feedRow.append(btn); }
    if (!favs.length) feedRow.append(Object.assign(document.createElement('span'), { className: 'muted', textContent: '背包里没有它最喜欢的食物。' }));
    box.append(img, info, feedRow);
    info.querySelector('#petTameChance').textContent = Math.round(this._tameChance(e) * 100) + '%';
    const tryTame = () => {
      const cur = this.wild.find(x => x.uid === uid); if (!cur) return;
      const ch = this._tameChance(cur);
      if (Math.random() < ch) {
        this.wild = this.wild.filter(x => x.uid !== uid);
        const pet = this.adopt(cur.breed, 'wild');
        if (pet) { this.toast(`收服成功！${pet.name}加入了你的小岛。图鉴解锁。`); SFX.open(); this.persist(); }
      } else { this.wild = this.wild.filter(x => x.uid !== uid); this.toast(`可惜没成功，${b.name}跑掉了……`); SFX.no(); }
      ui.closeModal();
    };
    ui.openModal(title, box, [
      { label: e.boost > 0 ? `尝试收服（${Math.round(this._tameChance(e) * 100)}%）` : '尝试收服', pri: 1, fn: tryTame },
      { label: '先放它走', fn: () => { this.wild = this.wild.filter(x => x.uid !== uid); ui.closeModal(); } },
    ]);
  }

  askStray() {
    const s = this.stray; if (!s) return this.g.ui.closeModal();
    const b = BREEDS[s.breed], ui = this.g.ui, box = document.createElement('div');
    const img = document.createElement('img'); img.src = A.spriteURL(s.breed, null, 0, 3); img.alt = b.name; img.className = 'pet-pic';
    const info = document.createElement('div'); info.className = 'pet-modal-info';
    info.innerHTML = `<p>一只流浪的${b.name}在你家门口探头探脑，身上沾了点灰，眼睛却亮亮的。</p><p class="muted">${b.desc}</p><p>收留后它就成为你的宠物，并解锁图鉴。要留下它吗？</p>`;
    box.append(img, info);
    ui.openModal(`门口的流浪${b.name}`, box, [
      { label: '收留它', pri: 1, fn: () => { const pet = this.adopt(s.breed, 'stray'); this.stray = null; this.timers.stray = 95 + Math.random() * 50; if (pet) { this.toast(`你收留了${pet.name}！以后这里就是它的家了。`); SFX.open(); this.persist(); } ui.closeModal(); } },
      { label: '暂时不收留', fn: () => { this.stray = null; this.timers.stray = 70 + Math.random() * 40; this.toast('它垂下头，慢慢走远了。'); ui.closeModal(); } },
    ]);
  }

  // ------------------------------------------------------------ 装扮 / 宠物窝
  buyOutfit(id) {
    const o = OUTFITS[id]; if (!o || !(o.buy > 0)) return;
    if ((this.g.inv.coin || 0) < o.buy) return this.toast(`贝壳币不够，还差 ${o.buy - (this.g.inv.coin || 0)}。`);
    this.g.inv.coin -= o.buy; this.g.dirtyHud = true; this.state.wardrobe[id] = (this.state.wardrobe[id] || 0) + 1;
    this.toast(`买下了「${o.name}」，已经放进宠物衣柜。`); SFX.coin(); this.persist();
  }

  _hasCost(cost) { return Object.entries(cost || {}).every(([k, n]) => (this.g.inv[k] || 0) >= n); }

  craftOutfit(id) {
    const o = OUTFITS[id]; if (!o || !o.craft) return;
    if (!this._hasCost(o.craft)) return this.toast('材料不够。');
    this.g.pay(o.craft); this.g.dirtyHud = true; this.state.wardrobe[id] = (this.state.wardrobe[id] || 0) + 1;
    this.toast(`做好了一件「${o.name}」，已经放进宠物衣柜。`); SFX.coin(); this.persist();
  }

  buyBed(id) {
    const b = BEDS[id]; if (!b || !(b.buy > 0)) return;
    if ((this.g.inv.coin || 0) < b.buy) return this.toast('贝壳币不够。');
    this.g.inv.coin -= b.buy; this.g.dirtyHud = true; this.state.beds[id] = (this.state.beds[id] || 0) + 1;
    this.toast(`买下了「${b.name}」，可以在宠物窝页给宠物选择。`); SFX.coin(); this.persist();
  }

  craftBed(id) {
    const b = BEDS[id]; if (!b || !b.craft) return;
    if (!this._hasCost(b.craft)) return this.toast('材料不够。');
    this.g.pay(b.craft); this.g.dirtyHud = true; this.state.beds[id] = (this.state.beds[id] || 0) + 1;
    this.toast(`做好了「${b.name}」，可以在宠物窝页给宠物选择。`); SFX.coin(); this.persist();
  }

  equip(petId, slot, outfitId) {
    const p = this.pet(petId); if (!p) return;
    if (!outfitId) { delete p.outfit[slot]; this.persist(); return; }
    const o = OUTFITS[outfitId], b = this.breedOf(p); if (!o || o.slot !== slot || !outfitAllowed(o, b.species) || !(this.state.wardrobe[outfitId] > 0)) return this.toast('这件装扮不能给这只宠物穿戴。');
    p.outfit[slot] = outfitId; this.speak(p, 'dressed', { item: o.name }, true); this.persist();
  }

  setBed(petId, bedId) {
    const p = this.pet(petId); if (!p) return;
    if (bedId && !(this.state.beds[bedId] > 0)) return this.toast('还没有这个宠物窝。');
    p.bed = bedId || null; this.persist();
  }

  // ------------------------------------------------------------ 效果（供核心几个地方调用）
  activeEffect() {
    const p = this.activePet(); if (!p || p.health <= 0) return null;
    const b = this.breedOf(p); return b?.effect || null;
  }

  speedMul() {
    const e = this.activeEffect(); if (!e || e.type !== 'speed') return 1;
    const p = this.activePet(), b = this.breedOf(p);
    // 好感/健康不影响数值，健康归零已经停止加成；这里只做简单加法
    return 1 + (e.value || 0);
  }

  bonusGather(itemId, n) {
    this.onGather(itemId);
    const e = this.activeEffect(); if (!e || e.type !== 'gather' || !e.items.includes(itemId)) return n;
    return n + (Math.random() < e.chance ? 1 : 0);
  }

  // ------------------------------------------------------------ 联机
  syncNow(force = false) {
    const net = this.g.net; if (!net || !net.ws || net.ws.readyState !== 1) return;
    const s = JSON.stringify(this.save());
    if (!force && s === this._lastSent) { this._dirty = false; return; }
    this._lastSent = s; this._dirty = false;
    net.send({ t: 'petState', state: JSON.parse(s) });
  }

  onNetReady(w) {
    const pets = w?.pets;
    if (pets && pets.mine) this.state = M.normalizeAccount(pets.mine);
    for (const o of pets?.others || []) this._setRemote(o.name, o.pub, o.pos);
    this._dirty = true; this.syncNow(true);
  }

  onNet(m) {
    if (!m) return;
    if (m.t === 'petState') { if (m.name && m.name !== this.g.me) this._setRemote(m.name, m.pub, null); }
    else if (m.t === 'petPos') { const r = this.remote.get(m.name); if (r && m.pos) this._setRemote(m.name, r.pub, m.pos); }
  }

  _setRemote(name, pub, pos) {
    if (!pub || !pub.id) { this.remote.delete(name); return; }
    let r = this.remote.get(name);
    if (!r) { r = { name, x: 0, y: 0, tx: 0, ty: 0, d: 0, anim: 0, mv: 0, has: false, pub: null, posId: null }; this.remote.set(name, r); }
    const changed = r.pub?.id !== pub.id; r.pub = pub;
    if (changed) { r.has = false; r.posId = null; }
    if (pos && pos.id === pub.id) {
      r.tx = pos.x; r.ty = pos.y; r.d = pos.d | 0; r.mv = pos.m || 0; r.posId = pos.id;
      if (!r.has) { r.x = pos.x; r.y = pos.y; r.has = true; }
    } else if (!r.has) {
      const o = this.g.others?.get(name); if (o && o.online) { r.x = o.x - 12; r.y = o.y; r.tx = r.x; r.ty = r.y; r.has = true; }
    }
  }

  updateRemote(dt) {
    for (const r of [...this.remote.values()]) {
      const o = this.g.others?.get(r.name);
      if (!o || !o.online) { this.remote.delete(r.name); continue; }
      if (!r.has) continue;
      const k = 1 - Math.exp(-dt * 12), x0 = r.x, y0 = r.y;
      r.x += (r.tx - r.x) * k; r.y += (r.ty - r.y) * k;
      const moved = Math.hypot(r.x - x0, r.y - y0);
      if (r.mv && moved > dt*2) advanceStride(r,r.pub.breed,moved,dt); else r.mv = 0;
    }
  }

  _sendPos(dt) {
    const net = this.g.net; if (!net || !net.ws || net.ws.readyState !== 1) return;
    if ((this.timers.pos -= dt) > 0) return; this.timers.pos = .15;
    const p = this.activePet(); if (!p) { this._posLast = ''; return; }
    const r = this.rt.get(p.id); if (!r) return;
    const pos = { id: p.id, x: Math.round(r.x * 10) / 10, y: Math.round(r.y * 10) / 10, d: r.d | 0, m: r.mv > 1 ? 1 : 0 };
    const key = JSON.stringify(pos); if (key === this._posLast && (this._idlePos = (this._idlePos || 0) + dt) < 1.2) return;
    this._idlePos = 0; this._posLast = key; net.send({ t: 'petPos', pos });
  }

  // ------------------------------------------------------------ 渲染钩子
  drawWorld(R, E) {
    const b = R.b, t = this.g.T0, now = R.g.T0;
    const add = (x, y, breed, dir, anim, outfit, opts = {}) => {
      const sprite = A.spriteFor(breed, dir & 3, anim, outfit || null); if (!sprite) return;
      const bob = opts.bob ? Math.round(Math.sin(now * 3 + (opts.phase || 0)) * 1) : 0;
      const sx = Math.round(x - R.cx), sy = Math.round(y - R.cy);
      if (sx < -40 || sx > R.bw + 40 || sy < -50 || sy > R.bh + 30) return;
      b.drawImage(R.art.sh.s, sx - 5, sy - 3, 10, 4);
      E.push({ y: y, f: () => { b.drawImage(sprite, sx - 16, sy - 29 + bob); } });
    };
    for (const pet of this.state.list) {
      const r = this.rt.get(pet.id); if (!r) continue;
      const moving = r.mv > 1, frame = moving ? A.motionFrame(pet.breed,r.anim) : 0;
      add(r.x, r.y, pet.breed, r.d, frame, pet.outfit, { bob: !A.hasStride(pet.breed) && pet.id === this.state.active && !moving, phase: this.state.list.indexOf(pet) * 1.7 });
    }
    for (const e of this.wild) add(e.x, e.y, e.breed, e.d, 0, null, { bob: true });
    if (this.stray) add(this.stray.x, this.stray.y, this.stray.breed, this.stray.d, 0, null, { bob: true, phase: 3 });
    for (const r of this.remote.values()) if (r.has && r.pub) {
      const frame = r.mv ? A.motionFrame(r.pub.breed,r.anim) : 0;
      add(r.x, r.y, r.pub.breed, r.d, frame, r.pub.outfit, { bob: !A.hasStride(r.pub.breed), phase: 2 });
    }
  }

  bubbles(add, t) {
    const showNames = this.g.r?.showNames;
    for (const pet of this.state.list) {
      const r = this.rt.get(pet.id); if (!r) continue;
      if (r.say && r.say.until > t) add('petvoice' + pet.id, r.say.text, r.x, r.y - 30, 'bub');
      else if (M.isWeak(pet) && pet.id === this.state.active) add('petw' + pet.id, '需要照顾…', r.x, r.y - 30, 'bub');
      else if (showNames && pet.id === this.state.active) add('pet' + pet.id, pet.name, r.x, r.y - 30, 'tag');
    }
    for (const e of this.wild) if (Math.hypot(e.x - this.g.p.x, e.y - this.g.p.y) < 150) { const b = BREEDS[e.breed]; add('wild' + e.uid, `野生的${b.name}`, e.x, e.y - 30, 'tag'); }
    if (this.stray) add('stray', `流浪的${BREEDS[this.stray.breed].name}`, this.stray.x, this.stray.y - 30, 'tag');
    if (showNames) for (const r of this.remote.values()) if (r.has && r.pub) add('rpet' + r.name, r.pub.name, r.x, r.y - 30, 'tag');
  }
}
