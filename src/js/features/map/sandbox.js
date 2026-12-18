import { defineScene } from '../../core/sandbox.js';

defineScene({
  id: 'map.island', feature: 'map', name: '大地图', systems: ['04'],
  desc: '按 M 或点右上角的小地图打开大地图，再按 M 或 Esc 关掉。走动、转身，箭头跟着变。',
  inv: { axe: 1 },
});
