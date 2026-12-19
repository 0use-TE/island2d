// Studio · 动画：一样一样地看素材和动作。画面全部直接调用游戏自己的绘制代码（art.js、render.js），
// 所以这里看到的就是游戏里的样子；改了游戏代码，刷新这页就能看到新效果。
// 放在 /js/ 下而不是 studio-*.js：服务器只放行固定几个 studio 文件名，加新文件要重启服务器。
import * as A from './art.js';
import { charSheet } from './farmer.js';
import { Renderer, SWING } from './render.js';
import { ITEMS } from './ui.js';

// 每样工具：图标 id、动作时长和砍中时刻（和 actions.js 里 act(dur, tool, fn, at) 一致）
export const BENCH = {
  斧头: { id: 'axe', tool: 'axe', verb: '砍树', dur: .42, at: .55 },
};
// 候选图标：一个字符一个像素，画完自动加一圈深色描边（和游戏里的 outline 一样）
const IC_PAL = { W: '#ffffff', L: '#dfe6ea', M: '#a8b2ba', D: '#6c7680', K: '#454c56', a: '#d8a868', b: '#a06a3a', c: '#6a4022', g: '#4a2a18', r: '#8a5a32' };
export const ICON_DRAFTS = {
  axe: [
    ['候选 A · 竖放', '像斧头剪影：刃朝左、刃口外凸，柄顶露出一截，握把缠皮条', [
      '................', '.........ab.....', '....WL...ab.....', '...WLMM.DKKD....', '..WLMMMDDLKKD...', '..WLMMDDDKKKD...', '..WLMDDDDKKD....', '...WLDD..ab.....',
      '....WD...ab.....', '.........ab.....', '.........ab.....', '.........rg.....', '.........gg.....', '.........rg.....', '.........gg.....', '................']],
    ['候选 B · 斜放', '和镐、镰刀一样斜着放：刃朝左上、刃口和柄平行，柄三格粗', [
      '................', '......WW........', '.....WLLL.......', '....WLMMLD..abc.', '...WLMMMDLKabc..', '..WLMMMDDKKKD...', '..WLMDDDKKKD....', '...WLDD.abc.....',
      '....WD.abc......', '......abc.......', '.....abc........', '....rgg.........', '...ggg..........', '..rgg...........', '.ggg............', '................']],
  ],
};
function draft(rows) {
  const p = new A.P(16, 16); p.map(rows, 0, 0, IC_PAL); p.outline(A.PAL.ol); return p.canvas();
}
const DIRS = [['正面', 0], ['左侧', 1], ['右侧', 2], ['背面', 3]];
const HELD = [['上', 'up'], ['右', 'right'], ['下', 'down'], ['左', 'left']];
const CSS = `
.ab h1{font-size:24px}.ab .sub{color:#687d79;margin:4px 0 18px}
.ab-sec{background:#fff;border:1px solid #dee6e3;border-radius:14px;padding:16px 18px;margin-bottom:16px}
.ab-sec h2{font-size:17px;margin-bottom:4px}.ab-sec>p{font-size:13px}
.ab-row{display:flex;flex-wrap:wrap;gap:18px;align-items:flex-end;margin-top:12px}
.ab-cell{display:flex;flex-direction:column;align-items:center;gap:6px;font-size:12px;color:#687d79}
.ab-slot{background:#f3e6c8;border:2px solid #b88b56;border-radius:6px;display:grid;place-items:center}
.ab-bar{display:flex;gap:4px;background:#5a3c26;padding:5px;border-radius:8px}
.ab-check{background:repeating-conic-gradient(#eef2f0 0 25%,#fff 0 50%) 0 0/12px 12px;border:1px solid #dee6e3;border-radius:6px}
.ab-ctl{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:12px}
.ab-ctl button.on{background:#dff3eb;border-color:#98cfbd;color:#08765c;font-weight:650}
.ab-ctl input[type=range]{flex:1;min-width:200px}
.ab-time{font:13px monospace;color:#49625c;min-width:190px}
.ab-grid{display:grid;grid-template-columns:auto repeat(5,1fr);gap:8px 10px;align-items:center;margin-top:12px;font-size:13px}
.ab-grid canvas{width:100% !important;height:auto !important}
.ab-grid b{font-size:13px}.ab-grid small{display:block}
.ab table{border-collapse:collapse;font-size:13px;margin-top:10px}.ab td,.ab th{border:1px solid #dee6e3;padding:5px 10px;text-align:left}
`;
let styled = false;
const cv = (w, h, z) => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.style.width = w * z + 'px'; c.style.height = h * z + 'px'; return c; };
const cell = (el, label) => { const d = document.createElement('div'); d.className = 'ab-cell'; d.append(el, label); return d; };

