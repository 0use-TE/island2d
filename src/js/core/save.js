// 模块存档：每个模块的数据放在自己的一格里，带版本号，互不干扰。
//   存档里的样子：mods: { farming: { v: 2, data: {...} }, ... }
//
// 升级规则：
// - 模块改了存档格式：manifest.saveVersion 加 1，在 manifest.migrate 里补一步「从 v-1 升到 v」。
// - 读档时从存档里的版本一步一步升到当前版本；每一步都是纯函数，测试里能单独测。
// - 存档比代码还新（别人用新版本存的），不动它，返回 null，由调用方决定怎么处理。
// - 开发期（上线前）可以不写 migrate：缺了某一步就当没有存档，模块从头开始。
export function readModSave(manifest, slot) {
  const want = manifest.saveVersion || 1;
  if (!slot || typeof slot !== 'object') return { data: null, v: want, fresh: true };
  let v = slot.v | 0, data = slot.data;
  if (v > want) return null;
  while (v < want) {
    const step = manifest.migrate?.[v];      // migrate: { 1: data => 升到 v2 的数据, 2: ... }
    if (!step) return { data: null, v: want, fresh: true, dropped: v };
    data = step(data); v++;
  }
  return { data, v, fresh: false };
}
export const writeModSave = (manifest, data) => ({ v: manifest.saveVersion || 1, data });
