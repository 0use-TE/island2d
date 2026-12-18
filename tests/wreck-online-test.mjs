// 联机协议测试：全岛只有一份的东西（take）。两名测试玩家同时去拿同一处残骸，只能有一个人拿到；
// 另一个人收到「被谁拿走了」；重新进岛后已拿走的状态还在。
// 用法：先启动测试服务器（默认 8791），node tests/wreck-online-test.mjs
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

const A = { name: ('wrA' + tag).slice(0, 16), nick: '残A', pass: 'wreck-pass-123' };
const B = { name: ('wrB' + tag).slice(0, 16), nick: '残B', pass: 'wreck-pass-123' };
A.token = (await api('/register', null, A)).token; B.token = (await api('/register', null, B)).token;
const home = (await api('/islands', A.token)).islands.find(i => i.mine);
await api('/my-island', A.token, { add: B.name });
const a = await new Client().connect(); a.send({ t: 'hello', v: 3, token: A.token, island: home.id });
let wa = await a.waitFor(m => m.t === 'welcome', 'A welcome');
const b = await new Client().connect(); b.send({ t: 'hello', v: 3, token: B.token, island: home.id });
await b.waitFor(m => m.t === 'welcome', 'B welcome');
ok(wa.world.taken && Object.keys(wa.world.taken).length === 0, '新岛的 taken 是空的');

// 两个人同时拿破木箱
a.send({ t: 'take', key: 'wreck:crate', rid: 1 }); b.send({ t: 'take', key: 'wreck:crate', rid: 1 });
const ra = await a.waitFor(m => m.t === 'takeRes' && m.rid === 1, 'A takeRes'), rb = await b.waitFor(m => m.t === 'takeRes' && m.rid === 1, 'B takeRes');
ok(ra.ok !== rb.ok, `只有一个人拿到（A ${ra.ok}，B ${rb.ok}）`);
const [win, lose, loseRes] = ra.ok ? [A, b, rb] : [B, a, ra];
ok(loseRes.by === win.name, '没拿到的人知道是被谁拿走的');
const op = await lose.waitFor(m => m.t === 'op' && m.op?.type === 'take' && m.op.key === 'wreck:crate', '广播');
ok(op.by === win.name, '没拿到的人也收到了「被拿走」的通知');

// B 拿帆布堆，A 收到通知
b.send({ t: 'take', key: 'wreck:sail', rid: 2 });
ok((await b.waitFor(m => m.t === 'takeRes' && m.rid === 2)).ok, 'B 拿到帆布堆');
ok((await a.waitFor(m => m.t === 'op' && m.op?.key === 'wreck:sail')).by === B.name, 'A 那边看到 B 拿走了帆布堆');

// 不合法的 key 不理
const before = b.messages.length; b.send({ t: 'take', key: 'BAD KEY!', rid: 3 }); await new Promise(r => setTimeout(r, 300));
ok(!b.messages.slice(before).some(m => m.t === 'takeRes' && m.rid === 3), '不合法的 key 没有回应');

// 重新进岛：状态还在
a.close(); await new Promise(r => setTimeout(r, 300));
const a2 = await new Client().connect(); a2.send({ t: 'hello', v: 3, token: A.token, island: home.id });
wa = await a2.waitFor(m => m.t === 'welcome', 'A welcome again');
ok(wa.world.taken['wreck:crate'] === win.name && wa.world.taken['wreck:sail'] === B.name, '重新进岛后已拿走的状态还在');
a2.close(); b.close();
console.log('全部通过');
process.exit(0);
