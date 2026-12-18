// 营地的像素画：塌掉的帐篷、冷掉的篝火石。修好的帐篷、生着的篝火直接用 art.js 里的 tent / campfire / flames。
import { P, PAL } from '../../art.js';

// 塌掉的帐篷（和修好的一样 52×44，底边对齐）：帆布瘫成一团，一根支杆斜着、一根倒在地上，边上撕了几道口子
export function brokenTent() {
  const p = new P(52, 44), C = ['#8a5a32', '#c8884a', '#e8a860', '#f4c890'];
  const pole = '#a08060';
  p.line(9, 41, 27, 13, pole); p.line(10, 41, 28, 13, '#7a5a3a');                 // 还斜立着的那根支杆（在帆布后面）
  for (let y = 18; y < 41; y++) {                                                   // 瘫下来的帆布：左高右低，像被风压扁
    const t = (y - 18) / 22, hw = 5 + t * 20, cx = 24 + t * 2;
    for (let x = Math.round(cx - hw); x <= cx + hw; x++) {
      const s = (x - cx) / hw, top = 18 + Math.max(0, (x - 26) * .55) + Math.abs(Math.sin(x * .7)) * 1.5;   // 右边塌得更低，上沿起伏
      if (y < top) continue;
      const fold = Math.sin(x * .45 + y * .2) > .75;                                // 褶子
      p.set(x, y, fold ? C[0] : s < -.45 ? C[3] : s < .2 ? C[2] : C[1]);
    }
  }
  for (const [x, y, l] of [[18, 30, 5], [33, 33, 4], [26, 37, 3]]) p.line(x, y, x + 2, y + l, '#5a3a22');   // 撕破的口子
  p.rect(13, 34, 4, 3, '#d8b890'); p.rect(13, 34, 4, 1, '#f0d8b0');                // 一块旧补丁
  p.line(30, 41, 49, 38, pole); p.line(30, 42, 49, 39, '#7a5a3a');                   // 倒在地上的另一根支杆
  p.rect(1, 41, 2, 2, '#6a4a2a'); p.rect(49, 41, 2, 2, '#6a4a2a');                 // 还钉在地上的木桩
  p.line(2, 41, 10, 36, '#c8b898');                                                 // 松掉的拉绳
  p.outline(PAL.ol); return p.canvas();
}

// 冷掉的篝火：一圈石头，中间是烧黑的木头和灰（和生着的 campfire 一样 16×14）
export function coldFire() {
  const p = new P(16, 14), S = PAL.stone;
  p.ell(8, 9, 5, 2.6, '#4a4040'); p.ell(8, 9, 3, 1.5, '#6a6060');                  // 灰
  p.line(4, 10, 11, 8, '#2a1e18'); p.line(5, 8, 12, 10, '#3a2a20');                 // 烧黑的木头
  for (let a = 0; a < 6.28; a += .8) p.ell(8 + Math.cos(a) * 6, 9 + Math.sin(a) * 3.2, 1.8, 1.4, a > 3.14 ? S[3] : S[2]);
  p.outline(PAL.ol); return p.canvas();
}
