import test from 'node:test';
import assert from 'node:assert/strict';
import { BREEDS, BREED_LIST, BEDS, OUTFITS, SPECIES_ORDER, breedsOf, outfitAllowed } from '../src/js/pets/catalog.js';
import * as M from '../src/js/pets/model.js';
import { cleanPetAccount, publicPet, cleanPetPos } from '../src/server/pets.mjs';
import { PERSONALITIES, PERSONALITY_IDS, VOICE_CONTEXTS, BREED_LINES, fallbackPersona, pickVoiceLine, personaOf } from '../src/js/pets/voice.js';

test('目录：五种种类、多品类、必要字段完整', () => {
  assert.deepEqual(SPECIES_ORDER, ['dog', 'cat', 'hedgehog', 'bird', 'snake']);
  for (const sp of SPECIES_ORDER) assert.ok(breedsOf(sp).length >= 2, sp);
  assert.equal(new Set(BREED_LIST.map(b => b.id)).size, BREED_LIST.length);
  for (const b of BREED_LIST) {
    assert.ok(b.price > 0 && b.tame > 0 && b.tame < 1, b.id);
    assert.ok(b.diet.foods.length && b.diet.favorites.length, b.id);
    assert.ok(b.diet.favorites.every(x => b.diet.foods.includes(x)), b.id);
    assert.ok(b.habitat.outdoor.length && b.habitat.indoor.length && b.habitat.avoid.length, b.id);
    assert.ok(b.hobbies.length >= 2, b.id);
    assert.ok(b.social.min >= 0 && b.social.max > b.social.min, b.id);
    assert.ok(b.effect.label && b.effect.type, b.id);
  }
  for (const o of Object.values(OUTFITS)) assert.ok(o.slot && o.name && (o.buy || o.craft));
  for (const b of Object.values(BEDS)) assert.ok(b.tags.length >= 2 && (b.buy || b.craft));
});

test('新宠物默认值、规范化与旧存档兼容', () => {
  const p = M.newPet('dog.corgi', 'wild', 123);
  assert.equal(p.breed, 'dog.corgi'); assert.equal(p.health, 65); assert.equal(p.affection, 10); assert.ok(p.outfit && !p.outfit.head);
  const acc = M.normalizeAccount(undefined); assert.deepEqual(acc.list, []); assert.equal(acc.active, null);
  const good = M.normalizeAccount({ list: [p], active: p.id, codex: { 'dog.corgi': 1, 'nonsense.x': 2 }, wardrobe: { collar_red: 2, bogus: 3 } });
  assert.equal(good.list.length, 1); assert.equal(good.active, p.id); assert.ok(good.codex['dog.corgi']); assert.ok(!good.codex['nonsense.x']);
  assert.equal(good.wardrobe.collar_red, 2); assert.equal(good.wardrobe.bogus, undefined);
  const bad = M.normalizeAccount({ list: [{ breed: 'not.a.breed' }, null, p], active: 'nope' });
  assert.equal(bad.list.length, 1); assert.equal(bad.active, null);
});

test('喂食：对的生存食物回饱腹和健康，最爱加好感，吃不下/不爱吃拒绝', () => {
  const b = BREEDS['cat.orange'], p = M.newPet(b.id, 'shop'), h0 = p.health, f0 = p.fullness, a0 = p.affection;
  let r = M.feedPet(p, b, 'fish'); assert.equal(r.ok, true); assert.equal(r.fav, true); assert.ok(p.health > h0 && p.fullness > f0 && p.affection > a0);
  r = M.feedPet(p, b, 'stone'); assert.equal(r.ok, false); assert.equal(r.reason, 'diet');
  p.fullness = 99; r = M.feedPet(p, b, 'fish'); assert.equal(r.reason, 'full');
});

test('摸一摸：加好感、减孤独；超过舒适上限会掉好感；有冷却', () => {
  const b = BREEDS['dog.corgi'], p = M.newPet(b.id), now = 1e12;
  let r = M.touchPet(p, b, now); assert.equal(r.ok, true); assert.equal(p.affection, 16); assert.equal(p.attention, 1);
  r = M.touchPet(p, b, now + 1); assert.equal(r.reason, 'cooldown');
  p.attention = b.social.max; p.affection = 50; p.loneliness = 30;
  r = M.touchPet(p, b, now + 7000); assert.equal(r.over, true); assert.equal(p.affection, 48);
});

test('陪玩：满足爱好加好感；超过每日陪伴上限属于强行陪伴，掉好感', () => {
  const b = BREEDS['snake.corn'], p = M.newPet(b.id), now = 1e12;
  let r = M.playPet(p, b, b.hobbies[0], now); assert.equal(r.ok, true); assert.equal(p.affection, 19); assert.equal(p.attention, 4); assert.equal(p.loneliness, 14);
  r = M.playPet(p, b, b.hobbies[0], now + 1000); assert.equal(r.reason, 'cooldown');
  p.attention = b.social.max; const a = p.affection;
  r = M.playPet(p, b, b.hobbies[0], now + 30000); assert.equal(r.over, true); assert.equal(p.affection, a - 2);
});

