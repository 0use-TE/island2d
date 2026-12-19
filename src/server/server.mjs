#!/usr/bin/env node
// 「我们的小岛」2D 联机服务器 —— 零依赖，只用 Node 内置模块（Node 18+）
//   node server/server.mjs          然后浏览器打开 http://服务器地址:8790
// 做这些事：
//   1. 提供游戏网页（index.html + js/）和后台面板（/admin）
//   2. 账号：注册、登录；每个账号自动有一座「我的小岛」，可以邀请好友
//   3. 管理员只有一个，账号密码写在 server/.env；公共岛由管理员在后台建
//   4. WebSocket（/ws）实时同步：位置、建造、砍树、种田、聊天、信件……
//   5. 所有岛常驻内存、一直在跑（洒水器、下雨浇地），每天自动备份
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { cleanPetAccount, publicPet, cleanPetPos } from './pets.mjs';
import { openDB } from './db.mjs';
import { campAction } from './features/camp.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
// 读 server/.env（KEY=VALUE 一行一个；已经在环境变量里的优先）
try {
  for (const line of fs.readFileSync(process.env.ENV_FILE || path.join(HERE, '.env'), 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line);
    if (m && !line.trim().startsWith('#') && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
} catch (e) { }
const PORT = +process.env.PORT || 8790;
const HOST = process.env.HOST || '0.0.0.0';
const GAME = path.resolve(process.env.GAME_DIR || path.join(HERE, '..'));
const DATA = path.resolve(process.env.DATA_DIR || path.join(HERE, 'data'));   // 只放备份文件；存档都在 PostgreSQL 里
const DATABASE_URL = process.env.DATABASE_URL || '';
const ADMIN_USER = (process.env.ADMIN_USER || 'admin').trim(), ADMIN_PASS = process.env.ADMIN_PASS || '';
const MAX_ISLANDS = +process.env.MAX_ISLANDS || 1000;   // 服务器上最多几座岛（含个人小岛）
const MAX_MSG = 256 * 1024;
const GRACE = 5000;                                     // 断线后等几毫秒才算离开
const MW = 112, MH = 92;                                // 地图大小（格），和 js/world.js 一致
const WET = 90000;                                      // 浇一次水管多久，和 js/game.js 一致
const BAK_DIR = path.join(DATA, 'backups');
fs.mkdirSync(BAK_DIR, { recursive: true });
const STARTED = Date.now();
const log = (...a) => { const d = new Date(), p = n => String(n).padStart(2, '0'); console.log(`${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`, ...a); };
// ---------------------------------------------------------------- 数据库（PostgreSQL）
// 岛上的实时状态在内存里，所以一个数据库同一时间只许一个游戏服务器连，否则会互相覆盖。
if (!DATABASE_URL) { console.error('\n没有设置 DATABASE_URL：在 server/.env 里写上 PostgreSQL 连接串，比如\nDATABASE_URL=postgres://island:密码@localhost:5432/island2d\n'); process.exit(1); }
let db;
try { db = await openDB(DATABASE_URL, log); }
catch (e) { console.error(`\n连不上数据库：${e.message}\n检查 server/.env 里的 DATABASE_URL，以及 PostgreSQL 有没有开。\n`); process.exit(1); }
if (!db) { console.error('\n这个数据库已经有一个游戏服务器在用了。两个服务器同时写会互相覆盖账号和岛屿；请先关掉那个，或者换一个数据库。\n'); process.exit(1); }
// 写数据库排成一队按顺序做：删账号不会被之前排着的保存又写回去；关服时等队伍走完
let dbQueue = Promise.resolve();
const dbDo = (what, fn) => (dbQueue = dbQueue.then(fn).catch(e => log(what + '失败', e.message)));
const writeJSON = (f, o) => { fs.writeFileSync(f + '.tmp', JSON.stringify(o)); fs.renameSync(f + '.tmp', f); };
const sha = s => crypto.createHash('sha256').update(String(s)).digest('hex');
const sameSecret = (a, b) => crypto.timingSafeEqual(Buffer.from(sha(a), 'hex'), Buffer.from(sha(b), 'hex'));

// ---------------------------------------------------------------- 服务器设置（后台面板里改，存在数据库 settings 表）
const SET_DEF = { register: 'open', regCode: '', homes: true, maxPlayers: +process.env.MAX_PLAYERS || 8, backupDays: 7 };
const S = Object.assign({}, SET_DEF, await db.loadSettings());
const saveSettings = () => dbDo('保存服务器设置', () => db.saveSettings(S));

// ---------------------------------------------------------------- 网页与静态文件
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8' };
function send(res, code, body, type, cache = 'no-cache', extra = {}) { res.writeHead(code, { 'Content-Type': type, 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff', ...extra }); res.end(body); }
function sendFile(res, f, cache) {
  fs.readFile(f, (err, buf) => { if (err) return send(res, 404, 'not found', 'text/plain'); send(res, 200, buf, MIME[path.extname(f)] || 'application/octet-stream', cache); });
}
function readBody(req) {
  return new Promise((ok, no) => {
    let n = 0; const parts = [];
    req.on('data', d => { n += d.length; if (n > 64 * 1024) { no(new Error('too big')); req.destroy(); } else parts.push(d); });
    req.on('end', () => { try { ok(parts.length ? JSON.parse(Buffer.concat(parts).toString('utf8')) : {}); } catch (e) { no(new Error('bad json')); } });
    req.on('error', no);
  });
}
async function handleHttp(req, res) {
  let p; try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch (e) { return send(res, 400, 'bad url', 'text/plain'); }
  if (p.startsWith('/api/')) return api(req, res, p);
  if (p === '/studio' || p.startsWith('/studio/')) {
    const session = /(?:^|;\s*)islandStudio=([a-zA-Z0-9_-]+)/.exec(req.headers.cookie || '')?.[1];
    const expires = session && adminSessions.get(sha(session));
    const valid = expires && expires > Date.now();
    const page = p === '/studio' || p === '/studio/';
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    if (!valid && !page) return send(res, 401, '{"error":"请登录工作台"}', MIME['.json'], 'no-store');
    if (p === '/studio/reviews' || p === '/studio/logout') {
      if (req.headers['x-studio'] !== '1') return send(res, 403, 'forbidden', 'text/plain');
      if (p.endsWith('logout')) {
        if (req.method !== 'POST') return send(res, 405, 'POST required', 'text/plain');
        res.setHeader('Set-Cookie','islandStudio=; HttpOnly; Path=/studio; SameSite=Strict; Max-Age=0');
      }
      req.headers.authorization = 'Bearer ' + session;
      return api(req, res, p.endsWith('logout') ? '/api/admin/logout' : '/api/admin/studio');
    }
    if (page) return sendFile(res, path.join(GAME, valid ? 'studio.html' : 'studio-login.html'), 'no-store');
    if (p === '/studio/check') return send(res, 200, JSON.stringify({ expires }), MIME['.json'], 'no-store');
    if (p === '/studio/intro') {
      const html = await fs.promises.readFile(path.join(GAME,'intro.html'),'utf8');
      return send(res,200,html.replace('<head>','<head><base href="/">'),MIME['.html'],'no-store');
    }
    if (p === '/studio/sandbox') {   // 训练场：游戏页面换成 studio-sandbox.js，只在内存里跑
      const html = await fs.promises.readFile(path.join(GAME,'index.html'),'utf8');
      return send(res,200,html.replace('src="js/main.js"','src="/studio/studio-sandbox.js"'),MIME['.html'],'no-store');
    }
    if (p === '/studio/ui') {
      const html = await fs.promises.readFile(path.join(GAME,'index.html'),'utf8');
      return send(res,200,html.replace('src="js/main.js"','src="/studio/studio-ui.js"'),MIME['.html'],'no-store');
    }
    if (/^\/studio\/studio(?:-assets|-ui|-design|-sandbox)?\.js$/.test(p)) return sendFile(res,path.join(GAME,'js',path.basename(p)),'no-store');
    return send(res,404,'not found','text/plain');
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'method not allowed', 'text/plain');
  if (p === '/' || p === '/index.html') {
    let html; try { html = await fs.promises.readFile(path.join(GAME, 'index.html'), 'utf8'); } catch (e) { return send(res, 500, '找不到 index.html，检查 GAME_DIR', 'text/plain; charset=utf-8'); }
    html = html.replace('<script type="module"', '<script>window.ISLAND_NET = true;</script>\n<script type="module"');
    return send(res, 200, html, MIME['.html']);
  }
  if (p === '/admin' || p === '/admin.html') return sendFile(res, path.join(GAME, 'admin.html'), 'no-cache');
  if (p === '/health') return send(res, 200, 'ok', 'text/plain');
  const m = /^\/js\/([a-z0-9_-]+(?:\/[a-z0-9_-]+)*\.js)$/i.exec(p);
  if (m && !/^studio/i.test(m[1])) return sendFile(res, path.join(GAME, 'js', m[1]), 'no-cache');
  send(res, 404, 'not found', 'text/plain');
}

// ---------------------------------------------------------------- 防猜密码：同一个 IP / 用户名连续输错几次就锁一会儿
const fails = new Map();
const locked = k => { const f = fails.get(k); return f && f.until > Date.now() ? Math.ceil((f.until - Date.now()) / 1000) : 0; };
function failed(k, max, ms) { const f = fails.get(k) || { n: 0, until: 0 }; if (++f.n >= max) { f.until = Date.now() + ms; f.n = 0; } fails.set(k, f); }
setInterval(() => { const now = Date.now(); for (const [k, f] of fails) if (f.until < now && !f.n) fails.delete(k); }, 600000).unref();

// ---------------------------------------------------------------- 账号（数据库 users 表）
// users[小写账号] = { name(英文账号), nick(昵称), salt, hash, look, created, lastSeen, banned, home, tokens: [{ h, exp }] }
const ACC = { users: {} };
for (const u of await db.loadUsers()) ACC.users[u.name.toLowerCase()] = u;
const tokIdx = new Map();   // 令牌哈希 → 小写名字
for (const [k, u] of Object.entries(ACC.users)) for (const t of u.tokens || []) tokIdx.set(t.h, k);
// 改过的账号先记下来，0.8 秒后一起写；改密码、注册这类要马上写
const dirtyUsers = new Set(); let accTimer = null;
const flushUsers = () => { clearTimeout(accTimer); accTimer = null; const list = [...dirtyUsers]; dirtyUsers.clear(); return dbDo('保存账号', () => db.saveUsers(list)); };
const saveAcc = (u, now) => { dirtyUsers.add(u); if (now) return flushUsers(); if (!accTimer) accTimer = setTimeout(flushUsers, 800); };
const NAME_RE = /^[A-Za-z][A-Za-z0-9_]{2,15}$/;      // 账号：英文字母开头，3–16 位字母、数字、下划线
const cleanNick = v => str(v, 40).replace(/[\p{C}<>]/gu, '').trim().slice(0, 12);   // 昵称：随便起，1–12 个字
const scrypt = (pass, salt) => new Promise((ok, no) => crypto.scrypt(pass, salt, 32, { N: 16384 }, (e, k) => e ? no(e) : ok(k.toString('hex'))));
async function setPassword(u, pass) { u.salt = crypto.randomBytes(16).toString('hex'); u.hash = await scrypt(pass, u.salt); dropTokens(u); }
async function checkPassword(u, pass) { const h = await scrypt(pass, u.salt); return crypto.timingSafeEqual(Buffer.from(h, 'hex'), Buffer.from(u.hash, 'hex')); }
function newToken(u) {
  const t = crypto.randomBytes(24).toString('base64url'), h = sha(t), k = u.name.toLowerCase();
  u.tokens = (u.tokens || []).filter(x => x.exp > Date.now()); u.tokens.push({ h, exp: Date.now() + 30 * 86400000 });
  while (u.tokens.length > 10) tokIdx.delete(u.tokens.shift().h);
  tokIdx.set(h, k); saveAcc(u); return t;
}
function dropTokens(u) { for (const t of u.tokens || []) tokIdx.delete(t.h); u.tokens = []; }
function userOf(token) {
  if (!token || typeof token !== 'string') return null;
  const h = sha(token), k = tokIdx.get(h), u = k && ACC.users[k]; if (!u) return null;
  const t = u.tokens.find(x => x.h === h); if (!t || t.exp < Date.now() || u.banned) return null;
  return u;
}
const nickOf = u => u.nick || u.name;
const pubUser = u => ({ name: u.name, nick: nickOf(u), look: u.look || null, home: u.home || null });

// ---------------------------------------------------------------- 岛屿（数据库 islands 表，全部常驻内存）
// st.meta = { name, kind: 'home' | 'public', owner(小写名字), access: 'open' | 'members' | 'pass', pass, members: [小写名字], max, paused, created }
const islands = new Map();
const clockNow = st => (st.clock.min + (Date.now() - st.clock.at) / 1000) % 1440;   // 游戏里 1 分钟 = 现实 1 秒，岛上时间一直在走
const newWorld = () => ({ structs: {}, tiles: {}, chests: [], boat: null, taken: {} });   // taken：全岛只有一份、被谁拿走了的东西（见 'take'）
const newId = () => crypto.randomBytes(5).toString('hex');
function newState(meta) {
  return { v: 2, name: meta.name, seed: 1 + crypto.randomInt(999999), created: Date.now(), clock: { at: Date.now(), min: 420 }, world: newWorld(), players: {}, mail: [], log: [], meta };
}
function migrate(st) {     // 3D 版的旧存档：地图完全不同，换一座新岛；信件、日志、外观留着
  if (st.v === 2) return st;
  st.v = 2; st.seed = 1 + crypto.randomInt(999999); st.world = newWorld();
  for (const p of Object.values(st.players || {})) { p.inv = null; p.player = null; }
  log('旧存档升级为 2D 岛屿', JSON.stringify(st.name)); return st;
}
function prune(st) {   // 去掉早已恢复原状的格子，存档不会越滚越大
  const now = Date.now(), T = st.world.tiles;
  for (const [k, v] of Object.entries(T)) if (v.e && v.e < now) delete T[k];
}
function mount(id, st) {
  const isl = { id, st, clients: new Map(), pos: {}, ghosts: new Map(), boatBy: null, dirty: false, timer: null, petState: new Map(), petPos: new Map() };
  islands.set(id, isl); return isl;
}
function createIsland(meta) {
  if (islands.size >= MAX_ISLANDS) return null;
  let id; do id = newId(); while (islands.has(id));
  const isl = mount(id, newState(Object.assign({ access: 'members', pass: '', members: [], max: null, paused: false, created: Date.now() }, meta)));
  touch(isl); log('新建岛屿', id, JSON.stringify(meta.name), meta.kind === 'home' ? `（${meta.owner} 的小岛）` : '（公共岛）'); return isl;
}
async function loadIslands() {
  for (const { id, state: st } of await db.loadIslands()) {
    if (!st || !st.meta) { log('读不了岛屿存档', id); continue; }
    migrate(st); prune(st); mount(id, st);
  }
  log(`读入 ${islands.size} 座岛`);
}
function touch(isl) { isl.dirty = true; if (!isl.timer) isl.timer = setTimeout(() => flush(isl), 1500); }
function flush(isl) {
  clearTimeout(isl.timer); isl.timer = null; if (!isl.dirty) return; isl.dirty = false;
  return dbDo('保存岛屿 ' + isl.id, () => db.saveIsland(isl.id, isl.st));
}
setInterval(() => { for (const isl of islands.values()) { const n = Object.keys(isl.st.world.tiles).length; prune(isl.st); if (Object.keys(isl.st.world.tiles).length !== n) touch(isl); } }, 600000).unref();
const maxOf = isl => { const m = isl.st.meta; return Math.max(1, isl.st.meta.kind === 'home' ? Math.min(m.max || S.maxPlayers, S.maxPlayers) : (m.max || S.maxPlayers)); };
const displayName = k => ACC.users[k] ? nickOf(ACC.users[k]) : k;
// 这个账号能不能进这座岛：'' = 能进；否则是原因
function canEnter(u, isl, pass) {
  const m = isl.st.meta, k = u.name.toLowerCase();
  if (m.paused) return 'paused';
  if (m.owner === k || (m.members || []).includes(k)) return '';
  if (m.kind === 'public' && m.access === 'open') return '';
  if (m.access === 'pass' && m.pass) {
    if (typeof pass === 'string' && pass && sameSecret(pass, m.pass)) { (m.members = m.members || []).push(k); touch(isl); return ''; }
    return 'need_pass';
  }
  return 'not_invited';
}
function islandInfo(isl, u) {
  const m = isl.st.meta, k = u ? u.name.toLowerCase() : null, mine = !!k && m.owner === k;
  const o = { id: isl.id, name: m.name, kind: m.kind, owner: m.owner ? displayName(m.owner) : null, mine, online: [...isl.clients.keys()], onlineNick: [...isl.clients.keys()].map(n => displayName(n.toLowerCase())), max: maxOf(isl), access: m.access, paused: !!m.paused, created: m.created };
  if (u) { o.need = canEnterDry(u, isl); const p = isl.st.players[u.name]; o.lastSeen = p ? p.lastSeen || p.first || 0 : 0; }
  if (mine || !u) { o.pass = m.pass || ''; o.members = (m.members || []).map(displayName); o.ownerMax = m.max || S.maxPlayers; }
  return o;
}
function canEnterDry(u, isl) { const m = isl.st.meta, k = u.name.toLowerCase(); if (m.paused) return 'paused'; if (m.owner === k || (m.members || []).includes(k)) return ''; if (m.kind === 'public' && m.access === 'open') return ''; return m.access === 'pass' && m.pass ? 'need_pass' : 'not_invited'; }
// 玩家能看到的岛：自己的、被邀请/已经进过的、所有公共岛
function visibleIslands(u) {
  const k = u.name.toLowerCase(), out = [];
  for (const isl of islands.values()) { const m = isl.st.meta; if (m.kind === 'public' || m.owner === k || (m.members || []).includes(k)) out.push(islandInfo(isl, u)); }
  const rank = i => i.mine ? 0 : i.kind === 'home' ? 1 : 2;
  return out.sort((a, b) => rank(a) - rank(b) || b.online.length - a.online.length || (b.lastSeen || 0) - (a.lastSeen || 0));
}
function ensureHome(u) {
  if (u.home && islands.has(u.home)) return islands.get(u.home);
  if (!S.homes) return null;
  const isl = createIsland({ name: `${nickOf(u)}的小岛`, kind: 'home', owner: u.name.toLowerCase(), access: 'members' });
  if (isl) { u.home = isl.id; saveAcc(u); } return isl;
}
function kickFrom(isl, k, code, msg) {     // 把某个人（小写名字）从岛上请出去
  for (const [n, c] of isl.clients) if (n.toLowerCase() === k) { c.send({ t: 'error', code, msg }); setTimeout(() => c.kill(4001), 200); }
}
function kickAll(isl, code, msg) { for (const c of isl.clients.values()) { c.send({ t: 'error', code, msg }); setTimeout(() => c.kill(4001), 200); } }
function resetIsland(isl) {
  backup('reset-' + isl.id); kickAll(isl, 'reset', '这座岛被重置了');
  const st = isl.st; st.seed = 1 + crypto.randomInt(999999); st.world = newWorld(); st.clock = { at: Date.now(), min: 420 }; st.mail = []; st.log = []; st.players = {}; isl.pos = {}; isl.boatBy = null;
  touch(isl); log('重置岛屿', isl.id, JSON.stringify(st.meta.name));
}
function deleteIsland(isl) {
  backup('delete-' + isl.id); kickAll(isl, 'deleted', '这座岛被删除了');
  clearTimeout(isl.timer); islands.delete(isl.id); dbDo('删除岛屿 ' + isl.id, () => db.deleteIsland(isl.id));
  for (const u of Object.values(ACC.users)) if (u.home === isl.id) { u.home = null; saveAcc(u); }
  log('删除岛屿', isl.id, JSON.stringify(isl.st.meta.name));
}

// ---------------------------------------------------------------- 岛一直在跑：洒水器、下雨浇地（没人在线也照样）
function hash(x, y, s = 0) {     // 和 js/util.js 一样，天气全岛一致
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296;
}
const raining = (st, now) => hash(Math.floor(now / 300000), 7, st.seed) < .2;
function waterAt(isl, i, now) {
  const T = isl.st.world.tiles, s = T[i]; if (!s || s.k !== 'soil' || !s.c) return false;
  const t = s.t || s.p || now, v = { ...s, w: now + WET, g: (s.g || 0) + (now - t) + Math.max(0, Math.min(now, s.w || 0) - t), t: now };
  T[i] = v; broadcast(isl, { t: 'op', by: '', op: { type: 'tile', i, v } }); return true;
}
let tickN = 0;
setInterval(() => {
  const now = Date.now(); tickN++;
  for (const isl of islands.values()) {
    const st = isl.st; if (st.meta.paused) continue; let n = 0;
    for (const s of Object.values(st.world.structs)) {
      if (s.k !== 'sprinkler') continue;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue; const x = s.x + dx, y = s.y + dy; if (x < 0 || y < 0 || x >= MW || y >= MH) continue;
        const i = y * MW + x, t = st.world.tiles[i];
        if (t && t.k === 'soil' && t.c && !(t.w > now + 20000) && waterAt(isl, i, now)) n++;
      }
    }
    if (tickN % 3 === 0 && raining(st, now)) for (const [i, t] of Object.entries(st.world.tiles)) if (t.k === 'soil' && t.c && !(t.w > now + WET * .5) && waterAt(isl, +i, now)) n++;
    if (n) touch(isl);
  }
}, 8000).unref();

// ---------------------------------------------------------------- 备份：每天一次，把内存里的全部存档打成一个 JSON 文件（放在 DATA_DIR/backups）
function backup(tag = 'auto') {
  try {
    const d = new Date(), p = n => String(n).padStart(2, '0'), stamp = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
    const f = `${stamp}_${tag}.json`, bundle = { at: Date.now(), settings: S, accounts: ACC, islands: Object.fromEntries([...islands.values()].map(i => [i.id, i.st])) };
    writeJSON(path.join(BAK_DIR, f), bundle);
    const keep = Date.now() - Math.max(1, S.backupDays) * 86400000;
    for (const b of fs.readdirSync(BAK_DIR)) { const st = fs.statSync(path.join(BAK_DIR, b)); if (st.mtimeMs < keep) fs.unlinkSync(path.join(BAK_DIR, b)); }
    log('备份完成', f); return f;
  } catch (e) { log('备份失败', e.message); return null; }
}
const backups = () => fs.readdirSync(BAK_DIR).filter(f => f.endsWith('.json')).map(f => ({ f, size: fs.statSync(path.join(BAK_DIR, f)).size, at: fs.statSync(path.join(BAK_DIR, f)).mtimeMs })).sort((a, b) => b.at - a.at);
setInterval(() => { const today = new Date().toDateString(); const last = backups().find(b => b.f.includes('_auto')); if (!last || new Date(last.at).toDateString() !== today) backup('auto'); }, 3600000).unref();

// ---------------------------------------------------------------- HTTP 接口
const reviews = await db.loadReviews();   // 素材库验收记录：id → [{ version, status, note, view, at }]
// 管理员登录：存在数据库里，重启服务器也不用重新登录；30 天有效；.env 改了管理员账号或密码，旧登录全部作废
const ADMIN_DAYS = 30, ADMIN_KEY = sha('admin:' + ADMIN_USER + ':' + ADMIN_PASS);
const adminSessions = new Map(await db.loadAdminSessions(ADMIN_KEY));   // 令牌哈希 → 过期时间
const dropAdmin = h => { if (adminSessions.delete(h)) dbDo('删除管理员登录', () => db.deleteAdminSession(h)); };
async function api(req, res, p) {
  const ip = req.socket.remoteAddress || '?';
  const J = (o, code = 200) => send(res, code, JSON.stringify(o), MIME['.json']);
  const E = (code, msg, extra) => J({ error: msg, ...extra }, code);
  let b = {};
  if (req.method === 'POST') { try { b = await readBody(req); } catch (e) { return E(400, '请求格式不对'); } if (!b || typeof b !== 'object') b = {}; }
  else if (req.method !== 'GET') return E(405, 'method not allowed');
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (p.startsWith('/api/admin/')) return adminApi(req, res, p.slice(11), b, token, ip, J, E);

  // ---- 不用登录
  if (p === '/api/info') return J({ register: S.register, homes: S.homes, maxPlayers: S.maxPlayers });
  if (p === '/api/register' && req.method === 'POST') {
    if (S.register === 'closed') return E(403, '服务器暂时不开放注册，找管理员开账号');
    if (S.register === 'code' && !(typeof b.code === 'string' && S.regCode && sameSecret(b.code.trim(), S.regCode))) return E(403, '注册码不对');
    if (locked('reg:' + ip)) return E(429, '注册太频繁了，等一会儿再试');
    const name = str(b.name, 16).trim(), nick = cleanNick(b.nick), pass = typeof b.pass === 'string' ? b.pass : '';
    if (!NAME_RE.test(name)) return E(400, '账号要 3–16 位，只能用英文字母、数字和下划线，并以字母开头');
    if (name.toLowerCase() === ADMIN_USER.toLowerCase()) return E(400, '这个账号不能用');
    if (!nick) return E(400, '起一个昵称吧');
    if (pass.length < 6 || pass.length > 72) return E(400, '密码至少 6 位');
    const k = name.toLowerCase(); if (ACC.users[k]) return E(409, '这个账号已经有人用了');
    const u = ACC.users[k] = { name, nick, look: null, created: Date.now(), lastSeen: 0, banned: false, home: null, tokens: [] };
    await setPassword(u, pass); failed('reg:' + ip, 5, 60000);
    ensureHome(u); const t = newToken(u); saveAcc(u, true); log('新账号', name, JSON.stringify(nick));
    return J({ token: t, me: pubUser(u), fresh: true });
  }
  if (p === '/api/login' && req.method === 'POST') {
    const name = str(b.name, 16).trim(), k = name.toLowerCase(), pass = typeof b.pass === 'string' ? b.pass : '';
    const w = locked('ip:' + ip) || locked('u:' + k); if (w) return E(429, `输错太多次了，${w} 秒后再试`);
    const u = ACC.users[k];
    if (!u || !(await checkPassword(u, pass))) { failed('ip:' + ip, 10, 60000); failed('u:' + k, 5, 60000); return E(401, '账号或密码不对'); }
    if (u.banned) return E(403, '这个账号被封禁了，找管理员');
    fails.delete('u:' + k); ensureHome(u);
    return J({ token: newToken(u), me: pubUser(u), fresh: !u.look });
  }

  // ---- 要登录
  const u = userOf(token); if (!u) return E(401, '请先登录', { login: true });
  if (p === '/api/logout' && req.method === 'POST') { const h = sha(token); u.tokens = u.tokens.filter(x => x.h !== h); tokIdx.delete(h); saveAcc(u); return J({ ok: true }); }
  if (p === '/api/me') { ensureHome(u); return J({ me: pubUser(u) }); }
  if (p === '/api/me/nick' && req.method === 'POST') {
    const n = cleanNick(b.nick); if (!n) return E(400, '昵称不能为空');
    u.nick = n; saveAcc(u);
    for (const i of islands.values()) { const pl = i.st.players[u.name]; if (pl) { pl.nick = n; touch(i); } if (i.clients.has(u.name)) broadcast(i, { t: 'nick', name: u.name, nick: n }); }
    return J({ ok: true, me: pubUser(u) });
  }
  if (p === '/api/me/look' && req.method === 'POST') { const l = cleanLook(b.look); if (!l) return E(400, '外观不对'); u.look = l; saveAcc(u); return J({ ok: true }); }
  if (p === '/api/me/password' && req.method === 'POST') {
    const w = locked('u:' + u.name.toLowerCase()); if (w) return E(429, `输错太多次了，${w} 秒后再试`);
    if (typeof b.old !== 'string' || !(await checkPassword(u, b.old))) { failed('u:' + u.name.toLowerCase(), 5, 60000); return E(401, '原密码不对'); }
    if (typeof b.pass !== 'string' || b.pass.length < 6 || b.pass.length > 72) return E(400, '新密码至少 6 位');
    await setPassword(u, b.pass); const t = newToken(u); saveAcc(u, true); return J({ ok: true, token: t });
  }
  if (p === '/api/islands') { ensureHome(u); return J({ islands: visibleIslands(u), me: pubUser(u) }); }
  if (p === '/api/my-island' && req.method === 'POST') {    // 岛主改自己小岛的设置
    const isl = islands.get(u.home); if (!isl) return E(404, '你还没有自己的小岛');
    const m = isl.st.meta;
    if (b.name != null) { const n = str(b.name, 20).trim(); if (n) m.name = isl.st.name = n; }
    if (b.access === 'members' || b.access === 'pass') m.access = b.access;
    if (b.pass != null) m.pass = str(b.pass, 32).trim();
    if (m.access === 'pass' && !m.pass) return E(400, '用口令的话，口令不能为空');
    if (b.max != null) m.max = int(b.max, 1, S.maxPlayers);
    if (typeof b.add === 'string' && b.add.trim()) {
      const k = b.add.trim().toLowerCase(); if (!ACC.users[k]) return E(404, `没有叫「${b.add.trim()}」的玩家`);
      if (k === m.owner) return E(400, '这是你自己'); if (!m.members.includes(k)) m.members.push(k);
    }
    if (typeof b.remove === 'string') { const k = b.remove.toLowerCase(); m.members = m.members.filter(x => x !== k); kickFrom(isl, k, 'removed', '岛主把你移出了这座岛'); }
    touch(isl); return J({ island: islandInfo(isl, u) });
  }
  if (p === '/api/my-island/reset' && req.method === 'POST') {
    const isl = islands.get(u.home); if (!isl) return E(404, '你还没有自己的小岛');
    resetIsland(isl); return J({ island: islandInfo(isl, u) });
  }
  return E(404, 'not found');
}

async function adminApi(req, res, p, b, token, ip, J, E) {
  if (!ADMIN_PASS) return E(503, '后台没开：在 server/.env 里设置 ADMIN_PASS 后重启服务器');
  if (p === 'login') {
    const w = locked('admin:' + ip) || locked('admin'); if (w) return E(429, `输错太多次了，${w} 秒后再试`);
    if (typeof b.user !== 'string' || typeof b.pass !== 'string' || !sameSecret(b.user.trim(), ADMIN_USER) || !sameSecret(b.pass, ADMIN_PASS)) { failed('admin:' + ip, 5, 300000); failed('admin', 20, 300000); log('后台登录失败', ip); return E(401, '账号或密码不对'); }
    fails.delete('admin:' + ip);
    const t = crypto.randomBytes(24).toString('base64url'), h = sha(t), exp = Date.now() + ADMIN_DAYS * 86400000;
    adminSessions.set(h, exp); dbDo('保存管理员登录', () => db.saveAdminSession(h, exp, ADMIN_KEY)); log('后台登录', ip);
    res.setHeader('Set-Cookie', 'islandStudio=' + t + '; HttpOnly; Path=/studio; SameSite=Strict; Max-Age=' + ADMIN_DAYS * 86400);
    return J({ token: t });
  }
  const exp = adminSessions.get(sha(token)); if (!exp || exp < Date.now()) { dropAdmin(sha(token)); return E(401, '请先登录后台', { login: true }); }
  if (p === 'logout') { dropAdmin(sha(token)); return J({ ok: true }); }
  if (p === 'studio') {
    if (req.method === 'POST') {
      const { id, version, status, note, previous, view } = b;
      if (typeof id !== 'string' || !/^[a-z]+\.[a-z0-9.]{1,64}$/i.test(id) ||
          typeof version !== 'string' || !/^[a-f0-9]{8}$/.test(version) ||
          !['pending','approved','changes'].includes(status) ||
          typeof note !== 'string' || note.length > 1000 || (status === 'changes' && !note.trim()) ||
          typeof view !== 'string' || view.length > 120) return E(400, '请检查验收内容');
      const history = reviews[id] ||= [];
      if (history.length !== previous) return E(409, '记录已更新，请复制意见后刷新页面');
      history.push({ version, status, note: note.trim(), view, at: Date.now() });
      await dbDo('保存验收记录', () => db.saveReview(id, history));
      return J(history);
    }
    return J(reviews);
  }
  if (p === 'state') {
    const users = Object.values(ACC.users).map(u => ({ name: u.name, nick: nickOf(u), created: u.created, lastSeen: u.lastSeen || 0, banned: !!u.banned, home: u.home || null, online: onlineWhere(u.name) }));
    const mem = process.memoryUsage();
    return J({
      uptime: Date.now() - STARTED, mem: mem.rss, node: process.version, settings: S, adminUser: ADMIN_USER,
      islands: [...islands.values()].map(i => islandInfo(i, null)).sort((a, b) => b.online.length - a.online.length || (a.kind === b.kind ? 0 : a.kind === 'public' ? -1 : 1)),
      users: users.sort((a, b) => (b.lastSeen || b.created) - (a.lastSeen || a.created)), backups: backups().slice(0, 60),
    });
  }
  if (p === 'settings' && req.method === 'POST') {
    if (['open', 'code', 'closed'].includes(b.register)) S.register = b.register;
    if (b.regCode != null) S.regCode = str(b.regCode, 32).trim();
    if (S.register === 'code' && !S.regCode) return E(400, '要用注册码的话，先填一个注册码');
    if (b.homes != null) S.homes = !!b.homes;
    if (b.maxPlayers != null) S.maxPlayers = int(b.maxPlayers, 1, 64);
    if (b.backupDays != null) S.backupDays = int(b.backupDays, 1, 365);
    saveSettings(); log('后台改了服务器设置', JSON.stringify(S)); return J({ settings: S });
  }
  if (p === 'island/create' && req.method === 'POST') {
    const name = str(b.name, 20).trim(); if (!name) return E(400, '岛名不能为空');
    const isl = createIsland({ name, kind: 'public', owner: null, access: ['open', 'members', 'pass'].includes(b.access) ? b.access : 'open', pass: str(b.pass, 32).trim(), max: b.max ? int(b.max, 1, 64) : null });
    if (!isl) return E(400, '岛太多了'); return J({ island: islandInfo(isl, null) });
  }
  const isl = b.id ? islands.get(String(b.id)) : null;
  if (p === 'island/update' && req.method === 'POST') {
    if (!isl) return E(404, '没有这座岛'); const m = isl.st.meta;
    if (b.name != null) { const n = str(b.name, 20).trim(); if (n) m.name = isl.st.name = n; }
    if (['open', 'members', 'pass'].includes(b.access) && !(m.kind === 'home' && b.access === 'open')) m.access = b.access;
    if (b.pass != null) m.pass = str(b.pass, 32).trim();
    if (b.max !== undefined) m.max = b.max ? int(b.max, 1, 64) : null;
    if (Array.isArray(b.members)) m.members = [...new Set(b.members.map(x => str(x, 12).trim().toLowerCase()).filter(k => ACC.users[k]))];
    if (b.paused != null) { m.paused = !!b.paused; if (m.paused) kickAll(isl, 'paused', '管理员暂停了这座岛'); }
    touch(isl); return J({ island: islandInfo(isl, null) });
  }
  if (p === 'island/reset' && req.method === 'POST') { if (!isl) return E(404, '没有这座岛'); resetIsland(isl); return J({ ok: true }); }
  if (p === 'island/delete' && req.method === 'POST') { if (!isl) return E(404, '没有这座岛'); deleteIsland(isl); return J({ ok: true }); }
  const u = typeof b.name === 'string' ? ACC.users[b.name.toLowerCase()] : null;
  if (p === 'user/password' && req.method === 'POST') {
    if (!u) return E(404, '没有这个账号'); if (typeof b.pass !== 'string' || b.pass.length < 6) return E(400, '新密码至少 6 位');
    await setPassword(u, b.pass); saveAcc(u, true); kickUser(u.name, 'relogin', '你的密码被管理员重置了，请重新登录'); log('后台重置密码', u.name); return J({ ok: true });
  }
  if (p === 'user/ban' && req.method === 'POST') {
    if (!u) return E(404, '没有这个账号'); u.banned = !!b.banned; if (u.banned) { dropTokens(u); kickUser(u.name, 'banned', '你的账号被封禁了'); }
    saveAcc(u, true); log(u.banned ? '封禁' : '解封', u.name); return J({ ok: true });
  }
  if (p === 'user/delete' && req.method === 'POST') {
    if (!u) return E(404, '没有这个账号'); kickUser(u.name, 'banned', '你的账号被删除了');
    const home = u.home && islands.get(u.home); if (home) deleteIsland(home);
    dropTokens(u); delete ACC.users[u.name.toLowerCase()];
    for (const i of islands.values()) { const m = i.st.meta; if (m.members?.includes(u.name.toLowerCase())) { m.members = m.members.filter(x => x !== u.name.toLowerCase()); touch(i); } }
    dirtyUsers.delete(u); dbDo('删除账号', () => db.deleteUser(u.name.toLowerCase())); log('删除账号', u.name); return J({ ok: true });
  }
  if (p === 'kick' && req.method === 'POST') { if (typeof b.name !== 'string') return E(400, '要踢谁？'); return J({ ok: kickUser(b.name, 'kicked', '你被管理员请出了小岛') > 0 }); }
  if (p === 'announce' && req.method === 'POST') {
    const text = str(b.text, 120).trim(); if (!text) return E(400, '公告不能为空');
    let n = 0; for (const i of islands.values()) { broadcast(i, { t: 'notice', text }); n += i.clients.size; } log('全服公告', text); return J({ ok: true, n });
  }
  if (p === 'backup' && req.method === 'POST') { const f = backup('manual'); return f ? J({ f }) : E(500, '备份失败，看服务器日志'); }
  if (p === 'backup/get') {
    const f = typeof b.f === 'string' && /^[\w.-]+\.json$/.test(b.f) ? path.join(BAK_DIR, b.f) : null; if (!f || !fs.existsSync(f)) return E(404, '没有这个备份');
    return send(res, 200, fs.readFileSync(f), MIME['.json'], 'no-store', { 'Content-Disposition': `attachment; filename="${b.f}"` });
  }
  return E(404, 'not found');
}
function onlineWhere(name) { for (const i of islands.values()) if (i.clients.has(name)) return i.st.meta.name; return null; }
function kickUser(name, code, msg) { let n = 0; for (const i of islands.values()) for (const [nm, c] of i.clients) if (nm.toLowerCase() === name.toLowerCase()) { c.send({ t: 'error', code, msg }); setTimeout(() => c.kill(4001), 200); n++; } return n; }

// ---------------------------------------------------------------- 极简 WebSocket（RFC 6455）
class Conn {
  constructor(sock) {
    this.sock = sock; this.buf = Buffer.alloc(0); this.frag = null; this.open = true; this.done = false; this.alive = Date.now(); this.h = {};
    sock.on('data', d => { try { this.onData(d); } catch (e) { log('帧解析出错', e.message); this.kill(1002); } });
    sock.on('close', () => this.closed()); sock.on('error', () => this.closed()); sock.on('end', () => this.closed());
  }
  on(ev, fn) { this.h[ev] = fn; }
  onData(d) {
    this.alive = Date.now();
    this.buf = this.buf.length ? Buffer.concat([this.buf, d]) : d;
    while (this.open && this.buf.length >= 2) {
      const b0 = this.buf[0], b1 = this.buf[1], fin = b0 & 0x80, op = b0 & 0x0f;
      let len = b1 & 0x7f, off = 2;
      if (!(b1 & 0x80)) return this.kill(1002);                       // 客户端发来的帧必须带掩码
      if (len === 126) { if (this.buf.length < 4) return; len = this.buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (this.buf.length < 10) return; if (this.buf.readUInt32BE(2)) return this.kill(1009); len = this.buf.readUInt32BE(6); off = 10; }
      if (len > MAX_MSG) return this.kill(1009);
      if (this.buf.length < off + 4 + len) return;
      const mask = this.buf.subarray(off, off + 4), data = Buffer.from(this.buf.subarray(off + 4, off + 4 + len));
      for (let i = 0; i < len; i++) data[i] ^= mask[i & 3];
      this.buf = this.buf.subarray(off + 4 + len);
      if (op === 8) return this.kill(1000);
      if (op === 9) { this.frame(10, data); continue; }
      if (op === 10) continue;
      if (op === 1 || op === 2) { if (fin) this.msg(data); else this.frag = [data]; }
      else if (op === 0 && this.frag) {
        this.frag.push(data); if (this.frag.reduce((s, b) => s + b.length, 0) > MAX_MSG) return this.kill(1009);
        if (fin) { const all = Buffer.concat(this.frag); this.frag = null; this.msg(all); }
      }
    }
  }
  msg(data) { let m; try { m = JSON.parse(data.toString('utf8')); } catch (e) { return; } try { this.h.message?.(m); } catch (e) { log('处理消息出错', e.stack); } }
  frame(op, payload) {
    if (!this.open || this.sock.destroyed) return;
    if (this.sock.writableLength > 8 * 1024 * 1024) return this.kill(1008);   // 对方太慢，积压过多
    const n = payload.length; let head;
    if (n < 126) head = Buffer.from([0x80 | op, n]);
    else if (n < 65536) { head = Buffer.alloc(4); head[0] = 0x80 | op; head[1] = 126; head.writeUInt16BE(n, 2); }
    else { head = Buffer.alloc(10); head[0] = 0x80 | op; head[1] = 127; head.writeUInt32BE(0, 2); head.writeUInt32BE(n, 6); }
    this.sock.write(Buffer.concat([head, payload]));
  }
  send(obj) { this.frame(1, Buffer.from(JSON.stringify(obj))); }
  kill(code = 1000) {
    if (this.open && !this.sock.destroyed) { const b = Buffer.alloc(2); b.writeUInt16BE(code); try { this.frame(8, b); } catch (e) { } }
    this.open = false; try { this.sock.end(); } catch (e) { } setTimeout(() => this.sock.destroy(), 1000).unref(); this.closed();
  }
  closed() { if (this.done) return; this.done = true; this.open = false; this.h.close?.(); }
}
const conns = new Set();
setInterval(() => { const now = Date.now(); for (const c of conns) { if (now - c.alive > 75000) c.kill(1001); else c.frame(9, Buffer.alloc(0)); } }, 25000).unref();

// ---------------------------------------------------------------- 数据清洗（客户端是朋友，但也别让坏数据把存档弄坏）
const num = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v)) ? v : d;
const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(num(v))));
const str = (v, n) => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, '').slice(0, n) : '';
const ident = v => (typeof v === 'string' || typeof v === 'number') && /^[\w:.-]{1,40}$/.test(String(v)) ? String(v) : null;
const color = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : null;
const cleanName = v => str(v, 12).trim();
function cleanLook(l) {
  if (!l || typeof l !== 'object') return null; const o = {};
  for (const k of ['shirt', 'pants', 'hair', 'skin', 'eye', 'shoes', 'brow', 'beard']) { const c = color(l[k]); if (c) o[k] = c; }     // 眉毛、胡子颜色为空 = 跟发色
  for (const [k, n] of [['hs', 16], ['ss', 5], ['ps', 2], ['hat', 3], ['acc', 4], ['ey', 5], ['sex', 1], ['bs', 5]]) if (l[k] != null) o[k] = int(l[k], 0, n);
  return Object.keys(o).length ? o : null;
}
// 功能模块的存档格子：{ 模块id: { v: 版本, data: 任意 JSON } }。服务器只管大小和格式，内容由模块自己读的时候校验
function cleanMods(m) {
  const o = {}; if (!m || typeof m !== 'object') return o; let n = 0;
  for (const [k, v] of Object.entries(m)) {
    if (!/^[a-z][a-z0-9-]{0,23}$/.test(k) || ++n > 30 || !v || typeof v !== 'object') continue;
    let j; try { j = JSON.stringify(v.data ?? null); } catch (e) { continue; }
    if (j.length > 8000) continue;
    o[k] = { v: int(v.v, 1, 1e6), data: JSON.parse(j) };
  }
  return o;
}
function cleanSlots(x) { if (!Array.isArray(x)) return null; return Array.from({ length: 30 }, (_, i) => (typeof x[i] === 'string' && /^[a-z]{1,12}$/.test(x[i]) ? x[i] : null)); }   // 背包格子的摆放（见 src/js/slots.js）
function cleanItems(inv, max = 1e9) { const o = {}; if (!inv || typeof inv !== 'object') return o; let n = 0; for (const [k, v] of Object.entries(inv)) { if (!/^[a-z]{1,12}$/.test(k) || ++n > 80) continue; o[k] = int(v, 0, max); } return o; }
const PXW = MW * 16, PXH = MH * 16;
const cleanXY = p => p && typeof p === 'object' && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: Math.max(0, Math.min(PXW, p.x)), y: Math.max(0, Math.min(PXH, p.y)), d: int(p.d, 0, 3) } : null;
function cleanPlayer(p) { const q = cleanXY(p); if (q && p.boat) q.boat = 1; return q; }
// 每一格的状态：只收已知的字段
const TS_STR = new Set(['k', 's', 'c', 'v']), TS_NUM = new Set(['hp', 'hd', 'e', 'rg', 'fa', 'b', 'p', 't', 'g', 'w', 'at']);
function cleanTile(v) {
  if (!v || typeof v !== 'object') return null; const o = {};
  for (const [k, x] of Object.entries(v)) {
    if (TS_STR.has(k) && typeof x === 'string' && /^[a-z]{1,10}$/.test(x)) o[k] = x;
    else if (TS_NUM.has(k) && typeof x === 'number' && Number.isFinite(x)) o[k] = x;
  }
  return Object.keys(o).length ? o : null;
}
const BUILDABLE = new Set(['tent', 'path', 'fence', 'lamp', 'campfire', 'bench', 'sign', 'flowerbed', 'scarecrow', 'sprinkler', 'well', 'house', 'windmill', 'lighthouse']);


