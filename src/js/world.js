// 世界：用种子生成岛屿地形（两个人同一个种子 → 同一座岛），再把地面逐像素画出来
import { TILE, rng, hash, noise, fbm, bayer, clamp } from './util.js';
import { pc } from './art.js';

export const MW = 112, MH = 92;
export const T = { DEEP: 0, SEA: 1, SAND: 2, GRASS: 3, DIRT: 4, POND: 5, STONE: 6, DOCK: 7 };
const WALK = [0, 0, 1, 1, 1, 0, 1, 1];

export class World {
  constructor(seed) {
    this.seed = seed; this.W = MW; this.H = MH;
    this.t = new Uint8Array(MW * MH); this.nat = new Map(); this.fixed = [];
    this.gen();
  }
  type(x, y) { return x < 0 || y < 0 || x >= MW || y >= MH ? T.DEEP : this.t[y * MW + x]; }
  walk(x, y) { return WALK[this.type(x, y)] === 1; }
  water(x, y) { const k = this.type(x, y); return k === T.DEEP || k === T.SEA || k === T.POND; }
  sea(x, y) { const k = this.type(x, y); return k === T.DEEP || k === T.SEA; }
  px(x, y) { x = Math.floor(x); y = Math.floor(y); return !this.pcls || x < 0 || y < 0 || x >= MW * TILE || y >= MH * TILE ? 0 : this.pcls[y * MW * TILE + x]; }
  land(x, y) { const k = this.type(x, y); return k === T.SAND || k === T.GRASS || k === T.DIRT || k === T.STONE; }

