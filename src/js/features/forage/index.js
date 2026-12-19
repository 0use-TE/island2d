// 野外掉落：砍倒树会掉树苗，敲碎石头会掉燧石。说明见 README.md。
import { defineFeature } from '../../core/features.js';
import { fresh, clean, fellTree, breakRock } from './logic.js';
import './data.js';
import './sandbox.js';

const M = defineFeature({
  id: 'forage',
  name: '野外掉落',
  status: 'sandbox',
  version: '0.1.0',
  systems: ['04'],
  deps: ['base'],
  saveVersion: 1,
  desc: '砍倒树掉树苗（第一棵一定掉），敲碎石头掉燧石（连着 3 块没出，下一块保底）。',
  install,
});
export default M;

function install(game) {
  let state = clean(game.modData(M) || fresh());
  const save = s => { state = s; game.setModData(M, state); };
  game.forage = { get state() { return state; } };   // 给训练场和调试看

  game.events.on('tree:fell', () => {
    const r = fellTree(state, Math.random()); save(r.state);
    if (r.sapling) game.give('sapling', 1);
  });
  game.events.on('rock:break', () => {
    const r = breakRock(state, Math.random()); save(r.state);
    if (r.flint) game.give('flint', 1);
  });
}
