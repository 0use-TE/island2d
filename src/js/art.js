// 像素美术：全部素材在这里用代码一笔一笔"画"出来（原创，不依赖外部图片）
import { hash, bayer, rgb, dark, light, mix, clamp, rng } from './util.js';
import { ITEMS } from './core/registry.js';

// ---------------------------------------------------------------- 像素画板
const CC = new Map();
export function pc(c, a = 255) {
  if (!c) return 0; if (typeof c === 'number') return c;
  const k = c + a; let v = CC.get(k);
  if (v == null) { const [r, g, b] = rgb(c); v = ((a << 24) | (b << 16) | (g << 8) | r) >>> 0; CC.set(k, v); }
  return v;
}
export class P {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint32Array(w * h); }
  set(x, y, c) { x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; this.d[y * this.w + x] = pc(c); }
  get(x, y) { x = Math.floor(x); y = Math.floor(y); return (x < 0 || y < 0 || x >= this.w || y >= this.h) ? 0 : this.d[y * this.w + x]; }
  rect(x, y, w, h, c) { const v = pc(c); for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, v); return this; }
  ell(cx, cy, rx, ry, c) { const v = pc(c); for (let j = Math.floor(cy - ry); j <= cy + ry; j++) for (let i = Math.floor(cx - rx); i <= cx + rx; i++) if (((i + .5 - cx) / rx) ** 2 + ((j + .5 - cy) / ry) ** 2 <= 1) this.set(i, j, v); return this; }
  disc(cx, cy, r, c) { return this.ell(cx, cy, r, r, c); }
  line(x0, y0, x1, y1, c) {
    const v = pc(c); x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy;
    for (; ;) { this.set(x0, y0, v); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
    return this;
  }
  map(rows, x0, y0, pal) { rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const c = pal[r[i]]; if (c) this.set(x0 + i, y0 + j, c); } }); return this; }
  outline(c, diag = false) {
    const v = pc(c), o = new Uint32Array(this.d), w = this.w, h = this.h;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (this.d[y * w + x]) continue;
      const n = (i, j) => i >= 0 && j >= 0 && i < w && j < h && this.d[j * w + i] && this.d[j * w + i] !== v;
      if (n(x - 1, y) || n(x + 1, y) || n(x, y - 1) || n(x, y + 1) || (diag && (n(x - 1, y - 1) || n(x + 1, y - 1) || n(x - 1, y + 1) || n(x + 1, y + 1)))) o[y * w + x] = v;
    }
    this.d = o; return this;
  }
  blit(q, x0, y0) { for (let y = 0; y < q.h; y++) for (let x = 0; x < q.w; x++) { const v = q.d[y * q.w + x]; if (v) this.set(x0 + x, y0 + y, v); } return this; }
  flip() { const q = new P(this.w, this.h); for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) q.d[y * this.w + x] = this.d[y * this.w + this.w - 1 - x]; return q; }
  rot90() { const q = new P(this.h, this.w); for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) q.d[x * q.w + (q.w - 1 - y)] = this.d[y * this.w + x]; return q; }
  canvas() {
    const c = document.createElement('canvas'); c.width = this.w; c.height = this.h;
    c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(this.d.buffer.slice(0)), this.w, this.h), 0, 0); return c;
  }
}

// 光从左上方来
const L = (() => { const v = [-.52, -.66, .54], n = Math.hypot(...v); return v.map(x => x / n); })();
// 一团团的球体光照（树冠、石头、灌木、果子……），带有序抖动，颜色从深到浅
export function blob(p, clumps, rmp, o = {}) {
  const R = rmp.map(c => pc(c)), n = R.length, w = p.w, h = p.h;
  const rank = new Int16Array(w * h).fill(-1), lv = new Float32Array(w * h);
  const order = clumps.map((c, i) => ({ ...c, i })).sort((a, b) => a.y - b.y);
  const rough = o.rough ?? 0, seed = o.seed ?? 1, flat = o.flat ?? 1, jit = o.jit ?? .07;
  order.forEach((c, k) => {
    const rx = c.r, ry = c.ry ?? c.r, ph = hash(c.i, 3, seed) * 6.28, ph2 = hash(c.i, 4, seed) * 6.28;
    for (let y = Math.floor(c.y - ry * 1.3); y <= c.y + ry * 1.3; y++) for (let x = Math.floor(c.x - rx * 1.3); x <= c.x + rx * 1.3; x++) {
      if (x < 0 || y < 0 || x >= w || y >= h) continue;
      const dx = (x + .5 - c.x) / rx, dy = (y + .5 - c.y) / ry, a = Math.atan2(dy, dx);
      const edge = 1 + rough * (.6 * Math.sin(a * 7 + ph) + .4 * Math.sin(a * 12 + ph2));
      const d = Math.hypot(dx, dy) / edge; if (d > 1) continue;
      const nz = Math.sqrt(1 - d * d) * flat, nl = Math.hypot(dx / edge, dy / edge, nz) || 1;
      let l = ((dx / edge) * L[0] + (dy / edge) * L[1] + nz * L[2]) / nl;
      l = l * .55 + .45 + (c.b || 0) + jit * (hash(x, y, seed + 7) - .5) - (o.ao ?? 0) * (y / h);
      rank[y * w + x] = k; lv[y * w + x] = l;
    }
  });
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, k = rank[i]; if (k < 0) continue;
    let l = lv[i];
    if ((y + 1 < h && rank[i + w] > k) || (x + 1 < w && rank[i + 1] > k) || (x > 0 && rank[i - 1] > k)) l -= o.crease ?? .16;   // 前面那团的边缘压出一道阴影
    const q = clamp(Math.round(l * (n - 1) + (bayer(x, y) - .5) * (o.dither ?? .8)), o.min ?? 1, n - 1);
    p.d[i] = R[q];
  }
  return p;
}

// ---------------------------------------------------------------- 调色板
export const PAL = {
  ol: '#2a1d1b',
  leaf: ['#173326', '#1f4a2e', '#2b6233', '#3c7d38', '#559a3f', '#79b84b', '#a5d460'],
  leafB: ['#173326', '#1d4a33', '#286640', '#358352', '#4c9f5c', '#72bd68', '#a2d982'],
  pine: ['#0f2a26', '#163d33', '#1f5240', '#2a6849', '#3a8052', '#57995e'],
  palm: ['#1a3b22', '#24572b', '#2f7432', '#48913a', '#6eaf44', '#9ccb56'],
  bark: ['#2f1d15', '#4a2f1f', '#6a4529', '#8a5d36', '#a87746'],
  rock: ['#2c2b36', '#43444f', '#5c5f69', '#7a7d84', '#9b9da0', '#c2c2bd'],
  sand: '#ecd59d', grass: '#5fa043',
  wood: ['#3b2416', '#5e3b22', '#80522e', '#a06c3c', '#bf8a52', '#dcae74'],
  stone: ['#3c3a40', '#57555b', '#74727a', '#918f95', '#b2b0ae'],
};

// ---------------------------------------------------------------- 人物
// 16×32 一帧，脚底在第 29 行。行：0 下 1 左 2 右 3 上；列：0 站 1 走A 2 站 3 走B 4 举起 5 落下 6 挥手
// 手绘的像素模板（窄身子、大圆头、点状眼睛），按层叠起来，最后用相邻颜色的深色描一圈边
export const FW = 16, FH = 32;
export const LOOK_OPTS = {
  hs: ['短发', '长发', '丸子头', '刺猬头', '波波头', '马尾', '寸头', '卷发', '中分', '逗号刘海', '齐刘海长发', '双马尾', '狼尾', '背头', '飞机头', '大波浪', '爆炸头'],
  bs: ['自然', '粗眉', '细眉', '挑眉', '八字眉', '无'],
  ss: ['T 恤', '长袖', '背心', '条纹衫', '背带裤', '连衣裙'],
  ps: ['长裤', '短裤', '裙子'],
  hat: ['不戴', '草帽', '毛线帽', '发带'],
  acc: ['无', '眼镜', '墨镜', '雀斑', '胡子'],
  ey: ['圆眼', '睫毛', '笑眼', '大眼', '困倦', '锐利'],
  sex: ['男', '女'],
};
export const LOOK_DEF = { skin: '#f0c8a8', hair: '#3a2617', hs: 0, eye: '#3a2a20', shirt: '#a8473a', ss: 0, pants: '#4a4438', ps: 0, shoes: '#5a3a26', hat: 0, acc: 0, ey: 0, sex: 0, bs: 0, brow: '', beard: '' };
// 身体（从第 3 行开始）。S 皮肤 s 皮肤暗 E 眼睛 W 领口 C 上衣 c 上衣暗 A/a 袖子 K/k 小臂 N/n 手 P/p 裤子
const BODY = {
  D: ['.....SSSSSS.....', '....SSSSSSSS....', '...SSSSSSSSSS...', '...SSSSSSSSSS...', '...SSSSSSSSSS...', '...SSSSSSSSSs...', '...SSESSSSESs...',
    '...SSESSSSESs...', '...SSSSSSSSSs...', '....SSSSSSSs....', '.....ssssss.....', '......ssss......', '....CCCWWCCc....', '...aCCCCCCCca...',
    '..AaCCCCCCCcAa..', '..AaCCCCCCCcAa..', '..KkCCCCCCCcKk..', '..KkccccccccKk..', '..NnPPPPPPPpNn..', '..nnPPPPPPPpnn..', '....PPPPPPPp....'],
  U: ['.....SSSSSS.....', '....SSSSSSSS....', '...SSSSSSSSSS...', '...SSSSSSSSSS...', '...SSSSSSSSSS...', '...SSSSSSSSSs...', '...SSSSSSSSSs...',
    '...SSSSSSSSSs...', '...SSSSSSSSSs...', '....SSSSSSSs....', '.....ssssss.....', '......ssss......', '....CCCCCCCc....', '...aCCCCCCCca...',
    '..AaCCCCCCCcAa..', '..AaCCCCCCCcAa..', '..KkCCCCCCCcKk..', '..KkccccccccKk..', '..NnPPPPPPPpNn..', '..nnPPPPPPPpnn..', '....PPPPPPPp....'],
  L: ['......SSSSS.....', '....SSSSSSSS....', '...SSSSSSSSSS...', '...SSSSSSSSSS...', '..SSSSSSSSSSS...', '..SSSSSSSSSSs...', '..SESSSSSSSSs...',
    '.SSESSSSSSSs....', '..SSSSSSSSSs....', '...SSSSSSSs.....', '....sssss.......', '......sss.......', '.....CCCCc......', '.....CCCCCc.....',
    '.....CCCCCc.....', '.....CCCCCc.....', '.....CCCCCc.....', '.....cccccc.....', '.....PPPPPp.....', '.....PPPPPp.....', '.....PPPPPp.....'],
};
// 腿（从第 24 行开始）：站、走 A、走 B。B/b 鞋
const LEGS = {
  F: [['....PPp..PPp....', '....PPp..PPp....', '....PPp..PPp....', '....BBb..BBb....', '...BBBb..BBBb...', '...bbbb..bbbb...'],
      ['....PPp..PPp....', '....PPp..PPp....', '...BBBb..PPp....', '...bbbb..PPp....', '.........BBBb...', '.........bbbb...'],
      ['....PPp..PPp....', '....PPp..PPp....', '....PPp..BBBb...', '....PPp..bbbb...', '...BBBb.........', '...bbbb.........']],
  S: [['.....PPPPp......', '.....PPPPp......', '.....PPPPp......', '....BBBBBb......', '...BBBBBBb......', '...bbbbbbb......'],
      ['.....PPPPp......', '....PPp.PPp.....', '...PPp...PPp....', '..BBBb...PPp....', '.BBBBb...BBBb...', '.bbbbb...bbbb...'],
      ['.....PPPPp......', '.....PPpPp......', '....PPp.PPp.....', '...BBBb.BBBb....', '..BBBBb.BBBb....', '..bbbbb.bbbb....']],
};
// 头发顶（F 正面 / S 侧面朝左 / B 背面），从第 0 行开始。H 发色 L 亮 D 暗
const CAPS = {
  short: {
    F: ['................', '.....HHHHHH.....', '...HHHLLHHHHH...', '..HHHLLLHHHHHH..', '..HHLLHHHHHHHH..', '..HHLHHHHHHHDH..', '..HHHHHDHHHDHH..',
      '..HHHD.DHHD.DH..', '..HHD...HD...H..', '..HD........DH..', '..H..........H..'],
    S: ['................', '......HHHHH.....', '....HHHLLHHHH...', '...HHLLLHHHHHH..', '..HHLLHHHHHHHHH.', '..HHLHHHHHHHHHH.', '..HDHHDHHHHHHHH.',
      '..D..D.DHHHHHHH.', '.......DHHHHHHD.', '........D..HHD..', '...........DD...'],
    B: ['................', '.....HHHHHH.....', '...HHHLLHHHHH...', '..HHHLLLHHHHHH..', '..HHLLHHHHHHHH..', '..HHLHHHHHHHHH..', '..HHHHHHHHHHHH..',
      '..HHHHHHHHHHHH..', '..HDHHHDHHHDHH..', '..HHDHHHDHHHDH..', '...HHHDHHHDHH...', '....HHHHHHHH....'],
  },
  buzz: {
    F: ['................', '................', '.....HHHHHH.....', '....HHLLHHHH....', '...HHLHHHHHHH...', '...HHHHHHHHHH...', '...HH......HH...', '...H........H...'],
    S: ['................', '................', '......HHHHH.....', '....HHLLHHHH....', '...HHLHHHHHHH...', '...HHHHHHHHHH...', '...H....HHHHH...', '.........HHHH...', '..........HH....'],
    B: ['................', '................', '.....HHHHHH.....', '....HHLLHHHH....', '...HHLHHHHHHH...', '...HHHHHHHHHH...', '...HHHHHHHHHH...', '...HHHHHHHHHH...', '...HHHHHHHHHH...', '...HHHHHHHHHH...', '....HHHHHHHH....'],
  },
  bob: {
    F: ['................', '.....HHHHHH.....', '...HHHLLHHHHH...', '..HHHLLLHHHHHH..', '..HHLLHHHHHHHH..', '..HHLHHHHHHHHH..', '..HHHHHHHHHHHH..',
      '..HHDHHDHHDHHH..', '..HH........HH..', '..HH........HH..', '..HH........HH..', '..HH........HH..', '..HD........DH..', '..D..........D..'],
    S: ['................', '......HHHHH.....', '....HHHLLHHHH...', '...HHLLLHHHHHH..', '..HHLLHHHHHHHHH.', '..HHLHHHHHHHHHH.', '..HHHHHHHHHHHHH.',
      '..HDHHDHHHHHHHH.', '.......HHHHHHHH.', '.......HHHHHHHH.', '........HHHHHHH.', '........HHHHHHH.', '........HDHHDH..', '.........D..D...'],
    B: ['................', '.....HHHHHH.....', '...HHHLLHHHHH...', '..HHHLLLHHHHHH..', '..HHLLHHHHHHHH..', '..HHLHHHHHHHHH..', '..HHHHHHHHHHHH..',
      '..HHHHHHHHHHHH..', '..HHHHHHHHHHHH..', '..HHHHHHHHHHHH..', '..HHHHHHHHHHHH..', '..HHHHHHHHHHHH..', '..HDHHDHHDHHDH..', '..D..D..D..D.D..'],
  },
  curly: {
    F: ['....HH.HH.HH....', '...HHHHHHHHHH...', '..HHLLHHHHHHHH..', '.HHLLLHHDHHHHHH.', '.HHLHHDHHHHDHHH.', '.HDHHHHHHDHHHDH.', '.HHHDHHHDHHHHHH.',
      '.HHD.HD..HD.DHH.', '.HH..........HH.', '.HD..........DH.', '.HH..........HH.', '..H..........H..'],
    S: ['.....HH.HH.H....', '....HHHHHHHHH...', '...HHLLHHHHHHH..', '..HHLLHHDHHHHHH.', '..HLHHDHHHHDHHH.', '..HHHHHHHDHHHDH.', '..HDHHHDHHHHHHH.',
      '..H.HD.DHHHDHHH.', '.......DHHHHHHH.', '........D..HHDH.', '...........HHHH.', '............HH..'],
    B: ['....HH.HH.HH....', '...HHHHHHHHHH...', '..HHLLHHHHHHHH..', '.HHLLHHDHHHHHHH.', '.HLHHDHHHHDHHHH.', '.HHHHHHHDHHHHDH.', '.HDHHHDHHHHDHHH.',
      '.HHHHHHHHDHHHHH.', '.HHDHHHDHHHHDHH.', '.HHHHDHHHHDHHHH.', '..HDHHHHDHHHDH..', '...HH.HH.HH.HH..'],
  },
  spiky: {
    F: ['...H..H..H..H...', '...HH.HH.HHHH...', '..HHHHLHHHHHH...', '.HHHLLHHHHHHHH..', '..HHLHHHHHHHHHH.', '.HHLHHHHHHHHHH..', '..HHHHDHHHDHHH..',
      '..HD.HD..HD.DH..', '..H..H....H..H..', '..H..........H..'],
    S: ['....H..H..H.....', '....HH.HH.HH.H..', '...HHHHLHHHHHH..', '..HHLLHHHHHHHHH.', '.HHLHHHHHHHHHH..', '..HHHHHHHHHHHHH.', '..HDHHDHHHHHHH..',
      '.H..D.DHHHHHHHH.', '.......DHHHHHH..', '........D..HHD..'],
    B: ['...H..H..H..H...', '...HH.HH.HHHH...', '..HHHHLHHHHHH...', '.HHHLLHHHHHHHH..', '..HHLHHHHHHHHHH.', '.HHHHHHHHHHHHH..', '..HHHHHHHHHHHHH.',
      '.HHHHHHHHHHHHH..', '..HHDHHHDHHHDH..', '..HHHDHHHHDHHH..', '...HHHHHHHHHH...'],
  },
};
const CAP_OF = { 0: 'short', 1: 'short', 2: 'short', 3: 'spiky', 4: 'bob', 5: 'short', 6: 'buzz', 7: 'curly' };
const ARMCH = new Set(['A', 'a', 'K', 'k', 'N', 'n']);

