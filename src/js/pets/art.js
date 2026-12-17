// 宠物像素画：全部在 32×32 的小画布上程序化绘制，再交给渲染器/界面使用。
// 不修改公共 art.js / render.js；装扮按头顶、颈部、背部的锚点叠加。
import { P } from '../art.js';
import { BREEDS, OUTFITS, outfitAllowed } from './catalog.js';

const SIZE = 32, OUT = '#2a1c18';
const cache = new Map();
const urlCache = new Map();

const tri = (p, cx, top, h, w, c) => { for (let i = 0; i < h; i++) { const s = Math.round(w * i / Math.max(1, h - 1)); p.rect(Math.round(cx - s), top + i, s * 2 + 1, 1, c); } };
const dot = (p, x, y, c) => p.set(x, y, c);
const eye = (p, x, y, dark = '#241a16', white = '#fff5dc') => { p.rect(x, y, 2, 2, dark); p.set(x, y, white); };

// ---------------------------------------------------------------- 狗
function dog(p, b, d, f) {
  const c = b.colors, pt = b.pattern, main = c.main, dark = c.dark, light = c.light, belly = c.belly;
  const floppy = pt === 'labrador', step = f ? 1 : 0, pink = '#edb39a';
  const ear = (cx, top, h, w) => { tri(p, cx, top, h, w, main); tri(p, cx, top + 2, Math.max(2, h - 2), Math.max(1, Math.round(w - 1.3)), pink); };
  const paw = (x, y, col = belly) => p.ell(x, y, 1.8, 1.25, col);

  if (d === 2) {                      // 朝右的侧面
    // 尾巴（在身体后面）
    if (pt === 'corgi') { p.ell(5.8, 17.6, 2.7, 2.3, main); p.ell(5.0, 18.0, 1.5, 1.4, belly); p.set(4, 16, main); }
    else if (pt === 'shiba') { p.ell(6.2, 14.1, 3.1, 3.4, main); p.ell(6.2, 13.9, 1.25, 1.55, 0); p.ell(5.9, 12.5, 1.0, 1.0, light); p.set(4, 15, dark); }
    else { p.ell(5.6, 20.0, 3.0, 1.45, main); p.ell(3.7, 18.2, 1.4, 1.4, main); }
    // 耳朵
    if (floppy) p.ell(20.8, 14.7, 2.1, 3.8, dark);
    else { tri(p, 19.6, 8.6, 4.5, 1.8, dark); ear(21.8, 6.2, 6.0, 2.8); }
    // 远侧腿
    p.rect(12 + step, 23, 2, 5, dark); p.rect(20 - step, 23, 2, 5, dark);
    // 身体与肚皮
    p.ell(14.9, 20.0, 8.0, 5.2, main); p.ell(16.3, 22.7, 5.4, 1.9, belly);
    if (pt === 'corgi') { p.ell(18.0, 20.1, 3.1, 2.6, main); }
    // 胸毛
    p.ell(21.5, 19.4, 3.1, 3.1, belly);
    // 近侧腿与爪子
    p.rect(10 - step, 23, 2, 5, main); p.rect(18 + step, 23, 2, 5, main);
    paw(11 - step, 27.7); paw(19 + step, 27.7);
    // 头
    p.ell(23.1, 14.5, 5.5, 5.05, main);
    if (floppy) { p.ell(20.3, 15.0, 2.0, 3.9, dark); p.ell(20.0, 16.7, 1.4, 1.7, main); }
    // 斑纹
    if (pt === 'corgi') { p.ell(23.1, 10.4, 1.4, 2.5, belly); p.rect(20, 16, 2, 2, belly); }
    if (pt === 'shiba') { p.ell(21.0, 16.7, 2.3, 1.9, light); p.ell(24.3, 15.6, 1.4, 1.4, light); p.set(22, 9, light); }
    // 吻部
    p.ell(26.8, 16.6, 3.1, 2.35, belly);
    if (floppy) p.ell(25.2, 17.3, 2.2, 1.7, light);
    eye(p, 24, 12, c.eye);
    p.rect(28, 16, 1, 2, c.nose); p.set(27, 18, dark); p.set(26, 18, dark);
    p.set(22, 10, light); p.set(23, 10, light);
    return { head: [22, 7], neck: [20, 18], back: [13, 18] };
  }

  if (d === 3) {                      // 背面
    // 尾巴
    if (pt === 'corgi') { p.ell(16, 21.8, 2.9, 2.5, main); p.ell(16, 22.0, 1.5, 1.4, belly); p.set(14, 20, main); }
    else if (pt === 'shiba') { p.ell(16, 21.5, 2.6, 2.0, light); p.ell(16, 21.4, 1.1, 0.9, main); }
    else { p.rect(15, 22, 2, 6, main); p.ell(16, 27.8, 1.7, 1.2, belly); }
    // 耳朵
    if (floppy) { p.ell(10.3, 14.4, 2.3, 4.0, dark); p.ell(21.7, 14.4, 2.3, 4.0, dark); }
    else { tri(p, 11.2, 5.5, 5.5, 2.6, main); tri(p, 20.8, 5.5, 5.5, 2.6, main); }
    // 后腿
    p.ell(11.4, 25.4, 2.4, 2.8, main); p.ell(20.6, 25.4, 2.4, 2.8, main);
    // 身体
    p.ell(16, 20.6, 6.2, 5.3, main); p.ell(16, 23.0, 4.0, 2.0, belly);
    p.rect(12, 24, 2, 4, main); p.rect(18, 24, 2, 4, main);
    paw(13, 27.6); paw(19, 27.6);
    // 头
    p.ell(16, 13.3, 5.8, 5.1, main);
    if (pt === 'corgi') p.rect(15, 9, 2, 5, belly);
    if (pt === 'shiba') { p.ell(12, 15.6, 2.0, 1.7, light); p.ell(20, 15.6, 2.0, 1.7, light); }
    if (pt === 'labrador') { p.ell(10.4, 14.4, 2.2, 4.0, dark); p.ell(21.6, 14.4, 2.2, 4.0, dark); }
    p.set(13, 9, light); p.set(14, 8, light);
    return { head: [16, 6], neck: [16, 18], back: [16, 20] };
  }

  // 正面（坐姿）
  // 尾巴
  if (pt === 'corgi') { p.ell(25.8, 23.1, 2.4, 2.2, main); p.ell(27, 24, 1.4, 1.3, belly); }
  else if (pt === 'shiba') { p.ell(25.4, 20.2, 2.9, 3.2, main); p.ell(25.6, 20.2, 1.2, 1.5, 0); p.ell(25.5, 18.2, 1.1, 1.1, light); }
  else { p.ell(25.7, 22.5, 1.8, 3.2, main); p.ell(26.3, 24.4, 1.3, 1.4, light); }
  // 耳朵（先画，耳根被头盖住）
  if (floppy) { p.ell(10.3, 14.2, 2.3, 4.0, dark); p.ell(21.7, 14.2, 2.3, 4.0, dark); }
  else { ear(11.2, 5.4, 5.6, 2.7); ear(20.8, 5.4, 5.6, 2.7); }
  // 坐着的后腿
  p.ell(11.3, 23.6, 3.1, 3.6, main); p.ell(20.7, 23.6, 3.1, 3.6, main);
  // 身体、胸腹
  p.ell(16, 21.0, 5.9, 4.8, main); p.ell(16, 22.2, 3.5, 3.4, belly);
  // 前腿与爪子
  p.rect(12, 23, 3, 4, main); p.rect(17, 23, 3, 4, main);
  paw(13.5, 27.6 - step * .5); paw(18.5, 27.15 + step * .5);
  // 头
  p.ell(16, 12.6, 6.0, 5.3, main);
  if (pt === 'corgi') p.rect(15, 8, 2, 5, belly);
  if (pt === 'shiba') { p.ell(11.4, 15.4, 2.0, 1.8, light); p.ell(20.6, 15.4, 2.0, 1.8, light); p.set(12, 10, light); p.set(19, 10, light); }
  // 吻部
  p.ell(16, 15.4, 3.5, 2.4, belly);
  eye(p, 12, 11, c.eye); eye(p, 18, 11, c.eye);
  p.rect(15, 14, 2, 1, c.nose); p.set(15, 15, dark); p.set(16, 15, dark);
  p.set(15, 16, dark); p.set(16, 16, dark); p.set(14, 17, dark); p.set(17, 17, dark);
  p.set(13, 9, light); p.set(14, 8, light);
  return { head: [16, 7], neck: [16, 18], back: [16, 20] };
}

