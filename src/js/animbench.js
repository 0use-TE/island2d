// Studio · 动画 → 工具：所有工具放在一页，顶上切换；每样看图标、手持图和使用动作。画面全部直接调用游戏自己的绘制代码（art.js、render.js），
// 所以这里看到的就是游戏里的样子；改了游戏代码，刷新这页就能看到新效果。
// 放在 /js/ 下而不是 studio-*.js：服务器只放行固定几个 studio 文件名，加新文件要重启服务器。
import * as A from './art.js';
import { charSheet } from './farmer.js';
import { Renderer, SWING, keysFor } from './render.js';
import { ITEMS } from './ui.js';

// 每样工具：动作时长和砍中时刻（和 actions.js 里 act(dur, tool, fn, at) 一致）。顺序就是页面顶上切换栏的顺序。
export const TOOLS = [
  { id: 'axe', name: '斧头', verb: '砍树', dur: .42, at: .55 },
  { id: 'pick', name: '镐', verb: '挖矿', dur: .42, at: .55 },
  { id: 'sickle', name: '镰刀', verb: '割草、收割', dur: .42, at: .55 },
  { id: 'hoe', name: '锄头', verb: '锄地', dur: .42, at: .6 },
  { id: 'shovel', name: '铲子', verb: '挖', dur: .5, at: .6 },
  { id: 'can', name: '水壶', verb: '浇水', dur: .55, at: .5 },
  { id: 'rod', name: '鱼竿', verb: '抛竿', dur: .5, at: .85 },
];
// 候选图标：一个字符一个像素，画完自动加一圈深色描边（和游戏里的 outline 一样）
const IC_PAL = { W: '#ffffff', L: '#dfe6ea', M: '#a8b2ba', D: '#6c7680', K: '#454c56', a: '#d8a868', b: '#a06a3a', c: '#6a4022', g: '#4a2a18', r: '#8a5a32' };
export const ICON_DRAFTS = {
  // 比稿：id: [['名字', '说明', [16 行字符串], { own: true }], ...]。定稿后写进 art.js，这里清掉
  hoe: [
    ['锄头 A · 短方刃', '刀片短两格，方方正正', [
      '................', '................', '............OO..', '...........kack.', '..........kEDMLk', '.........kEDMMLk', '........OhkkMMLk', '.......OabOkMMLk',
      '......OabO.kWWWk', '.....OhbO...kkk.', '....OabO........', '...OgcO.........', '..OrgO..........', '.OgcO...........', 'OrgO............', '.OO.............'], { own: true }],
    ['锄头 B · 长刃', '刀片长一格', [
      '................', '................', '............OO..', '...........kack.', '..........kEDMLk', '.........kEDMMLk', '........OhkkMMLk', '.......OabOkMMLk',
      '......OabO.kMMLk', '.....OhbO..kMMLk', '....OabO...kMMLk', '...OgcO....kWWWk', '..OrgO......kkk.', '.OgcO...........', 'OrgO............', '.OO.............'], { own: true }],
    ['锄头 C · 宽刃往回勾', '最下面两行往柄那边多伸一格，像真锄头的角度', [
      '................', '................', '............OO..', '...........kack.', '..........kEDMLk', '.........kEDMMLk', '........OhkkMMLk', '.......OabOkMMLk',
      '......OabO.kMMLk', '.....OhbO.kDMMLk', '....OabO..kWWWWk', '...OgcO....kkkk.', '..OrgO..........', '.OgcO...........', 'OrgO............', '.OO.............'], { own: true }],
    ['锄头 D · 上窄下宽', '上面两格宽，越往下越宽，刃口四格', [
      '................', '................', '............OO..', '...........kacO.', '..........kEMLk.', '.........kEDMLk.', '........OhkkMMLk', '.......OabOkMMLk',
      '......OabOkDMMLk', '.....OhbO.kMMMLk', '....OabO..kWWWWk', '...OgcO....kkkk.', '..OrgO..........', '.OgcO...........', 'OrgO............', '.OO.............'], { own: true }],
    ['锄头 E · 刃口两道亮', '刃口多一行亮边，看着更锋利', [
      '................', '................', '............OO..', '...........kack.', '..........kEDMLk', '.........kEDMMLk', '........OhkkMMLk', '.......OabOkMMLk',
      '......OabO.kMMLk', '.....OhbO..kLLLk', '....OabO...kWWWk', '...OgcO.....kkk.', '..OrgO..........', '.OgcO...........', 'OrgO............', '.OO.............'], { own: true }],
    ['锄头 F · 不露木头', '和现在一样，只是柄头不露出来', [
      '................', '................', '................', '...........kkkk.', '..........kEDMLk', '.........kEDMMLk', '........OhkkMMLk', '.......OabOkMMLk',
      '......OabO.kMMLk', '.....OhbO..kMMLk', '....OabO...kWWWk', '...OgcO.....kkk.', '..OrgO..........', '.OgcO...........', 'OrgO............', '.OO.............'], { own: true }],
  ],
  can: [
    ['水壶 1 · 铁皮', '侧面看：直筒壶身、腰上一道箍，把手从壶顶往后拱再接回壶身（中间空心），壶嘴从右下斜着往上，头上一块莲蓬', [
      '................', '................', '..kkkkk.........', '.kLLLLLk........', 'kM....Mkk.......', 'kM...kLLEkk...k.', 'kM.kLLLLLLEk.kLk', 'kM.kLWMMMEDkkLWk',
      'kM.kLWMMMEDkkLWk', 'kM.kMLEEEDDkkLMk', '.kEELWMMMEDkLEk.', '..kkLWMMMEDLEk..', '...kLWMMMEDMk...', '...kLWMMMEDk....', '...kEEEEEEDk....', '....kkkkkkk.....'], { own: true }],
    ['水壶 2 · 蓝漆', '和 1 一样，刷蓝漆，一看就和水有关', [
      '................', '................', '..kkkkk.........', '.kxxxxxk........', 'kw....wkk.......', 'kw...kxxvkk...k.', 'kw.kxxxxxxvk.kxk', 'kw.kxywwwvukkxyk',
      'kw.kxywwwvukkxyk', 'kw.kwxvvvuukkxwk', '.kvvxywwwvukxvk.', '..kkxywwwvuxvk..', '...kxywwwvuwk...', '...kxywwwvuk....', '...kvvvvvvuk....', '....kkkkkkk.....'], { own: true }],
    ['水壶 3 · 绿漆', '和 1 一样，刷绿漆，像园艺用的', [
      '................', '................', '..kkkkk.........', '.ktttttk........', 'ks....skk.......', 'ks...kttqkk...k.', 'ks.kttttttqk.ktk', 'ks.ktzsssqpkktzk',
      'ks.ktzsssqpkktzk', 'ks.kstqqqppkktsk', '.kqqtzsssqpktqk.', '..kktzsssqptqk..', '...ktzsssqpsk...', '...ktzsssqpk....', '...kqqqqqqpk....', '....kkkkkkk.....'], { own: true }],
    ['水壶 4 · 铜圆肚', '壶身收圆，铜色', [
      '................', '................', '..kkkkk.........', '.kjjjjjk........', 'ki....ikk.......', 'ki...kjjfk....k.', 'ki..kjjjjfk..kjk', 'ki.kjJiiifekkjJk',
      'ki.kjJiiifekkjJk', 'ki.kjJiiifekkjik', '.kffjJiiifekjfk.', '..kkjJiiifejfk..', '...kjjiiifeik...', '...kjjiiifek....', '....kjjifek.....', '.....kkkkk......'], { own: true }],
    ['水壶 5 · 铁皮圆肚', '壶身收圆，铁皮', [
      '................', '................', '..kkkkk.........', '.kLLLLLk........', 'kM....Mkk.......', 'kM...kLLEk....k.', 'kM..kLLLLEk..kLk', 'kM.kLWMMMEDkkLWk',
      'kM.kLWMMMEDkkLWk', 'kM.kLWMMMEDkkLMk', '.kEELWMMMEDkLEk.', '..kkLWMMMEDLEk..', '...kLLMMMEDMk...', '...kLLMMMEDk....', '....kLLMEDk.....', '.....kkkkk......'], { own: true }],
    ['水壶 6 · 蓝漆圆肚', '壶身收圆，蓝漆', [
      '................', '................', '..kkkkk.........', '.kxxxxxk........', 'kw....wkk.......', 'kw...kxxvk....k.', 'kw..kxxxxvk..kxk', 'kw.kxywwwvukkxyk',
      'kw.kxywwwvukkxyk', 'kw.kxywwwvukkxwk', '.kvvxywwwvukxvk.', '..kkxywwwvuxvk..', '...kxxwwwvuwk...', '...kxxwwwvuk....', '....kxxwvuk.....', '.....kkkkk......'], { own: true }],
  ],
};
// 自带描边的配色：铁用深灰紫勾边（k），木头用深棕勾边（O），不再统一套一圈黑边
const IC_PAL2 = { k: '#2b2733', D: '#4d4a5c', E: '#5f5c70', M: '#7d7b8f', L: '#b3b5c6', W: '#eef1f6',
  O: '#3a1f10', c: '#6b3a18', b: '#9c5b25', a: '#c98a3e', h: '#e6ad5c', g: '#4a2a18', r: '#7a4a28',
  // 水壶候选用的漆色：蓝 u-y、绿 p-z、铜 e-J（都从暗到亮）
  u: '#263f66', v: '#3a62a0', w: '#5a8cc8', x: '#94c0ea', y: '#dff0ff',
  p: '#264a33', q: '#3a7048', s: '#5c9a5e', t: '#9ccc80', z: '#e4f5cc',
  e: '#5e2c1e', f: '#94492a', i: '#c46e38', j: '#eba567', J: '#fde0b0' };