export function charSheet(look = {}, opt = {}) {
  const lk = Object.assign({}, LOOK_DEF, look); if (look.shoes == null && look.pants) lk.shoes = dark(look.pants, .7);
  const hs = lk.hs | 0, ss = lk.ss | 0, ps = lk.ps | 0, hat = lk.hat | 0, acc = lk.acc | 0;
  const sk = lk.skin, hr = lk.hair, sh = lk.shirt, pa = lk.pants, so = lk.shoes;
  const HC = { H: hr, L: light(hr, .2), D: dark(hr, .72) };
  const SKc = { S: sk, s: dark(sk, .86), d: dark(sk, .74) };
  const stripe = light(sh, .6);
  const frame = (dir, f) => {
    const g = new Array(FW * FH).fill(null), tg = new Array(FW * FH).fill('');
    const ok = (x, y) => x >= 0 && y >= 0 && x < FW && y < FH;
    const put = (x, y, c, t = '') => { if (!ok(x, y) || !c) return; g[y * FW + x] = c; tg[y * FW + x] = t; };
    const putUnder = (x, y, c, t) => { if (ok(x, y) && !g[y * FW + x]) put(x, y, c, t); };
    const at = (x, y) => ok(x, y) ? g[y * FW + x] : null, tAt = (x, y) => ok(x, y) ? tg[y * FW + x] : '';
    const clr = (x, y) => { if (ok(x, y)) { g[y * FW + x] = null; tg[y * FW + x] = ''; } };
    const side = dir === 'L', back = dir === 'U', front = dir === 'D';
    const oy = f === 1 || f === 3 ? 1 : 0, step = f === 1 ? 1 : f === 3 ? 2 : 0;
    const view = side ? 'S' : back ? 'B' : 'F';
    // ---- 身后的长发 / 马尾（在身体后面）
    const behind = [];
    if (hs === 1 && !back) { if (front) for (let y = 9; y <= 19; y++) for (let x = 1; x <= 14; x++) { if (y >= 18 && (x + y) % 3 === 0) continue; behind.push([x, y]); } }
    if (hs === 5 && front) for (let y = 7; y <= 14; y++) { behind.push([13, y]); behind.push([14, y]); }
    for (const [x, y] of behind) put(x, y + oy, (x + Math.floor(y / 3)) % 4 === 0 ? HC.D : x > 11 ? HC.D : HC.H, 'bhair');
    // ---- 腿
    const legs = (side ? LEGS.S : LEGS.F)[back ? (step === 1 ? 2 : step === 2 ? 1 : 0) : step];
    legs.forEach((r, j) => { for (let i = 0; i < 16; i++) { const ch = r[i]; if (ch === '.') continue; const y = 24 + j;
      if (ch === 'B' || ch === 'b') { put(i, y, ch === 'B' ? (j === 3 || (side && j === 3) ? light(so, .18) : so) : dark(so, .7), 'shoe'); continue; }
      const bare = (ps === 1 && y >= 26) || ((ps === 2 || ss === 5) && y >= 26);
      put(i, y, bare ? (ch === 'p' ? SKc.s : SKc.S) : ch === 'p' ? dark(pa, .78) : pa, 'leg'); } });
    // ---- 身体
    BODY[side ? 'L' : back ? 'U' : 'D'].forEach((r, j) => { for (let i = 0; i < 16; i++) {
      const ch = r[i]; if (ch === '.') continue; const y = 3 + j + oy, jj = j - 12;   // jj：从肩膀那行算起
      let c = null, t = 'body';
      if (ch === 'S' || ch === 's') { c = SKc[ch]; t = j < 11 ? 'head' : 'neck'; }
      else if (ch === 'E') { c = dark(lk.eye, .7); t = 'feat'; }
      else if (ch === 'W') c = SKc.s;
      else if (ch === 'C' || ch === 'c') {
        c = ch === 'c' ? dark(sh, .78) : (i === 4 || (side && i === 5)) && jj < 4 ? light(sh, .15) : sh;
        if (ss === 3 && jj % 2 === 1 && jj < 5) c = ch === 'c' ? dark(stripe, .85) : stripe;
        if (ss === 2 && jj === 0 && !side && (i <= 5 || i >= 10)) c = SKc.S;
        if (ss === 4 && jj >= 3) c = ch === 'c' ? dark(pa, .78) : pa;
        if (ss === 4 && jj < 3 && !side && (i === 5 || i === 10)) c = pa;
      }
      else if (ARMCH.has(ch)) {
        t = 'arm'; const dk = ch === ch.toLowerCase();
        const sleeve = ch === 'A' || ch === 'a' ? ss !== 2 : (ch === 'K' || ch === 'k') ? ss === 1 : false;
        c = sleeve ? (ss === 3 && (jj % 2) ? (dk ? dark(stripe, .85) : stripe) : dk ? dark(sh, .78) : sh) : (dk ? SKc.s : SKc.S);
        if (ch === 'N' || ch === 'n') t = 'hand';
      }
      else if (ch === 'P' || ch === 'p') { c = ss === 5 ? (ch === 'p' ? dark(sh, .78) : sh) : ch === 'p' ? dark(pa, .78) : pa; t = 'pants'; }
      put(i, y, c, t);
    } });
    if (front && ss !== 4 && ss !== 2) { put(7, 15 + oy, SKc.s, 'body'); put(8, 15 + oy, SKc.s, 'body'); }
    if (front && ss === 4) { put(5, 18 + oy, '#e8d070', 'feat'); put(10, 18 + oy, '#e8d070', 'feat'); }
    if (front && ss === 1) { put(7, 17 + oy, dark(sh, .65), 'feat'); put(7, 19 + oy, dark(sh, .65), 'feat'); }
    if (!side && ss !== 5 && ps !== 2) { for (let x = 4; x <= 11; x++) if (tAt(x, 21 + oy) === 'pants') put(x, 21 + oy, dark(pa, .7), 'pants'); }
    // 裙摆
    if (ss === 5 || ps === 2) { const c0 = ss === 5 ? sh : pa; for (let y = 22; y <= 25; y++) { const w = side ? (y - 22 > 1 ? 4 : 3) : 4 + (y >= 24 ? 1 : 0), cx = side ? 7.5 : 7.5; for (let x = Math.round(cx - w); x <= Math.round(cx + w); x++) put(x, y + (y === 22 ? oy : 0), y === 25 ? dark(c0, .72) : x > cx + w - 1.5 ? dark(c0, .8) : (x + y) % 4 === 0 ? dark(c0, .9) : c0, 'skirt'); } }
    // 侧面：鼻尖、耳朵
    if (side) { put(1, 10 + oy, SKc.S, 'head'); }
    // ---- 脸上的小东西
    if (front) {
      if (acc === 3) for (const [x, y] of [[4, 11], [6, 11], [9, 11], [11, 11]]) put(x, y + oy, SKc.d, 'feat');
      if (acc === 4) { for (let x = 4; x <= 11; x++) put(x, 12 + oy, x === 7 || x === 8 ? dark(hr, .9) : hr, 'beard'); for (let x = 5; x <= 10; x++) put(x, 13 + oy, x % 2 ? dark(hr, .8) : hr, 'beard'); put(3, 11 + oy, hr, 'beard'); put(12, 11 + oy, dark(hr, .8), 'beard'); }
    } else if (side) {
      if (acc === 3) { put(4, 11 + oy, SKc.d, 'feat'); put(6, 11 + oy, SKc.d, 'feat'); }
      if (acc === 4) { for (let x = 2; x <= 8; x++) put(x, 12 + oy, x === 2 ? dark(hr, .9) : hr, 'beard'); for (let x = 3; x <= 7; x++) put(x, 13 + oy, x % 2 ? dark(hr, .8) : hr, 'beard'); put(8, 11 + oy, hr, 'beard'); }
    }
    // ---- 头发顶
    const capKey = (hat === 1 || hat === 2) && (hs === 3 || hs === 7) ? 'short' : CAP_OF[hs];
    CAPS[capKey][view].forEach((r, j) => { for (let i = 0; i < 16; i++) { const ch = r[i]; if (ch === '.') continue; put(i, j + oy, HC[ch], 'hair'); } });
    // 发型的额外部分
    const hp = (x, y, c = HC.H) => put(x, y + oy, c, 'hair');
    if (hs === 1) {
      if (back) for (let y = 11; y <= 19; y++) for (let x = 2; x <= 13; x++) { if (y >= 18 && (x + y) % 3 === 0) continue; hp(x, y, (x + Math.floor(y / 4)) % 4 === 0 ? HC.D : x === 3 && y < 16 ? HC.L : HC.H); }
      if (side) for (let y = 8; y <= 19; y++) for (let x = 8; x <= 13; x++) { if (y < 11 && x < 10) continue; if (y >= 18 && (x + y) % 3 === 0) continue; hp(x, y, (x + Math.floor(y / 4)) % 4 === 0 ? HC.D : HC.H); }
    }
    if (hs === 2 && hat !== 1 && hat !== 2) {
      if (back) { for (const [x, y, c] of [[6, 0, 'H'], [7, 0, 'L'], [8, 0, 'H'], [9, 0, 'H'], [5, 1, 'H'], [6, 1, 'L'], [7, 1, 'H'], [8, 1, 'H'], [9, 1, 'H'], [10, 1, 'D'], [5, 2, 'H'], [6, 2, 'H'], [7, 2, 'H'], [8, 2, 'H'], [9, 2, 'H'], [10, 2, 'D'], [6, 3, 'D'], [7, 3, 'D'], [8, 3, 'D'], [9, 3, 'D']]) hp(x, y, HC[c]); for (let x = 6; x <= 9; x++) put(x, 4 + oy, dark(sh, .8), 'hat'); }
      else if (side) { for (const [x, y, c] of [[10, 0, 'H'], [11, 0, 'L'], [12, 0, 'H'], [9, 1, 'H'], [10, 1, 'H'], [11, 1, 'H'], [12, 1, 'H'], [13, 1, 'D']]) hp(x, y, HC[c]); put(9, 2 + oy, dark(sh, .8), 'hat'); put(10, 2 + oy, dark(sh, .8), 'hat'); }
      else { for (const [x, y, c] of [[6, 0, 'H'], [7, 0, 'L'], [8, 0, 'H'], [9, 0, 'D']]) hp(x, y, HC[c]); }
    }
    if (hs === 5) {
      if (back) { for (let y = 9; y <= 19; y++) for (const x of [7, 8]) hp(x, y, x === 8 || y > 17 ? HC.D : HC.H); hp(6, 11, HC.H); hp(9, 11, HC.D); for (const x of [7, 8]) put(x, 9 + oy, dark(sh, .8), 'hat'); }
      else if (side) { for (let y = 5; y <= 15; y++) { hp(13, y, HC.H); hp(14, y, HC.D); } hp(12, 14, HC.H); hp(13, 16, HC.D); put(13, 5 + oy, dark(sh, .8), 'hat'); put(14, 5 + oy, dark(sh, .8), 'hat'); }
    }
    // 刘海在额头上投一道影子
    if (!back) for (let x = 0; x < 16; x++) for (let y = 3; y < 14; y++) if (tAt(x, y) === 'head' && tAt(x, y - 1) === 'hair') put(x, y, SKc.s, 'head');
    // ---- 帽子
    if (hat === 1) {
      const st = '#e6c46a', sl = '#f4dc94', sd = '#b8913c', rb = dark(sh, .85);
      for (let i = 0; i <= 15; i++) { put(i, 5 + oy, i < 4 ? sl : i > 12 ? sd : st, 'hat'); put(i, 6 + oy, sd, 'hat'); }
      for (let j = 1; j < 5; j++) for (let i = 3; i <= 12; i++) if (!(j === 1 && (i < 5 || i > 10))) put(i, j + oy, j === 4 ? rb : i < 6 ? sl : i > 10 ? sd : (i + j) % 3 === 0 ? sd : st, 'hat');
    } else if (hat === 2) {
      const hc = mix(sh, '#f0e6d0', .35), hd = dark(hc, .75), hl = light(hc, .3);
      for (let j = 1; j < 6; j++) for (let i = 2; i <= 13; i++) if (!(j === 1 && (i < 4 || i > 11))) put(i, j + oy, j === 5 ? hd : (i + j) % 3 === 0 ? hl : i > 11 ? hd : hc, 'hat');
      for (let i = 2; i <= 13; i++) put(i, 6 + oy, i % 2 ? hd : hc, 'hat');
      put(7, oy, hl, 'hat'); put(8, oy, hl, 'hat');
    } else if (hat === 3) {
      const hb = mix(sh, '#ffffff', .15); for (let i = 1; i <= 14; i++) if (tAt(i, 4 + oy) === 'hair') put(i, 4 + oy, i > 11 ? dark(hb, .75) : hb, 'hat');
      if (front) { put(12, 3 + oy, hb, 'hat'); put(13, 3 + oy, light(hb, .3), 'hat'); }
    }
    // ---- 动作时的手臂（重画）
    const sl = (dk) => ss === 2 ? (dk ? SKc.s : SKc.S) : dk ? dark(sh, .78) : sh, skn = dk => dk ? SKc.s : SKc.S;
    const clearArms = () => { for (let i = 0; i < FW * FH; i++) if (tg[i] === 'arm' || tg[i] === 'hand') { g[i] = null; tg[i] = ''; } };
    const vArm = (x, y0, up) => {      // 竖着的胳膊：x, x+1 两列；up = 举过头
      if (up) { for (let j = 0; j < 3; j++) { put(x, y0 + j, skn(false), 'arm'); put(x + 1, y0 + j, skn(true), 'arm'); } put(x, y0 + 3, sl(false), 'arm'); put(x + 1, y0 + 3, sl(true), 'arm'); put(x, y0 + 4, sl(false), 'arm'); put(x + 1, y0 + 4, sl(true), 'arm'); put(x, y0 - 1, SKc.S, 'hand'); put(x + 1, y0 - 1, SKc.s, 'hand'); }
    };
    if (!side) {
      if (f === 4 || f === 6) {
        if (f === 4) { for (let y = 16; y <= 22; y++) { clr(2, y + oy); clr(3, y + oy); } vArm(1, 10, true); }
        for (let y = 16; y <= 22; y++) { clr(12, y + oy); clr(13, y + oy); } vArm(13, 10, true);
      } else if (f === 5) {
        clearArms();
        for (const x of [3, 12]) { put(x, 16, sl(x > 8), 'arm'); put(x, 17, sl(x > 8), 'arm'); }
        for (let x = 4; x <= 11; x++) put(x, 19, x === 4 || x === 11 ? sl(x > 8) : skn(x > 8), 'arm');
        for (let x = 6; x <= 9; x++) { put(x, 20, SKc.S, 'hand'); put(x, 21, SKc.s, 'hand'); }
        put(4, 18, sl(false), 'arm'); put(11, 18, sl(true), 'arm');
      } else if (f === 1 || f === 3) {
        const lUp = (f === 1) !== back; const x = lUp ? 2 : 12;
        clr(x, 22 + oy); clr(x + 1, 22 + oy); put(x, 20 + oy, SKc.S, 'hand'); put(x + 1, 20 + oy, SKc.s, 'hand');
      }
    } else {
      // 侧面的胳膊：盖在身体上
      const arm = (pts, hand) => { pts.forEach(([x, y], k) => { put(x, y + oy, k < 2 ? sl(false) : skn(false), 'arm'); put(x + 1, y + oy, k < 2 ? sl(true) : skn(true), 'arm'); }); put(hand[0], hand[1] + oy, SKc.S, 'hand'); put(hand[0] + 1, hand[1] + oy, SKc.s, 'hand'); put(hand[0], hand[1] + 1 + oy, SKc.s, 'hand'); };
      if (f === 4 || f === 6) arm([[8, 15], [8, 14], [8, 13], [8, 12], [8, 11]], [8, 9]);
      else if (f === 5) { for (let x = 3; x <= 8; x++) { put(x, 16 + oy, x > 6 ? sl(false) : skn(false), 'arm'); put(x, 17 + oy, x > 6 ? sl(true) : skn(true), 'arm'); } put(1, 16 + oy, SKc.S, 'hand'); put(2, 16 + oy, SKc.S, 'hand'); put(1, 17 + oy, SKc.s, 'hand'); put(2, 17 + oy, SKc.s, 'hand'); }
      else if (f === 1) arm([[7, 16], [6, 17], [5, 18], [5, 19]], [4, 20]);
      else if (f === 3) arm([[7, 16], [8, 17], [8, 18], [9, 19]], [9, 20]);
      else arm([[7, 16], [7, 17], [7, 18], [7, 19]], [7, 20]);
    }
    // ---- 眼镜
    if ((acc === 1 || acc === 2) && !back) {
      const fr = acc === 2 ? '#2a2430' : '#6a4a42', ln = '#2e2e44', hl = '#7a7aa8';
      const lens = (ex) => { if (acc === 2) { for (let x = ex; x <= ex + 2; x++) { put(x, 9 + oy, x === ex ? hl : ln, 'glass'); put(x, 10 + oy, ln, 'glass'); } } else { for (let x = ex; x <= ex + 2; x++) put(x, 8 + oy, fr, 'glass'); put(ex, 9 + oy, fr, 'glass'); put(ex + 2, 9 + oy, fr, 'glass'); put(ex, 10 + oy, fr, 'glass'); put(ex + 2, 10 + oy, fr, 'glass'); for (let x = ex; x <= ex + 2; x++) put(x, 11 + oy, light(fr, .1), 'glass'); } };
      if (front) { lens(4); lens(9); put(7, 9 + oy, fr, 'glass'); put(8, 9 + oy, fr, 'glass'); }
      else { lens(2); for (let i = 5; i <= 8; i++) put(i, 9 + oy, fr, 'glass'); }
    }
    // ---- 描边：外圈用相邻颜色的深色；胳膊和身体之间压一道暗线
    const out = new P(FW, FH);
    for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) {
      const c = g[y * FW + x];
      if (c) { let cc = c; const t = tg[y * FW + x]; if ((t === 'arm' || t === 'hand') && !side) { const inner = x < 8 ? x + 1 : x - 1; const ti = tAt(inner, y); if ((ti === 'body' || ti === 'pants' || ti === 'skirt') && (x === 3 || x === 12)) cc = dark(c, .8); } out.set(x, y, cc); continue; }
      let n = null; for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) { const v = at(x + dx, y + dy); if (v) { n = v; break; } }
      if (n && opt.outline !== 'none') out.set(x, y, opt.outline === 'black' ? '#1a1416' : mix(dark(n, .4), '#2b1d1a', .45));
    }
    return out;
  };
  const sheet = new P(FW * 7, FH * 4);
  for (let f = 0; f < 7; f++) {
    sheet.blit(frame('D', f), f * FW, 0);
    const l = frame('L', f); sheet.blit(l, f * FW, FH); sheet.blit(l.flip(), f * FW, FH * 2);
    sheet.blit(frame('U', f), f * FW, FH * 3);
  }
  return sheet.canvas();
}
// ---------------------------------------------------------------- 工具（手柄朝下、头朝上，16×16）
// 重画过的工具（斧头、镐）共用一套颜色：铁用深灰紫勾边，木头用深棕勾边
const TOOL_PAL = { k: '#2b2733', D: '#4d4a5c', E: '#5f5c70', M: '#7d7b8f', L: '#b3b5c6', W: '#eef1f6',
  O: '#3a1f10', c: '#6b3a18', b: '#9c5b25', a: '#c98a3e', h: '#e6ad5c', g: '#4a2a18', r: '#7a4a28' };
