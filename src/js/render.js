// 画面：低分辨率缓冲 → 整数倍放大。地面 → 按 y 排序的物体 → 粒子 → 雨 → 昼夜光照 → 光标
import { TILE, clamp, hash } from './util.js';
import { MW, MH, T, DEFS, NPC_ON } from './world.js';
import * as A from './art.js';
import { charSheet } from './farmer.js';
import { ITEMS } from './ui.js';
// 抡起来用的工具，每个关键帧的角度：举起、举过头顶、挥到一半、砍中、收回（度，0 是竖直朝上，正数往前）
export const SWING = { axe: { raise: -20, back: -45, mid: 45, hit: 125, end: 95 }, pick: { raise: -15, back: -55, mid: 40, hit: 130, end: 100 } };
// 斧头、镐、镰刀、锄头、铲子、水壶的动作：参考像素农场游戏的做法。工具不旋转，每个关键帧换一张画好角度的图（见 art.js 的 toolSwing）；
// 身体只用两种动作帧：4 举手、5 双手前伸，手的位置照这两帧里手画在哪，所以双手一直握在柄上。
// 节奏：举起 → 举过头顶停住蓄力（最久）→ 下劈一闪而过 → 砍中停住、身子一顶、出火星和碎屑（斧头木屑、镐碎石）→ 收回。
// 每个方向五帧，每帧：[身体帧, 工具图（null = 被身体挡住看不见）, 手的位置 hx, hy（相对人物 X, Y）, 工具画在身体前面？]
// 朝左的由朝右的镜像出来。
export const SWING_KEYS = {
  names: ['举起', '举过头顶', '下劈', '砍中', '收回'],
  right: [[4, 'R0', 2, 6, 1], [4, 'Rb', 2, 5, 0], [4, 'R45', 2, 6, 0], [5, 'R90', 11.5, 16.5, 1], [5, 'R90', 10.5, 16.5, 1]],
  down: [[4, 'up', 8, 0, 0], [4, 'up', 8, -1, 0], [4, 'sup', 8, 6, 1], [5, 'down', 8, 16.5, 1], [5, 'down', 8, 15.5, 1]],
  up: [[4, 'up', 8, 0, 0], [4, 'up', 8, -1, 0], [5, null, 8, 16.5, 0], [5, 'sup', 8, 1.5, 0], [5, 'sup', 8, 2.5, 0]],
};
const mirror = keys => keys.map(([f, t, hx, hy, fr]) => [f, 'L' + t.slice(1), 16 - hx, hy, fr]);
SWING_KEYS.left = mirror(SWING_KEYS.right);
// 镰刀割草：正面、背面和砍的一样；侧面不往前劈，而是从脑后拉过来、往前下方横扫，扫到脚前的草，割到时溅几点草屑
export const SWEEP_KEYS = { ...SWING_KEYS, names: ['举起', '往后拉', '横扫', '割到', '收回'],
  right: [[4, 'R0', 2, 6, 1], [4, 'Rb', 2, 5, 0], [5, 'R90', 11.5, 15.5, 1], [5, 'R135', 11.5, 16.5, 1], [5, 'R135', 10.5, 16.5, 1]] };
SWEEP_KEYS.left = mirror(SWEEP_KEYS.right);
// 锄头锄地：和砍的一样举过头顶，但侧面一直锄到脚前的地里（往前下斜），砍中时溅土
export const HOE_KEYS = { ...SWING_KEYS, names: ['举起', '举过头顶', '下锄', '锄进土里', '收回'],
  right: [[4, 'R0', 2, 6, 1], [4, 'Rb', 2, 5, 0], [4, 'R45', 2, 6, 0], [5, 'R135', 11.5, 16.5, 1], [5, 'R135', 10.5, 16.5, 1]] };
HOE_KEYS.left = mirror(HOE_KEYS.right);
// 铲子挖土：不抡过头顶。双手一直在身前，铲子先提起来、再提高一点蓄力，猛地铲进脚前的地里、再往里压一格，最后把土撬起来
export const DIG_KEYS = { names: ['提起', '提高', '铲下去', '铲进土里', '撬起来'],
  right: [[5, 'R135', 11.5, 14.5, 1], [5, 'R135', 11.5, 12.5, 1], [5, 'R135', 11.5, 16.5, 1], [5, 'R135', 12.5, 17.5, 1], [5, 'R90', 11.5, 16.5, 1]],
  down: [[5, 'down', 8, 14.5, 1], [5, 'down', 8, 12.5, 1], [5, 'down', 8, 16.5, 1], [5, 'down', 8, 17.5, 1], [5, 'sdown', 8, 16.5, 1]],
  up: [[5, 'sup', 8, 4.5, 0], [5, 'sup', 8, 2.5, 0], [5, 'sup', 8, 5.5, 0], [5, 'sup', 8, 6.5, 0], [5, 'sup', 8, 3.5, 0]] };
DIG_KEYS.left = mirror(DIG_KEYS.right);
// 水壶浇水：手握背后的把手、壶嘴朝前。提起来 → 端平 → 往前倾 → 倾着浇一会儿（莲蓬头往下滴水）→ 放回去
export const POUR_KEYS = { names: ['提起', '端平', '倾斜', '浇水', '放下'],
  right: [[5, 'R0', 11.5, 17.5, 1], [5, 'R0', 11.5, 15.5, 1], [5, 'R30', 11.5, 15.5, 1], [5, 'R30', 11.5, 15.5, 1], [5, 'R0', 11.5, 16.5, 1]],
  down: [[5, 'R0', 3, 17.5, 1], [5, 'R0', 3, 15.5, 1], [5, 'R30', 3, 15.5, 1], [5, 'R30', 3, 15.5, 1], [5, 'R0', 3, 16.5, 1]],
  up: [[5, 'R0', 3, 14.5, 0], [5, 'R0', 3, 12.5, 0], [5, 'R30', 3, 12.5, 0], [5, 'R30', 3, 12.5, 0], [5, 'R0', 3, 13.5, 0]] };
POUR_KEYS.left = mirror(POUR_KEYS.right);
const KEYS = { sickle: SWEEP_KEYS, hoe: HOE_KEYS, shovel: DIG_KEYS, can: POUR_KEYS };
// 五个关键帧各自在哪一刻结束（0～1）。A：生效的时刻。浇水慢慢倒，倾着的那帧长一些
export const keyEnds = (tool, A) => tool === 'can' ? [A * .3, A * .6, A * .8, Math.min(.92, A + .4), 1] : [A * .3, A * .8, A, A + .25, 1];
export const keysFor = tool => KEYS[tool] || SWING_KEYS;

const DN = ['down', 'left', 'right', 'up'];
const AMB = [[0, 58, 68, 128], [4.6, 58, 68, 128], [5.6, 140, 116, 150], [6.4, 255, 200, 165], [7.4, 255, 255, 255], [16.8, 255, 255, 255], [18, 255, 218, 176], [19, 222, 156, 142], [20, 104, 100, 158], [21, 58, 68, 128], [24, 58, 68, 128]];
const DIGITS = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001010010010', '111101111101111', '111101111001111'];

