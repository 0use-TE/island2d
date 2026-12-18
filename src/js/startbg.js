// 开始界面的动画背景：从海上看小岛。天空、太阳、飘动的云、远处带灯塔和小房子的绿岛、
// 礁石小岛、一条慢慢驶过的帆船、太阳在海面上的碎光、一排排涌过来的海浪、飞过的海鸥。
// 全部用代码画在低分辨率画布上再放大（image-rendering: pixelated），保证像素感、也省电。进岛后自动停止。

const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

const C = {
  sky: ['#5eb2e2', '#72bfe8', '#88cdee', '#a2daf2', '#bde6f6', '#d6f0f8'],
  sun: '#fff6c8', sunRim: '#ffe48a', glow: 'rgba(255,240,190,.35)',
  cloud: '#ffffff', cloudSh: '#dcecf6',
  sea: ['#8ad3e4', '#74c8df', '#5fbcd9', '#4fb0d2', '#44a3ca', '#3b96c1', '#348ab8', '#2f80b0'],
  crest: '#d4f2f8', crestSh: '#2a74a0', glit: '#fff4c4', reflect: '#3d8fa0',
  grass: '#5fae4a', grassHi: '#7cc75c', grassSh: '#3f8a34', tree: '#2f7a2e', treeHi: '#4a9a3a',
  sand: '#ecd59d', foam: '#ffffff', rock: '#8a8f96', rockSh: '#62676e',
  wall: '#f4ead8', roof: ['#c8503a', '#3f6fa8', '#d08a3a'], door: '#6b4220',
  tower: '#f6f1e6', band: '#c8503a', cap: '#3a3a44', lamp: '#ffe27a', lampGlow: 'rgba(255,226,122,.45)',
  hull: '#7a4a24', hullHi: '#a06a38', sail: '#ffffff', sailSh: '#dfe8ee', flag: '#d8502a',
  gull: '#ffffff', gullSh: '#5a6670',
};

