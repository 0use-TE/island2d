// 沉船模块：开局在沙滩上醒来，海上搁浅着海鸥号，冲上岸的残骸能翻出第一批工具和材料。
// 切片 1「新开局」的第一步。说明见 README.md。
import { defineFeature } from '../../core/features.js';
import { TILE } from '../../util.js';
import { MW } from '../../world.js';
import { SFX, tone } from '../../util.js';
import { ITEMS } from '../../core/registry.js';
import { placeDebris, placeShip, search, clean, fresh, DEBRIS, takeKey } from './logic.js';
import { debrisArt, shipArt, foamArt, ringArt, crabArt } from './art.js';
import './data.js';
import './sandbox.js';

const M = defineFeature({
  id: 'wreck',
  name: '沉船残骸',
  status: 'main',
  version: '0.2.0',
  systems: ['04', '12'],
  deps: ['base'],
  saveVersion: 1,
  desc: '沙滩上醒来，海上是搁浅的海鸥号；翻找冲上岸的 4 处残骸，拿到斧头、镐、镰刀和第一批材料。',
  install,
});
export default M;

let art = null;
const getArt = () => art || (art = { debris: Object.fromEntries(DEBRIS.map(d => [d.id, debrisArt(d.id)])), ship: shipArt(), ring: ringArt().canvas(), crab: [0, 1, 2].map(crabArt), foam: [foamArt(0), foamArt(1)] });

