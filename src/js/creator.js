// 捏人：发型、发色、肤色、眼睛、衣服款式和颜色、帽子、配饰。预览会转身、走路
import { LOOK_OPTS, LOOK_DEF } from './art.js';
import { charSheet } from './farmer.js';

export const PALETTES = {
  skin: ['#f6d6bc', '#f0c8a8', '#e0b090', '#c99268', '#a8714a', '#7a4a30', '#5a3424'],
  hair: ['#1a1a1a', '#3a2617', '#5a3a20', '#8a5a2a', '#b84a2a', '#d8b070', '#e8e0d0', '#c86a8a', '#4a6ab0', '#3f7a54'],
  eye: ['#3a2a20', '#1a1a1a', '#3a6a9a', '#3f7a54', '#7a5a2a', '#7a4f9e'],
  shirt: ['#a8473a', '#3d6fa8', '#3f7a54', '#c9a24a', '#7a4f9e', '#e0d8c8', '#2c2c30', '#d0708a', '#e08040', '#3a8a8a'],
  pants: ['#4a4438', '#3a4a6a', '#2c2c30', '#6a4a30', '#5a6a3a', '#8a8070', '#6a3a5a', '#3a5a8a'],
  brow: ['', '#1a1a1a', '#3a2617', '#5a3a20', '#8a5a2a', '#b84a2a', '#d8b070', '#e8e0d0', '#5a5a60'],
  beard: ['', '#1a1a1a', '#3a2617', '#5a3a20', '#8a5a2a', '#b84a2a', '#d8b070', '#e8e0d0', '#8a8a90'],
  shoes: ['#5a3a26', '#2c2c30', '#8a2a2a', '#e0d8c8', '#3a4a6a', '#7a5438'],
};
const ROWS = [
  ['外形', [['sex', '性别'], ['skin', '肤色'], ['ey', '眼型'], ['eye', '眼睛颜色'], ['bs', '眉型'], ['brow', '眉毛颜色'], ['hs', '发型'], ['hair', '发色'], ['hat', '帽子'], ['acc', '配饰'], ['beard', '胡子颜色']]],
  ['衣服', [['ss', '上衣'], ['shirt', '上衣颜色'], ['ps', '下装'], ['pants', '下装颜色'], ['shoes', '鞋子']]],
];
const el = (t, c, txt) => { const e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; };
const pick = a => a[(Math.random() * a.length) | 0];
export function randomLook() {
  const l = {}; for (const k of Object.keys(PALETTES)) l[k] = pick(PALETTES[k]);
  if (Math.random() < .7) l.brow = ''; if (Math.random() < .6) l.beard = '';
  for (const k of Object.keys(LOOK_OPTS)) l[k] = (Math.random() * LOOK_OPTS[k].length) | 0;
  if (Math.random() < .6) l.hat = 0; if (Math.random() < .5) l.acc = 0;
  if (Math.random() < .75) l.hs = pick(l.sex ? [1, 2, 4, 5, 8, 10, 11, 15] : [0, 3, 6, 7, 8, 9, 12, 13, 14, 16]);   // 发型大多跟性别搭
  if (l.sex && l.acc === 4) l.acc = 0; if (l.sex && l.ss === 4 && Math.random() < .5) l.ss = 5;
  return l;
}
// ---- 试穿弹窗：把这一项的所有选择都穿在当前角色身上，正面 + 侧面并排，点一个就换上
const GCSS = `.cr-gov{position:fixed;inset:0;z-index:3000;background:rgba(20,14,8,.5);display:flex;align-items:center;justify-content:center;padding:16px}
.cr-gpn{background:#f7e9c6;border:3px solid #3a2210;border-radius:10px;padding:12px 14px 14px;width:min(760px,96vw);max-height:90vh;overflow:auto;box-shadow:inset 0 0 0 2px #fff6dc,0 6px 0 rgba(0,0,0,.3)}
.cr-gpn header{display:flex;align-items:center;gap:8px;margin:0 0 10px;position:static;padding:0;background:none;border:0}
.cr-gpn h3{margin:0!important;flex:1;color:#5a3518;font-size:16px}
.cr-ggrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(128px,1fr));gap:8px}
button.cr-gi{display:flex;flex-direction:column;align-items:center;gap:5px;padding:6px 4px 7px;min-height:0;height:auto;background:#fbf2da;color:#3b2612;text-shadow:none;border:2px solid #d9b880;border-radius:8px;box-shadow:none;cursor:pointer;font-size:12px;line-height:1.2}
button.cr-gi:hover{background:#fff6dc;border-color:#b8955e}
button.cr-gi.on{border-color:#d8502a;box-shadow:0 0 0 2px #fff6dc,0 0 0 4px #d8502a}
.cr-gi canvas{width:110px;height:85px;image-rendering:pixelated;background:linear-gradient(#7cc05a,#5fa043);border-radius:5px;display:block}
.cr-gi i{display:block;width:30px;height:10px;border-radius:3px;border:2px solid #3a2210}
button.cr-gal{flex:none;min-width:0;min-height:26px;height:26px;padding:0 9px;margin-left:auto;background:#e8cc94;color:#5a3518;text-shadow:none;box-shadow:none;font-size:12px;white-space:nowrap}`;
const gcss = () => { if (!document.getElementById('cr-gcss')) { const st = el('style'); st.id = 'cr-gcss'; st.textContent = GCSS; document.head.append(st); } };
function gallery(look, k, label, choices, apply) {
  gcss();
  const ov = el('div', 'cr-gov'), pn = el('div', 'cr-gpn'), hd = el('header'), x = el('button', 'cr-ar', '×'), grid = el('div', 'cr-ggrid');
  x.type = 'button'; x.setAttribute('aria-label', '关闭'); hd.append(el('h3', '', `${label}：点一个就换上`), x);
  pn.setAttribute('role', 'dialog'); pn.setAttribute('aria-label', label + ' 预览');
  const close = () => { ov.remove(); removeEventListener('keydown', key, true); };
  const key = e => { if (e.code === 'Escape') { e.stopPropagation(); e.preventDefault(); close(); } };
  for (const [val, name] of choices) {
    const b = el('button', 'cr-gi'); b.type = 'button'; if (look[k] === val) b.classList.add('on');
    const cv = el('canvas'); cv.width = 44; cv.height = 34; const sh = charSheet({ ...look, [k]: val }), g = cv.getContext('2d');
    g.drawImage(sh, 0, 0, 20, 34, 1, 0, 20, 34); g.drawImage(sh, 0, 34, 20, 34, 23, 0, 20, 34);
    b.append(cv);
    if (name != null) b.append(el('span', '', name)); else if (!val) b.append(el('span', '', '跟发色')); else { const d = el('i'); d.style.background = val; b.append(d); b.setAttribute('aria-label', label + ' ' + val); }
    b.onclick = () => { apply(val); close(); };
    grid.append(b);
  }
  x.onclick = close; ov.onclick = e => { if (e.target === ov) close(); };
  pn.append(hd, grid); ov.append(pn); document.body.append(ov);
  addEventListener('keydown', key, true);
  (grid.querySelector('.on') || grid.firstChild)?.focus();
}
// look 会被直接修改；onChange 每次改动后调用
export function creatorView(look, onChange = () => { }, { filterable=false } = {}) {
  for (const [k, v] of Object.entries(LOOK_DEF)) if (look[k] == null) look[k] = v;
  gcss();
  const box = el('div', 'cr');
  const left = el('div', 'cr-prev'), cv = el('canvas'); cv.width = 24; cv.height = 36; cv.setAttribute('aria-label', '角色预览');
  const turn = el('div', 'cr-turn'), bl = el('button', '', '↺'), br = el('button', '', '↻'), rnd = el('button', '', '随机');
  bl.type = br.type = rnd.type = 'button'; bl.title = '向左转'; br.title = '向右转';
  turn.append(bl, rnd, br); left.append(cv, turn);
  const right = el('div', 'cr-opts');
  let sheet = charSheet(look), dir = 0, t0 = performance.now(), raf = 0;
  const DIRS = [0, 1, 3, 2];
  const draw = () => {
    if (!cv.isConnected) { cancelAnimationFrame(raf); raf = 0; return; }
    const g = cv.getContext('2d'), k = ((performance.now() - t0) / 170 | 0) % 8, f = k < 4 ? [0, 1, 2, 3][k] : 0;
    g.clearRect(0, 0, 24, 36); g.drawImage(sheet, f * 20, DIRS[dir] * 34, 20, 34, 2, 1, 20, 34); raf = requestAnimationFrame(draw);
  };
  const refresh = () => { sheet = charSheet(look); onChange(look); right.querySelectorAll('[data-k]').forEach(n => n.upd && n.upd()); };
  bl.onclick = () => { dir = (dir + 3) % 4; }; br.onclick = () => { dir = (dir + 1) % 4; };
  rnd.onclick = () => { Object.assign(look, randomLook()); refresh(); };
  for (const [title, rows] of ROWS) {
    right.append(el('h3', '', title));
    for (const [k, label] of rows) {
      const r = el('div', 'cr-row'); r.dataset.k = k; r.append(el('span', 'cr-l', label)); let gal = null;
      if (LOOK_OPTS[k]) {
        const opts = LOOK_OPTS[k], prev = el('button', 'cr-ar', '‹'), next = el('button', 'cr-ar', '›'), v = el('b', 'cr-v');
        prev.type = next.type = 'button'; prev.setAttribute('aria-label', label + ' 上一个'); next.setAttribute('aria-label', label + ' 下一个');
        prev.onclick = () => { look[k] = (look[k] + opts.length - 1) % opts.length; refresh(); };
        next.onclick = () => { look[k] = (look[k] + 1) % opts.length; refresh(); };
        r.upd = () => { v.textContent = opts[look[k] | 0]; }; r.append(prev, v, next);
        v.style.cursor = 'pointer'; v.title = '看看全部效果'; v.onclick = () => gal.onclick();
      } else {
        const sw = el('div', 'cr-sw');
        for (const c of PALETTES[k]) { const b = el('button'); b.type = 'button'; b.style.background = c; b.dataset.c = c; b.setAttribute('aria-label', label + ' ' + (c || '跟发色'));
          if (!c) { b.className = 'cr-same'; b.title = '跟发色一样'; } b.onclick = () => { look[k] = c; refresh(); }; sw.append(b); }
        const cu = el('label', 'cr-cu'), inp = el('input'); inp.type = 'color'; inp.title = '自己调颜色'; cu.append(inp, el('span', '', '＋'));
        inp.oninput = () => { look[k] = inp.value; refresh(); }; inp.addEventListener('keydown', e => e.stopPropagation());
        sw.append(cu);
        r.upd = () => { let hit = false; sw.querySelectorAll('.cr-same').forEach(b => { b.style.background = `linear-gradient(135deg,${look.hair} 55%,#fff6dc 55%)`; }); sw.querySelectorAll('button').forEach(b => { const on = b.dataset.c === look[k]; b.classList.toggle('on', on); hit = hit || on; }); cu.classList.toggle('on', !hit); cu.style.background = hit ? '' : look[k]; inp.value = look[k] || look.hair; };
        r.append(sw);
      }
      if (LOOK_OPTS[k]) {     // 只有款式（发型、衣服等）才需要试穿；颜色直接点色块就能看到
        gal = el('button', 'cr-gal', '试穿'); gal.type = 'button'; gal.title = '把每个选择都穿上看看';
        gal.onclick = () => gallery(look, k, label, LOOK_OPTS[k].map((n, i) => [i, n]), val => { look[k] = val; refresh(); });
        r.append(gal);
      }
      right.append(r); r.upd();
    }
  }
  if(filterable){
    const search=el('input','cr-filter'), matches=el('div','cr-matches');
    search.type='search'; search.placeholder='筛选外观，例如发型、卷发、眼镜';
    search.setAttribute('aria-label','筛选外观');
    const rows=[...right.querySelectorAll('.cr-row')];
    const headings=[...right.querySelectorAll('h3')];
    search.oninput=()=>{
      const q=search.value.trim().toLowerCase();
      matches.replaceChildren();
      let visible=0;
      for(const row of rows){
        const k=row.dataset.k, label=row.querySelector('.cr-l').textContent;
        const hit=label.toLowerCase().includes(q);
        const options=LOOK_OPTS[k]||[];
        const found=options.map((name,i)=>({name,i})).filter(o=>o.name.toLowerCase().includes(q));
        row.hidden=!hit&&!found.length;
        if(!row.hidden)visible++;
        if(q&&!hit)for(const {name,i} of found){
          const b=el('button','',name);b.type='button';
          b.onclick=()=>{look[k]=i;refresh()};
          matches.append(b);
        }
      }
      for(const h of headings)h.hidden=!!q;
      if(!visible)matches.textContent='没有匹配的外观';
      const panel=right.closest('.sheet');
      if(panel)panel.scrollTop=0;
    };
    right.prepend(search,matches);
  }
  box.append(left, right);
  requestAnimationFrame(() => { if (!raf) raf = requestAnimationFrame(draw); });
  return box;
}