function shadow(w, h, a = .3) { const p = new A.P(w, h); p.ell(w / 2, h / 2, w / 2, h / 2, '#1c2a1c'); const c = p.canvas(), g = c.getContext('2d'); g.globalCompositeOperation = 'destination-in'; g.fillStyle = `rgba(0,0,0,${a})`; g.fillRect(0, 0, w, h); return c; }
function buildArt() {
  const o = {};
  o.tree = { oak: [11, 12, 13].map(s => A.tree('oak', s)), pine: [21, 22, 23].map(s => A.tree('pine', s)), apple: [31, 32].map(s => A.tree('apple', s)), palm: [41, 42, 43].map(s => A.tree('palm', s)) };
  o.bare = { apple: [31, 32].map(s => A.tree('apple', s, { fruit: false })), palm: [41, 42, 43].map(s => A.tree('palm', s, { fruit: false })) };
  o.stump = A.stump(); o.sap = [A.sapling(0), A.sapling(1)];
  o.rock = { rock: [1, 2, 3].map(s => A.rock('rock', s)), ore: [4, 5].map(s => A.rock('ore', s)) };
  o.bush = [1, 2, 3].map(s => A.bush(s)); o.tuft = [1, 2, 3].map(s => [A.tuft(s, 0), A.tuft(s, 1)]);
  o.flower = A.FLOWER_COLORS.map((_, c) => [0, 1].map(v => A.flower(c, c * 7 + v + 1)));
  o.shell = [A.shell(0), A.shell(1)]; o.dig = [A.digSpot(0), A.digSpot(1)]; o.lily = [A.lily(0), A.lily(1)];
  o.crop = {}; for (const k in A.CROPS) o.crop[k] = [0, 1, 2, 3].map(s => A.crop(k, s));
  o.soil = [A.soilTile(false), A.soilTile(true)]; o.path = [1, 2, 3, 4].map(s => A.pathTile(s)); o.plank = A.plankTile(1, true);
  o.house = new Map(); o.shop = A.shop(); o.tent = A.tent(); o.mailbox = [A.mailbox(false), A.mailbox(true)]; o.lamp = [A.lamp(false), A.lamp(true)];
  o.bench = A.bench(); o.sign = A.sign(); o.board = A.board(); o.fence = Array.from({ length: 16 }, (_, m) => A.fence(m)); o.flowerbed = [1, 2, 3].map(s => A.flowerbed(s));
  o.well = A.well(); o.windmill = A.windmill(); o.blades = A.blades(); o.lighthouse = [A.lighthouse(false), A.lighthouse(true)]; o.campfire = A.campfire(); o.flames = [0, 1, 2].map(f => A.flames(f));
  o.sprinkler = A.sprinkler(); o.scarecrow = A.scarecrow(); o.chest = [A.chest(false), A.chest(true)]; o.pillar = [A.pillar(0), A.pillar(1)]; o.statue = A.statue(); o.boat = A.boat();
  o.bang = (() => { const p = new A.P(6, 11); p.rect(2, 1, 2, 6, '#ffd84a'); p.rect(2, 8, 2, 2, '#ffd84a'); p.set(2, 1, '#fff6c0'); p.set(2, 2, '#fff6c0'); p.outline(A.PAL.ol); return p.canvas(); })();
  o.tools = A.toolArt(); o.icon = {}; for (const k of Object.keys(ITEMS)) o.icon[k] = A.icon(k);
  o.sh = { s: shadow(10, 4), m: shadow(16, 5), l: shadow(26, 7, .26), x: shadow(36, 9, .24) };
  o.wave = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); for (let i = 0; i < 22; i++) { const x = hash(i, 1, 5) * 64 | 0, y = hash(i, 2, 5) * 64 | 0, l = 2 + (hash(i, 3, 5) * 5 | 0); g.fillStyle = i % 4 ? 'rgba(200,240,250,.55)' : 'rgba(40,110,170,.35)'; g.fillRect(x, y, l, 1); if (i % 3 === 0) g.fillRect(x + 1, y - 1, l - 2, 1); } return c; })();
  return o;
}

