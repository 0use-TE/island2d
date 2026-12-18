// 生命值和体力的规则。纯函数，不碰画面，Node 里能测。
// 生命值：10 点 = 5 颗爱心（1 点是半颗）。体力：0~100。
export const HP_MAX = 10, SP_MAX = 100;
export const TOOL_COST = 3;        // 挥一下工具
export const SP_REGEN = 6;         // 没有营地时（营地模块没开）：在岸上、没在干活时每秒回多少体力，能回满
// 有营地时：站着歇只能回一点，想回满得吃东西、烤火或睡觉
export const REST = { day: { rate: 2, cap: 40 }, night: { rate: 0, cap: 0 }, fire: { rate: 5, cap: 100 } };
export const SLEEP_HP = 4;         // 睡一觉回几点生命值（两颗心）
export const HP_REGEN_T = 40;      // 体力在一半以上时，每隔多少秒回半颗心

// 能吃的东西：sp 体力，hp 生命值（半颗心为 1）
// 生的回得少，篝火做熟的回得多
export const EAT = {
  coconut: { sp: 15, hp: 1 }, apple: { sp: 12, hp: 1 }, berry: { sp: 8 }, radish: { sp: 12 }, carrot: { sp: 12 },
  tomato: { sp: 10 }, corn: { sp: 15 }, pumpkin: { sp: 25, hp: 1 }, fish: { sp: 8 },
  grilledfish: { sp: 50, hp: 3 }, cocodrink: { sp: 35, hp: 1 }, jam: { sp: 30, hp: 1 }, roastcorn: { sp: 45, hp: 2 }, veggiesoup: { sp: 70, hp: 4 }, pie: { sp: 80, hp: 4 },
};

const num = (v, max, d) => (Number.isFinite(v) ? Math.max(0, Math.min(max, v)) : d);
export const fresh = () => ({ hp: HP_MAX, sp: SP_MAX });
export const clean = s => ({ hp: Math.round(num(s?.hp, HP_MAX, HP_MAX)), sp: num(s?.sp, SP_MAX, SP_MAX) });

// 过了 dt 秒。rest：能回体力（在岸上、没干活）；rate / cap：每秒回多少、最多回到多少（不给就是没有营地时的老规则）。
// t 是回血的计时，存在 s.t 里（不进存档）
export function tick(s, dt, { rest, rate = SP_REGEN, cap = SP_MAX }) {
  const o = { ...s, t: s.t || 0 };
  if (rest && o.sp < cap) o.sp = Math.min(cap, o.sp + rate * dt);
  if (o.hp < HP_MAX && o.sp >= SP_MAX / 2) { o.t += dt; if (o.t >= HP_REGEN_T) { o.t = 0; o.hp++; } } else o.t = 0;
  return o;
}
export const tire = (s, n) => ({ ...s, sp: Math.max(0, s.sp - n) });
export const hurt = (s, n) => ({ ...s, hp: Math.max(0, s.hp - n) });
// 有营地时现在该怎么回：烤着火 / 白天 / 夜里
export const restRule = ({ warm, night }) => (warm ? REST.fire : night ? REST.night : REST.day);
// 睡了一觉：体力回满，回两颗心
export const sleep = s => ({ ...s, sp: SP_MAX, hp: Math.min(HP_MAX, s.hp + SLEEP_HP) });
export const canWork = s => s.sp >= TOOL_COST;
// 吃一样东西：不能吃的、已经饱了的返回 null
export function eat(s, k) {
  const e = EAT[k]; if (!e) return null;
  if (s.sp >= SP_MAX && (!e.hp || s.hp >= HP_MAX)) return null;
  return { ...s, sp: Math.min(SP_MAX, s.sp + (e.sp || 0)), hp: Math.min(HP_MAX, s.hp + (e.hp || 0)) };
}
// 爱心怎么画：每颗是 'full' / 'half' / 'empty'
export const hearts = hp => Array.from({ length: HP_MAX / 2 }, (_, i) => (hp >= i * 2 + 2 ? 'full' : hp === i * 2 + 1 ? 'half' : 'empty'));
