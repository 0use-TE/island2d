// 事件：模块之间通过事件打交道，不直接改对方的代码。
// 比如图鉴想知道「收获了什么」，就监听 harvest，而不是去改农业的代码。
//
// 现在会发出的事件（payload 都是普通对象）：
//   item:gain   { k, n }        背包里多了东西（采集、收获、买、做出来……都会走这里）
//   item:spend  { cost }        付出材料或贝壳币
//   craft       { k }           做出一件工具
//   cook        { k }           做出一道料理
//   harvest     { k, n, i }     收获作物（i 是格子编号）
//   build       { k, x, y }     放下一个建筑
//   island:take { key, by, nick } 别的玩家拿走了全岛只有一份的东西（见 game.take）
//   wreck:search { id, loot, shared } 翻了一处沉船残骸
//   island:first {}             这个玩家第一次进这座岛，开场动画刚放完
//   tool:use    { tool }        挥了一下工具（斧头、镐……）
//   vitals      { hp, sp }      生命值或体力变了（见 features/vitals）
//   grass:cut   { i, tx, ty }   用镰刀割掉一丛草
//   sleep       {}              自己在帐篷里睡到了天亮
//   camp:fix    { k }           修好了营地的帐篷（tent）或生起了篝火（fire）（见 features/camp）
//   camp:night1 {}              第一次在帐篷里睡过一晚
//   tree:fell   { i, tx, ty, v } 砍倒一棵树（v 是树的种类）
//   rock:break  { i, tx, ty, ore } 敲碎一块石头（ore：带矿的）
// 新增事件时在这里补一行说明。
export class Bus {
  constructor() { this.h = new Map(); }
  on(type, fn) { if (!this.h.has(type)) this.h.set(type, new Set()); this.h.get(type).add(fn); return () => this.h.get(type)?.delete(fn); }
  emit(type, payload) {
    for (const fn of this.h.get(type) || []) {
      try { fn(payload); } catch (e) { console.error(`事件 ${type} 的处理出错了`, e); }   // 一个模块出错不影响别的模块
    }
  }
}