export class Renderer {
  constructor(game, canvas) {
    this.g = game; this.cv = canvas; this.ctx = canvas.getContext('2d');
    this.buf = document.createElement('canvas'); this.b = this.buf.getContext('2d');
    this.lc = document.createElement('canvas'); this.l = this.lc.getContext('2d');
    this.gcv = document.createElement('canvas'); this.g1 = this.gcv.getContext('2d');
    this.zb = 0; this.fcx = null; this.pops = []; this.ents = []; this.lights = []; this.mmT = 0;
    this.art = buildArt();
    this.iconUrls = {}; for (const k of Object.keys(ITEMS)) this.iconUrls[k] = this.art.icon[k].toDataURL();
    if (NPC_ON) this.keeper = charSheet({ shirt: '#4a7a5a', hair: '#8a5a2a', skin: '#e0b090', pants: '#5a4a3a', hs: 2 });
    this.resize(); addEventListener('resize', () => this.resize());
  }
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 3), w = innerWidth, h = innerHeight;
    this.dpr = dpr; this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr);
    const base = Math.max(2, Math.round(Math.max(this.cv.width, this.cv.height * 1.4) / (TILE * 26)));
    this.z = clamp(base + this.zb, 2, 14);
    this.bw = Math.ceil(this.cv.width / this.z) + 1; this.bh = Math.ceil(this.cv.height / this.z) + 1;   // 多一像素：镜头按屏幕像素平移时边上不露底
    this.buf.width = this.cv.width; this.buf.height = this.cv.height;   // 直接按屏幕分辨率画（每次画图都放大 z 倍），镜头和人物才能按屏幕像素平滑移动
    this.lc.width = this.bw; this.lc.height = this.bh; this.gcv.width = this.bw; this.gcv.height = this.bh; this.g1.imageSmoothingEnabled = false;
    this.ctx.imageSmoothingEnabled = false; this.b.imageSmoothingEnabled = false; this.wpat = null;
  }
  zoom(d) { const z0 = this.z; this.zb = clamp(this.zb + d, -4, 6); this.resize(); if (this.z === z0) this.zb -= d; if (this.onZoom) this.onZoom(this.zb); }
  toWorld(x, y) { return { x: x * this.dpr / this.z + (this.camX ?? this.cx ?? 0), y: y * this.dpr / this.z + (this.camY ?? this.cy ?? 0) }; }
  toScreen(wx, wy) { return [(wx - (this.camX ?? this.cx)) * this.z / this.dpr, (wy - (this.camY ?? this.cy)) * this.z / this.dpr]; }
  popItem(k, n) { this.pops.push({ k, n, t: 0 }); if (this.pops.length > 4) this.pops.shift(); }
  treeImg(v, s, fruit) { const L = (!fruit && this.art.bare[v]) || this.art.tree[v] || this.art.tree.oak; return L[(s >>> 0) % L.length]; }
  houseImg(roof, lit) { const k = roof + lit; let c = this.art.house.get(k); if (!c) { c = A.house(roof, lit); this.art.house.set(k, c); } return c; }
  ambient(min, rain) {
    const h = min / 60; let i = 0; while (i < AMB.length - 2 && AMB[i + 1][0] <= h) i++;
    const a = AMB[i], b = AMB[i + 1], t = (h - a[0]) / (b[0] - a[0] || 1), c = [1, 2, 3].map(k => a[k] + (b[k] - a[k]) * t);
    if (rain > 0) { const m = [.8, .84, .94]; for (let k = 0; k < 3; k++) c[k] *= 1 - (1 - m[k]) * rain; }
    return c.map(v => Math.round(v));
  }

  draw(dt) {
    const G = this.g, W = G.W, b = this.b, AR = this.art, bw = this.bw, bh = this.bh, t = G.T0, now = Date.now(), p = G.p;
    // 镜头
    const fx = p.x, fy = p.y - 12, MWp = MW * TILE, MHp = MH * TILE;
    // 镜头柔和地跟着角色（稍微落后一点点），按屏幕像素平移：
    // 以前锁死在取整后的角色坐标上，走路时背景一帧挪 1 格、一帧挪 2 格（每格放大好几倍），看起来一卡一卡的
    const vw = bw - 1, vh = bh - 1;
    let gx = fx - vw / 2, gy = fy - vh / 2;
    gx = vw >= MWp ? (MWp - vw) / 2 : clamp(gx, 0, MWp - vw); gy = vh >= MHp ? (MHp - vh) / 2 : clamp(gy, 0, MHp - vh);
    if (this.camX == null || Math.hypot(gx - this.camX, gy - this.camY) > 160) { this.camX = gx; this.camY = gy; }   // 第一帧、传送：直接到位
    else { const k = 1 - Math.exp(-(dt || 1 / 60) * 14); this.camX += (gx - this.camX) * k; this.camY += (gy - this.camY) * k; }
    if (Math.abs(gx - this.camX) < .02) this.camX = gx; if (Math.abs(gy - this.camY) < .02) this.camY = gy;
    const tx = Math.floor(this.camX), ty = Math.floor(this.camY);
    this.fcx = tx; this.fcy = ty; this.subX = (this.camX - tx) * this.z; this.subY = (this.camY - ty) * this.z;   // 不满一格的部分，放大到屏幕时再挪
    const cx = this.cx = tx, cy = this.cy = ty;
    this.base = [this.z, 0, 0, this.z, -Math.round(this.subX), -Math.round(this.subY)]; b.setTransform(...this.base);
    // 海、浪、地面这些铺满整屏的层用地图原分辨率画（快），再一次性放大进双倍缓冲区
    const gb = this.g1; gb.setTransform(1, 0, 0, 1, 0, 0); gb.globalAlpha = 1;
    gb.fillStyle = '#2b67a4'; gb.fillRect(0, 0, bw, bh);
    gb.drawImage(W.cv.water, cx, cy, bw, bh, 0, 0, bw, bh);
    // 水波纹（贴在世界坐标上，慢慢漂）
    if (!this.wpat) this.wpat = gb.createPattern(AR.wave, 'repeat');
    for (const [vx, vy, al] of [[5, 1.5, .55], [-3.5, 2.5, .3]]) {
      const ox = Math.round(-cx + t * vx) % 64, oy = Math.round(-cy + t * vy) % 64;
      gb.setTransform(1, 0, 0, 1, ox, oy); gb.globalAlpha = al; gb.fillStyle = this.wpat; gb.fillRect(-ox, -oy, bw, bh);
    }
    gb.setTransform(1, 0, 0, 1, 0, 0); gb.globalAlpha = 1;
    const X0 = Math.max(0, Math.floor(cx / TILE) - 3), X1 = Math.min(MW - 1, Math.ceil((cx + bw) / TILE) + 3), Y0 = Math.max(0, Math.floor(cy / TILE) - 2), Y1 = Math.min(MH - 1, Math.ceil((cy + bh) / TILE) + 5);
    // 水面闪光
    gb.fillStyle = '#ffffff';
    for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
      if (!W.water(x, y)) continue; const h = hash(x, y, 77); if (h > .1) continue;
      const ph = (t * .45 + h * 37) % 3; if (ph > 1) continue;
      const a = Math.sin(ph * Math.PI), gx = x * TILE + ((h * 1e4) % 12 | 0) - cx, gy = y * TILE + ((h * 7e4) % 12 | 0) - cy;
      gb.globalAlpha = a * .9; gb.fillRect(gx, gy, 3, 1); if (a > .7) { gb.fillRect(gx + 1, gy - 1, 1, 3); }
    }
    gb.globalAlpha = .7 + .3 * Math.sin(t * 1.5); gb.drawImage(W.cv.foamA, cx, cy, bw, bh, 0, 0, bw, bh);
    gb.globalAlpha = .5 + .5 * Math.sin(t * 1.5 + 2.3); gb.drawImage(W.cv.foamB, cx, cy, bw, bh, 0, 0, bw, bh);
    gb.globalAlpha = 1; gb.drawImage(W.cv.terr, cx, cy, bw, bh, 0, 0, bw, bh);
    b.globalAlpha = 1; b.globalCompositeOperation = 'source-over';
    b.setTransform(...this.base); b.drawImage(this.gcv, 0, 0);

    // 地面上的东西 + 收集需要排序的物体
    const E = this.ents; E.length = 0; const L = this.lights; L.length = 0;
    const night = G.night(), wind = Math.sin(t * 1.3), P = p;
    this.folk = [P]; for (const r of G.others.values()) if (r.online && r.has && !r.boat) this.folk.push(r);   // 站在树冠后面的人：树冠变半透明
    for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
      const i = y * MW + x, sx = x * TILE - cx, sy = y * TILE - cy, Y = y * TILE;
      if (W.t[i] === T.DOCK) this.dock(x, y, sx, sy);
      const fl = G.floor.get(i); if (fl) b.drawImage(AR.path[(x * 7 + y * 13) & 3], sx, sy);
      const o = G.obj(i); if (!o) continue;
      switch (o.k) {
        case 'soil': { const s = o.s, wet = s.w > now || G.rainK > .6; b.drawImage(AR.soil[wet ? 1 : 0], sx, sy); if (s.c && AR.crop[s.c]) { const ci = G.cropInfo(s); E.push({ y: Y + 13, f: () => { const im = AR.crop[s.c][ci.stage]; b.drawImage(im, sx, sy + 15 - im.height); } }); } break; }
        case 'dig': b.drawImage(AR.dig[(Math.floor(t * 2.5 + x) & 1)], sx + 1, sy + 4); if (Math.random() < dt * .8) G.fx.push({ x: x * TILE + 4 + Math.random() * 8, y: Y + 10, z: 2, vx: 0, vy: 0, vz: 18, g: 20, t: 0, life: .7, c: '#fff6c0', s: 1 }); break;
        case 'shell': b.drawImage(AR.shell[o.n.v], sx + 3, sy + 5); break;
        case 'lily': b.drawImage(AR.lily[o.n.v], sx + 1, sy + 3 + Math.round(Math.sin(t * .8 + x) * .7)); break;
        case 'flower': { const jx = (o.n.s % 7) - 3, jy = ((o.n.s >> 4) % 5) - 2; E.push({ y: Y + 11 + jy, f: () => b.drawImage(AR.flower[o.n.v][o.n.s & 1], sx + jx, sy + 1 + jy) }); break; }
        case 'tuft': { const fr = (wind + hash(x, y, 3) * 1.2 > .5 || this.near(x, y)) ? 1 : 0; const jx = (o.n.s % 7) - 3, jy = ((o.n.s >> 4) % 5) - 2; E.push({ y: Y + 10 + jy, f: () => b.drawImage(AR.tuft[o.n.s % 3][fr], sx + jx, sy + 3 + jy) }); break; }
        case 'bush': b.drawImage(AR.sh.m, sx, sy + 12); E.push({ y: Y + 14, f: () => b.drawImage(AR.bush[o.n.s % 3], sx - 3, sy - 2) }); break;
        case 'rock': { const sh = this.shk(i, t); b.drawImage(AR.sh.m, sx, sy + 12); const L2 = AR.rock[o.n.v]; E.push({ y: Y + 14, f: () => b.drawImage(L2[o.n.s % L2.length], sx - 1 + sh, sy) }); break; }
        case 'tree': this.tree(o, x, y, sx, sy, E, t, P); break;
      }
    }
    // 建筑
    for (const s of G.structs) {
      const fx0 = s.x * TILE - cx, fy1 = (s.y + s.h) * TILE - cy, fw = s.w * TILE;
      if (fx0 > bw + 64 || fx0 + fw < -64 || fy1 - 130 > bh || fy1 < -20) continue;
      const d = DEFS[s.k]; if (d.floor) continue;
      const put = (img, oy = 0, ox = 0) => b.drawImage(img, Math.round(fx0 + (fw - img.width) / 2 + ox), fy1 - img.height + oy);
      const Y = (s.y + s.h) * TILE - 1, mx = fx0 + fw / 2;
      switch (s.k) {
        case 'house': { const n = G.npcs.find(q => q.s === s), lit = night > .3 && !(n && n.out); E.push({ y: Y, f: () => put(this.houseImg(s.roof || A.ROOFS[0], !!lit), 3) }); if (lit) { L.push({ x: mx - 20, y: fy1 - 26, r: 30, a: .8, glow: 7 }, { x: mx + 20, y: fy1 - 26, r: 30, a: .8, glow: 7 }); } if (night > .3) L.push({ x: mx, y: fy1 + 4, r: 26, a: .5 }); break; }
        case 'shop': E.push({ y: Y, f: () => { put(AR.shop.back, 2); const kx = Math.round(mx - 8), ky = fy1 - 36; if (NPC_ON) b.drawImage(this.keeper, (Math.floor(t * .5) % 7 === 0 ? 6 : 0) * 20, 0, 20, 34, kx - 2, ky - 6, 20, 34); put(AR.shop.front, 2); } }); if (night > .3) L.push({ x: mx, y: fy1 - 30, r: 46, a: .7 }); break;
        case 'tent': E.push({ y: Y, f: () => put(AR.tent, 2) }); if (night > .3) L.push({ x: mx, y: fy1 - 10, r: 22, a: .6, glow: 4 }); break;
        case 'mailbox': E.push({ y: Y, f: () => put(AR.mailbox[G.unread ? 1 : 0], 1) }); break;
        case 'lamp': E.push({ y: Y, f: () => put(AR.lamp[night > .25 ? 1 : 0], 1) }); L.push({ x: mx, y: fy1 - 31, r: 60, a: 1, glow: 9 }); break;
        case 'bench': E.push({ y: Y, f: () => put(AR.bench, 2) }); break;
        case 'sign': E.push({ y: Y, f: () => put(AR.sign, 1) }); break;
        case 'board': E.push({ y: Y, f: () => { put(AR.board, 1); if (G.reqPending) b.drawImage(AR.bang, Math.round(mx - 3), fy1 - AR.board.height - 11 + Math.round(Math.sin(t * 4) * 1.5)); } }); break;
        case 'fence': { const f = q => G.structAt(s.x + q[0], s.y + q[1])?.k === 'fence'; const m = (f([-1, 0]) ? 1 : 0) | (f([1, 0]) ? 2 : 0) | (f([0, -1]) ? 4 : 0) | (f([0, 1]) ? 8 : 0); E.push({ y: Y, f: () => put(AR.fence[m], 2) }); break; }
        case 'flowerbed': E.push({ y: Y, f: () => put(AR.flowerbed[(s.x * 3 + s.y) % 3], 2) }); break;
        case 'scarecrow': E.push({ y: Y, f: () => put(AR.scarecrow, 1) }); break;
        case 'sprinkler': E.push({ y: Y, f: () => put(AR.sprinkler, 1) }); break;
        case 'well': E.push({ y: Y, f: () => put(AR.well, 3) }); break;
        case 'windmill': E.push({ y: Y, f: () => { put(AR.windmill, 2); const bl = AR.blades[Math.floor(t * 4) % AR.blades.length]; b.drawImage(bl, Math.round(mx - bl.width / 2), fy1 - 92 + 2 + 24 - bl.height / 2); } }); break;
        case 'lighthouse': { const lit = night > .3; E.push({ y: Y, f: () => put(AR.lighthouse[lit ? 1 : 0], 3) }); if (lit) { L.push({ x: mx, y: fy1 - 100, r: 90, a: 1, glow: 14 }); this.beam = { x: mx, y: fy1 - 100 }; } break; }
        case 'campfire': { E.push({ y: Y, f: () => { put(AR.campfire, -1); const fl = AR.flames[Math.floor(t * 9) % 3]; b.drawImage(fl, Math.round(mx - 6), fy1 - 21); } }); const fl = .85 + Math.sin(t * 13) * .08 + Math.sin(t * 7.3) * .07; L.push({ x: mx, y: fy1 - 10, r: 66 * fl, a: 1, glow: 10, c: '255,170,90' }); if (Math.random() < dt * 4) G.fx.push({ x: s.x * TILE + 6 + Math.random() * 4, y: (s.y + 1) * TILE - 6, z: 10, vx: (Math.random() - .5) * 8, vy: 0, vz: 25, g: -10, t: 0, life: 1, c: '#ffb040', s: 1 }); break; }
        case 'chest': E.push({ y: Y, f: () => put(AR.chest[G.chests[s.i] ? 1 : 0], 0) }); break;
        case 'pillar': E.push({ y: Y, f: () => put(AR.pillar[s.v | 0], 2) }); break;
        case 'statue': E.push({ y: Y, f: () => put(AR.statue, 2) }); break;
      }
    }
    // 人
    const sit = P.sit;
    if (G.boat.on) this.boatEnt(G.boat, { sheet: G.sheet, d: P.d, me: true }, E, t);
    else {
      if (!G.boat.by && !G.boat.hidden) this.boatEnt(G.boat, null, E, t);
      const ox = P.x - Math.round(P.x), oy = P.y - Math.round(P.y), sub = f => () => { b.save(); b.translate(ox, oy); f(); b.restore(); };   // 自己按小数坐标画：跟着平滑的镜头走，不会一抖一抖
      const pd = P.pose && G.poseDraw[P.pose];
      if (!pd) sub(() => b.drawImage(AR.sh.s, Math.round(P.x - 5 - cx), Math.round(P.y - 3 - cy)))();
      if (pd) E.push({ y: P.y, f: sub(() => pd(this, { x: Math.round(P.x), y: Math.round(P.y), d: P.d, mv: P.mv, sheet: G.sheet, look: G.look, me: true }, cx, cy, t)) });   // 模块的姿势（游泳……）
      else if (P.pose === 'lie') E.push({ y: P.y, f: () => { b.save(); b.translate(Math.round(P.x - cx), Math.round(P.y - 6 - cy)); b.rotate(Math.PI / 2); b.drawImage(G.sheet, 0, 0, 20, 34, -17, -10, 20, 34); b.restore(); } });   // 躺在地上，头朝右
      else E.push({ y: sit ? (sit.y + sit.h) * TILE : P.y, f: sub(() => this.person(G.sheet, P.x, P.y, sit ? 0 : P.d, this.frameOf(P, t), P.act, G.fishing, sit ? -4 : 0)) });
      if (night > .2) L.push({ x: P.x - cx, y: P.y - 12 - cy, r: 50, a: .55 });
    }
    for (const r of G.others.values()) {
      if (!r.online || !r.has) continue;
      if (r.boat) { const bt = { x: r.bx, y: r.by, d: r.d }; this.boatEnt(bt, { sheet: r.sheet, d: r.d }, E, t); continue; }
      if (r.sw && G.poseDraw.swim) { E.push({ y: r.y, f: () => G.poseDraw.swim(this, { x: Math.round(r.x), y: Math.round(r.y), d: r.d, mv: r.mv, sheet: r.sheet, look: r.look }, cx, cy, t) }); continue; }   // 别人在游泳
      b.drawImage(AR.sh.s, Math.round(r.x - 5 - cx), Math.round(r.y - 3 - cy));
      E.push({ y: r.y, f: () => this.person(r.sheet, r.x, r.y, r.d, this.frameOf(r, t), r.act, r.fishing ? { x: r.fx, y: r.fy, phase: 'wait', t: 0 } : null, 0) });
      if (night > .2) L.push({ x: r.x - cx, y: r.y - 12 - cy, r: 44, a: .5 });
    }
    for (const n of G.npcs) {
      if (!n.out) continue; const sh = G.sheetFor(n.s.id, n.look);
      b.drawImage(AR.sh.s, Math.round(n.x - 5 - cx), Math.round(n.y - 3 - cy));
      E.push({ y: n.y, f: () => this.person(sh, n.x, n.y, n.d, n.mv > 1 ? [1, 0, 3, 0][Math.floor(n.anim) & 3] : 0, null, null, 0) });
    }
    G.pets?.drawWorld(this, E);
    for (const f of G.drawHooks) try { f(this, E); } catch (e) { console.error('模块画图出错', e); }
    E.sort((a, c) => a.y - c.y);
    for (const e of E) e.f();
    // 倒下的树
    for (const f of G.falls) {
      const ti = this.treeImg(f.v, f.seed, f.fruit), k2 = Math.min(1, f.t / .6), a = f.dir * k2 * k2 * 1.45;
      b.save(); b.globalAlpha = f.t > .6 ? Math.max(0, 1 - (f.t - .6) / .4) : 1; b.translate(Math.round(f.x - cx), Math.round(f.y - cy)); b.rotate(a); b.drawImage(ti.img, -ti.ax, -ti.ay); b.restore();
    }
    // 粒子
    for (const f of G.fx) { b.globalAlpha = Math.min(1, (f.life - f.t) * 4); b.fillStyle = f.c; b.fillRect(Math.round(f.x - cx), Math.round(f.y - f.z - cy), f.s, f.s); }
    b.globalAlpha = 1;
    // 白天的蝴蝶
    if (night < .3 && G.rainK < .3) for (let i = 0; i < 7; i++) {
      const h1 = hash(i, 1, 9), h2 = hash(i, 2, 9), bx = ((h1 * 2000 + Math.sin(t * .4 + i) * 60 + t * 6) % (bw + 40)) - 20, by = ((h2 * 1500 + Math.cos(t * .33 + i * 2) * 40) % (bh + 40)) - 20 + Math.sin(t * 5 + i) * 2;
      const c = ['#ffffff', '#f4c430', '#ffb0c0', '#a8d0ff'][i % 4], op = Math.sin(t * 14 + i) > 0;
      b.fillStyle = c; b.fillRect(Math.round(bx), Math.round(by), op ? 1 : 2, 2); b.fillRect(Math.round(bx) + (op ? 2 : 2), Math.round(by), op ? 1 : 2, 2); b.fillStyle = '#3a2a2a'; b.fillRect(Math.round(bx) + (op ? 1 : 1), Math.round(by), 1, 2);
    }
    // 雨
    if (G.rainK > .02 && this.weatherFx !== false) {
      const n = Math.round(160 * G.rainK); b.fillStyle = 'rgba(205,222,255,.6)';
      for (let i = 0; i < n; i++) { const h1 = hash(i, 1, 3), h2 = hash(i, 2, 3), X = ((h1 * (bw + 80) - t * 50 - h2 * 70) % (bw + 80) + bw + 80) % (bw + 80) - 40, Yy = ((h2 * (bh + 40) + t * (230 + h1 * 60)) % (bh + 40)) - 20; b.fillRect(Math.round(X), Math.round(Yy), 1, 3); b.fillRect(Math.round(X) - 1, Math.round(Yy) + 3, 1, 2); }
      b.fillStyle = 'rgba(220,235,255,.5)'; for (let i = 0; i < n / 4; i++) { const ph = (t * 3 + hash(i, 5, 3) * 9) % 1; if (ph > .3) continue; const X = hash(i, 6, Math.floor(t * 3 + hash(i, 5, 3) * 9)) * bw, Yy = hash(i, 7, Math.floor(t * 3 + hash(i, 5, 3) * 9)) * bh; b.fillRect(Math.round(X) - 1, Math.round(Yy), 3, 1); }
    }
    // 昼夜光照
    const amb = this.ambient(G.clock, G.rainK), dark = amb[0] + amb[1] + amb[2] < 755;
    if (dark) {
      const l = this.l, nf = clamp((1 - (amb[0] + amb[1] + amb[2]) / 765) * 1.9, 0, 1);
      l.globalCompositeOperation = 'source-over'; l.fillStyle = `rgb(${amb[0]},${amb[1]},${amb[2]})`; l.fillRect(0, 0, bw, bh);
      l.globalCompositeOperation = 'lighter';
      for (const q of L) { const c = q.c || '255,214,150', gr = l.createRadialGradient(q.x, q.y, 0, q.x, q.y, q.r); gr.addColorStop(0, `rgba(${c},${q.a * nf})`); gr.addColorStop(.5, `rgba(${c},${q.a * nf * .45})`); gr.addColorStop(1, `rgba(${c},0)`); l.fillStyle = gr; l.fillRect(q.x - q.r, q.y - q.r, q.r * 2, q.r * 2); }
      b.globalCompositeOperation = 'multiply'; b.drawImage(this.lc, 0, 0, bw, bh);
      b.globalCompositeOperation = 'lighter';
      for (const q of L) if (q.glow) { const gr = b.createRadialGradient(q.x, q.y, 0, q.x, q.y, q.glow); gr.addColorStop(0, `rgba(255,230,160,${.45 * nf})`); gr.addColorStop(1, 'rgba(255,230,160,0)'); b.fillStyle = gr; b.fillRect(q.x - q.glow, q.y - q.glow, q.glow * 2, q.glow * 2); }
      if (this.beam && night > .3) { const a0 = t * .7; b.fillStyle = `rgba(255,244,200,${.12 * nf})`; b.beginPath(); b.moveTo(this.beam.x, this.beam.y); b.arc(this.beam.x, this.beam.y, 260, a0, a0 + .22); b.closePath(); b.fill(); b.beginPath(); b.moveTo(this.beam.x, this.beam.y); b.arc(this.beam.x, this.beam.y, 260, a0 + Math.PI, a0 + Math.PI + .22); b.closePath(); b.fill(); }
      if (night > .5 && G.rainK < .5 && this.weatherFx !== false) for (let i = 0; i < 22; i++) {   // 萤火虫
        const h1 = hash(i, 1, 4), h2 = hash(i, 2, 4), X = ((h1 * 3000 + Math.sin(t * .5 + i) * 30) % bw), Yy = ((h2 * 2000 + Math.cos(t * .4 + i * 3) * 24) % bh), on = (Math.sin(t * 2 + i * 1.7) + 1) / 2;
        b.fillStyle = `rgba(200,255,120,${on * .9})`; b.fillRect(Math.round(X), Math.round(Yy), 1, 1); b.fillStyle = `rgba(200,255,120,${on * .25})`; b.fillRect(Math.round(X) - 1, Math.round(Yy) - 1, 3, 3);
      }
      b.globalCompositeOperation = 'source-over';
    }
    this.beam = null;
    // 光标 / 建造预览
    this.overlay(t, cx, cy);
    this.keycap(t, cx, cy);
    // 物品弹出
    for (const q of this.pops) q.t += dt; this.pops = this.pops.filter(q => q.t < 1.1);
    this.pops.forEach((q, n) => { const y = Math.round(P.y - 40 - cy - q.t * 14 - n * 2), x = Math.round(P.x - 8 - cx + (n - (this.pops.length - 1) / 2) * 14); b.globalAlpha = Math.min(1, (1.1 - q.t) * 4); b.drawImage(AR.icon[q.k], x, y); this.num('+' + q.n, x + 14, y + 10); b.globalAlpha = 1; });
    // 放大到屏幕
    this.ctx.imageSmoothingEnabled = false;
    this.ctx.drawImage(this.buf, 0, 0);
    this.bubbles(t);
    if ((this.mmT -= dt) <= 0) { this.mmT = .25; this.minimap(); }
  }
  near(x, y) { const p = this.g.p; return Math.abs(p.x - x * TILE - 8) < 10 && Math.abs(p.y - y * TILE - 12) < 8 && p.mv > 1; }
  shk(i, t) { const s = this.g.shake.get(i); return s != null && t - s < .25 ? Math.round(Math.sin((t - s) * 70) * 1.2) : 0; }
  tree(o, x, y, sx, sy, E, t, P) {
    const G = this.g, b = this.b, AR = this.art, ti = G.treeInfo(o), Y = y * TILE + 15, bx = sx + 8, by = sy + 15;
    if (ti.stump) { E.push({ y: Y - 1, f: () => b.drawImage(AR.stump, bx - 8, by - 12) }); return; }
    if (ti.stage < 2) { const im = AR.sap[ti.stage]; E.push({ y: Y - 1, f: () => b.drawImage(im, bx - im.width / 2, by - im.height + 2) }); return; }
    const im = this.treeImg(ti.v, o.n ? o.n.s : 7, ti.fruit), sh = this.shk(o.i, t);
    b.drawImage(ti.v === 'palm' ? AR.sh.m : AR.sh.l, bx - (ti.v === 'palm' ? 8 : 13), by - 4);
    const c = im.canopy, rx0 = bx - im.ax + c[0], rx1 = bx - im.ax + c[2], ry0 = by - im.ay + c[1], ry1 = by - im.ay + c[3];
    const behind = this.folk.some(q => { const px = q.x - this.cx, py = q.y - 14 - this.cy; return px > rx0 && px < rx1 && py > ry0 && py < ry1 && q.y < Y; });
    E.push({ y: Y, f: () => { if (behind) b.globalAlpha = .5; b.drawImage(im.img, bx - im.ax + sh, by - im.ay); b.globalAlpha = 1; } });
  }
  dock(x, y, sx, sy) {
    const b = this.b; b.drawImage(this.art.plank, sx, sy);
    const W = this.g.W;
    if (W.type(x, y + 1) !== T.DOCK && !W.land(x, y + 1)) { b.fillStyle = '#5e3b22'; b.fillRect(sx, sy + 16, 16, 2); b.fillStyle = '#3b2416'; b.fillRect(sx + 1, sy + 16, 3, 5); b.fillRect(sx + 12, sy + 16, 3, 5); }
    if (W.type(x - 1, y) !== T.DOCK) { b.fillStyle = '#3b2416'; b.fillRect(sx - 1, sy, 1, 16); }
    if (W.type(x + 1, y) !== T.DOCK) { b.fillStyle = '#3b2416'; b.fillRect(sx + 16, sy, 1, 16); b.fillStyle = 'rgba(20,40,60,.35)'; b.fillRect(sx + 17, sy + 2, 2, 16); }
  }
  frameOf(r, t) {
    if (r.act) { if (r.act.frame != null) return r.act.frame; return r.act.t < r.act.dur * .45 ? 4 : 5; }
    if (r.waveT > 0) return 6;
    if (r === this.g.p && this.g.fishing) return 5;
    if (r.mv > 1) return [1, 0, 3, 0][Math.floor(r.anim) & 3];
    return 0;
  }
  person(sheet, x, y, d, f, act, fishing, oy) {
    const b = this.b, X = Math.round(x - 8 - this.cx), Y = Math.round(y - 25 - this.cy + oy), tl = this.art.tools;
    if (act?.tool && (SWING[act.tool] || tl[act.tool]?.swing)) return this.swing(sheet, X, Y, d, act);
    const tool = act?.tool ? tl[act.tool] : fishing ? tl.rod : null;
    let tp = null;
    if (tool) {
      const can = act?.tool === 'can', up = f === 4 && !fishing;
      if (d === 0) tp = up ? [tool.up, X + 1, Y - 11, 1] : [can ? tool.up : tool.down, X, Y + 13, 0];
      else if (d === 3) tp = up ? [tool.up, X + 1, Y - 11, 1] : [tool.up, X, Y - 12, 1];
      else if (d === 1) tp = up ? [tool.up, X + 5, Y - 10, 0] : [can ? tool.up : tool.left, X - 12, Y + 7, 0];
      else tp = up ? [tool.up, X - 5, Y - 10, 0] : [can ? tool.up : tool.right, X + 12, Y + 7, 0];
    }
    if (tp && tp[3]) b.drawImage(tp[0], tp[1], tp[2]);
    b.drawImage(sheet, f * 20, d * 34, 20, 34, X - 2, Y - 6, 20, 34);
    if (tp && !tp[3]) b.drawImage(tp[0], tp[1], tp[2]);
    if (fishing) {
      const tip = d === 0 ? [X + 9, Y + 27] : d === 3 ? [X + 9, Y - 12] : d === 1 ? [X - 12, Y + 8] : [X + 27, Y + 8];
      const bx = Math.round(fishing.x - this.cx), by = Math.round(fishing.y - this.cy + (fishing.phase === 'bite' ? 2 : Math.sin(this.g.T0 * 3) * .8));
      b.strokeStyle = 'rgba(255,255,255,.65)'; b.lineWidth = 1; b.beginPath(); b.moveTo(tip[0] + .5, tip[1] + .5); b.quadraticCurveTo((tip[0] + bx) / 2, Math.max(tip[1], by) + 6, bx + .5, by + .5); b.stroke();
      b.fillStyle = '#e83a2a'; b.fillRect(bx - 1, by - 2, 3, 2); b.fillStyle = '#ffffff'; b.fillRect(bx - 1, by, 3, 1);
      if (fishing.phase === 'bite') { b.fillStyle = 'rgba(255,255,255,.7)'; const rr = 3 + (this.g.T0 * 8 % 4); b.fillRect(bx - rr, by + 2, rr * 2 + 1, 1); }
    }
  }
  // 抡工具（砍树、挖矿）：几个关键帧，见下面；砍中时停住、出一道白色挥痕和火星
  swing(sheet, X, Y, d, act) {
    if (this.art.tools[act.tool].swing) return Renderer.prototype.swingPose.call(this, sheet, X, Y, d, act);   // 走原型：Studio 动画页借这个方法画，this 不是真的 Renderer
    const b = this.b, S = SWING[act.tool], img = this.art.tools[act.tool].up, A = act.at ?? .55, u = Math.min(1, act.t / act.dur);
    // 像素游戏的抡斧头：不是平滑转动，而是几个干脆的关键帧——举起 → 举过头顶停一下（蓄力）→ 挥到一半 → 砍到前面低处停住 → 收回
    // th：工具和「竖直朝上」的夹角（度），正数往前；lift：双手举高了多少（0～1）
    let th, lift, hit = 0;
    if (u < A * .3) { th = S.raise; lift = .6; }
    else if (u < A * .8) { th = S.back; lift = 1; }
    else if (u < A) { th = S.mid; lift = .2; }
    else if (u < A + .25) { th = S.hit; lift = 0; hit = 1 - (u - A) / .25; }
    else { th = S.end; lift = 0; }
    const f = lift > .4 ? 4 : 5, side = d === 1 || d === 2, dir = d === 1 ? -1 : 1;
    const nudge = hit > .4 ? 1 : 0;                                             // 砍中那一下身子往前一顶
    const bx = X + (side ? dir * nudge : 0), by = Y + (d === 0 ? nudge : d === 3 ? -nudge : 0);
    const ly = Math.round(lift * 10), pv = side ? [bx + 8 + dir * Math.round(2 - lift * 3), by + 13 - ly] : d === 0 ? [bx + 8, by + 14 - ly] : [bx + 8, by + 6 - ly];   // 握把在哪（手的位置）
    if (d === 3) th = Math.min(th, 25);                                        // 背对镜头：斧头往前（画面上方）砍，从头顶上露出来
    const r = th * Math.PI / 180, L = 13;
    let behind, head;
    const draw = () => {
      b.save(); b.translate(pv[0], pv[1]);
      if (side) { b.scale(dir, 1); b.rotate(r); b.scale(-1, 1); }                // 刃朝砍下去的方向
      else { const s = Math.cos(r) + (d === 0 ? -.5 : .5) * Math.sin(r); b.scale(1, Math.abs(s) < .12 ? (s < 0 ? -.12 : .12) : s); }   // 朝上、朝下：工具往前后转，画成拉长、压扁
      b.drawImage(img, -8, -13); b.restore();
    };
    if (side) { behind = th < 0; head = [pv[0] + dir * Math.sin(r) * L, pv[1] - Math.cos(r) * L]; }
    else { const fw = Math.sin(r); behind = d === 0 ? fw < 0 : fw > 0; head = [pv[0], pv[1] - (Math.cos(r) + (d === 0 ? -.5 : .5) * fw) * L]; }
    if (behind) draw();
    b.drawImage(sheet, f * 20, d * 34, 20, 34, bx - 2, by - 6, 20, 34);
    if (!behind) draw();
    if (u >= A * .8 && u < A + .12) {                                            // 挥痕：一道白色的弧，砍中后很快淡掉
      const al = u < A ? .6 : 1 - (u - A) / .12;
      b.save(); b.globalAlpha = .55 * al; b.strokeStyle = '#ffffff'; b.lineWidth = 2; b.beginPath();
      if (side) { const a0 = (S.back + 20 - 90) * Math.PI / 180, a1 = (th - 90) * Math.PI / 180; if (dir > 0) b.arc(pv[0], pv[1], L - 2, a0, a1); else b.arc(pv[0], pv[1], L - 2, Math.PI - a1, Math.PI - a0); }
      else { const y0 = d === 0 ? pv[1] - 4 : pv[1] + 6; b.moveTo(head[0] - 3, y0); b.quadraticCurveTo(head[0] - 5, (y0 + head[1]) / 2, head[0], head[1]); }
      b.stroke(); b.restore();
    }
    if (hit > .3) {                                                             // 砍中的地方一颗小火星
      const hx = Math.round(head[0]), hy = Math.round(head[1]), k = hit > .7 ? 3 : 2;
      b.fillStyle = act.tool === 'pick' ? '#fff3b0' : '#ffffff';
      b.fillRect(hx - k, hy, k * 2 + 1, 1); b.fillRect(hx, hy - k, 1, k * 2 + 1);
    }
  }
  // 按 SWING_KEYS / SWEEP_KEYS 画一帧（斧头、镐、镰刀）。k：第几个关键帧；时间分段和旧的一样，act.at 是砍中的时刻
  swingPose(sheet, X, Y, d, act) {
    const b = this.b, P = this.art.tools[act.tool].swing, A = act.at ?? .55, u = Math.min(1, act.t / act.dur);
    const pour = act.tool === 'can';                                                    // 浇水：没有残影、不往前顶
    const keys = keysFor(act.tool)[['down', 'left', 'right', 'up'][d]], ends = keyEnds(act.tool, A);
    let k = 0; while (k < 4 && u >= ends[k]) k++;
    const hit = k === 3 && !pour ? 1 - (u - A) / .25 : 0, side = d === 1 || d === 2, dir = d === 1 ? -1 : 1;
    const nudge = hit > .5 ? 1 : 0;                                                     // 砍中那一下身子往前一顶
    const bx = X + (side ? dir * nudge : 0), by = Y + (d === 0 ? nudge : d === 3 ? -nudge : 0);
    const at = ([, t, hx, hy]) => { const o = P[t]; return [Math.round(bx + hx - o.g[0]), Math.round(by + hy - o.g[1])]; };
    const tool = (key, alpha) => { if (!key[1]) return; const [x, y] = at(key); if (alpha < 1) { b.save(); b.globalAlpha = alpha; } b.drawImage(alpha < 1 ? P[key[1]].w : P[key[1]].c, x, y); if (alpha < 1) b.restore(); };
    const cur = keys[k];
    // 残影：下劈和刚砍中时，上一张斧头的位置留一道淡白的影子，看着有速度
    const ghost = pour ? null : k === 2 ? keys[1] : k === 3 && hit > .6 ? keys[2] : null;
    const water = () => {                                                              // 莲蓬头往下滴水：几道水珠一直往下落（壶在身后时先画，被身子挡住）
      if (!pour || k !== 3) return;
      const [x, y] = at(cur), e = P[cur[1]].e, ex = Math.round(x + e[0]), ey = Math.round(y + e[1]), ph = u * 60;
      for (let i = 0; i < 4; i++) { const fy = (ph + i * 2.5) % 10, fx = ex + (i % 2 ? 1 : -1) * (i > 1 ? 2 : 0) + (side ? dir * Math.round(fy * .2) : 0);
        b.fillStyle = i % 2 ? '#8fd0ff' : '#e4f6ff'; b.fillRect(fx, Math.round(ey + fy), 1, 2); }
    };
    if (ghost && !ghost[4]) tool(ghost, .4);
    if (!cur[4]) tool(cur, 1);
    if (!cur[4]) water();
    b.drawImage(sheet, cur[0] * 20, d * 34, 20, 34, bx - 2, by - 6, 20, 34);
    if (ghost && ghost[4]) tool(ghost, .4);
    if (cur[4]) tool(cur, 1);
    if (cur[4]) water();
    if (hit > .2 && cur[1]) {                                                         // 砍中的地方一颗火星，几粒碎屑往外蹦
      const [x, y] = at(cur), e = P[cur[1]].e, ex = Math.round(x + e[0]), ey = Math.round(y + e[1]), s = hit > .7 ? 2 : 1, t = 1 - hit;
      const FX = { pick: ['#fff3b0', '#9a9aa8'], sickle: ['#ffffff', '#e2f59a'], hoe: [null, '#8a5a34'], shovel: [null, '#8a5a34'] }, [spark, chip] = FX[act.tool] || ['#ffffff', '#c98a3e'];   // 火星、碎屑的颜色；镰刀是刀尖一闪、溅浅色草屑（深绿在草地上看不见）；锄头、铲子只溅土
      if (spark) { b.fillStyle = spark; b.fillRect(ex - s, ey, s * 2 + 1, 1); b.fillRect(ex, ey - s, 1, s * 2 + 1); }
      b.fillStyle = chip;
      for (const [vx, vy] of [[3, -5], [-2, -6], [5, -2]]) b.fillRect(Math.round(ex + (side ? dir : 1) * vx * t * 2), Math.round(ey + vy * t * 2 + 9 * t * t), 1, 1);
    }
  }
  boatEnt(bt, rider, E, t) {
    const b = this.b, B = this.art.boat, bob = Math.round(Math.sin(t * 2.2) * .7), side = bt.d === 1 || bt.d === 2;
    const im = side ? (bt.d === 1 ? B.sideL : B.side) : B.up, x = Math.round(bt.x - this.cx), y = Math.round(bt.y - this.cy) + bob;
    const X = side ? x - 20 : x - 11, Y = side ? y - 16 : y - 28;
    E.push({ y: bt.y + 4, f: () => {
      b.drawImage(im[0], X, Y);
      if (rider) b.drawImage(rider.sheet, 0, rider.d * 34, 20, 34, x - 10, (side ? y - 30 : y - 28), 20, 34);
      b.drawImage(im[1], X, Y);
    } });
    if (this.g.night() > .2 && rider) this.lights.push({ x, y: y - 10, r: 48, a: .6 });
  }
  overlay(t, cx, cy) {
    const G = this.g, b = this.b, bd = G.build;
    if (bd && bd.x != null) {
      const x = bd.x * TILE - cx, y = bd.y * TILE - cy, w = (bd.w || 1) * TILE, h = (bd.h || 1) * TILE;
      if (!bd.demolish) {
        const img = this.ghost(bd.k); if (img) { b.globalAlpha = .62; b.drawImage(img, Math.round(x + (w - img.width) / 2), y + h - img.height + 2); b.globalAlpha = 1; }
        b.fillStyle = bd.ok ? 'rgba(120,255,140,.32)' : 'rgba(255,90,80,.36)'; b.fillRect(x, y, w, h);
      }
      this.corners(x, y, w, h, bd.demolish ? (bd.ok ? '#ffd860' : 'rgba(255,255,255,.5)') : bd.ok ? '#c8ffc8' : '#ffb0a8');
      return;
    }
  }
  // 头顶的「E」键帽：画在能交互的东西上方，轻轻上下浮动
  keycap(t, cx, cy) {
    const G = this.g, k = G.hintObj; if (!k || this.g.ui.touch) return;
    let x = k.tx * TILE + 8, y = k.ty * TILE - 6;
    if (k.r?.top != null) { x = k.r.x ?? x; y = k.r.top - 3; }
    else if (k.kind === 'chop' || k.kind === 'shake') y = k.ty * TILE - 36;
    else if ((k.kind === 'npc' || k.kind === 'friend') && k.o) { x = k.o.x; y = k.o.y - 38; }
    else if (k.kind === 'boat') { x = G.boat.x; y = G.boat.y - 24; }
    else if (k.kind === 'struct' && k.s) { x = (k.s.x + (k.s.w || 1) / 2) * TILE; y = k.s.y * TILE - 22; }
    const b = this.b, X = Math.round(x - 5 - cx), Y = Math.round(y - 11 - cy + Math.sin(t * 4) * 1.2);
    b.fillStyle = '#2a1a10'; b.fillRect(X + 1, Y, 9, 11); b.fillRect(X, Y + 1, 11, 9);          // 描边
    b.fillStyle = '#c8b48a'; b.fillRect(X + 1, Y + 1, 9, 9);                                       // 键帽侧面
    b.fillStyle = '#fff8e6'; b.fillRect(X + 1, Y + 1, 9, 7);                                       // 键帽顶面
    b.fillStyle = '#3a2210'; b.fillRect(X + 4, Y + 2, 1, 5); b.fillRect(X + 4, Y + 2, 3, 1); b.fillRect(X + 4, Y + 4, 3, 1); b.fillRect(X + 4, Y + 6, 3, 1);   // E
  }
  corners(x, y, w, h, c) { const b = this.b; b.fillStyle = c; for (const [px, py, sx, sy] of [[x, y, 1, 1], [x + w - 1, y, -1, 1], [x, y + h - 1, 1, -1], [x + w - 1, y + h - 1, -1, -1]]) { b.fillRect(px + (sx < 0 ? -3 : 0), py, 4, 1); b.fillRect(px, py + (sy < 0 ? -3 : 0), 1, 4); } }
  ghost(k) {
    const AR = this.art;
    return { house: this.houseImg(A.ROOFS[0], false), lamp: AR.lamp[0], bench: AR.bench, sign: AR.sign, fence: AR.fence[0], flowerbed: AR.flowerbed[0], scarecrow: AR.scarecrow, sprinkler: AR.sprinkler, well: AR.well, windmill: AR.windmill, lighthouse: AR.lighthouse[0], campfire: AR.campfire, path: AR.path[0], sapling: AR.sap[0] }[k];
  }
  num(s, x, y) {
    const b = this.b; let cx = x;
    for (const ch of s) {
      if (ch === '+') { b.fillStyle = '#2a1d1b'; b.fillRect(cx, y + 1, 5, 3); b.fillRect(cx + 1, y, 3, 5); b.fillStyle = '#fff'; b.fillRect(cx + 1, y + 2, 3, 1); b.fillRect(cx + 2, y + 1, 1, 3); cx += 5; continue; }
      const d = DIGITS[+ch]; if (!d) continue;
      b.fillStyle = '#2a1d1b'; b.fillRect(cx - 1, y - 1, 5, 7);
      b.fillStyle = '#fff'; for (let i = 0; i < 15; i++) if (d[i] === '1') b.fillRect(cx + (i % 3), y + ((i / 3) | 0), 1, 1);
      cx += 4;
    }
  }
  bubbles(t) {
    const G = this.g, list = [], add = (key, text, wx, wy, kind) => { const [x, y] = this.toScreen(wx, wy); if (x > -200 && y > -60 && x < innerWidth + 200 && y < innerHeight + 60) list.push({ key, text, x, y, kind }); };
    const p = G.p, px = p.x, py = G.boat.on ? p.y - 8 : p.y;
    if (G.fishing?.phase === 'bite') add('me', '！', px, py - 34, 'bub alert');
    else if (G.say.t > 0) add('me', G.say.text, px, py - 34, 'bub mine');
    for (const r of G.others.values()) {
      if (!r.online || !r.has) continue; const x = r.boat ? r.bx : r.x, y = r.boat ? r.by - 8 : r.y;
      if (r.sayT > 0) add('p' + r.name, r.say, x, y - 34, 'bub'); else if (this.showNames) add('p' + r.name, r.nick || r.name, x, y - 32, 'tag friend');
    }
    for (const n of G.npcs) {
      if (!n.out) continue; const d = Math.hypot(n.x - px, n.y - py);
      if (n.s.say && n.s.say.until > t) add('n' + n.s.id, n.s.say.text, n.x, n.y - 34, 'bub'); else if (d < 70 && this.showNames) add('n' + n.s.id, n.name, n.x, n.y - 32, 'tag');
    }
    for (const s of G.structs) if (s.k === 'sign' && s.text) { const x = (s.x + .5) * TILE, y = s.y * TILE; if (Math.hypot(x - px, y - py) < 90) add('s' + s.id, s.text.length > 16 ? s.text.slice(0, 16) + '…' : s.text, x, y - 12, 'bub sign'); }
    G.pets?.bubbles(add, t);
    G.ui.bubbles(list);
  }
  minimap() {
    const G = this.g, c = document.getElementById('mm'); if (!c || c.offsetParent === null) return;
    const g = c.getContext('2d'), sx = c.width / MW, sy = c.height / MH;
    g.imageSmoothingEnabled = false; g.drawImage(G.W.cv.mini, 0, 0, c.width, c.height);
    for (const s of G.structs) { if (DEFS[s.k].floor || s.k === 'pillar') continue; g.fillStyle = s.k === 'house' ? (s.roof || '#b8483a') : s.k === 'shop' ? '#e85a4a' : '#8a5a32'; g.fillRect(s.x * sx, s.y * sy, Math.max(2, s.w * sx), Math.max(2, s.h * sy)); }
    const dot = (x, y, col, r = 3) => { g.fillStyle = '#2a1d1b'; g.fillRect(x * sx / TILE - r - 1, y * sy / TILE - r - 1, r * 2 + 2, r * 2 + 2); g.fillStyle = col; g.fillRect(x * sx / TILE - r, y * sy / TILE - r, r * 2, r * 2); };
    if (!G.boat.on && !G.boat.by && !G.boat.hidden) dot(G.boat.x, G.boat.y, '#a06c3c', 2);
    for (const r of G.others.values()) if (r.online && r.has) dot(r.boat ? r.bx : r.x, r.boat ? r.by : r.y, r.look?.shirt || '#7fd8c0');
    dot(G.p.x, G.p.y, '#ffffff');
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1; g.strokeRect(this.cx * sx / TILE + .5, this.cy * sy / TILE + .5, this.bw * sx / TILE, this.bh * sy / TILE);
  }
}