// ---------------------------------------------------------------- 猫
function cat(p, b, d, f) {
  const c = b.colors, pt = b.pattern, main = c.main, dark = c.dark, light = c.light, belly = c.belly;
  const rag = pt === 'ragdoll', pink = '#e8aaa8', earC = rag ? c.accent : main;
  const step = f ? 1 : 0;

  if (d === 2) {                      // 朝右的侧面
    // 尾巴在身后向上卷
    const tp = [[8.4, 21.2], [6.3, 21.5], [4.5, 19.9], [3.5, 17.5], [4.0, 14.9], [5.6, 12.6], [7.5, 11.8], [9.1, 12.8]];
    tp.forEach(([x, y], i) => {
      let col = rag ? c.accent : main;
      if (!rag && (pt === 'orange' || pt === 'tabby') && i > 1 && i < 6 && i % 2 === 0) col = dark;
      const r = i >= 6 ? 1.5 : 2.1; p.ell(x, y, r, r, col);
    });
    // 耳朵
    tri(p, 20.2, 8.2, 5.0, 2.4, earC); tri(p, 24.8, 8.0, 4.6, 2.3, earC);
    tri(p, 20.4, 10.3, 2.4, 1.2, pink); tri(p, 24.9, 10.1, 2.2, 1.1, pink);
    // 远侧腿
    p.rect(12 + step, 23, 2, 5, dark); p.rect(20 - step, 23, 2, 5, dark);
    // 身体与肚皮
    p.ell(14.8, 20.1, 7.6, 4.9, main); p.ell(16.2, 22.7, 5.0, 1.8, belly);
    if (!rag && (pt === 'orange' || pt === 'tabby')) { p.ell(10.6, 19.6, 1.0, 1.7, dark); p.ell(14.0, 18.8, 1.0, 1.7, dark); p.ell(17.6, 19.0, 1.0, 1.6, dark); }
    // 近侧腿
    p.rect(10 - step, 23, 2, 5, main); p.rect(18 + step, 23, 2, 5, main);
    p.ell(11 - step, 27.6, 1.9, 1.2, belly); p.ell(19 + step, 27.6, 1.9, 1.2, belly);
    // 头
    p.ell(22.6, 14.5, 5.1, 4.7, main);
    if (rag) p.ell(23.0, 13.9, 3.6, 2.5, c.accent);
    // 吻部
    p.ell(25.8, 16.5, 2.3, 1.9, light);
    // 眼睛
    eye(p, 23, 12, c.eye);
    // 鼻子和嘴
    p.set(28, 16, c.nose); p.set(27, 17, dark); p.set(27, 18, dark); p.set(26, 18, dark);
    p.line(27, 17, 30, 16, dark); p.line(27, 18, 30, 19, dark);
    if (pt === 'tabby') { p.rect(20, 9, 1, 3, dark); p.set(21, 10, dark); p.set(22, 9, dark); }
    if (pt === 'orange') { p.rect(21, 9, 1, 2, dark); }
    p.set(20, 11, light); p.set(19, 12, light);
    return { head: [22, 8], neck: [19, 17], back: [12, 18] };
  }

  if (d === 3) {                      // 背面
    // 尾巴从右侧卷起
    const tp = [[22, 24], [25, 23.8], [26.8, 21.7], [27, 19], [25.7, 16.5], [24.4, 15.2]];
    tp.forEach(([x, y], i) => { const col = rag ? c.accent : main; p.ell(x, y, i === 5 ? 1.5 : 1.8, i === 5 ? 1.5 : 1.8, col); if (!rag && pt === 'tabby' && i % 2 === 1) p.ell(x, y, 1.0, 1.0, dark); });
    // 耳朵
    tri(p, 11.2, 6.5, 5.2, 2.7, earC); tri(p, 20.8, 6.5, 5.2, 2.7, earC);
    tri(p, 11.4, 9.0, 2.2, 1.1, pink); tri(p, 20.6, 9.0, 2.2, 1.1, pink);
    // 身体与后腿
    p.ell(16, 20.8, 6.4, 5.1, main); p.ell(16, 22.9, 4.2, 2.2, belly);
    p.ell(11.4, 25.6, 2.2, 2.6, main); p.ell(20.6, 25.6, 2.2, 2.6, main);
    p.ell(13, 27.7, 1.8, 1.2, belly); p.ell(19, 27.7, 1.8, 1.2, belly);
    if (!rag && (pt === 'orange' || pt === 'tabby')) { p.ell(13, 19.0, 1.0, 1.8, dark); p.ell(16, 18.0, 1.0, 2.0, dark); p.ell(19, 19.0, 1.0, 1.8, dark); }
    // 头
    p.ell(16, 13.2, 5.6, 4.9, main);
    if (rag) p.ell(16, 12.5, 4.2, 3.1, c.accent);
    if (pt === 'tabby') { p.rect(15, 8, 2, 4, dark); p.set(13, 10, dark); p.set(18, 10, dark); }
    if (pt === 'orange') p.rect(15, 9, 2, 2, dark);
    return { head: [16, 7], neck: [16, 18], back: [16, 20] };
  }

  // 正面
  // 从右侧卷起的尾巴
  const tp = [[22.2, 23.8], [24.8, 24.3], [26.5, 22.4], [27.0, 19.8], [25.9, 17.3], [24.6, 15.7]];
  tp.forEach(([x, y], i) => { const col = rag ? c.accent : main; p.ell(x, y, i === 5 ? 1.5 : 1.9, i === 5 ? 1.5 : 1.9, col); if (!rag && pt === 'tabby' && i % 2 === 1) p.ell(x, y, 1.1, 1.1, dark); });
  // 耳朵
  tri(p, 11.1, 6.2, 5.3, 2.8, earC); tri(p, 20.9, 6.2, 5.3, 2.8, earC);
  tri(p, 11.3, 8.8, 2.4, 1.2, pink); tri(p, 20.7, 8.8, 2.4, 1.2, pink);
  // 身体
  p.ell(16, 21.5, 5.7, 5.0, main); p.ell(16, 22.8, 3.4, 3.5, belly);
  // 前腿与爪子
  p.rect(12, 24, 2, 4, main); p.rect(18, 24, 2, 4, main);
  p.ell(13, 27.8 - step * .5, 1.9, 1.25, belly); p.ell(19, 27.8 - step * .5, 1.9, 1.25, belly);
  // 头
  p.ell(16, 13.2, 5.7, 4.9, main);
  if (rag) p.ell(16, 13.3, 3.8, 2.4, c.accent);
  // 额头花纹
  if (pt === 'tabby') { p.rect(15, 8, 2, 4, dark); p.set(13, 10, dark); p.set(18, 10, dark); }
  if (pt === 'orange') { p.rect(15, 9, 2, 2, dark); p.set(13, 9, dark); p.set(18, 9, dark); }
  // 吻部
  p.ell(16, 15.5, 2.5, 1.8, light);
  eye(p, 12, 11, c.eye); eye(p, 18, 11, c.eye);
  if (rag) { p.set(12, 13, '#6ca8d8'); p.set(19, 13, '#6ca8d8'); }
  p.rect(15, 15, 2, 1, c.nose); p.set(15, 16, dark); p.set(16, 16, dark); p.set(14, 17, dark); p.set(17, 17, dark);
  p.line(11, 16, 8, 15, dark); p.line(11, 17, 8, 18, dark); p.line(20, 16, 23, 15, dark); p.line(20, 17, 23, 18, dark);
  p.set(13, 9, light); p.set(14, 8, light);
  return { head: [16, 7], neck: [16, 18], back: [16, 20] };
}

