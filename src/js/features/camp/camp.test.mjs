import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ropesFrom, fiberDrop, warm, fresh, clean, ROPE_FIBER } from './logic.js';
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
