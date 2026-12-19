// 营地：醒来的地方旁边有一顶塌掉的帐篷和一圈冷掉的篝火石。
// 修好帐篷才能睡觉（睡一觉体力回满），生起篝火才能做饭、夜里烤火回体力。割草得草纤维，3 根搓一根绳子。
// 切片 1「新开局」的第二步（任务 1b）。说明见 README.md。
import { defineFeature } from '../../core/features.js';
import { ITEMS } from '../../core/registry.js';
import { TILE, SFX } from '../../util.js';
import * as A from '../../art.js';
import { COST, ROPE_FIBER, TENT_W, TENT_H, campForWorld, inTent, missing, ropesFrom, fiberDrop, warm, takeKey, canSleep, fresh, clean } from './logic.js';
import { brokenTent, coldFire } from './art.js';
import './data.js';
import './sandbox.js';

const M = defineFeature({
  id: 'camp',
  name: '营地',
  status: 'main',
  version: '0.2.0',
  systems: ['08', '09', '12'],
  deps: ['base', 'wreck', 'vitals'],
  saveVersion: 1,
  desc: '醒来的地方旁边有塌掉的帐篷和冷掉的篝火。修好帐篷才能睡觉，生起篝火才能做饭、烤火。割草得草纤维，能搓绳子。',
  install,
});
export default M;

let art = null;
const getArt = () => art || (art = { broken: brokenTent(), cold: coldFire(), tent: A.tent(), fire: A.campfire(), flames: [0, 1, 2].map(f => A.flames(f)) });
const list = c => Object.entries(c).map(([k, n]) => `${ITEMS[k]?.n || k}×${n}`).join('、');

