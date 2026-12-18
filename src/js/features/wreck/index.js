// 沉船模块：开局在沙滩上醒来，海上搁浅着海鸥号，冲上岸的残骸能翻出第一批工具和材料。
// 切片 1「新开局」的第一步。说明见 README.md。
import { defineFeature } from '../../core/features.js';
import { TILE } from '../../util.js';
import { MW } from '../../world.js';
import { SFX } from '../../util.js';
import { ITEMS } from '../../core/registry.js';
import { placeDebris, placeShip, search, clean, fresh, DEBRIS, takeKey } from './logic.js';
import { debrisArt, shipArt, foamArt, ringArt } from './art.js';
import './data.js';
import './sandbox.js';

const M = defineFeature({
  id: 'wreck',
  name: '沉船残骸',
  status: 'main',
  version: '0.1.0',
  systems: ['04', '12'],
  deps: ['base'],
  saveVersion: 1,
  desc: '沙滩上醒来，海上是搁浅的海鸥号；翻找冲上岸的 4 处残骸，拿到斧头、镐和第一批材料。',
  install,
});
export default M;

let art = null;
const getArt = () => art || (art = { debris: Object.fromEntries(DEBRIS.map(d => [d.id, debrisArt(d.id)])), ship: shipArt(), ring: ringArt().canvas(), foam: [foamArt(0), foamArt(1)] });

function install(game) {
  const W = game.W;
  let state = clean(game.modData(M) || fresh());
  const spawnT = [Math.floor(W.spawn.x / TILE), Math.floor((W.spawn.y - 3) / TILE)];
  const piles = placeDebris(W.beach, (tx, ty) => W.walk(tx, ty) && !game.obj(ty * MW + tx) && !game.structAt(tx, ty) && !(tx === spawnT[0] && ty === spawnT[1]));
  const ship = placeShip(W.beach, (tx, ty) => W.sea(tx, ty));
  // 还在沙滩上的：个人的看自己的存档，共享的看全岛「已拿走」表
  const left = () => piles.filter(d => d.shared ? !game.taken.has(takeKey(d.id)) : !state.done.includes(d.id));
  // 抓着漂上岸的救生圈：就在醒来的地方旁边（开场动画最后一镜漂向的就是这里）
  const ring = { x: W.spawn.x + 14, y: W.spawn.y + 2 };
  const ringT = [Math.floor(ring.x / TILE), Math.floor((ring.y - 3) / TILE)];
  game.wreck = { piles, ship, ring, get state() { return state; } };   // 给训练场和调试看

  const asking = new Set();
  game.addInteractable({
    find(tx, ty) {
      const d = left().find(d => d.tx === tx && d.ty === ty);
      if (d) return { label: `翻找${d.n}`, d };
      if (tx === ringT[0] && ty === ringT[1]) return { label: '看看救生圈', ring: 1 };
      return null;
    },
    use(r) {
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

  // 别人翻走了共享的残骸：在我这边也消失，告诉我一声
  game.events.on('island:take', ({ key, nick }) => {
    const d = piles.find(x => x.shared && takeKey(x.id) === key);
    if (d) game.ui.toast(`${nick} 翻走了沙滩上的${d.n}`);
  });

  // 第一次进岛：开场放完，人躺在沙滩上（昏迷着漂上来的），过一会儿自己醒，按键也能提前醒
  game.events.on('island:first', () => {
    const p = game.p; p.pose = 'lie'; p.d = 0; hinted = true;
    let up = false; const t0 = performance.now();
    const wake = () => {
      if (up) return; up = true; removeEventListener('keydown', key, true); removeEventListener('pointerdown', key, true);
      p.pose = null; game.burst(p.x, p.y - 2, 'dirt', 6);
      game.ui.toast('醒来的时候，雨已经停了。');
      if (!state.done.length) setTimeout(() => game.ui.toast('沙滩上散着沉船冲上来的东西，过去翻翻看（按 E）'), 3200);
    };
    const key = () => { if (performance.now() - t0 > 1500) wake(); };   // 刚放完别被连按的键直接跳过
    addEventListener('keydown', key, true); addEventListener('pointerdown', key, true);
    setTimeout(wake, 4000);
  });

  let hinted = false;
  game.addDraw((R, E) => {
    const A = getArt(), b = R.b, t = game.T0;
    if (!hinted) { hinted = true; if (!state.done.length) setTimeout(() => game.ui.toast('沙滩上散着沉船冲上来的东西，过去翻翻看（按 E）'), 1200); }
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