// 斧头拿在手里的样子（竖着、刃朝左），其他三个方向由 toolArt 转出来
const AXE_HELD = [
  '.k.....OO.......', 'kWkk..khbk......', 'kWLLkkEDDEk.....', 'kWLMMEDDDEEk....', 'kWLMMEDDDEEk....', 'kWLMEEDDDEEk....', 'kWLEEEDDDEk.....', 'kWLkkkkabk......',
  'kWk...OabO......', '.k....OhbO......', '......OabO......', '......OrgO......', '......OgcO......', '......OrgO......', '......OgcO......', '.......OO.......'];
// 镐拿在手里的样子（竖着、铁头横在柄顶、两头往下弯成尖，柄头从铁头上面露一点）
const PICK_HELD = [
  '.......OO.......', '....kkkhbkkk....', '..kkLWWEEWWLkk..', '.kLMMMDEEDMMMLk.', 'kLDDkkDEEDkkDDLk', 'kLkk..kDDk..kkLk', '.k....OabO....k.', '......OabO......',
  '......OabO......', '......OhbO......', '......OabO......', '......OrgO......', '......OgcO......', '......OrgO......', '......OgcO......', '.......OO.......'];
// 镰刀拿在手里的样子（竖着、月牙往左弯过头顶，刀尖朝下，刀根套在铁箍里）
const SICKLE_HELD = [
  '....kkkk........', '..kkDDDDkk......', '.kLLLLMMDDk.....', '.kWWWWWLMDk.....', 'kWkkkkkWLMDk....', '.k.....kWLDk....', '......kEDkk.....', '......kEDk......',
  '......OabO......', '......OhbO......', '......OabO......', '......OrgO......', '......OgcO......', '......OrgO......', '......OgcO......', '.......OO.......'];
// 锄头拿在手里的样子（竖着、宽刃从柄头往左伸一格再竖直往下，柄头露一点木头）
const HOE_HELD = [
  '................', '.......OO.......', '...kkkkhbO......', '..kLMMMEDk......', '..kLMDkEDk......', '..kLMDkabO......', '..kLMDkabO......', '..kLMDkabO......',
  '..kWWWkabO......', '...kkkOhbO......', '......OabO......', '......OrgO......', '......OgcO......', '......OrgO......', '......OgcO......', '.......OO.......'];
// 铲子拿在手里的样子（竖着、铲头接在柄上往上收成尖，尖上一道亮边）
const SHOVEL_HELD = [
  '.......kk.......', '......kWWk......', '.....kLWWDk.....', '....kLLMMMDk....', '....kLLMMMDk....', '....kLLMMDDk....', '.....kkEDkk.....', '......kEDk......',
  '......OabO......', '......OhbO......', '......OabO......', '......OrgO......', '......OgcO......', '......OrgO......', '......OgcO......', '.......OO.......'];
// 水壶（在 Studio 里定的「水壶 A · 铁皮」）：侧面看、壶嘴朝右；把手是背后贴着壶身中段的小圈。背包图标和手上拿的是同一张
const CAN_ICON = [
  '................', '................', '................', '................', '................', '......kkkk....k.', '.....kLLLLk..kWk', '....kLWkkWEkkLWk',
  '.kk.kWWWWMMkLLLk', 'kWkkLWMMMMEDMMEk', 'kL.kLWMMMMEDkkk.', 'kM.kLWMMMMEDk...', 'kMkkLMMMMMEDk...', '.kk.kEEEEEDk....', '.....kkkkkk.....', '................'];
// 浇水时倾斜的那张：每一列往下错半格（像素保持干净），莲蓬头改成朝右下
const CAN_TILT = [
  '................', '................', '................', '......k.........', '.k...kLkk.......', 'kWk.kLWLLk......', 'kL.kLWWkkLk.....', 'kM.kLWMWWWEk....',
  'kMkkLWMMMMMkkkk.', '.k.kLWMMMMEkLLLk', '....kMMMMMEDMLWk', '....kEEMMMEDkMWk', '.....kkEEMEDkkLk', '.......kkEDDk.k.', '.........kkk....', '................'];