// opts.own：像素图里已经画好描边，用 IC_PAL2、不再自动加描边
function draft(rows, opts = {}) {
  const p = new A.P(16, 16); p.map(rows, 0, 0, opts.own ? IC_PAL2 : IC_PAL); if (!opts.own) p.outline(A.PAL.ol); return p.canvas();
}
const DIRS = [['正面', 0], ['左侧', 1], ['右侧', 2], ['背面', 3]];
const HELD = [['上', 'up'], ['右', 'right'], ['下', 'down'], ['左', 'left']];
const CSS = `
.ab-tabs{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 16px}.ab-tabs button{gap:6px;padding:6px 12px 6px 8px}
.ab-tabs button.on{background:#dff3eb;border-color:#98cfbd;color:#08765c;font-weight:650}.ab-tabs canvas{width:32px;height:32px}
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
.ab-sticky{position:sticky;top:-24px;z-index:2;background:#f6f8f7;padding:10px 0;margin:0 0 12px}
.ab-head{display:flex;align-items:center;gap:12px}.ab-head .grow{flex:1}.ab-head h2{margin:0}.ab-ico{display:flex;gap:8px;align-items:center}
.ab-body{display:flex;flex-wrap:wrap;gap:14px 26px;align-items:flex-end;margin-top:12px}.ab-held,.ab-anim{display:flex;gap:8px;align-items:flex-end}
.ab-time{font:13px monospace;color:#49625c;min-width:190px}
.ab-grid{display:grid;grid-template-columns:auto repeat(5,1fr);gap:8px 10px;align-items:center;margin-top:12px;font-size:13px}
.ab-grid canvas{width:100% !important;height:auto !important;max-width:180px}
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

// 动作里的关键帧，u 是 0～1 的进度。抡的工具（斧头、镐）和 render.js swing() 里的判断一致；
// 其他工具用 frameOf()：前 45% 举起（第 4 帧），后面放下（第 5 帧）
function phases(B) {
  const at = B.at;
  const nm = kit().tools[B.id]?.swing ? keysFor(B.id).names : ['举起', '举过头顶', '挥到一半', '砍中', '收回'];
  return SWING[B.id] || kit().tools[B.id]?.swing ? [[nm[0], 0, at * .3], [nm[1], at * .3, at * .8], [nm[2], at * .8, at], [nm[3], at, at + .25], [nm[4], at + .25, 1]]
    : [['举起', 0, .45], ['放下', .45, 1]];
}
const POSE_NAME = { R0: '竖直', Rb: '往后斜 45°', R45: '往前斜 45°', R90: '水平往前', R135: '往前下斜' };   // 斧头、镐、镰刀每帧用哪张图（见 render.js 的 SWING_KEYS / SWEEP_KEYS）
const ms = (B, u) => Math.round(u * B.dur * 1000);

// 画工具动作的一帧：借 Renderer 的 swing() / person()，它们只用到 this.b、this.art.tools 和镜头位置 cx/cy
let shared;
function kit() {
  if (!shared) {
    const tools = A.toolArt();
    shared = { tools, sheet: charSheet({ ...A.LOOK_DEF }), fake: { b: null, art: { tools }, cx: 0, cy: 0 }, iconOf: id => ITEMS[id] ? A.icon(id) : tools[id].up };
  }
  return shared;
}
function drawer(B) {
  const { sheet, fake } = kit(), S = SWING[B.id] || kit().tools[B.id].swing;
  return (g, d, t) => {
    grass(g); fake.b = g;
    const act = { tool: B.id, t, dur: B.dur, at: B.at };
    if (t >= B.dur) g.drawImage(sheet, 0, d * 34, 20, 34, X - 2, Y - 6, 20, 34);   // 两下之间站着
    else if (S) Renderer.prototype.swing.call(fake, sheet, X, Y, d, act);
    else Renderer.prototype.person.call(fake, sheet, X + 8, Y + 25, d, t < B.dur * .45 ? 4 : 5, act, null, 0);
  };
}
const style = () => { if (!styled) { styled = true; const s = document.createElement('style'); s.textContent = CSS; document.head.append(s); } };

// 播放控制（暂停、速度、逐帧、进度条），总览页和单个工具页共用。onTime(t) 每帧被调用，t 是从开始算起的秒数
function player(ctl, loop, onTime) {
  ctl.innerHTML = `<button data-k="play">❚❚ 暂停</button><button data-sp="1" class="on">1×</button><button data-sp=".5">½×</button><button data-sp=".25">¼×</button><button data-sp=".1">1/10×</button>
    <button data-k="prev">‹ 上一帧</button><button data-k="next">下一帧 ›</button><input type="range" min="0" max="${loop}" step="${1 / 60}" value="0"><span class="ab-time"></span>`;
  const q = k => ctl.querySelector(`[data-k=${k}]`), slider = ctl.querySelector('input'), now = ctl.querySelector('.ab-time');
  let t = 0, speed = 1, running = true, last = performance.now();
  const show = () => { slider.value = t; now.textContent = onTime(t) || ''; };
  const setRun = r => { running = r; q('play').textContent = r ? '❚❚ 暂停' : '▷ 播放'; last = performance.now(); };
  q('play').onclick = () => setRun(!running);
  ctl.querySelectorAll('[data-sp]').forEach(b => b.onclick = () => { speed = +b.dataset.sp; ctl.querySelectorAll('[data-sp]').forEach(x => x.classList.toggle('on', x === b)); setRun(true); });
  q('prev').onclick = () => { setRun(false); t = (t - 1 / 60 + loop) % loop; show(); };
  q('next').onclick = () => { setRun(false); t = (t + 1 / 60) % loop; show(); };
  slider.oninput = () => { setRun(false); t = +slider.value; show(); };
  const tick = ms => {
    if (!ctl.isConnected) return;   // 离开这页就停
    if (running) { t = (t + (ms - last) / 1000 * speed) % loop; show(); }
    last = ms; requestAnimationFrame(tick);
  };
  show(); requestAnimationFrame(tick);
}
const toolLink = id => { const q = new URLSearchParams({ view: 'anim', category: 'tools', tool: id }); return '/studio?' + q; };

// 总览：所有工具一张卡片，图标、手持、四个方向的动作同时播放，一起比风格
export function showOverview(host) {
  style();
  const { tools, iconOf } = kit();
  const root = document.createElement('div'); root.className = 'ab'; host.replaceChildren(root); host.scrollTop = 0;
  const loop = Math.max(...TOOLS.map(t => t.dur)) + .3;
  root.innerHTML = `<div class="bar"><h1>全部工具</h1></div><p class="sub">游戏里现在的样子，全部直接调用游戏的绘制代码。所有动作同一刻开始，短的做完先站着；点「单独看」进去改。</p>
    <div class="ab-ctl ab-sticky"></div><div id="ab-cards"></div>`;
  const panes = [];
  for (const B of TOOLS) {
    const card = document.createElement('div'); card.className = 'ab-sec ab-card';
    card.innerHTML = `<div class="ab-head"><div class="ab-ico"></div><div class="grow"><h2>${B.name}</h2><small>${B.verb} · ${B.dur * 1000} ms，第 ${ms(B, B.at)} ms 生效 · ${SWING[B.id] ? '挥动（swing）' : '举起 / 放下两帧'}</small></div><a href="${toolLink(B.id)}" data-tool="${B.id}">单独看 ›</a></div>
      <div class="ab-body"><div class="ab-held"></div><div class="ab-anim"></div></div>`;
    const ico = card.querySelector('.ab-ico');
    for (const z of [1, 3]) { const c = cv(16, 16, z); c.getContext('2d').drawImage(iconOf(B.id), 0, 0); const w = document.createElement('div'); w.className = z === 1 ? 'ab-slot' : 'ab-check'; w.style.padding = '4px'; w.append(c); ico.append(w); }
    for (const [n, k] of HELD) { const im = tools[B.id][k], c = cv(im.width, im.height, 2); c.getContext('2d').drawImage(im, 0, 0); const w = document.createElement('div'); w.className = 'ab-check'; w.style.padding = '3px'; w.append(c); card.querySelector('.ab-held').append(cell(w, n)); }
    const draw = drawer(B);
    for (const [n, d] of DIRS) { const c = cv(PW, PH, 2); card.querySelector('.ab-anim').append(cell(c, n)); panes.push([c.getContext('2d'), d, draw, B]); }
    root.querySelector('#ab-cards').append(card);
  }
  root.addEventListener('click', e => {
    const a = e.target.closest('a[data-tool]'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault(); history.pushState(null, '', a.href); dispatchEvent(new PopStateEvent('popstate'));
  });
  player(root.querySelector('.ab-ctl'), loop, t => {
    for (const [g, d, draw] of panes) draw(g, d, t);   // 一起开始；短的做完就站着等
    return `${Math.round(t * 1000)} ms`;
  });
}

export function showBench(host, toolId) {
  style();
  const B = TOOLS.find(t => t.id === toolId) || TOOLS[0], hasItem = !!ITEMS[B.id];
  const { tools, iconOf } = kit(), held = tools[B.id], S = SWING[B.id] || tools[B.id].swing, ph = phases(B), draw = drawer(B);

  const root = document.createElement('div'); root.className = 'ab'; host.replaceChildren(root); host.scrollTop = 0;
  root.innerHTML = `<div class="bar"><h1>工具</h1></div><p class="sub">现在游戏里的样子，全部直接调用游戏的绘制代码。图标和手持图在 <code>art.js</code>（<code>toolIcon</code> / <code>tool</code> / <code>toolArt</code>），动作在 <code>render.js</code>（${S ? '<code>swing()</code>' : '<code>person()</code>'}）。</p>
  <div class="ab-tabs" id="ab-tabs"></div>
  <div class="ab-sec" id="ab-icon"${hasItem ? '' : ' hidden'}><h2>${B.name} · 背包图标</h2><p>16×16 像素。左边是游戏里实际大小，右边放大看像素。</p><div class="ab-row"></div></div>
  <div class="ab-sec" id="ab-drafts" hidden><h2>${B.name} · 新图标候选</h2><p>和现在的放在一起比。下面一排是放进快捷栏的样子，旁边是其他工具和材料，看风格搭不搭。</p><div id="ab-dlist"></div></div>
  <div class="ab-sec" id="ab-held"><h2>拿在手里的样子</h2><p>走路、做动作时手上拿的四个方向${held?.swing ? '（挥动时另有几张画好角度的图，见下面关键帧）' : S ? '（挥砍时用的是「上」那张，旋转着画）' : ''}。</p><div class="ab-row"></div></div>
  <div class="ab-sec" id="ab-anim"><h2>${B.verb}动画</h2><p>一下 ${B.dur * 1000} 毫秒，第 ${ms(B, B.at)} 毫秒生效（出声音、地块变化）。两下之间站 0.3 秒，模拟连着做。</p>
    <div class="ab-row" id="ab-panes"></div>
    <div class="ab-ctl"></div></div>
  <div class="ab-sec"><h2>关键帧</h2><p>${S ? '动作由五张关键帧拼成，每张停一段时间（像素游戏的做法，不是平滑转动）。' + (held?.swing ? '工具不旋转，每帧换一张画好角度的图，双手一直握在柄上。' : '') : '现在只有两张：举起、放下，工具贴在手上不转。'}下面是每张在四个方向的样子。</p><div class="ab-grid" id="ab-keys" style="grid-template-columns:auto repeat(${ph.length},1fr)"></div>
    ${held?.swing ? `<table><tr><th>关键帧</th><th>时间（毫秒）</th><th>侧面的工具柄</th><th>身体</th></tr>${ph.map(([n, a, b], i) => `<tr><td>${n}</td><td>${ms(B, a)}–${ms(B, b)}</td><td>${POSE_NAME[keysFor(B.id).right[i][1]]}</td><td>${keysFor(B.id).right[i][0] === 4 ? '举手' : '双手前伸'}</td></tr>`).join('')}` : S ? `<table><tr><th>关键帧</th><th>时间（毫秒）</th><th>工具角度</th><th>手举多高</th></tr>${ph.map(([n, a, b], i) => `<tr><td>${n}</td><td>${ms(B, a)}–${ms(B, b)}</td><td>${[S.raise, S.back, S.mid, S.hit, S.end][i]}°</td><td>${[.6, 1, .2, 0, 0][i]}</td></tr>`).join('')}</table>
    <p class="muted">角度：0° 是工具竖直朝上，正数往身前倒，负数往背后倒。背面方向最多画到 25°。</p>` : ''}</div>`;

  // 切换栏
  for (const t of TOOLS) {
    const c = cv(16, 16, 2); c.getContext('2d').drawImage(iconOf(t.id), 0, 0);
    const b = document.createElement('button'); b.append(c, t.name); b.classList.toggle('on', t === B);
    b.onclick = () => { const q = new URLSearchParams(location.search); q.set('tool', t.id); history.replaceState(null, '', '?' + q); showBench(host, t.id); };
    root.querySelector('#ab-tabs').append(b);
  }
  // 图标
  const icon = iconOf(B.id), iconRow = root.querySelector('#ab-icon .ab-row');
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
    // 一排并排比较：每个都放大 4 倍
    const strip = document.createElement('div'); strip.className = 'ab-row';
    for (const [name, , rows, opts] of [['现在', '', null], ...drafts]) {
      const c = cv(16, 16, 4); c.getContext('2d').drawImage(rows ? draft(rows, opts) : icon, 0, 0);
      const w = document.createElement('div'); w.className = 'ab-check'; w.style.padding = '6px'; w.append(c);
      strip.append(cell(w, name));
    }
    list.append(strip);
    const others = [...TOOLS.map(t => t.id).filter(k => k !== B.id && ITEMS[k]).slice(0, 3), 'wood', 'stone'].filter(k => ITEMS[k]).map(k => A.icon(k));
    for (const [name, note, rows, opts] of [['现在', '游戏里正在用的', null], ...drafts]) {
      const im = rows ? draft(rows, opts) : icon, box = document.createElement('div');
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
  const keys = root.querySelector('#ab-keys');
  keys.append(document.createElement('span'));
  for (const [n, a, b] of ph) { const h = document.createElement('div'); h.innerHTML = `<b>${n}</b><small>${Math.round(a * B.dur * 1000)}–${Math.round(b * B.dur * 1000)} ms</small>`; keys.append(h); }
  for (const [n, d] of DIRS) {
    const l = document.createElement('b'); l.textContent = n; keys.append(l);
    for (const [, a, b] of ph) { const c = cv(PW, PH, 2); draw(c.getContext('2d'), d, (a + (b - a) * .5) * B.dur); keys.append(c); }
  }

  // 播放
  const panes = DIRS.map(([n, d]) => { const c = cv(PW, PH, 3); root.querySelector('#ab-panes').append(cell(c, n)); return [c.getContext('2d'), d]; });
  const name = t => t >= B.dur ? '站着' : ph.find(([, a, b]) => t / B.dur >= a && t / B.dur < b)?.[0] || ph.at(-1)[0];
  player(root.querySelector('#ab-anim .ab-ctl'), B.dur + .3, t => { for (const [g, d] of panes) draw(g, d, t); return `${Math.round(t * 1000)} ms · ${name(t)}`; });
}
