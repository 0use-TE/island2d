import { defineScene } from '../../core/sandbox.js';

defineScene({
  id: 'forage.woods', feature: 'forage', name: '砍树敲石头', systems: ['04'],
  desc: '给你斧头和镐，出生点附近有树和石头。砍倒第一棵树一定掉树苗；敲石头连着 3 块没出燧石，第 4 块一定出。',
  inv: { axe: 1, pick: 1 },
});
