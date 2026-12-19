import test from 'node:test';
import assert from 'node:assert/strict';
import { DEBRIS, placeDebris, placeShip, search, clean, allDone, fresh } from './logic.js';
import { ITEMS, checkRegistry } from '../../core/registry.js';
import '../index.js';

test('残骸：每处翻出来的东西都在注册表里，开局能拿到斧头和镐', () => {
  for (const d of DEBRIS) for (const k in d.loot) assert.ok(k in ITEMS, `${d.id} 的 ${k}`);
  const all = Object.assign({}, ...DEBRIS.map(d => d.loot));
  assert.ok(all.axe && all.pick);
  assert.deepEqual(checkRegistry(), []);
});

test('四处残骸合计只提供一根绳子，三件工具都在个人工具箱里', () => {
  assert.deepEqual(Object.fromEntries(DEBRIS.map(d => [d.id, d.loot])), {
    toolbox: { axe: 1, pick: 1, sickle: 1 },
    crate: { wood: 4, rope: 1 },
    sail: { canvas: 3 },
    suitcase: { coconut: 2 },
  });
});

test('归属：工具每人一份，材料全岛共享', () => {
  const by = Object.fromEntries(DEBRIS.map(d => [d.id, !!d.shared]));
  assert.deepEqual(by, { toolbox: false, crate: true, sail: true, suitcase: true });
  assert.ok(DEBRIS.filter(d => !d.shared).some(d => d.loot.axe && d.loot.pick), '斧头和镐必须每人都能拿到');
});

test('翻找：翻过的再翻什么也没有，全部翻完算完成', () => {
  let s = fresh();
  const a = search(s, 'toolbox'); assert.deepEqual(a.loot, { axe: 1, pick: 1, sickle: 1 }); s = a.state;
  assert.equal(search(s, 'toolbox').loot, null);
  assert.equal(search(s, 'nope').loot, null);
  for (const d of DEBRIS) s = search(s, d.id).state;
  assert.ok(allDone(s));
  assert.deepEqual(clean({ done: ['crate', 'crate', 'hack'] }), { done: ['crate'] }, '存档里的重复和不认识的 id 会被清掉');
});

test('摆放：同一片沙滩位置固定，只放在能放的格子上', () => {
  const beach = { x: 50, y: 60 }, blocked = new Set(['46,59']);
  const free = (x, y) => y <= 60 && !blocked.has(x + ',' + y);
  const a = placeDebris(beach, free), b = placeDebris(beach, free);
  assert.equal(a.length, DEBRIS.length); assert.deepEqual(a, b);
  assert.ok(a.every(d => free(d.tx, d.ty)));
  assert.equal(placeDebris(beach, () => false).length, 0);
  const ship = placeShip(beach, (x, y) => y > 62);
  assert.ok(ship && ship.ty - 2 > 62);
  assert.equal(placeShip(beach, () => false), null);
});