  gen() {
    const S = this.seed, R = rng(S), n1 = noise(S + 11), n2 = noise(S + 23), n3 = noise(S + 37), n4 = noise(S + 41), n5 = noise(S + 53), W = MW, H = MH, t = this.t;
    const cx = 46 + (R() - .5) * 4, cy = 50 + (R() - .5) * 4, rx = 31, ry = 28, ix = 95 + (R() - .5) * 3, iy = 19 + (R() - .5) * 3, ir = 8;
    this.center = { x: cx, y: cy }; this.islet = { x: Math.round(ix), y: Math.round(iy) };
    let land = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const e = 1 - Math.hypot((x + .5 - cx) / rx, (y + .5 - cy) / ry) + (fbm(n1, x * .045, y * .045, 4) - .5) * 1.15 + (n2(x * .11 + 40, y * .11) - .5) * .25;
      const di = Math.hypot(x + .5 - ix, y + .5 - iy), e2 = 1 - di / ir + (fbm(n2, x * .14, y * .14, 3) - .5) * .5;
      land[y * W + x] = ((e > 0 && di > ir + 7) || e2 > 0) && x > 3 && y > 3 && x < W - 4 && y < H - 4 ? 1 : 0;
    }
    for (let pass = 0; pass < 3; pass++) {
      const c = land.slice();
      for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
        let n = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (i || j) n += c[(y + j) * W + x + i];
        if (n >= 5) land[y * W + x] = 1; else if (n <= 3) land[y * W + x] = 0;
      }
    }
    // 去掉零碎的小岛
    const comp = new Int32Array(W * H).fill(-1), sizes = [];
    for (let s = 0; s < W * H; s++) {
      if (!land[s] || comp[s] >= 0) continue;
      const id = sizes.length, q = [s]; comp[s] = id; let n = 0;
      while (q.length) { const i = q.pop(); n++; const x = i % W, y = (i / W) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + a, yy = y + b; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const k = yy * W + xx; if (land[k] && comp[k] < 0) { comp[k] = id; q.push(k); } } }
      sizes.push(n);
    }
    for (let i = 0; i < W * H; i++) if (land[i] && sizes[comp[i]] < 24) land[i] = 0;
    const dW = bfs(W, H, i => !land[i]), dL = bfs(W, H, i => land[i]);
    this.dL = dL;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (!land[i]) { t[i] = dL[i] >= 4 + (n3(x * .2, y * .2) > .6 ? 1 : 0) ? T.DEEP : T.SEA; continue; }
      const isl = Math.hypot(x - ix, y - iy) < ir + 5, sw = isl ? 2.6 : 1.3 + fbm(n3, x * .1, y * .1, 2) * 1.8;
      t[i] = dW[i] <= sw ? T.SAND : T.GRASS;
    }
    // 村子广场：岛中间偏南、离海够远的地方
    let best = null, bd = 1e9;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (!land[i] || dW[i] < 8 || Math.hypot(x - ix, y - iy) < ir + 6) continue; const d = Math.hypot(x - cx, y - (cy + 6)); if (d < bd) { bd = d; best = { x, y }; } }
    if (!best) best = { x: Math.round(cx), y: Math.round(cy) };
    const vx = best.x, vy = best.y; this.village = { x: vx, y: vy };
    const reserve = new Uint8Array(W * H), res = (x, y) => { if (x >= 0 && y >= 0 && x < W && y < H) reserve[y * W + x] = 1; };
    for (let y = vy - 6; y <= vy + 6; y++) for (let x = vx - 9; x <= vx + 9; x++) {
      const d = ((x - vx) / 7.5) ** 2 + ((y - vy) / 4.6) ** 2 + (n4(x * .4, y * .4) - .5) * .5;
      if (d <= 1 && this.land(x, y)) t[y * W + x] = T.DIRT;
      if (d <= 1.9) res(x, y);
    }
    // 往南修一条小路到海边，再搭一座码头
    let yc = vy + 4; while (yc < H - 2 && land[yc * W + vx] && land[yc * W + vx + 1]) yc++;
    for (let y = vy; y < yc; y++) for (const x of [vx, vx + 1]) { if (t[y * W + x] === T.GRASS) t[y * W + x] = T.DIRT; res(x, y); res(x - 1, y); res(x + 2, y); }
    const dockLen = 6; this.dock = { x: vx, y0: yc, y1: Math.min(H - 2, yc + dockLen - 1) };
    for (let y = yc; y <= this.dock.y1; y++) for (const x of [vx, vx + 1]) { if (!land[y * W + x]) t[y * W + x] = T.DOCK; res(x, y); }
    for (let y = yc - 1; y <= this.dock.y1 + 2; y++) for (let x = vx - 1; x <= vx + 4; x++) res(x, y);
    this.boatHome = { x: (vx + 2.5) * TILE, y: (this.dock.y1 + .2) * TILE };
    // 池塘：西北边
    let pb = null, pbd = -1;
    for (let y = 6; y < cy - 3; y++) for (let x = 6; x < cx - 5; x++) { const i = y * W + x; if (!land[i] || dW[i] < 6 || reserve[i]) continue; const s = Math.min(dW[i], 9) + R() * 2 + Math.hypot(x - vx, y - vy) * .35; if (s > pbd) { pbd = s; pb = { x, y }; } }
    if (pb) {
      this.pond = pb;
      for (let y = pb.y - 5; y <= pb.y + 5; y++) for (let x = pb.x - 6; x <= pb.x + 6; x++) {
        const d = ((x - pb.x) / 4.3) ** 2 + ((y - pb.y) / 3.3) ** 2 + (n5(x * .5, y * .5) - .5) * .6;
        if (d <= 1 && t[y * W + x] === T.GRASS) t[y * W + x] = T.POND;
        if (d <= 1.7) res(x, y);
      }
      // 小路通到池塘
      const sx = vx - 6, sy = vy - 2, ex = pb.x + 3, ey = pb.y + 3, n = Math.ceil(Math.hypot(ex - sx, ey - sy) * 2);
      for (let k = 0; k <= n; k++) {
        const s = k / n, wob = Math.sin(s * Math.PI * 2) * 1.3, ox = -(ey - sy) / Math.hypot(ex - sx, ey - sy), oy = (ex - sx) / Math.hypot(ex - sx, ey - sy);
        const x = Math.round(sx + (ex - sx) * s + ox * wob), y = Math.round(sy + (ey - sy) * s + oy * wob);
        for (const [a, b] of [[0, 0], [1, 0], [0, 1]]) { const xx = x + a, yy = y + b; if (t[yy * W + xx] === T.GRASS) t[yy * W + xx] = T.DIRT; res(xx, yy); }
      }
    }
    // 遗迹小岛
    const IX = this.islet.x, IY = this.islet.y;
    for (let y = IY - 4; y <= IY + 4; y++) for (let x = IX - 5; x <= IX + 5; x++) if (((x - IX) / 4.6) ** 2 + ((y - IY) / 3.6) ** 2 <= 1 && this.land(x, y)) { t[y * W + x] = T.STONE; res(x, y); }
    const fx = (k, x, y, o = {}) => { this.fixed.push({ k, x, y, ...o }); };
    let pi = 0; for (let a = 0; a < 6.28; a += 6.28 / 7) { const x = Math.round(IX + Math.cos(a) * 4.4), y = Math.round(IY + Math.sin(a) * 3.3); if (this.land(x, y)) fx('pillar', x, y, { v: pi++ % 2 }); }
    fx('statue', IX, IY - 1);
    const chestSpots = [[IX - 2, IY + 1], [IX + 2, IY + 1], [IX, IY + 2]];
    chestSpots.forEach(([x, y], i) => { if (this.land(x, y)) fx('chest', x, y, { i }); });
    // 村子里固定的建筑
    fx('shop', vx - 2, vy - 6); fx('mailbox', vx + 4, vy - 4); fx('tent', vx + 6, vy - 2);
    fx('lamp', vx - 6, vy + 3); fx('lamp', vx + 3, vy + 4); fx('board', vx - 5, vy - 4);
    this.spawn = { x: (vx + 7.5) * TILE, y: (vy + 1.6) * TILE };
    for (const f of this.fixed) { const d = DEFS[f.k]; for (let y = f.y - 1; y <= f.y + d.h; y++) for (let x = f.x - 1; x <= f.x + d.w; x++) res(x, y); }
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) res(vx + 7 + x, vy + 2 + y);
    // 树、石头、花……
    const nat = this.nat, free = (x, y, r) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const o = nat.get((y + j) * W + x + i); if (o && (o.k === 'tree' || o.k === 'rock' || o.k === 'bush')) return false; } return true; };
    for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
      const i = y * W + x, k = t[i]; if (reserve[i]) continue;
      const h = hash(x, y, S + 100), h2 = hash(x, y, S + 101), h3 = hash(x, y, S + 102), F = fbm(n4, x * .08, y * .08, 3), isl = Math.hypot(x - ix, y - iy) < ir + 5;
      if (k === T.GRASS) {
        const dens = F > .58 ? .5 : F > .5 ? .2 : .045;
        if (h < dens && free(x, y, 1) && this.land(x, y + 1)) nat.set(i, { k: 'tree', v: h2 < .08 ? 'apple' : (y < cy - 6 ? h2 < .62 : h2 < .3) ? 'pine' : 'oak', s: (h3 * 1e6) | 0 });
        else if (h < dens + (isl ? .07 : .022) && free(x, y, 1)) nat.set(i, { k: 'rock', v: h2 < (isl ? .45 : .16) ? 'ore' : 'rock', s: (h3 * 1e6) | 0 });
        else if (h < dens + .035 && free(x, y, 1)) nat.set(i, { k: 'bush', s: (h3 * 1e6) | 0 });
        else if (fbm(n5, x * .16, y * .16, 2) > .6 && h3 < .36) nat.set(i, { k: 'flower', v: Math.floor(fbm(n3, x * .05 + 9, y * .05, 2) * 12) % 6, s: (h2 * 1e6) | 0 });
        else if (h3 < .13) nat.set(i, { k: 'tuft', s: (h2 * 1e6) | 0 });
      } else if (k === T.SAND && dW[i] >= 2) {
        if (h < .07 && free(x, y, 1)) nat.set(i, { k: 'tree', v: 'palm', s: (h3 * 1e6) | 0 });
        else if (h < .1) nat.set(i, { k: 'shell', v: h2 < .5 ? 0 : 1 });
        else if (h < .11 && free(x, y, 1)) nat.set(i, { k: 'rock', v: isl && h2 < .5 ? 'ore' : 'rock', s: (h3 * 1e6) | 0 });
      } else if (k === T.SAND && h < .05) nat.set(i, { k: 'shell', v: h2 < .5 ? 0 : 1 });
      else if (k === T.POND && h < .14) nat.set(i, { k: 'lily', v: h2 < .3 ? 1 : 0 });
    }
    // 最初的挖宝点
    let n = 0; for (let tries = 0; tries < 4000 && n < 12; tries++) {
      const x = 4 + (R() * (W - 8) | 0), y = 4 + (R() * (H - 8) | 0), i = y * W + x;
      if ((t[i] === T.GRASS || t[i] === T.SAND) && !nat.has(i) && !reserve[i]) { nat.set(i, { k: 'dig' }); n++; }
    }
    this.reserve = reserve;
  }

  // ------------------------------------------------------------ 逐像素画地面
  async paint(progress) {
    const W = MW, H = MH, PW = W * TILE, PH = H * TILE, S = this.seed, t = this.t;
    const vn = noise(S + 71), vn2 = noise(S + 72), vn3 = noise(S + 73);
    const cls = new Uint8Array(PW * PH);      // 0 海 1 池塘 2 沙 3 草 4 土路 5 石板
    const tv = (x, y, f) => f(this.type(clamp(x, 0, W - 1), clamp(y, 0, H - 1)));
    const isLand = k => k === T.SAND || k === T.GRASS || k === T.DIRT || k === T.STONE ? 1 : 0;
    const isGrass = k => k === T.GRASS || k === T.DIRT || k === T.STONE ? 1 : 0;
    const isDirt = k => k === T.DIRT ? 1 : 0, isStone = k => k === T.STONE ? 1 : 0, isPond = k => k === T.POND ? 1 : 0;
    const tick = () => new Promise(r => setTimeout(r, 0));
    for (let py = 0; py < PH; py++) {
      const fy = py / TILE - .5, y0 = Math.floor(fy), ty = fy - y0;
      for (let px = 0; px < PW; px++) {
        const fx = px / TILE - .5, x0 = Math.floor(fx), tx = fx - x0;
        const a = this.type(clamp(x0, 0, W - 1), clamp(y0, 0, H - 1)), b = this.type(clamp(x0 + 1, 0, W - 1), clamp(y0, 0, H - 1)), c = this.type(clamp(x0, 0, W - 1), clamp(y0 + 1, 0, H - 1)), d = this.type(clamp(x0 + 1, 0, W - 1), clamp(y0 + 1, 0, H - 1));
        const bl = f => (f(a) * (1 - tx) + f(b) * tx) * (1 - ty) + (f(c) * (1 - tx) + f(d) * tx) * ty;
        const e = (vn(px * .09, py * .09) - .5) * .36 + (vn2(px * .3, py * .3) - .5) * .1;
        let k;
        if (bl(isLand) + e <= .5) k = bl(isPond) > .5 ? 1 : 0;
        else if (bl(isStone) + e * .4 > .5) k = 5;
        else if (bl(isDirt) + e > .5) k = 4;
        else if (bl(isGrass) + e > .5) k = 3;
        else k = 2;
        cls[py * PW + px] = k;
      }
      if ((py & 127) === 0) { progress?.(py / PH * .5); await tick(); }
    }
    void tv; this.pcls = cls;      // 画出来的每个像素是什么（碰撞以画面为准）
    // 到岸/到水的像素距离（近似欧氏，最多 12）
    const dist = (src) => {
      const D = new Uint8Array(PW * PH).fill(255);
      for (let i = 0; i < PW * PH; i++) if (src(cls[i])) D[i] = 0;
      for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) { const i = y * PW + x; let v = D[i]; if (!v) continue; if (x > 0) v = Math.min(v, D[i - 1] + 2); if (y > 0) { v = Math.min(v, D[i - PW] + 2); if (x > 0) v = Math.min(v, D[i - PW - 1] + 3); if (x < PW - 1) v = Math.min(v, D[i - PW + 1] + 3); } D[i] = Math.min(v, 255); }
      for (let y = PH - 1; y >= 0; y--) for (let x = PW - 1; x >= 0; x--) { const i = y * PW + x; let v = D[i]; if (!v) continue; if (x < PW - 1) v = Math.min(v, D[i + 1] + 2); if (y < PH - 1) { v = Math.min(v, D[i + PW] + 2); if (x < PW - 1) v = Math.min(v, D[i + PW + 1] + 3); if (x > 0) v = Math.min(v, D[i + PW - 1] + 3); } D[i] = v; }
      return D;     // 单位：半像素
    };
    const toLand = dist(k => k >= 2), toWater = dist(k => k < 2);
    progress?.(.62); await tick();
    const G = ['#2f6a2e', '#3f8236', '#4f963d', '#5fa645', '#72b84f', '#8cc95c'].map(c => pc(c));
    const SA = ['#c8a872', '#dcc08a', '#e8d29c', '#f2e0ae', '#f8ecc4'].map(c => pc(c)), WET = ['#c4a676', '#b89a6a'].map(c => pc(c));
    const DI = ['#7a5434', '#966a42', '#ad8050', '#c29462'].map(c => pc(c));
    const ST = ['#6e6a60', '#9c988c', '#aca89c', '#bcb8ac', '#ccc8bc'].map(c => pc(c)), MOSS = pc('#6f9450');
    const WA = ['#86dce0', '#62c6d8', '#49acd0', '#3a92c4', '#317bb4', '#2b67a4'].map(c => pc(c)), PO = ['#76c8c0', '#56b0b4', '#4498a8', '#3a86a0'].map(c => pc(c));
    const FOAM1 = pc('#effcff', 235), FOAM2 = pc('#c4eef4', 170), FOAM3 = pc('#d6f6fa', 175), FOAMP = pc('#d8f4f0', 150);
    const terr = new Uint32Array(PW * PH), wat = new Uint32Array(PW * PH), fa = new Uint32Array(PW * PH), fb = new Uint32Array(PW * PH);
    const C = (x, y) => (x < 0 || y < 0 || x >= PW || y >= PH) ? 0 : cls[y * PW + x];
    for (let py = 0; py < PH; py++) {
      for (let px = 0; px < PW; px++) {
        const i = py * PW + px, k = cls[i], h = hash(px, py, S), bz = bayer(px, py) - .5;
        if (k <= 1) {
          const dl = toLand[i] / 2;
          if (k === 0) {
            const tx = clamp(Math.floor(px / TILE), 0, MW - 1), ty = clamp(Math.floor(py / TILE), 0, MH - 1);
            const deep = Math.min(this.dL[ty * MW + tx], 8) * .55 + dl * .05 + (vn3(px * .02, py * .02) - .5) * 1.2;
            wat[i] = WA[clamp(Math.round(deep - .4 + bz * 1.1), 0, 5)];
            if (dl <= 1.5) fa[i] = FOAM1; else if (dl <= 2.6 && h < .7) fa[i] = FOAM2;
            else if (dl > 3.2 && dl <= 4.8 && vn(px * .12, py * .12) > .42) fb[i] = FOAM3;
          } else {
            wat[i] = PO[clamp(Math.round(dl * .25 + bz * .9), 0, 3)];
            if (dl <= 1.2) fa[i] = FOAMP;
          }
          continue;
        }
        const below = C(px, py + 1), below2 = C(px, py + 2), above = C(px, py - 1), above2 = C(px, py - 2);
        if (k === 3) {
          const m = vn3(px * .025, py * .025), m2 = vn2(px * .11, py * .11);
          let q = clamp(Math.round(2.6 + (m - .5) * 2.6 + (m2 - .5) * .7 + bz * .9), 1, 4);
          if (h < .05) q = Math.min(5, q + 1); else if (h > .965) q = Math.max(1, q - 1);
          if (hash(px, py >> 1, S + 5) < .03 && q < 5) { q++; }
          if (below !== 3 && below !== 5) q = 0; else if (below2 !== 3 && below2 !== 5 && below2 !== 4) q = Math.min(q, 1);
          if (below === 4) q = 1;
          terr[i] = G[q];
        } else if (k === 2) {
          const dw = toWater[i] / 2;
          let q = clamp(Math.round(2 + (vn3(px * .04, py * .04) - .5) * 1.4 + bz * .8), 1, 3);
          if (h < .05) q = 4; else if (h > .955) q = 1;
          terr[i] = SA[q];
          if (dw <= 2.2) terr[i] = WET[1]; else if (dw <= 4.2 && bz < (4.2 - dw) / 2 - .5) terr[i] = WET[0];
          if (above >= 3) terr[i] = SA[0]; else if (above2 >= 3 && bz < .2) terr[i] = SA[1];
        } else if (k === 4) {
          let q = clamp(Math.round(2 + (vn2(px * .08, py * .08) - .5) * 1.6 + bz * .8), 1, 3);
          if (h < .04) q = 3; else if (h > .96) q = 0;
          if (above === 3) q = 0; else if (above2 === 3) q = 1;
          terr[i] = h > .992 ? ST[2] : DI[q];
        } else {
          const lx = px & 15, ly = py & 15, row = ly >> 3, sx = (lx + (row ? 4 : 0) + ((py >> 4) & 1) * 2) & 7, sy = ly & 7;
          const slab = hash(((px >> 4) * 4 + (((lx + (row ? 4 : 0)) & 15) >> 3)), (py >> 3), S + 9);
          let q = sx === 0 || sy === 0 ? 0 : (sx === 1 || sy === 1) ? 4 : slab < .33 ? 1 : slab < .66 ? 2 : 3;
          if (q && h < .07 && slab > .5) terr[i] = MOSS; else terr[i] = ST[q];
          if (above === 3 || above === 2) terr[i] = ST[0];
        }
      }
      if ((py & 127) === 0) { progress?.(.62 + py / PH * .35); await tick(); }
    }
    const toCanvas = arr => { const c = document.createElement('canvas'); c.width = PW; c.height = PH; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(arr.buffer), PW, PH), 0, 0); return c; };
    this.cv = { terr: toCanvas(terr), water: toCanvas(wat), foamA: toCanvas(fa), foamB: toCanvas(fb) };
    // 小地图（1 格 = 1 像素）
    const mm = document.createElement('canvas'); mm.width = W; mm.height = H; const g = mm.getContext('2d'), id = g.createImageData(W, H), d32 = new Uint32Array(id.data.buffer);
    const MC = ['#2b67a4', '#49acd0', '#ecd59d', '#5fa043', '#b58a56', '#56b0b4', '#b4b0a4', '#a06c3c'].map(c => pc(c));
    for (let i = 0; i < W * H; i++) d32[i] = MC[t[i]];
    for (const [i, o] of this.nat) if (o.k === 'tree') d32[i] = pc(o.v === 'pine' ? '#2a5a3a' : '#3a7a34');
    g.putImageData(id, 0, 0); this.cv.mini = mm;
    progress?.(1);
  }
}

