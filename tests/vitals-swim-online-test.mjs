// 联机协议测试：游泳和体力。A 在游泳时 B 看得到；体力和爱心存在模块存档里，重新进岛还在。
// 用法：先启动测试服务器（默认 8791），node tests/vitals-swim-online-test.mjs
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
    this.ws.onmessage = e => { const m = JSON.parse(e.data); this.messages.push(m); for (const w of [...this.waiters]) if (w.fn(m)) { this.waiters.splice(this.waiters.indexOf(w), 1); clearTimeout(w.timer); w.resolve(m); } };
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
const ok = (c, msg) => { if (!c) throw new Error('✖ ' + msg); console.log('✔ ' + msg); };


const A = { name: ('vsA' + tag).slice(0, 16), nick: '泳A', pass: 'swim-pass-123' };
const B = { name: ('vsB' + tag).slice(0, 16), nick: '泳B', pass: 'swim-pass-123' };
A.token = (await api('/register', null, A)).token; B.token = (await api('/register', null, B)).token;
const home = (await api('/islands', A.token)).islands.find(i => i.mine);
await api('/my-island', A.token, { add: B.name });
const join = async (P, label) => { const c = await new Client().connect(); c.send({ t: 'hello', v: 3, token: P.token, island: home.id }); const w = await c.waitFor(m => m.t === 'welcome', label); return [c, w]; };
let [a] = await join(A, 'A welcome');
const [b] = await join(B, 'B welcome');

// 游泳：A 在水里，B 收到的位置带着 sw
a.send({ t: 'pos', x: 300, y: 300, d: 0, mv: 40, ac: 0, tl: '', boat: 0, sit: 0, sw: 1, fish: null, wv: 0 });
const pa = await b.waitFor(m => m.t === 'pos' && m.name === A.name && m.sw === 1, 'B 收到 A 在游泳');
ok(pa.sw === 1, 'B 看得到 A 在游泳');
a.send({ t: 'pos', x: 300, y: 340, d: 0, mv: 0, ac: 0, tl: '', boat: 0, sit: 0, sw: 0, fish: null, wv: 0 });
ok((await b.waitFor(m => m.t === 'pos' && m.name === A.name && m.sw === 0, 'A 上岸')).sw === 0, 'A 上岸后不再是游泳');

// 体力和爱心存进模块存档，重新进岛还在
a.send({ t: 'me', inv: { coconut: 2 }, slots: null, player: { x: 300, y: 340, d: 0 }, mods: { vitals: { v: 1, data: { hp: 6, sp: 42.5 } } } });
await new Promise(r => setTimeout(r, 400));
a.close(); await new Promise(r => setTimeout(r, 300));
let wa; [a, wa] = await join(A, 'A welcome again');
const v = wa.me?.mods?.vitals;
ok(v && v.v === 1 && v.data.hp === 6 && v.data.sp === 42.5, `重新进岛后爱心和体力还在（${JSON.stringify(v)}）`);

// 坏数据不会把存档撑爆
a.send({ t: 'me', inv: {}, slots: null, player: { x: 300, y: 340, d: 0 }, mods: { vitals: { v: 1, data: 'x'.repeat(9000) } } });
await new Promise(r => setTimeout(r, 400)); a.close(); await new Promise(r => setTimeout(r, 300));
[a, wa] = await join(A, 'A welcome 3');
ok(!wa.me?.mods?.vitals, '太大的模块存档被服务器丢掉');
a.close(); b.close();
console.log('全部通过');
process.exit(0);