function tool(k) {
  const p = new P(16, 16);
  if (k === 'axe') {         // 斧头：竖着拿，刃朝左。和背包图标同一套画法（自带描边，见 AXE_HELD），挥砍时手握在 (8,13)
    p.map(AXE_HELD, 0, 0, TOOL_PAL); return p;
  }
  if (k === 'pick') {        // 镐：和斧头同一套画法（自带描边，见 PICK_HELD），手握在 (8,13)
    p.map(PICK_HELD, 0, 0, TOOL_PAL); return p;
  }
  if (k === 'hoe') { p.map(HOE_HELD, 0, 0, TOOL_PAL); return p; }   // 锄头：和斧头同一套画法，手握在 (8,13)
  else if (k === 'shovel') { p.map(SHOVEL_HELD, 0, 0, TOOL_PAL); return p; }   // 铲子：和斧头同一套画法，手握在 (8,13)
  else if (k === 'can') { p.map(CAN_ICON, 0, 0, TOOL_PAL); return p; }
  else if (k === 'sickle') { p.map(SICKLE_HELD, 0, 0, TOOL_PAL); return p; }   // 镰刀：和斧头同一套画法，手握在 (8,13)
  else if (k === 'hand') { const s = '#f0c49a', sd = '#c8946a'; p.rect(4, 7, 8, 7, s); for (const x of [4, 6, 8, 10]) p.rect(x, 3 + (x === 4 || x === 10 ? 1 : 0), 2, 5, s); p.rect(12, 8, 2, 4, s); p.line(11, 8, 11, 12, sd); for (const x of [5, 7, 9]) p.line(x + 1, 4, x + 1, 7, sd); p.rect(4, 13, 8, 1, sd); }
  else if (k === 'rod') { p.line(7, 15, 9, 0, '#8a5a32'); p.line(8, 15, 10, 0, '#b8844a'); p.rect(6, 12, 3, 2, '#3a3a3a'); }
  else if (k === 'basket') { p.rect(3, 8, 10, 6, '#b8864a'); p.rect(3, 8, 10, 1, '#dcae74'); p.line(4, 8, 8, 3, '#8a5a32'); p.line(12, 8, 8, 3, '#8a5a32'); }
  p.outline(PAL.ol); return p;
}
// 物品栏里的工具图标：斜 45° 摆放（手柄左下、工具头右上），比手里拿的竖直样子好认。都是在 Studio 里逐像素定的，三件的柄一模一样
const AXE_ICON = [
  '................', '................', '.........kk.OO..', '........kDEkbO..', '........kDEMMkk.', '........kDMMMMLk', '........kEEMMLWk', '.......OakEELWk.',
  '......OabkELWk..', '.....OhbO.kWk...', '....OabO...k....', '...OgcO.........', '..OrgO..........', '.OgcO...........', 'OrgO............', '.OO.............'];
const PICK_ICON = [
  '................', '.......kkkk.....', '......kLWWLkOO..', '.....kLMMMLWacO.', '......kkDDMLWk..', '........kkDMLWk.', '........OhkDMWk.', '.......OabOkDLWk',
  '......OabO..kDLk', '.....OhbO...kLk.', '....OabO.....k..', '...OgcO.........', '..OrgO..........', '.OgcO...........', 'OrgO............', '.OO.............'];
const SICKLE_ICON = [
  '.....kkkkk......', '....kDDDDDk.....', '...kLLLLLLDk....', '..kWWWkkWWLDk...', '.kWkkk..kkWLDk..', '.kWk.....kkWLk..', '..k.....kEWLk...', '.......kEDLk....',
  '......OakOk.....', '.....OhbO.......', '....OabO........', '...OgcO.........', '..OrgO..........', '.OgcO...........', 'OrgO............', '.OO.............'];
const HOE_ICON = [
  '................', '................', '............OO..', '...........kack.', '..........kEDMLk', '.........kEDMMLk', '........OhkkMMLk', '.......OabOkMMLk',
  '......OabO.kMMLk', '.....OhbO..kMMLk', '....OabO...kWWWk', '...OgcO.....kkk.', '..OrgO..........', '.OgcO...........', 'OrgO............', '.OO.............'];
const SHOVEL_ICON = [
  '............kkk.', '...........kLWWk', '..........kLLMMk', '.........kLLMMMk', '..........kMMMDk', '.........kEDMDk.', '........Ohkkkk..', '.......OabO.....',
  '......OabO......', '.....OhbO.......', '....OabO........', '...OgcO.........', '..OrgO..........', '.OgcO...........', 'OrgO............', '.OO.............'];
export function toolIcon(k) {
  const p = new P(16, 16);
  if (k === 'axe') {
    // 斧头：在 Studio「动画 → 工具」里一起定的（「头顶 1 · 拱尖+木头」）。逐像素画好，自带描边：
    // 铁用深灰紫勾边、木头用深棕勾边，所以不走下面统一的 outline。刃朝右下、刃口一道亮线；铁头背面拱起一个小尖，右上角嵌着柄的末端
    p.map(AXE_ICON, 0, 0, TOOL_PAL); return p;
  }
  if (k === 'pick') {
    // 镐：在 Studio 里定的（「镐 2 · 柄头露木」）。柄和斧头一模一样，镐头和斧头铁头一样大：两头尖、往柄这边弯，右上角露出柄的末端
    p.map(PICK_ICON, 0, 0, TOOL_PAL); return p;
  }
  if (k === 'sickle') {
    // 镰刀：在 Studio 里定的（「镰刀 2 · 大月牙」）。柄和斧头一样；刀身一弯月牙，中间宽、刀尖细，刃口在里侧发亮，刀根套在铁箍里
    p.map(SICKLE_ICON, 0, 0, TOOL_PAL); return p;
  }
  if (k === 'hoe') {
    // 锄头：在 Studio 里定的（「锄头 4 · 宽刃」）。柄和斧头一样斜着；刀片三格宽、竖直往下（对齐像素格，不歪），最下面一道亮刃口，柄头露一点木头
    p.map(HOE_ICON, 0, 0, TOOL_PAL); return p;
  }
  if (k === 'can') { p.map(CAN_ICON, 0, 0, TOOL_PAL); return p; }
  if (k === 'shovel') {
    // 铲子：在 Studio 里定的（「铲子 4 · 小尖头」）。柄和斧头一样；铲头接在柄的延长线上，两边是整齐的 45° 台阶，往前收成尖
    p.map(SHOVEL_ICON, 0, 0, TOOL_PAL); return p;
  }
  p.outline(PAL.ol); return p;
}
const ICON_DIAG = ['axe', 'pick', 'sickle', 'hoe', 'shovel', 'can'];
const TOOL_ICONS = ['axe', 'pick', 'hoe', 'can', 'sickle', 'shovel'];
export function toolArt() {
  const o = {};
  for (const k of ['axe', 'pick', 'hoe', 'shovel', 'can', 'sickle', 'hand', 'rod', 'basket']) {
    const a = tool(k), r1 = a.rot90(), r2 = r1.rot90(), r3 = r2.rot90();
    o[k] = { up: a.canvas(), right: r1.canvas(), down: r2.canvas(), left: r3.canvas() };
  }
  // 不可枚举：素材库会把 up/right/down/left 一张张列出来，这组挥动图不混进去
  Object.defineProperty(o.axe, 'swing', { value: toolSwing(AXE_HELD, AXE_ICON, [1.5, 5], [13, 8]) });
  Object.defineProperty(o.pick, 'swing', { value: toolSwing(PICK_HELD, PICK_ICON, [1.5, 5.5], [13.5, 9.5]) });
  Object.defineProperty(o.sickle, 'swing', { value: toolSwing(SICKLE_HELD, SICKLE_ICON, [1.5, 4.5], [2.5, 5.5], true) });
  Object.defineProperty(o.hoe, 'swing', { value: toolSwing(HOE_HELD, HOE_ICON, [4.5, 8.5], [13.5, 10.5]) });
  Object.defineProperty(o.shovel, 'swing', { value: toolSwing(SHOVEL_HELD, SHOVEL_ICON, [8, 1.5], [14, 1.5]) });
  Object.defineProperty(o.can, 'swing', { value: canPour() });
  return o;
}

// 抡斧头、镐、镰刀、锄头、铲子用的几张图。像素游戏的做法：工具不做任意角度的旋转（转出来的像素会糊、会歪），
// 而是只用竖着的手持图和斜 45° 的背包图标，转 90°、左右翻，拼出挥动时需要的每个角度。
// 每张记下双手握在哪（g）和砍中的地方（e：斧头是刃口中间，镐是往前的那个尖），图里的坐标、可以是半格，跟着图一起转、翻。
// 侧面的名字是「朝右砍时斧柄和竖直朝上的夹角」：b 往后 45°、0 竖直、45 往前上、90 水平往前、135 往前下。
const shorten = rows => ['................', '................', '................', ...rows.slice(0, 10), ...rows.slice(13)];   // 柄指向镜头或远处时看着短一截：抽掉中间三行柄
// held：竖着的手持图（头朝上、手握 (8,13)）；icon：斜 45° 的背包图标（柄和斧头一样）；eh、ei：两张图里砍中的地方。
// flip：图标里工具头弯向柄的另一边（镰刀）时，先沿柄的方向翻过来，不然挥到 45° 那帧刀身会突然翻到另一侧
function toolSwing(held, icon, eh, ei, flip = false) {
  const pose = (rows, g, e) => ({ p: new P(16, 16).map(rows, 0, 0, TOOL_PAL), g, e });
  const cw = o => ({ p: o.p.rot90(), g: [16 - o.g[1], o.g[0]], e: [16 - o.e[1], o.e[0]] });     // 顺时针转 90°
  const fl = o => ({ p: o.p.flip(), g: [16 - o.g[0], o.g[1]], e: [16 - o.e[0], o.e[1]] });       // 左右翻
  const V = pose(held, [8, 13.5], eh), S = pose(shorten(held), [8, 13.5], [eh[0], eh[1] + 3]);
  let I = pose(icon, [3, 13.5], ei);
  if (flip) I = fl(cw(cw(cw(I))));                                                               // 沿柄的斜线翻：(x, y) → (16 - y, 16 - x)
  const VR = fl(V);                                                                              // 竖着、刃（尖）朝前（右）
  const side = { b: cw(cw(cw(I))), 0: VR, 45: I, 90: cw(VR), 135: cw(I) };
  const white = q => { const w = new P(16, 16); for (let i = 0; i < 256; i++) if (q.d[i]) w.d[i] = pc('#ffffff'); return w.canvas(); };   // 白色剪影，挥动时当残影用
  const fin = o => ({ c: o.p.canvas(), w: white(o.p), g: o.g, e: o.e });
  const out = { up: fin(V), down: fin(cw(cw(V))), sup: fin(S), sdown: fin(cw(cw(S))) };
  for (const [k, o] of Object.entries(side)) { out['R' + k] = fin(o); out['L' + k] = fin(fl(o)); }
  return out;
}

// 浇水用的几张：R0 端平（壶嘴朝前）、R30 倾斜；L 开头的是朝左的镜像。g：手握的把手，e：莲蓬头出水的地方
function canPour() {
  const white = q => { const w = new P(16, 16); for (let i = 0; i < 256; i++) if (q.d[i]) w.d[i] = pc('#ffffff'); return w.canvas(); };
  const mk = (rows, g, e) => { const a = new P(16, 16).map(rows, 0, 0, TOOL_PAL), b = a.flip();
    return [{ c: a.canvas(), w: white(a), g, e }, { c: b.canvas(), w: white(b), g: [16 - g[0], g[1]], e: [16 - e[0], e[1]] }]; };
  const [R0, L0] = mk(CAN_ICON, [1.5, 10.5], [15, 7]), [R30, L30] = mk(CAN_TILT, [1.5, 6.5], [15, 13]);
  return { R0, L0, R30, L30 };
}

// ---------------------------------------------------------------- 树
function trunk(p, cx, top, bot, wd) {
  const R = PAL.bark;
  for (let y = top; y <= bot; y++) {
    const flare = y > bot - 3 ? (y - (bot - 3)) : 0, hw = wd / 2 + flare * .8;
    for (let x = Math.floor(cx - hw); x < cx + hw; x++) {
      const t = (x - (cx - hw)) / (2 * hw);
      let q = t < .25 ? 3 : t < .6 ? 2 : 1;
      if (hash(x, y >> 1, 9) > .82) q = Math.max(1, q - 1);
      if ((x + (y >> 2)) % 4 === 0 && t > .3) q = Math.max(0, q - 1);
      p.set(x, y, R[q]);
    }
  }
}
export function tree(kind, seed = 1, opt = {}) {
  const r = rng(seed * 7919 + 13);
  if (kind === 'pine') {
    const p = new P(40, 62), t = new P(40, 62); trunk(t, 20, 46, 58, 6); t.outline(PAL.ol);
    const R = PAL.pine.map(c => pc(c)), tiers = 5;
    for (let k = 0; k < tiers; k++) {
      const top = 4 + k * 8, bot = top + 13 + k * 1, hw = 6 + k * 3.4;
      for (let y = top; y <= bot; y++) {
        const t2 = (y - top) / (bot - top), w2 = hw * Math.pow(t2, .85) + 1;
        const jag = (y === bot || y === bot - 1) ? 1 : 0;
        for (let x = Math.floor(20 - w2); x <= 20 + w2; x++) {
          if (jag && ((x + k) % 3 === 0)) continue;
          const sx = (x + .5 - 20) / (w2 + .01);
          let l = .62 - sx * .32 - t2 * .25 + (hash(x, y, seed) - .5) * .12;
          if (y < top + 2) l += .12;
          const q = clamp(Math.round(l * 5 + (bayer(x, y) - .5) * .9), 1, 5);
          p.set(x, y, R[q]);
        }
      }
    }
    p.outline(PAL.pine[0]); t.blit(p, 0, 0); return { img: t.canvas(), ax: 20, ay: 58, w: 40, h: 62, canopy: [6, 2, 34, 50] };
  }
  if (kind === 'palm') {
    const p = new P(56, 66), t = new P(56, 66), lean = (r() - .5) * 10;
    for (let i = 0; i <= 40; i++) {           // 弯曲的树干，一节一节
      const s = i / 40, x = 28 + lean * s * s, y = 62 - s * 42, w = 3.2 - s * .8;
      for (let dx = -w; dx <= w; dx++) { const q = (Math.floor(y) % 4 === 0) ? 0 : dx < -w * .3 ? 3 : dx < w * .4 ? 2 : 1; t.set(x + dx, y, PAL.bark[q]); }
    }
    t.outline(PAL.ol);
    const cx = 28 + lean, cy = 20, R = PAL.palm;
    const fronds = 7;
    for (let f = 0; f < fronds; f++) {
      const a = -Math.PI / 2 + (f - (fronds - 1) / 2) * .78 + (r() - .5) * .2, len = 18 + r() * 5;
      for (let s = 0; s <= 1; s += .02) {
        const x = cx + Math.cos(a) * len * s, y = cy + Math.sin(a) * len * s * .55 + s * s * 14, w = (1 - s) * 3 + .8;
        const nx = -Math.sin(a), q = s < .5 ? 4 : 3;
        for (let k = -w; k <= w; k += .5) { const lf = Math.abs(k) > w * .5; p.set(x + nx * k, y + k * .3, R[lf ? q - 1 : q]); }
        if (((s * 50) | 0) % 3 === 0) { p.set(x + nx * (w + 1.5), y + 1.5, R[2]); p.set(x - nx * (w + 1.5), y + 1.5, R[2]); }
      }
    }
    if (opt.fruit !== false) { for (let i = 0; i < 3; i++) p.disc(cx - 3 + i * 3, cy + 3 + (i % 2), 2, '#6a4426'); p.set(cx - 4, cy + 2, '#9a6a3a'); p.set(cx - 1, cy + 3, '#9a6a3a'); }
    else p.disc(cx, cy + 2, 2, PAL.palm[2]);
    p.outline(PAL.palm[0]); t.blit(p, 0, 0); return { img: t.canvas(), ax: 28, ay: 62, w: 56, h: 66, canopy: [6, 2, 50, 36] };
  }
  // 阔叶树 / 果树
  const fruit = kind === 'apple', sc = fruit ? .84 : 1, W = 52, Hh = 60;
  const p = new P(W, Hh), t = new P(W, Hh);
  trunk(t, 26, 30, 56, fruit ? 6 : 8); t.outline(PAL.ol);
  const cl = [[26, 13, 10], [16, 19, 9.5], [36, 19, 9.5], [26, 23, 10.5], [13, 29, 8.5], [39, 29, 8.5], [21, 33, 9], [32, 33, 9]];
  const clumps = cl.map(([x, y, rr]) => ({ x: 26 + (x - 26) * sc + (r() - .5) * 3, y: 6 + (y * sc) + (r() - .5) * 2 + (fruit ? 6 : 0), r: rr * sc + (r() - .5) * 1.5, b: (r() - .5) * .06 }));
  blob(p, clumps, fruit ? PAL.leafB : PAL.leaf, { rough: .07, seed, crease: .2, ao: .12 });
  if (fruit && opt.fruit !== false) {
    const rr = rng(seed + 5);
    for (let i = 0; i < 8; i++) { const c = clumps[(rr() * clumps.length) | 0], a = rr() * 6.28, d = rr() * c.r * .7, x = Math.round(c.x + Math.cos(a) * d), y = Math.round(c.y + Math.sin(a) * d * .8); p.rect(x, y, 2, 2, '#c8322a'); p.set(x, y, '#ff7a5a'); p.set(x + 1, y + 1, '#8a1e1e'); }
  }
  p.outline(PAL.leaf[0]); t.blit(p, 0, 0);
  return { img: t.canvas(), ax: 26, ay: 56, w: W, h: Hh, canopy: [2, 2, 50, 44] };
}
export function stump(seed = 1) {
  const p = new P(16, 14);
  p.ell(8, 9, 6, 4.5, PAL.bark[2]); p.rect(2, 6, 12, 4, PAL.bark[2]); p.rect(2, 6, 3, 4, PAL.bark[3]); p.rect(11, 6, 3, 4, PAL.bark[1]);
  p.ell(8, 6, 6, 3, '#c8a070'); p.ell(8, 6, 4, 2, '#b08858'); p.ell(8, 6, 2, 1, '#c8a070'); p.set(8, 6, '#8a6a42');
  p.outline(PAL.ol); return p.canvas();
}
export function sapling(stage) {
  if (stage === 0) { const p = new P(12, 12); p.line(6, 11, 6, 6, '#4a8a3a'); p.ell(4, 6, 2.5, 1.6, '#6ab84a'); p.ell(8.5, 5, 2.5, 1.6, '#86cc56'); p.outline(PAL.ol); return p.canvas(); }
  const p = new P(24, 30), t = new P(24, 30); trunk(t, 12, 16, 27, 3); t.outline(PAL.ol);
  blob(p, [{ x: 12, y: 10, r: 7 }, { x: 8, y: 14, r: 5.5 }, { x: 16, y: 14, r: 5.5 }], PAL.leafB, { seed: 3, rough: .08 }); p.outline(PAL.leaf[0]); t.blit(p, 0, 0); return t.canvas();
}

