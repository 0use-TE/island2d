// 功能开关：每个功能模块登记一份说明（manifest），决定它出现在哪里。
//   status: 'main'    主线（正式游戏）和训练场都有
//           'sandbox' 只在训练场（Studio 里）有，正式游戏看不到
//           'off'     哪里都没有
// 「加进主线」= 把 status 从 'sandbox' 改成 'main'，不用搬代码；主线出问题就改回去。
//
// 升级相关字段：
//   version      模块自己的版本号，改了玩法就加
//   core         需要的核心接口版本；和 CORE_API 对不上的模块不会启用，避免核心升级后旧模块悄悄出错
//   saveVersion  模块存档格式的版本号；改了存档格式就加 1，并在 migrate 里写怎么从旧格式升上来（见 save.js）
export const CORE_API = 1;

export const FEATURES = new Map();   // id → manifest
let mode = 'main';                   // 'main' 正式游戏 | 'sandbox' 训练场

export function defineFeature(m) {
  if (!m.id || !/^[a-z][a-z0-9-]*$/.test(m.id)) throw new Error('功能模块的 id 只能用小写字母、数字和横线：' + m.id);
  if (FEATURES.has(m.id)) throw new Error('功能模块 id 重复：' + m.id);
  if (!['main', 'sandbox', 'off'].includes(m.status)) throw new Error(`模块 ${m.id} 的 status 不对：${m.status}`);
  FEATURES.set(m.id, { version: '0.1.0', core: CORE_API, saveVersion: 1, systems: [], deps: [], ...m });
  return FEATURES.get(m.id);
}
export const setMode = m => { mode = m; };
export const getMode = () => mode;

// 这个模块现在能不能用：状态对、核心接口版本对、依赖的模块也都能用
export function isOn(id, seen = new Set()) {
  const m = FEATURES.get(id); if (!m || seen.has(id)) return false; seen.add(id);
  if (m.core !== CORE_API) return false;
  if (m.status === 'off' || (m.status === 'sandbox' && mode !== 'sandbox')) return false;
  return m.deps.every(d => isOn(d, new Set(seen)));      // seen 只记这一条依赖链（防循环）；兄弟依赖共用同一个下层模块不算循环
}
// 启用的模块按依赖顺序装到游戏里（manifest.install(game)）
export function installFeatures(game) {
  const done = new Set();
  const go = id => {
    if (done.has(id) || !isOn(id)) return; done.add(id);
    const m = FEATURES.get(id); m.deps.forEach(go);
    try { m.install?.(game); } catch (e) { console.error(`模块 ${id} 装载失败`, e); }
  };
  for (const id of FEATURES.keys()) go(id);
  return [...done];
}
