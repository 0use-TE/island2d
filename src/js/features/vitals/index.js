// 生命值和体力：快捷栏左上方 5 颗爱心，右上方一条体力条。
// 挥工具掉体力，没体力就干不动；在岸上歇着回体力，体力够时慢慢回血；选中能吃的东西按 F 吃掉。
// 别的模块（比如游泳）通过 game.vitals 扣体力、掉血。说明见 README.md。
import { defineFeature } from '../../core/features.js';
import { ITEMS } from '../../core/registry.js';
import { P } from '../../art.js';
import { SFX } from '../../util.js';
import { fresh, clean, tick, tire, hurt, eat, canWork, hearts, restRule, sleep, TOOL_COST, SP_MAX, EAT } from './logic.js';
import './sandbox.js';

const M = defineFeature({
  id: 'vitals',
  name: '生命值和体力',
  status: 'main',
  version: '0.1.0',
  deps: ['base'],
  saveVersion: 1,
  desc: '爱心表示生命值，体力条表示体力。干活掉体力，歇着回；吃东西补；体力用完、受伤会掉爱心，爱心掉光会晕倒。',
  install,
});
export default M;

// ---- 像素图标
function heartIcon(kind) {      // 9×8 的爱心：满的红、半颗左边红、空的暗
  const p = new P(9, 8), F = ['#ff9a8a', '#e8443a', '#b02a2a'], E = ['#7a5a4a', '#5a3e34', '#4a3028'];
  const rows = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'];
  rows.forEach((r, y) => [...r].forEach((c, x) => {
    if (c !== '#') return;
    const on = kind === 'full' || (kind === 'half' && x <= 3), pal = on ? F : E;
    p.set(x + 1, y + 1, (x === 1 && y === 1) || (x === 4 && y === 1) ? pal[0] : y >= 4 || x === 6 ? pal[2] : pal[1]);
  }));
  p.outline('#2a1410');
  return p.canvas().toDataURL();
}
function boltIcon() {           // 体力条前面的小闪电
  const p = new P(7, 10), Y = '#ffd84a', D = '#d89a20';
  for (const [x, y, c] of [[3, 0, Y], [4, 0, Y], [2, 1, Y], [3, 1, Y], [2, 2, Y], [1, 3, Y], [2, 3, Y], [1, 4, Y], [2, 4, Y], [3, 4, Y], [4, 4, Y], [3, 5, D], [2, 6, D], [3, 6, D], [2, 7, D], [1, 8, D]]) p.set(x, y, c);
  p.outline('#2a1410');
  return p.canvas().toDataURL();
}

const CSS = `
#vitals{align-self:stretch;display:flex;justify-content:space-between;align-items:center;padding:0 6px;pointer-events:none}
#vitals .hp{display:flex;gap:2px}
#vitals .hp img{width:27px;height:24px;image-rendering:pixelated}
#vitals .hp.hit{animation:hphit .35s}
#vitals .sp{display:flex;align-items:center;gap:6px}
#vitals .sp img{width:14px;height:20px;image-rendering:pixelated}
#vitals .bar{width:150px;height:14px;border:3px solid #3a2210;border-radius:4px;background:#5a3e34;box-shadow:0 2px 0 rgba(58,34,16,.3);overflow:hidden}
#vitals .bar i{display:block;height:100%;background:linear-gradient(#c8f07a 0 35%,#7cc75c 35%);transition:width .15s}
#vitals .sp.low .bar i{background:linear-gradient(#ffd08a 0 35%,#e8843a 35%)}
#vitals .sp.out .bar{animation:spout .5s steps(2) infinite}
@keyframes hphit{0%,100%{transform:none}30%{transform:translateX(-3px)}60%{transform:translateX(3px)}}
@keyframes spout{50%{border-color:#d83a2a}}
@media(prefers-reduced-motion:reduce){#vitals .hp.hit,#vitals .sp.out .bar{animation:none}}`;

