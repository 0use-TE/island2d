// 生命值和体力的规则。纯函数，不碰画面，Node 里能测。
// 生命值：10 点 = 5 颗爱心（1 点是半颗）。体力：0~100。
export const HP_MAX = 10, SP_MAX = 100;
export const TOOL_COST = 3;        // 挥一下工具
export const SP_REGEN = 6;         // 在岸上、没在干活时每秒回多少体力
export const HP_REGEN_T = 40;      // 体力在一半以上时，每隔多少秒回半颗心

// 能吃的东西：sp 体力，hp 生命值（半颗心为 1）
export const EAT = {
  coconut: { sp: 25, hp: 1 }, apple: { sp: 15, hp: 1 }, berry: { sp: 8 }, radish: { sp: 12 }, carrot: { sp: 12 },
  tomato: { sp: 10 }, corn: { sp: 15 }, pumpkin: { sp: 30, hp: 2 }, grilledfish: { sp: 35, hp: 3 },
};

const num = (v, max, d) => (Number.isFinite(v) ? Math.max(0, Math.min(max, v)) : d);
export const fresh = () => ({ hp: HP_MAX, sp: SP_MAX });
export const clean = s => ({ hp: Math.round(num(s?.hp, HP_MAX, HP_MAX)), sp: num(s?.sp, SP_MAX, SP_MAX) });

// 过了 dt 秒。rest：能回体力（在岸上、没干活）。t 是回血的计时，存在 s.t 里（不进存档）
export function tick(s, dt, { rest }) {
  const o = { ...s, t: s.t || 0 };
  if (rest) o.sp = Math.min(SP_MAX, o.sp + SP_REGEN * dt);
  if (o.hp < HP_MAX && o.sp >= SP_MAX / 2) { o.t += dt; if (o.t >= HP_REGEN_T) { o.t = 0; o.hp++; } } else o.t = 0;
  return o;
}
export const tire = (s, n) => ({ ...s, sp: Math.max(0, s.sp - n) });
export const hurt = (s, n) => ({ ...s, hp: Math.max(0, s.hp - n) });
export const canWork = s => s.sp >= TOOL_COST;
// 吃一样东西：不能吃的、已经饱了的返回 null
export function eat(s, k) {
  const e = EAT[k]; if (!e) return null;
  if (s.sp >= SP_MAX && (!e.hp || s.hp >= HP_MAX)) return null;
  return { ...s, sp: Math.min(SP_MAX, s.sp + (e.sp || 0)), hp: Math.min(HP_MAX, s.hp + (e.hp || 0)) };
}
// 爱心怎么画：每颗是 'full' / 'half' / 'empty'
export const hearts = hp => Array.from({ length: HP_MAX / 2 }, (_, i) => (hp >= i * 2 + 2 ? 'full' : hp === i * 2 + 1 ? 'half' : 'empty'));
