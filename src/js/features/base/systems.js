// 老代码里已经有、但按切片计划先不开放给玩家的系统。代码还在 game.js / actions.js，靠这里的开关挡住入口。
// 轮到哪个切片，就把对应的 status 从 'sandbox' 改成 'main'（训练场里一直能用，方便试）。
import { defineFeature } from '../../core/features.js';

defineFeature({ id: 'building', name: '建造', status: 'sandbox', systems: ['09'], deps: ['base'], desc: 'B 键 / 菜单里的建造。帐篷、篝火、睡觉、做饭都靠它，所以一起先关着。' });
defineFeature({ id: 'fishing', name: '钓鱼', status: 'sandbox', systems: ['05'], deps: ['base'], desc: '对着水按 E 钓鱼（现在不用鱼竿）。按切片计划先不开放。' });
defineFeature({ id: 'crafting', name: '制作工具', status: 'sandbox', systems: ['08'], deps: ['base'], desc: 'K 键 / 菜单里的制作。锄头、水壶、镰刀、铲子都靠它，所以种田、挖宝也一起先关着。' });