test('成长结算：吃饱和栖息合适回健康；挨饿或栖息不适应掉健康', () => {
  const b = BREEDS['dog.labrador'];
  let p = M.newPet(b.id); p.health = 50; p.fullness = 80; p.attention = b.social.min;
  M.advancePet(p, b, { minutes: 60, clock: 600, habitat: 0.9 }); assert.ok(p.health > 50); assert.ok(p.fullness < 80);
  let q = M.newPet(b.id); q.health = 50; q.fullness = 80;
  M.advancePet(q, b, { minutes: 180, clock: 600, habitat: 0.1 }); assert.ok(q.health < 50);
  let r = M.newPet(b.id); r.health = 50; r.fullness = 2; r.attention = b.social.min;
  M.advancePet(r, b, { minutes: 120, clock: 600, habitat: 0.9 }); assert.ok(r.health < 50);
});

test('健康归零后不自动恢复、停止加成，喂食可以重新扶起来', () => {
  const b = BREEDS['cat.orange'], p = M.newPet(b.id); p.health = 1; p.fullness = 5;
  M.advancePet(p, b, { minutes: 180, clock: 600, habitat: 0.1 });
  assert.equal(p.health, 0); assert.equal(M.isWeak(p), true);
  p.fullness = 80;
  M.advancePet(p, b, { minutes: 120, clock: 700, habitat: 1 }); assert.equal(p.health, 0);
  M.feedPet(p, b, 'fish'); assert.ok(p.health > 0);
});

test('孤独感与陪伴：需求高的更快孤独，达到下限后回落；缺陪伴跨天扣好感', () => {
  const dog = BREEDS['dog.labrador'], snake = BREEDS['snake.ball'];
  let d = M.newPet(dog.id), s = M.newPet(snake.id); d.loneliness = s.loneliness = 0;
  M.advancePet(d, dog, { minutes: 600, clock: 1200, habitat: .8 });
  M.advancePet(s, snake, { minutes: 600, clock: 1200, habitat: .8 });
  assert.ok(d.loneliness > s.loneliness);
  const before = d.loneliness; d.attention = dog.social.min;
  M.advancePet(d, dog, { minutes: 120, clock: 1200, habitat: .8 }); assert.ok(d.loneliness < before);
  d.attention = 0; d.affection = 20; const r = M.endDay(d, dog); assert.ok(r.loss > 0 && d.affection < 20); assert.equal(d.attention, 0);
  s.attention = 0; s.affection = 20; const rs = M.endDay(s, snake); assert.equal(rs.loss, 0); assert.equal(s.affection, 20);
});

test('栖息地匹配：喜欢的标签加分，讨厌的标签减分', () => {
  const b = BREEDS['hedgehog.african'];
  const good = M.scoreTags(b.habitat.outdoor, b.habitat.avoid, new Set(['forest', 'shade', 'night']));
  assert.equal(good.score, 1); assert.equal(good.matched.length, 3);
  const bad = M.scoreTags(b.habitat.outdoor, b.habitat.avoid, new Set(['sun', 'rain']));
  assert.equal(bad.score, 0);
  assert.ok(M.outdoorHabitat(b, new Set(['forest'])).score > M.outdoorHabitat(b, new Set()).score);
  assert.equal(M.indoorHabitat(b, null).noBed, true);
  assert.equal(M.indoorHabitat(b, BEDS.mossnest).score, 1);
  assert.ok(M.indoorHabitat(b, BEDS.mossnest).score > M.indoorHabitat(b, BEDS.perch).score);
});

test('装扮兼容性：按槽位与种类判断', () => {
  assert.equal(outfitAllowed(OUTFITS.collar_red, 'dog'), true);
  assert.equal(outfitAllowed(OUTFITS.collar_red, 'snake'), false);
  assert.equal(outfitAllowed(OUTFITS.scarf_leaf, 'snake'), true);
  assert.equal(OUTFITS.back_satchel.slot, 'back');
  const p = M.normalizePet({ id: 'p1', breed: 'snake.corn', outfit: { neck: 'collar_red', head: 'hat_straw', back: 'back_satchel' } });
  assert.equal(p.outfit.neck, undefined); assert.equal(p.outfit.head, 'hat_straw'); assert.equal(p.outfit.back, undefined);
});

