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
    const same = [...$('toasts').children].find(e => e.textContent === msg);      // 同一句话已经在显示：重新计时，不再叠一条
    if (same) { clearTimeout(same._t); same._t = setTimeout(() => same.remove(), 2800); return; }
    const d = document.createElement('div'); d.className = 'toast glass'; d.textContent = msg; $('toasts').prepend(d);
    d._t = setTimeout(() => d.remove(), 2800); while ($('toasts').children.length > 3) $('toasts').lastChild.remove();
  }
  slot(k, n, sel) {
    const d = document.createElement('div'); d.className = 'slot' + (k === sel ? ' sel' : ''); d.dataset.k = k; d.title = ITEMS[k].n;
    const im = document.createElement('img'); im.src = this.icons[k] || ''; im.alt = ITEMS[k].n;
    const b = document.createElement('b'); b.textContent = ITEMS[k].tool ? '' : n | 0; d.append(im, b); return d;
  }
  // 一格：k 为空就是空格子；i 是在背包里的编号（拖动用）；num 是左上角的数字键
  slotEl(k, n, sel, i, num) {
    const d = k ? this.slot(k, n, sel) : document.createElement('div'); if (!k) d.className = 'slot empty';
    d.dataset.i = i; if (num != null) { const t = document.createElement('i'); t.textContent = num; d.append(t); }
    return d;
  }
  // 快捷栏：背包第 row 行的 10 格，最右边一个小按钮切换行（Tab）
  hud(inv, sel, slots, row) {
    const el = $('inv'); el.textContent = '';
    for (let c = 0; c < 10; c++) { const i = row * 10 + c, k = slots[i]; el.append(this.slotEl(k, k ? inv[k] : 0, sel, i, (c + 1) % 10)); }
    const r = document.createElement('div'); r.className = 'rowsw'; r.dataset.i = 'row'; r.title = '换一行（Tab）';
    for (let n = 0; n < 3; n++) { const dot = document.createElement('i'); if (n === row) dot.className = 'on'; r.append(dot); }
    el.append(r);
    const c = `${inv.coin | 0}`; if ($('coins').textContent !== c) $('coins').textContent = c;
  }
  // 格子拖动：按住一格拖到另一格就交换（拖到空格就是挪过去）；没拖动就算点了一下
  slotDrag(box, onSwap, onClick) {
    box.onpointerdown = e => {
      const from = e.target.closest('[data-i]'); if (!from || e.button) return;
      const fi = from.dataset.i; if (fi === 'row' || !from.querySelector('img')) { const up = () => { removeEventListener('pointerup', up); onClick(fi === 'row' ? 'row' : +fi); }; addEventListener('pointerup', up); return; }
      e.preventDefault();
      const x0 = e.clientX, y0 = e.clientY; let ghost = null, over = null;
      const at = ev => { const el = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-i]'); return el && el.dataset.i !== 'row' && (box.contains(el) || el.closest('#inv, .bag')) ? el : null; };
      const move = ev => {
        if (!ghost && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5) return;
        if (!ghost) { ghost = from.querySelector('img').cloneNode(); ghost.className = 'slotghost'; document.body.append(ghost); from.classList.add('lifted'); }
        ghost.style.left = ev.clientX + 'px'; ghost.style.top = ev.clientY + 'px';
        const o = at(ev); if (o !== over) { over?.classList.remove('drop'); over = o; over?.classList.add('drop'); }
      };
      const up = ev => {
        removeEventListener('pointermove', move); removeEventListener('pointerup', up);
        from.classList.remove('lifted'); over?.classList.remove('drop');
        if (!ghost) return onClick(+fi);
        ghost.remove(); const to = at(ev); if (to) onSwap(+fi, +to.dataset.i);
      };
      addEventListener('pointermove', move); addEventListener('pointerup', up);
    };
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
  // onClose：这个弹窗关掉（或被别的弹窗换掉）时调用
  openModal(title, body, actions, onClose) {
    this.closeBuild(); const prev = this._onClose; this._onClose = onClose; prev?.();
    $('mT').textContent = title; const mb = $('mB'); mb.textContent = ''; if (typeof body === 'string') mb.innerHTML = body; else mb.append(body);
    const ma = $('mA'); ma.textContent = '';
    for (const a of actions) { const b = document.createElement('button'); b.textContent = a.label; if (a.pri) b.className = 'pri'; if (a.dis) b.disabled = true; b.onclick = e => a.fn(e); ma.append(b); }
    $('modal').classList.add('on'); this.modalOpen = true; setTimeout(() => ma.lastChild && ma.lastChild.focus({ preventScroll: true }), 30);
    this.decorate?.('modal', title);       // 游戏面板（背包、制作……）顶上加一排分页
  }
  closeModal() { $('modal').classList.remove('on'); this.modalOpen = $('panel').classList.contains('on'); const f = this._onClose; this._onClose = null; f?.(); }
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
    this.decorate?.('panel', '建造');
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
