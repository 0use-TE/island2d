// 营地模块新增的物品（图标直接在这里画）
import { defineItems } from '../../core/registry.js';

defineItems('camp', {
  fiber: {
    n: '草纤维', p: 2, d: '用镰刀割草得到。3 根能搓成一根绳子',
    icon(p) {   // 一小把扎起来的干草
      const G = ['#d8d070', '#b8b050', '#8a8a38'];
      for (let i = 0; i < 7; i++) { const x0 = 4 + i, top = 2 + (i % 3); p.line(x0 - 1 + (i > 3 ? 2 : 0), top, 5 + i, 14, G[i % 3]); }
      p.rect(4, 9, 9, 2, '#a06a3a'); p.rect(4, 9, 9, 1, '#c8884a');      // 中间扎一道
    },
  },
});
