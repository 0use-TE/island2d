// 联机协议测试：两名测试玩家进入同一座岛，验证宠物账户数据、宠物状态广播、位置广播与重连持久化。
// 用法：先启动测试服务器（默认 8791），node tests/pets-online-test.mjs
import * as M from '../src/js/pets/model.js';

const BASE = process.env.GAME_URL || 'http://127.0.0.1:8791';
const WSURL = BASE.replace(/^http/, 'ws') + '/ws';
const tag = Date.now().toString(36).slice(-5);

async function api(p, token, body) {
  const r = await fetch(BASE + '/api' + p, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${p} ${r.status}: ${j.error || 'error'}`);
  return j;
}

class Client {
  async connect() {
    this.ws = new WebSocket(WSURL); this.messages = []; this.waiters = [];
    this.ws.onmessage = e => {
      const m = JSON.parse(e.data); this.messages.push(m);
      for (const w of [...this.waiters]) if (w.fn(m)) { this.waiters.splice(this.waiters.indexOf(w), 1); clearTimeout(w.timer); w.resolve(m); }
    };
    await new Promise((res, rej) => { this.ws.onopen = res; this.ws.onerror = () => rej(new Error('ws connect failed')); });
    return this;
  }
  send(o) { this.ws.send(JSON.stringify(o)); }
  waitFor(fn, label = '', ms = 6000) {
    const hit = this.messages.find(fn); if (hit) return Promise.resolve(hit);
    return new Promise((resolve, reject) => { const w = { fn, resolve }; w.timer = setTimeout(() => { this.waiters.splice(this.waiters.indexOf(w), 1); reject(new Error('timeout waiting: ' + label)); }, ms); this.waiters.push(w); });
  }
  close() { try { this.ws.close(); } catch (e) { } }
}

async function main() {
  if (typeof WebSocket === 'undefined') throw new Error('Node 25 应有全局 WebSocket');
  const A = { name: ('petA' + tag).slice(0, 16), nick: '宠A', pass: 'pet-pass-123' };
  const B = { name: ('petB' + tag).slice(0, 16), nick: '宠B', pass: 'pet-pass-123' };
  const ra = await api('/register', null, A); A.token = ra.token;
  const rb = await api('/register', null, B); B.token = rb.token;
  const Aislands = (await api('/islands', A.token)).islands;
  const home = Aislands.find(i => i.mine) || Aislands[0];
  if (!home) throw new Error('A 没有自己的小岛');
  await api('/my-island', A.token, { add: B.name });
  console.log('island:', home.id, home.name, 'players:', A.name, B.name);

  const a = await new Client().connect();
  a.send({ t: 'hello', v: 3, token: A.token, island: home.id });
  let w = await a.waitFor(m => m.t === 'welcome', 'A welcome');
  if (!w.pets || w.pets.mine !== null || (w.pets.others || []).length !== 0) throw new Error('fresh welcome pets shape wrong: ' + JSON.stringify(w.pets));
  console.log('A welcome pets:', JSON.stringify(w.pets));

  const pet = M.newPet('dog.corgi', 'shop'); pet.name = '豆包'; pet.health = 88; pet.affection = 42; pet.persona = 'tsun'; pet.outfit = { head: 'hat_straw' };
  const state = M.normalizeAccount({ list: [pet], active: pet.id, codex: { 'dog.corgi': 123 }, wardrobe: { hat_straw: 1 }, beds: { basket: 1 } });
  a.send({ t: 'petState', state });
  await new Promise(r => setTimeout(r, 250));

  // B 上岛：welcome.pets.others 应带上 A 的随行宠物公开资料
  const b = await new Client().connect();
  b.send({ t: 'hello', v: 3, token: B.token, island: home.id });
  w = await b.waitFor(m => m.t === 'welcome', 'B welcome');
  console.log('B sees other pets:', JSON.stringify(w.pets));
  if (!w.pets.others || w.pets.others.length !== 1) throw new Error('B did not receive A pet summary');
  const op = w.pets.others[0];
  if (op.name !== A.name || op.pub.name !== '豆包' || op.pub.breed !== 'dog.corgi' || op.pub.outfit.head !== 'hat_straw') throw new Error('other pet public summary wrong');
  if ('health' in op.pub || 'affection' in op.pub) throw new Error('public pet leaked stats');

  // 位置广播：A 发 petPos → B 收到
  a.send({ t: 'petPos', pos: { id: pet.id, x: 841.5, y: 922.25, d: 2, m: 1 } });
  let pp = await b.waitFor(m => m.t === 'petPos' && m.name === A.name, 'B petPos');
  console.log('B got petPos:', JSON.stringify(pp));
  if (!pp.pos || pp.pos.x !== 841.5 || pp.pos.d !== 2) throw new Error('petPos wrong');

  // 反向：B 买一只猫并设为随行，A 应收到 petState
  const cat = M.newPet('cat.orange', 'stray'); cat.name = '橘座';
  b.send({ t: 'petState', state: M.normalizeAccount({ list: [cat], active: cat.id, codex: { 'cat.orange': 1 }, wardrobe: {}, beds: {} }) });
  const ps = await a.waitFor(m => m.t === 'petState' && m.name === B.name, 'A sees B petState');
  console.log('A got B petState:', JSON.stringify(ps));
  if (!ps.pub || ps.pub.name !== '橘座' || ps.pub.breed !== 'cat.orange') throw new Error('reverse state broadcast wrong');

  // 恶意/坏数据不会写入：保留旧状态
  a.send({ t: 'petState', state: { list: 'broken' } });
  const err = await a.waitFor(m => m.t === 'error' && /宠物/.test(m.msg || ''), 'bad state rejected');
  console.log('bad state response:', err.msg);

  // 重连 A：账户持久化必须还原，包括没有发送坐标的宠物资料
  a.close();
  await new Promise(r => setTimeout(r, 300));
  const a2 = await new Client().connect();
  a2.send({ t: 'hello', v: 3, token: A.token, island: home.id });
  const w2 = await a2.waitFor(m => m.t === 'welcome', 'A reconnect welcome');
  console.log('A reconnect mine:', JSON.stringify({ n: w2.pets.mine?.list?.length, active: w2.pets.mine?.active, name: w2.pets.mine?.list?.[0]?.name, health: w2.pets.mine?.list?.[0]?.health, persona: w2.pets.mine?.list?.[0]?.persona }));
  if (!w2.pets.mine || w2.pets.mine.list.length !== 1 || w2.pets.mine.list[0].name !== '豆包' || w2.pets.mine.list[0].health !== 88) throw new Error('pet account did not persist across reconnect');
  if (w2.pets.mine.list[0].persona !== 'tsun') throw new Error('pet persona did not persist across reconnect');
  if (Object.keys(w2.pets.mine.wardrobe).length !== 1) throw new Error('wardrobe did not persist');

  b.close(); a2.close();
  await new Promise(r => setTimeout(r, 150));
  console.log('ONLINE PET TEST OK');
}
main().then(() => process.exit(0)).catch(e => { console.error(e.stack || e); process.exit(1); });
