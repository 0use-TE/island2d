// 训练场场景：模块在这里登记「怎么单独测我」。Studio 的训练场列出所有场景，点开就是一局只在内存里的游戏。
//   { id, feature, name, desc, systems: ['06'], inv: {...}, clock: 分钟, seed, setup(game, tools) }
// setup 在游戏建好之后调用，可以摆好测试用的田、建筑等；tools 里有调试用的函数（见 studio-sandbox.js）。
export const SCENES = new Map();
export function defineScene(s) {
  if (SCENES.has(s.id)) throw new Error('训练场场景 id 重复：' + s.id);
  SCENES.set(s.id, { systems: [], inv: {}, clock: 480, seed: 20261217, desc: '', ...s });
}