// ---------------------------------------------------------------- 刺猬
function hedgehog(p, b, d, f) {
  const c = b.colors, main = c.main, dark = c.dark, light = c.light, belly = c.belly, spike = c.accent;
  const spikes = (cx, cy, rx, ry, n) => { for (let i = 0; i < n; i++) { const a = Math.PI * (1 + i / (n - 1)); const x = cx + Math.cos(a) * rx, y = cy + Math.sin(a) * ry; const c2 = i % 3 === 0 ? light : i % 3 === 1 ? main : dark; p.ell(x, y, 1.3, 1.3, c2); p.set(Math.round(x - 1), Math.round(y - 3), c2); p.set(Math.round(x), Math.round(y - 4), c2); } };
  if (d === 2) {
    const step = f ? 1 : 0;
    p.rect(11 + step, 26, 2, 3, dark); p.rect(18, 26, 2, 3, dark); p.rect(23, 26, 2, 3, dark);
    p.ell(15, 22, 9, 5.7, main);
    spikes(14, 22, 8.7, 4.9, 11);
    p.ell(24.5, 22.5, 4.3, 3.4, light); p.ell(26.5, 23.5, 1.8, 1.6, belly); p.set(29, 23, c.nose);
    p.rect(25, 21, 2, 2, c.eye); p.set(25, 21, '#fff5dc');
    p.ell(23, 21.5, 1.1, 1.1, spike);                  // 小耳朵
    return { head: [24, 18], neck: [22, 22], back: [12, 19] };
  }
  if (d === 3) {
    p.ell(16, 23, 8.5, 5.1, main); spikes(16, 22, 8.4, 4.6, 13);
    p.ell(16, 25, 2, 1.2, dark);
    return { head: [16, 17], neck: [16, 22], back: [16, 20] };
  }
  p.rect(11 + (f ? 1 : 0), 26, 2, 3, dark); p.rect(19, 26, 2, 3, dark); p.rect(14, 26, 2, 3, main);
  p.ell(16, 22, 7.5, 5.5, main); spikes(16, 20.5, 7.2, 4.6, 13);
  p.ell(16, 23.5, 4, 3.2, light); p.ell(16, 25.2, 1.3, 1.1, belly); p.set(16, 25, c.nose);
  eye(p, 13, 21, c.eye); eye(p, 18, 21, c.eye); p.ell(10, 20, 1.2, 1.2, spike); p.ell(22, 20, 1.2, 1.2, spike);
  return { head: [16, 14], neck: [16, 21], back: [16, 20] };
}