function install(game) {
  const W = game.W;
  let state = clean(game.modData(M) || fresh());
  const spawnT = [Math.floor(W.spawn.x / TILE), Math.floor((W.spawn.y - 3) / TILE)];
  const piles = placeDebris(W.beach, (tx, ty) => W.walk(tx, ty) && !game.obj(ty * MW + tx) && !game.structAt(tx, ty) && !(tx === spawnT[0] && ty === spawnT[1]));
  const ship = placeShip(W.beach, (tx, ty) => W.sea(tx, ty));
  // 还在沙滩上的：个人的看自己的存档，共享的看全岛「已拿走」表
  const left = () => piles.filter(d => d.shared ? !game.taken.has(takeKey(d.id)) : !state.done.includes(d.id));
  // 抓着漂上岸的救生圈：就在醒来的地方旁边（开场动画最后一镜漂向的就是这里）
  const ring = { x: W.spawn.x - 34, y: W.spawn.y + 4 };      // 脚那一头；头那边留给螃蟹
  const ringT = [Math.floor(ring.x / TILE), Math.floor((ring.y - 3) / TILE)];
  game.wreck = { piles, ship, ring, get state() { return state; } };   // 给训练场和调试看

  const asking = new Set();
  game.addInteractable({
    // exact：只看这一格（鼠标点、悬停用）。平时人站在旁边一格就算，不用正对着
    find(tx, ty, wx, wy, exact) {
      const at = (x, y) => {
        const d = left().find(d => d.tx === x && d.ty === y);
        if (d) return { label: `翻找${d.n}`, d, x: d.tx * TILE + 8, top: d.ty * TILE + 15 - getArt().debris[d.id].height };   // top：E 键画在图的顶上
        if (x === ringT[0] && y === ringT[1]) return { label: '看看救生圈', ring: 1, x: ring.x, top: ring.y - 12 };
        return null;
      };
      const r = at(tx, ty); if (r || exact || game.clickTile) return r;
      const p = game.p, px = Math.floor(p.x / TILE), py = Math.floor((p.y - 3) / TILE);
      let best = null, bd = 9;
      for (const [x, y] of [...left().map(d => [d.tx, d.ty]), ringT]) {
        const dx = x - px, dy = y - py; if (Math.abs(dx) > 1 || Math.abs(dy) > 1) continue;
        const dd = dx * dx + dy * dy - (dx === p.fx && dy === p.fy ? 1 : 0);   // 一样近时，优先面朝的那个
        if (dd < bd) { bd = dd; best = [x, y]; }
      }
      return best && at(...best);
    },
    use(r) {
      const [x, y] = r.ring ? ringT : [r.d.tx, r.d.ty], p = game.p;      // 转过去对着它
      game.face(Math.sign(x - Math.floor(p.x / TILE)), Math.sign(y - Math.floor((p.y - 3) / TILE)));
      if (r.ring) return game.ui.toast('就是抓着它漂上岸的。上面印着「海鸥号」');
      game.act(.6, null, async () => {
        const d = r.d; let loot;
        if (d.shared) {   // 全岛一份：先问服务器，被别人抢先就算了
          if (asking.has(d.id)) return; asking.add(d.id);      // 等服务器回话时别重复问
          const t = await game.take(takeKey(d.id)); asking.delete(d.id);
          if (!t.ok) return game.ui.toast(t.by ? `${d.n}已经被${game.nk?.(t.by) || t.by}翻走了` : '网络不太好，等一下再试');
          loot = { ...d.loot };
        } else {
          const res = search(state, d.id); if (!res.loot) return;
          state = res.state; game.setModData(M, state); loot = res.loot;
        }
        const res = { loot, debris: d };
        for (const [k, n] of Object.entries(res.loot)) game.give(k, n);
        game.burst(d.tx * TILE + 8, d.ty * TILE + 10, 'dirt', 8); SFX.pick();
        const got = Object.entries(res.loot).map(([k, n]) => n > 1 ? `${ITEMS[k].n}×${n}` : ITEMS[k].n).join('、');
        game.ui.toast(`${res.debris.say}（${got}）`);
        if (res.loot.axe) game.select('axe', true);
        game.events.emit('wreck:search', { id: d.id, loot, shared: !!d.shared });
        game.save();
        if (!left().length) setTimeout(() => game.ui.toast('残骸都翻完了。去砍点树、敲点石头吧'), 2600);
      }, .6, 5);
    },
  });

  // 残骸和救生圈挡路：人得绕过去（翻走了就不挡了）
  game.addBlocker((tx, ty) => (tx === ringT[0] && ty === ringT[1]) || left().some(d => d.tx === tx && d.ty === ty));

  // 别人翻走了共享的残骸：在我这边也消失，告诉我一声
  game.events.on('island:take', ({ key, nick }) => {
    const d = piles.find(x => x.shared && takeKey(x.id) === key);
    if (d) game.ui.toast(`${nick} 翻走了沙滩上的${d.n}`);
  });

  // 第一次进岛：开场放完，人躺在沙滩上昏迷着（闪电白光褪掉后就是这个画面）。
  // 一只螃蟹从海里横着爬过来，钳子一夹，人疼醒跳起来，螃蟹逃回海里。按键可以快进到夹那一下
  let crab = null;
  const PINCH = 4.2;
  game.events.on('island:first', () => {
    const p = game.p; p.pose = 'lie'; p.d = 0; hinted = true;
    const t0 = game.T0, head = { x: p.x + 16, y: p.y - 6 };      // 躺着头朝右，螃蟹去夹脑袋旁边
    crab = { t0, x: head.x + 30, y: head.y + 40, head, woke: false, run: 0 };
    const key = () => { if (game.T0 - crab.t0 > 1 && game.T0 - crab.t0 < PINCH - .6) crab.t0 = game.T0 - (PINCH - .6); };
    addEventListener('keydown', key, true); addEventListener('pointerdown', key, true);
    crab.unbind = () => { removeEventListener('keydown', key, true); removeEventListener('pointerdown', key, true); };
  });
  const crabStep = () => {
    const c = crab, t = game.T0 - c.t0, p = game.p;
    if (t < 1.4) return;                                             // 先安静地躺一会儿
    if (t < PINCH) {                                                 // 横着爬过来
      const k = Math.min(1, (t - 1.4) / (PINCH - 1.8)); c.x = c.head.x + 30 - k * 24; c.y = c.head.y + 40 - k * 38; c.f = (t * 8 | 0) % 2; return;
    }
    if (!c.woke) {                                                   // 咔！夹一下
      c.woke = true; c.f = 2; c.unbind();
      tone(1400, .05, 'square', .06); tone(900, .06, 'square', .05, .5, .06);
      game.ui.toast('哎哟！');
    }
    if (t > PINCH + .5 && p.pose) {                                  // 疼得跳起来
      p.pose = null; p.d = 1; game.burst(p.x, p.y - 2, 'dirt', 8); SFX.pick?.();
      setTimeout(() => game.ui.toast('醒来的时候，雨已经停了。'), 900);
      if (!state.done.length) setTimeout(() => game.ui.toast('沙滩上散着沉船冲上来的东西，过去翻翻看（按 E）'), 4200);
    }
    if (t > PINCH + .7) { c.run += 1 / 60; c.x += 1.6; c.y += 1.1; c.f = (t * 12 | 0) % 2; }   // 螃蟹吓得逃回海里
    if (t > PINCH + 3) crab = null;
  };

  let hinted = false;
  game.addDraw((R, E) => {
    const A = getArt(), b = R.b, t = game.T0;
    if (!hinted) { hinted = true; if (!state.done.length) setTimeout(() => game.ui.toast('沙滩上散着沉船冲上来的东西，过去翻翻看（按 E）'), 1200); }
    if (crab) {
      crabStep();
      if (crab) { const c = crab, im = A.crab[c.f | 0], x = Math.round(c.x - im.width / 2 - R.cx), y = Math.round(c.y - im.height - R.cy);
        E.push({ y: c.y, f: () => b.drawImage(im, x, y) });
        if (c.woke && game.T0 - c.t0 < PINCH + .5) E.push({ y: 1e9, f: () => {      // 头上冒个「!」
          const hx = Math.round(c.head.x - 11 - R.cx), hy = Math.round(c.head.y - 22 - R.cy);
          b.fillStyle = '#2a1a10'; b.fillRect(hx - 1, hy - 1, 4, 9); b.fillStyle = '#fff8d0'; b.fillRect(hx, hy, 2, 4); b.fillRect(hx, hy + 5, 2, 2);
        } }); }
    }
    if (ship) {
      const im = A.ship, x = Math.round(ship.tx * TILE + 8 - im.width / 2 - R.cx), y = Math.round((ship.ty + 1) * TILE - im.height + 6 - R.cy);
      if (x < R.bw + 20 && x + im.width > -20 && y < R.bh + 20 && y + im.height > -20)
        E.push({ y: (ship.ty + 1) * TILE, f: () => { b.drawImage(im, x, y); b.drawImage(A.foam[Math.floor(t * 1.5) & 1], x, y); } });
    }
    { const im = A.ring, x = Math.round(ring.x - im.width / 2 - R.cx), y = Math.round(ring.y - im.height + 3 - R.cy);
      if (x < R.bw + 20 && x + im.width > -20 && y < R.bh + 20 && y + im.height > -20) E.push({ y: ring.y - 8, f: () => b.drawImage(im, x, y) }); }
    for (const d of left()) {
      const im = A.debris[d.id], sx = d.tx * TILE - R.cx, sy = d.ty * TILE - R.cy;
      if (sx < -30 || sx > R.bw + 30 || sy < -30 || sy > R.bh + 30) continue;
      b.drawImage(R.art.sh.m, Math.round(sx), Math.round(sy + 12));
      const x = Math.round(sx + 8 - im.width / 2), y = Math.round(sy + 15 - im.height);
      E.push({ y: (d.ty + 1) * TILE - 2, f: () => {
        b.drawImage(im, x, y);
        const a = Math.sin(t * 3 + d.tx) ; if (a > .3) { b.globalAlpha = a; b.fillStyle = '#fff8d0'; const gx = x + im.width - 3, gy = y + 1; b.fillRect(gx - 1, gy, 3, 1); b.fillRect(gx, gy - 1, 1, 3); b.globalAlpha = 1; }   // 一闪一闪：这里能翻
      } });
    }
  });
}
