import { defineScene } from '../../core/sandbox.js';

// 傍晚 5 点半：材料够修帐篷（还差一根绳子要用草纤维搓）、够生火，还有两条鱼可以烤
defineScene({
  id: 'camp.night', feature: 'camp', name: '修帐篷、过第一晚', systems: ['08', '09', '12'],
  desc: '傍晚 5 点半，醒来的地方旁边是塌掉的帐篷和冷掉的篝火。帆布、木材、石头够了，绳子还差一根：割草得草纤维，选中按 F 搓。生火后能烤鱼、烤火，6 点以后钻进帐篷睡觉。',
  inv: { axe: 1, pick: 1, sickle: 1, canvas: 3, rope: 3, wood: 14, stone: 3, fiber: 1, fish: 2, coconut: 1 },
  clock: 1050,
});
