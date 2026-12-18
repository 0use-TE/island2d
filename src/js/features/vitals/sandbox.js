import { defineScene } from '../../core/sandbox.js';

defineScene({
  id: 'vitals.work', feature: 'vitals', name: '体力和爱心', systems: ['04'],
  desc: '一开始体力只剩一小半。拿着斧头和镐砍树敲石头会掉体力，用完就干不动；背包里有椰子和苹果，选中按 F 吃。',
  inv: { axe: 1, pick: 1, coconut: 3, apple: 3 },
  setup(game) { game.vitals?.tire(60); },
});