// ---------------------------------------------------------------- 石头、灌木、草丛、花、贝壳、挖宝点
export function rock(kind = 'rock', seed = 1) {
  const r = rng(seed * 31 + 7), p = new P(18, 16);
  const cl = [{ x: 9 + (r() - .5) * 2, y: 9, r: 6.5, ry: 5.2 }, { x: 5.5, y: 10.5, r: 4, ry: 3.4 }, { x: 12.5, y: 10, r: 4.6, ry: 3.8 }];
  blob(p, cl, PAL.rock, { flat: .75, seed, crease: .25, jit: .1 });
  p.line(8 + (r() * 3 | 0), 7, 9 + (r() * 3 | 0), 10, PAL.rock[2]);
  if (kind === 'ore') { for (let i = 0; i < 5; i++) { const x = 4 + (r() * 10 | 0), y = 6 + (r() * 6 | 0); p.set(x, y, '#b06ef0'); p.set(x + 1, y, '#e0b4ff'); p.set(x, y + 1, '#7a3ab8'); } }
  p.outline(PAL.ol); return p.canvas();
}
export function bush(seed = 1) {
  const r = rng(seed), p = new P(22, 18);
  blob(p, [{ x: 11, y: 8, r: 6 }, { x: 6, y: 11, r: 5 }, { x: 16, y: 11, r: 5 }, { x: 11, y: 12, r: 5.5 }], PAL.leafB, { seed, rough: .1, ao: .1 });
  if (r() < .5) for (let i = 0; i < 5; i++) { const x = 4 + (r() * 14 | 0), y = 5 + (r() * 9 | 0); p.set(x, y, '#f0f0f0'); p.set(x + 1, y, '#f4d0e0'); }
  p.outline(PAL.leaf[0]); return p.canvas();
}
export function tuft(seed = 1, frame = 0) {
  const r = rng(seed), p = new P(16, 13), G = ['#2f6b35', '#3f873b', '#4f9a3a', '#6ab84a', '#8ccc5a'];
  for (let i = 0; i < 11; i++) {
    const x = 2 + (r() * 12 | 0), hgt = 4 + (r() * 6 | 0), c = 1 + (r() * 3 | 0), lean = ((r() - .5) * 2 + (frame ? .9 : 0));
    for (let y = 0; y < hgt; y++) { const f = y / hgt; p.set(x + Math.round(lean * f * f * 2), 12 - y, y < 2 ? G[1] : y > hgt - 3 ? G[Math.min(4, c + 1)] : G[c]); }
  }
  p.outline('#24502f'); return p.canvas();
}
export const FLOWER_COLORS = [['#e8506e', '#ffb0c0'], ['#f4c430', '#fff0a0'], ['#f4f0ec', '#ffffff'], ['#9a6ad8', '#d0b0ff'], ['#4a8ae0', '#a8d0ff'], ['#f08a30', '#ffd0a0']];
export function flower(ci = 0, seed = 1) {
  const [c, cl] = FLOWER_COLORS[ci % FLOWER_COLORS.length], r = rng(seed), p = new P(16, 15);
  const heads = 2 + (r() * 2 | 0), cd = dark(c, .78), stems = [];
  for (let k = 0; k < heads; k++) {
    const x = 3 + k * 4 + (r() * 2 | 0) - (heads === 3 ? 1 : 0), y = 3 + (r() * 5 | 0);
    p.map(['..c..', '.lcl.', 'ccYcc', '.dcd.', '..c..'], x - 2, y - 2, { c, l: cl, d: cd, Y: '#f8d848' });
    stems.push([x, y, r() < .7, r() < .5]);
  }
  p.outline(PAL.ol);
  for (const [x, y, lf, rt] of stems) {     // 茎和叶子不描黑边，不然像一个个字母
    p.line(x, y + 4, x, 14, '#2f6b35');
    if (lf) { p.set(x - 1, y + 8, '#3f873b'); p.set(x - 2, y + 7, '#4f9a3a'); }
    if (rt) { p.set(x + 1, y + 9, '#3f873b'); p.set(x + 2, y + 8, '#4f9a3a'); }
  }
  return p.canvas();
}
export function shell(v = 0) {
  const p = new P(10, 9);
  if (v === 0) { for (let i = 0; i < 5; i++) p.line(5, 7, 1 + i * 2, 2 + Math.abs(i - 2) * .5, i % 2 ? '#f0c8b8' : '#ffe8dc'); p.rect(4, 7, 3, 1, '#d8a090'); }
  else { p.ell(5, 4.5, 3.5, 2.5, '#f4dcb4'); p.line(2, 4, 8, 5, '#c89a72'); p.set(2, 3, '#fff4e0'); p.set(8, 6, '#c89a72'); }
  p.outline('#6a4a42'); return p.canvas();
}
export function digSpot(f = 0) {
  const p = new P(14, 10);
  p.ell(7, 6, 5, 3, '#7a5232'); p.ell(7, 5.5, 3.5, 2, '#5e3e24');
  p.line(4, 5, 4 + (f ? 1 : 0), 2, '#c89a62'); p.line(7, 5, 7 - (f ? 1 : 0), 1, '#e0b878'); p.line(10, 5, 10 + (f ? 0 : 1), 2, '#c89a62');
  p.outline(PAL.ol); return p.canvas();
}

// ---------------------------------------------------------------- 作物（4 个阶段）
import './features/base/data.js';
export { CROPS } from './core/registry.js';
export function crop(k, st) {
  if (k === 'corn') return cornCrop(st);
  const p = new P(16, 18), G = '#4f9a3a', Gl = '#7cc456', Gd = '#2f6b35';
  if (st === 0) { p.set(7, 15, Gd); p.set(8, 14, G); p.set(6, 13, Gl); p.set(9, 13, Gl); p.outline(PAL.ol); return p.canvas(); }
  if (k === 'radish') {
    const n = st === 1 ? 2 : 4, h = st === 1 ? 4 : 7;
    for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (i - (n - 1) / 2) * .55; p.line(8, 15, 8 + Math.cos(a) * h, 15 + Math.sin(a) * h, i % 2 ? Gl : G); p.line(8, 15, 8 + Math.cos(a) * (h - 2) + 1, 15 + Math.sin(a) * (h - 2), Gd); }
    if (st === 3) { p.ell(8, 15.5, 3.5, 2.2, '#e85a7a'); p.set(6, 15, '#ffb0c0'); p.set(7, 14, '#ffd0d8'); }
  } else if (k === 'carrot') {     // 胡萝卜：细细的羽毛叶，熟了露出橙色的头
    const h = st === 1 ? 5 : 9, n = st === 1 ? 3 : 5;
    for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (i - (n - 1) / 2) * .38, ex = 8 + Math.cos(a) * h, ey = 15 + Math.sin(a) * h; p.line(8, 15, ex, ey, i % 2 ? Gd : G); p.set(ex, ey, Gl); p.set(ex - 1, ey + 1, Gl); p.set(ex + 1, ey + 2, G); }
    if (st === 3) { p.ell(8, 15.4, 2.6, 1.7, '#e8701c'); p.set(7, 15, '#ffa850'); p.set(8, 14, '#ffb868'); }
  } else if (k === 'tomato') {     // 番茄：插一根竹竿，青果 → 红果
    if (st === 1) { p.line(8, 15, 8, 10, G); p.ell(6, 11, 2, 1.2, Gl); p.ell(10, 10, 2, 1.2, G); }
    else {
      p.line(12, 2, 12, 15, '#b89a5a'); p.set(12, 2, '#e0c888');
      blob(p, [{ x: 8, y: 7, r: 4 }, { x: 6, y: 11, r: 4 }, { x: 10, y: 11, r: 3.5 }], PAL.leaf, { seed: 9 });
      for (const [x, y] of [[5, 9], [9, 7], [8, 12], [4, 13], [11, 10]]) { if (st === 2) { p.rect(x, y, 2, 2, '#8ac850'); p.set(x, y, '#b8e070'); } else { p.rect(x, y, 2, 2, '#e0342a'); p.set(x, y, '#ff8a70'); p.set(x + 1, y + 1, '#9a1a14'); } }
    }
  } else if (k === 'berry') {
    blob(p, st === 1 ? [{ x: 8, y: 12, r: 4 }] : [{ x: 8, y: 9, r: 5 }, { x: 5, y: 12, r: 4 }, { x: 11, y: 12, r: 4 }], PAL.leafB, { seed: 4 });
    if (st >= 2) for (const [x, y] of [[5, 10], [10, 8], [9, 13], [4, 13], [12, 11]]) { if (st === 2) { p.set(x, y, '#ffffff'); p.set(x + 1, y, '#f8e080'); } else { p.rect(x, y, 2, 2, '#e02a3a'); p.set(x, y, '#ff8a8a'); p.set(x + 1, y + 1, '#9a1020'); } }
  } else if (k === 'pumpkin') {
    p.line(3, 14, 13, 13, G); p.ell(4, 12, 2.5, 1.5, Gl); p.ell(12, 11.5, 2.5, 1.5, G);
    if (st >= 2) { const c = st === 2 ? ['#3a6a2a', '#5a8a3a', '#7aaa4a', '#9ac85a'] : ['#8a3a10', '#c8601a', '#f08a2a', '#ffb860']; const r2 = st === 2 ? 3 : 5.5; blob(p, [{ x: 8, y: 15 - r2 * .55, r: r2, ry: r2 * .8 }], c, { min: 0, flat: .8 }); if (st === 3) { p.line(6, 10, 6, 15, '#c8601a'); p.line(10, 10, 10, 15, '#c8601a'); } p.rect(7, 15 - r2 * 1.3, 2, 2, '#5a4a2a'); }
  }
  p.outline(PAL.ol); return p.canvas();
}

function cornCrop(st) {      // 玉米比别的庄稼高：画布 16×30，底边对齐地面
  const p = new P(16, 30), G = '#4f9a3a', Gl = '#7cc456', Gd = '#2f6b35', B = 27;
  if (st === 0) { p.set(7, B, Gd); p.set(8, B - 1, G); p.set(6, B - 2, Gl); p.set(9, B - 2, Gl); p.outline(PAL.ol); return p.canvas(); }
  const h = st === 1 ? 7 : st === 2 ? 17 : 22, top = B - h;
  p.rect(7, top, 2, h + 1, G); p.rect(8, top, 1, h + 1, Gd);
  for (let k = 0; k < (st === 1 ? 2 : 5); k++) {       // 长长的叶子左右交替往下垂
    const y = B - 2 - k * 4, dir = k % 2 ? 1 : -1, len = st === 1 ? 4 : 6;
    p.line(8, y, 8 + dir * len, y - 3, k % 2 ? G : Gl); p.line(8 + dir * len, y - 3, 8 + dir * (len + 1), y - 1, Gd);
  }
  if (st >= 2) { for (let i = -2; i <= 2; i++) p.line(8, top, 8 + i, top - 3, i % 2 ? '#e8d070' : '#c8a848'); }   // 顶上的穗
  if (st === 3) {         // 玉米棒：黄色颗粒，外面一层绿苞叶
    p.ell(11, B - 10, 2, 4, '#f4cc38'); for (let y = B - 13; y <= B - 7; y += 2) { p.set(10, y, '#fff09a'); p.set(12, y + 1, '#c89a20'); }
    p.line(10, B - 6, 12, B - 14, Gl); p.set(11, B - 15, '#a06a3a'); p.set(12, B - 16, '#c8884a');
  }
  p.outline(PAL.ol); return p.canvas();
}

