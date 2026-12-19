import { tree, house, ROOFS, charSheet, flower } from '../../art.js';
import { size } from './logic.js';
const ink = '#492e32',
  wood = '#995334',
  gold = '#efac5c',
  cream = '#ffedb6';
export function box(c, x, y, w, h, color) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}
function panel(c, x, y, w, h, col, hi = gold) {
  box(c, x, y, w, h, ink);
  box(c, x + 1, y + 1, w - 2, h - 3, col);
  box(c, x + 1, y + 1, w - 2, 2, hi);
}
export function furniture(c, a) {
  let [w, h] = size(a);
  c.save();
  c.translate(a.x * 20 + w * 10, a.y * 20 + h * 10);
  c.rotate((a.r * Math.PI) / 2);
  let b = (...v) => box(c, ...v),
    p = (...v) => panel(c, ...v);
  if (a.style === 1 || a.style === 2) {
    const night = a.style === 2,
      base = night ? '#453859' : '#976338',
      accent = night ? '#8273bc' : '#79a253',
      shine = night ? '#b5b5ee' : '#cce984',
      trim = night ? '#ffc669' : '#ffe7a8';
    function star(x, y) {
      b(x - 2, y, 5, 1, trim);
      b(x, y - 2, 1, 5, trim);
    }
    switch (a.k) {
      case 'bed':
        p(-27, -28, 54, 57, base, trim);
        for (let x of [-24, 2])
          p(x, -22, 22, 11, night ? '#ccc4ed' : cream, '#ffffff');
        p(-26, -11, 52, 36, accent, shine);
        if (night) {
          for (let x of [-29, 23]) {
            p(x, -30, 6, 60, base, trim);
            b(x + 2, -26, 1, 50, gold);
          }
          for (let x = -17; x <= 17; x += 17) star(x, 6);
          p(-27, -30, 54, 7, base, shine);
        } else {
          for (let x = -24; x < 25; x += 8) b(x, -8, 3, 30, shine);
          for (let y = -7; y < 23; y += 8) b(-25, y, 50, 2, cream);
          p(-28, 20, 56, 9, wood);
        }
        break;
      case 'sofa':
        p(-28, -9, 56, 18, base, trim);
        if (night) {
          for (let x = -22; x <= 22; x += 8) star(x, -5);
          p(-23, -1, 46, 9, accent, shine);
        } else for (let x of [-23, 1]) p(x, -7, 22, 14, accent, shine);
        for (let x of [-30, 22]) p(x, -6, 8, 15, base, trim);
        break;
      case 'table':
        if (night) {
          p(-16, -9, 32, 18, base, trim);
          p(-20, -6, 40, 12, base, shine);
          star(0, 0);
          star(-12, 0);
          star(12, 0);
        } else {
          for (let x of [-18, 14]) p(x, -6, 4, 16, wood);
          p(-20, -9, 40, 15, '#e1a65d');
          for (let x = -17; x < 20; x += 5) b(x, -6, 1, 10, wood);
          b(-6, -8, 12, 13, accent);
          b(-3, -6, 6, 6, cream);
        }
        break;
      case 'chair':
        if (night) {
          p(-7, -10, 14, 19, base, trim);
          star(0, -5);
          p(-9, -1, 18, 9, accent, shine);
        } else {
          for (let x of [-6, 3]) b(x, -5, 3, 14, ink);
          p(-9, -6, 18, 12, accent, shine);
          b(-6, -2, 12, 2, cream);
        }
        break;
      case 'plant':
        p(-6, 2, 12, 8, base, trim);
        if (night) {
          for (let x of [-6, 0, 6]) {
            let y = x ? -3 : -7;
            b(x, y, 2, 3 - y, '#59805c');
            b(x - 3, y - 1, 7, 3, accent);
            b(x - 1, y - 3, 3, 7, shine);
            b(x, y, 2, 2, gold);
          }
        } else {
          p(-3, -9, 7, 13, '#38855e', shine);
          for (let x of [-8, 4]) p(x, -5, 5, 7, accent, shine);
          b(-2, -10, 5, 3, '#f17a6e');
        }
        break;
      case 'lamp':
        p(-6, 6, 12, 4, base, trim);
        b(-1, -4, 2, 11, base);
        if (night) {
          p(-8, -7, 16, 9, base, shine);
          star(0, -3);
          b(-5, -10, 10, 3, trim);
          b(-4, 2, 8, 1, trim);
        } else {
          for (let y = 0; y < 10; y++)
            b(-4 - (y >> 1), y - 10, 8 + 2 * (y >> 1), 1, y % 2 ? cream : gold);
          b(-9, 0, 18, 2, wood);
        }
        break;
      case 'wall':
        p(-10, -10, 20, 20, base, trim);
        if (night) {
          p(-7, -7, 14, 14, accent, shine);
          star(0, 0);
        } else for (let x = -8; x < 9; x += 4) b(x, -7, 2, 15, '#e8b871');
        break;
      case 'book':
        p(-20, -10, 40, 20, base, trim);
        if (night) {
          for (let x of [-18, 1]) {
            p(x, -7, 17, 15, accent, shine);
            star(x + 8, 0);
          }
        } else {
          for (let x = -17; x < 2; x += 4)
            b(x, -6, 3, 12 - (x % 3), x % 8 === -1 ? accent : cream);
          for (let y of [-7, 0]) {
            p(4, y, 14, 8, wood);
            b(9, y + 3, 4, 1, cream);
          }
        }
        break;
    }
    c.restore();
    return;
  }
  switch (a.k) {
    case 'bed':
      p(-29, -30, 58, 60, wood);
      p(-26, -24, 52, 48, cream, '#f9d68d');
      for (let i of [-23, 2]) p(i, -22, 21, 11, '#ffefcc', '#fff');
      p(-27, -10, 54, 35, '#398b8a', '#8dd5bd');
      b(-26, -6, 52, 4, cream);
      for (let x = -21; x < 25; x += 10) {
        b(x, 8, 5, 1, cream);
        b(x + 2, 6, 1, 5, cream);
      }
      b(-25, 19, 50, 4, '#28646b');
      break;
    case 'sofa':
      p(-29, -10, 58, 20, '#9c433a', '#f3a079');
      for (let i = -24; i < 24; i += 16) p(i, -4, 16, 12, '#de7152', '#ffad73');
      for (let i of [-29, 23]) p(i, -5, 6, 14, '#be533f', '#ffa77a');
      b(-21, -7, 8, 7, cream);
      b(13, -7, 8, 7, '#86bfab');
      break;
    case 'book':
      p(-20, -10, 40, 20, wood);
      for (let y of [-7, 1]) {
        b(-17, y, 34, 6, ink);
        for (let i = 0; i < 8; i++)
          b(
            -16 + i * 4,
            y + (i % 2),
            3,
            6 - (i % 2),
            ['#cf6050', '#77b5a4', cream, gold][(i + (y === 1 ? 2 : 0)) % 4],
          );
      }
      break;
    case 'table':
      p(-18, -8, 36, 18, wood);
      p(-19, -9, 38, 15, '#cb7840');
      b(-13, -6, 11, 8, '#6d3732');
      b(-12, -6, 10, 6, '#81c4b2');
      b(6, -5, 6, 6, cream);
      b(7, -4, 4, 3, ink);
      b(12, -3, 2, 2, cream);
      break;
    case 'chair':
      p(-7, -9, 14, 19, wood);
      p(-8, -4, 16, 11, '#d88947');
      break;
    case 'plant':
      p(-5, 2, 10, 8, '#bf5a39');
      p(-7, 0, 14, 5, '#e57d48');
      for (let [x, y] of [
        [-9, -6],
        [2, -6],
        [-4, -10],
        [-6, -3],
        [0, -4],
      ])
        p(x, y, 7, 8, '#428660', '#9bc950');
      break;
    case 'lamp':
      p(-5, 6, 10, 4, wood);
      b(-1, -2, 2, 10, ink);
      p(-6, -10, 12, 10, '#ffd45f', cream);
      b(-7, -3, 14, 3, cream);
      break;
    case 'wall':
      p(-10, -10, 20, 20, wood);
      b(-7, -7, 14, 11, '#e0a36a');
      b(-6, -6, 12, 2, cream);
      break;
  }
  c.restore();
}
const person = charSheet(),
  trees = Array.from(
    { length: 6 },
    (_, i) => tree(i % 2 ? 'pine' : 'oak', i + 23).img,
  ),
  flowers = Array.from({ length: 4 }, (_, i) => flower(i, 4)),
  houses = ROOFS.map((v) => house(v, true));
