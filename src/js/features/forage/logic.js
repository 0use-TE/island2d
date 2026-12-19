// 野外掉落的规则（纯函数，Node 里能测）
// 树苗：砍倒的第一棵树一定掉，之后每棵 20%。
// 燧石：每块敲碎的石头 25%；连着 3 块没出，第 4 块一定出（不让人一直敲不到）。
export const SAPLING_CHANCE = .2;
export const FLINT_CHANCE = .25;
export const FLINT_PITY = 3;          // 连着这么多块没出，下一块保底

export const fresh = () => ({ trees: 0, dry: 0 });   // trees：砍倒过几棵；dry：连着几块石头没出燧石
export const clean = s => ({ trees: Math.max(0, s?.trees | 0), dry: Math.max(0, s?.dry | 0) });

// 砍倒一棵树：返回 { state, sapling }
export function fellTree(state, rnd) {
  const sapling = state.trees === 0 || rnd < SAPLING_CHANCE ? 1 : 0;
  return { state: { ...state, trees: state.trees + 1 }, sapling };
}

// 敲碎一块石头：返回 { state, flint }
export function breakRock(state, rnd) {
  const flint = state.dry >= FLINT_PITY || rnd < FLINT_CHANCE ? 1 : 0;
  return { state: { ...state, dry: flint ? 0 : state.dry + 1 }, flint };
}
