import { defineScene } from '../../core/sandbox.js';

defineScene({
  id: 'camp.night', feature: 'camp', name: '第一晚 · 空手上岛', systems: ['08', '09', '12'],
  desc: '傍晚 5 点半，营地还没搭，背包是空的。先翻找沙滩上的残骸，再自己选地方搭营地。',
  inv: {},
  clock: 1050,
});
