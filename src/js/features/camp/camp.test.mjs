import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COST, placeCamp, campForWorld, inTent, missing, ropesFrom, fiberDrop, warm, fresh, clean, ROPE_FIBER } from './logic.js';
import { World } from '../../world.js';
import { DEBRIS } from '../wreck/logic.js';

test('帐篷和篝火放在醒来的地方附近，避开不能放的格子', () => {
  const c = placeCamp({ x: 50, y: 50 }, () => true);
  assert.ok(c && Math.abs(c.tent.tx - 50) < 10 && Math.abs(c.tent.ty - 50) < 10);
  assert.deepEqual(c.fire, { tx: c.tent.tx + 1, ty: c.tent.ty + 4 });
  assert.ok(inTent(c, c.tent.tx + 2, c.tent.ty + 1) && !inTent(c, c.fire.tx, c.fire.ty));
  const c2 = placeCamp({ x: 50, y: 50 }, (x, y) => !(x === c.tent.tx && y === c.tent.ty));
  assert.notDeepEqual(c2.tent, c.tent, '第一个位置被占了就换一个');
  assert.equal(placeCamp({ x: 50, y: 50 }, () => false), null);
});

test('还差什么', () => {
  assert.deepEqual(missing({ canvas: 3, rope: 3, wood: 2 }, COST.tent), { rope: 1, wood: 6 });
  assert.equal(missing({ canvas: 3, rope: 4, wood: 9 }, COST.tent), null);
});

test('预选位置被挡时往岛内找，同种子仍生成同一个营地', () => {
  const fallback = placeCamp({ x: 50, y: 50 }, (x, y) => x >= 64 && y < 53);
  assert.ok(fallback && fallback.tent.tx >= 65);
  assert.deepEqual(campForWorld(new World(20261217)), campForWorld(new World(20261217)));
});

test('沉船给的绳子不够，得自己搓一根', () => {
  const rope = DEBRIS.reduce((n, d) => n + (d.loot.rope || 0), 0), canvas = DEBRIS.reduce((n, d) => n + (d.loot.canvas || 0), 0);
  assert.ok(rope < COST.tent.rope, '绳子要自己搓');
  assert.ok(canvas >= COST.tent.canvas, '帆布沉船里够');
  assert.ok(DEBRIS.some(d => !d.shared && d.loot.sickle), '每人都能拿到镰刀，才能割草');
});

test('搓绳子、割草', () => {
  assert.equal(ropesFrom(ROPE_FIBER - 1), 0); assert.equal(ropesFrom(ROPE_FIBER * 2 + 1), 2);
  assert.equal(fiberDrop(0), 2); assert.equal(fiberDrop(.9), 1);
});

test('篝火旁边才暖和', () => {
  const fire = { tx: 10, ty: 10 };
  assert.ok(warm(10.5 * 16, 12 * 16, fire, 16));
  assert.ok(!warm(10.5 * 16, 15 * 16, fire, 16));
});

test('存档', () => {
  assert.deepEqual(clean(null), fresh());
  assert.deepEqual(clean({ night1: 1, hints: ['dusk', 'dusk', 5] }), { night1: true, hints: ['dusk'] });
});