function bfs(W, H, src) {
  const D = new Int16Array(W * H).fill(999), q = new Int32Array(W * H); let h = 0, tl = 0;
  for (let i = 0; i < W * H; i++) if (src(i)) { D[i] = 0; q[tl++] = i; }
  while (h < tl) {
    const i = q[h++], x = i % W, y = (i / W) | 0;
    for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) { const xx = x + k, yy = y + j; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const n = yy * W + xx; if (D[n] > D[i] + 1) { D[n] = D[i] + 1; q[tl++] = n; } }
  }
  return D;
}

// 建筑占地（格）与说明。fixed = 地图自带的
// 居民（NPC）开关：暂时关掉。打开后盖小木屋会搬来居民、居民会散步，可以聊天、送礼
export const NPC_ON = false;
export const DEFS = {
  shop: { n: '杂货铺', w: 4, h: 2, fixed: 1 },
  tent: { n: '帐篷', w: 3, h: 2, fixed: 1 },
  mailbox: { n: '信箱', w: 1, h: 1, fixed: 1 },
  board: { n: '告示牌', w: 1, h: 1, fixed: 1 },
  pillar: { n: '石柱', w: 1, h: 1, fixed: 1 },
  statue: { n: '古老的石像', w: 1, h: 1, fixed: 1 },
  chest: { n: '宝箱', w: 1, h: 1, fixed: 1 },
  path: { n: '石板路', w: 1, h: 1, cost: { stone: 1 }, d: '铺在地上，走起来更舒服', floor: 1 },
  fence: { n: '木栅栏', w: 1, h: 1, cost: { wood: 1 }, d: '会自动连成一排' },
  lamp: { n: '路灯', w: 1, h: 1, cost: { wood: 1, stone: 2 }, d: '夜里亮起暖光' },
  campfire: { n: '篝火', w: 1, h: 1, cost: { wood: 5, stone: 3 }, d: '围着坐一坐，还能做饭' },
  bench: { n: '长椅', w: 2, h: 1, cost: { wood: 4 }, d: '坐下来看海' },
  sign: { n: '留言牌', w: 1, h: 1, cost: { wood: 3 }, d: '写一句话留给朋友' },
  flowerbed: { n: '花坛', w: 2, h: 1, cost: { wood: 2, flower: 3 }, d: '种上你摘的花' },
  sprinkler: { n: '洒水器', w: 1, h: 1, cost: { stone: 10, wood: 4, coin: 200 }, d: '自动给周围 8 块庄稼浇水' },
  scarecrow: { n: '稻草人', w: 1, h: 1, cost: { wood: 3, flower: 1 }, d: '守着你的菜地' },
  well: { n: '水井', w: 2, h: 2, cost: { stone: 8, wood: 3 }, d: '石砌的老井' },
  house: { n: '小木屋', w: 5, h: 3, cost: { wood: 24, stone: 12 }, d: '温馨的小木屋，夜里窗户会亮灯' },
  windmill: { n: '风车', w: 3, h: 3, cost: { wood: 30, stone: 20 }, d: '慢悠悠转动的风车' },
  lighthouse: { n: '灯塔', w: 3, h: 3, cost: { stone: 40, coin: 800 }, d: '夜里照亮海面' },
};