function install(game) {
  let s = clean(game.modData(M) || fresh()), saved = JSON.stringify(s), saveT = 0;
  const ICON = { full: heartIcon('full'), half: heartIcon('half'), empty: heartIcon('empty') };

  // ---- 界面：放在快捷栏上面
  if (!document.getElementById('vitals-css')) { const st = document.createElement('style'); st.id = 'vitals-css'; st.textContent = CSS; document.head.append(st); }
  document.getElementById('vitals')?.remove();
  const box = document.createElement('div'); box.id = 'vitals';
  box.innerHTML = '<div class="hp" title="生命值"></div><div class="sp" title="体力"><img alt=""><div class="bar"><i></i></div></div>';
  box.querySelector('.sp img').src = boltIcon();
  const inv = document.getElementById('inv'); inv?.parentNode.insertBefore(box, inv);
  const hpEl = box.querySelector('.hp'), spEl = box.querySelector('.sp'), fill = box.querySelector('.bar i');
  for (let i = 0; i < 5; i++) hpEl.append(Object.assign(document.createElement('img'), { alt: '' }));
  let shown = '';
  const draw = () => {
    const key = s.hp + ':' + Math.round(s.sp); if (key === shown) return; shown = key;
    hearts(s.hp).forEach((k, i) => { const im = hpEl.children[i]; if (im.dataset.k !== k) { im.dataset.k = k; im.src = ICON[k]; } });
    fill.style.width = (s.sp / SP_MAX * 100).toFixed(1) + '%';
    spEl.classList.toggle('low', s.sp < SP_MAX * .25); spEl.classList.toggle('out', s.sp < TOOL_COST);
    spEl.title = `体力 ${Math.round(s.sp)} / ${SP_MAX}`; hpEl.title = `生命值 ${s.hp / 2} / 5`;
  };
  const set = (n, why) => {
    const was = s.hp; s = { ...n, t: s.t }; draw();
    if (s.hp < was) { hpEl.classList.remove('hit'); void hpEl.offsetWidth; hpEl.classList.add('hit'); }
    game.events.emit('vitals', { hp: s.hp, sp: s.sp });
    if (s.hp <= 0 && was > 0) faint(why);
  };

  // ---- 晕倒：画面黑一下，在出生的沙滩上醒来；不掉东西
  let fainting = false;
  function faint(why) {
    if (fainting) return; fainting = true;
    const fade = document.createElement('div'); fade.style.cssText = 'position:fixed;inset:0;background:#000;opacity:0;transition:opacity .6s;z-index:1500;pointer-events:none';
    document.body.append(fade); requestAnimationFrame(() => { fade.style.opacity = '1'; });
    game.p.pose = 'lie';
    setTimeout(() => {
      game.p.pose = null; game.p.x = game.W.spawn.x; game.p.y = game.W.spawn.y; game.p.d = 0;
      s = { hp: 4, sp: SP_MAX / 2, t: 0 }; draw(); game.save();
      fade.style.opacity = '0'; setTimeout(() => { fade.remove(); fainting = false; }, 700);
      game.ui.toast(`${why ? why + '……' : ''}眼前一黑。醒来时躺在沙滩上`);
    }, 1400);
  }

  // ---- 给别的模块用
  game.vitals = {
    get hp() { return s.hp; }, get sp() { return s.sp; }, get fainting() { return fainting; },
    tire(n) { set(tire(s, n)); },                 // 扣体力（游泳……）
    hurt(n, why) { set(hurt(s, n), why); },        // 掉血；why 是晕倒时说的原因
    rest(n) { set({ ...s, sp: Math.min(SP_MAX, s.sp + n) }); },
    // 营地模块登记「暖和的地方」（生着的篝火）：fn(p) 返回 true 就是在烤火。登记过之后体力按营地规则回（见 logic.js 的 REST）
    addWarmSpot(fn) { warmSpots.push(fn); },
    get warm() { return warmSpots.some(f => f(game.p)); },
  };
  const warmSpots = [];
  game.events.on('sleep', () => { set(sleep(s)); game.save(); });      // 睡一觉：体力回满、回两颗心

  // ---- 干活掉体力
  game.addGuard((kind) => kind === 'tool' && !canWork(s) ? '太累了，干不动了。歇一会儿，或者吃点东西（选中按 F）' : null);
  game.events.on('tool:use', () => set(tire(s, TOOL_COST)));

  game.itemNotes?.push(k => EAT[k] ? `按 F 吃：体力 +${EAT[k].sp || 0}${EAT[k].hp ? `，回${['', '半颗', '一颗', '一颗半'][EAT[k].hp] || EAT[k].hp / 2 + ' 颗'}心` : ''}` : null);
  // ---- 吃东西：选中能吃的按 F
  addEventListener('keydown', e => {
    if (e.code !== 'KeyF' || e.repeat || game.ui.modalOpen || game.chatOpen || e.target.closest?.('input,textarea')) return;
    const k = game.sel; if (!k || !EAT[k] || !(game.inv[k] > 0)) return;
    const n = eat(s, k); if (!n) return game.ui.toast('现在还不饿');
    game.pay({ [k]: 1 }); set(n); SFX.pop?.(); game.ui.toast(`吃了${ITEMS[k].n}`); game.save();
  });

  // ---- 每帧：歇着回体力、慢慢回血、隔几秒存一下
  game.addUpdate(dt => {
    const p = game.p, rest = !p.act && p.pose !== 'swim' && !fainting;
    const rule = warmSpots.length ? restRule({ warm: game.vitals.warm, night: game.night() > .5 }) : {};   // 没有营地：老规则，歇着就能回满
    s = tick(s, dt, { rest, ...rule }); draw();
    if ((saveT += dt) > 3) { saveT = 0; const j = JSON.stringify(clean(s)); if (j !== saved) { saved = j; game.setModData(M, clean(s)); } }
  });
  draw();
}
