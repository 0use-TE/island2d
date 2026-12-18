// 沉船和残骸的像素画（原创，代码画出来）
import { P } from '../../art.js';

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

// 搁浅的大船「海鸥号」：船身歪在礁石上，船头翘起，桅杆断了，帆破了
export function shipArt() {
  const W = 104, H = 66, p = new P(W, H), water = 56;
  const deck = x => 36 - (x - 10) * .1;                 // 甲板往船头（右）慢慢翘起
  for (let x = 10; x <= 96; x++) {
    const top = Math.round(deck(x)), bow = x > 78 ? Math.round((x - 78) * 1.4) : 0;
    for (let y = top; y < water - bow; y++) {
      const band = (y - top) % 5 === 4, c = y === top ? '#9a6c44' : band ? '#4a2e1a' : y < top + 3 ? '#7a5232' : '#5e3c22';
      p.set(x, y, c);
    }
  }
  p.ell(36, 45, 6, 4, '#1e120a'); p.ell(36, 44, 4, 2, '#2e1c10');          // 船身上的破洞
  p.ell(62, 48, 3, 2, '#1e120a');
  for (let x = 12; x <= 92; x += 6) p.line(x, Math.round(deck(x)) - 4, x, Math.round(deck(x)) - 1, '#6a4a2a');   // 栏杆柱
  p.line(12, Math.round(deck(12)) - 4, 92, Math.round(deck(92)) - 4, '#8a6040');                                  // 栏杆
  p.rect(8, 22, 10, Math.round(deck(10)) - 22, '#6a4628'); p.rect(8, 22, 10, 2, '#9a6c44'); p.rect(11, 26, 3, 3, '#e8c060');   // 船尾小舱
  // 主桅：断成一截歪着
  p.line(44, 33, 40, 6, '#5a3a20'); p.line(45, 33, 41, 6, '#7a5232');
  p.line(40, 6, 47, 2, '#7a5232');                                        // 断口挂着的横杆
  // 破帆：挂在横杆下面，下边撕成条
  for (let y = 7; y < 26; y++) { const x0 = 42 + Math.round((y - 7) * -.2), w = Math.max(2, 18 - Math.round((y - 7) * .55)); for (let x = x0; x < x0 + w; x++) if (!(y > 20 && (x % 3 === 0))) p.set(x, y, y % 6 === 0 ? '#cfc0a0' : '#e8dcc0'); }
  // 前桅只剩个桩
  p.rect(70, 25, 3, Math.round(deck(70)) - 25, '#5a3a20'); p.set(70, 24, '#7a5232'); p.set(72, 23, '#7a5232');
  // 船头的小旗杆和绳子
  p.line(96, 50 - 25, 102, 20, '#5a3a20'); p.line(73, 27, 101, 21, '#a8844a');
  p.outline(OUT);
  // 礁石和浪花（画在水线上）
  for (const [x, r] of [[14, 6], [30, 5], [58, 7], [84, 5]]) { p.ell(x, water + 1, r, 3, '#5a6a70'); p.ell(x - 1, water, r - 2, 1.5, '#7a8a90'); }
  return p.canvas();
}
// 浪花两帧，叠在船底轮流闪
export function foamArt(frame) {
  const p = new P(104, 66);
  for (let x = 4; x < 100; x++) { const w = Math.sin(x * .55 + frame * 2.2); if (w > .2) p.set(x, 57 + (w > .7 ? 1 : 0), '#ffffff'); if (w < -.6) p.set(x, 59, '#d8f0f4'); }
  return p.canvas();
}
