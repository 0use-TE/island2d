// 背包格子：东西的数量还是记在 inv（{ 物品: 数量 }）里，这里只管「每样东西放在哪一格」。
// 一共 3 行 × 10 格；快捷栏显示其中一行（Tab 切换），1~0 选这一行的格子。
// 纯函数，Node 里能测（tests/slots.test.mjs）。
export const COLS = 10, ROWS = 3, SIZE = COLS * ROWS;
const HIDE = new Set(['coin']);     // 贝壳币显示在右上角，不占格子

// 按背包里实际有的东西整理格子：用完的格子空出来，新拿到的东西放进第一个空格
export function syncSlots(slots, inv) {
  const s = Array.from({ length: SIZE }, (_, i) => (typeof slots?.[i] === 'string' ? slots[i] : null)), seen = new Set();
  for (let i = 0; i < SIZE; i++) { const k = s[i]; if (!k || HIDE.has(k) || !(inv[k] > 0) || seen.has(k)) s[i] = null; else seen.add(k); }
  for (const k of Object.keys(inv)) {
    if (HIDE.has(k) || !(inv[k] > 0) || seen.has(k)) continue;
    const e = s.indexOf(null); if (e < 0) break;          // 放满了：多出来的种类先不显示（还在 inv 里）
    s[e] = k; seen.add(k);
  }
  return s;
}
// 交换两格（拖到空格就是挪过去）
export function swapSlots(slots, a, b) {
  const s = [...slots]; if (a === b || a < 0 || b < 0 || a >= SIZE || b >= SIZE) return s;
  [s[a], s[b]] = [s[b], s[a]]; return s;
}
// 服务器收存档时用：只留合法的物品名
export function cleanSlots(x) {
  if (!Array.isArray(x)) return null;
  return Array.from({ length: SIZE }, (_, i) => (typeof x[i] === 'string' && /^[a-z]{1,12}$/.test(x[i]) ? x[i] : null));
}
