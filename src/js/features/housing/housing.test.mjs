import test from 'node:test';
import assert from 'node:assert/strict';
import { fits, valid, preset } from './logic.js';
const item = (x, y, r = 0) => ({ x, y, r, k: 'sofa' });
test('模板合法且可以清空', () => {
  assert.ok(valid(preset()));
  assert.ok(valid([]));
});
test('门口与重叠区域不能摆放', () => {
  assert.ok(!fits([], item(4, 7)));
  assert.ok(!fits([item(0, 0)], item(2, 0)));
  assert.ok(fits([item(0, 0)], item(3, 0)));
});
test('旋转后重新判断边界', () => {
  assert.ok(!fits([], item(12, 0)));
  assert.ok(fits([], item(12, 0, 1)));
  assert.ok(!fits([], item(12, 6, 1)));
});
test('三种款式占地相同，旧存档仍能读取', () => {
  for (const style of [undefined, 0, 1, 2])
    assert.ok(valid([{ ...item(1, 2), style }]));
  assert.ok(!valid([{ ...item(1, 2), style: 3 }]));
});
