// 沉船和残骸的像素画（原创，代码画出来）
import { P, pc } from '../../art.js';

const OUT = '#2a1a10';

export function debrisArt(id) {
  let p;
  switch (id) {
    case 'toolbox': {   // 蓝灰色铁皮工具箱，盖子歪着
      p = new P(18, 13);
      p.rect(2, 5, 14, 7, '#4a6a8a'); p.rect(2, 5, 14, 1, '#6a8ab0'); p.rect(2, 10, 14, 2, '#3a5470');
      p.rect(1, 3, 15, 3, '#5a7aa0'); p.rect(1, 3, 15, 1, '#8aaad0');          // 盖子
      p.line(6, 1, 11, 1, '#2a3a4a'); p.set(6, 2, '#2a3a4a'); p.set(11, 2, '#2a3a4a');   // 提手
      p.rect(8, 6, 2, 2, '#d8b048');                                          // 锁扣
      for (const [x, y] of [[4, 8], [13, 7], [12, 9]]) p.set(x, y, '#a8683a');   // 锈斑
      p.line(14, 4, 16, 2, '#6a8ab0');                                        // 斧柄露出来
      break;
    }
    case 'crate': {     // 摔散的木箱，右上角破了
      p = new P(18, 15);
      p.rect(2, 2, 14, 12, '#a8743a');
      for (const y of [5, 9]) p.rect(2, y, 14, 1, '#7a5228');
      p.rect(2, 2, 14, 1, '#c8945a'); p.rect(2, 13, 14, 1, '#6a4420');
      p.line(3, 12, 14, 3, '#8a5c2e');                                        // 斜撑
      for (let i = 0; i < 4; i++) for (let j = 0; j <= 3 - i; j++) p.set(15 - j, 2 + i, 0);   // 破角
      p.line(12, 1, 15, 0, '#c8945a'); p.set(16, 7, '#c8945a');               // 翘起的木板
      break;
    }
    case 'sail': {      // 一堆湿帆布，缠着绳子
      p = new P(22, 12);
      p.ell(11, 7, 10, 4.5, '#d8cba8'); p.ell(8, 6, 6, 3.5, '#e8dcc0'); p.ell(15, 6, 5, 3, '#efe4cc');
      p.line(4, 8, 9, 6, '#c0b090'); p.line(12, 9, 17, 6, '#c0b090');         // 褶子
      p.line(1, 9, 20, 4, '#a8844a'); p.set(21, 3, '#a8844a'); p.set(0, 10, '#7a5a2a');   // 绳子
      break;
    }
    case 'suitcase': {  // 皮箱，绑着带子
      p = new P(17, 13);
      p.rect(2, 3, 13, 9, '#8a4a2a'); p.rect(2, 3, 13, 1, '#a8643a'); p.rect(2, 11, 13, 1, '#6a3418');
      p.rect(5, 3, 2, 9, '#5a2a14'); p.rect(11, 3, 2, 9, '#5a2a14');          // 带子
      p.line(7, 1, 10, 1, '#3a1a0a'); p.set(7, 2, '#3a1a0a'); p.set(10, 2, '#3a1a0a');   // 把手
      for (const [x, y] of [[2, 3], [14, 3], [2, 11], [14, 11]]) p.set(x, y, '#d8b048');
      break;
    }
  }
  p.outline(OUT);
  return p.canvas();
}