function broadcast(isl, msg, except) { const b = Buffer.from(JSON.stringify(msg)); for (const [n, c] of isl.clients) if (n !== except) c.frame(1, b); }
function addLog(isl, by, text) { text = str(text, 40); if (!text) return; isl.st.log.push({ at: Date.now(), by, text }); if (isl.st.log.length > 300) isl.st.log.splice(0, isl.st.log.length - 300); }

// 世界变化：校验 → 写进存档 → 返回清洗后的版本转发给其他人
function applyOp(isl, o, by) {
  if (!o || typeof o !== 'object') return null;
  const w = isl.st.world; let r = null;
  switch (o.type) {
    case 'tile': {
      const i = int(o.i, -1, MW * MH); if (i < 0 || i >= MW * MH || o.i !== i) return null;
      const v = cleanTile(o.v);
      if (v) { if (!w.tiles[i] && Object.keys(w.tiles).length >= 6000) return null; w.tiles[i] = v; } else delete w.tiles[i];
      r = { type: 'tile', i, v }; break;
    }
    case 'struct+': {
      const id = ident(o.id), k = str(o.k, 16); if (!id || !BUILDABLE.has(k) || w.structs[id] || Object.keys(w.structs).length >= 1500) return null;
      const x = int(o.x, 0, MW - 1), y = int(o.y, 0, MH - 1);
      const npc = k === 'house' && o.npc && typeof o.npc === 'object' ? { name: cleanName(o.npc.name) || '居民', look: cleanLook(o.npc.look) } : null;
      const s = { k, x, y, by, npc, roof: color(o.roof), text: str(o.text, 80) || undefined };
      w.structs[id] = s; r = { type: 'struct+', id, ...s }; break;
    }
    case 'struct-': { const id = ident(o.id); if (!id || !w.structs[id]) return null; delete w.structs[id]; r = { type: 'struct-', id }; break; }
    case 'chest': { const i = int(o.i, 0, 20); if (w.chests[i]) return null; w.chests[i] = true; r = { type: 'chest', i }; break; }
    case 'clock': { const min = ((num(o.min) % 1440) + 1440) % 1440; isl.st.clock = { at: Date.now(), min }; r = { type: 'clock', min }; break; }
    case 'boat': {
      const p = cleanXY(o); if (!p) return null;
      if (o.on) { if (isl.boatBy && isl.boatBy !== by) return null; isl.boatBy = by; } else if (isl.boatBy === by) isl.boatBy = null;
      w.boat = p; r = { type: 'boat', ...p, by: isl.boatBy }; break;
    }
    default: return null;
  }
  if (o.log) addLog(isl, by, o.log);
  return r;
}