export function avatar(c, x, y, dir, frame = 0) {
  box(c, x - 7, y - 2, 14, 3, '#36263455');
  c.drawImage(person, 16 * frame, 32 * dir, 16, 32, x - 8, y - 30, 16, 32);
}
export function garden(c, roof) {
  let b = (...v) => box(c, ...v);
  b(0, 0, 320, 216, '#82b95c');
  for (let x = 0; x < 320; x += 2) {
    let y = 31 + Math.round(5 * Math.sin(x / 26));
    b(x, 0, 2, y + 9, '#f3d38c');
    b(x, 0, 2, y + 2, '#fff5bf');
    b(x, 0, 2, y, '#61ced0');
    b(x, 0, 2, y - 8, '#36a9bf');
    if (x % 14 === 0) b(x, y - 15, 7, 1, '#b4f1df');
  }
  for (let i = 0; i < 1900; i++) {
    let x = (i * 137) % 320,
      y = 48 + ((i * i * 13 + i * 37) % 169);
    b(x, y, 2, 1, i % 2 ? '#6daa53' : '#b5d572');
  }
  for (let y = 125; y < 216; y++) {
    let x = 160 + Math.round(10 * Math.sin((y - 125) / 28));
    b(x - 16 - (y % 3), y, 32 + (y % 5), 1, '#ebc47d');
    if (y % 4 === 0) b(x + (y % 17) - 10, y, 5, 1, '#d8a360');
  }
  for (let i = 0; i < 18; i++)
    if (i < 7 || i > 10) {
      let x = i * 18;
      b(x, 103, 18, 5, wood);
      panel(c, x, 99, 5, 15, wood);
    }
  for (let i = 0; i < 46; i++) {
    let x = (i * 71) % 320,
      y = 64 + ((i * 29) % 145);
    if (Math.abs(x - 160) > 32) c.drawImage(flowers[i % 4], x, y);
  }
  for (let [i, x, y] of [
    [0, 5, 12],
    [3, 64, 2],
    [4, 218, 13],
    [2, 268, 8],
    [5, 26, 48],
    [0, 65, 68],
    [2, 212, 65],
    [1, 260, 55],
    [2, 0, 123],
    [4, 251, 136],
    [3, 58, 151],
    [1, 222, 150],
  ])
    c.drawImage(trees[i], x, y);
  b(118, 120, 86, 12, '#385c4577');
  c.drawImage(houses[roof], 120, 42);
  avatar(c, 160, 156, 3);
  b(157, 110, 7, 2, cream);
  b(158, 112, 5, 2, cream);
  b(159, 114, 3, 2, cream);
}
export function room(c, floor, rug) {
  let b = (...v) => box(c, ...v),
    p = (...v) => panel(c, ...v);
  b(0, 0, 320, 216, '#263938');
  p(20, 7, 280, 206, wood);
  b(29, 13, 262, 29, '#f2c583');
  for (let x = 30; x < 290; x += 10) b(x, 14, 1, 27, '#d89d61');
  for (let x of [52, 143, 234]) {
    p(x, 14, 34, 24, wood);
    b(x + 3, 17, 28, 16, '#72cfd5');
    b(x + 3, 26, 28, 7, '#97c961');
    b(x + 5, 19, 6, 2, cream);
    b(x + 16, 16, 2, 18, wood);
    b(x + 2, 23, 30, 2, wood);
    p(x - 2, 34, 38, 5, wood);
  }
  b(29, 40, 262, 164, ink);
  for (let y = 0; y < 20; y++)
    for (let x = 0; x < 260; x += 20) {
      let n = (x / 20 + y * 3) % 4;
      b(30 + x, 42 + y * 8, 20, 8, floor ? '#804b39' : '#bc7647');
      b(
        30 + x,
        42 + y * 8,
        20,
        7,
        (floor
          ? ['#a5684d', '#a96b50', '#945c48', '#9f634b']
          : ['#e4a769', '#efb774', '#df9f60', '#ebb06f'])[n],
      );
      if ((x / 20 + y) % 3 === 0) b(30 + x, 42 + y * 8, 1, 7, wood);
      b(36 + x, 45 + y * 8, 7, 1, '#733b2920');
    }
  b(146, 202, 28, 14, '#ba7947');
  b(151, 196, 18, 6, '#4d8377');
  c.translate(30, 42);
  if (!rug) return;
  b(135, 34, 100, 78, '#84413b');
  b(137, 36, 96, 74, '#c05949');
  b(140, 39, 90, 68, '#f9c572');
  b(142, 41, 86, 64, '#b95045');
  for (let i = 145; i < 230; i += 8) {
    b(i, 43, 3, 3, cream);
    b(i, 100, 3, 3, cream);
  }
}