// 搁浅的大船「海鸥号」：和游戏里别的东西一样是俯视 3/4 视角——看得到甲板，也看得到靠近我们这一侧的船身。
// 船尾泡在水里，船头搁在礁石上翘起来；主桅断了倒在甲板上，破帆搭在船舷边。
const SW = 120, SH = 66, WL = 50;                 // 图的宽高、水线
const T = x => (x - 12) / 98;                     // 船尾 x=12 → 0，船头 x=110 → 1
const CY = x => 29 - T(x) * 8;                    // 甲板中线：越往船头越高
const HW = x => {                                 // 甲板半宽（俯视压扁后）：船头尖、船尾圆
  const t = T(x), body = 12 * Math.sqrt(Math.max(0, 1 - ((t - .42) / .58) ** 2)), stern = t < .05 ? Math.sqrt(Math.max(0, 1 - ((.05 - t) / .05) ** 2)) : 1;
  return body * stern;
};
const KEEL = x => { const t = T(x); return t < .66 ? WL : WL - (t - .66) / .34 * 18; };   // 船底：船头离开水面
const A = (c, a) => pc(c, a);
export function shipArt() {
  const p = new P(SW, SH);
  // 船头下面的礁石：几块参差的石头
  const rock = (cx, cy, rx, ry) => { p.ell(cx, cy, rx, ry, '#4a5458'); p.ell(cx - 1, cy - 1, rx - 1.5, ry - 1.2, '#6a777b'); p.ell(cx - 2, cy - ry * .6, rx * .45, ry * .35, '#98a6aa'); p.line(cx - rx * .3, cy, cx + rx * .2, cy + ry * .5, '#3a4246'); };
  rock(96, 48, 8, 5); rock(106, 50, 7, 4.5); rock(88, 51, 5, 3);
  // 靠近我们这一侧的船身（深色木板 + 一道褪色的蓝绿漆）
  for (let x = 12; x <= 110; x++) {
    const edge = Math.round(CY(x) + HW(x)), bot = Math.round(KEEL(x));
    for (let y = edge + 1; y <= bot; y++) {
      const d = y - edge;
      let c = d <= 2 ? '#7a4a28' : d <= 4 ? ((x + y) % 9 ? '#3f6e6c' : '#5a8a84') : (d - 5) % 4 === 3 ? '#3e2414' : '#5a3620';
      if (y >= bot - 1 && T(x) < .66 && (x * 7) % 5 < 2) c = '#5a7a3a';   // 水线上的青苔
      p.set(x, y, c);
    }
  }
  // 船身上的破洞
  p.ell(46, 44, 5.5, 3.2, '#120c06'); p.ell(46, 43.6, 3.5, 1.8, '#24160c'); p.set(40, 43, '#7a4a28'); p.set(51, 45, '#7a4a28'); p.line(43, 41, 49, 47, '#3e2414');
  // 甲板（浅色木板，四周深色船舷框住）
  for (let x = 12; x <= 110; x++) {
    const cy = CY(x), hw = HW(x); if (hw < .6) continue;
    const top = Math.round(cy - hw), bot = Math.round(cy + hw);
    for (let y = top; y <= bot; y++) {
      const k = Math.round(y - cy + 20);
      p.set(x, y, k % 3 === 0 ? '#a8784a' : (x * 3 + k * 7) % 31 === 0 ? '#8e5e36' : '#caa06a');
    }
    p.set(x, top, '#3e2414'); p.set(x, top + 1, '#8a5a32'); p.set(x, bot, '#3e2414'); p.set(x, bot - 1, '#8a5a32');
  }
  for (let x = 12; x <= 15; x++) { const cy = CY(x), hw = HW(x); for (let y = Math.round(cy - hw); y <= Math.round(cy + hw); y++) if (x === 12 || Math.abs(y - cy) > hw - 1.2) p.set(x, y, '#3e2414'); }
  // 甲板上的破口，下面黑漆漆的船舱
  p.ell(76, 24, 4.5, 2.2, '#120c06'); p.line(72, 23, 80, 25, '#a8784a'); p.set(74, 22, '#a8784a');
  // 船尾小舱：红褐色屋顶（俯视看到顶）+ 正面木墙 + 门 + 破窗
  const c0 = 17, c1 = 35, base = Math.round(CY(26)) + 3;
  p.rect(c0, base - 8, c1 - c0, 8, '#8a5a32'); p.rect(c0, base - 8, c1 - c0, 1, '#5a3620');
  for (let x = c0 + 3; x < c1; x += 4) p.line(x, base - 7, x, base - 1, '#7a4a28');
  p.rect(c0 + 3, base - 6, 4, 6, '#24160c'); p.rect(c0 + 11, base - 6, 5, 3, '#1e2a32'); p.set(c0 + 12, base - 6, '#bfe0ec'); p.set(c0 + 14, base - 5, '#5a7a8a');
  p.rect(c0 - 1, base - 16, c1 - c0 + 2, 8, '#8a3e2a'); for (let y = base - 15; y < base - 8; y += 2) p.line(c0 - 1, y, c1, y, '#a24e34');
  p.rect(c0 - 1, base - 16, c1 - c0 + 2, 1, '#c06a48'); p.rect(c0 - 1, base - 9, c1 - c0 + 2, 1, '#5a2418');
  p.rect(c1 - 5, base - 18, 2, 3, '#5a2418'); p.set(c1 - 5, base - 19, '#3a2414');   // 烟囱
  // 主桅：断剩的桩 + 倒在甲板上的那一截（斜着伸出船舷）
  p.rect(60, 14, 4, 12, '#4a2e18'); p.rect(61, 14, 2, 12, '#8a5a32'); p.line(59, 14, 64, 13, '#caa06a');
  const mast = (o, c) => p.line(57, 23 + o, 26, 42 + o, c);
  mast(-1, '#3e2414'); mast(0, '#a8784a'); mast(1, '#8a5a32'); mast(2, '#3e2414');
  p.line(37, 30, 45, 42, '#3e2414'); p.line(38, 30, 46, 42, '#8a5a32');   // 横杆
  // 破帆：搭在倒下的桅杆上，垂过船舷，下边撕成条
  const sail = [[33, 36], [54, 24], [58, 30], [55, 39], [47, 47], [37, 51]];
  for (let y = 22; y <= 54; y++) for (let x = 30; x <= 60; x++) {
    let inside = false;
    for (let a = 0, b = sail.length - 1; a < sail.length; b = a++) { const [xa, ya] = sail[a], [xb, yb] = sail[b]; if ((ya > y) !== (yb > y) && x < (xb - xa) * (y - ya) / (yb - ya) + xa) inside = !inside; }
    if (!inside || (y > 45 && (x * 3 + y) % 5 < 2)) continue;          // 下边撕成条
    const fold = (x - y * .6 + 40) % 7;
    p.set(x, y, fold < 1.5 ? '#bfae88' : fold < 3.5 ? '#f4ead4' : '#e2d4b4');
  }
  mast(0, '#a8784a'); mast(1, '#8a5a32');                             // 桅杆压在帆上面
  // 甲板上的木箱和一卷绳子
  p.rect(86, 18, 6, 5, '#b07a40'); p.rect(86, 18, 6, 1, '#d8a868'); p.line(86, 22, 91, 18, '#7a5228');
  p.ell(97, 23, 2.6, 1.8, '#a8844a'); p.set(97, 23, '#6a4a22');
  // 船头斜杆和缆绳
  p.line(109, 21, 118, 15, '#3e2414'); p.line(109, 22, 118, 16, '#8a5a32'); p.line(64, 14, 116, 16, '#a8844a');
  p.outline(OUT);
  // 水下看得见的一截船身（半透明，像泡在水里），画在描边之后免得被描上黑边
  for (let x = 13; x <= 84; x++) for (let y = WL + 2; y <= WL + 6; y++) if (!p.get(x, y)) p.set(x, y, A('#1a3a4a', 140 - (y - WL - 2) * 26));
  return p.canvas();
}
// 浪花两帧：沿着泡在水里的船身和礁石，轮流闪
export function foamArt(frame) {
  const p = new P(SW, SH);
  for (let x = 9; x <= 114; x++) {
    const inWater = T(x) < .7 || x > 104, y0 = inWater && T(x) < .7 ? WL + 1 : 56;
    if (!inWater && (x < 80 || x > 114)) continue;
    const w = Math.sin(x * .7 + frame * 2.4) + Math.sin(x * .23 - frame);
    if (w > .4) p.set(x, y0, '#ffffff'); if (w > 1.1) p.set(x, y0 + 1, '#d8f0f4'); if (w < -1) p.set(x, y0 + 2, '#bfe4ec');
  }
  for (const [x, y] of [[10, 48], [11, 50], [9, 46]]) if ((x + frame) % 2) p.set(x, y, '#ffffff');   // 船尾拍上来的水
  return p.canvas();
}

