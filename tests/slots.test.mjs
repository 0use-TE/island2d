import { test } from 'node:test';
import assert from 'node:assert/strict';
import { syncSlots, swapSlots, cleanSlots, SIZE } from '../src/js/slots.js';

test('新拿到的东西放进第一个空格，贝壳币不占格', () => {
  const s = syncSlots(null, { axe: 1, coin: 5, wood: 4 });
  assert.equal(s.length, SIZE);
  assert.deepEqual(s.slice(0, 3), ['axe', 'wood', null]);
});

test('用完的格子空出来，别的东西不挪位置', () => {
  let s = syncSlots(null, { axe: 1, wood: 4, rope: 2 });
  s = syncSlots(s, { axe: 1, wood: 0, rope: 2 });
  assert.deepEqual(s.slice(0, 3), ['axe', null, 'rope']);
  s = syncSlots(s, { axe: 1, rope: 2, stone: 3 });
  assert.deepEqual(s.slice(0, 3), ['axe', 'stone', 'rope'], '新东西补进空出来的格子');
});

test('交换和挪到空格', () => {
  let s = syncSlots(null, { axe: 1, pick: 1 });
  s = swapSlots(s, 0, 15);
  assert.equal(s[15], 'axe'); assert.equal(s[0], null);
  s = swapSlots(s, 1, 15);
  assert.equal(s[1], 'axe'); assert.equal(s[15], 'pick');
  assert.deepEqual(syncSlots(s, { axe: 1, pick: 1 }), s, '整理时不会把挪好的位置打乱');
});

test('重复的、没有的、乱写的都会被清掉', () => {
  const s = syncSlots(['axe', 'axe', 'ghost', 42], { axe: 1 });
  assert.deepEqual(s.slice(0, 4), ['axe', null, null, null]);
  assert.equal(cleanSlots('x'), null);
  assert.deepEqual(cleanSlots(['axe', 'BAD!', null]).slice(0, 3), ['axe', null, null]);
});
