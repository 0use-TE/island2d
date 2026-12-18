// 基础内容：游戏现在已有的物品、建筑、作物、工具配方、篝火料理、杂货铺。
// 原来分散在 ui.js（ITEMS）、world.js（DEFS）、art.js（CROPS）、actions.js（TOOL_RECIPES / RECIPES / BUY），2026-12-17 收到这里。
// 新功能不要往这里加东西：在自己的模块文件夹里写 data.js，用同样的 define*() 登记（见 docs/模块约定.md）。
// 以后切片做到哪个系统，就把那部分内容从这里搬进对应模块。
import { defineItems, defineBuildings, defineCrops, defineToolRecipes, defineRecipes, defineShop } from '../../core/registry.js';

const MOD = 'base';

defineItems(MOD, {
  coin: { n: '贝壳币' },
  axe: { n: '斧头', tool: 1 }, pick: { n: '镐', tool: 1 }, hoe: { n: '锄头', tool: 1 }, can: { n: '水壶', tool: 1 }, sickle: { n: '镰刀', tool: 1 }, shovel: { n: '铲子', tool: 1 },
  wood: { n: '木材' }, stone: { n: '石头' },
  radishseed: { n: '萝卜种子' }, berryseed: { n: '草莓种子' }, pumpkinseed: { n: '南瓜种子' }, carrotseed: { n: '胡萝卜种子' }, tomatoseed: { n: '番茄种子' }, cornseed: { n: '玉米种子' }, sapling: { n: '果树苗' },
  radish: { n: '萝卜', p: 45 }, berry: { n: '草莓', p: 30 }, pumpkin: { n: '南瓜', p: 160 }, carrot: { n: '胡萝卜', p: 70 }, tomato: { n: '番茄', p: 32 }, corn: { n: '玉米', p: 230 },
  apple: { n: '苹果', p: 25 }, coconut: { n: '椰子', p: 40 }, flower: { n: '野花', p: 12 }, shell: { n: '贝壳', p: 18 },
  fish: { n: '小鱼', p: 45 }, bigfish: { n: '大鱼', p: 140 }, gem: { n: '宝石', p: 300 }, fossil: { n: '化石', p: 380 }, relic: { n: '古董', p: 600 },
  grilledfish: { n: '烤鱼', p: 95 }, veggiesoup: { n: '蔬菜汤', p: 260 }, jam: { n: '草莓酱', p: 170 }, pie: { n: '南瓜派', p: 330 }, roastcorn: { n: '烤玉米', p: 300 }, cocodrink: { n: '椰汁', p: 120 },
});

// 建筑：fixed = 岛上本来就有、不能自己盖；cost = 造价；floor = 铺在地上
defineBuildings(MOD, {
  shop: { n: '杂货铺', w: 4, h: 2, fixed: 1 },
  tent: { n: '帐篷', w: 3, h: 2, cost: { wood: 12, flower: 2 }, d: '傍晚 18 点以后钻进去，睡到天亮' },
  mailbox: { n: '信箱', w: 1, h: 1, fixed: 1 },
  board: { n: '告示牌', w: 1, h: 1, fixed: 1 },
  pillar: { n: '石柱', w: 1, h: 1, fixed: 1 },
  statue: { n: '古老的石像', w: 1, h: 1, fixed: 1 },
  chest: { n: '宝箱', w: 1, h: 1, fixed: 1 },
  path: { n: '石板路', w: 1, h: 1, cost: { stone: 1 }, d: '铺在地上，走起来更舒服', floor: 1 },
  fence: { n: '木栅栏', w: 1, h: 1, cost: { wood: 1 }, d: '会自动连成一排' },
  lamp: { n: '路灯', w: 1, h: 1, cost: { wood: 1, stone: 2 }, d: '夜里亮起暖光' },
  campfire: { n: '篝火', w: 1, h: 1, cost: { wood: 5, stone: 3 }, d: '围着坐一坐，还能做饭' },
  bench: { n: '长椅', w: 2, h: 1, cost: { wood: 4 }, d: '坐下来看海' },
  sign: { n: '留言牌', w: 1, h: 1, cost: { wood: 3 }, d: '写一句话留给朋友' },
  flowerbed: { n: '花坛', w: 2, h: 1, cost: { wood: 2, flower: 3 }, d: '种上你摘的花' },
  sprinkler: { n: '洒水器', w: 1, h: 1, cost: { stone: 10, wood: 4, coin: 200 }, d: '自动给周围 8 块庄稼浇水' },
  scarecrow: { n: '稻草人', w: 1, h: 1, cost: { wood: 3, flower: 1 }, d: '守着你的菜地' },
  well: { n: '水井', w: 2, h: 2, cost: { stone: 8, wood: 3 }, d: '石砌的老井' },
  house: { n: '小木屋', w: 5, h: 3, cost: { wood: 24, stone: 12 }, d: '温馨的小木屋，夜里窗户会亮灯' },
  windmill: { n: '风车', w: 3, h: 3, cost: { wood: 30, stone: 20 }, d: '慢悠悠转动的风车' },
  lighthouse: { n: '灯塔', w: 3, h: 3, cost: { stone: 40, coin: 800 }, d: '夜里照亮海面' },
});

// 作物：grow 是秒数（不浇水也会长，浇着水的时间算双倍）
defineCrops(MOD, {
  radish: { n: '萝卜', seed: 'radishseed', grow: 150, item: 'radish' },
  berry: { n: '草莓', seed: 'berryseed', grow: 260, item: 'berry' },
  pumpkin: { n: '南瓜', seed: 'pumpkinseed', grow: 380, item: 'pumpkin' },
  carrot: { n: '胡萝卜', seed: 'carrotseed', grow: 200, item: 'carrot' },
  tomato: { n: '番茄', seed: 'tomatoseed', grow: 320, item: 'tomato' },
  corn: { n: '玉米', seed: 'cornseed', grow: 450, item: 'corn' },
});

// 工具配方：[工具, 材料, 用途]；斧头和镐一开始就有，弄丢了也能再做
defineToolRecipes(MOD, [
  ['hoe', { wood: 5, stone: 2 }, '开垦土地'], ['can', { wood: 2, stone: 6 }, '给庄稼浇水'], ['sickle', { wood: 2, stone: 4 }, '收获、割草'],
  ['shovel', { wood: 4, stone: 4 }, '挖宝'], ['axe', { wood: 3, stone: 3 }, '砍树'], ['pick', { wood: 3, stone: 3 }, '敲石头'],
]);

// 篝火料理：[成品, 材料]
defineRecipes(MOD, [
  ['grilledfish', { fish: 1, wood: 1 }], ['cocodrink', { coconut: 2 }], ['jam', { berry: 4 }],
  ['veggiesoup', { radish: 1, carrot: 1, tomato: 1 }], ['roastcorn', { corn: 1, wood: 1 }], ['pie', { pumpkin: 1, apple: 2 }],
]);

// 杂货铺：[物品, 一次买几个, 价格]
defineShop(MOD, [['radishseed', 5, 40], ['carrotseed', 5, 70], ['berryseed', 5, 90], ['tomatoseed', 5, 110], ['pumpkinseed', 5, 150], ['cornseed', 5, 210], ['sapling', 1, 120]]);
