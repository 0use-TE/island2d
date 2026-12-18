import { defineScene } from '../../core/sandbox.js';

defineScene({
  id: 'swim.beach', feature: 'swim', name: '海边游泳', systems: ['04'],
  desc: '在沙滩上，往海里走就游起来。游泳掉体力，离岸越远掉得越快；体力用完会呛水、掉一颗心，被冲回岸边。东北边的遗迹小岛可以游过去。',
  inv: { coconut: 3 },
});
