// 联机 + 真实客户端冒烟：浏览器登录进岛 → 买宠物 → 服务端同步 → 第二账号的宠物出现在本机 → 刷新后还原
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as M from '../src/js/pets/model.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const EDGE = process.env.EDGE_PATH || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const CDP_PORT = +(process.env.CDP_ONLINE_PORT || 9334);
const BASE = process.env.GAME_URL || 'http://127.0.0.1:8791';
const URL0 = BASE + '/';
const WSURL = BASE.replace(/^http/, 'ws') + '/ws';
const PROFILE = path.join(HERE, '.edge-online-profile-' + process.pid);
const SHOTS = path.join(HERE, 'shots');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const tag = Date.now().toString(36).slice(-5);
const look = { shirt: '#3d6fa8', hair: '#3a2617', skin: '#f0c8a8', pants: '#4a4438', hs: 0 };

async function api(p, token, body) {
  const r = await fetch(BASE + '/api' + p, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(`${p} ${r.status}: ${j.error || 'error'}`); return j;
}

class RawWS {
  async connect() { this.messages = []; this.waiters = []; this.ws = new WebSocket(WSURL); this.ws.onmessage = e => { const m = JSON.parse(e.data); this.messages.push(m); for (const w of [...this.waiters]) if (w.fn(m)) { this.waiters.splice(this.waiters.indexOf(w), 1); clearTimeout(w.timer); w.resolve(m); } }; await new Promise((res, rej) => { this.ws.onopen = res; this.ws.onerror = () => rej(new Error('ws fail')); }); return this; }
  send(o) { this.ws.send(JSON.stringify(o)); }
  waitFor(fn, label, ms = 6000) { const hit = this.messages.find(fn); if (hit) return Promise.resolve(hit); return new Promise((res, rej) => { const w = { fn, resolve: res }; w.timer = setTimeout(() => { this.waiters.splice(this.waiters.indexOf(w), 1); rej(new Error('timeout ' + label)); }, ms); this.waiters.push(w); }); }
  close() { try { this.ws.close(); } catch (e) { } }
}

class CDP {
  constructor(url) { this.url = url; this.id = 0; this.pending = new Map(); this.listeners = new Map(); this.errors = []; }
  open() { return new Promise((res, rej) => { this.ws = new WebSocket(this.url); this.ws.onopen = res; this.ws.onerror = () => rej(new Error('cdp ws error')); this.ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { const p = this.pending.get(m.id); if (p) { this.pending.delete(m.id); m.error ? p.reject(new Error(JSON.stringify(m.error))) : p.resolve(m.result); } return; } if (m.method === 'Runtime.exceptionThrown') this.errors.push('EXCEPTION: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text)); if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') this.errors.push('console.error: ' + m.params.args.map(a => a.value || a.description || '').join(' ')); } }); }
  send(method, params = {}) { return new Promise((resolve, reject) => { const id = ++this.id; this.pending.set(id, { resolve, reject }); this.ws.send(JSON.stringify({ id, method, params })); }); }
  close() { try { this.ws.close(); } catch (e) { } }
}