// 救生圈：抓着它漂上了岸。红白相间、绕一圈白绳子，俯视 3/4 能看到一点厚度
const RED = ['#f06a4a', '#d8402f', '#a82a20'], WHT = ['#ffffff', '#ece6dc', '#bcb4a8'];
function ringBand(p, cx, cy, rx, ry, ix, iy, dy) {
  for (let y = Math.floor(cy - ry - 1); y <= cy + ry + dy + 1; y++) for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
    for (let k = dy; k >= 0; k--) {             // 从下往上叠几层，最上面一层是正面，下面露出来的是侧面
      const ox = (x + .5 - cx) / rx, oy = (y + .5 - cy - k) / ry, ii = ((x + .5 - cx) / ix) ** 2 + ((y + .5 - cy - k) / iy) ** 2;
      if (ox * ox + oy * oy > 1 || ii < 1) continue;
      const a = Math.atan2(oy, ox), seg = Math.floor((a + Math.PI) / (Math.PI / 2) + .5) % 2;   // 四段红四段白
      const pal = seg ? RED : WHT, shade = k > 0 ? 2 : oy < -.45 && ox < .3 ? 0 : 1;
      p.set(x, y, pal[shade]); break;
    }
  }
}
export function ringArt() {
  const p = new P(20, 15);
  ringBand(p, 10, 6.5, 8.6, 5.6, 4, 2.4, 2);
  for (const a of [.4, 2, 3.6, 5.1]) p.set(10 + Math.cos(a) * 8, 6.5 + Math.sin(a) * 5.4, '#8a7a5a');   // 绳子扣
  p.outline('#3a1a12');
  return p;
}
// 斜着看平躺在水面上的救生圈（开场动画里人趴在它上面漂）
export function ringSide() {
  const p = new P(30, 11);
  ringBand(p, 15, 4, 14, 3.8, 7.5, 1.7, 2);
  p.outline('#0a0d16');
  return p;
}

