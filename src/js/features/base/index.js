// 基础模块：游戏现在已有的采集、种田、钓鱼、做饭、建造、杂货铺。
// 代码还在老位置（game.js / actions.js / render.js），切片做到哪个系统再搬出来成独立模块。
import { defineFeature } from '../../core/features.js';
import './data.js';
import './sandbox.js';
import './systems.js';

defineFeature({
  id: 'base',
  name: '基础玩法',
  status: 'main',
  version: '0.1.0',
  systems: ['02', '04', '05', '06', '08', '09', '13'],
  desc: '现有的采集、种田、钓鱼、做饭、建造、杂货铺。代码在 game.js / actions.js，逐步拆进独立模块。',
});