// ---------------------------------------------------------------- 地面贴片：耕地、石板路、码头木板
export function soilTile(wet) {
  const p = new P(16, 16), b = wet ? '#5a3a24' : '#8a5e3a', d = wet ? '#40281a' : '#6a4428', l = wet ? '#6e4a30' : '#a6764a';
  p.rect(1, 1, 14, 14, b); p.rect(0, 2, 16, 12, b); p.rect(2, 0, 12, 16, b);
  for (let y = 3; y < 15; y += 4) { p.rect(2, y, 12, 1, d); p.rect(2, y - 1, 12, 1, l); }
  for (let i = 0; i < 6; i++) p.set(2 + (hash(i, 1, wet ? 2 : 1) * 12 | 0), 2 + (hash(i, 2, 1) * 12 | 0), d);
  return p.canvas();
}
export function pathTile(seed) {
  const p = new P(16, 16), r = rng(seed), S = PAL.stone;
  const stones = [[1, 1, 7, 6], [9, 1, 6, 5], [1, 8, 5, 7], [7, 7, 8, 8]];
  for (const [x, y, w, h] of stones) {
    const ox = (r() * 2 | 0) - 0, oy = (r() * 2 | 0) - 0;
    for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) {
      const corner = (i === 0 || i === w - 2) && (j === 0 || j === h - 2); if (corner) continue;
      p.set(x + i + ox * 0, y + j + oy * 0, j === 0 || i === 0 ? S[4] : j === h - 2 || i === w - 2 ? S[2] : S[3]);
    }
  }
  return p.canvas();
}
export function plankTile(seed, vertical) {
  const p = new P(16, 16), W = PAL.wood;
  for (let k = 0; k < 4; k++) for (let j = 0; j < 4; j++) for (let i = 0; i < 16; i++) {
    const q = j === 0 ? 4 : j === 3 ? 2 : 3, x = vertical ? k * 4 + j : i, y = vertical ? i : k * 4 + j;
    p.set(x, y, hash(i >> 2, k, seed) > .8 && q === 3 ? W[2] + '' : W[q]);
  }
  for (let k = 0; k < 4; k++) { const a = vertical ? [k * 4 + 1, 2] : [2, k * 4 + 1]; p.set(a[0], a[1], W[1]); p.set(vertical ? a[0] : 13, vertical ? 13 : a[1], W[1]); }
  return p.canvas();
}

// ---------------------------------------------------------------- 物品图标 16×16
export function icon(k) {
  if (ITEMS[k]?.icon) { const p = new P(16, 16); ITEMS[k].icon(p); return p.canvas(); }   // 模块在 defineItems 里自带图标：icon(p) 在 16×16 画板上画
  if (ICON_DIAG.includes(k)) return toolIcon(k).canvas();
  if (TOOL_ICONS.includes(k)) return tool(k).canvas();
  const p = new P(16, 16);
  switch (k) {
    case 'coin': blob(p, [{ x: 8, y: 8, r: 6.5 }], ['#6a4a10', '#a8781a', '#d8a828', '#f4cc48', '#fff0a0'], { min: 1, flat: .5 }); p.line(8, 4, 8, 11, '#a8781a'); p.line(5, 6, 6, 11, '#c89a2a'); p.line(11, 6, 10, 11, '#c89a2a'); break;
    case 'wood': for (let y = 5; y < 13; y++) for (let x = 2; x < 14; x++) p.set(x, y, y < 7 ? PAL.wood[4] : y < 11 ? PAL.wood[3] : PAL.wood[2]); p.ell(12.5, 9, 2.2, 4, '#dcb07a'); p.ell(12.5, 9, 1.2, 2.4, '#b08050'); p.set(5, 8, PAL.wood[1]); p.set(8, 10, PAL.wood[1]); break;
    case 'stone': blob(p, [{ x: 8, y: 9, r: 6, ry: 4.8 }, { x: 5, y: 10, r: 3.5 }], PAL.rock, { flat: .8, seed: 2 }); break;
    case 'radishseed': case 'berryseed': case 'pumpkinseed': case 'sapling': case 'carrotseed': case 'tomatoseed': case 'cornseed': {
      const c = { radishseed: '#e85a7a', berryseed: '#e02a3a', pumpkinseed: '#f08a2a', sapling: '#4f9a3a', carrotseed: '#e8701c', tomatoseed: '#c83a2a', cornseed: '#e8c030' }[k];
      p.rect(3, 2, 10, 13, '#efe0b8'); p.rect(3, 2, 10, 2, '#c8b48a'); p.rect(4, 6, 8, 6, c); p.rect(4, 6, 8, 1, light(c, .4)); p.set(7, 8, '#ffffff'); p.set(8, 9, dark(c, .6)); break;
    }
    case 'radish': p.ell(8, 10, 4.5, 4, '#e85a7a'); p.ell(7, 9, 2, 1.5, '#ffb0c0'); p.line(8, 14, 8, 15, '#f4d0d8'); p.line(8, 6, 5, 1, '#4f9a3a'); p.line(8, 6, 11, 1, '#6ab84a'); p.line(8, 6, 8, 1, '#3f873b'); break;
    case 'berry': p.ell(8, 9.5, 4.5, 5, '#e02a3a'); p.ell(7, 8, 1.8, 2, '#ff7a7a'); for (const [x, y] of [[6, 10], [9, 8], [10, 11], [7, 12]]) p.set(x, y, '#ffe060'); p.rect(5, 3, 6, 2, '#4f9a3a'); p.set(8, 2, '#3f873b'); break;
    case 'pumpkin': blob(p, [{ x: 8, y: 9.5, r: 6.5, ry: 5.2 }], ['#6a2a08', '#a84a10', '#e07a20', '#f8a040', '#ffd090'], { min: 1, flat: .8 }); p.line(6, 6, 6, 13, '#b8561a'); p.line(10, 6, 10, 13, '#b8561a'); p.rect(7, 2, 2, 3, '#5a6a2a'); break;
    case 'carrot': for (let i = 0; i < 9; i++) { const x = 5 + i * .8, y = 6 + i, r = 2.6 - i * .26; p.disc(x, y, Math.max(.6, r), i < 2 ? '#f08a2a' : '#e8701c'); } p.set(5, 6, '#ffb868'); p.set(6, 8, '#ffa850'); p.line(7, 10, 8, 10, '#b8501a'); p.line(8, 13, 9, 13, '#b8501a'); p.line(4, 4, 1, 1, '#4f9a3a'); p.line(5, 4, 5, 0, '#6ab84a'); p.line(4, 5, 0, 4, '#3f873b'); break;
    case 'tomato': blob(p, [{ x: 8, y: 9.5, r: 5.6, ry: 4.8 }], ['#5a0e0a', '#9a1e14', '#d8322a', '#f05a40', '#ffa080'], { min: 1, flat: .8 }); for (const [x, y] of [[8, 4], [6, 5], [10, 5], [7, 5], [9, 5]]) p.set(x, y, '#3f873b'); p.set(8, 3, '#5a6a2a'); p.set(5, 5, '#4f9a3a'); p.set(11, 5, '#4f9a3a'); break;
    case 'corn': p.ell(8, 8, 3.2, 6.2, '#f4cc38'); for (let y = 3; y <= 13; y += 2) for (let x = 6; x <= 10; x += 2) p.set(x + (y % 4 ? 1 : 0), y, '#fff09a'); p.line(4, 15, 6, 5, '#6ab84a'); p.line(12, 15, 10, 5, '#4f9a3a'); p.line(5, 15, 7, 9, '#7cc456'); p.set(8, 1, '#c8884a'); p.set(9, 0, '#a06a3a'); break;
    case 'apple': blob(p, [{ x: 8, y: 9.5, r: 5.5 }], ['#5a0e0e', '#9a1e1e', '#d8322a', '#f05a40', '#ffa080'], { min: 1 }); p.line(8, 5, 9, 2, '#5a3a1a'); p.ell(11, 3.5, 2, 1, '#4f9a3a'); break;
    case 'coconut': blob(p, [{ x: 8, y: 9, r: 5.8 }], ['#2a1608', '#4a2a12', '#6a4022', '#8a5a32', '#aa7a4a'], { min: 1 }); p.set(6, 7, '#2a1608'); p.set(9, 7, '#2a1608'); p.set(8, 10, '#2a1608'); break;
    case 'flower': { const c = '#e8506e'; for (const [x, y] of [[8, 4], [5, 7], [11, 7], [6, 10], [10, 10]]) p.disc(x, y, 2.4, c); p.disc(8, 7.5, 2, '#f8d848'); p.line(8, 11, 8, 15, '#3f873b'); p.set(7, 6, '#ffb0c0'); break; }
    case 'shell': for (let i = 0; i < 7; i++) p.line(8, 13, 2 + i * 2, 3 + Math.abs(i - 3) * .8, i % 2 ? '#f0c0b0' : '#ffe8dc'); p.rect(6, 13, 5, 2, '#d8a090'); break;
    case 'fish': case 'bigfish': { const big = k === 'bigfish', c = big ? ['#1a3a5a', '#2a5a8a', '#3a7ab8', '#6aa8e0', '#b0d8ff'] : ['#3a4a5a', '#5a7a8a', '#7aa0b0', '#a8c8d0', '#e0f0f0']; blob(p, [{ x: 7, y: 8, r: 5.5, ry: 3.6 }], c, { min: 1 }); p.line(12, 8, 15, 5, c[2]); p.line(12, 8, 15, 11, c[2]); p.line(14, 6, 14, 10, c[1]); p.set(4, 7, '#101010'); p.set(4, 6, '#ffffff'); if (big) p.line(6, 5, 10, 5, '#e05a3a'); break; }
    case 'gem': { const pts = [[8, 2], [13, 6], [8, 14], [3, 6]]; for (let y = 2; y <= 14; y++) for (let x = 3; x <= 13; x++) { const top = y < 6 ? (Math.abs(x - 8) <= (y - 2) * 1.25) : Math.abs(x - 8) <= (14 - y) * .63; if (top) p.set(x, y, x < 8 ? (y < 6 ? '#e0b4ff' : '#9a5ae0') : (y < 6 ? '#c08af0' : '#6a2ab0')); } p.line(3, 6, 13, 6, '#f0d8ff'); p.set(6, 4, '#ffffff'); void pts; break; }
    case 'fossil': p.disc(8, 8, 6, '#d8c8a0'); p.disc(8, 8, 4.2, '#c0ac80'); p.disc(8, 8, 2.6, '#d8c8a0'); p.disc(8, 8, 1.2, '#a8946a'); for (let a = 0; a < 6.28; a += .7) p.set(8 + Math.cos(a) * 5, 8 + Math.sin(a) * 5, '#a8946a'); break;
    case 'relic': p.rect(5, 3, 6, 2, '#2a8a80'); p.ell(8, 9.5, 5, 5, '#3fb6a8'); p.ell(6.5, 8, 1.8, 3, '#8ae0d4'); p.rect(6, 13, 4, 2, '#2a8a80'); p.line(4, 9, 12, 9, '#f0c040'); break;
    case 'grilledfish': p.line(1, 14, 15, 3, '#c8a060'); blob(p, [{ x: 8, y: 8.5, r: 5, ry: 3.2 }], ['#3a1e0a', '#6a3a14', '#a8642a', '#d8944a', '#f0c070'], { min: 1 }); p.line(11, 6, 14, 4, '#a8642a'); p.line(11, 10, 14, 12, '#a8642a'); for (const x of [6, 8, 10]) p.line(x, 6, x - 1, 11, '#5a2e10'); p.set(5, 8, '#1a0e08'); break;
    case 'veggiesoup': p.ell(8, 9, 7, 2.6, '#e05a2a'); p.ell(8, 8.6, 6, 1.8, '#f08a4a'); for (const [x, y, c] of [[5, 9, '#7cc456'], [9, 8, '#f4cc38'], [11, 9, '#7cc456'], [7, 8, '#ff9a5a']]) p.set(x, y, c); for (let y = 10; y < 15; y++) { const w = 7 - (y - 10) * 1.1; p.line(8 - w, y, 8 + w - 1, y, y === 10 ? '#f0e8d8' : '#d8ccb8'); } p.line(2, 10, 14, 10, '#fff8ec'); for (const x of [5, 8, 11]) p.set(x, 5 - (x % 2), '#e8f0f0'); break;
    case 'jam': p.rect(4, 5, 8, 10, '#c8202e'); p.rect(4, 5, 8, 2, '#e8505a'); p.rect(5, 8, 2, 5, '#ff8a8a'); p.rect(3, 2, 10, 3, '#f0e0c0'); for (let x = 3; x < 13; x += 2) p.set(x, 3, '#d84a5a'); p.rect(5, 9, 6, 3, '#f4e8d0'); p.set(7, 10, '#c8202e'); p.set(8, 10, '#c8202e'); break;
    case 'pie': p.ell(8, 10, 7, 4.2, '#c88a42'); p.ell(8, 9.5, 5.8, 3.2, '#f08a2a'); for (const x of [5, 8, 11]) p.line(x, 7, x, 12, '#e8b070'); p.line(3, 9, 13, 9, '#e8b070'); p.line(3, 11, 13, 11, '#e8b070'); p.line(2, 12, 14, 12, '#a86a2a'); p.set(6, 8, '#ffc070'); break;
    case 'roastcorn': p.line(8, 15, 8, 11, '#c8a060'); p.ell(8, 7, 3.2, 5.6, '#e8b028'); for (let y = 3; y <= 11; y += 2) for (let x = 6; x <= 10; x += 2) p.set(x + (y % 4 ? 1 : 0), y, '#fff09a'); for (const [x, y] of [[7, 4], [9, 7], [6, 9], [10, 10], [8, 2]]) p.set(x, y, '#8a4a14'); break;
    case 'cocodrink': blob(p, [{ x: 8, y: 10, r: 6, ry: 4.6 }], ['#2a1608', '#4a2a12', '#6a4022', '#8a5a32', '#aa7a4a'], { min: 1 }); p.ell(8, 8, 5, 1.6, '#f8f4ec'); p.ell(8, 8, 3.6, 1, '#ffffff'); p.line(10, 8, 13, 1, '#e8506e'); p.line(11, 8, 14, 1, '#ff8aa0'); p.set(4, 7, '#7cc456'); p.set(3, 6, '#4f9a3a'); break;
    case 'heart': p.disc(5.5, 6, 3, '#e8506e'); p.disc(10.5, 6, 3, '#e8506e'); for (let y = 6; y < 14; y++) p.line(8 - (14 - y), y, 8 + (14 - y) - 1, y, '#e8506e'); p.set(4, 5, '#ffb0c0'); break;
  }
  p.outline(PAL.ol); return p.canvas();
}

