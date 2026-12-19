// 两名玩家联机验证营地。先启动独立测试服，再执行 node tests/camp-online-test.mjs。
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { World } from '../src/js/world.js';
import { TILE } from '../src/js/util.js';
import { campForWorld, COST, TENT_H } from '../src/js/features/camp/logic.js';

const base = process.env.GAME_URL || 'http://127.0.0.1:8791';
const sockets = new Set();
const tag = randomUUID().slice(0, 8);

async function api(path, token, body) {
  const response = await fetch(base + '/api' + path, {
    method: body ? 'POST' : 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: 'Bearer ' + token }),
    },
    body: body && JSON.stringify(body),
  });
  const result = await response.json();
  assert.ok(response.ok, `${path} ${response.status}: ${result.error}`);
  return result;
}

async function register(suffix) {
  const name = `camp${suffix}${tag}`;
  const { token } = await api('/register', null, { name, nick: '营地' + suffix, pass: randomUUID() });
  return { name, token };
}

async function join(account, island) {
  const ws = new WebSocket(base.replace(/^http/, 'ws') + '/ws');
  sockets.add(ws);
  const messages = [];
  ws.addEventListener('message', event => messages.push(JSON.parse(event.data)));
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });
  const client = {
    ...account,
    send(message) { ws.send(JSON.stringify(message)); },
    takeMessage(predicate, label) {
      return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
          clearInterval(poll);
          reject(new Error('等待消息超时：' + label));
        }, 6000);
        const poll = setInterval(() => {
          const i = messages.findIndex(predicate);
          if (i < 0) return;
          clearInterval(poll);
          clearTimeout(timeout);
          resolve(messages.splice(i, 1)[0]);
        }, 10);
      });
    },
    camp(action) { this.send({ t: 'camp', action }); return this.takeMessage(m => m.t === 'campRes', action); },
    op(type, key) { return this.takeMessage(m => m.t === 'op' && m.op.type === type && (!key || m.op.key === key), key || type); },
    close() { ws.close(); },
  };
  client.send({ t: 'hello', v: 3, token: account.token, island });
  client.welcome = await client.takeMessage(m => m.t === 'welcome', '进岛');
  return client;
}

const initial = { canvas: 3, rope: 4, wood: 13, stone: 3 };
const vitals = { v: 1, data: { hp: 4, sp: 20 } };
const remaining = new Map();
function fixture(client, player, inv) {
  client.send({ t: 'me', inv, player, mods: { vitals } });
  remaining.set(client.name, { ...inv });
}

async function race(a, b, action, type, key) {
  const results = await Promise.all([a.camp(action), b.camp(action)]);
  assert.equal(results.filter(r => r.ok).length, 1, '同一个动作只有一个玩家成功');
  const first = results[0].ok;
  const [winner, other, failure] = first ? [a, b, results[1]] : [b, a, results[0]];
  const message = await other.op(type, key);
  assert.equal(message.by, winner.name);
  return { winner, other, failure, op: message.op };
}

try {
  const accountA = await register('A'), accountB = await register('B');
  const islands = await api('/islands', accountA.token);
  const home = islands.islands.find(i => i.mine);
  assert.ok(home, '测试账号有独立小岛');
  await api('/my-island', accountA.token, { add: accountB.name });
  const [a, b] = await Promise.all([join(accountA, home.id), join(accountB, home.id)]);
  const world = new World(a.welcome.seed), camp = campForWorld(world);
  assert.ok(camp, '服务器岛屿种子有营地点');
  assert.equal(b.welcome.seed, a.welcome.seed);
  assert.deepEqual(a.welcome.world.taken, {});
  const byTent = { x: (camp.tent.tx + 1.5) * TILE, y: (camp.tent.ty + TENT_H) * TILE + 12, d: 3 };
  const byFire = { x: (camp.fire.tx + .5) * TILE, y: (camp.fire.ty + 1) * TILE + 12, d: 3 };
  fixture(a, byTent, {});
  assert.equal((await a.camp('tent')).reason, 'materials');
  fixture(a, byTent, initial);
  fixture(b, byTent, initial);
  const tent = await race(a, b, 'tent', 'take', 'camp:tent');
  assert.equal(tent.failure.by, tent.winner.name);
  for (const [item, count] of Object.entries(COST.tent)) remaining.get(tent.winner.name)[item] -= count;
  assert.equal((await tent.winner.camp('tent')).reason, 'fixed');
  console.log('✔ 缺料不能修帐篷；两人抢修只成功一次，对方立即收到修复状态');

  for (const client of [a, b]) fixture(client, byFire, remaining.get(client.name));
  const fire = await race(a, b, 'fire', 'take', 'camp:fire');
  assert.equal(fire.failure.by, fire.winner.name);
  for (const [item, count] of Object.entries(COST.fire)) remaining.get(fire.winner.name)[item] -= count;
  console.log('✔ 两人同时生火只成功一次，对方立即收到点亮状态');

  const [a2, b2] = await Promise.all([join(accountA, home.id), join(accountB, home.id)]);
  for (const client of [a2, b2]) {
    assert.equal(client.welcome.world.taken['camp:tent'], tent.winner.name);
    assert.equal(client.welcome.world.taken['camp:fire'], fire.winner.name);
    assert.deepEqual(client.welcome.me.inv, remaining.get(client.name));
    fixture(client, byTent, client.welcome.me.inv);
  }
  console.log('✔ 两人重新进岛都看见同一个营地，只有成功者的材料被扣除');

  // 用已有的岛时钟协议布置测试时间，不用等一整天。
  a2.send({ t: 'op', op: { type: 'clock', min: 720 } });
  assert.equal((await b2.op('clock')).op.min, 720);
  assert.equal((await b2.camp('sleep')).reason, 'day');
  a2.send({ t: 'op', op: { type: 'clock', min: 1200 } });
  assert.equal((await b2.op('clock')).op.min, 1200);
  const sleep = await race(a2, b2, 'sleep', 'clock');
  assert.equal(sleep.op.min, 360);
  assert.equal(sleep.failure.reason, 'day');

  const [sleeper, observer] = await Promise.all([join(sleep.winner, home.id), join(sleep.other, home.id)]);
  for (const client of [sleeper, observer]) assert.ok(client.welcome.clock >= 360 && client.welcome.clock < 370);
  assert.equal(sleeper.welcome.me.mods.camp.data.night1, true);
  assert.deepEqual(sleeper.welcome.me.mods.vitals, { v: 1, data: { hp: 8, sp: 100 } });
  assert.equal(observer.welcome.me.mods.camp?.data.night1, undefined);
  assert.deepEqual(observer.welcome.me.mods.vitals, vitals);
  console.log('✔ 白天不能睡；夜里全岛同步天亮，重连只给实际睡下的玩家记录第一晚并恢复体力');
} finally {
  for (const ws of sockets) ws.close();
}
