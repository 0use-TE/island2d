import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drain, swimmable, EDGE } from './logic.js';

test('离岸越远体力掉得越快，踩水省一点', () => {
  assert.ok(drain(false, true) > drain(true, true));
  assert.ok(drain(true, false) < drain(true, true));
});

test('地图边上是暗流，游不过去；陆地不算', () => {
  assert.ok(swimmable(true, 10, 10, 96, 96));
  assert.ok(!swimmable(true, EDGE - 1, 10, 96, 96));
  assert.ok(!swimmable(true, 10, 96 - EDGE, 96, 96));
  assert.ok(!swimmable(false, 10, 10, 96, 96));
});