// ---------------------------------------------------------------- 连接
function onConnection(ws) {
  conns.add(ws);
  let isl = null, name = null;
  const tm = setTimeout(() => { if (!isl) ws.kill(1008); }, 20000);
  const fail = (code, msg) => { ws.send({ t: 'error', code, msg }); setTimeout(() => ws.kill(1000), 200); };
  ws.on('close', () => { conns.delete(ws); clearTimeout(tm); if (isl && isl.clients.get(name) === ws) leave(); });
  ws.on('message', m => {
    if (!m || typeof m.t !== 'string') return;
    if (!isl) { if (m.t === 'hello') hello(m); return; }
    if (isl.clients.get(name) !== ws) return;      // 已经被同一个人的新连接顶掉了
    handle(m);
  });

  function hello(m) {
    const u = userOf(m.token); if (!u) return fail('login', '登录过期了，请重新登录');
    const I = islands.get(String(m.island || '')); if (!I) return fail('no_island', '没有这座岛（可能被删除了）');
    const why = canEnter(u, I, m.pass);
    if (why === 'paused') return fail('paused', '这座岛被管理员暂停了');
    if (why === 'need_pass') return fail('need_pass', m.pass ? '口令不对' : '这座岛要口令');
    if (why === 'not_invited') return fail('not_invited', '岛主还没邀请你');
    const nm = u.name, cur = I.clients.get(nm); let re = false;
    if (!cur && I.ghosts.has(nm)) { clearTimeout(I.ghosts.get(nm)); I.ghosts.delete(nm); re = true; }   // 刚断开几秒又回来（刷新页面）：不算离开过
    if (cur) { I.clients.set(nm, ws); cur.send({ t: 'error', code: 'replaced', msg: '你在别的地方上了这座岛' }); cur.kill(4000); re = true; }   // 同一个账号又连上来：顶掉旧连接
    if (!cur && I.clients.size >= maxOf(I)) return fail('room_full', `这座岛最多同时 ${maxOf(I)} 人在线`);
    // 同一个账号在别的岛上：先离开那边
    for (const o of islands.values()) if (o !== I && o.clients.has(nm)) { const c = o.clients.get(nm); c.send({ t: 'error', code: 'replaced', msg: '你去了另一座岛' }); c.kill(4000); }
    isl = I; name = nm; isl.clients.set(name, ws); u.lastSeen = Date.now(); saveAcc(u);
    const lk = cleanLook(m.look); if (lk && !u.look) { u.look = lk; saveAcc(u); }
    const st = isl.st, first = !st.players[name];
    const me = st.players[name] || (st.players[name] = { look: null, inv: null, player: null, first: Date.now(), lastSeen: 0 });
    me.look = u.look || me.look; me.nick = nickOf(u); me.online = Date.now();
    const since = me.lastSeen || 0;
    prune(st);
    const myPets = cleanPetAccount(u.pets);
    if (myPets) u.pets = myPets;
    if (myPets && publicPet(myPets)) isl.petState.set(name, publicPet(myPets)); else isl.petState.delete(name);
    isl.petPos.delete(name);
    const otherPets = [...isl.clients.keys()].filter(n => n !== name).map(n => ({ name: n, pub: isl.petState.get(n) || null, pos: isl.petPos.get(n) || null })).filter(o => o.pub);
    ws.send({
      t: 'welcome', you: name, youNick: nickOf(u), island: st.meta.name, islandId: isl.id, kind: st.meta.kind, owner: st.meta.owner ? displayName(st.meta.owner) : null, seed: st.seed, clock: clockNow(st), now: Date.now(), first, since,
      world: st.world, boatBy: isl.boatBy, me: first ? null : { inv: me.inv, slots: me.slots || null, player: me.player, mods: me.mods || {} },
      pets: { mine: myPets, others: otherPets },
      others: Object.entries(st.players).filter(([n]) => n !== name).map(([n, p]) => ({ name: n, nick: p.nick || displayName(n.toLowerCase()), look: p.look, online: isl.clients.has(n), lastSeen: p.lastSeen, pos: isl.clients.has(n) ? isl.pos[n] || null : null })),
      mail: st.mail.slice(-80), log: re ? [] : st.log.filter(e => e.at > since && e.by !== name).slice(-40),
    });
    broadcast(isl, { t: 'join', name, nick: me.nick, look: me.look, re: re ? 1 : 0 }, name);
    log(`${name} ${re ? '重新连上' : '进入'}「${st.meta.name}」(在线 ${isl.clients.size})`); touch(isl);
  }
  function leave() {     // 先留 5 秒：刷新页面、切网络马上回来的话，别人看不到"离开/上岛"刷屏
    const I = isl, nm = name; I.clients.delete(nm);
    I.ghosts.set(nm, setTimeout(() => { I.ghosts.delete(nm); gone(I, nm); }, GRACE));
  }
  function gone(isl, name) {
    const st = isl.st, p = st.players[name];
    delete isl.pos[name]; if (p) p.lastSeen = Date.now();
    isl.petState.delete(name); isl.petPos.delete(name);
    if (isl.boatBy === name) { isl.boatBy = null; const b = st.world.boat; if (b) broadcast(isl, { t: 'op', by: name, op: { type: 'boat', ...b, by: null } }); }
    broadcast(isl, { t: 'leave', name, lastSeen: Date.now() });
    const u = ACC.users[name.toLowerCase()]; if (u) { u.lastSeen = Date.now(); saveAcc(u); }
    log(`${name} 离开「${st.meta.name}」(在线 ${isl.clients.size})`); touch(isl); if (!isl.clients.size) flush(isl);
  }
  function handle(m) {
    const st = isl.st;
    switch (m.t) {
      case 'pos': {
        const xy = cleanXY(m); if (!xy) return;
        const p = { t: 'pos', name, x: xy.x, y: xy.y, d: xy.d, mv: int(m.mv, 0, 500), ac: int(m.ac, 0, 1e9), tl: /^[a-z0-9]{0,8}$/.test(m.tl || '') ? m.tl || '' : '', boat: m.boat ? 1 : 0, sit: m.sit ? 1 : 0, sw: m.sw ? 1 : 0, wv: m.wv ? 1 : 0 };
        isl.pos[name] = p; broadcast(isl, p, name); break;
      }
      case 'me': {
        const P = st.players[name]; P.inv = cleanItems(m.inv); P.slots = cleanSlots(m.slots); P.player = cleanPlayer(m.player); if (m.mods) P.mods = cleanMods(m.mods);
        if (m.boat && isl.boatBy === name) st.world.boat = cleanXY(m.boat);
        touch(isl); break;
      }
      case 'op': {
        const r = applyOp(isl, m.op, name);
        if (r) { broadcast(isl, { t: 'op', by: name, op: r }, name); touch(isl); }
        else if (m.op?.type === 'boat' && m.op.on) ws.send({ t: 'op', by: isl.boatBy, op: { type: 'boat', ...st.world.boat, by: isl.boatBy } });   // 船被别人抢先了
        break;
      }
      case 'camp': {
        const now = Date.now();
        const result = campAction(isl, name, m.action, now, clockNow(st));
        if (result.ok) {
          addLog(isl, name, { tent: '修好了帐篷', fire: '生起了篝火', sleep: '在帐篷里睡到了天亮' }[m.action]);
          touch(isl);
          broadcast(isl, { t: 'op', by: name, op: result.op }, name);
        }
        ws.send({ t: 'campRes', ...result });
        break;
      }
      case 'take': {   // 全岛只有一份的东西：服务器说了算，先到先得。回给请求的人结果，再告诉其他人
        const key = typeof m.key === 'string' && /^[a-z0-9][a-z0-9:.-]{0,47}$/.test(m.key) ? m.key : null, rid = int(m.rid, 0, 1e9);
        if (!key) return;
        if (key.startsWith('camp:')) { ws.send({ t: 'takeRes', rid, key, ok: false, by: null }); break; }
        const w = st.world; w.taken ||= {};
        if (w.taken[key] || Object.keys(w.taken).length >= 5000) { ws.send({ t: 'takeRes', rid, key, ok: false, by: w.taken[key] || null }); break; }
        w.taken[key] = name; ws.send({ t: 'takeRes', rid, key, ok: true, by: name });
        broadcast(isl, { t: 'op', by: name, op: { type: 'take', key } }, name); touch(isl); break;
      }
      case 'petState': {
        const u = ACC.users[name.toLowerCase()]; if (!u) return;
        const cleaned = cleanPetAccount(m.state);
        if (!cleaned) { ws.send({ t: 'error', msg: '宠物数据格式不对' }); return; }
        u.pets = cleaned; saveAcc(u);
        const pub = publicPet(cleaned);
        if (pub) isl.petState.set(name, pub); else isl.petState.delete(name);
        broadcast(isl, { t: 'petState', name, pub }, name);
        break;
      }
      case 'petPos': {
        const pos = cleanPetPos(m.pos); if (!pos) return;
        isl.petPos.set(name, pos);
        broadcast(isl, { t: 'petPos', name, pos }, name);
        break;
      }
      case 'look': { const l = cleanLook(m.look); if (l) { st.players[name].look = l; const u = ACC.users[name.toLowerCase()]; if (u) { u.look = l; saveAcc(u); } broadcast(isl, { t: 'look', name, look: l }, name); touch(isl); } break; }
      case 'chat': { const text = str(m.text, 120).trim(); if (text) broadcast(isl, { t: 'chat', name, text }, name); break; }
      case 'emote': { broadcast(isl, { t: 'emote', name, e: str(m.e, 12) }, name); break; }
      case 'mail': {
        const text = str(m.text, 300).trim(), gift = cleanItems(m.gift, 99999); for (const k of Object.keys(gift)) if (!gift[k]) delete gift[k];
        if (!text && !Object.keys(gift).length) return;
        const mail = { id: crypto.randomBytes(6).toString('hex'), from: name, at: Date.now(), text, gift: Object.keys(gift).length ? gift : null, claimed: null };
        st.mail.push(mail); if (st.mail.length > 300) st.mail.splice(0, st.mail.length - 300);
        addLog(isl, name, mail.gift ? '寄来一封带礼物的信' : '寄来一封信');
        broadcast(isl, { t: 'mail', m: mail }); touch(isl); break;
      }
      case 'claim': {
        const mail = st.mail.find(x => x.id === m.id);
        if (!mail || !mail.gift || mail.claimed || mail.from === name) { ws.send({ t: 'claimed', id: m.id, ok: false }); return; }
        mail.claimed = name; ws.send({ t: 'claimed', id: mail.id, ok: true, gift: mail.gift });
        broadcast(isl, { t: 'mailUpd', id: mail.id, claimed: name }, name); touch(isl); break;
      }
    }
  }
}


