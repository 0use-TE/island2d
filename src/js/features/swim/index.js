// 游泳：从岸边往水里走就游起来，只露出头和肩膀；上岸自动站起来。
// 游泳时掉体力（离岸远掉得快），体力用完会呛水、掉一颗心，被冲回刚才上岸的地方。地图边上是暗流。
// 体力和爱心由 vitals 模块管；没开 vitals 时游泳不掉体力。说明见 README.md。
import { defineFeature } from '../../core/features.js';
import { TILE, SFX } from '../../util.js';
import { MW, MH } from '../../world.js';
import { SPEED, drain, swimmable } from './logic.js';
import './sandbox.js';

const M = defineFeature({
  id: 'swim',
  name: '游泳',
  status: 'sandbox',
  version: '0.1.0',
  deps: ['base'],
  desc: '走进水里就游泳，上岸自动站起来。游泳掉体力，用完会呛水被冲回岸边。可以游到旁边的小岛。',
  install,
});
export default M;

const DX = [0, -1, 1, 0], DY = [1, 0, 0, -1];

function install(game) {
  const W = game.W;
  game.swimOk = (tx, ty) => swimmable(W.water(tx, ty), tx, ty, MW, MH);
  const wet = (x, y) => W.px(x, y) < 2 && game.swimOk(Math.floor(x / TILE), Math.floor(y / TILE));     // 脚下画出来是水
  const nearLand = (tx, ty) => { for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (W.land(tx + dx, ty + dy)) return true; return false; };
  let shore = { x: W.spawn.x, y: W.spawn.y }, choking = false;

  const splash = p => { game.burst(p.x, p.y - 3, 'water', 7); SFX.splash?.(); };
  function choke() {      // 体力用完：呛水，掉一颗心，被浪冲回刚才上岸的地方
    choking = true; const p = game.p;
    game.ui.toast('呛水了！快回岸上……'); game.vitals.hurt(2, '呛了太多水');
    if (game.vitals.fainting) { choking = false; return; }         // 爱心掉光了：晕倒的流程会把人送回沙滩
    const fade = document.createElement('div'); fade.style.cssText = 'position:fixed;inset:0;background:#0a1a2a;opacity:0;transition:opacity .5s;z-index:1500;pointer-events:none';
    document.body.append(fade); requestAnimationFrame(() => { fade.style.opacity = '.9'; });
    setTimeout(() => {
      p.x = shore.x; p.y = shore.y; p.pose = null; p.speedK = 1; game.vitals.rest(25);
      fade.style.opacity = '0'; setTimeout(() => { fade.remove(); choking = false; }, 600);
    }, 900);
  }

  game.addUpdate(dt => {
    const p = game.p; if (p.pose === 'lie' || game.boat.on || choking) return;
    const inWater = wet(p.x, p.y - 2);
    if (inWater && p.pose !== 'swim') { p.pose = 'swim'; p.speedK = SPEED; p.act = null; splash(p); }
    else if (!inWater && p.pose === 'swim') { p.pose = null; p.speedK = 1; splash(p); }
    if (!inWater) { if (!p.pose) shore = { x: p.x, y: p.y }; return; }
    if (!game.vitals) return;
    game.vitals.tire(drain(nearLand(Math.floor(p.x / TILE), Math.floor(p.y / TILE)), p.mv > 0) * dt);
    if (game.vitals.sp <= 0) choke();
  });

  // ---- 游泳的样子：头和肩膀露在水面上，水下的身子淡淡地透出来；身边一圈水波，游的时候两手轮流划水、身后拖一道白浪
  game.poseDraw.swim = (R, w, cx, cy, t) => {
    const b = R.b, x = w.x - cx, y = w.y - cy, moving = w.mv > 0, bob = Math.round(Math.sin(t * (moving ? 6 : 3)) * .8);
    const wy = y - 3 + bob, top = wy - 18, CUT = 18;                              // 水面高度；角色图第 CUT 行在水面上
    // 水下的身子：淡淡的、偏蓝
    b.globalAlpha = .28; b.drawImage(w.sheet, 0, w.d * 34 + CUT, 20, 6, x - 10, wy, 20, 6); b.globalAlpha = 1;
    b.fillStyle = 'rgba(40,120,180,.35)'; b.fillRect(x - 7, wy, 14, 6);
    // 后半圈水波（在身子后面）
    const ring = (rx, ry, a, front) => { b.globalAlpha = a; b.beginPath(); b.ellipse(x, wy + 1, rx, ry, 0, front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2); b.stroke(); b.globalAlpha = 1; };
    b.strokeStyle = '#e8fbff'; b.lineWidth = 1;
    ring(8, 2.5, .45, false);
    // 露在水面上的头和肩膀
    b.drawImage(w.sheet, 0, w.d * 34, 20, CUT, x - 10, top, 20, CUT);
    // 前半圈水波（盖在身子前面），游的时候再往外扩一圈
    ring(8, 2.5, .9, true);
    const ph = (t * (moving ? 1.6 : .7)) % 1; ring(8 + ph * 7, 2.5 + ph * 2.5, .55 * (1 - ph), true); ring(8 + ph * 7, 2.5 + ph * 2.5, .3 * (1 - ph), false);
    if (moving) {                                                                 // 身后的白浪花
      b.fillStyle = '#ffffff';
      for (let i = 1; i <= 4; i++) { if ((i + Math.floor(t * 10)) % 2) continue; const k = 6 + i * 3, side = i % 2 ? 1 : -1, sx = x - DX[w.d] * k + side * 3 * Math.abs(DY[w.d]), sy = wy + 1 - DY[w.d] * k + side * Math.abs(DX[w.d]); b.fillRect(Math.round(sx), Math.round(sy), 2, 1); }
    }
    // 划水的手：两只手轮流伸出水面，入水的地方溅一点水花
    const sk = w.look?.skin || '#e8b890', ol = '#24181c', st = moving ? Math.floor(t * 5) % 2 : -1;
    const hand = (hx, hy, up) => {
      b.fillStyle = ol; b.fillRect(hx - 1, hy - 1, 4, up ? 4 : 3);
      b.fillStyle = sk; b.fillRect(hx, hy, 2, up ? 2 : 1);
      if (up) { b.fillStyle = '#ffffff'; b.fillRect(hx - 2, hy + 3, 1, 1); b.fillRect(hx + 3, hy + 3, 1, 1); }
    };
    if (w.d === 1 || w.d === 2) { const f = w.d === 1 ? -1 : 1; hand(x + f * (st === 1 ? 9 : 5) - 1, wy - (st === 1 ? 2 : 0), st === 1); }
    else { hand(x - 9, wy - (st === 0 ? 2 : 0), st === 0); hand(x + 7, wy - (st === 1 ? 2 : 0), st === 1); }
  };
}
