// 玩家能做的事：砍树、敲石头、挖宝、种田、钓鱼、坐船、建造、商店、居民……
import { TILE, SFX, hash } from './util.js';
import { MW, T, DEFS, NPC_ON } from './world.js';
import { CROPS } from './art.js';
import { ITEMS } from './ui.js';

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const R = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const NPC_LINES = ['今天的风很舒服呢。', '听说东北边的小岛上有古代遗迹，坐码头的小船就能过去。', '晚上路灯亮起来的时候最好看了。', '我在池塘边钓到过一条好大的鱼！', '谢谢你盖了这间小屋，我住得很开心。', '你闻到了吗？是海的味道。', '下雨天，庄稼长得特别快。', '地上冒出小树枝的地方，用铲子能挖到宝贝。', '杂货铺老板说，南瓜最值钱。', '砍完的树桩，过几分钟又会长回来。', '我最喜欢坐在长椅上看海了。', '要不要一起去海边捡贝壳？', '浇过水的庄稼，长得快一倍哦。', '夜里的萤火虫你看到了吗？'];
export const BUY = [['radishseed', 5, 40], ['carrotseed', 5, 70], ['berryseed', 5, 90], ['tomatoseed', 5, 110], ['pumpkinseed', 5, 150], ['cornseed', 5, 210], ['sapling', 1, 120]];
// 每日委托：每 4 小时（现实时间）换一批，两个人看到的是同一批，各自交各自的
const REQ_SLOT = 4 * 3600000;
const REQ_POOL = [['radish', 2, 4], ['carrot', 2, 4], ['berry', 4, 8], ['tomato', 4, 8], ['pumpkin', 1, 2], ['corn', 1, 2], ['apple', 3, 6], ['coconut', 2, 3], ['flower', 4, 8], ['shell', 3, 6], ['fish', 2, 4], ['bigfish', 1, 1], ['wood', 10, 20], ['stone', 8, 16], ['grilledfish', 1, 2], ['jam', 1, 1], ['veggiesoup', 1, 1]];
const REQ_VAL = { wood: 6, stone: 8 };
const REQ_WHY = { radish: '想做一锅萝卜汤', carrot: '小兔子最近总来串门', berry: '想熬一罐草莓酱', tomato: '想做番茄炒蛋', pumpkin: '要给大家烤南瓜派', corn: '想烤玉米吃', apple: '想做苹果派', coconut: '天太热，想喝椰子水', flower: '想给家里插一瓶花', shell: '在做贝壳风铃', fish: '晚饭想吃烤鱼', bigfish: '想跟人炫耀一下', wood: '家里的栅栏坏了', stone: '想砌一个小花台', grilledfish: '出海前想带点干粮', jam: '想抹在面包上', veggiesoup: '有点着凉了' };
// 居民最喜欢的东西（按房子随机分配），好感到 4 / 8 / 10 点时回礼
const FAVS = ['apple', 'flower', 'shell', 'berry', 'fish', 'jam', 'pie', 'cocodrink', 'tomato', 'carrot', 'corn', 'gem', 'veggiesoup', 'grilledfish'];
const LOVE_GIFTS = [[4, { sapling: 1, coin: 100 }, '这棵小树苗送你，种在你喜欢的地方吧！'], [8, { gem: 1, coin: 300 }, '一直想谢谢你，这颗宝石给你。'], [10, { relic: 1 }, '你是我最好的朋友！这是我家传的宝贝。']];
// 工具配方：[工具, 材料, 用途]；斧头和镐一开始就有，弄丢了也能再做
export const TOOL_RECIPES = [
  ['hoe', { wood: 5, stone: 2 }, '开垦土地'], ['can', { wood: 2, stone: 6 }, '给庄稼浇水'], ['sickle', { wood: 2, stone: 4 }, '收获、割草'],
  ['shovel', { wood: 4, stone: 4 }, '挖宝'], ['axe', { wood: 3, stone: 3 }, '砍树'], ['pick', { wood: 3, stone: 3 }, '敲石头'],
];
// 篝火料理：[成品, 材料]
export const RECIPES = [
  ['grilledfish', { fish: 1, wood: 1 }], ['cocodrink', { coconut: 2 }], ['jam', { berry: 4 }],
  ['veggiesoup', { radish: 1, carrot: 1, tomato: 1 }], ['roastcorn', { corn: 1, wood: 1 }], ['pie', { pumpkin: 1, apple: 2 }],
];
// 图鉴分类：[标题, 物品, 没发现时的提示]
const DEX = [
  ['作物', ['radish', 'carrot', 'berry', 'tomato', 'pumpkin', 'corn'], { radish: '种萝卜种子', carrot: '种胡萝卜种子', berry: '种草莓种子', tomato: '种番茄种子', pumpkin: '种南瓜种子', corn: '种玉米种子' }],
  ['采集', ['wood', 'stone', 'apple', 'coconut', 'flower', 'shell'], { wood: '砍树', stone: '敲石头', apple: '摇苹果树', coconut: '摇椰子树', flower: '摘野花', shell: '海边捡' }],
  ['钓鱼', ['fish', 'bigfish'], { fish: '在池塘或海边钓', bigfish: '出海钓更容易' }],
  ['宝物', ['gem', 'fossil', 'relic'], { gem: '敲带矿的石头', fossil: '挖闪光点', relic: '遗迹岛上找找' }],
  ['料理', RECIPES.map(r => r[0]), Object.fromEntries(RECIPES.map(r => [r[0], '在篝火边做']))],
];
const DEX_ALL = DEX.flatMap(d => d[1]);
export const fmtCost = c => Object.entries(c || {}).map(([k, n]) => `${ITEMS[k]?.n || k}×${n}`).join(' ');

