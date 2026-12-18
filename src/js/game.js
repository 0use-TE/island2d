// 游戏核心：状态、移动、碰撞、面前那一格是什么、存档
import { syncSlots, swapSlots, COLS, ROWS } from './slots.js';
import { TILE, clamp, hash, SFX, audio, setVol } from './util.js';
import { S, onSet, reset as resetSettings, settingsView } from './settings.js';
import { creatorView, randomLook } from './creator.js';
import { MW, MH, T, DEFS, NPC_ON } from './world.js';
import { CROPS, ROOFS } from './art.js';
import { charSheet } from './farmer.js';
import { actions } from './actions.js';
import { ITEMS } from './ui.js';
import { Renderer } from './render.js';
import { Ambience } from './ambience.js';
import { Bus } from './core/events.js';
import { isOn, getMode } from './core/features.js';
import { readModSave, writeModSave } from './core/save.js';

export const DX = [0, -1, 1, 0], DY = [1, 0, 0, -1];      // 方向：0 下 1 左 2 右 3 上
export const NPC_NAMES = ['小满', '阿禾', '豆豆', '糯米', '阿树', '栗子', '小葵', '团子', '阿岚', '青青', '果果', '阿麦', '小舟', '柚子', '南南', '阿竹', '米粒', '阿桃'];
export const LOOKS = { shirt: ['#3d6fa8', '#a8473a', '#3f7a54', '#c9a24a', '#7a4f9e', '#e0d8c8', '#2c2c30', '#d0708a', '#4aa0a0'], hair: ['#3a2617', '#1a1a1a', '#8a5a2a', '#d8b070', '#b84a2a', '#e8e0d0'], skin: ['#f0c8a8', '#e0b090', '#c08a62', '#8a5a3a'], pants: ['#4a4438', '#3a4a6a', '#5a4a3a', '#6a5a4a'] };
const WET = 90000;

export class Game {
  constructor({ world, ui, save, look, canvas }) {
    this.events = new Bus();   // 模块之间的事件（见 core/events.js）
    this.interactables = []; this.drawHooks = []; this.blockers = [];
    this.updates = []; this.guards = []; this.itemNotes = []; this.poseDraw = {}; this.swimOk = null;   // 模块：每帧要做的事、能拦下动作的规则、特殊姿势的画法、哪些水能下（见 addUpdate / addGuard）   // 模块登记的「按 E 能做什么」和「画在地图上的东西」（见 addInteractable / addDraw）
    this.modSaves = { ...(save?.mods || {}) };      // 各模块自己的存档格子（见 modData / setModData）
    this.taken = new Map(Object.entries(save?.taken || {}));   // 全岛只有一份、已经被人拿走的东西：key → 谁（见 take）
    this.W = world; this.ui = ui; ui.decorate = (w, t) => this.decoratePanel(w, t); this.me = '我'; this.net = null; this.others = new Map(); this.unread = 0;
    this.look = Object.assign({ shirt: '#a8473a', hair: '#3a2617', skin: '#f0c8a8', pants: '#4a4438', hs: 0 }, look || save?.look || {});
    this.sheet = charSheet(this.look);
    this.inv = save?.inv ? { ...save.inv } : {};     // 无人岛开局：背包是空的，东西都从残骸里翻
    this.slots = syncSlots(save?.slots, this.inv); this.row = 0;   // 每样东西放在哪一格（见 slots.js）；row：快捷栏现在显示第几行
    this.clock = save?.clock ?? 420;
    this.ts = new Map(); for (const [k, v] of Object.entries(save?.tiles || {})) if (v) this.ts.set(+k, v);
    this.structs = []; this.occ = new Int32Array(MW * MH); this.floor = new Map(); this.sheets = new Map();
    world.fixed.forEach((f, n) => this.addStruct(f.k, f.x, f.y, { id: 'f' + n, fixed: true, v: f.v, i: f.i }));
    for (const s of save?.structs || []) if (DEFS[s.k] && !DEFS[s.k].fixed) this.addStruct(s.k, s.x, s.y, s);
    this.chests = save?.chests || [];
    const bh = world.boatHome; this.boat = { x: bh.x, y: bh.y, d: 2, on: false, by: null, hidden: true };   // 无人岛开局没有船：等「小船」切片做修船，修好再把 hidden 去掉
    if (save?.boat && Number.isFinite(save.boat.x)) Object.assign(this.boat, { x: save.boat.x, y: save.boat.y, d: save.boat.d | 0 });
    this.p = { x: world.spawn.x, y: world.spawn.y, d: 0, fx: 0, fy: 1, mv: 0, anim: 0, act: null, sit: null, run: false };
    const pl = save?.player;
    if (pl && Number.isFinite(pl.x)) {
      if (pl.boat) { this.boat.x = pl.x; this.boat.y = pl.y; this.boat.on = true; this.p.x = pl.x; this.p.y = pl.y; }
      else if (this.free(pl.x, pl.y)) { this.p.x = pl.x; this.p.y = pl.y; }
      this.face(DX[pl.d | 0], DY[pl.d | 0]);
    }
    this.npcGift = save?.ng || {};
    this.sel = null; this.hintShown = ''; this.hintNext = ''; this.hintT = 0;
    this.seedSel = Object.keys(CROPS).map(k => CROPS[k].seed).find(k => this.inv[k] > 0) || 'radishseed';
    this.held = new Set(); this.T0 = 0; this.fx = []; this.falls = []; this.shake = new Map(); this.target = null; this.build = null; this.mouse = null; this.goal = null;
    this.fishing = null; this.say = { text: '', t: 0 }; this.rainK = 0; this.rain = false; this._t = {}; this.dirtyHud = true; this.npcs = [];
    this.r = new Renderer(this, canvas);
    this.amb = new Ambience();
    this.r.onZoom = z => { if (S.zoom !== z) { S.zoom = z; try { localStorage.setItem('island-settings', JSON.stringify(S)); } catch (e) { } } };
    onSet((s, k) => this.applySettings(s, k));
    document.addEventListener('fullscreenchange', () => { S.fullscreen = !!document.fullscreenElement; });
    this.bindInput();
    this.ui.icons = this.r.iconUrls;
    this.ui.hud(this.inv, this.sel, this.slots, this.row);
    document.getElementById('bMenu').onclick = () => { audio(); this.openMenu(); };
    document.getElementById('bbDone').onclick = () => this.stopBuild();
    this.ui.slotDrag(document.getElementById('inv'), (a, b) => this.moveSlot(a, b), i => { if (i === 'row') return this.nextRow(); const k = this.slots[i]; if (k) this.select(k); });
    addEventListener('visibilitychange', () => { if (document.hidden) this.save(); });
    addEventListener('beforeunload', () => this.save());
    if (!save && !window.ISLAND_NET) setTimeout(() => this.openHelp(true), 600);
  }