export function startBackground(host) {
  if (!host) return () => { };
  if (host._bgStop) return host._bgStop;      // 页面一打开就先画上了（index.html 里单独加载），别再画第二遍
  const cv = document.createElement('canvas'); cv.className = 'startbg'; cv.setAttribute('aria-hidden', 'true');
  host.prepend(cv);
  const g = cv.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;     // 系统开了「减少动态」：照样动，只是慢一半
  let W = 0, H = 0, raf = 0, last = 0, stopped = false;

  const resize = () => {
    const w = host.clientWidth || innerWidth, h = host.clientHeight || innerHeight;
    const px = w < 520 ? 3 : 4;
    W = Math.ceil(w / px); H = Math.ceil(h / px); cv.width = W; cv.height = H;
    draw(performance.now() / 1000 * (calm ? .5 : 1));
  };
  const rect = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
  const disc = (cx, cy, r, c) => { g.fillStyle = c; for (let dy = -Math.floor(r); dy <= r; dy++) { const w = Math.floor(Math.sqrt(r * r - dy * dy)); g.fillRect(Math.round(cx) - w, Math.round(cy) + dy, w * 2 + 1, 1); } };

  function cloud(x, y, s) {      // 几个圆叠在一起，底部一条阴影
    const r = 4 * s;
    disc(x, y + r * .3, r, C.cloudSh); disc(x + r * 1.3, y + r * .1, r * 1.25, C.cloudSh); disc(x + r * 2.7, y + r * .35, r * .95, C.cloudSh);
    disc(x, y, r, C.cloud); disc(x + r * 1.3, y - r * .25, r * 1.25, C.cloud); disc(x + r * 2.7, y + r * .1, r * .95, C.cloud);
    rect(x - r, y + r * .3, r * 4.6, Math.max(1, r * .5), C.cloud);
  }

  // 主岛：两座小山包，左边山顶有灯塔，右边山坡上有几间小房子，山上点缀树丛
  function island(cx, hz, iw, ih, t) {
    const hump = u => Math.max(0, 1 - ((u + .38) / .5) ** 2) * 1 + Math.max(0, 1 - ((u - .3) / .55) ** 2) * .62 + Math.max(0, 1 - u * u) * .22;
    const top = u => hz - Math.round(Math.min(1, hump(u)) * ih);
    const x0 = Math.round(cx - iw / 2), x1 = Math.round(cx + iw / 2);
    // 倒影
    for (let r = 2; r < ih * .45; r += 2) {
      const k = 1 - r / (ih * .45), sh = Math.round(Math.sin(t * 1.4 + r) * 1.2);
      rect(cx - iw * k * .42 + sh, hz + r, iw * k * .84, 1, C.reflect);
    }
    // 山体：按坡度上色，朝右下的坡暗一点
    for (let x = x0; x <= x1; x++) {
      const u = (x - cx) / (iw / 2), y = top(u), slope = top(u + .04) - top(u - .04);
      if (y >= hz - 1) continue;
      rect(x, y, 1, hz - 1 - y, slope > 0 ? C.grassSh : C.grass);
      rect(x, y, 1, 1, slope > 0 ? C.grass : C.grassHi);
      if (hash(x, 3) < .25 && hz - y > 4) rect(x, y + 2 + ((hash(x, 4) * (hz - y - 4)) | 0), 1, 1, slope > 0 ? C.grass : C.grassSh);
    }
    // 沙滩边 + 浪花
    for (let x = x0 - 2; x <= x1 + 2; x++) {
      const u = (x - cx) / (iw / 2); if (hump(u) <= .02 && Math.abs(u) > 1.02) continue;
      rect(x, hz - 1, 1, 1, C.sand);
      if ((x + ((t * 3) | 0)) % 7 < 3) rect(x, hz, 1, 1, C.foam);
    }
    // 树丛
    for (let i = 0; i < 9; i++) {
      const u = -.9 + hash(i, 21) * 1.8; if (u > -.5 && u < -.25) continue;      // 灯塔附近留空
      const x = cx + u * iw / 2, y = top(u) + 1, r = 1.5 + hash(i, 22) * 1.2;
      if (hz - y < 3) continue;
      disc(x, y, r, C.tree); rect(x - 1, y - r + 1, 1, 1, C.treeHi);
    }
    // 小房子
    [.12, .32, .5].forEach((u, i) => {
      const x = Math.round(cx + u * iw / 2), y = top(u) + 2; if (hz - y < 5) return;
      rect(x - 2, y, 5, 3, C.wall); rect(x, y + 1, 1, 2, C.door);
      rect(x - 3, y - 1, 7, 1, C.roof[i]); rect(x - 2, y - 2, 5, 1, C.roof[i]); rect(x - 1, y - 3, 3, 1, C.roof[i]);
    });
    // 灯塔：白塔红环，顶上的灯一闪一闪
    const lx = Math.round(cx - .38 * iw / 2), base = top(-.38) + 2, th = Math.max(10, Math.round(ih * .85));
    for (let i = 0; i < th; i++) { const w = i < th * .4 ? 4 : 3; rect(lx - (w >> 1), base - i, w, 1, (i >> 1) % 3 === 1 ? C.band : C.tower); }
    const ty = base - th;
    rect(lx - 2, ty, 5, 1, C.cap); rect(lx - 1, ty - 2, 3, 2, C.lamp); rect(lx - 1, ty - 3, 3, 1, C.cap); rect(lx, ty - 4, 1, 1, C.cap);
    if (Math.sin(t * 2.2) > 0) disc(lx, ty - 1, 3, C.lampGlow);
  }

  function rockIslet(cx, hz, w) {
    for (let x = -w; x <= w; x++) { const h = Math.round((1 - (x / w) ** 2) * w * .55); if (h > 0) { rect(cx + x, hz - h, 1, h, x > w * .2 ? C.rockSh : C.rock); } }
    for (let x = -w * .5; x <= w * .3; x++) rect(cx + x, hz - Math.round((1 - (x / w) ** 2) * w * .55), 1, 1, C.grass);
    rect(cx - w, hz, w * 2, 1, C.foam);
  }

  function boat(x, y, t) {      // 小帆船：船身、桅杆、白帆、小红旗
    const b = Math.round(Math.sin(t * 2) * .8), yy = Math.round(y) + b;
    rect(x - 5, yy, 11, 1, C.hullHi); rect(x - 4, yy + 1, 9, 1, C.hull); rect(x - 3, yy + 2, 7, 1, C.hull);
    rect(x, yy - 10, 1, 10, C.hull);
    for (let i = 0; i < 8; i++) { rect(x + 1, yy - 9 + i, Math.round(i * .7) + 1, 1, i > 5 ? C.sailSh : C.sail); }
    for (let i = 0; i < 6; i++) rect(x - 1 - Math.round(i * .5), yy - 7 + i, Math.round(i * .5) + 1, 1, C.sailSh);
    rect(x + 1, yy - 11, 2, 1, C.flag);
    rect(x - 6 + (((t * 4) | 0) % 3), yy + 3, 13, 1, C.crest);
  }

  function gull(x, y, t, s) {
    const up = Math.sin(t * 7 + s * 10) > 0;
    rect(x, y, 1, 1, C.gullSh);
    if (up) { rect(x - 1, y - 1, 1, 1, C.gull); rect(x - 2, y - 2, 1, 1, C.gull); rect(x + 1, y - 1, 1, 1, C.gull); rect(x + 2, y - 2, 1, 1, C.gull); }
    else { rect(x - 1, y, 1, 1, C.gull); rect(x - 2, y + 1, 1, 1, C.gull); rect(x + 1, y, 1, 1, C.gull); rect(x + 2, y + 1, 1, 1, C.gull); }
  }

  function draw(t) {
    const tall = H > W * 1.3, hz = Math.round(H * (tall ? .86 : .5));     // 竖屏（手机）：海平面放低，岛露在面板下面
    // 天空：一条条色带，交界处用棋盘格过渡
    const n = C.sky.length;
    for (let i = 0; i < n; i++) {
      const y0 = Math.round(hz * i / n), y1 = Math.round(hz * (i + 1) / n);
      rect(0, y0, W, y1 - y0, C.sky[i]);
      if (i > 0) { g.fillStyle = C.sky[i - 1]; for (let x = (y0 & 1); x < W; x += 2) g.fillRect(x, y0, 1, 1); }
    }
    // 太阳
    const sx = Math.round(W * .72), sy = Math.round(hz * (tall ? .12 : .3)), pulse = Math.sin(t * .8) * .6;
    disc(sx, sy, 15 + pulse, C.glow); disc(sx, sy, 10, C.sunRim); disc(sx, sy, 9, C.sun);
    // 云：两层，远的慢、近的快
    for (let i = 0; i < 7; i++) {
      const near = i % 2, sp = near ? 2.2 : 1, s = near ? 1 + hash(i, 2) * .4 : .6 + hash(i, 2) * .3;
      const span = W + 60, x = ((hash(i, 1) * span + t * sp) % span) - 30, y = hz * (near ? .12 + hash(i, 3) * .3 : .06 + hash(i, 3) * .22);
      cloud(x, y, s);
    }
    // 海：越近越深，色带之间棋盘格过渡
    const sea = C.sea.length;
    for (let i = 0; i < sea; i++) {
      const y0 = hz + Math.round((H - hz) * (i / sea) ** 1.3), y1 = hz + Math.round((H - hz) * ((i + 1) / sea) ** 1.3);
      rect(0, y0, W, y1 - y0, C.sea[i]);
      if (i > 0) { g.fillStyle = C.sea[i - 1]; for (let x = (y0 & 1); x < W; x += 2) g.fillRect(x, y0, 1, 1); }
    }
    // 太阳在海面上的碎光
    for (let r = 1; r < (H - hz) * .7; r += 2) {
      const d = r / (H - hz), spread = 3 + d * 30, k = (t * 4) | 0;
      for (let j = 0; j < 3; j++) if (hash(r * 7 + j, k + j) < .55) rect(sx + (hash(r, j + k) - .5) * spread * 2, hz + r, 1 + Math.round(d * 4), 1, C.glit);
    }
    // 岛
    const iw = Math.max(64, W * (tall ? .62 : .34)), ih = Math.max(14, iw * .2);
    island(Math.round(W * (tall ? .42 : .26)), hz, iw, ih, t);
    rockIslet(Math.round(W * .9), hz, Math.max(5, W * .025));
    // 海浪：近大远小，一排排向左涌
    const rows = 16;
    for (let i = 1; i <= rows; i++) {
      const d = i / rows, y = hz + Math.round((H - hz) * d ** 1.6) + Math.round(Math.sin(t * 1.3 + i) * d * 1.5);
      const len = 2 + Math.round(d * 12), gap = 8 + Math.round(d * 26), sp = 1.5 + d * 9, off = (hash(i, 31) * (len + gap) + t * sp) % (len + gap);
      for (let x = -off, c = 0; x < W; x += len + gap, c++) {      // 每段浪花长短不一，有的空着，看起来不像格子
        const cell = c + Math.floor((hash(i, 31) * (len + gap) + t * sp) / (len + gap)), hv = hash(i * 131 + cell, 41);   // 跟着浪一起走的编号
        if (hv < .3) continue;
        const L = Math.max(2, Math.round(len * (.5 + hash(i * 131 + cell, 42)))), dx = Math.round((hash(i * 131 + cell, 43) - .5) * gap * .8);
        rect(x + dx, y, L, 1, C.crest);
        if (d > .35) { rect(x + dx + 1, y - 1, Math.max(1, L - 3), 1, C.crest); rect(x + dx - 1, y + 1, L + 2, 1, C.crestSh); }
      }
      // 帆船夹在中远处的浪之间
      if (i === 4) { const span = W + 30, bx = ((t * 2.5 + W * .4) % span) - 15; boat(Math.round(bx), hz + (H - hz) * .2, t); }
    }
    // 海鸥
    for (let i = 0; i < 4; i++) {
      const span = W + 40, x = span - ((hash(i, 11) * span + t * (6 + i * 1.5)) % span) - 20, y = hz * (.2 + hash(i, 12) * .5) + Math.sin(t * .9 + i) * 3;
      gull(Math.round(x), Math.round(y), t, i);
    }
  }

  const loop = now => {
    if (stopped) return;
    raf = requestAnimationFrame(loop);
    if (host.classList.contains('done')) { setTimeout(stop, 800); stopped = true; return; }     // 进岛了：等淡出结束后收掉
    if (document.hidden) return;      // 标签页在后台：不画
    if (now - last < 1000 / 30) return;
    last = now; draw(now / 1000 * (calm ? .5 : 1));
  };
  resize(); addEventListener('resize', resize);
  raf = requestAnimationFrame(loop);
  host._bgStop = stop;
  function stop() { stopped = true; cancelAnimationFrame(raf); removeEventListener('resize', resize); cv.remove(); }
  return stop;
}
