// 宠物模块的说明。宠物已经是独立文件夹（catalog / art / voice / panel / index），是其他模块的样板。
// 装载还在 main.js 里调用 installPets（要用到联机欢迎数据），以后改成 install(game)。
import { defineFeature } from '../core/features.js';

defineFeature({
  id: 'pets',
  name: '宠物',
  status: 'sandbox',   // 按切片计划，开局先不开放宠物
  version: '0.1.0',
  systems: ['03'],
  desc: '驯养、性格台词、穿戴、宠物窝、跟随和采集加成、联机同步。',
});
