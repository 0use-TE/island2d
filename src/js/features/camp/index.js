// 营地只跟随玩家实际搭建的建筑。开局不选址、不占格，也不生成营地遗址。
import { defineFeature } from '../../core/features.js';
import { TILE, SFX } from '../../util.js';
import { ROPE_FIBER, ropesFrom, fiberDrop, warm, fresh, clean } from './logic.js';
import './data.js';
import './sandbox.js';

const M = defineFeature({
  id: 'camp',
  name: '营地',
  status: 'sandbox',
  version: '0.2.0',
  systems: ['08', '09', '12'],
  deps: ['base', 'wreck', 'vitals'],
  saveVersion: 1,
  desc: '自己选址搭建营地。割草得草纤维，能搓绳子。在自己搭的篝火边取暖，在帐篷里过夜。',
  install,
});
export default M;

function install(game) {
  let state = clean(game.modData(M) || fresh());
  const save = () => game.setModData(M, state);
  const hintOnce = (id, text, delay = 0) => { if (state.hints.includes(id)) return; state.hints = [...state.hints, id]; save(); setTimeout(() => game.ui.toast(text), delay); };

  // 首次出现篝火后才启用营地体力规则。训练场也可以在模块安装后放置建筑。
  let registered = false;
  game.addUpdate(() => {
    if (registered || !game.structs.some(s => s.k === 'campfire')) return;
    game.vitals.addWarmSpot(p => game.structs.some(s => s.k === 'campfire' && warm(p.x, p.y, s, TILE)));
    registered = true;
  });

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
}
