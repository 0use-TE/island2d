// 沉船模块新增的物品（图标直接在这里画）
import { defineItems } from '../../core/registry.js';

defineItems('wreck', {
  rope: {
    n: '绳子', p: 6,
    icon(p) {   // 一卷麻绳
      p.ell(8, 9, 5.5, 4.5, '#a8844a'); p.ell(8, 9, 3.2, 2.4, '#7a5a2a'); p.ell(8, 9, 1.4, 1, '#4a3418');
      for (const [x, y] of [[4, 7], [6, 6], [10, 6], [12, 8], [11, 12], [5, 11]]) p.set(x, y, '#d8b878');
      p.line(12, 10, 14, 14, '#a8844a'); p.set(14, 15, '#7a5a2a');
    },
  },
  canvas: {
    n: '破帆布', p: 8,
    icon(p) {   // 叠起来的旧帆布，边上撕破了
      p.rect(2, 5, 12, 8, '#e8dcc0'); p.rect(2, 5, 12, 1, '#fff6e0'); p.rect(2, 9, 12, 1, '#cfc0a0'); p.rect(2, 12, 12, 1, '#b8a888');
      for (const x of [2, 4, 7, 8, 11, 13]) p.set(x, 13, '#cfc0a0');   // 撕破的下边
      p.line(5, 6, 5, 11, '#d8c8a8'); p.set(11, 7, '#a89878'); p.set(12, 8, '#a89878');
    },
  },
});
