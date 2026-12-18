// 界面：物品栏、提示、时钟、弹窗、建造菜单、头顶气泡、触屏摇杆
import './features/base/data.js';   // 先把基础内容登记进注册表
export { ITEMS } from './core/registry.js';
import { ITEMS } from './core/registry.js';
const $ = id => document.getElementById(id);

export class UI {
  constructor() {
    this.touch = matchMedia('(pointer: coarse)').matches; if (this.touch) document.body.classList.add('touch');
    this.joy = { x: 0, y: 0 }; this.modalOpen = false; this.icons = {};
    this.bub = $('bubbles'); this.bubEls = new Map();
    this._joystick(); this.fit(); addEventListener('resize', () => this.fit());
    $('panel').onclick = e => { if (e.target.id === 'panel') this.closeBuild(); };
    $('modal').onclick = e => { if (e.target.id === 'modal') this.closeModal(); };
    $('bClose').onclick = () => this.closeBuild();
  }
  loaded() { $('loading').classList.add('done'); this._voy?.stop(); }
  status(t) { $('loadmsg').textContent = t; }
  // 画小岛时的进度：一条小帆船从左往右开向小岛，下面轮着冒些俏皮话。p：0~1
  progress(p) { (this._voy ||= voyage($('loading'), $('loadmsg'))).set(p); }
  toast(msg) {
    const d = document.createElement('div'); d.className = 'toast glass'; d.textContent = msg; $('toasts').prepend(d);
    setTimeout(() => d.remove(), 2800); while ($('toasts').children.length > 3) $('toasts').lastChild.remove();
  }
  slot(k, n, sel) {
    const d = document.createElement('div'); d.className = 'slot' + (k === sel ? ' sel' : ''); d.dataset.k = k; d.title = ITEMS[k].n;
    const im = document.createElement('img'); im.src = this.icons[k] || ''; im.alt = ITEMS[k].n;
    const b = document.createElement('b'); b.textContent = ITEMS[k].tool ? '' : n | 0; d.append(im, b); return d;
  }
  // 物品栏：永远一行 12 格，放不下的在背包里；工具和别的东西一样放在里面，前 10 格对应数字键 1–9、0
  hud(inv, sel) {
    const N = 12, order = Object.keys(ITEMS).filter(k => k !== 'coin' && inv[k] > 0), el = $('inv'); el.textContent = '';
    const shown = order.length > N ? order.slice(0, N - 1) : order; this.shown = shown;
    shown.forEach((k, i) => { const d = this.slot(k, inv[k], sel); if (i < 10) { const n = document.createElement('i'); n.textContent = (i + 1) % 10; d.append(n); } el.append(d); });
    const c = `${inv.coin | 0}`; if ($('coins').textContent !== c) $('coins').textContent = c;
    if (order.length > N) { const d = document.createElement('div'); d.className = 'slot more'; d.dataset.more = '1'; d.title = '背包（I）'; d.textContent = '+' + (order.length - shown.length); el.append(d); }
    for (let i = el.children.length; i < N; i++) { const d = document.createElement('div'); d.className = 'slot empty'; el.append(d); }
  }
  fit() {     // 界面像素大小固定，只有窗口放不下快捷栏时才整体缩小
    const auto = Math.min(1, (innerWidth - 16) / 652, (innerHeight - 8) / 420), hs = this.uiSize ? Math.min(this.uiSize, (innerWidth - 16) / 652) : auto;
    document.documentElement.style.setProperty('--hs', hs.toFixed(3));
  }
  // onObj：能做的事，按键提示画在物体头上（见 render 的 keycap），底部就不再写字；触屏还是靠右下角的按钮
  hint(t, onObj) {
    const h = $('hint'), s = !t || (onObj && !this.touch) ? '' : this.touch ? t : `E · ${t}`;
    if (h.textContent !== s) h.textContent = s;
    const a = $('act'), l = t ? t.replace(/（.*$/, '').slice(0, 5) : '互动'; if (a.textContent !== l) a.textContent = l;
  }
  clock(min, where, rain) {
    const h = Math.floor(min / 60), m = Math.floor(min % 60) - Math.floor(min % 60) % 10;
    const s = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`; if ($('clock').textContent !== s) $('clock').textContent = s;
    const icon = rain ? '雨' : h >= 6 && h < 18 ? '晴' : '夜', w = `${where} · ${icon}`;
    if ($('where').textContent !== w) $('where').textContent = w;
  }
  openModal(title, body, actions) {
    this.closeBuild();
    $('mT').textContent = title; const mb = $('mB'); mb.textContent = ''; if (typeof body === 'string') mb.innerHTML = body; else mb.append(body);
    const ma = $('mA'); ma.textContent = '';
    for (const a of actions) { const b = document.createElement('button'); b.textContent = a.label; if (a.pri) b.className = 'pri'; if (a.dis) b.disabled = true; b.onclick = e => a.fn(e); ma.append(b); }
    $('modal').classList.add('on'); this.modalOpen = true; setTimeout(() => ma.lastChild && ma.lastChild.focus({ preventScroll: true }), 30);
  }
  closeModal() { $('modal').classList.remove('on'); this.modalOpen = $('panel').classList.contains('on'); }
  openBuild(list, afford, fmt, onPick, onDemo) {
    this.closeModal();
    const c = $('cards'); c.textContent = '';
    for (const [k, d] of list) {
      const b = document.createElement('button'); b.className = 'card' + (afford(d.cost) ? '' : ' no');
      b.innerHTML = '<b></b><small class="cost"></small><small></small>'; b.children[0].textContent = d.n; b.children[1].textContent = fmt(d.cost); b.children[2].textContent = d.d;
      b.onclick = () => onPick(k); c.append(b);
    }
    $('bDemo').onclick = onDemo;
    $('panel').classList.add('on'); this.modalOpen = true;
  }
  closeBuild() { $('panel').classList.remove('on'); this.modalOpen = $('modal').classList.contains('on'); }
  buildBar(text) { $('buildbar').classList.toggle('on', !!text); if (text) $('bbText').textContent = text; }
  fade(mid) { const f = $('fade'); f.classList.add('on'); setTimeout(() => { mid(); setTimeout(() => f.classList.remove('on'), 350); }, 700); }
  bubbles(list) {
    const seen = new Set();
    for (const b of list) {
      seen.add(b.key); let el = this.bubEls.get(b.key);
      if (!el) { el = document.createElement('div'); this.bub.append(el); this.bubEls.set(b.key, el); }
      if (el.className !== b.kind) el.className = b.kind; if (el.textContent !== b.text) el.textContent = b.text;
      el.style.transform = `translate(${Math.round(b.x)}px,${Math.round(b.y)}px) translate(-50%,-100%)`;
    }
    for (const [k, el] of this.bubEls) if (!seen.has(k)) { el.remove(); this.bubEls.delete(k); }
  }
  _joystick() {
    const j = $('joy'), k = $('knob'); let id = null;
    const mv = e => { const r = j.getBoundingClientRect(); let dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2; const d = Math.hypot(dx, dy), m = 45; if (d > m) { dx *= m / d; dy *= m / d; } this.joy.x = dx / m; this.joy.y = dy / m; k.style.transform = `translate(${dx}px,${dy}px)`; };
    j.addEventListener('pointerdown', e => { id = e.pointerId; j.setPointerCapture(id); mv(e); e.stopPropagation(); });
    j.addEventListener('pointermove', e => { if (e.pointerId === id) mv(e); });
    const end = () => { id = null; this.joy.x = this.joy.y = 0; k.style.transform = ''; };
    j.addEventListener('pointerup', end); j.addEventListener('pointercancel', end);
  }
}

// ------------------------------------------------------------ 加载进度：小帆船开向小岛
const QUIPS = ['正在往沙滩上撒沙子', '正在给椰子树浇水', '正在教螃蟹横着走', '正在把石头摆整齐', '正在叫醒海鸥', '正在给海浪刷上蓝色',
  '正在把云朵晾干', '正在数贝壳', '正在把沉船推到礁石上', '正在给花朵上色', '正在吹散乌云', '正在把小鱼放回池塘'];
export function voyage(host, msg) {
  const cv = document.createElement('canvas'), W = 120, H = 26; cv.width = W; cv.height = H; cv.className = 'voyage';
  host.insertBefore(cv, msg);
  const g = cv.getContext('2d'), r = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
  let want = 0, shown = 0, raf = 0, qi = Math.floor(Math.random() * QUIPS.length), qT = 0, last = performance.now();
  const order = QUIPS.map((_, i) => (qi + i * 5) % QUIPS.length);
  const draw = now => {
    const dt = Math.min(.1, (now - last) / 1000), t = now / 1000; last = now;
    shown += (want - shown) * Math.min(1, dt * 6);
    r(0, 0, W, 8, '#a2daf2'); r(0, 8, W, 8, '#d6f0f8');             // 一小块天
    for (let x = 0; x < W; x++) {                                  // 一条海：上浅下深，浪尖一闪一闪
      const y0 = 15 + Math.round(Math.sin(x * .35 + t * 3) * .6);
      r(x, y0, 1, 2, '#74c8df'); r(x, y0 + 2, 1, 3, '#4fb0d2'); r(x, y0 + 5, 1, H - y0 - 5, '#3b96c1');
      if ((x * 7 + Math.floor(t * 4)) % 23 === 0) r(x, y0 + 3, 2, 1, '#d4f2f8');
    }
    const ix = W - 17;                                              // 终点的小岛：沙滩、草、一棵椰子树
    r(ix - 2, 14, 19, 3, '#ecd59d'); r(ix, 12, 15, 3, '#5fae4a'); r(ix + 2, 11, 11, 1, '#7cc75c');
    r(ix + 8, 4, 1, 8, '#7a4a24'); for (const [dx, dy] of [[-3, 0], [-2, -1], [1, -1], [2, 0], [3, 1], [-4, 1], [0, -1], [-1, -1]]) r(ix + 8 + dx, 4 + dy, 1, 1, '#2f7a2e');
    r(ix + 3, 9, 3, 3, '#f4ead8'); r(ix + 2, 8, 5, 1, '#c8503a');   // 小房子
    const k = Math.max(0, Math.min(1, shown)), bx = 4 + k * (ix - 16), by = 15 + Math.sin(t * 4) * .8;
    for (let i = 1; i < 14 && bx - i * 2 > 0; i++) if ((i + Math.floor(t * 8)) % 3) r(bx - i * 2 - 1, by + 1 + (i % 2), 1, 1, '#ffffff');   // 船尾的浪花
    r(bx - 6, by - 1, 12, 2, '#7a4a24'); r(bx - 5, by + 1, 10, 1, '#5a3418'); r(bx - 6, by - 1, 12, 1, '#a06a38');   // 船身
    r(bx, by - 11, 1, 10, '#5a3418');                              // 桅杆
    for (let j = 0; j < 8; j++) r(bx + 1, by - 10 + j, 1 + Math.floor(j * .6), 1, j > 5 ? '#dfe8ee' : '#ffffff');   // 帆
    r(bx + 1, by - 12, 3, 1, Math.floor(t * 6) % 2 ? '#d8502a' : '#e86a3a');   // 小旗子在飘
    const gx = (t * 14) % (W + 20) - 10, gy = 4 + Math.sin(t * 2) * 1.5, up = Math.floor(t * 6) % 2;   // 一只海鸥飞过去
    r(gx, gy, 2, 1, '#ffffff'); r(gx - 2, gy - up, 2, 1, '#5a6670'); r(gx + 2, gy - up, 2, 1, '#5a6670');
    qT += dt; if (qT > 1.3) { qT = 0; qi++; }
    const dots = '.'.repeat(1 + Math.floor(t * 3) % 3);
    msg.textContent = `${QUIPS[order[qi % order.length]]}${dots}  ${Math.round(k * 100)}%`;
    raf = requestAnimationFrame(draw);
  };
  raf = requestAnimationFrame(draw);
  return { set(p) { want = p; }, stop() { cancelAnimationFrame(raf); setTimeout(() => cv.remove(), 700); } };
}
