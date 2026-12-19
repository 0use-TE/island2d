import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COST, placeCamp, campForWorld, inTent, missing, ropesFrom, fiberDrop, warm, fresh, clean, ROPE_FIBER } from './logic.js';
import camp from './index.js';
import '../index.js';
import { SCENES } from '../../core/sandbox.js';
import { World, T } from '../../world.js';

test('沙滩和第一晚都空手开局，主岛没有预设建筑、道路或码头', () => {
  for (const id of ['wreck.beach', 'camp.night']) {
    const scene = SCENES.get(id);
    assert.deepEqual(scene.inv, {});
    assert.equal(scene.setup, undefined);
    const world = new World(scene.seed);
    assert.ok(world.fixed.every(s => ['statue', 'pillar', 'chest'].includes(s.k) &&
      Math.hypot(s.x - world.islet.x, s.y - world.islet.y) < 7));
    assert.ok(!world.t.includes(T.DIRT) && !world.t.includes(T.DOCK));
  }
});

test('营地不预占位置，玩家摆放的篝火才供暖，拆掉后失效', t => {
  const previous = globalThis.addEventListener;
  globalThis.addEventListener = () => {};
  t.after(() => {
    if (previous) globalThis.addEventListener = previous;
    else delete globalThis.addEventListener;
  });
  const spots = [], updates = [];
  const game = {
    structs: [], modData: () => null, events: { on() {} },
    addUpdate: fn => updates.push(fn), vitals: { addWarmSpot: fn => spots.push(fn) },
  };
  camp.install(game);
  const tick = () => updates.forEach(fn => fn());
  tick();
  assert.deepEqual(game.structs, []);
  assert.equal(spots.length, 0);
  game.structs.push({ k: 'campfire', x: 1, y: 1 });
  tick(); tick();
  assert.equal(spots.length, 1);
  const p = { x: 24, y: 24 };
  assert.ok(spots[0](p));
  game.structs.pop();
  assert.ok(!spots[0](p));
});

test('搓绳子、割草', () => {
  assert.equal(ropesFrom(ROPE_FIBER - 1), 0); assert.equal(ropesFrom(ROPE_FIBER * 2 + 1), 2);
  assert.equal(fiberDrop(0), 2); assert.equal(fiberDrop(.9), 1);
});

test('篝火旁边才暖和', () => {
  const fire = { x: 10, y: 10 };
  assert.ok(warm(10.5 * 16, 12 * 16, fire, 16));
  assert.ok(!warm(10.5 * 16, 15 * 16, fire, 16));
});

test('存档', () => {
  assert.deepEqual(clean(null), fresh());
  assert.deepEqual(clean({ night1: 1, hints: ['dusk', 'dusk', 5] }), { night1: true, hints: ['dusk'] });
});

test('旧营地服务端校验：帐篷和篝火放在醒来的地方附近，避开不能放的格子', () => {
  const c = placeCamp({ x: 50, y: 50 }, () => true);
  assert.ok(c && Math.abs(c.tent.tx - 50) < 10 && Math.abs(c.tent.ty - 50) < 10);
  assert.deepEqual(c.fire, { tx: c.tent.tx + 1, ty: c.tent.ty + 4 });
  assert.ok(inTent(c, c.tent.tx + 2, c.tent.ty + 1) && !inTent(c, c.fire.tx, c.fire.ty));
  const c2 = placeCamp({ x: 50, y: 50 }, (x, y) => !(x === c.tent.tx && y === c.tent.ty));
  assert.notDeepEqual(c2.tent, c.tent, '第一个位置被占了就换一个');
  assert.equal(placeCamp({ x: 50, y: 50 }, () => false), null);
});

test('旧营地服务端校验：还差什么', () => {
  assert.deepEqual(missing({ canvas: 3, rope: 3, wood: 2 }, COST.tent), { rope: 1, wood: 6 });
  assert.equal(missing({ canvas: 3, rope: 4, wood: 9 }, COST.tent), null);
});

test('旧营地服务端校验：预选位置被挡时往岛内找，同种子仍生成同一个营地', () => {
  const fallback = placeCamp({ x: 50, y: 50 }, (x, y) => x >= 64 && y < 53);
  assert.ok(fallback && fallback.tent.tx >= 65);
  assert.deepEqual(campForWorld(new World(20261217)), campForWorld(new World(20261217)));
});
