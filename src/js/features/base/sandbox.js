// 基础模块的训练场场景：每个场景是一局只在内存里的游戏，带好测试用的东西
import { defineScene } from '../../core/sandbox.js';

const tools = { axe: 1, pick: 1, hoe: 1, can: 1, sickle: 1, shovel: 1 };

defineScene({
  id: 'base.gather', feature: 'base', name: '采集', systems: ['04'],
  desc: '工具齐全：砍树、敲石头、摇果树、摘花、捡贝壳、挖闪光点。',
  inv: { ...tools, coin: 100 },
});
defineScene({
  id: 'base.farm', feature: 'base', name: '种田', systems: ['06'],
  desc: '旁边已经开好 6 块地、种上了不同作物。调试面板里的「作物立刻成熟」可以直接收。',
  inv: { ...tools, coin: 500, radishseed: 10, carrotseed: 10, berryseed: 10, tomatoseed: 10, pumpkinseed: 5, cornseed: 5, sapling: 2 },
  setup(game, t) { t.farmNear(['radish', 'carrot', 'berry', 'tomato', 'pumpkin', 'corn']); },
});
defineScene({
  id: 'base.cook', feature: 'base', name: '做饭', systems: ['02'],
  desc: '旁边有一堆篝火，背包里每道料理的材料都够做几次。',
  inv: { ...tools, wood: 20, fish: 6, coconut: 6, berry: 12, radish: 3, carrot: 3, tomato: 3, corn: 3, pumpkin: 3, apple: 6 },
  setup(game, t) { t.placeNear('campfire'); },
});
defineScene({
  id: 'base.build', feature: 'base', name: '建造', systems: ['09'],
  desc: '材料和贝壳币管够，所有建筑都能盖、能拆。',
  inv: { ...tools, wood: 300, stone: 300, flower: 30, coin: 5000 },
});
defineScene({
  id: 'base.fish', feature: 'base', name: '钓鱼', systems: ['05'],
  desc: '出生点附近的海边、池塘都能钓。',
  inv: { ...tools, wood: 10 },
});
