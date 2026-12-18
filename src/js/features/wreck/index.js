// 沉船模块：开局在沙滩上醒来，海上搁浅着海鸥号，冲上岸的残骸能翻出第一批工具和材料。
// 切片 1「新开局」的第一步。说明见 README.md。
import { defineFeature } from '../../core/features.js';
import { TILE } from '../../util.js';
import { MW } from '../../world.js';
import { SFX } from '../../util.js';
import { ITEMS } from '../../core/registry.js';
import { placeDebris, placeShip, search, clean, fresh, DEBRIS, takeKey } from './logic.js';
import { debrisArt, shipArt, foamArt, lifeboatArt } from './art.js';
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
const getArt = () => art || (art = { debris: Object.fromEntries(DEBRIS.map(d => [d.id, debrisArt(d.id)])), ship: shipArt(), boat: lifeboatArt().canvas(), foam: [foamArt(0), foamArt(1)] });

function install(game) {
  const W = game.W;
  let state = clean(game.modData(M) || fresh());
  const spawnT = [Math.floor(W.spawn.x / TILE), Math.floor((W.spawn.y - 3) / TILE)];
  const piles = placeDebris(W.beach, (tx, ty) => W.walk(tx, ty) && !game.obj(ty * MW + tx) && !game.structAt(tx, ty) && !(tx === spawnT[0] && ty === spawnT[1]));
  const ship = placeShip(W.beach, (tx, ty) => W.sea(tx, ty));
  // 还在沙滩上的：个人的看自己的存档，共享的看全岛「已拿走」表
  const left = () => piles.filter(d => d.shared ? !game.taken.has(takeKey(d.id)) : !state.done.includes(d.id));
  // 载我们上岸的救生艇：冲上沙滩，船底破了（以后「小船」切片修好它，就能出海）
  const boat = [[1, 0], [2, 0], [-1, 0], [3, 0], [0, 0]].map(([dx, dy]) => ({ tx: W.beach.x + dx, ty: W.beach.y + dy })).find(b => W.walk(b.tx, b.ty) && W.walk(b.tx + 1, b.ty)) || null;
  game.wreck = { piles, ship, boat, get state() { return state; } };   // 给训练场和调试看

  const asking = new Set();
  game.addInteractable({
    find(tx, ty) {
      const d = left().find(d => d.tx === tx && d.ty === ty);
      if (d) return { label: `翻找${d.n}`, d };
      if (boat && ty === boat.ty && (tx === boat.tx || tx === boat.tx + 1)) return { label: '看看救生艇', boat: 1 };
      return null;
    },
    use(r) {
      if (r.boat) return game.ui.toast('载我上岸的救生艇。船底撞了个洞，桨也断了一支，暂时下不了水');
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

  let hinted = false;
  game.addDraw((R, E) => {
    const A = getArt(), b = R.b, t = game.T0;
    if (!hinted) { hinted = true; if (!state.done.length) setTimeout(() => game.ui.toast('沙滩上散着沉船冲上来的东西，过去翻翻看（按 E）'), 1200); }
    if (ship) {
      const im = A.ship, x = Math.round(ship.tx * TILE + 8 - im.width / 2 - R.cx), y = Math.round((ship.ty + 1) * TILE - im.height + 6 - R.cy);
      if (x < R.bw + 20 && x + im.width > -20 && y < R.bh + 20 && y + im.height > -20)
        E.push({ y: (ship.ty + 1) * TILE, f: () => { b.drawImage(im, x, y); b.drawImage(A.foam[Math.floor(t * 1.5) & 1], x, y); } });
    }
    if (boat) {
      const im = A.boat, x = Math.round(boat.tx * TILE + 16 - im.width / 2 - R.cx), y = Math.round(boat.ty * TILE + 14 - im.height - R.cy);
      if (x < R.bw + 20 && x + im.width > -20 && y < R.bh + 20 && y + im.height > -20) E.push({ y: (boat.ty + 1) * TILE - 4, f: () => b.drawImage(im, x, y) });
    }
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
