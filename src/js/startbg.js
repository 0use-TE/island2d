// 开始界面的动画背景：像素风的海边。天空、太阳、飘动的云、远处小岛、闪光的海面、
// 一涨一退的浪花、沙滩、摇晃的椰子树、飞过的海鸥。全部用代码画，进岛后自动停止。
// 画在低分辨率画布上再放大（image-rendering: pixelated），保证像素感、也省电。

const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

const C = {
  sky: ['#5eb2e2', '#72bfe8', '#88cdee', '#a2daf2', '#bde6f6', '#d6f0f8'],
  sun: '#fff6c8', sunRim: '#ffe48a', glow: 'rgba(255,240,190,.35)',
  cloud: '#ffffff', cloudSh: '#dcecf6',
  far: '#5b9c86', farSh: '#477f6c',
  sea: ['#7fd0e2', '#5ec0da', '#47acd0', '#3a9cc6', '#44aecb', '#5ac4cc'],
  shine: '#d9f4fa', foam: '#ffffff', foam2: '#e8f8fb',
  wet: '#cfb47a', sand: '#ecd59d', sand2: '#e2c78e', dot: '#d6b97e', shell: '#f6d2c4',
  trunk: '#9a6a36', trunk2: '#6b4220', trunkHi: '#b8864c', leaf: '#6cbf4c', leaf2: '#3f8a34', leaf3: '#2f6a2a', rib: '#2c5e24', coco: '#6b4a24', cocoHi: '#9a7040',
  gull: '#ffffff', gullSh: '#5a6670',
};