// ---------------------------------------------------------------- 启动
const server = http.createServer((req, res) => { handleHttp(req, res).catch(e => { log('HTTP 出错', e.stack); try { send(res, 500, 'error', 'text/plain'); } catch (x) { } }); });
server.on('upgrade', (req, sock) => {
  let p = ''; try { p = new URL(req.url, 'http://x').pathname; } catch (e) { }
  const key = req.headers['sec-websocket-key'];
  if (p !== '/ws' || (req.headers.upgrade || '').toLowerCase() !== 'websocket' || !key) { sock.end('HTTP/1.1 400 Bad Request\r\n\r\n'); return; }
  const accept = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + accept + '\r\n\r\n');
  sock.setNoDelay(true); sock.setKeepAlive(true, 30000);
  onConnection(new Conn(sock));
});
await loadIslands();
server.listen(PORT, HOST, () => {
  log(`我们的小岛（2D）联机服务器已启动：http://${HOST === '0.0.0.0' ? '服务器IP' : HOST}:${PORT}`);
  log(`游戏文件 ${GAME}　存档在 PostgreSQL　备份 ${BAK_DIR}`);
  log(ADMIN_PASS ? `后台面板：/admin（管理员 ${ADMIN_USER}）` : '后台面板没开：在 server/.env 里设置 ADMIN_PASS');
});
let closing = false;
const bye = async () => {
  if (closing) return; closing = true; log('正在保存所有岛屿……');
  for (const isl of islands.values()) flush(isl); flushUsers();
  await dbQueue; await db.close(); process.exit(0);
};
process.on('SIGINT', bye); process.on('SIGTERM', bye);