// 小螃蟹（开局把人夹醒的那只）。f：0/1 走路换腿，2 举钳子夹人
export function crabArt(f) {
  const p = new P(15, 10), R = '#d8482f', R2 = '#a83020', HL = '#f48a5a';
  for (let i = 0; i < 3; i++) { const up = (i + f) % 2 && f < 2; p.set(3 - i, 6 + (up ? 0 : 1), R2); p.set(11 + i, 6 + (up ? 1 : 0), R2); }   // 腿
  p.ell(7, 6, 4.2, 2.6, R); p.rect(5, 4, 5, 1, HL); p.rect(4, 8, 7, 1, R2);   // 壳
  p.set(5, 2, '#2a1a10'); p.set(9, 2, '#2a1a10'); p.set(5, 3, R2); p.set(9, 3, R2);   // 眼睛竖着
  const cy = f === 2 ? 1 : 4;                                                  // 钳子：夹人时举起来
  for (const [x, dir] of [[1, -1], [13, 1]]) { p.rect(x - (dir < 0 ? 0 : 1), cy, 2, 2, R); p.set(x + dir, cy - 1, R); p.set(x + dir, cy + 2, f === 2 ? HL : R); p.line(x - dir, cy + 2, x - dir * 2, 5, R2); }
  p.outline('#3a1410');
  return p.canvas();
}