export const actions = {
  act(dur, tool, fn, at = .5, frame) { this.p.act = { t: 0, dur, tool, fn, at, fired: false, frame }; },
  gather(k, n) { return this.give(k, this.pets ? this.pets.bonusGather(k, n) : n); },   // 采集结算：随行宠物加成在这里统一生效

  primary() {
    if (this.ui.modalOpen || this.chatOpen) return;
    if (this.fishing) return this.fishHook();
    if (this.p.act) return;
    if (this.build) { if (this.build.demolish) return this.demolishAt(this.build.x, this.build.y); return this.placeBuild(); }
    if (this.p.sit) return;
    const t = this.target; if (!t) return;
    if (t.none) { if (t.kind === 'boat' || t.need) this.ui.toast(t.label); return; }
    switch (t.kind) {
      case 'chop': return this.act(.42, 'axe', () => this.hitTree(t), .55);
      case 'shake': return this.act(.4, null, () => this.shakeTree(t), .5, 6);
      case 'mine': return this.act(.42, 'pick', () => this.hitRock(t), .55);
      case 'dig': return this.act(.5, 'shovel', () => this.digUp(t), .6);
      case 'till': return this.act(.42, 'hoe', () => this.till(t), .6);
      case 'plant': return this.act(.28, null, () => this.plant(t), .6, 5);
      case 'water': return this.act(.55, 'can', () => this.waterTile(t.i), .5);
      case 'harvest': return this.act(.42, 'sickle', () => this.harvest(t), .55);
      case 'cut': return this.act(.42, 'sickle', () => this.cutGrass(t), .55);
      case 'pick': return this.act(.25, null, () => this.pickUp(t), .6, 5);
      case 'fish': return this.startFishing(t);
      case 'boat': return this.board();
      case 'land': return this.land(t);
      case 'friend': return this.wave(t.o);
      case 'npc': return this.talkNpc(t.o);
      case 'pet': return this.pets.interact(t);
      case 'struct': return this.useStruct(t.s);
    }
  },

  // ---------------------------------------------------------- 采集
  hitTree(t) {
    const o = this.obj(t.i); if (!o || o.k !== 'tree') return;
    const ti = this.treeInfo(o), now = Date.now(), cx = t.tx * TILE + 8, cy = t.ty * TILE + 12;
    if (ti.stump || ti.stage < 2) return;
    SFX.chop(); this.shake.set(t.i, this.T0); this.burst(cx, cy, 'wood', 5); this.burst(cx, cy - 26, 'leaf', 4);
    const v = { ...(o.s || {}) };
    if (ti.hp > 1) { v.hp = ti.hp - 1; v.hd = now + 120000; if (o.n) v.e = Math.max(v.hd, v.fa || 0, v.rg || 0); this.setTile(t.i, v); return; }
    delete v.hp; delete v.hd; v.s = 'stump'; v.rg = now + 240000; if (o.n) v.e = Math.max(v.rg, v.fa || 0);
    this.setTile(t.i, v);
    this.falls.push({ i: t.i, v: ti.v, seed: o.n ? o.n.s : 7, x: cx, y: t.ty * TILE + 15, t: 0, dir: this.p.x < cx ? 1 : -1, fruit: ti.fruit });
    setTimeout(() => { SFX.fell(); this.burst(cx + (this.p.x < cx ? 24 : -24), cy - 4, 'leaf', 14); }, 550);
    this.gather('wood', ti.v === 'apple' ? 3 : R(4, 6));
    if (ti.fruit) this.gather(ti.fruitKind, ti.fruitKind === 'apple' ? R(1, 2) : 1);
  },
  shakeTree(t) {
    const o = this.obj(t.i); if (!o) return; const ti = this.treeInfo(o); if (!ti.fruit) return;
    const now = Date.now(), v = { ...(o.s || {}), fa: now + 180000 }; if (o.n) v.e = Math.max(v.fa, v.rg || 0, v.hd || 0);
    this.setTile(t.i, v); this.shake.set(t.i, this.T0); SFX.pick();
    this.burst(t.tx * TILE + 8, t.ty * TILE - 16, 'leaf', 8);
    this.gather(ti.fruitKind, ti.fruitKind === 'apple' ? R(2, 3) : R(1, 2));
  },
  hitRock(t) {
    const o = this.obj(t.i); if (!o || o.k !== 'rock') return;
    const now = Date.now(), s = o.s || {}, ore = o.n.v === 'ore', hp = (s.hd > now ? s.hp : (ore ? 4 : 3)) - 1, cx = t.tx * TILE + 8, cy = t.ty * TILE + 10;
    SFX.mine(); this.shake.set(t.i, this.T0); this.burst(cx, cy, 'stone', 6);
    if (hp > 0) return this.setTile(t.i, { hp, hd: now + 120000, e: now + 120000 });
    this.setTile(t.i, { s: 'gone', e: now + 300000 });
    this.burst(cx, cy, 'stone', 12); this.gather('stone', R(2, 3));
    if (ore && Math.random() < .55) this.gather('gem', 1);
    else if (Math.random() < .06) this.gather('fossil', 1);
  },
  digUp(t) {
    const o = this.obj(t.i); if (!o || o.k !== 'dig') return;
    this.setTile(t.i, o.n ? { s: 'gone' } : null);
    SFX.dig(); this.burst(t.tx * TILE + 8, t.ty * TILE + 10, 'dirt', 12);
    const isl = this.where() === '遗迹岛', r = Math.random();
    if (r < .32) this.gather('coin', R(40, 120));
    else if (r < .52) this.gather('fossil', 1);
    else if (r < (isl ? .8 : .62)) this.gather('relic', 1);
    else if (r < .7 || isl) this.gather('gem', 1);
    else if (r < .88) this.gather('shell', R(1, 2));
    else this.gather(['radishseed', 'berryseed', 'pumpkinseed', 'carrotseed', 'tomatoseed', 'cornseed'][R(0, 5)], 3);
    this.spawnDig();
  },
  spawnDig() {
    let n = 0; for (const [i, nn] of this.W.nat) if (nn.k === 'dig' && this.obj(i)) n++;
    for (const [, s] of this.ts) if (s.k === 'dig') n++;
    if (n >= 12) return;
    const W = this.W, p = this.p;
    for (let k = 0; k < 300; k++) {
      const x = 4 + Math.floor(Math.random() * (W.W - 8)), y = 4 + Math.floor(Math.random() * (W.H - 8)), i = y * MW + x, ty = W.type(x, y);
      if ((ty !== T.GRASS && ty !== T.SAND) || W.reserve[i] || this.obj(i) || this.occ[i] || this.floor.has(i)) continue;
      if (Math.hypot(x * TILE - p.x, y * TILE - p.y) < TILE * 7) continue;
      this.setTile(i, { k: 'dig' }); return;
    }
  },
  till(t) {
    if (this.obj(t.i)?.k === 'soil') return;
    this.setTile(t.i, { k: 'soil', e: Date.now() + 480000 }); SFX.till(); this.burst(t.tx * TILE + 8, t.ty * TILE + 10, 'dirt', 8);
  },
  plant(t) {
    const c = Object.entries(CROPS).find(([, c]) => c.seed === this.seedSel); if (!c || !(this.inv[this.seedSel] > 0)) return;
    const now = Date.now(); this.inv[this.seedSel]--; this.dirtyHud = true;
    this.setTile(t.i, { k: 'soil', c: c[0], p: now, t: now, g: 0 }, `种下了${c[1].n}`); SFX.pop();
    if (!(this.inv[this.seedSel] > 0)) this.cycleSeedQuiet();
  },
  cycleSeedQuiet() { const s = Object.values(CROPS).map(c => c.seed).find(k => this.inv[k] > 0); if (s) { if (this.sel === this.seedSel) this.sel = s; this.seedSel = s; } this.dirtyHud = true; },
  harvest(t) {
    const o = this.obj(t.i); if (!o || o.k !== 'soil' || !o.s.c) return;
    const c = CROPS[o.s.c]; this.setTile(t.i, { k: 'soil', e: Date.now() + 480000 }, `收获了${c.n}`);
    SFX.pick(); this.burst(t.tx * TILE + 8, t.ty * TILE + 8, 'leaf', 8);
    this.gather(c.item, c.item === 'berry' ? R(2, 3) : c.item === 'tomato' ? R(3, 4) : c.item === 'radish' || c.item === 'carrot' ? R(1, 2) : 1);
    if (Math.random() < .25) this.gather(c.seed, 1);
  },
  cutGrass(t) {
    const o = this.obj(t.i); if (!o || o.k !== 'tuft') return;
    this.setTile(t.i, { s: 'gone', e: Date.now() + 300000 }); this.burst(t.tx * TILE + 8, t.ty * TILE + 10, 'leaf', 7); SFX.pick();
    if (Math.random() < .08) { const s = ['radishseed', 'carrotseed', 'berryseed'][R(0, 2)]; this.gather(s, 1); this.ui.toast(`草丛里有一包${ITEMS[s].n}！`); }
  },
  pickUp(t) {
    const o = this.obj(t.i); if (!o) return; const now = Date.now();
    if (o.k === 'flower') { this.setTile(t.i, { s: 'gone', e: now + 200000 }); this.gather('flower', 1); this.burst(t.tx * TILE + 8, t.ty * TILE + 8, 'petal', 6); }
    else if (o.k === 'shell') { this.setTile(t.i, { s: 'gone', e: now + 300000 }); this.gather('shell', 1); }
    SFX.pick();
  },

  // ---------------------------------------------------------- 钓鱼
  startFishing(t) {
    const pond = this.W.type(t.tx, t.ty) === T.POND, boat = this.boat.on;
    this.act(.5, 'rod', () => { this.fishing = { phase: 'wait', t: 0, at: 1.6 + Math.random() * 4, x: t.tx * TILE + 8, y: t.ty * TILE + 9, pond, boat, miss: 0 }; SFX.splash(); this.burst(t.tx * TILE + 8, t.ty * TILE + 9, 'water', 5); }, .85);
  },
  updateFishing(dt) {
    const f = this.fishing; if (!f) return; f.t += dt;
    if (f.phase === 'wait' && f.t >= f.at) { f.phase = 'bite'; f.t = 0; SFX.bite(); this.burst(f.x, f.y, 'water', 6); }
    else if (f.phase === 'bite' && f.t > .9) { f.phase = 'wait'; f.t = 0; f.at = 1.5 + Math.random() * 4; if (++f.miss >= 3) { this.ui.toast('鱼都跑了，换个地方试试'); this.stopFishing(); } else this.ui.toast('鱼跑了……再等等'); }
  },
  fishHook() {
    const f = this.fishing; if (!f) return;
    if (f.phase !== 'bite') { this.ui.toast('收线太早了'); return this.stopFishing(); }
    const r = Math.random(); let k;
    if (f.pond) k = r < .8 ? 'fish' : 'bigfish';
    else if (f.boat) k = r < .45 ? 'bigfish' : r < .9 ? 'fish' : r < .95 ? 'relic' : 'gem';
    else k = r < .68 ? 'fish' : r < .9 ? 'bigfish' : 'shell';
    this.burst(f.x, f.y, 'water', 10); SFX.splash(); setTimeout(() => SFX.coin(), 120);
    this.gather(k, 1); this.ui.toast(`钓到了${ITEMS[k].n}！`); this.stopFishing();
  },
  stopFishing() { this.fishing = null; },

  // ---------------------------------------------------------- 船
  board() {
    const b = this.boat; if (b.by) return this.ui.toast(`${b.by} 正在用船`);
    b.on = true; this.p.x = b.x; this.p.y = b.y; this.p.sit = null; SFX.place();
    this.emit({ type: 'boat', on: 1, x: b.x, y: b.y, d: b.d });
    this.ui.toast('划船：方向键移动，对着岸边按 E 上岸。东北边有座遗迹岛');
    this.pets?.sayActive?.('boat');
  },
  land(t) {
    const b = this.boat, sp = this.landSpot(t.tx, t.ty);
    if (!sp) return this.ui.toast('这里上不了岸');
    b.on = false; this.p.x = sp.x; this.p.y = sp.y; SFX.place();
    this.emit({ type: 'boat', on: 0, x: b.x, y: b.y, d: b.d });
    this.pets?.sayActive?.('land');
  },

  // ---------------------------------------------------------- 建筑的用途
  structLabel(s) {
    switch (s.k) {
      case 'shop': return '杂货铺';
      case 'mailbox': return this.unread ? `信箱（${this.unread} 封新信）` : '信箱';
      case 'tent': return (this.clock >= 1080 || this.clock < 300) ? '钻进帐篷，睡到天亮' : '帐篷';
      case 'house': { if (!NPC_ON || !s.npc) return '小木屋'; const n = this.npcs.find(q => q.s === s); return n && !n.out ? `敲门拜访${s.npc.name}` : `${s.npc.name}的家`; }
      case 'sign': return '看留言牌';
      case 'board': return '告示牌';
      case 'bench': return '坐一会儿';
      case 'well': return '打一桶水';
      case 'chest': return this.chests[s.i] ? '空宝箱' : '打开宝箱';
      case 'statue': return '古老的石像';
      case 'campfire': return '篝火边做饭';
      case 'scarecrow': return '稻草人';
      case 'sprinkler': return '洒水器（按 E 立刻喷一次）';
      case 'windmill': return '风车';
      case 'lighthouse': return '灯塔';
      default: return null;
    }
  },
  useStruct(s) {
    const msg = t => this.ui.toast(t);
    switch (s.k) {
      case 'shop': return this.openShop();
      case 'mailbox': return this.net ? this.openNetMail() : this.openSoloMail();
      case 'tent': return this.sleep();
      case 'house': return NPC_ON && s.npc ? this.visitHouse(s) : msg('温馨的小木屋，夜里窗户会亮灯');
      case 'sign': return this.readSign(s);
      case 'board': return this.openBoard();
      case 'bench': this.p.sit = s; this.p.x = (s.x + s.w / 2) * TILE; this.p.y = s.y * TILE + 12; this.face(0, 1); return msg('坐下来，听听海浪声……');
      case 'well': SFX.water(); return msg('井水凉凉的，带着一点甜味');
      case 'chest': return this.openChest(s);
      case 'statue': return this.ui.openModal('古老的石像', '<p>石像的底座上刻着几行模糊的字：</p><div class="letter">“献给每一个愿意回来的人。<br>岛会记得你们一起做过的事。”</div>', [{ label: '好', pri: 1, fn: () => this.ui.closeModal() }]);
      case 'campfire': return this.openCook();
      case 'scarecrow': return msg('稻草人：今天也很适合种田。');
      case 'sprinkler': { const n = this.sprinkle(s, false); return msg(n ? `给 ${n} 块庄稼浇了水` : '周围的庄稼都喝饱了（洒水器会照顾周围 8 格）'); }
      case 'windmill': return msg('风车慢悠悠地转着');
      case 'lighthouse': return msg('夜里，灯塔会给出海的人照亮回家的路');
    }
  },
  sleep() {
    if (this.clock < 1080 && this.clock >= 300) return this.ui.toast('天还亮着，傍晚再来睡吧');
    this.ui.fade(() => { this.clock = 360; this.emit({ type: 'clock', min: 360, log: '在帐篷里睡到了天亮' }); this.save(); this.ui.toast('一觉睡到早上 6 点，新的一天！'); });
  },
  visitHouse(s) {
    const n = this.npcs.find(q => q.s === s);
    if (n && n.out) return this.ui.toast(`${s.npc.name} 出门散步了，就在附近`);
    this.ui.openModal(`${s.npc.name} 的家`, `<p>${s.npc.name} 揉着眼睛开了门：</p><div class="letter">“这么晚了还在外面呀？早点休息，明天见！”</div>`, [{ label: '晚安', pri: 1, fn: () => this.ui.closeModal() }]);
  },
  talkNpc(n) {
    const s = n.s, now = Date.now(), k = (Math.floor(now / 9000) + s.id.length) % NPC_LINES.length;
    let text = NPC_LINES[k];
    if (!(this.npcGift[s.id] > now - 600000)) {
      this.npcGift[s.id] = now; const g = [['apple', 2], ['flower', 3], ['coin', 50], ['radishseed', 3], ['shell', 2]][Math.floor(Math.random() * 5)];
      text = `这个送你！（${ITEMS[g[0]].n}×${g[1]}）`; this.give(g[0], g[1]); SFX.coin();
    } else SFX.pop();
    s.say = { text, until: this.T0 + 4 };
    const dx = n.x - this.p.x, dy = n.y - this.p.y; this.face(Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : 0, Math.abs(dx) > Math.abs(dy) ? 0 : Math.sign(dy) || 1);
    this.openNpc(s, text);
  },
  openChest(s) {
    if (this.chests[s.i]) return this.ui.toast('宝箱已经空了');
    this.chests[s.i] = true; SFX.open();
    const coin = R(250, 450), extra = ['relic', 'gem', 'fossil'][s.i % 3];
    this.give('coin', coin); this.give(extra, 1);
    this.emit({ type: 'chest', i: s.i, log: '打开了遗迹里的宝箱' });
    this.ui.openModal('遗迹宝箱', `<p>箱子里铺着褪色的绸布，放着：</p><div class="letter">贝壳币 ×${coin}<br>${ITEMS[extra].n} ×1</div>`, [{ label: '收下', pri: 1, fn: () => this.ui.closeModal() }]);
    this.save();
  },
  readSign(s) {
    const box = el('div'), d = el('div', 'letter', s.text || '空白的木牌'); box.append(d);
    if (s.by) box.append(el('p', 'by', '—— ' + (s.by === this.me ? '你' : this.nk ? this.nk(s.by) : s.by)));
    this.ui.openModal('留言牌', box, [{ label: '好', pri: 1, fn: () => this.ui.closeModal() }]);
  },
  writeSign(b) {
    const box = el('div'), ta = el('textarea'); ta.maxLength = 80; ta.placeholder = '写一句话，路过的人都能看到'; box.append(ta);
    const pos = { x: b.x, y: b.y };
    this.ui.openModal('留言牌', box, [
      { label: '取消', fn: () => this.ui.closeModal() },
      { label: '立起来', pri: 1, fn: () => { const t = ta.value.trim(); if (!t) return this.ui.toast('先写点什么'); this.ui.closeModal(); if (!this.build || this.build.k !== 'sign') return; this.build.lock = { ...pos, text: t }; this.placeBuild(); } },
    ]);
    setTimeout(() => ta.focus(), 60);
  },
  openBoard() {
    const houses = this.structs.filter(s => s.k === 'house'), crops = [...this.ts.values()].filter(s => s.k === 'soil' && s.c).length, built = this.structs.filter(s => !s.fixed).length;
    const box = el('div');
    box.append(this.reqView());
    box.append(el('h3', '', '便条'));
    if (NPC_ON) box.append(el('div', 'letter', houses.length ? `居民：${houses.filter(s => s.npc).map(s => s.npc.name).join('、')}` : '还没有居民。盖一间小木屋，就会有人搬来。'));
    box.append(el('div', 'letter', `岛上一共有 ${built} 样亲手盖的东西，${crops} 块地里种着庄稼。`));
    box.append(el('div', 'letter', '寻宝提示：地上冒出小树枝的地方能挖到东西；东北边的遗迹岛上有三个宝箱。'));
    this.ui.openModal('告示牌', box, [{ label: '好', pri: 1, fn: () => this.ui.closeModal() }]);
  },
  openSoloMail() {
    this.ui.openModal('信箱', '<div class="letter"><div class="lh">小岛寄来 · 很久以前</div>欢迎来到这座岛。这里的一切都等着你慢慢来：砍树、种田、盖房子，等居民搬来。<br><br>如果想和朋友一起住在岛上，把游戏放到联机服务器上，你们就能在同一座岛上见面、写信、互送礼物。</div>', [{ label: '好', pri: 1, fn: () => this.ui.closeModal() }]);
  },

  // ---------------------------------------------------------- 洒水器：周围 8 格有庄稼、没浇水的，就浇一下
  sprinkle(s, quiet) {
    let n = 0; const now = Date.now();
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue; const i = (s.y + dy) * MW + s.x + dx, st = this.st(i);
      if (st && st.k === 'soil' && st.c && !(st.w > now + 20000)) { this.waterTile(i, true); n++; }
    }
    if (n || !quiet) { this.burst(s.x * TILE + 8, s.y * TILE + 4, 'water', n ? 14 : 6); if (!quiet) SFX.water(); }
    return n;
  },
  sprinklers() {       // 联机时由服务器来浇（没人在线也照样浇）
    if (this.net) return;
    for (const s of this.structs) if (s.k === 'sprinkler') this.sprinkle(s, true);
  },

  // ---------------------------------------------------------- 居民好感：每 4 小时能送一次礼物，送到最喜欢的东西加两点
  loveKey() { return `island-love:${this.W.seed}:${this.net ? this.me : 'solo'}`; },
  npcLove() { try { return JSON.parse(localStorage.getItem(this.loveKey()) || '{}'); } catch (e) { return {}; } },
  npcFav(s) { const h = [...s.id].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7) >>> 0; return FAVS[h % FAVS.length]; },
  openNpc(s, said) {
    const name = s.npc.name, love = this.npcLove(), L = love[s.id] || { h: 0 }, fav = this.npcFav(s), slot = Math.floor(Date.now() / REQ_SLOT), I = this.ui.icons;
    const box = el('div'), hearts = Math.floor(L.h / 2);
    if (said) box.append(el('div', 'letter', `“${said}”`));
    const hp = el('p', 'hearts'); hp.textContent = '♥'.repeat(hearts) + '♡'.repeat(5 - hearts); hp.title = `好感 ${L.h}/10`; box.append(hp);
    box.append(el('p', 'muted', L.h >= 10 ? `你和${name}是最好的朋友了。` : L.h >= 2 ? `听说${name}最喜欢${ITEMS[fav].n}。` : `多和${name}来往，就会知道 TA 喜欢什么。`));
    const gifts = Object.keys(ITEMS).filter(k => ITEMS[k].p && this.inv[k] > 0);
    if (L.slot === slot) box.append(el('p', 'muted', '今天已经送过礼物了，过几个小时再来吧。'));
    else if (!gifts.length) box.append(el('p', 'muted', '背包里没有能送的东西。'));
    else {
      box.append(el('h3', '', '送一样礼物'));
      const g = el('div', 'bag');
      for (const k of gifts) { const d = this.ui.slot(k, this.inv[k]); d.style.cursor = 'pointer'; d.onclick = () => this.giftNpc(s, k); g.append(d); }
      box.append(g);
    }
    void I; this.ui.openModal(name, box, [{ label: '再见', pri: 1, fn: () => this.ui.closeModal() }]);
  },
  giftNpc(s, k) {
    const love = this.npcLove(), L = love[s.id] || { h: 0 }, fav = this.npcFav(s), slot = Math.floor(Date.now() / REQ_SLOT);
    if (L.slot === slot || !(this.inv[k] > 0)) return;
    const was = L.h, like = k === fav; this.inv[k]--; this.dirtyHud = true;
    L.h = Math.min(10, L.h + (like ? 2 : 1)); L.slot = slot; love[s.id] = L;
    try { localStorage.setItem(this.loveKey(), JSON.stringify(love)); } catch (e) { }
    s.say = { text: like ? '哇！这是我最喜欢的！' : '谢谢你，我会好好收着的～', until: this.T0 + 4 }; SFX.coin();
    for (const [at, gift, msg] of LOVE_GIFTS) if (was < at && L.h >= at) { for (const [q, n] of Object.entries(gift)) this.give(q, n); this.ui.toast(`${s.npc.name}：${msg}`); }
    this.save(); this.openNpc(s, null);
  },

  // ---------------------------------------------------------- 制作工具（每样只要一把，不会坏）
  openCraft() {
    const box = el('div'), I = this.ui.icons;
    box.append(el('p', 'lead', '用木材和石头做工具。做好的工具放在物品栏里，选中它再按 E 使用。'));
    for (const [k, need, what] of TOOL_RECIPES) {
      const d = el('div', 'li'), own = this.inv[k] > 0, im = el('img', 'ico'); im.src = I[k]; im.alt = '';
      const name = el('span'); name.append(el('b', '', ITEMS[k].n), el('br'), el('small', '', `${what} · 用 ${fmtCost(need)}`));
      const b = el('button', '', own ? '已经有了' : '做一把'); b.disabled = own || !this.has(need);
      b.onclick = () => { if (this.inv[k] > 0 || !this.has(need)) return; this.pay(need); this.give(k, 1); this.sel = k; this.dirtyHud = true; SFX.coin(); this.ui.toast(`做好了${ITEMS[k].n}，已经拿在手上`); this.save(); this.openCraft(); };
      d.append(im, name, b); box.append(d);
    }
    this.ui.openModal('制作', box, [{ label: '关闭', pri: 1, fn: () => this.ui.closeModal() }]);
  },

  // ---------------------------------------------------------- 篝火做饭
  openCook() {
    const box = el('div'), I = this.ui.icons, img = k => { const im = el('img', 'ico'); im.src = I[k]; im.alt = ''; return im; };
    box.append(el('p', 'lead', '火苗噼啪作响。把采到的东西做成料理，卖得更贵，也有人会来委托。'));
    for (const [k, need] of RECIPES) {
      const d = el('div', 'li'), ok = this.has(need), parts = el('small');
      parts.textContent = '用 ' + Object.entries(need).map(([q, n]) => `${ITEMS[q].n}×${n}（有 ${this.inv[q] || 0}）`).join(' + ');
      const name = el('span'); name.append(el('b', '', ITEMS[k].n), el('br'), parts);
      const b = el('button', '', '做一份'); b.disabled = !ok;
      b.onclick = () => { if (!this.has(need)) return; this.pay(need); this.give(k, 1); SFX.pop(); setTimeout(() => SFX.coin(), 150); this.burst(this.p.x, this.p.y - 10, 'spark', 8); this.save(); this.openCook(); };
      d.append(img(k), name, el('b', '', `卖 ${ITEMS[k].p}`), b); box.append(d);
    }
    this.ui.openModal('篝火', box, [{ label: '离开', pri: 1, fn: () => this.ui.closeModal() }]);
  },

  // ---------------------------------------------------------- 图鉴：第一次拿到某样东西就记下来
  dexKey() { return `island-dex:${this.W.seed}:${this.net ? this.me : 'solo'}`; },
  dex() {
    if (!this._dex) { try { this._dex = new Set(JSON.parse(localStorage.getItem(this.dexKey()) || '[]')); } catch (e) { this._dex = new Set(); } for (const k of DEX_ALL) if (this.inv[k] > 0) this._dex.add(k); }
    return this._dex;
  },
  noteDex(k) {
    if (!DEX_ALL.includes(k)) return; const d = this.dex(); if (d.has(k)) return;
    d.add(k); try { localStorage.setItem(this.dexKey(), JSON.stringify([...d])); } catch (e) { }
    if (this.T0 > 2) this.ui.toast(`新发现：${ITEMS[k].n}！已记进图鉴（${d.size}/${DEX_ALL.length}）`);
  },
  openDex() {
    const d = this.dex(), I = this.ui.icons, box = el('div', 'dex'), n = DEX_ALL.filter(k => d.has(k)).length;
    box.append(el('p', 'lead', `已发现 ${n} / ${DEX_ALL.length} 样东西`));
    const bar = el('div', 'dexbar'), fill = el('i'); fill.style.width = (n / DEX_ALL.length * 100) + '%'; bar.append(fill); box.append(bar);
    for (const [title, keys, tip] of DEX) {
      box.append(el('h3', '', title)); const g = el('div', 'dexg');
      for (const k of keys) {
        const on = d.has(k), c = el('div', 'dx' + (on ? '' : ' no')), im = el('img'); im.src = I[k]; im.alt = '';
        c.append(im, el('b', '', on ? ITEMS[k].n : '？？？'), el('small', '', on ? (ITEMS[k].p ? `卖 ${ITEMS[k].p} 币` : '材料') : tip[k] || '')); g.append(c);
      }
      box.append(g);
    }
    this.ui.openModal('图鉴', box, [{ label: '关闭', pri: 1, fn: () => this.ui.closeModal() }]);
  },

  // ---------------------------------------------------------- 每日委托
  requests() {
    const slot = Math.floor(Date.now() / REQ_SLOT), seed = this.W.seed;
    const who = NPC_ON ? [...this.structs.filter(s => s.k === 'house' && s.npc).map(s => s.npc.name), '杂货铺老板', '码头的渔夫', '路过的旅人'] : ['物资收集'];
    const out = [], used = new Set();
    for (let k = 0; k < 3; k++) {
      let n = 0, e; do { e = REQ_POOL[Math.floor(hash(slot, k * 13 + n++, seed) * REQ_POOL.length)]; } while (used.has(e[0]) && n < 40); used.add(e[0]);
      const [item, lo, hi] = e, qty = lo + Math.floor(hash(slot, k * 13 + 50, seed) * (hi - lo + 1));
      const reward = Math.round(((ITEMS[item].p || REQ_VAL[item]) * qty * 1.5 + 30) / 10) * 10;
      out.push({ id: `${slot}:${k}`, item, qty, reward, who: who[Math.floor(hash(slot, k + 90, seed) * who.length)], why: REQ_WHY[item] });
    }
    return out;
  },
  reqKey() { return `island-req:${this.W.seed}:${this.net ? this.me : 'solo'}`; },
  reqDone() { try { const d = JSON.parse(localStorage.getItem(this.reqKey()) || '{}'); return d.slot === Math.floor(Date.now() / REQ_SLOT) ? new Set(d.done) : new Set(); } catch (e) { return new Set(); } },
  markReq(id) { const d = this.reqDone(); d.add(id); try { localStorage.setItem(this.reqKey(), JSON.stringify({ slot: Math.floor(Date.now() / REQ_SLOT), done: [...d] })); } catch (e) { } },
  reqLeft() { const done = this.reqDone(); return this.requests().filter(r => !done.has(r.id)).length; },
  reqView() {
    const box = el('div'), I = this.ui.icons, done = this.reqDone(), left = REQ_SLOT - Date.now() % REQ_SLOT;
    box.append(el('h3', '', '今日委托'));
    for (const r of this.requests()) {
      const d = el('div', 'li'), im = el('img', 'ico'); im.src = I[r.item]; im.alt = '';
      const txt = el('span'); txt.append(el('b', '', r.who), document.createTextNode(`：${NPC_ON ? r.why+'，想要 ' : ''}${ITEMS[r.item].n} ×${r.qty}`));
      const ok = done.has(r.id), have = this.inv[r.item] || 0, b = el('button', '', ok ? '已完成' : have >= r.qty ? '交付' : `还差 ${r.qty - have}`);
      b.disabled = ok || have < r.qty;
      b.onclick = () => {
        if (this.reqDone().has(r.id) || (this.inv[r.item] || 0) < r.qty) return;
        this.inv[r.item] -= r.qty; this.give('coin', r.reward, true); this.markReq(r.id); this.reqPending = this.reqLeft();
        SFX.coin(); this.ui.toast(`${NPC_ON ? r.who+'：谢谢你！' : '委托完成'}（+${r.reward} 贝壳币）`); this.chatLine?.(null, NPC_ON ? `你帮${r.who}完成了委托` : '你完成了物资收集委托'); this.save(); this.openBoard();
      };
      d.append(im, txt, el('b', '', `${r.reward} 币`), b); box.append(d);
    }
    box.append(el('p', 'muted', `委托每 4 小时换一批（现实时间），这一批还剩 ${Math.floor(left / 3600000)} 小时 ${Math.floor(left / 60000) % 60} 分。`));
    return box;
  },

  // ---------------------------------------------------------- 商店
  openShop() {
    const box = el('div'), I = this.ui.icons;
    box.append(el('p', 'lead', '可购买种子和树苗，也可出售岛上收集的物品。'));
    const row = (k, label, price, btn, fn, dis) => { const d = el('div', 'li'); const im = el('img', 'ico'); im.src = I[k]; im.alt = ''; d.append(im, el('span', '', label), el('b', '', price)); const b = el('button', '', btn); b.disabled = !!dis; b.onclick = fn; d.append(b); return d; };
    box.append(el('h3', '', '买'));
    for (const [k, n, price] of BUY) box.append(row(k, `${ITEMS[k].n} ×${n}`, `${price} 币`, '买', () => { this.inv.coin -= price; this.give(k, n, true); SFX.coin(); this.openShop(); }, this.inv.coin < price));
    const sell = Object.keys(ITEMS).filter(k => ITEMS[k].p && this.inv[k] > 0); let total = 0;
    box.append(el('h3', '', '卖'));
    if (!sell.length) box.append(el('p', 'muted', '背包里还没有能卖的东西。水果、鱼、庄稼、贝壳、宝石、化石、古董都能卖。'));
    for (const k of sell) { const n = this.inv[k], p = ITEMS[k].p; total += n * p; box.append(row(k, `${ITEMS[k].n} ×${n}`, `每个 ${p}`, '卖 1 个', () => { this.inv[k]--; this.inv.coin += p; this.dirtyHud = true; SFX.coin(); this.openShop(); })); }
    this.ui.openModal('杂货铺', box, [
      { label: `全部卖出 +${total}`, pri: 1, dis: !total, fn: () => { for (const k of sell) { this.inv.coin += this.inv[k] * ITEMS[k].p; this.inv[k] = 0; } this.dirtyHud = true; SFX.coin(); this.ui.toast(`收入 ${total} 贝壳币`); this.openShop(); } },
      { label: '关闭', fn: () => this.ui.closeModal() },
    ]);
  },

  // ---------------------------------------------------------- 建造
  openBuild() {
    if (this.boat.on) return this.ui.toast('先上岸再建造');
    const list = Object.entries(DEFS).filter(([, d]) => !d.fixed).map(([k, d]) => [k, d]);
    list.splice(1, 0, ['sapling', { n: '果树苗', cost: { sapling: 1 }, d: '杂货铺有卖，几分钟长成果树', w: 1, h: 1 }]);
    this.ui.openBuild(list, c => this.has(c), fmtCost, k => this.startBuild(k), () => this.startDemolish());
  },
  startBuild(k) { this.ui.closeBuild(); this.build = { k }; this.target = null; const d = k === 'sapling' ? { n: '果树苗' } : DEFS[k]; this.ui.buildBar(`放置${d.n}：E 或点击放下 · Esc 退出`); },
  startDemolish() { this.ui.closeBuild(); this.build = { demolish: true }; this.target = null; this.ui.buildBar('拆除模式：对着自己盖的东西按 E，返还一半材料 · Esc 退出'); },
  stopBuild() { this.build = null; this.ui.buildBar(''); },
  updateBuild() {
    const b = this.build, p = this.p, m = this.mouse, useMouse = m && Math.hypot(m.wx - p.x, m.wy - p.y) < TILE * 8;
    this.target = null;
    if (b.demolish) {
      const [tx, ty] = useMouse ? [m.tx, m.ty] : this.facing();
      b.x = tx; b.y = ty; b.w = b.h = 1; const s = this.structAt(tx, ty) || this.floor.get(ty * MW + tx);
      b.s = s; b.ok = !!s && !s.fixed && (!this.net || !s.by || s.by === this.me);
      if (s) { b.x = s.x; b.y = s.y; b.w = s.w; b.h = s.h; }
      return;
    }
    const d = b.k === 'sapling' ? { w: 1, h: 1, cost: { sapling: 1 } } : DEFS[b.k];
    let x, y;
    if (b.lock) { x = b.lock.x; y = b.lock.y; }
    else if (useMouse) { x = m.tx - ((d.w - 1) >> 1); y = m.ty - (d.h - 1); }
    else {
      const [tx, ty] = this.facing();
      if (p.d === 0) { x = tx - ((d.w - 1) >> 1); y = ty; } else if (p.d === 3) { x = tx - ((d.w - 1) >> 1); y = ty - d.h + 1; }
      else if (p.d === 1) { x = tx - d.w + 1; y = ty - ((d.h - 1) >> 1); } else { x = tx; y = ty - ((d.h - 1) >> 1); }
    }
    Object.assign(b, { x, y, w: d.w, h: d.h });
    b.why = this.canPlace(b.k, x, y, d.w, d.h) || (this.has(d.cost) ? null : `材料不够：需要 ${fmtCost(d.cost)}`);
    b.ok = !b.why;
  },
  canPlace(k, x, y, w, h) {
    const p = this.p, ptx = Math.floor(p.x / TILE), pty = Math.floor((p.y - 3) / TILE);
    for (let ty = y; ty < y + h; ty++) for (let tx = x; tx < x + w; tx++) {
      const i = ty * MW + tx;
      if (!this.W.land(tx, ty)) return '这里不是平地';
      if (this.occ[i]) return '和别的东西挤在一起了';
      if (this.floor.has(i)) return k === 'path' ? '这里已经铺过了' : '先拆掉这里的石板路';
      const o = this.obj(i); if (o && (o.k === 'tree' || o.k === 'rock' || o.k === 'bush' || o.k === 'soil' || o.k === 'dig')) return '先把树、石头、耕地清掉';
      if (k !== 'path' && tx === ptx && ty === pty) return '你正站在这里';
      for (const r of this.others.values()) if (k !== 'path' && r.online && r.has && Math.floor(r.x / TILE) === tx && Math.floor((r.y - 3) / TILE) === ty) return `${r.name} 站在这里`;
    }
    if (k === 'lighthouse') { let sea = false; for (let ty = y - 3; ty < y + h + 3 && !sea; ty++) for (let tx = x - 3; tx < x + w + 3; tx++) if (this.W.sea(tx, ty)) { sea = true; break; } if (!sea) return '灯塔要盖在海边'; }
    return null;
  },
  placeBuild() {
    const b = this.build; if (!b || b.demolish) return;
    if (!b.ok) { this.ui.toast(b.why || '这里放不下'); return SFX.no(); }
    if (b.k === 'sapling') {
      const i = b.y * MW + b.x; this.inv.sapling--; this.dirtyHud = true;
      this.setTile(i, { k: 'tree', v: 'apple', b: Date.now() }, '种下了一棵果树苗'); SFX.pop(); this.burst(b.x * TILE + 8, b.y * TILE + 12, 'dirt', 6);
      if (!(this.inv.sapling > 0)) this.stopBuild(); return;
    }
    if (b.k === 'sign' && !b.lock) return this.writeSign(b);
    const d = DEFS[b.k]; this.pay(d.cost);
    const s = this.addStruct(b.k, b.x, b.y, { by: this.me, text: b.lock?.text });
    b.lock = null;
    const log = b.k === 'house' ? (s.npc ? `盖了小木屋，${s.npc.name} 搬了进来` : '盖了一间小木屋') : b.k === 'sign' ? '立了一块留言牌' : b.k === 'path' || b.k === 'fence' ? null : `盖了${d.n}`;
    this.emit({ type: 'struct+', id: s.id, k: s.k, x: s.x, y: s.y, npc: s.npc, roof: s.roof, text: s.text, log });
    SFX.place(); this.burst((s.x + s.w / 2) * TILE, (s.y + s.h) * TILE, 'dirt', 10);
    if (b.k === 'house' && s.npc) { this.ui.toast(`${s.npc.name} 搬进了新家！`); this.chatLine?.(null, `${s.npc.name} 搬进了你盖的小木屋`); }
    if (d.w * d.h >= 4 || !this.has(d.cost)) this.stopBuild();
    this.save();
  },
  demolishAt(tx, ty) {
    const s = this.structAt(tx, ty) || this.floor.get(ty * MW + tx);
    if (!s) return this.ui.toast('这里没有可以拆的东西');
    if (s.fixed) return this.ui.toast('这是岛上原有的，拆不了');
    if (this.net && s.by && s.by !== this.me) return this.ui.toast(`这是${this.nk ? this.nk(s.by) : s.by}盖的，留给 TA 自己拆吧`);
    const d = DEFS[s.k]; for (const [k, n] of Object.entries(d.cost || {})) this.give(k, Math.floor(n / 2), true);
    this.removeStruct(s); this.emit({ type: 'struct-', id: s.id, log: d.w * d.h >= 4 ? `拆掉了${d.n}` : null });
    SFX.dig(); this.burst((s.x + s.w / 2) * TILE, (s.y + s.h) * TILE, 'wood', 10); this.save();
  },

  // ---------------------------------------------------------- 说明
  openHelp(first) {
    const net = !!this.net;
    const html = `<p class="lead">${first ? '欢迎来到你的小岛！' : ''}这是一座等你慢慢建设的岛：砍树、敲石头、种田、钓鱼、挖宝，攒材料盖房子，把小岛慢慢建成你们的家。</p>
      <div class="keys">
        <div><kbd>WASD</kbd>/<kbd>方向键</kbd> 走路，<kbd>Shift</kbd> 跑</div>
        <div><kbd>E</kbd>/<kbd>空格</kbd> 对面前那一格做事</div>
        <div>建造时可以用鼠标点选位置</div>
        <div><kbd>1</kbd>–<kbd>0</kbd> 选物品栏，<kbd>K</kbd> 制作，<kbd>B</kbd> 建造，<kbd>I</kbd> 背包，<kbd>C</kbd> 图鉴，<kbd>Q</kbd> 换种子，<kbd>Esc</kbd> 菜单，滚轮缩放${net ? '，<kbd>Enter</kbd> 聊天' : ''}</div>
      </div>
      <ul>
        <li>工具和别的东西一样放在物品栏里，点它或按数字键选中再用：斧头砍树、镐敲石头、锄头开垦、水壶浇水、镰刀收获和割草、铲子挖宝。一开始只有斧头和镐，其余按 <kbd>K</kbd> 用木材和石头制作。</li>
        <li>拿锄头对着草地按 E 开垦出一块地，选中种子种下，浇过水长得快一倍，熟了用镰刀收。</li>
        <li>地上冒出小树枝的地方，用铲子能挖到化石、古董和贝壳币。</li>
        <li>码头边有条小船，东北边的遗迹岛上藏着宝箱。</li>
        <li>杂货铺在村子北边：卖种子和树苗，也收你找到的东西。</li>
        <li>告示牌上有委托，交上东西换贝壳币；在篝火边可以把收获做成料理。</li>
        <li>洒水器会自动给周围 8 块庄稼浇水。</li>
        <li>傍晚 18 点以后可以回帐篷睡觉，一觉到天亮。</li>
        ${net ? '<li>岛是大家共用的：一个人盖的房子、种的地，别人上线就能看到；没人在线时岛也一直在跑。信箱可以给别人写信、寄礼物。</li>' : ''}
      </ul>`;
    const acts = [{ label: first ? '开始' : '好', pri: 1, fn: () => this.ui.closeModal() }];
    if (net) acts.unshift({ label: '回到岛屿列表', fn: () => this.leaveIsland() });
    else acts.unshift({ label: '重新开始', fn: () => this.ui.openModal('重新开始？', '<p>这会清掉这台设备上的小岛进度，换一座新岛。</p>', [{ label: '取消', fn: () => this.ui.closeModal() }, { label: '清掉重来', pri: 1, fn: () => { localStorage.removeItem('our-island-2d'); this.save = () => { }; location.reload(); } }]) });
    this.ui.openModal('玩法', html, acts);
  },
};