// ---------------------------------------------------------------- 鸟
function bird(p, b, d, f) {
  const c = b.colors, pt = b.pattern, main = c.main, dark = c.dark, light = c.light, belly = c.belly, accent = c.accent;
  const bud = pt === 'budgie', cock = pt === 'cockatiel', java = pt === 'java';
  const headC = bud ? accent : cock ? light : main;
  const beak = java ? accent : cock ? '#d5a348' : c.nose;
  const legC = '#c29243', legD = '#8a642c', step = f ? 1 : 0;
  const crest = () => {
    if (!cock) return;
    p.line(21, 9, 18, 4, accent); p.line(22, 8, 21, 3, accent); p.line(23, 9, 25, 4, accent);
    p.set(20, 5, accent); p.set(22, 4, accent); p.set(24, 5, accent);
  };

  if (d === 2) {                      // 朝右
    // 尾羽：从身体后下方斜着伸出
    const tail = [[12.2, 23.7, 1.9], [10.5, 24.6, 1.85], [8.7, 25.4, 1.7], [6.9, 26.2, 1.55], [5.1, 27.0, 1.35], [3.9, 27.6, 1.1]];
    tail.forEach(([x, y, r], i) => p.ell(x, y + (f && i > 3 ? 0.6 : 0), r * 1.15, r * .8, i > 2 ? dark : main));
    if (bud) { p.ell(7.6, 26.8, 3.1, .65, dark); p.ell(8.9, 25.1, 2.6, .65, light); }
    else if (cock) p.ell(8.3, 25.0, 3.0, .85, main);
    // 细腿：远侧一条颜色暗一点
    p.rect(16, 25, 1, 4, legD); p.rect(19, 25, 1, 4, legC);
    p.rect(16, 28, 2, 1, legC); p.rect(19, 28, 3, 1, legC);
    p.set(13, 28, legD);
    // 身体
    p.ell(14.7, 20.1, 5.3, 5.6, main); p.ell(16.2, 22.2, 3.3, 3.2, belly);
    if (bud) { p.rect(12, 18, 1, 1, light); p.set(13, 16, light); }
    // 翅膀
    p.ell(13.7, 20.5, 3.0, 4.1, dark);
    p.ell(13.3, 18.7, 1.75, 1.35, bud ? main : cock ? light : main);
    if (bud) { p.rect(11, 20, 4, 1, main); p.rect(12, 22, 3, 1, main); }
    else if (cock) p.ell(13.5, 21.7, 1.3, 1.4, main);
    // 头
    p.ell(21.5, 13.0, 4.35, 4.15, headC);
    if (bud) { p.rect(20, 10, 2, 1, dark); p.rect(22, 12, 1, 1, dark); p.set(19, 15, '#69a4dd'); p.set(20, 15, '#69a4dd'); }
    if (cock) { p.ell(21.5, 15.4, 1.45, 1.2, '#e58a3e'); crest(); }
    if (java) { p.ell(22.1, 15.2, 1.5, 1.25, belly); p.rect(19, 9, 2, 1, dark); }
    // 喙
    p.ell(25.7, 13.6, 1.8, 1.25, beak);
    p.set(27, 13, beak); p.set(27, 14, dark);
    // 眼睛
    eye(p, 22, 11, c.eye);
    p.set(20, 10, light);
    return { head: [21, 8], neck: [19, 17], back: [13, 18] };
  }

  if (d === 3) {                      // 背面
    // 尾羽
    p.rect(15, 23, 2, 6, dark); p.rect(18, 24, 2, 4, main); p.set(15, 29, dark);
    // 腿
    p.rect(14, 26, 1, 4, legC); p.rect(18, 26, 1, 4, legC); p.rect(13, 29, 2, 1, legC); p.rect(17, 29, 3, 1, legC);
    // 身体与翅膀
    p.ell(16, 20.7, 5.4, 5.5, main); p.ell(16, 22.1, 3.2, 3.0, belly);
    p.ell(10.8, 20.5, 2.0, 3.4, dark); p.ell(21.2, 20.5, 2.0, 3.4, dark);
    if (bud) { p.rect(10, 20, 3, 1, main); p.rect(20, 20, 2, 1, main); p.rect(15, 11, 2, 2, dark); }
    if (cock) { p.ell(11.0, 19.7, 1.3, 1.7, light); p.ell(21.0, 19.7, 1.3, 1.7, light); }
    // 头
    p.ell(16, 12.3, 4.4, 4.1, headC);
    if (cock) { crest(); p.ell(16, 11.2, 1.4, 1.2, light); }
    if (bud) { p.rect(15, 9, 2, 2, dark); }
    if (java) p.rect(15, 9, 2, 1, dark);
    return { head: [16, 7], neck: [16, 17], back: [16, 20] };
  }

  // 正面
  // 尾羽从身体后面露出来
  p.rect(15, 24, 2, 6, dark); p.rect(18, 25, 2, 4, main); p.set(15, 29, dark);
  // 腿和脚
  p.rect(14, 26, 1, 4, legC); p.rect(18, 26, 1, 4, legC);
  p.rect(13, 29, 3, 1, legC); p.rect(17, 29, 3, 1, legC);
  // 身体、肚皮
  p.ell(16, 20.5, 5.3, 5.5, main); p.ell(16, 22.0, 3.3, 3.4, belly);
  // 两侧翅膀
  p.ell(10.8, 20.4, 2.0, 3.4, dark); p.ell(21.2, 20.4, 2.0, 3.4, dark);
  p.ell(11.0, 19.7, 1.35, 1.65, bud ? main : cock ? light : main);
  p.ell(21.0, 19.7, 1.35, 1.65, bud ? main : cock ? light : main);
  if (bud) { p.rect(10, 21, 3, 1, main); p.rect(20, 21, 3, 1, main); }
  // 头
  p.ell(16, 12.2, 4.5, 4.2, headC);
  if (cock) {
    crest(); p.ell(12.1, 15, 1.4, 1.2, '#e58a3e'); p.ell(20.1, 15, 1.4, 1.2, '#e58a3e');
  }
  if (bud) { p.rect(14, 9, 2, 1, dark); p.rect(18, 9, 2, 1, dark); p.rect(12, 14, 2, 1, '#5a7d3d'); p.rect(18, 14, 2, 1, '#5a7d3d'); p.set(12, 15, '#69a4dd'); p.set(21, 15, '#69a4dd'); }
  if (java) { p.ell(12.0, 14.9, 1.4, 1.3, belly); p.ell(20.0, 14.9, 1.4, 1.3, belly); }
  // 喙
  p.ell(16, 14.3, 1.6, 1.35, beak); p.set(16, 15, dark);
  // 眼睛
  eye(p, 12, 11, c.eye); eye(p, 18, 11, c.eye);
  p.set(14, 9, light); p.set(13, 10, light);
  return { head: [16, 7], neck: [16, 17], back: [16, 20] };
}