test('服务端清洗：数量上限、字段白名单与公开摘要', () => {
  const p = M.newPet('dog.corgi'); p.health = 0; p.hat = '<script>'; p.name = '  小黑  ';
  const acc = M.normalizeAccount({ list: [p], active: p.id, codex: { 'dog.corgi': 1 }, wardrobe: { collar_red: 3 } });
  const clean = cleanPetAccount({ ...acc, evil: 'x', list: [{ ...p, hack: 'x', health: 999 }] });
  assert.equal(clean.evil, undefined); assert.equal(clean.list[0].hack, undefined); assert.equal(clean.list[0].health, 100);
  assert.equal(clean.list[0].name, '小黑'); assert.deepEqual(clean.wardrobe, { collar_red: 3 });
  assert.equal(cleanPetAccount({ list: 'nope' }), null);
  const pub = publicPet(clean); assert.deepEqual(Object.keys(pub).sort(), ['breed', 'id', 'name', 'outfit', 'weak']); assert.equal(pub.weak, false);
  assert.equal(publicPet(cleanPetAccount({ ...clean, list: [{ ...p, health: 0 }] })).weak, true);
  assert.equal(publicPet({ ...clean, active: null }), null);
  const pos = cleanPetPos({ id: 'p1', x: 99999, y: -4, d: 8, m: 1, extra: 1 });
  assert.deepEqual(pos, { id: 'p1', x: 1792, y: 0, d: 3, m: 1 }); assert.equal(cleanPetPos(null), null);
});

test('性格：七种性格、每只宠物随机获得一种，旧存档缺省会得到稳定的默认性格', () => {
  assert.equal(PERSONALITY_IDS.length, 7);
  assert.deepEqual(PERSONALITY_IDS, ['lively', 'gentle', 'tsun', 'glutton', 'timid', 'curious', 'lazy']);
  for (const id of PERSONALITY_IDS) assert.ok(PERSONALITIES[id].name && PERSONALITIES[id].desc && PERSONALITIES[id].lines.idle.length >= 2);
  const p = M.newPet('cat.tabby'); assert.ok(PERSONALITY_IDS.includes(p.persona));
  const good = M.normalizePet({ ...p, persona: 'tsun' }); assert.equal(good.persona, 'tsun');
  const old = M.normalizePet({ id: 'old-pet-001', breed: 'bird.java' }); assert.equal(old.persona, fallbackPersona('old-pet-001'));
  assert.equal(M.normalizePet({ ...old }).persona, old.persona);
  assert.equal(M.normalizePet({ id: 'x', breed: 'bird.java', persona: 'not-a-persona' }).persona, fallbackPersona('x'));
});

test('语录库：39+ 情境、每种性格都有台词，占位符能替换，避免重复上一句', () => {
  assert.ok(VOICE_CONTEXTS.length >= 35);
  for (const id of PERSONALITY_IDS) for (const ctx of VOICE_CONTEXTS) {
    assert.ok(Array.isArray(PERSONALITIES[id].lines[ctx]) && PERSONALITIES[id].lines[ctx].length >= 1, id + '/' + ctx);
  }
  for (const b of BREED_LIST) assert.ok(BREED_LINES[b.id] && BREED_LINES[b.id].length >= 2, b.id);
  const p = { persona: 'glutton', breed: 'cat.orange' };
  assert.equal(personaOf(p).name, '贪吃');
  const line = pickVoiceLine(p, 'play', { hobby: '逗猫棒' }, '', () => 0);
  assert.ok(line.includes('逗猫棒') && !line.includes('{hobby}'), line);
  const line2 = pickVoiceLine({ persona: 'lively', breed: 'dog.corgi' }, 'fed', { food: '烤鱼' }, '', () => 0.99);
  assert.ok(!line2.includes('{food}'), line2);
  const a = pickVoiceLine({ persona: 'gentle' }, 'touch', {}, '', () => 0); const b = pickVoiceLine({ persona: 'gentle' }, 'touch', {}, a, () => 0);
  assert.notEqual(a, b);
  for (const q of [...PERSONALITY_IDS.flatMap(id => VOICE_CONTEXTS.flatMap(c => PERSONALITIES[id].lines[c])), ...Object.values(BREED_LINES).flat()]) {
    for (const m of q.matchAll(/\{(\w+)\}/g)) assert.ok(['name', 'hobby', 'food', 'item'].includes(m[1]), 'unknown placeholder: ' + q);
    assert.ok(!/[{}]/.test(q.replace(/\{\w+\}/g, '')), 'stray brace: ' + q);
  }
});

test('服务端清洗保留 persona，未知值回退为默认性格', () => {
  const p = M.newPet('dog.shiba'); p.persona = 'curious';
  assert.equal(cleanPetAccount({ list: [p], active: p.id }).list[0].persona, 'curious');
  assert.equal(cleanPetAccount({ list: [{ ...p, persona: 'HACK' }] }).list[0].persona, 'lively');
  assert.equal(cleanPetAccount({ list: [{ ...p, persona: 123 }] }).list[0].persona, 'lively');
});
