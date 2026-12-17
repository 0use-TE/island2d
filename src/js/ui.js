// 界面：物品栏、提示、时钟、弹窗、建造菜单、头顶气泡、触屏摇杆
export const ITEMS = {
  coin: { n: '贝壳币' },
  axe: { n: '斧头', tool: 1 }, pick: { n: '镐', tool: 1 }, hoe: { n: '锄头', tool: 1 }, can: { n: '水壶', tool: 1 }, sickle: { n: '镰刀', tool: 1 }, shovel: { n: '铲子', tool: 1 },
  wood: { n: '木材' }, stone: { n: '石头' },
  radishseed: { n: '萝卜种子' }, berryseed: { n: '草莓种子' }, pumpkinseed: { n: '南瓜种子' }, carrotseed: { n: '胡萝卜种子' }, tomatoseed: { n: '番茄种子' }, cornseed: { n: '玉米种子' }, sapling: { n: '果树苗' },
  radish: { n: '萝卜', p: 45 }, berry: { n: '草莓', p: 30 }, pumpkin: { n: '南瓜', p: 160 }, carrot: { n: '胡萝卜', p: 70 }, tomato: { n: '番茄', p: 32 }, corn: { n: '玉米', p: 230 },
  apple: { n: '苹果', p: 25 }, coconut: { n: '椰子', p: 40 }, flower: { n: '野花', p: 12 }, shell: { n: '贝壳', p: 18 },
  fish: { n: '小鱼', p: 45 }, bigfish: { n: '大鱼', p: 140 }, gem: { n: '宝石', p: 300 }, fossil: { n: '化石', p: 380 }, relic: { n: '古董', p: 600 },
  grilledfish: { n: '烤鱼', p: 95 }, veggiesoup: { n: '蔬菜汤', p: 260 }, jam: { n: '草莓酱', p: 170 }, pie: { n: '南瓜派', p: 330 }, roastcorn: { n: '烤玉米', p: 300 }, cocodrink: { n: '椰汁', p: 120 },
};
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
  loaded() { $('loading').classList.add('done'); }
  status(t) { $('loadmsg').textContent = t; }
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
  hint(t) {
    const h = $('hint'), s = t ? (this.touch ? t : `E · ${t}`) : '';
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