// ---------------------------------------------------------------- 蛇
function snake(p, b, d, f) {
  const c = b.colors, pt = b.pattern, main = c.main, dark = c.dark, light = c.light, belly = c.belly, accent = c.accent;
  const phase = f ? 1.1 : 0;
  const patternColor = t => {
    if (pt === 'corn') { const s = Math.sin(t * Math.PI * 6.6 + 0.35); return s > 0.66 ? accent : s > 0.48 ? dark : main; }
    if (pt === 'ball') { const s = Math.sin(t * Math.PI * 5.4 + 0.2); return s > 0.7 ? light : s > 0.18 ? dark : main; }
    if (pt === 'king') { const s = Math.sin(t * Math.PI * 12 + 0.2); return s > 0.15 ? accent : main; }
    return main;
  };

  if (d === 2) {                      // 朝右：细长的波浪形蛇身
    let hx = 23, hy = 21;
    for (let i = 0; i <= 120; i++) {
      const t = i / 120, x = 4 + t * 18.7, y = 21.1 + Math.sin(t * Math.PI * 2 + phase) * 2.2 + t * 1.0;
      const r = 1.05 + t * 1.45;
      p.ell(x, y, r, r, patternColor(t));
      // 腹部的浅色线只在下缘点一点，不盖掉花纹
      if (i % 2 === 0) p.set(Math.round(x), Math.round(y + r - 0.35), belly);
      if (i > 50 && i < 62) p.set(Math.round(x), Math.round(y - r + 0.5), light);
      hx = x; hy = y;
    }
    // 蛇头：圆润的三角卵形，比颈略宽
    const h = hy - 0.25;
    p.ell(hx + 2.2, h, 4.15, 2.9, main);
    p.ell(hx + 2.7, h + 0.8, 3.1, 1.65, main);
    p.ell(hx + 3.0, h + 1.25, 2.4, 0.85, belly);
    eye(p, Math.round(hx + 2.8), Math.round(h - 1.7), c.eye);
    p.set(Math.round(hx + 5.2), Math.round(h - 0.2), c.nose);
    p.line(Math.round(hx + 4.5), Math.round(h + 1.05), Math.round(hx + 5.8), Math.round(h + 1.3), dark);
    p.line(Math.round(hx + 5.6), Math.round(h + 0.7), 31, Math.round(h + 0.3), '#d8524a');
    p.set(30, Math.round(h - 0.7), '#d8524a');
    p.set(Math.round(hx - 0.2), Math.round(h - 2.0), light); p.set(Math.round(hx + 0.5), Math.round(h - 2.2), light);
    return { head: [Math.round(hx + 2), Math.round(h - 4)], neck: [Math.round(hx - 3), Math.round(h + 1)], back: [11, Math.round(h)] };
  }

  // 正面 / 背面：下方盘成一圈，脖子抬起，头枕在上面
  const up = d === 3;
  // 从盘绕尾巴右侧伸出的小尾巴尖
  p.ell(24.0, 27.4, 2.0, 1.25, main); p.ell(26.1, 28.0, 1.55, 1.0, dark); p.ell(27.8, 28.5, 1.1, 0.75, main);
  // 外圈：沿椭圆边缘逐点盖章（花纹随角度做连续重复）
  const CX = 16, CY = 24.4, RX = 8.25, RY = 4.0;
  for (let i = 0; i < 180; i++) {
    const a = i / 180 * Math.PI * 2;
    const x = CX + Math.cos(a) * RX, y = CY + Math.sin(a) * RY;
    p.ell(x, y, 2.0, 2.0, patternColor(a / (Math.PI * 2)));
  }
  p.set(10, 21, light); p.set(11, 21, light);
  // 内圈与中心（留出一条深色描边缝，看起来像盘起来的身体）
  p.ell(CX, CY, 3.8, 1.45, main);
  p.ell(CX, CY + 0.1, 2.4, 0.7, dark);
  p.ell(CX, CY + 0.15, 1.25, 0.35, light);
  // 脖子：从圈里向右上抬起，再弯向正面的头
  const neck = [[18.3, 22.0, 2.15], [19.2, 20.2, 2.1], [19.6, 18.5, 2.05], [19.0, 16.9, 2.0], [17.7, 15.5, 2.0], [16.8, 14.5, 2.0]];
  for (let k = 0; k < neck.length - 1; k++) {
    const [x0, y0, r0] = neck[k], [x1, y1, r1] = neck[k + 1];
    for (let j = 0; j < 8; j++) {
      const t = j / 8, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, r = r0 + (r1 - r0) * t;
      p.ell(x, y, r, r, patternColor(0.35 + 0.55 * (k + t) / (neck.length - 1)));
    }
  }
  // 头
  const HX = 16, HY = 12.0;
  p.ell(HX, HY, 4.5, 3.55, main);
  p.ell(HX, HY + 1.0, 3.9, 2.4, main);
  p.ell(HX, HY + 1.4, 2.8, 1.25, belly);
  if (!up) {
    eye(p, 12, 10, c.eye); eye(p, 18, 10, c.eye);
    p.rect(15, 12, 2, 1, c.nose);
    p.set(14, 13, dark); p.set(17, 13, dark); p.set(15, 14, dark); p.set(16, 14, dark);
    p.line(16, 15, 16, 17, '#d8524a'); p.set(15, 17, '#d8524a'); p.set(17, 17, '#d8524a');
    p.set(13, 9, light); p.set(14, 8, light);
  } else {
    p.ell(HX, HY - 0.5, 2.7, 1.5, light); p.ell(HX, HY + 0.8, 2.4, 1.4, main);
  }
  return { head: [16, 8], neck: [17, 15], back: [16, 21] };
}

