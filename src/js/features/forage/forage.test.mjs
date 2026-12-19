import test from 'node:test';
import assert from 'node:assert/strict';
import { fresh, clean, fellTree, breakRock, FLINT_PITY } from './logic.js';
import { ITEMS, checkRegistry } from '../../core/registry.js';
import '../index.js';

test('物品：燧石登记了，树苗本来就有', () => {
  assert.ok(ITEMS.flint && ITEMS.sapling);
  assert.deepEqual(checkRegistry(), []);
});

test('树苗：第一棵树一定掉，之后看运气', () => {
  let s = fresh(), r = fellTree(s, .99);
  assert.equal(r.sapling, 1, '第一棵保底'); s = r.state;
  assert.equal(fellTree(s, .99).sapling, 0);
  assert.equal(fellTree(s, .01).sapling, 1);
});

test('燧石：连着没出就保底，出了重新计数', () => {
  let s = fresh(), got = 0;
  for (let i = 0; i < FLINT_PITY; i++) { const r = breakRock(s, .99); got += r.flint; s = r.state; }
  assert.equal(got, 0);
  const r = breakRock(s, .99); assert.equal(r.flint, 1, '第 4 块保底'); assert.equal(r.state.dry, 0);
  assert.equal(breakRock(r.state, .01).flint, 1);
});

test('读档：坏数据也能读', () => {
  assert.deepEqual(clean(null), fresh());
  assert.deepEqual(clean({ trees: -3, dry: 'x' }), { trees: 0, dry: 0 });
});
