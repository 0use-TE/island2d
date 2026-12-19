export const ROPE_FIBER = 3;                  // 几根草纤维搓一根绳子
export const WARM_R = 3;                      // 篝火几格内算「烤着火」

// 搓绳子：返回能搓几根（一次搓一根）
export const ropesFrom = fiber => Math.floor((fiber || 0) / ROPE_FIBER);
// 割一丛草掉几根草纤维：r 是 0~1 的随机数
export const fiberDrop = r => (r < .35 ? 2 : 1);
// 离篝火够不够近（像素坐标，TILE 由调用方给）
export function warm(px, py, fire, tile) {
  const fx = (fire.x + .5) * tile, fy = (fire.y + .5) * tile;
  return (px - fx) ** 2 + (py - fy) ** 2 <= (WARM_R * tile) ** 2;
}

// 存档（每个玩家一份）：{ night1: 睡过第一晚了吗, hints: 看过的提示 }
export const fresh = () => ({ night1: false, hints: [] });
export const clean = s => ({ night1: !!s?.night1, hints: [...new Set((Array.isArray(s?.hints) ? s.hints : []).filter(h => typeof h === 'string' && h.length < 20))].slice(0, 20) });