// ---------------------------------------------------------------- 建筑
function planks(p, x0, y0, w, h, base, step = 4) {
  const R = [dark(base, .55), dark(base, .78), base, light(base, .18)];
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
    const j = (y - y0) % step; let q = j === 0 ? 3 : j === step - 1 ? 1 : 2;
    if (j !== 0 && j !== step - 1 && hash(x >> 3, (y - y0) / step | 0, 5) > .85) q = 1;
    if ((x + ((y - y0) / step | 0) * 7) % 19 === 0 && j !== 0) q = 0;
    p.set(x, y, R[q]);
  }
}
function shingles(p, x0, y0, w, h, base) {
  const R = [dark(base, .5), dark(base, .72), base, light(base, .2)];
  for (let y = y0; y < y0 + h; y++) {
    const row = (y - y0) / 5 | 0, j = (y - y0) % 5, off = row % 2 ? 3 : 0;
    for (let x = x0; x < x0 + w; x++) {
      const k = (x - x0 + off) % 6; let q = j === 4 ? 0 : j === 0 ? 3 : 2;
      if (k === 0 && j < 4) q = 1; if (j === 3 && (k === 1 || k === 5)) q = 1;
      p.set(x, y, R[q]);
    }
  }
}
function win(p, x, y, w, h, lit) {
  p.rect(x - 1, y - 1, w + 2, h + 2, '#f0e0c0'); p.rect(x, y, w, h, lit ? '#ffd870' : '#6fa8c8');
  if (!lit) { p.rect(x, y, w, 2, '#a8d8f0'); p.set(x + 1, y + 2, '#a8d8f0'); }
  else { p.rect(x, y, w, 2, '#fff0b0'); }
  p.rect(x + (w >> 1), y, 1, h, '#c8a878'); p.rect(x, y + (h >> 1), w, 1, '#c8a878');
  p.rect(x - 2, y + h + 1, w + 4, 2, '#8a5a32');
}
export const ROOFS = ['#b8483a', '#4a6fa8', '#4f8a4f', '#8a5a3a', '#7a5a9a', '#c8783a'];
export function house(roof = ROOFS[0], lit = false) {
  const W = 80, H = 90, p = new P(W, H);
  planks(p, 6, 44, 68, 40, '#c08a52');                       // 墙
  p.rect(6, 44, 4, 40, '#80522e'); p.rect(70, 44, 4, 40, '#6a4428'); p.rect(6, 44, 68, 3, '#5e3b22');
  for (let x = 6; x < 74; x += 5) p.rect(x, 82, 4, 6, hash(x, 1, 2) > .5 ? '#8a8a90' : '#77777f'); p.rect(6, 82, 68, 1, '#5a5a62');
  p.rect(33, 58, 14, 28, '#5e3b22'); planks(p, 35, 60, 10, 26, '#80522e', 3); p.set(43, 72, '#f0c040'); p.set(43, 73, '#a07a20'); p.rect(33, 58, 14, 2, '#3b2416');
  p.rect(31, 86, 18, 3, '#9a9aa0'); p.rect(31, 86, 18, 1, '#c0c0c4');
  win(p, 14, 56, 12, 10, lit); win(p, 54, 56, 12, 10, lit);
  for (const x0 of [12, 52]) for (let i = 0; i < 8; i++) p.set(x0 + 1 + i * 2, 68, ['#e8506e', '#f4c430', '#ffffff', '#9a6ad8'][i % 4]);
  // 屋顶
  for (let y = 4; y < 46; y++) { const t = (y - 4) / 42, hw = 30 + t * 10; shingles(p, Math.round(40 - hw), y, Math.round(hw * 2), 1, roof); }
  for (let y = 4; y < 46; y += 5) { /* 屋脊线 */ }
  p.rect(10, 4, 60, 3, dark(roof, .55)); p.rect(14, 3, 52, 1, light(roof, .3));
  p.rect(56, 0, 9, 14, '#8a6a5a'); p.rect(56, 0, 9, 2, '#5a4a42'); p.rect(56, 2, 3, 12, '#a88a7a');
  p.outline(PAL.ol); return p.canvas();
}
export function shop() {
  const back = new P(68, 66), front = new P(68, 66);
  for (const x of [5, 60]) { back.rect(x, 10, 4, 50, PAL.wood[2]); back.rect(x, 10, 1, 50, PAL.wood[4]); }
  back.rect(9, 14, 51, 24, '#c8b090'); planks(back, 9, 14, 51, 24, '#b89a70', 6);   // 后面的货架
  for (let i = 0; i < 6; i++) { const x = 12 + i * 8; back.rect(x, 18, 6, 6, ['#d8322a', '#f08a2a', '#e8506e', '#f4c430', '#4f9a3a', '#e02a3a'][i]); back.set(x, 18, '#fff'); }
  for (let i = 0; i < 6; i++) { const x = 12 + i * 8; back.rect(x, 28, 6, 6, ['#efe0b8', '#7aa0b0', '#efe0b8', '#d8c8a0', '#efe0b8', '#9aa4ae'][i]); }
  // 条纹遮阳棚
  for (let y = 2; y < 16; y++) for (let x = 2; x < 66; x++) { const st = ((x - 2) / 8 | 0) % 2; back.set(x, y, y < 4 ? '#7a2a22' : st ? (y < 6 ? '#ffffff' : '#ece4d8') : (y < 6 ? '#e85a4a' : '#c8402f')); }
  for (let x = 2; x < 66; x += 8) { back.disc(x + 4, 16, 4, ((x - 2) / 8 | 0) % 2 ? '#ece4d8' : '#c8402f'); }
  back.rect(2, 1, 64, 2, '#5a1e18');
  // 柜台
  planks(front, 4, 40, 60, 22, '#a06c3c', 5); front.rect(2, 38, 64, 4, PAL.wood[4]); front.rect(2, 41, 64, 1, PAL.wood[1]);
  front.rect(4, 60, 60, 2, PAL.wood[0]);
  const crate = (x, c1, c2) => { front.rect(x, 30, 12, 9, PAL.wood[3]); front.rect(x, 30, 12, 1, PAL.wood[5]); front.rect(x, 34, 12, 1, PAL.wood[2]); for (let i = 0; i < 5; i++) { front.disc(x + 2 + i * 2, 30, 1.8, i % 2 ? c2 : c1); } };
  crate(8, '#f08a2a', '#ffb860'); crate(24, '#d8322a', '#ff7a5a'); crate(46, '#e85a7a', '#7cc456');
  front.rect(28, 48, 12, 8, '#efe0b8'); front.rect(30, 50, 8, 4, '#f0c040'); front.set(31, 51, '#fff8c0');
  back.outline(PAL.ol); front.outline(PAL.ol);
  return { back: back.canvas(), front: front.canvas() };
}
export function tent() {
  const p = new P(52, 44), C = ['#8a5a32', '#c8884a', '#e8a860', '#f4c890'];
  for (let y = 4; y < 40; y++) { const t = (y - 4) / 36, hw = 3 + t * 22; for (let x = Math.round(26 - hw); x <= 26 + hw; x++) { const s = (x - 26) / hw; p.set(x, y, s < -.45 ? C[3] : s < .2 ? C[2] : C[1]); } }
  for (let y = 18; y < 40; y++) { const t = (y - 18) / 22, hw = 1 + t * 8; for (let x = Math.round(26 - hw); x <= 26 + hw; x++) p.set(x, y, y > 36 ? '#2a1a12' : '#3b2416'); }
  p.line(26, 4, 26, 18, C[0]); p.line(6, 39, 46, 39, C[0]);
  p.line(2, 41, 12, 22, '#a08060'); p.line(50, 41, 40, 22, '#a08060');
  p.rect(1, 41, 2, 2, '#6a4a2a'); p.rect(49, 41, 2, 2, '#6a4a2a');
  p.outline(PAL.ol); return p.canvas();
}
export function mailbox(flag) {
  const p = new P(16, 28);
  p.rect(7, 12, 2, 15, PAL.wood[2]); p.rect(7, 12, 1, 15, PAL.wood[4]);
  p.rect(2, 4, 12, 9, '#4a7ab8'); p.rect(3, 3, 10, 1, '#4a7ab8'); p.rect(2, 4, 12, 2, '#7aa8e0'); p.rect(2, 11, 12, 2, '#2a5a8a'); p.rect(3, 6, 1, 5, '#2a5a8a');
  if (flag) { p.rect(14, 1, 1, 8, '#5a5a62'); p.rect(14, 1, 2, 3, '#e03a2a'); } else { p.rect(14, 8, 2, 1, '#5a5a62'); p.rect(14, 9, 2, 3, '#a02a1e'); }
  p.rect(3, 26, 10, 2, '#77777f');
  p.outline(PAL.ol); return p.canvas();
}
export function lamp(lit) {
  const p = new P(16, 38);
  p.rect(7, 12, 2, 24, '#3a3a44'); p.rect(7, 12, 1, 24, '#5a5a66'); p.rect(5, 34, 6, 3, '#4a4a54');
  p.rect(4, 3, 8, 9, '#2a2a32'); p.rect(5, 5, 6, 6, lit ? '#ffe080' : '#c8d8e0'); if (lit) p.rect(6, 6, 4, 4, '#fff6c8'); else p.rect(5, 5, 2, 2, '#ffffff');
  p.rect(3, 2, 10, 2, '#3a3a44'); p.rect(6, 0, 4, 2, '#3a3a44');
  p.outline(PAL.ol); return p.canvas();
}
export function bench() {
  const p = new P(32, 22);
  planks(p, 2, 2, 28, 8, '#a06c3c', 4); planks(p, 1, 11, 30, 5, '#bf8a52', 5);
  p.rect(3, 10, 2, 1, '#5e3b22'); p.rect(27, 10, 2, 1, '#5e3b22');
  p.rect(3, 16, 2, 5, '#5e3b22'); p.rect(27, 16, 2, 5, '#5e3b22');
  p.outline(PAL.ol); return p.canvas();
}
export function sign() {
  const p = new P(16, 26);
  p.rect(7, 12, 2, 13, PAL.wood[2]); planks(p, 1, 2, 14, 11, '#a06c3c', 4); p.rect(3, 4, 9, 6, '#f3ead6'); p.rect(4, 5, 6, 1, '#b8a888'); p.rect(4, 7, 7, 1, '#b8a888'); p.set(7, 4, '#d8322a');
  p.outline(PAL.ol); return p.canvas();
}
export function fence(m) {      // m: 1 左 2 右 4 上 8 下
  const p = new P(16, 24), W = PAL.wood;
  if (m & 1) { p.rect(0, 10, 7, 2, W[4]); p.rect(0, 15, 7, 2, W[3]); }
  if (m & 2) { p.rect(9, 10, 7, 2, W[4]); p.rect(9, 15, 7, 2, W[3]); }
  if (m & 4) { p.rect(7, 0, 2, 7, W[3]); }
  p.rect(6, 6, 4, 16, W[3]); p.rect(6, 6, 1, 16, W[5]); p.rect(9, 6, 1, 16, W[1]); p.rect(6, 5, 4, 1, W[5]);
  if (m & 8) { p.rect(7, 22, 2, 2, W[3]); }
  p.outline(PAL.ol); return p.canvas();
}
export function flowerbed(seed = 1) {
  const p = new P(32, 22), r = rng(seed);
  planks(p, 1, 10, 30, 10, '#a06c3c', 5); p.rect(2, 8, 28, 3, '#5a3a24');
  for (let i = 0; i < 9; i++) { const x = 3 + i * 3 + (r() * 2 | 0), y = 3 + (r() * 4 | 0), [c, cl] = FLOWER_COLORS[(r() * 6) | 0]; p.line(x, y + 2, x, 9, '#3f873b'); p.set(x, y - 1, c); p.set(x - 1, y, c); p.set(x + 1, y, c); p.set(x, y + 1, c); p.set(x, y, cl); }
  p.outline(PAL.ol); return p.canvas();
}
export function well() {
  const p = new P(36, 48), S = PAL.stone;
  for (let y = 24; y < 44; y++) for (let x = 3; x < 33; x++) { const row = (y - 24) / 4 | 0, k = (x + row * 3) % 7; p.set(x, y, (y - 24) % 4 === 0 || k === 0 ? S[1] : x < 10 ? S[4] : x > 26 ? S[2] : S[3]); }
  p.ell(18, 24, 15, 6, S[3]); p.ell(18, 24, 11, 4, '#1a2a3a'); p.ell(18, 25, 8, 2.4, '#2a4a6a');
  p.rect(4, 4, 3, 22, PAL.wood[2]); p.rect(29, 4, 3, 22, PAL.wood[1]);
  for (let y = 0; y < 8; y++) shingles(p, 1 + y, y, 34 - y * 2, 1, '#8a5a3a');
  p.line(18, 8, 18, 18, '#5a4a3a'); p.rect(15, 18, 6, 5, PAL.wood[3]); p.rect(15, 18, 6, 1, PAL.wood[5]);
  p.outline(PAL.ol); return p.canvas();
}
export function windmill() {
  const p = new P(52, 92);
  for (let y = 26; y < 88; y++) { const t = (y - 26) / 62, hw = 12 + t * 9; for (let x = Math.round(26 - hw); x <= 26 + hw; x++) { const s = (x - 26) / hw; p.set(x, y, s < -.5 ? '#fff4e4' : s < .3 ? '#ece0cc' : '#c8b8a0'); } }
  for (let y = 30; y < 88; y += 9) for (let x = 5; x < 48; x++) if (p.get(x, y)) p.set(x, y, '#b8a890');
  for (let y = 8; y < 30; y++) { const t = (y - 8) / 22, hw = 3 + t * 13; shingles(p, Math.round(26 - hw), y, Math.round(hw * 2), 1, '#a8483a'); }
  p.rect(21, 70, 10, 18, '#5e3b22'); p.rect(21, 70, 10, 2, '#3b2416'); win(p, 23, 44, 6, 7, false);
  p.outline(PAL.ol); return p.canvas();
}
export function lighthouse(lit) {
  const p = new P(48, 124);
  for (let y = 34; y < 118; y++) { const t = (y - 34) / 84, hw = 9 + t * 8, band = ((y - 34) / 14 | 0) % 2; for (let x = Math.round(24 - hw); x <= 24 + hw; x++) { const s = (x - 24) / hw; const c = band ? ['#f4ece0', '#e0d4c4', '#b8aa98'] : ['#e86050', '#c8402f', '#8a2a20']; p.set(x, y, c[s < -.45 ? 0 : s < .35 ? 1 : 2]); } }
  p.rect(6, 116, 36, 6, '#77777f'); p.rect(6, 116, 36, 1, '#9a9aa0');
  p.rect(10, 28, 28, 4, '#3a3a44'); p.rect(14, 14, 20, 14, '#2a2a32'); p.rect(16, 16, 16, 11, lit ? '#fff0a0' : '#a8d0e0'); if (lit) p.rect(19, 18, 10, 7, '#ffffff');
  for (let x = 16; x < 32; x += 5) p.rect(x, 16, 1, 11, '#2a2a32');
  for (let y = 4; y < 14; y++) { const hw = 3 + (y - 4) * 1.1; p.rect(Math.round(24 - hw), y, Math.round(hw * 2), 1, y < 7 ? '#a8483a' : '#c8402f'); }
  p.rect(23, 1, 2, 3, '#3a3a44');
  p.rect(20, 98, 8, 18, '#5e3b22'); win(p, 21, 60, 6, 6, lit);
  p.outline(PAL.ol); return p.canvas();
}
export function campfire() {
  const p = new P(16, 14);
  for (let a = 0; a < 6.28; a += .8) p.ell(8 + Math.cos(a) * 6, 9 + Math.sin(a) * 3.2, 1.8, 1.4, a > 3.14 ? PAL.stone[3] : PAL.stone[2]);
  p.line(3, 11, 12, 7, PAL.wood[2]); p.line(4, 7, 13, 11, PAL.wood[3]); p.rect(6, 8, 4, 2, '#2a1a12');
  p.outline(PAL.ol); return p.canvas();
}
export function flames(f) {
  const p = new P(12, 14), C = ['#c8301a', '#f07a20', '#ffc040', '#fff0a0'];
  for (let y = 0; y < 14; y++) for (let x = 0; x < 12; x++) {
    const dx = (x - 6) / 5, t = y / 13, wob = Math.sin(y * .9 + f * 2.1) * .18;
    const w2 = t * (1 - t * .3) * 1.1 + .05; if (Math.abs(dx + wob * (1 - t)) > w2) continue;
    const heat = t - Math.abs(dx) * .8 + (hash(x, y, f) - .5) * .2; p.set(x, y, C[clamp(Math.floor(heat * 4), 0, 3)]);
  }
  return p.canvas();
}
export function sprinkler() {
  const p = new P(16, 18), S = PAL.stone;
  p.ell(8, 15, 5.5, 2.6, S[2]); p.ell(8, 14.5, 4.5, 1.8, S[3]); p.rect(6, 14, 4, 1, S[4]);     // 石头底座
  p.rect(7, 6, 2, 8, '#a8682e'); p.rect(7, 6, 1, 8, '#d89850');                                // 铜管
  p.rect(4, 4, 8, 2, '#b8783a'); p.rect(4, 4, 8, 1, '#e8b068'); p.rect(7, 3, 2, 1, '#e8b068');  // 旋转喷头
  for (const x of [3, 12]) { p.set(x, 4, '#5a7a90'); p.set(x, 5, '#3a5a70'); }
  p.outline(PAL.ol);
  for (const [x, y] of [[1, 2], [14, 1], [2, 0], [13, 3]]) p.set(x, y, '#a8e4f0');           // 几颗水珠
  return p.canvas();
}
export function scarecrow() {
  const p = new P(18, 34);
  p.rect(8, 10, 2, 23, PAL.wood[2]); p.rect(1, 14, 16, 2, PAL.wood[3]);
  p.rect(4, 14, 10, 10, '#4a7ab8'); p.rect(4, 14, 10, 2, '#7aa8e0'); p.rect(6, 17, 2, 2, '#c8402f');
  p.ell(9, 8, 4.5, 4.5, '#d8b878'); p.set(7, 8, '#2a1d1b'); p.set(11, 8, '#2a1d1b'); p.line(7, 10, 11, 10, '#8a6a42');
  p.rect(3, 3, 12, 2, '#8a5a32'); p.rect(5, 0, 8, 4, '#a06c3c');
  for (const x of [1, 16]) p.line(x, 15, x + (x < 8 ? -1 : 1), 18, '#e8c870');
  p.outline(PAL.ol); return p.canvas();
}
export function chest(open) {
  const p = new P(16, 16), W = PAL.wood;
  p.rect(1, 7, 14, 8, W[3]); p.rect(1, 7, 14, 1, W[5]); p.rect(1, 13, 14, 2, W[1]);
  if (open) { p.rect(1, 1, 14, 5, W[2]); p.rect(2, 6, 12, 2, '#f4cc48'); p.set(4, 6, '#fff0a0'); p.set(9, 6, '#ffffff'); }
  else { p.rect(1, 3, 14, 5, W[4]); p.rect(1, 3, 14, 1, W[5]); }
  p.rect(3, open ? 1 : 3, 2, open ? 14 : 12, '#c8a040'); p.rect(11, open ? 1 : 3, 2, open ? 14 : 12, '#c8a040'); p.rect(7, 7, 2, 3, '#f0d060');
  p.outline(PAL.ol); return p.canvas();
}
export function pillar(v = 0) {
  const p = new P(18, 40), S = ['#4a4a52', '#6a6a72', '#8a8a90', '#a8a8ac', '#c8c6c0'], top = v ? 18 : 6;
  for (let y = top; y < 36; y++) for (let x = 4; x < 14; x++) { const k = (x - 4); p.set(x, y, k < 2 ? S[4] : k < 5 ? S[3] : k < 8 ? S[2] : S[1]); }
  for (let y = top; y < 36; y += 6) p.rect(4, y, 10, 1, S[1]);
  for (let x = 4; x < 14; x++) { const b = Math.round(hash(x, v, 3) * 3); for (let k = 0; k < b; k++) p.set(x, top + k, 0); }
  p.rect(2, 34, 14, 4, S[2]); p.rect(2, 34, 14, 1, S[4]);
  for (let i = 0; i < 6; i++) p.set(4 + (hash(i, v, 8) * 10 | 0), top + 4 + (hash(i, v, 9) * 24 | 0), '#5a8a4a');
  p.outline(PAL.ol); return p.canvas();
}
export function statue() {      // 长了青苔的石猫头鹰，守着遗迹
  const p = new P(24, 46), S = ['#4c4a52', '#66646c', '#86848a', '#a4a2a4', '#c4c2bc'], D = S[0], M = ['#4f7a3e', '#6f9a4e', '#8fba5e'];
  p.rect(2, 33, 20, 11, S[2]); p.rect(2, 33, 20, 2, S[3]); p.rect(2, 33, 20, 1, S[4]); p.rect(2, 42, 20, 2, S[1]);
  p.rect(2, 38, 20, 1, S[1]); for (const x of [7, 15]) p.rect(x, 35, 1, 3, S[1]); for (const x of [4, 11, 18]) p.rect(x, 39, 1, 3, S[1]);
  p.set(16, 40, D); p.set(17, 41, D); p.set(15, 41, D);
  blob(p, [{ x: 12, y: 24, r: 7, ry: 9 }, { x: 12, y: 14, r: 7, ry: 6 }], S, { min: 1, seed: 6 });
  for (const [x, y] of [[5, 7], [6, 8], [5, 8], [6, 9], [18, 7], [17, 8], [18, 8], [17, 9]]) p.set(x, y, y < 8 ? S[3] : S[2]);
  p.line(6, 10, 10, 11, D); p.line(13, 11, 17, 10, D);
  for (const ex of [9, 15]) { p.disc(ex, 13.5, 2.6, S[4]); p.disc(ex, 13.5, 1.4, '#d89a3a'); p.set(ex, 13, '#2a1a12'); p.set(ex - 1, 12, '#fff4d8'); }
  p.rect(11, 15, 2, 2, '#8a7a5a'); p.set(11, 17, '#6a5a44');
  p.line(5, 18, 6, 29, S[1]); p.line(18, 18, 17, 29, S[1]); p.line(6, 21, 7, 28, S[0]); p.line(17, 21, 16, 28, S[0]);
  for (let y = 20; y < 30; y += 3) for (let x = 9 + (y % 2); x < 16; x += 3) { p.set(x, y, S[1]); p.set(x + 1, y + 1, S[1]); }
  p.rect(8, 32, 3, 1, S[1]); p.rect(13, 32, 3, 1, S[1]);
  for (const [x, y, k] of [[9, 8, 1], [10, 8, 2], [11, 8, 1], [14, 8, 0], [3, 33, 1], [4, 33, 2], [5, 34, 0], [19, 33, 1], [20, 34, 0], [7, 30, 0], [6, 26, 1], [17, 24, 0], [12, 33, 1], [13, 33, 2]]) p.set(x, y, M[k]);
  p.outline(PAL.ol); return p.canvas();
}
// 小船：横向（朝右）和竖向（朝上），分底和前沿两层，人坐中间
export function boat() {
  const W = PAL.wood, mk = (w, h) => new P(w, h);
  const sb = mk(40, 22), sf = mk(40, 22);
  for (let x = 2; x < 38; x++) { const t = (x - 2) / 36, bot = 14 + Math.round(Math.sin(t * Math.PI) * 4), topY = 8 - (x > 30 ? (x - 30) * .6 : 0); for (let y = Math.round(topY); y <= bot; y++) sb.set(x, y, y < 10 ? W[4] : y < 13 ? W[3] : W[2]); }
  sb.rect(6, 9, 26, 3, '#3b2416');
  for (let x = 2; x < 38; x++) { const t = (x - 2) / 36, bot = 14 + Math.round(Math.sin(t * Math.PI) * 4); for (let y = 12; y <= bot; y++) sf.set(x, y, y < 14 ? W[4] : y === bot ? W[1] : W[3]); sf.set(x, 12, W[5]); }
  sb.outline(PAL.ol); sf.outline(PAL.ol);
  const vb = mk(22, 40), vf = mk(22, 40);
  for (let y = 2; y < 38; y++) { const t = (y - 2) / 36, hw = Math.min(8, 2 + Math.sin(t * Math.PI * .9 + .2) * 8); for (let x = Math.round(11 - hw); x <= 11 + hw; x++) vb.set(x, y, Math.abs(x - 11) > hw - 2 ? W[4] : '#3b2416'); }
  for (let y = 26; y < 38; y++) { const t = (y - 2) / 36, hw = Math.min(8, 2 + Math.sin(t * Math.PI * .9 + .2) * 8); for (let x = Math.round(11 - hw); x <= 11 + hw; x++) vf.set(x, y, y === 26 ? W[5] : W[3]); }
  vb.rect(5, 16, 12, 2, W[3]); vb.outline(PAL.ol); vf.outline(PAL.ol);
  return { side: [sb.canvas(), sf.canvas()], sideL: [sb.flip().canvas(), sf.flip().canvas()], up: [vb.canvas(), vf.canvas()] };
}
export function lily(v) {
  const p = new P(14, 10); p.ell(7, 5, 6, 4, '#4f9a3a'); p.ell(6, 4, 4, 2.5, '#6ab84a'); p.line(7, 5, 12, 3, '#2f6b35');
  if (v) { p.disc(5, 4, 1.6, '#f4b0c8'); p.set(5, 4, '#ffffff'); }
  p.outline('#2a5a3a'); return p.canvas();
}