function install(game) {
  let state = clean(game.modData(M) || fresh());
  const save = () => game.setModData(M, state);
  const hintOnce = (id, text, delay = 0) => { if (state.hints.includes(id)) return; state.hints = [...state.hints, id]; save(); setTimeout(() => game.ui.toast(text), delay); };

  // ---- 放在哪：醒来的地方附近，避开残骸、救生圈和别的东西
  const camp = campForWorld(game.W);
  if (!camp) { console.warn('营地：醒来的地方附近找不到空地'); return; }
  const fixed = k => game.taken.has(takeKey(k));
  game.camp = { camp, fixed, get state() { return state; } };       // 给训练场和调试看

  // ---- 修帐篷、生火：材料只扣修好的人；全岛只修一次（先到先得）
  async function fix(k) {
    if (fixed(k)) return;
    const cost = COST[k], need = missing(game.inv, cost);
    if (need) return game.ui.toast(`还差：${list(need)}`);
    if (game.net) {
      const request = game.requestCamp(k);
      if (!request) return;
      // 等服务端确认期间先留出这笔材料，拒绝时退回。
      for (const [item, count] of Object.entries(cost)) game.inv[item] -= count;
      game.dirtyHud = true;
      const result = await request;
      if (!result) return;          // 断线后会重读服务器存档
      if (!result.ok) {
        for (const [item, count] of Object.entries(cost)) game.inv[item] = (game.inv[item] || 0) + count;
        game.dirtyHud = true;
        if (result.by && !fixed(k)) game.applyOp({ type: 'take', key: takeKey(k) }, result.by);
        else if (result.reason !== 'fixed') game.ui.toast(result.reason === 'far' ? '靠近一点再试' : '材料还没准备好，再试一次');
        game.save();
        return;
      }
      game.taken.set(result.op.key, game.me);
      game.events.emit('item:spend', { cost });
    } else {
      game.taken.set(takeKey(k), game.me);
      game.pay(cost);
    }
    game.save();
    const at = k === 'tent' ? [(camp.tent.tx + 1.5) * TILE, (camp.tent.ty + 1.5) * TILE] : [(camp.fire.tx + .5) * TILE, (camp.fire.ty + .8) * TILE];
    game.burst(at[0], at[1], k === 'tent' ? 'wood' : 'spark', 12); SFX.pop?.(); setTimeout(() => SFX.coin?.(), 150);
    game.ui.toast(k === 'tent' ? '帐篷修好了！傍晚 6 点以后可以钻进去睡觉' : '篝火生起来了！可以做饭，夜里在旁边烤火能回体力');
    game.events.emit('camp:fix', { k });
  }
  game.events.on('island:take', ({ key, nick }) => {
    if (key === takeKey('tent')) game.ui.toast(`${nick} 修好了帐篷`);
    if (key === takeKey('fire')) game.ui.toast(`${nick} 生起了篝火`);
  });

  async function sleepAtCamp() {
    if (!game.net) return game.sleep();
    if (!canSleep(game.clock)) return game.ui.toast('天还亮着，傍晚再来睡吧');
    const request = game.requestCamp('sleep');
    if (!request) return;
    const result = await request;
    if (!result) return;
    if (!result.ok) return game.ui.toast(result.reason === 'day' ? '天还亮着，傍晚再来睡吧' : '靠近修好的帐篷再试');
    game.applyOp(result.op, game.me);
    game.events.emit('sleep', {});
    game.save();
    game.ui.fade(() => game.ui.toast('一觉睡到早上 6 点，新的一天！'));
  }
  game.addInteractable({
    find(tx, ty, wx, wy, exact) {
      const at = (x, y) => {
        if (inTent(camp, x, y)) {
          const top = (camp.tent.ty + TENT_H) * TILE - 40;
          if (!fixed('tent')) return { label: `修帐篷（${list(COST.tent)}）`, k: 'tent', x: (camp.tent.tx + 1.5) * TILE, top };
          return { label: canSleep(game.clock) ? '钻进帐篷，睡到天亮' : '帐篷（傍晚 6 点以后能睡）', k: 'sleep', x: (camp.tent.tx + 1.5) * TILE, top };
        }
        if (x === camp.fire.tx && y === camp.fire.ty) {
          const top = (camp.fire.ty + 1) * TILE - 20;
          return fixed('fire') ? { label: '篝火边做饭', k: 'cook', x: (x + .5) * TILE, top } : { label: `生篝火（${list(COST.fire)}）`, k: 'fire', x: (x + .5) * TILE, top };
        }
        return null;
      };
      const r = at(tx, ty); if (r || exact || game.clickTile) return r;
      const p = game.p, px = Math.floor(p.x / TILE), py = Math.floor((p.y - 3) / TILE);
      let best = null, bd = 9;
      const tiles = [[camp.fire.tx, camp.fire.ty]];
      for (let j = 0; j < TENT_H; j++) for (let i = 0; i < TENT_W; i++) tiles.push([camp.tent.tx + i, camp.tent.ty + j]);
      for (const [x, y] of tiles) {
        const dx = x - px, dy = y - py; if (Math.abs(dx) > 1 || Math.abs(dy) > 1) continue;
        const dd = dx * dx + dy * dy - (dx === p.fx && dy === p.fy ? 1 : 0);
        if (dd < bd) { bd = dd; best = [x, y]; }
      }
      return best && at(...best);
    },
    use(r) {
      if (r.k === 'tent' || r.k === 'fire') return game.act(.5, null, () => fix(r.k), .6, 5);
      if (r.k === 'cook') return game.openCook();
      if (r.k === 'sleep') return sleepAtCamp();
    },
  });
  game.addBlocker((tx, ty) => inTent(camp, tx, ty) || (tx === camp.fire.tx && ty === camp.fire.ty));

  // ---- 篝火旁边暖和：体力回得快（规则在 vitals 里）
  game.vitals?.addWarmSpot(p => fixed('fire') && warm(p.x, p.y, camp.fire, TILE));

  // ---- 第一次在修好的帐篷里睡过一晚
  game.events.on('sleep', () => {
    if (state.night1) return;
    state = { ...state, night1: true }; save();
    setTimeout(() => game.ui.toast('平安度过了第一晚。体力满满，新的一天开始了！'), 1800);
    game.events.emit('camp:night1', {});
  });

  // ---- 割草得草纤维；选中草纤维按 F 搓绳子
  game.events.on('grass:cut', () => {
    const n = fiberDrop(Math.random()); game.give('fiber', n);
    if ((game.inv.fiber || 0) >= ROPE_FIBER) hintOnce('fiber', `草纤维够 ${ROPE_FIBER} 根了：选中它按 F，能搓成一根绳子`, 600);
  });
  game.itemNotes?.push(k => k === 'fiber' ? `按 F 搓绳子：${ROPE_FIBER} 根草纤维 → 1 根绳子` : null);
  addEventListener('keydown', e => {
    if (e.code !== 'KeyF' || e.repeat || game.ui.modalOpen || game.chatOpen || e.target.closest?.('input,textarea')) return;
    if (game.sel !== 'fiber') return;
    if (!ropesFrom(game.inv.fiber)) return game.ui.toast(`草纤维不够，要 ${ROPE_FIBER} 根才能搓一根绳子`);
    game.act(.6, null, () => {
      if (!ropesFrom(game.inv.fiber)) return;
      game.pay({ fiber: ROPE_FIBER }); game.give('rope', 1); SFX.pick?.(); game.save();
      game.ui.toast(`搓了一根绳子（有 ${game.inv.rope} 根）`);
    }, .8, 5);
  });

  // ---- 天快黑了的提醒（第一晚之前）
  let lastClock = game.clock;
  game.addUpdate(() => {
    const c = game.clock, was = lastClock; lastClock = c;
    if (state.night1) return;
    const passed = m => was < m && c >= m;
    if (passed(1020) && !fixed('tent')) hintOnce('dusk', `天快黑了。帐篷还塌着，得修好才有地方睡（${list(COST.tent)}）`);
    if (passed(1080) && fixed('tent')) hintOnce('sleep', '天黑了，可以钻进帐篷睡觉了');
    if (passed(1170) && !fixed('fire')) hintOnce('cold', '夜里冷，站着歇体力回不上来。生一堆篝火，在旁边烤烤火吧');
  });

  // ---- 画：帐篷、篝火（生着的有火苗、火光和火星）
  game.addDraw((R, E) => {
    const G = getArt(), b = R.b, t = game.T0;
    { const im = fixed('tent') ? G.tent : G.broken, fx0 = camp.tent.tx * TILE - R.cx, fy1 = (camp.tent.ty + TENT_H) * TILE - R.cy;
      const x = Math.round(fx0 + (TENT_W * TILE - im.width) / 2), y = fy1 - im.height + 2;
      if (x < R.bw + 20 && x + im.width > -20 && y < R.bh + 20 && y + im.height > -20) {
        E.push({ y: (camp.tent.ty + TENT_H) * TILE - 1, f: () => b.drawImage(im, x, y) });
        if (fixed('tent') && game.night() > .3) R.lights.push({ x: fx0 + TENT_W * TILE / 2, y: fy1 - 10, r: 22, a: .6, glow: 4 });
      } }
    { const lit = fixed('fire'), im = lit ? G.fire : G.cold, fx0 = camp.fire.tx * TILE - R.cx, fy1 = (camp.fire.ty + 1) * TILE - R.cy, mx = fx0 + TILE / 2;
      const x = Math.round(fx0 + (TILE - im.width) / 2), y = fy1 - im.height - 1;
      if (x < R.bw + 40 && x + im.width > -40 && y < R.bh + 40 && y + im.height > -40) {
        E.push({ y: (camp.fire.ty + 1) * TILE - 1, f: () => { b.drawImage(im, x, y); if (lit) b.drawImage(G.flames[Math.floor(t * 9) % 3], Math.round(mx - 6), fy1 - 21); } });
        if (lit) {
          const fl = .85 + Math.sin(t * 13) * .08 + Math.sin(t * 7.3) * .07;
          R.lights.push({ x: mx, y: fy1 - 10, r: 66 * fl, a: 1, glow: 10, c: '255,170,90' });
          if (Math.random() < .07) game.fx.push({ x: camp.fire.tx * TILE + 6 + Math.random() * 4, y: (camp.fire.ty + 1) * TILE - 6, z: 10, vx: (Math.random() - .5) * 8, vy: 0, vz: 25, g: -10, t: 0, life: 1, c: '#ffb040', s: 1 });
        }
      } }
  });
}