export function startBackground(host) {
  if (!host) return () => { };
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
  const rect = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x | 0, y | 0, w, h); };
  const disc = (cx, cy, r, c) => { g.fillStyle = c; for (let dy = -r; dy <= r; dy++) { const w = Math.floor(Math.sqrt(r * r - dy * dy)); g.fillRect((cx - w) | 0, (cy + dy) | 0, w * 2 + 1, 1); } };

  function cloud(x, y, s) {      // 几个圆叠在一起，底部一条阴影
    const r = 4 * s;
    disc(x, y + r * .3, r, C.cloudSh); disc(x + r * 1.3, y + r * .1, r * 1.25, C.cloudSh); disc(x + r * 2.7, y + r * .35, r * .95, C.cloudSh);
    disc(x, y, r, C.cloud); disc(x + r * 1.3, y - r * .25, r * 1.25, C.cloud); disc(x + r * 2.7, y + r * .1, r * .95, C.cloud);
    rect(x - r, y + r * .3, r * 4.6, Math.max(1, r * .5), C.cloud);
  }
  function palm(bx, by, h, t, flip) {      // 一节一节的树干 + 羽状叶子（中脉两边排满小叶，向下垂）+ 一串椰子
    const lean = flip ? -1 : 1, sway = Math.sin(t * .9 + bx) * 1.2;
    let x = bx, y = by;
    for (let i = 0; i < h; i++) {
      const k = i / h, w = k < .5 ? 4 : 3;
      x = bx + lean * (k * k * h * .3) + sway * k * k; y = by - i;
      const ring = i % 4 === 0;
      rect(x - w / 2, y, w, 1, ring ? C.trunk2 : C.trunk);
      if (!ring) { rect(x - w / 2, y, 1, 1, C.trunkHi); rect(x + w / 2 - 1, y, 1, 1, C.trunk2); }
    }
    const tx = Math.round(x), ty = Math.round(y), L = Math.max(10, h * .5);
    // 叶子：先画后面（深色）的，再画前面的
    const fronds = [[-120, .75, 1], [-60, .75, 1], [-165, 1, 0], [-15, 1, 0], [-140, .95, 0], [-40, .95, 0], [-95, .6, 0]];
    for (const [deg, len, back] of fronds) {
      const a = (deg + Math.sin(t * 1.1 + deg) * 3) * Math.PI / 180, n = Math.round(L * len), dark = back ? C.leaf3 : C.leaf2, light = back ? C.leaf2 : C.leaf;
      let px0 = tx, py0 = ty;
      for (let i = 1; i <= n; i++) {
        const k = i / n, px = tx + Math.cos(a) * i, py = ty + Math.sin(a) * i + k * k * n * .55;
        let dx = px - px0, dy = py - py0; const m = Math.hypot(dx, dy) || 1; dx /= m; dy /= m; px0 = px; py0 = py;
        const ll = Math.max(1, Math.round((1 - k * .75) * Math.min(5, n / 6)));
        for (const side of [1, -1]) {      // 两边的小叶，向后斜、往下垂
          const nx = -dy * side, ny = dx * side, up = ny < 0;
          for (let j = 1; j <= ll; j++) rect(px + nx * j - dx * j * .6, py + ny * j - dy * j * .6 + j * .35, 1, 1, up ? light : dark);
        }
        rect(px, py, 1, 1, C.rib);
      }
    }
    // 椰子
    disc(tx - 2, ty + 2, 1.6, C.coco); disc(tx + 2, ty + 2, 1.6, C.coco); disc(tx, ty + 3, 1.6, C.coco);
    rect(tx - 3, ty + 1, 1, 1, C.cocoHi); rect(tx + 1, ty + 1, 1, 1, C.cocoHi);
  }
  function gull(x, y, t, s) {
    const up = Math.sin(t * 7 + s * 10) > 0;
    rect(x, y, 1, 1, C.gullSh);
    if (up) { rect(x - 1, y - 1, 1, 1, C.gull); rect(x - 2, y - 2, 1, 1, C.gull); rect(x + 1, y - 1, 1, 1, C.gull); rect(x + 2, y - 2, 1, 1, C.gull); }
    else { rect(x - 1, y, 1, 1, C.gull); rect(x - 2, y + 1, 1, 1, C.gull); rect(x + 1, y, 1, 1, C.gull); rect(x + 2, y + 1, 1, 1, C.gull); }
  }

  function draw(t) {
    const hz = Math.round(H * .56), shore = Math.round(H * .74);
    // 天空：一条条色带，交界处用棋盘格过渡
    const n = C.sky.length;
    for (let i = 0; i < n; i++) {
      const y0 = Math.round(hz * i / n), y1 = Math.round(hz * (i + 1) / n);
      rect(0, y0, W, y1 - y0, C.sky[i]);
      if (i > 0) { g.fillStyle = C.sky[i - 1]; for (let x = (y0 & 1); x < W; x += 2) g.fillRect(x, y0, 1, 1); }
    }
    // 太阳
    const sx = Math.round(W * .8), sy = Math.round(hz * .32), pulse = Math.sin(t * .8) * .6;
    disc(sx, sy, 15 + pulse, C.glow); disc(sx, sy, 10, C.sunRim); disc(sx, sy, 9, C.sun);
    // 云：两层，远的慢、近的快
    for (let i = 0; i < 7; i++) {
      const near = i % 2, sp = near ? 2.2 : 1, s = near ? 1 + hash(i, 2) * .4 : .6 + hash(i, 2) * .3;
      const span = W + 60, x = ((hash(i, 1) * span + t * sp) % span) - 30, y = hz * (near ? .12 + hash(i, 3) * .3 : .06 + hash(i, 3) * .22);
      cloud(x, y, s);
    }
    // 远处的小岛
    const ix = Math.round(W * .28), iw = Math.max(24, W * .12);
    for (let dx = -iw / 2; dx <= iw / 2; dx++) { const k = 1 - (2 * dx / iw) ** 2, hgt = Math.round(k * 6); rect(ix + dx, hz - hgt, 1, hgt, dx > iw / 6 ? C.farSh : C.far); }
    rect(ix - 2, hz - 12, 1, 6, C.farSh); for (let f = -3; f <= 3; f++) rect(ix - 2 + f, hz - 12 - (3 - Math.abs(f)) / 2, 1, 1, C.farSh);
    // 海：色带 + 一闪一闪的波光
    const sea = C.sea.length;
    for (let i = 0; i < sea; i++) { const y0 = hz + Math.round((shore - hz) * i / sea), y1 = hz + Math.round((shore - hz) * (i + 1) / sea); rect(0, y0, W, y1 - y0, C.sea[i]); }
    for (let j = 0; j < 90; j++) {
      const yy = hz + 2 + hash(j, 5) * (shore - hz - 6), depth = (yy - hz) / (shore - hz);
      const len = 2 + Math.round(depth * 5), x = ((hash(j, 6) * (W + 20) + t * (3 + depth * 4) * (j % 2 ? 1 : -1)) % (W + 20) + W + 20) % (W + 20) - 10;
      if (Math.sin(t * 2 + j) > -.3) rect(x, yy, len, 1, C.shine);
    }
    // 沙滩
    rect(0, shore, W, H - shore, C.sand);
    rect(0, Math.round(shore + (H - shore) * .55), W, H, C.sand2);
    for (let j = 0; j < 140; j++) { const x = hash(j, 8) * W, y = shore + 3 + hash(j, 9) * (H - shore); rect(x, y, 1, 1, j % 23 === 0 ? C.shell : C.dot); }
    // 浪：湿沙 + 白色浪花线，一涨一退
    const tide = Math.sin(t * .7) * 3 + 1;
    for (let x = 0; x < W; x++) {
      const y = Math.round(shore + tide + Math.sin(x * .07 + t * 1.1) * 1.5 + Math.sin(x * .023 - t * .6) * 1.5);
      rect(x, shore - 2, 1, y - shore + 2, C.sea[sea - 1]);
      rect(x, y, 1, 3 + Math.round(tide), C.wet);
      rect(x, y, 1, 1, C.foam); if ((x + (t * 6 | 0)) % 5 < 2) rect(x, y - 1, 1, 1, C.foam2);
    }
    // 椰子树：左边两棵，右边一棵
    palm(Math.round(W * .07), H - 4, Math.round(H * .34), t, false);
    palm(Math.round(W * .17), H - 2, Math.round(H * .22), t + 1.3, false);
    palm(Math.round(W * .93), H - 3, Math.round(H * .3), t + 2.1, true);
    // 海鸥
    for (let i = 0; i < 4; i++) {
      const span = W + 40, x = span - ((hash(i, 11) * span + t * (6 + i * 1.5)) % span) - 20, y = hz * (.2 + hash(i, 12) * .45) + Math.sin(t * .9 + i) * 3;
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
  function stop() { stopped = true; cancelAnimationFrame(raf); removeEventListener('resize', resize); cv.remove(); }
  return stop;
}