// 一格小草地，人站中间（和游戏一样的坐标：人物精灵画在 (X-2, Y-6)，20×34）
const PW = 60, PH = 62, X = 20, Y = 22;
function grass(g) {
  g.fillStyle = '#8fcf6a'; g.fillRect(0, 0, PW, PH);
  g.fillStyle = '#7cbf5c'; for (let i = 0; i < 40; i++) g.fillRect((i * 37 + i * i * 7) % PW, (i * i * 13 + i * 5) % PH, 2, 1);
  g.fillStyle = '#a8de7e'; for (let i = 0; i < 30; i++) g.fillRect((i * 53 + i * i * 3) % PW, (i * i * 17 + i * 11) % PH, 1, 1);
  g.fillStyle = 'rgba(30,60,30,.25)'; g.fillRect(X + 1, Y + 25, 14, 3); g.fillRect(X + 3, Y + 24, 10, 5);
}

// 动作里的几个关键帧（和 render.js swing() 里的判断一致），u 是 0～1 的进度
function phases(at) {
  return [['举起', 0, at * .3], ['举过头顶', at * .3, at * .8], ['挥到一半', at * .8, at], ['砍中', at, at + .25], ['收回', at + .25, 1]];
}

export function showBench(host, page) {
  if (!styled) { styled = true; const s = document.createElement('style'); s.textContent = CSS; document.head.append(s); }
  const B = BENCH[page] || Object.values(BENCH)[0], item = ITEMS[B.id];
  const tools = A.toolArt(), held = tools[B.tool], S = SWING[B.tool];
  const sheet = charSheet({ ...A.LOOK_DEF });
  const fake = { b: null, art: { tools } };   // 借 Renderer 的 swing() 来画：它只用到 this.b 和 this.art.tools
  const draw = (g, d, t) => {
    grass(g);
    if (t < B.dur) { fake.b = g; Renderer.prototype.swing.call(fake, sheet, X, Y, d, { tool: B.tool, t, dur: B.dur, at: B.at }); }
    else g.drawImage(sheet, 0, d * 34, 20, 34, X - 2, Y - 6, 20, 34);   // 两下之间站着
  };

  const root = document.createElement('div'); root.className = 'ab'; host.replaceChildren(root); host.scrollTop = 0;
  const hitMs = Math.round(B.dur * B.at * 1000);
  root.innerHTML = `<div class="bar"><h1>${page}</h1></div><p class="sub">现在游戏里的样子 · 物品 id <code>${B.id}</code> · 画法在 <code>art.js</code> 的 <code>toolIcon</code> / <code>toolArt</code>，动作在 <code>render.js</code> 的 <code>swing()</code></p>
  <div class="ab-sec" id="ab-icon"><h2>背包图标</h2><p>16×16 像素。左边是游戏里实际大小，右边放大看像素。</p><div class="ab-row"></div></div>
  <div class="ab-sec" id="ab-drafts" hidden><h2>新图标候选</h2><p>和现在的放在一起比。下面一排是放进快捷栏的样子，旁边是其他工具和材料，看风格搭不搭。</p><div id="ab-dlist"></div></div>
  <div class="ab-sec" id="ab-held"><h2>拿在手里的样子</h2><p>走路、其他动作时手上拿的四个方向（挥砍时用的是「上」那张，旋转着画）。</p><div class="ab-row"></div></div>
  <div class="ab-sec" id="ab-anim"><h2>${B.verb}动画</h2><p>一下 ${B.dur * 1000} 毫秒，第 ${hitMs} 毫秒砍中（树掉血、出声音）。两下之间站 0.3 秒，模拟连着砍。</p>
    <div class="ab-row" id="ab-panes"></div>
    <div class="ab-ctl"><button id="ab-play">❚❚ 暂停</button><button data-sp="1" class="on">1×</button><button data-sp=".5">½×</button><button data-sp=".25">¼×</button><button data-sp=".1">1/10×</button>
      <button id="ab-prev">‹ 上一帧</button><button id="ab-next">下一帧 ›</button><input type="range" id="ab-t" min="0" max="${B.dur + .3}" step="${1 / 60}" value="0"><span class="ab-time" id="ab-now"></span></div></div>
  <div class="ab-sec"><h2>关键帧</h2><p>动作由五张关键帧拼成，每张停一段时间（像素游戏的做法，不是平滑转动）。下面是每张在四个方向的样子。</p><div class="ab-grid" id="ab-keys"></div>
    <table><tr><th>关键帧</th><th>时间（毫秒）</th><th>斧头角度</th><th>手举多高</th></tr>${phases(B.at).map(([n, a, b], i) => `<tr><td>${n}</td><td>${Math.round(a * B.dur * 1000)}–${Math.round(b * B.dur * 1000)}</td><td>${[S.raise, S.back, S.mid, S.hit, S.end][i]}°</td><td>${[.6, 1, .2, 0, 0][i]}</td></tr>`).join('')}</table>
    <p class="muted">角度：0° 是斧头竖直朝上，正数往身前倒，负数往背后倒。背面方向最多画到 25°。</p></div>`;

  // 图标
  const icon = A.icon(B.id), iconRow = root.querySelector('#ab-icon .ab-row');
  for (const z of [1, 2, 4, 8]) {
    const c = cv(16, 16, z); c.getContext('2d').drawImage(icon, 0, 0);
    const slot = document.createElement('div'); slot.className = z === 1 ? 'ab-slot' : 'ab-check'; slot.style.padding = Math.max(4, z) + 'px'; slot.append(c);
    iconRow.append(cell(slot, z === 1 ? '实际大小' : z + '×'));
  }
  // 候选
  const drafts = ICON_DRAFTS[B.id];
  if (drafts) {
    root.querySelector('#ab-drafts').hidden = false; root.querySelector('#ab-icon').hidden = true;   // 「现在」那一行已经包含了
    const list = root.querySelector('#ab-dlist');
    const others = ['pick', 'sickle', 'wood', 'stone', 'fiber'].filter(k => ITEMS[k]).map(k => A.icon(k));
    for (const [name, note, rows] of [['现在', '游戏里正在用的', null], ...drafts]) {
      const im = rows ? draft(rows) : icon, box = document.createElement('div');
      box.innerHTML = `<h3 style="margin:14px 0 2px">${name}</h3><p class="muted" style="margin:0">${note}</p>`;
      const row = document.createElement('div'); row.className = 'ab-row';
      for (const z of [1, 4, 8]) {
        const c = cv(16, 16, z); c.getContext('2d').drawImage(im, 0, 0);
        const w = document.createElement('div'); w.className = z === 1 ? 'ab-slot' : 'ab-check'; w.style.padding = Math.max(4, z) + 'px'; w.append(c);
        row.append(cell(w, z === 1 ? '实际大小' : z + '×'));
      }
      const bar = document.createElement('div'); bar.className = 'ab-bar';
      for (const ic of [im, ...others]) { const c = cv(16, 16, 3); c.getContext('2d').drawImage(ic, 0, 0); const s = document.createElement('div'); s.className = 'ab-slot'; s.style.padding = '6px'; s.append(c); bar.append(s); }
      row.append(cell(bar, '快捷栏（3×）'));
      box.append(row); list.append(box);
    }
  }
  // 手持
  const heldRow = root.querySelector('#ab-held .ab-row');
  for (const [n, k] of HELD) {
    const im = held[k], c = cv(im.width, im.height, 6); c.getContext('2d').drawImage(im, 0, 0);
    const box = document.createElement('div'); box.className = 'ab-check'; box.style.padding = '6px'; box.append(c);
    heldRow.append(cell(box, n + `（${im.width}×${im.height}）`));
  }
  // 关键帧表
  const keys = root.querySelector('#ab-keys'), ph = phases(B.at);
  keys.append(document.createElement('span'));
  for (const [n, a, b] of ph) { const h = document.createElement('div'); h.innerHTML = `<b>${n}</b><small>${Math.round(a * B.dur * 1000)}–${Math.round(b * B.dur * 1000)} ms</small>`; keys.append(h); }
  for (const [n, d] of DIRS) {
    const l = document.createElement('b'); l.textContent = n; keys.append(l);
    for (const [, a, b] of ph) { const c = cv(PW, PH, 2); draw(c.getContext('2d'), d, (a + (b - a) * .5) * B.dur); keys.append(c); }
  }

  // 播放
  const panes = DIRS.map(([n, d]) => { const c = cv(PW, PH, 3); root.querySelector('#ab-panes').append(cell(c, n)); return [c.getContext('2d'), d]; });
  const loop = B.dur + .3, slider = root.querySelector('#ab-t'), now = root.querySelector('#ab-now'), play = root.querySelector('#ab-play');
  let t = 0, speed = 1, running = true, last = performance.now();
  const name = t => t >= B.dur ? '站着' : ph.find(([, a, b]) => t / B.dur >= a && t / B.dur < b)?.[0] || '收回';
  const show = () => { for (const [g, d] of panes) draw(g, d, t); slider.value = t; now.textContent = `${Math.round(t * 1000)} ms · ${name(t)}`; };
  const setRun = r => { running = r; play.textContent = r ? '❚❚ 暂停' : '▷ 播放'; last = performance.now(); };
  play.onclick = () => setRun(!running);
  root.querySelectorAll('[data-sp]').forEach(b => b.onclick = () => { speed = +b.dataset.sp; root.querySelectorAll('[data-sp]').forEach(x => x.classList.toggle('on', x === b)); setRun(true); });
  root.querySelector('#ab-prev').onclick = () => { setRun(false); t = (t - 1 / 60 + loop) % loop; show(); };
  root.querySelector('#ab-next').onclick = () => { setRun(false); t = (t + 1 / 60) % loop; show(); };
  slider.oninput = () => { setRun(false); t = +slider.value; show(); };
  const tick = ms => {
    if (!root.isConnected) return;   // 离开这页就停
    if (running) { t = (t + (ms - last) / 1000 * speed) % loop; show(); }
    last = ms; requestAnimationFrame(tick);
  };
  show(); requestAnimationFrame(tick);
}
