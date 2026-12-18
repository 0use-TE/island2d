// 游泳的规则。纯函数，Node 里能测。
export const SPEED = .6;        // 游泳速度是走路的几倍
export const EDGE = 3;          // 地图边上这么多格是暗流，游不过去
// 每秒掉多少体力：离岸近（两格内有陆地）掉得慢，远了掉得快；不动（踩水）省一点
export function drain(nearLand, moving) { return (nearLand ? 1.5 : 4.5) * (moving ? 1 : .6); }
// 这一格能不能游：是水，并且不在地图边上的暗流里
export function swimmable(isWater, tx, ty, mw, mh) { return isWater && tx >= EDGE && ty >= EDGE && tx < mw - EDGE && ty < mh - EDGE; }