export function board() {
  const p = new P(26, 30), W = PAL.wood;
  p.rect(3, 8, 2, 21, W[2]); p.rect(21, 8, 2, 21, W[1]);
  planks(p, 1, 8, 24, 14, '#a06c3c', 4); p.rect(0, 5, 26, 3, '#8a5a3a'); p.rect(0, 5, 26, 1, '#b8784a');
  p.rect(4, 10, 7, 8, '#f3ead6'); p.rect(13, 11, 8, 6, '#fff4c8'); p.rect(5, 12, 5, 1, '#b8a888'); p.rect(5, 14, 4, 1, '#b8a888'); p.rect(14, 13, 6, 1, '#c8a868');
  p.set(7, 10, '#d8322a'); p.set(17, 11, '#4a7ab8');
  p.outline(PAL.ol); return p.canvas();
}
// 风车叶片：转 90° 就重复，预先画 8 帧，保证像素清晰
export function blades() {
  const out = [], N = 8, S = 64, c = S / 2;
  for (let f = 0; f < N; f++) {
    const p = new P(S, S), a0 = f / N * Math.PI / 2;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const dx = x + .5 - c, dy = y + .5 - c;
      for (let k = 0; k < 4; k++) {
        const a = a0 + k * Math.PI / 2, u = dx * Math.cos(a) + dy * Math.sin(a), v = -dx * Math.sin(a) + dy * Math.cos(a);
        if (u < 0 || u > 28) continue;
        if (Math.abs(v) <= 1) { p.set(x, y, v < 0 ? '#6a4529' : '#4a2f1f'); break; }
        if (u >= 6 && u <= 27 && v > 1 && v <= 8) { const grid = (u % 5) < 1 || Math.abs(v - 4.5) < .5; p.set(x, y, grid ? '#a88a6a' : v < 4 ? '#f4ecdc' : '#e0d4c0'); break; }
      }
    }
    p.disc(c, c, 3, '#5e3b22'); p.disc(c - .5, c - .5, 1.5, '#a06c3c');
    p.outline(PAL.ol); out.push(p.canvas());
  }
  return out;
}