async function main() {
  fs.mkdirSync(SHOTS, { recursive: true });
  try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) { }
  const A = { name: ('netA' + tag).slice(0, 16), nick: '联A', pass: 'pet-pass-123' }, B = { name: ('netB' + tag).slice(0, 16), nick: '联B', pass: 'pet-pass-123' };
  const ra = await api('/register', null, A); A.token = ra.token;
  const rb = await api('/register', null, B); B.token = rb.token;
  await api('/me/look', A.token, { look });
  const islands = (await api('/islands', A.token)).islands; const home = islands.find(i => i.mine) || islands[0];
  await api('/my-island', A.token, { add: B.name });
  console.log('online browser test island', home.id, A.name, B.name);

  const proc = spawn(EDGE, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--window-size=1280,920', `--remote-debugging-port=${CDP_PORT}`, `--user-data-dir=${PROFILE}`, 'about:blank'], { stdio: 'ignore', windowsHide: true });
  let targets = null;
  for (let i = 0; i < 80; i++) { await sleep(250); try { const r = await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`); if (r.ok) { targets = await r.json(); if (targets.length) break; } } catch (e) { } }
  if (!targets) throw new Error('no DevTools');
  const cdp = new CDP(targets.find(t => t.type === 'page').webSocketDebuggerUrl); await cdp.open();
  await cdp.send('Runtime.enable'); await cdp.send('Page.enable'); await cdp.send('Log.enable');
  const ev = async expression => { const r = await cdp.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error('eval: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text)); return r.result.value; };
  const waitFor = async (expr, label, ms = 25000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (await ev(expr)) return true; } catch (e) { } await sleep(160); } throw new Error('timeout: ' + label); };
  const shot = async name => { const r = await cdp.send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(SHOTS, name), Buffer.from(r.data, 'base64')); console.log('shot:', name); };

  await cdp.send('Page.navigate', { url: URL0 }); await waitFor(`!!document.querySelector('#join')`, 'join');
  await ev(`localStorage.setItem('our-island-net', ${JSON.stringify(JSON.stringify({ token: A.token, name: A.name, look, island: home.id }))}); sessionStorage.setItem('island-auto','1'); location.reload()`);
  await waitFor(`!!window.__game && !!window.__game.pets`, 'online game init', 30000);
  await sleep(200);
  // 第一次进岛有开场：等它出现后跳过
  if (await ev(`!!document.querySelector('.glass button, button') && document.body.innerText.includes('跳过')`)) { await ev(`window.dispatchEvent(new KeyboardEvent('keydown',{code:'Escape',bubbles:true}))`); await sleep(1100); }
  await waitFor(`window.__game.T0 > 0.1 && !!window.__game.net`, 'online loop', 30000);
  console.log('online boot:', await ev(`JSON.stringify({mode:window.__game.net?'net':'solo', me:window.__game.me, island:window.__game.island, pets:window.__game.pets.list.length, others:window.__game.others.size})`));

  // 真实客户端买宠物（走 pets.buyPet → persist → petState 消息）
  const bought = await ev(`(()=>{const g=window.__game, ps=g.pets; g.inv.coin=5000; g.inv.fish=5; g.dirtyHud=true; ps.buyPet('cat.orange'); ps.buyPet('bird.budgie'); ps.setActive(ps.list[0].id); return {list:ps.list.map(p=>p.name), active:ps.state.active}})()`);
  console.log('bought online:', bought);
  await sleep(450);

  // 第二账号用裸 WebSocket 进岛，检查能收到 A 的宠物公开资料，并把自己的宠物状态/位置广播给真实浏览器
  const b = await new RawWS().connect(); b.send({ t: 'hello', v: 3, token: B.token, island: home.id, look });
  const bw = await b.waitFor(m => m.t === 'welcome', 'B welcome'); console.log('B sees:', JSON.stringify(bw.pets));
  if (!bw.pets.others.some(o => o.name === A.name && o.pub?.breed === 'cat.orange' && o.pub?.name === '橘猫')) throw new Error('B did not see A active pet');
  const bp = M.newPet('dog.shiba', 'shop'); bp.name = '柴柴'; bp.outfit = { neck: 'scarf_leaf' };
  b.send({ t: 'petState', state: M.normalizeAccount({ list: [bp], active: bp.id, codex: { 'dog.shiba': 1 }, wardrobe: { scarf_leaf: 1 }, beds: {} }) });
  b.send({ t: 'petPos', pos: { id: bp.id, x: 880, y: 936, d: 0, m: 1 } });
  await waitFor(`window.__game.pets.remote.size === 1`, 'remote pet on browser');
  await sleep(600);
  console.log('browser remote:', await ev(`JSON.stringify([...window.__game.pets.remote.values()].map(r=>({name:r.name,pub:r.pub,has:r.has,x:Math.round(r.x),y:Math.round(r.y)})))`));
  await ev(`window.__game.pets.update(0.016); window.__game.r.draw(0.016)`); await shot('pet-online-world.png');

  // 刷新（自动重进）：账户级宠物应还原；并检查客户端没有运行时错误
  await cdp.send('Page.reload', { ignoreCache: true });
  await sleep(1200);          // 等新文档开始加载，避免还读到旧页面的 window.__game
  await waitFor(`!!window.__game && window.__game.pets && window.__game.T0 > 0.1`, 'after reload online', 30000);
  console.log('after online reload:', await ev(`JSON.stringify({pets:window.__game.pets.list.map(p=>p.name), active:window.__game.pets.activePet()?.name, codex:Object.keys(window.__game.pets.state.codex).length})`));
  const names = await ev(`window.__game.pets.list.map(p=>p.name)`);
  if (names.length !== 2) throw new Error('online pets missing after reload');
  const errs = [...new Set(cdp.errors)].filter(e => !e.includes('favicon'));
  console.log('online unique errors:', JSON.stringify(errs));
  b.close(); cdp.close(); try { proc.kill(); } catch (e) { }
  if (errs.length) process.exitCode = 2;
}
main().then(() => setTimeout(() => process.exit(process.exitCode || 0), 100)).catch(e => { console.error(e.stack || e); process.exit(1); });
