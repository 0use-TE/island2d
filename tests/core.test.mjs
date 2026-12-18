// 核心接口的测试：注册表、事件、功能开关、模块存档升级、数据库升级脚本
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/js/core/registry.js';
import { Bus } from '../src/js/core/events.js';
import { defineFeature, FEATURES, isOn, setMode, CORE_API, installFeatures } from '../src/js/core/features.js';
import { readModSave, writeModSave } from '../src/js/core/save.js';
import { SCENES } from '../src/js/core/sandbox.js';
import '../src/js/features/index.js';
import { MIGRATIONS, checkMigrations } from '../src/server/migrations.mjs';

test('注册表：基础内容都登记了，互相引用的物品都存在', () => {
  assert.ok(Object.keys(R.ITEMS).length > 30);
  assert.ok(R.BUILDINGS.house && R.CROPS.radish && R.TOOL_RECIPES.length && R.RECIPES.length && R.SHOP.length);
  assert.deepEqual(R.checkRegistry(), []);
  assert.equal(R.ownerOf('item', 'wood'), 'base');
});

test('注册表：两个模块不能登记同一个 id', () => {
  assert.throws(() => R.defineItems('farming', { wood: { n: '另一种木头' } }), /已经被模块「base」登记过了/);
  assert.throws(() => R.defineRecipes('x', [['jam', { berry: 1 }]]), /base/);
});

test('事件：能订阅、能取消，一个处理出错不影响别的', () => {
  const b = new Bus(), got = [];
  const off = b.on('harvest', p => got.push(p.k));
  b.on('harvest', () => { throw new Error('坏模块'); });
  const err = console.error; console.error = () => { };
  b.emit('harvest', { k: 'radish' }); off(); b.emit('harvest', { k: 'carrot' });
  console.error = err;
  assert.deepEqual(got, ['radish']);
});

test('功能开关：sandbox 状态只在训练场启用，依赖关不掉就整条关掉', () => {
  defineFeature({ id: 't-a', name: 'A', status: 'sandbox' });
  defineFeature({ id: 't-b', name: 'B', status: 'main', deps: ['t-a'] });
  defineFeature({ id: 't-old', name: '旧', status: 'main', core: CORE_API - 1 });
  setMode('main');
  assert.equal(isOn('base'), true);
  assert.equal(isOn('t-a'), false);
  assert.equal(isOn('t-b'), false, '依赖没启用，自己也不启用');
  assert.equal(isOn('t-old'), false, '核心接口版本不对不启用');
  defineFeature({ id: 't-c', name: '丙', status: 'main', deps: ['base', 'vitals'] });
  assert.equal(isOn('t-c'), true, '两个依赖共用同一个下层模块（base）不算循环');
  FEATURES.delete('t-c');
  setMode('sandbox');
  assert.equal(isOn('t-a'), true); assert.equal(isOn('t-b'), true);
  const order = []; FEATURES.get('t-a').install = () => order.push('a'); FEATURES.get('t-b').install = () => order.push('b');
  const err = console.error; console.error = () => { };   // 真模块装到假游戏上会报错，这里只看顺序
  installFeatures({}); console.error = err;
  assert.deepEqual(order, ['a', 'b']);
  assert.throws(() => defineFeature({ id: 't-a', name: '重复', status: 'off' }), /重复/);
  assert.throws(() => defineFeature({ id: 'Bad Id', name: 'x', status: 'main' }), /小写/);
  for (const k of ['t-a', 't-b', 't-old']) FEATURES.delete(k);
  setMode('main');
});

test('模块存档：按版本一步一步升级；比代码新的存档不动', () => {
  const m = { saveVersion: 3, migrate: { 1: d => ({ ...d, plots: d.plots || 1 }), 2: d => ({ ...d, v3: true }) } };
  assert.deepEqual(readModSave(m, { v: 1, data: { a: 1 } }), { data: { a: 1, plots: 1, v3: true }, v: 3, fresh: false });
  assert.equal(readModSave(m, { v: 4, data: {} }), null);
  assert.equal(readModSave(m, null).fresh, true);
  assert.equal(readModSave({ saveVersion: 2 }, { v: 1, data: {} }).fresh, true, '缺升级步骤就从头开始');
  assert.deepEqual(writeModSave(m, { x: 1 }), { v: 3, data: { x: 1 } });
});

test('训练场：每个场景属于一个登记过的模块，背包里的东西都存在', () => {
  assert.ok(SCENES.size > 0);
  for (const s of SCENES.values()) {
    assert.ok(FEATURES.has(s.feature), s.id);
    for (const k in s.inv) assert.ok(k in R.ITEMS, `${s.id} 的 ${k}`);
  }
});

test('数据库升级脚本：编号连续，不重复', () => {
  assert.deepEqual(checkMigrations(), []);
  assert.ok(MIGRATIONS.length >= 1);
});