// ---------------------------------------------------------------- 装扮叠加
function drawOutfit(p, o, a, d) {
  if (!a) return; const [x, y] = a; const c = o.color;
  switch (o.style) {
    case 'collar': p.rect(x - 3, y, 7, 2, c); p.set(x - 3, y + 1, '#9b2c21'); p.set(x + 3, y + 1, '#9b2c21'); break;
    case 'bell': p.rect(x - 3, y, 7, 1, '#9b4e2f'); p.rect(x - 1, y + 1, 3, 2, c); p.set(x, y + 2, '#8a621d'); break;
    case 'scarf': p.rect(x - 4, y, 9, 2, c); p.rect(x + 2, y + 2, 2, 4, '#3f7e35'); p.rect(x + 3, y + 5, 2, 2, '#3f7e35'); p.set(x - 3, y + 1, '#7dbb59'); break;
    case 'straw': p.rect(x - 5, y - 1, 11, 1, '#f5e0a0'); p.rect(x - 3, y - 4, 7, 3, c); p.rect(x - 3, y - 2, 7, 1, '#9b7439'); p.set(x, y - 3, '#d5524a'); break;
    case 'bow': p.rect(x - 3, y - 2, 3, 2, c); p.rect(x + 1, y - 2, 3, 2, c); p.rect(x, y - 1, 1, 1, '#c94e73'); break;
    case 'wreath': { const cs = ['#ffd85a', '#f57f91', '#ffffff', '#f6a649']; for (let i = -4; i <= 4; i++) { p.set(x + i, y - 1 - Math.round(Math.cos(i / 4 * 1.4) * 2), cs[(i + 4) % cs.length]); if (i % 2 === 0) p.set(x + i, y - Math.round(Math.cos(i / 4 * 1.4) * 2), '#5da449'); } break; }
    case 'satchel': p.rect(x - 2, y - 2, 5, 5, c); p.rect(x - 2, y - 2, 5, 1, '#6e4827'); p.rect(x - 1, y - 1, 3, 1, '#e8c98f'); p.set(x, y + 1, '#f2d08a'); break;
  }
}

