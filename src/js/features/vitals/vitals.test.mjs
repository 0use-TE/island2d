import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fresh, clean, tick, tire, hurt, eat, canWork, hearts, restRule, sleep, REST, EAT, HP_MAX, SP_MAX, TOOL_COST, HP_REGEN_T } from './logic.js';

test('新存档满血满体力，坏存档会被修好', () => {
  assert.deepEqual(fresh(), { hp: HP_MAX, sp: SP_MAX });
  assert.deepEqual(clean({ hp: 99, sp: -5 }), { hp: HP_MAX, sp: 0 });
  assert.deepEqual(clean(null), fresh());
});

test('干活掉体力，不够就不能干', () => {
  let s = { hp: 10, sp: TOOL_COST };
  assert.ok(canWork(s));
  s = tire(s, TOOL_COST);
  assert.equal(s.sp, 0); assert.ok(!canWork(s));
});

test('歇着回体力，体力够时慢慢回血', () => {
  let s = tick({ hp: 6, sp: 10 }, 1, { rest: true });
  assert.ok(s.sp > 10);
  s = tick({ hp: 6, sp: 10 }, 1, { rest: false });
  assert.equal(s.sp, 10, '游泳、干活时不回');
  s = { hp: 6, sp: 80 };
  for (let i = 0; i < HP_REGEN_T + 1; i++) s = tick(s, 1, { rest: true });
  assert.equal(s.hp, 7);
});

test('吃东西', () => {
  assert.equal(eat(fresh(), 'coconut'), null, '饱了不吃');
  assert.equal(eat({ hp: 2, sp: 2 }, 'wood'), null, '木头不能吃');
  assert.deepEqual(eat({ hp: 2, sp: 90 }, 'coconut'), { hp: 3, sp: SP_MAX });
  assert.ok(EAT.grilledfish.sp > EAT.fish.sp * 3, '熟的比生的回得多');
});

test('爱心：半颗、整颗、空的', () => {
  assert.deepEqual(hearts(10), ['full', 'full', 'full', 'full', 'full']);
  assert.deepEqual(hearts(5), ['full', 'full', 'half', 'empty', 'empty']);
  assert.deepEqual(hurt({ hp: 1, sp: 0 }, 3).hp, 0);
});

test('有营地时：站着只能回一点，夜里不回，烤火能回满', () => {
  const day = restRule({ warm: false, night: false }), night = restRule({ warm: false, night: true }), fire = restRule({ warm: true, night: true });
  let s = { hp: 10, sp: 0 };
  for (let i = 0; i < 100; i++) s = tick(s, 1, { rest: true, ...day });
  assert.equal(s.sp, REST.day.cap);
  assert.equal(tick({ hp: 10, sp: 10 }, 5, { rest: true, ...night }).sp, 10);
  s = { hp: 10, sp: 0 }; for (let i = 0; i < 100; i++) s = tick(s, 1, { rest: true, ...fire });
  assert.equal(s.sp, SP_MAX);
  assert.equal(tick({ hp: 10, sp: 80 }, 1, { rest: true, ...day }).sp, 80, '已经超过上限的不会被扣');
});

test('睡一觉', () => {
  assert.deepEqual(sleep({ hp: 3, sp: 5 }), { hp: 7, sp: SP_MAX });
  assert.equal(sleep({ hp: 9, sp: 5 }).hp, HP_MAX);
});