  start() {
    let last = performance.now();
    const loop = now => {
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      try { this.update(dt); this.r.draw(dt); } catch (e) { console.error(e); }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  // ------------------------------------------------------------ 每一帧
  update(dt) {
    this.T0 += dt;
    if (this.net) this.netUpdate(dt); else this.clock = (this.clock + dt) % 1440;
    this.pets?.update(dt);
    this.updatePlayer(dt);
    for (const f of this.updates) try { f(dt); } catch (e) { console.error('模块每帧出错', e); }
    this.updateFishing(dt);
    this.npcs = this.calcNpcs();
    if (this.build) this.updateBuild(); else this.target = this.p.pose ? null : this.findTarget();   // 躺着、游泳时不能和东西互动
    const t = this.target;
    // 提示条不跟着每一步闪：走路时只提示人、房子、船这类「东西」；换内容要先稳定 0.2 秒
    const moving = this.p.mv > 0, steady = t && /^(npc|friend|struct|boat|land)$/.test(t.kind);
    const want = this.build ? '' : this.fishing ? (this.fishing.phase === 'bite' ? '快按 E 收线！' : '等鱼上钩……') : t && t.label && (!moving || steady) ? t.label : '';
    if (want !== this.hintNext) { this.hintNext = want; this.hintT = this.T0; }
    if (this.hintShown !== this.hintNext && (this.fishing || this.T0 - this.hintT > (this.hintNext ? .2 : .35))) { this.hintShown = this.hintNext; this.hintObj = null; }
    // 能做的事：在物体头上画一个 E 键（render.keycap），底部提示条不写字；做不了的（缺工具之类）还是写在底部
    const obj = !this.build && !this.fishing && t && !t.none && t.label === this.hintShown ? t : null;
    if (obj !== this.hintObj || this.hintObjLabel !== this.hintShown) { this.hintObj = obj; this.hintObjLabel = this.hintShown; this.ui.hint(this.hintShown, !!obj || !this.fishing); }
    for (const f of this.fx) { f.t += dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vz -= (f.g ?? 220) * dt; f.z += f.vz * dt; if (f.z < 0) { f.z = 0; f.vz *= -.35; f.vx *= .6; f.vy *= .6; } }
    this.fx = this.fx.filter(f => f.t < f.life);
    for (const f of this.falls) f.t += dt; this.falls = this.falls.filter(f => f.t < 1);
    if (this.say.t > 0) this.say.t -= dt;
    if (this.every('wx', 1)) this.weather();
    if (this.every('save', 12)) this.save();
    if (this.every('req', 2)) this.reqPending = this.reqLeft();
    if (this.every('sprk', 8)) this.sprinklers();
    if (this.every('ui', .5)) { const h = this.clock; this.ui.clock(h, this.where(), this.rain); }
    if (this.dirtyHud) { this.dirtyHud = false; this.slots = syncSlots(this.slots, this.inv); this.ui.hud(this.inv, this.sel, this.slots, this.row); if (this.bagOpen) this.drawBag(); }
    const night = this.night();
    this.amb.update(dt, { night, rain: this.rainK, sea: this.nearSea() });
  }
  every(k, s) { const now = this.T0; if ((this._t[k] ?? -1e9) + s <= now) { this._t[k] = now; return true; } return false; }
  night() { const h = this.clock / 60; return h < 5 || h >= 19.5 ? 1 : h < 6.5 ? (6.5 - h) / 1.5 : h > 18 ? (h - 18) / 1.5 : 0; }
  where() { const p = this.p; if (this.boat.on) return '海上'; return Math.hypot(p.x / TILE - this.W.islet.x, p.y / TILE - this.W.islet.y) < 14 ? '遗迹岛' : '家园岛'; }
  nearSea() { const tx = Math.floor(this.p.x / TILE), ty = Math.floor(this.p.y / TILE); let n = 0; for (let j = -6; j <= 6; j += 3) for (let i = -6; i <= 6; i += 3) if (this.W.sea(tx + i, ty + j)) n++; return n / 25; }
  weather() {
    const slot = Math.floor(Date.now() / 300000), was = this.rain;
    this.rain = hash(slot, 7, this.W.seed) < .2;
    if (this.rain && !was && this.T0 > 3) this.ui.toast('下雨了，庄稼会自己喝饱水');
    if (this.rain && !this.net && this.every('rainwater', 20)) for (const [i, s] of this.ts) if (s.k === 'soil' && s.c && !(s.w > Date.now() + WET * .5)) this.waterTile(i, true);
    this.rainK += ((this.rain ? 1 : 0) - this.rainK) * .25;
  }

  // ------------------------------------------------------------ 输入
  bindInput() {
    const cv = this.r.cv;
    addEventListener('keydown', e => {
      if (e.target.closest && e.target.closest('input,textarea,select')) return;
      audio();
      const c = e.code;
      if (this.ui.modalOpen) {
        if (c === 'Escape' || (c === 'KeyI' && this.tabCur && !e.repeat)) { this.ui.closeModal(); this.ui.closeBuild(); }
        else if ((c === 'KeyQ' || c === 'KeyE') && this.tabCur && !e.repeat && !e.target.closest?.('input,textarea')) this.stepTab(c === 'KeyQ' ? -1 : 1);
        else if (c === 'Tab' && this.bagOpen) { e.preventDefault(); this.nextRow(); }
        else if (this.tabCur && !e.repeat) { const t = this.tabList().find(t => 'Key' + t[2] === c); if (t && t[0] !== this.tabCur) { SFX.pop(); t[3](); } }   // 面板里按别的分页的键直接跳过去
        return;
      }
      if (this.net && !e.repeat && (c === 'Enter' || c === 'KeyT') && !this.fishing) { e.preventDefault(); return this.openChat(); }
      this.held.add(c);
      if (c === 'KeyE' || c === 'Space' || c === 'Enter') { e.preventDefault(); this.primary(); }
      else if (c === 'KeyB' && !e.repeat) { if (this.build) this.stopBuild(); else this.openBuild(); }
      else if (c === 'Escape') { if (this.build) this.stopBuild(); else if (this.fishing) this.stopFishing(); else this.openMenu(); }
      else if (c === 'KeyI' && !e.repeat) this.openBag();
      else if (c === 'KeyC' && !e.repeat) this.openDex();
      else if (c === 'KeyP' && !e.repeat) this.pets?.openPanel();
      else if (c === 'KeyQ' && !e.repeat) this.cycleSeed();
      else if (/^Digit[0-9]$/.test(c) && !e.repeat) { const k = this.slots[this.row * COLS + (+c[5] + 9) % 10]; if (k) this.select(k, true); else if (this.sel) { this.sel = null; this.dirtyHud = true; } }
      else if (c === 'Tab' && !e.repeat) { e.preventDefault(); this.nextRow(); }
      else if (c === 'KeyK' && !e.repeat) this.openCraft();
      else if ((c === 'Equal' || c === 'NumpadAdd') && !e.repeat) this.r.zoom(1);
      else if ((c === 'Minus' || c === 'NumpadSubtract') && !e.repeat) this.r.zoom(-1);
      else if (c === 'KeyR' && this.build) this.build.flip = !this.build.flip;
      if (c.startsWith('Arrow')) e.preventDefault();
    });
    addEventListener('keyup', e => this.held.delete(e.code));
    addEventListener('blur', () => this.held.clear());
    cv.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; this.setMouse(e); const h = this.modAt(this.mouse.tx, this.mouse.ty); cv.style.cursor = h && this.mouseNear(h) ? 'pointer' : ''; });
    cv.addEventListener('pointerleave', () => { this.mouse = null; });
    cv.addEventListener('pointerdown', e => {
      audio(); if (this.ui.modalOpen) return;
      this.setMouse(e); const m = this.mouse;
      if (e.button === 2) return;
      if (this.build) { if (this.build.demolish) this.demolishAt(m.tx, m.ty); else this.placeBuild(); return; }
      if (this.fishing) return this.primary();
      // 点到模块的东西（残骸之类，图比格子高）：点在图上半截也算那一格
      const hit = this.modAt(m.tx, m.ty); if (hit) { m.tx = hit[0]; m.ty = hit[1]; }
      // 只有点在角色身边一格内才有用：转向那一格，然后做事
      const p = this.p, dx = m.tx - Math.floor(p.x / TILE), dy = m.ty - Math.floor((p.y - 3) / TILE);
      if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1 && (dx || dy) && !p.act && !p.sit) {
        this.face(Math.sign(dx), Math.sign(dy)); this.clickTile = [m.tx, m.ty]; this.target = this.findTarget(); this.clickTile = null; this.primary();
      }
      if (e.pointerType !== 'mouse') this.mouse = null;
    });
    cv.addEventListener('contextmenu', e => e.preventDefault());
    document.getElementById('act').addEventListener('pointerdown', e => { e.preventDefault(); audio(); this.primary(); });
  }
  openMenu() {
    const box = document.createElement('div'); box.className = 'menu';
    const item = (label, key, fn) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = '<span></span>' + (key ? `<kbd>${key}</kbd>` : ''); b.firstChild.textContent = label; b.onclick = fn; box.append(b); };
    item(this.tabList().length > 1 ? '背包 · ' + this.tabList().slice(1).map(t => t[1]).join(' · ') : '背包', 'I', () => this.openBag());   // 游戏里的东西都在一个面板里
    if (this.net) item(this.unread ? `信件（${this.unread} 封新信）` : '信件', '', () => this.openNetMail());   // 岛上没有信箱，信从菜单看
    item('设置', '', () => this.openSettings());
    if (this.net) item('回到岛屿列表', '', () => { this.ui.closeModal(); this.leaveIsland(); });
    if (getMode() === 'sandbox') {      // 开发用：只在训练场里有，正式游戏不显示
      item('玩法说明', '', () => this.openHelp());
      item('重看开场', '', () => { this.ui.closeModal(); import('./intro.js').then(m => m.playIntro(this.look)); });
      item('改外观', '', () => this.openLook());
    }
    this.ui.openModal('菜单', box, [{ label: '回到游戏', pri: 1, fn: () => this.ui.closeModal() }]);
  }
  openLook() {
    const look = Object.assign({}, this.look);
    this.ui.openModal('外观', creatorView(look), [
      { label: '取消', fn: () => this.openMenu() },
      { label: '就这样', pri: 1, fn: () => {
        this.look = look; this.sheet = charSheet(look); this.save?.();
        if (this.net) { this.net.send({ t: 'look', look }); try { const c = JSON.parse(localStorage.getItem('our-island-net') || '{}'); c.look = look; localStorage.setItem('our-island-net', JSON.stringify(c)); } catch (e) { } }
        this.ui.closeModal(); this.ui.toast('换好了');
      } }]);
  }
  openSettings(tab = 'sound') {
    this.ui.openModal('设置', settingsView(tab, t => this.openSettings(t)), [
      { label: '恢复默认', fn: () => { resetSettings(); this.openSettings(tab); } },
      { label: '返回', fn: () => this.openMenu() },
      { label: '回到游戏', pri: 1, fn: () => this.ui.closeModal() }]);
  }
  applySettings(s, k) {
    for (const b of ['master', 'music', 'sfx', 'amb']) setVol(b, s[b] / 100);
    this.r.showNames = s.names; this.r.weatherFx = s.weather; this.ui.uiSize = s.ui; this.ui.fit();
    if (k === 'zoom' || !k) { this.r.zb = s.zoom; this.r.resize(); }
  }
  // ------------------------------------------------------------ 游戏面板：背包、制作、建造、宠物、图鉴放在一个面板里，顶上一排分页（Q / E 左右切换）
  tabList() {
    return [['bag', '背包', 'I', () => this.openBag(), '背包'],
      isOn('crafting') && ['craft', '制作', 'K', () => this.openCraft(), '制作'],
      isOn('building') && ['build', '建造', 'B', () => this.openBuild(), '建造'],
      this.pets && ['pets', '宠物', 'P', () => this.pets.openPanel(), '宠物小窝'],
      ['dex', '图鉴', 'C', () => this.openDex(), '图鉴']].filter(Boolean);
  }
  decoratePanel(where, title) {
    document.querySelectorAll('.ptabs').forEach(e => e.remove());
    document.querySelectorAll('.sheet.tabbed').forEach(e => e.classList.remove('tabbed'));
    const list = this.tabList(), cur = list.find(t => t[4] === title); this.tabCur = cur ? cur[0] : null;
    if (!cur) return;
    const sheet = document.querySelector(`#${where} .sheet`), nav = document.createElement('nav'); nav.className = 'ptabs';
    for (const [id, label, key, open] of list) {
      const b = document.createElement('button'); b.type = 'button'; b.className = id === cur[0] ? 'on' : '';
      b.innerHTML = '<span></span><kbd></kbd>'; b.firstChild.textContent = label; b.lastChild.textContent = key;
      b.onclick = () => { if (id !== this.tabCur) { SFX.pop(); open(); } }; nav.append(b);
    }
    sheet.classList.add('tabbed'); sheet.prepend(nav);
  }
  stepTab(d) {
    const list = this.tabList(), i = list.findIndex(t => t[0] === this.tabCur); if (i < 0) return false;
    SFX.pop(); list[(i + d + list.length) % list.length][3](); return true;
  }
  // ------------------------------------------------------------ 背包：3 行 × 10 格，拖动交换；亮框那一行就是快捷栏
  openBag() {
    const box = document.createElement('div'); box.className = 'bagwrap';
    this.bagBox = box; this.bagOpen = true; this.drawBag();
    this.ui.openModal('背包', box, [{ label: '关闭', pri: 1, fn: () => this.ui.closeModal() }], () => { this.bagOpen = false; this.bagBox = null; });
  }
  drawBag() {
    const box = this.bagBox; if (!box) return;
    box.textContent = '';
    const grid = document.createElement('div'); grid.className = 'bag';
    for (let r = 0; r < ROWS; r++) {
      const row = document.createElement('div'); row.className = 'bagrow' + (r === this.row ? ' cur' : ''); row.dataset.row = r;
      for (let c = 0; c < COLS; c++) { const i = r * COLS + c, k = this.slots[i]; row.append(this.ui.slotEl(k, k ? this.inv[k] : 0, this.sel, i, r === this.row ? (c + 1) % 10 : null)); }
      grid.append(row);
    }
    // 右边：选中的东西的详情卡
    const info = document.createElement('div'); info.className = 'baginfo';
    const k = this.sel, it = k && ITEMS[k];
    if (it && this.inv[k] > 0) {
      const pic = document.createElement('div'); pic.className = 'bigico'; const im = document.createElement('img'); im.src = this.ui.icons[k] || ''; im.alt = ''; pic.append(im);
      const h = document.createElement('h3'); h.textContent = it.n;
      const tag = document.createElement('p'); tag.className = 'cnt'; tag.textContent = it.tool ? '工具' : `有 ${this.inv[k]} 个`;
      info.append(pic, h, tag);
      if (it.d) { const d = document.createElement('p'); d.textContent = it.d; info.append(d); }
      for (const f of this.itemNotes) { const t = f(k); if (t) { const d = document.createElement('p'); d.className = 'note'; d.textContent = t; info.append(d); } }
      if (it.p) { const d = document.createElement('p'); d.className = 'price'; d.textContent = `卖 ${it.p} 贝壳币`; info.append(d); }
    } else { const d = document.createElement('p'); d.className = 'empty'; d.textContent = '点一格看看是什么。按住拖到别的格子可以换位置；亮着的那一行就是快捷栏，Tab 换一行。'; info.append(d); }
    const left = document.createElement('div'); left.className = 'bagl'; left.append(grid);
    box.append(left, info);
    this.ui.slotDrag(grid, (a, b) => this.moveSlot(a, b), i => { const k = this.slots[i]; if (k) this.select(k, true); });
    grid.querySelectorAll('.bagrow').forEach(el => el.addEventListener('dblclick', () => { this.row = +el.dataset.row; this.dirtyHud = true; }));
  }
  moveSlot(a, b) { this.slots = swapSlots(this.slots, a, b); this.dirtyHud = true; SFX.pop(); this.save(); }
  nextRow() { this.row = (this.row + 1) % ROWS; const k = this.slots[this.row * COLS]; this.dirtyHud = true; SFX.pop(); }
  setMouse(e) { const r = this.r.toWorld(e.clientX, e.clientY); this.mouse = { wx: r.x, wy: r.y, tx: Math.floor(r.x / TILE), ty: Math.floor(r.y / TILE) }; }
  modAt(tx, ty) {      // 这一格（或下面一格）有没有模块能交互的东西：返回那一格
    for (const [x, y] of [[tx, ty], [tx, ty + 1]]) for (const h of this.interactables) if (h.find(x, y, x * TILE + 8, y * TILE + 8, true)) return [x, y];
    return null;
  }
  mouseNear(at) {
    const m = this.mouse; if (!m) return false;
    const px = this.p.x, py = this.p.y - 6, cx = (at ? at[0] : m.tx) * TILE + 8, cy = (at ? at[1] : m.ty) * TILE + 8;
    return Math.abs(cx - px) < TILE * 1.6 && Math.abs(cy - py) < TILE * 1.6;
  }
  // 选中物品栏里的一格：工具拿在手上，种子就是要种的；再点一次放下
  select(k, keep) { this.sel = this.sel === k && !keep ? null : k; if (/seed$/.test(k)) this.seedSel = k; this.dirtyHud = true; this.target = null; SFX.pop(); }
  get tool() { return this.sel && ITEMS[this.sel]?.tool && this.inv[this.sel] > 0 ? this.sel : 'hand'; }
  cycleSeed() {
    const seeds = Object.values(CROPS).map(c => c.seed).filter(k => this.inv[k] > 0); if (!seeds.length) return this.ui.toast('没有种子了，去杂货铺买一些');
    this.seedSel = seeds[(seeds.indexOf(this.seedSel) + 1) % seeds.length]; this.sel = this.seedSel; this.dirtyHud = true; SFX.pop();
  }

  // ------------------------------------------------------------ 走路、坐船
  updatePlayer(dt) {
    const p = this.p;
    if (p.pose === 'lie') { p.mv = 0; return; }     // 躺着（刚漂上岸昏迷着）：不能走，模块负责让人起来
    if (p.act) {
      p.act.t += dt;
      if (!p.act.fired && p.act.t >= p.act.dur * (p.act.at ?? .5)) { p.act.fired = true; p.act.fn?.(); }
      if (p.act.t >= p.act.dur) p.act = null;
      p.mv = 0; return;
    }
    if (this.ui.modalOpen || this.chatOpen) { p.mv = 0; return; }
    const H = this.held; let ix = 0, iy = 0;
    if (H.has('KeyA') || H.has('ArrowLeft')) ix--; if (H.has('KeyD') || H.has('ArrowRight')) ix++;
    if (H.has('KeyW') || H.has('ArrowUp')) iy--; if (H.has('KeyS') || H.has('ArrowDown')) iy++;
    ix += this.ui.joy.x; iy += this.ui.joy.y;
    if (ix || iy) this.goal = null;
    else if (this.goal) { const dx = this.goal.x - p.x, dy = this.goal.y - p.y, d = Math.hypot(dx, dy); if (d < 3) this.goal = null; else { ix = dx / d; iy = dy / d; } }
    const len = Math.hypot(ix, iy);
    p.run = ((H.has('ShiftLeft') || H.has('ShiftRight')) !== !!S.autorun) || Math.hypot(this.ui.joy.x, this.ui.joy.y) > .92;
    if (len > .15) {
      if (p.sit) { const st = p.sit; p.sit = null; p.y = (st.y + st.h) * TILE + 9; if (!this.free(p.x, p.y)) p.y += 8; }
      if (this.fishing) this.stopFishing();
      const sp = (this.boat.on ? 92 : 80) * (p.run ? 1.3 : 1) * (p.speedK ?? 1) * Math.min(1, len) * (this.boat.on ? 1 : (this.pets?.speedMul() ?? 1)), vx = ix / len * sp * dt, vy = iy / len * sp * dt;
      const oct = Math.round(Math.atan2(iy, ix) / (Math.PI / 4)), fx = Math.round(Math.cos(oct * Math.PI / 4)), fy = Math.round(Math.sin(oct * Math.PI / 4));
      // 8 方向。松开斜向的两个键总有先后，短暂变成正方向时先等一下，免得停下来总是朝正方向
      if (p.fx && p.fy && !(fx && fy)) { p.pend = (p.pend || 0) + dt; if (p.pend > .09) this.face(fx, fy); } else { p.pend = 0; this.face(fx, fy); }
      const x0 = p.x, y0 = p.y;
      if (this.boat.on) {
        const b = this.boat;
        b.d = p.d; const stuck = !this.boatFree(b.x, b.y), sea = (x, y) => this.W.sea(Math.floor(x / TILE), Math.floor(y / TILE));   // 卡住时允许往水里挪
        if (this.boatFree(b.x + vx, b.y) || stuck && sea(b.x + vx, b.y)) b.x += vx; if (this.boatFree(b.x, b.y + vy) || stuck && sea(b.x, b.y + vy)) b.y += vy; p.x = b.x; p.y = b.y;
      } else {
        if (this.free(p.x + vx, p.y)) p.x += vx; if (this.free(p.x, p.y + vy)) p.y += vy;
      }
      const moved = Math.hypot(p.x - x0, p.y - y0);
      p.mv = moved / dt; p.anim += moved / 13;
      if (this.goal && moved < sp * dt * .2) { this.goalStuck = (this.goalStuck || 0) + dt; if (this.goalStuck > .25) this.goal = null; } else this.goalStuck = 0;
      if (!this.boat.on && moved > .1 && this.every('step', p.run ? .22 : .28)) SFX.step(this.W.type(Math.floor(p.x / TILE), Math.floor(p.y / TILE)) === T.SAND);
    } else p.mv = 0;
  }
  face(fx, fy) { const p = this.p; p.fx = fx; p.fy = fy; p.d = fx ? (fx < 0 ? 1 : 2) : (fy < 0 ? 3 : 0); }   // 斜向时用侧面的样子
  free(x, y) {
    const x0 = Math.floor((x - 5) / TILE), x1 = Math.floor((x + 5) / TILE), y0 = Math.floor((y - 6) / TILE), y1 = Math.floor((y - 1) / TILE);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (this.blocked(tx, ty)) return false;
    for (const [sx, sy] of [[x - 4, y - 1], [x + 4, y - 1], [x - 4, y - 5], [x + 4, y - 5]]) {   // 脚下画出来是水就不能走（码头除外）
      if (this.W.px(sx, sy) < 2 && this.W.type(Math.floor(sx / TILE), Math.floor(sy / TILE)) !== T.DOCK && !this.swimOk?.(Math.floor(sx / TILE), Math.floor(sy / TILE))) return false;
    }
    return true;
  }
  boatFree(x, y) {
    const x0 = Math.floor((x - 11) / TILE), x1 = Math.floor((x + 11) / TILE), y0 = Math.floor((y - 9) / TILE), y1 = Math.floor((y + 2) / TILE);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (!this.W.sea(tx, ty)) return false;
    const side = this.boat.d === 1 || this.boat.d === 2, rx = side ? 18 : 10, ry = side ? 7 : 16, cy = side ? y - 3 : y - 8;
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; if (this.W.px(x + Math.cos(a) * rx, cy + Math.sin(a) * ry) !== 0) return false; }
    return x > 20 && y > 20 && x < MW * TILE - 20 && y < MH * TILE - 20;
  }
  blocked(tx, ty) {
    if (!this.W.walk(tx, ty)) return !this.swimOk?.(tx, ty);       // 水：游泳模块说能下就能下
    for (const f of this.blockers) if (f(tx, ty)) return true;
    const i = ty * MW + tx; if (this.occ[i]) return true;
    const o = this.obj(i); if (!o) return false;
    if (o.k === 'rock' || o.k === 'bush') return true;
    if (o.k === 'tree') return this.treeInfo(o).stage >= 1;
    return false;
  }

  // ------------------------------------------------------------ 每格的状态（树、石头、花、耕地……）
  st(i) { const v = this.ts.get(i); if (v && v.e && v.e < Date.now()) { this.ts.delete(i); return null; } return v || null; }
  obj(i) {
    const s = this.st(i);
    if (s && s.k) return { k: s.k, s, i };
    const n = this.W.nat.get(i); if (!n) return null;
    if (s && s.s === 'gone') return null;
    return { k: n.k, n, s, i };
  }
  treeInfo(o) {
    const s = o.s || {}, now = Date.now(), v = o.n ? o.n.v : s.v || 'apple';
    let stage = 2; if (!o.n) { const age = now - (s.b || 0); stage = age < 60000 ? 0 : age < 180000 ? 1 : 2; }
    const stump = s.s === 'stump' && s.rg > now;
    const hp = s.hd > now ? s.hp : (v === 'apple' ? 3 : 4);
    const fruitKind = v === 'apple' ? 'apple' : v === 'palm' ? 'coconut' : null;
    const fruit = !!fruitKind && stage === 2 && !stump && !(s.fa > now);
    return { v, stage, stump, hp, fruit, fruitKind };
  }
  setTile(i, v, log) {
    if (v) this.ts.set(i, v); else this.ts.delete(i);
    this.emit({ type: 'tile', i, v: v || null, log });
  }
  emit(op) { if (this.net) this.net.send({ t: 'op', op }); }
  cropInfo(s) {
    const c = CROPS[s.c]; if (!c) return null;
    const now = Date.now(), t = s.t || s.p || now, D = c.grow * 1000;
    const wet = s.w > now, wetOverlap = Math.max(0, Math.min(now, s.w || 0) - t);
    const prog = (s.g || 0) + (now - t) + wetOverlap;
    return { c, stage: prog >= D ? 3 : prog >= D * .6 ? 2 : prog >= D * .25 ? 1 : 0, pct: Math.min(100, Math.floor(prog / D * 100)), wet, prog };
  }
  waterTile(i, quiet) {
    const s = this.st(i); if (!s || s.k !== 'soil') return;
    const now = Date.now(), v = { ...s, w: now + WET };
    if (s.c) { const t = s.t || s.p || now; v.g = (s.g || 0) + (now - t) + Math.max(0, Math.min(now, s.w || 0) - t); v.t = now; }   // 先把到现在为止的生长结算掉
    this.setTile(i, v); if (!quiet) { SFX.water(); this.burst(this.p.x + DX[this.p.d] * 14, this.p.y - 4 + DY[this.p.d] * 12, 'water', 6); }
  }

  // ------------------------------------------------------------ 建筑
  addStruct(k, x, y, o = {}) {
    const d = DEFS[k]; if (!d) return null;
    const s = { k, x, y, w: d.w, h: d.h, id: o.id || Math.random().toString(36).slice(2, 10), by: o.by || null, fixed: !!o.fixed, v: o.v | 0, i: o.i, text: o.text || '', npc: o.npc || null, roof: o.roof || null };
    if (k === 'house') { if (NPC_ON && !s.npc) s.npc = this.newNpc(); if (!s.roof) s.roof = ROOFS[(Math.random() * ROOFS.length) | 0]; }
    this.structs.push(s); this.reindex(); return s;
  }
  removeStruct(s) { this.structs = this.structs.filter(q => q !== s); this.reindex(); }
  reindex() {
    this.occ.fill(0); this.floor.clear();
    this.structs.forEach((s, n) => {
      if (DEFS[s.k].floor) { this.floor.set(s.y * MW + s.x, s); return; }
      for (let y = s.y; y < s.y + s.h; y++) for (let x = s.x; x < s.x + s.w; x++) if (x >= 0 && y >= 0 && x < MW && y < MH) this.occ[y * MW + x] = n + 1;
    });
  }
  structAt(tx, ty) { if (tx < 0 || ty < 0 || tx >= MW || ty >= MH) return null; const n = this.occ[ty * MW + tx]; return n ? this.structs[n - 1] : null; }
  newNpc() {
    const pick = a => a[(Math.random() * a.length) | 0], used = new Set(this.structs.filter(s => s.npc).map(s => s.npc.name));
    const name = NPC_NAMES.find(n => !used.has(n) && Math.random() < .5) || NPC_NAMES.find(n => !used.has(n)) || '新居民';
    return { name, look: randomLook() };
  }
  sheetFor(key, look) { let s = this.sheets.get(key); if (!s) { s = charSheet(look || {}); this.sheets.set(key, s); } return s; }

  // 居民：白天在家门口附近散步（时间 → 位置，两个人看到的一样），晚上回家
  calcNpcs() {
    if (!NPC_ON) return [];
    const out = [], now = Date.now(), h = this.clock / 60, home = h < 6 || h >= 20.5;
    for (const s of this.structs) {
      if (s.k !== 'house' || !s.npc) continue;
      const dx = s.x + 2, dy = s.y + s.h, seed = [...s.id].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7);
      if (home) { out.push({ s, name: s.npc.name, look: s.npc.look, out: false }); continue; }
      const P = 7000, k = Math.floor(now / P), ph = (now % P) / P;
      const spot = n => { for (let a = 0; a < 6; a++) { const x = dx + Math.round((hash(n, a, seed) - .5) * 10), y = dy + 1 + Math.round(hash(n, a + 9, seed) * 5); if (!this.blocked(x, y) && this.W.land(x, y)) return [x * TILE + 8, y * TILE + 12]; } return [dx * TILE + 8, (dy + 1) * TILE + 4]; };
      const a = spot(k - 1), b = spot(k), t = Math.min(1, ph / .45), x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t;
      const mvx = b[0] - a[0], mvy = b[1] - a[1], walking = t < 1 && Math.hypot(mvx, mvy) > 1;
      const d = Math.abs(mvx) > Math.abs(mvy) ? (mvx < 0 ? 1 : 2) : (mvy < 0 ? 3 : 0);
      out.push({ s, name: s.npc.name, look: s.npc.look, out: true, x, y, d: walking ? d : (hash(k, 3, seed) * 4) | 0, mv: walking ? 30 : 0, anim: walking ? now / 160 : 0 });
    }
    return out;
  }

  // ------------------------------------------------------------ 面前那一格
  facing() {
    const p = this.p;
    if (this.clickTile) return this.clickTile;
    return [Math.floor((p.x + p.fx * 13) / TILE), Math.floor((p.y - 6 + p.fy * 13) / TILE)];
  }
  // 先看面前那一格；面前没什么能做的，再看身边一格内模块的东西（残骸之类，不用正对着）
  findTarget() {
    const t = this.faceTarget(); if ((t && !t.none) || this.clickTile || this.boat.on) return t;
    const [tx, ty] = this.facing();
    for (const h of this.interactables) { const r = h.find(tx, ty, tx * TILE + 8, ty * TILE + 8, false); if (r) return { tx, ty, i: ty * MW + tx, kind: 'mod', label: r.label, h, r, none: r.none }; }
    return t;
  }
  faceTarget() {
    const [tx, ty] = this.facing(), i = ty * MW + tx, t = { tx, ty, i }, b = this.boat, now = Date.now();
    const set = (kind, label, x = {}) => Object.assign(t, { kind, label }, x);
    const need = (what, tool) => set('none', `需要${ITEMS[tool].n}`, { none: 1, need: tool });   // 提示只说缺什么，看图就知道要干嘛
    const wx = tx * TILE + 8, wy = ty * TILE + 8;
    if (b.on) {     // 船比人长：往前看三段，找能站人的岸
      const p = this.p, side = p.d === 1 || p.d === 2;
      for (const r of side ? [16, 26, 36] : p.d === 3 ? [20, 32, 44] : [10, 22, 32]) {
        const lx = p.x + DX[p.d] * r, ly = p.y - 4 + DY[p.d] * r, ltx = Math.floor(lx / TILE), lty = Math.floor(ly / TILE);
        if (this.W.walk(ltx, lty) && this.landSpot(ltx, lty)) return set('land', '上岸', { tx: ltx, ty: lty, i: lty * MW + ltx });
        if (this.W.walk(ltx, lty)) break;
      }
      if (this.W.sea(tx, ty)) return set('fish', '钓鱼');
      return null;
    }
    const petTarget = this.pets?.target(wx, wy); if (petTarget) return Object.assign(t, petTarget);
    for (const h of this.interactables) { const r = h.find(tx, ty, wx, wy, true); if (r) return set('mod', r.label, { h, r, none: r.none }); }
    for (const r of this.others.values()) if (r.online && r.has && !r.boat && Math.abs(r.x - wx) < 13 && Math.abs(r.y - 6 - wy) < 14) return set('friend', `向${r.nick || r.name}挥手`, { o: r });
    for (const n of this.npcs) if (n.out && Math.abs(n.x - wx) < 13 && Math.abs(n.y - 6 - wy) < 14) return set('npc', `和${n.name}聊天`, { o: n });
    const s = this.structAt(tx, ty);
    if (s) { const l = this.structLabel(s); return l ? set('struct', l, { s, none: l.none }) : null; }
    if (!b.on && !b.hidden && Math.abs(b.x - wx) < 22 && Math.abs(b.y - 4 - wy) < 14) return set('boat', b.by ? `${b.by} 在船上` : '上船出海', { none: !!b.by });
    const o = this.obj(i);
    if (o) {
      if (o.k === 'tree') {
        const ti = this.treeInfo(o);
        if (ti.stump) return set('none', '树桩', { none: 1 });
        if (ti.stage < 2) return set('none', '小果树在长大', { none: 1, o });
        if (this.tool === 'axe') return set('chop', '砍树', { o, ti });
        if (ti.fruit) return set('shake', ti.fruitKind === 'apple' ? '摇苹果' : '摇椰子', { o, ti });
        return need('砍树', 'axe');
      }
      if (o.k === 'rock') return this.tool === 'pick' ? set('mine', '敲石头', { o }) : need('敲石头', 'pick');
      if (o.k === 'flower') return set('pick', '摘花', { o });
      if (o.k === 'shell') return set('pick', '捡贝壳', { o });
      if (o.k === 'dig') return this.tool === 'shovel' ? set('dig', '挖宝', { o }) : need('挖宝', 'shovel');
      if (o.k === 'tuft' && this.tool === 'sickle') return set('cut', '割草', { o });
      if (o.k === 'soil') {
        const s2 = o.s;
        if (!s2.c) { const c = Object.values(CROPS).find(c => c.seed === this.seedSel); return this.inv[this.seedSel] > 0 ? set('plant', `种下${c.n}`, { o }) : set('none', '空地 · 去杂货铺买种子', { none: 1 }); }
        const ci = this.cropInfo(s2);
        if (ci.stage === 3) return this.tool === 'sickle' ? set('harvest', `收获${ci.c.n}`, { o }) : need(`收获${ci.c.n}`, 'sickle');
        if (!ci.wet) return this.tool === 'can' ? set('water', `浇水（${ci.c.n} ${ci.pct}%）`, { o }) : need(`${ci.c.n}渴了（${ci.pct}%）`, 'can');
        return set('none', `${ci.c.n}在长（${ci.pct}%）`, { none: 1 });
      }
      if (o.k === 'bush') return null;
    }
    if (this.W.water(tx, ty)) return isOn('fishing') ? set('fish', '钓鱼') : null;
    const k = this.W.type(tx, ty);
    if (this.tool === 'hoe' && (k === T.GRASS || k === T.DIRT) && !this.floor.has(i) && !this.playerOn(tx, ty)) return set('till', '开垦');
    void now; return null;
  }
  landSpot(tx, ty) {      // 这一格里能站人的位置（先试中间，再试四周）
    for (const [ox, oy] of [[8, 12], [8, 15], [8, 9], [4, 12], [12, 12], [5, 15], [11, 15]]) { const x = tx * TILE + ox, y = ty * TILE + oy; if (this.free(x, y)) return { x, y }; }
    return null;
  }
  playerOn(tx, ty) { const p = this.p; return Math.floor(p.x / TILE) === tx && Math.floor((p.y - 3) / TILE) === ty; }

  // ------------------------------------------------------------ 物品
  give(k, n = 1, quiet) { if (!n) return; this.inv[k] = (this.inv[k] || 0) + n; this.dirtyHud = true; if (!quiet) this.r.popItem(k, n); if (n > 0) { this.noteDex(k); this.events.emit('item:gain', { k, n }); } }
  has(cost) { return Object.entries(cost || {}).every(([k, n]) => (this.inv[k] || 0) >= n); }
  // ---- 给功能模块用的接口
  // 按 E 互动：find(tx, ty, wx, wy) 返回 { label, none? } 表示面前这一格归我管；use(r, t) 是按下 E 之后做的事
  addInteractable(h) { this.interactables.push(h); }
  addBlocker(f) { this.blockers.push(f); }
  addUpdate(f) { this.updates.push(f); }        // 每帧调用 f(dt)
  addGuard(f) { this.guards.push(f); }          // 做一个动作前问 f(kind, info)：返回一句话就拦下来（会提示这句话）
  guard(kind, info) { for (const f of this.guards) { const why = f(kind, info); if (why) { this.ui.toast(why); return false; } } return true; }      // 模块放在地上、人走不过去的东西：f(tx, ty) 返回 true 就挡住
  // 画东西：fn(renderer, E)，往 E 里 push { y, f } 会和树、人一起按 y 排序
  addDraw(fn) { this.drawHooks.push(fn); }
  // 模块存档（每个玩家各一份，跟背包一起存到服务器）：按 manifest 的 saveVersion 自动升级
  modData(m) { return readModSave(m, this.modSaves[m.id])?.data ?? null; }
  setModData(m, data) { this.modSaves[m.id] = writeModSave(m, data); this.save(); }
  // 全岛只有一份的东西（共享的残骸、以后的主线零件）：问服务器能不能拿，先到先得。
  // 返回 Promise<{ ok, by }>；没联网（训练场）时直接在本地判断。别人拿走时会发 island:take 事件
  take(key) {
    if (this.taken.has(key)) return Promise.resolve({ ok: false, by: this.taken.get(key) });
    if (!this.net) { this.taken.set(key, this.me); return Promise.resolve({ ok: true, by: this.me }); }
    this._takes ||= new Map(); const rid = (this._rid = (this._rid || 0) + 1);
    return new Promise(res => {
      this._takes.set(rid, res); this.net.send({ t: 'take', key, rid });
      setTimeout(() => { if (this._takes.delete(rid)) res({ ok: false, by: null, timeout: true }); }, 8000);
    });
  }
  takenBy(key) { return this.taken.get(key) || null; }
  pay(cost) { for (const [k, n] of Object.entries(cost || {})) this.inv[k] -= n; this.dirtyHud = true; this.events.emit('item:spend', { cost }); }
  burst(x, y, kind, n = 8) {
    const C = { wood: ['#a06c3c', '#dcae74', '#6a4529'], stone: ['#9b9da0', '#c2c2bd', '#5c5f69'], leaf: ['#559a3f', '#79b84b', '#a5d460'], dirt: ['#8a5e3a', '#ad8050', '#6a4428'], water: ['#a8e4f0', '#ffffff', '#62c6d8'], spark: ['#fff0a0', '#ffffff', '#f4cc48'], petal: ['#ffb0c0', '#ffffff', '#f4c430'] }[kind];
    for (let k = 0; k < n; k++) { const a = Math.random() * 6.28, sp = 20 + Math.random() * 45; this.fx.push({ x, y, z: 4 + Math.random() * 8, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * .5, vz: 40 + Math.random() * 60, t: 0, life: .5 + Math.random() * .5, c: C[k % 3], s: kind === 'leaf' || kind === 'petal' ? 2 : 1, g: kind === 'leaf' ? 90 : 220 }); }
  }

  // ------------------------------------------------------------ 存档
  save() { this.netSave?.(); }      // 只存到服务器（没有离线模式）
}
Object.assign(Game.prototype, actions);