const DRAW = { dog, cat, hedgehog, bird, snake };

export function spriteFor(breedId, dir = 0, frame = 0, outfit = null) {
  const b = BREEDS[breedId]; if (!b) return null;
  const key = breedId + '|' + dir + '|' + (frame ? 1 : 0) + '|' + JSON.stringify(outfit || {});
  let cv = cache.get(key); if (cv) return cv;
  let d = dir; const flip = dir === 1; if (flip) d = 2;
  const p = new P(SIZE, SIZE);
  const anchors = DRAW[b.species](p, b, d, frame ? 1 : 0);
  if (outfit) for (const slot of ['back', 'neck', 'head']) {
    const o = OUTFITS[outfit[slot]]; if (!o || o.slot !== slot || !outfitAllowed(o, b.species)) continue;
    drawOutfit(p, o, anchors[slot], d);
  }
  p.outline(OUT);
  cv = (flip ? p.flip() : p).canvas();
  cache.set(key, cv); return cv;
}

export function spriteURL(breedId, outfit = null, dir = 0, scale = 3) {
  const key = breedId + '|' + dir + '|' + JSON.stringify(outfit || {}) + '|' + scale;
  let u = urlCache.get(key); if (u) return u;
  const src = spriteFor(breedId, dir, 0, outfit); if (!src) return '';
  if (scale === 1) { u = src.toDataURL(); }
  else {
    const c = document.createElement('canvas'); c.width = SIZE * scale; c.height = SIZE * scale;
    const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(src, 0, 0, c.width, c.height);
    u = c.toDataURL();
  }
  urlCache.set(key, u); return u;
}

export function invalidate() { cache.clear(); urlCache.clear(); }
