// 联机：进岛界面、和服务器同步世界、显示朋友、聊天、信件与礼物
// 只有从联机服务器打开网页时才启用（服务器会在页面里注入 window.ISLAND_NET）
import { charSheet } from './farmer.js';
import { creatorView, randomLook } from './creator.js';
import { ITEMS } from './ui.js';
import { SFX, TILE } from './util.js';
import { DEFS } from './world.js';

const CRED = 'our-island-net';
const KICK = new Set(['kicked', 'banned', 'removed', 'reset', 'deleted', 'paused', 'replaced', 'relogin']);   // 这些情况断开后不自动重连
const fmtG = c => Object.entries(c || {}).map(([k, n]) => `${ITEMS[k]?.n || k}×${n}`).join('  ');
const ago = t => { const s = (Date.now() - t) / 1000; return s < 90 ? '刚刚' : s < 3600 ? `${s / 60 | 0} 分钟前` : s < 86400 ? `${s / 3600 | 0} 小时前` : `${s / 86400 | 0} 天前`; };
const loadCred = () => { try { return JSON.parse(localStorage.getItem(CRED) || '{}') || {}; } catch (e) { return {}; } };
const saveCred = c => { try { localStorage.setItem(CRED, JSON.stringify(c)); } catch (e) { } };
const wsUrl = () => (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws';
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

// 按住才生效的按钮：按下时进度条从左往右走，走满才调用 done；中途松开就回到原样。鼠标、触屏、空格/回车都行
function holdButton(b, ms, done) {
  let t0 = 0, raf = 0;
  const stop = () => { cancelAnimationFrame(raf); t0 = 0; b.style.setProperty('--hold', '0%'); b.classList.remove('holding'); };
  const tick = () => {
    const k = Math.min(1, (performance.now() - t0) / ms); b.style.setProperty('--hold', (k * 100).toFixed(1) + '%');
    if (k >= 1) { stop(); done(); } else raf = requestAnimationFrame(tick);
  };
  const start = e => { if (t0 || b.disabled) return; if (e.type === 'keydown' && e.key !== ' ' && e.key !== 'Enter') return; if (e.type === 'keydown') e.preventDefault(); t0 = performance.now(); b.classList.add('holding'); raf = requestAnimationFrame(tick); };
  b.addEventListener('pointerdown', start); b.addEventListener('keydown', start);
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel', 'keyup', 'blur']) b.addEventListener(ev, stop);
  b.addEventListener('contextmenu', e => e.preventDefault());   // 手机上长按不要弹菜单
}

// ---------------------------------------------------------------- 连接
export class Net {
  constructor() { this.h = {}; this.ws = null; this.buffer = null; }
  on(t, fn) { this.h[t] = fn; }
  connect() {
    return new Promise((res, rej) => {
      let done = false; const ws = new WebSocket(wsUrl()); this.ws = ws;
      const end = (f, v) => { if (!done) { done = true; clearTimeout(tm); f(v); } };
      const tm = setTimeout(() => { end(rej, new Error('连接超时')); try { ws.close(); } catch (e) { } }, 10000);
      ws.onopen = () => end(res);
      ws.onerror = () => end(rej, new Error('连不上服务器'));
      ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } const f = this.h[m.t]; if (f) f(m); else if (this.buffer) this.buffer.push(m); };
      ws.onclose = () => { if (done) this.h.close?.(); };
    });
  }
  send(o) { if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(o)); }
}

// ---------------------------------------------------------------- 岛屿列表里的角色小像：原地踏步，慢慢转身
const HERO_DIRS = [0, 2, 3, 1];      // 正面 → 右 → 背面 → 左
function heroCanvas(look) {
  const cv = el('canvas', 'jp-hero'); cv.width = 24; cv.height = 36; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', '我的角色');
  const sheet = charSheet(look), g = cv.getContext('2d'), t0 = performance.now();
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;     // 减少动态：踏步和转身都慢一些
  const draw = () => {
    if (!cv.isConnected && performance.now() - t0 > 500) return;
    const t = (performance.now() - t0) * (calm ? .5 : 1), f = (t / 170 | 0) % 4, d = HERO_DIRS[(t / 2600 | 0) % 4];
    g.clearRect(0, 0, 24, 36); g.drawImage(sheet, f * 20, d * 34, 20, 34, 2, 1, 20, 34);
    requestAnimationFrame(draw);
  };
  draw(); return cv;
}

// 密码框右边加一个「显示 / 隐藏」按钮
function pwToggle(inp) {
  const wrap = el('span', 'pw'), b = el('button', 'pw-eye', '显示'); b.type = 'button'; b.setAttribute('aria-label', '显示密码'); b.setAttribute('aria-pressed', 'false');
  inp.replaceWith(wrap); wrap.append(inp, b);
  b.onmousedown = e => e.preventDefault();      // 点按钮时光标留在输入框里
  b.onclick = () => { const show = inp.type === 'password'; inp.type = show ? 'text' : 'password'; b.textContent = show ? '隐藏' : '显示'; b.setAttribute('aria-label', show ? '隐藏密码' : '显示密码'); b.setAttribute('aria-pressed', String(show)); };
}

// ---------------------------------------------------------------- 账号接口
async function API(p, body) {
  const c = loadCred(), h = { 'Content-Type': 'application/json' }; if (c.token) h.Authorization = 'Bearer ' + c.token;
  let r; try { r = await fetch('/api' + p, { method: body ? 'POST' : 'GET', headers: h, body: body ? JSON.stringify(body) : undefined }); } catch (e) { throw new Error('连不上服务器'); }
  let j = {}; try { j = await r.json(); } catch (e) { }
  if (!r.ok) { const e = new Error(j.error || `出错了（${r.status}）`); e.login = !!j.login; throw e; }
  return j;
}
const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const NEED = { need_pass: '要口令', not_invited: '没被邀请', paused: '暂停中' };

// ---------------------------------------------------------------- 进岛：登录 → （第一次捏人）→ 岛屿列表 → 进岛
export function joinIsland(ui) {
  return new Promise(resolve => {
    const c = loadCred(); let me = null, info = { register: 'open', homes: true, maxPlayers: 8 };
    let hashId = ''; try { hashId = decodeURIComponent(location.hash.slice(1)); } catch (e) { }
    const box = el('div', 'glass'); box.id = 'join'; document.getElementById('loading').append(box);
    const view = html => { box.innerHTML = '<div class="jb">' + html + '</div>'; box.firstChild.scrollTop = 0; box.querySelectorAll('input[type=password]').forEach(pwToggle); return id => box.querySelector('#' + id); };   // 外框不动，里层 .jb 滚动
    const errOf = $ => t => { const e = $('jErr'); if (e) e.textContent = t || ''; };
    const busyBtn = async (b, fn) => { if (b.disabled) return; b.disabled = true; try { await fn(); } finally { b.disabled = false; } };

    start();
    async function start() {
      ui.status('正在连接服务器……');
      try { info = await API('/info'); } catch (e) { ui.status(''); return screenDown(e.message); }
      if (c.token) {
        try { me = (await API('/me')).me; ui.status(''); return afterLogin(); }
        catch (e) { if (!e.login) { ui.status(''); return screenDown(e.message); } c.token = ''; saveCred(c); }
      }
      ui.status(''); screenLogin('login');
    }
    function screenDown(msg) {
      const $ = view(`<h2>连不上服务器</h2><p class="fine">${esc(msg)}。确认服务器开着、地址没错。</p>
        <div class="row"><button type="button" id="jRetry" class="pri">再试一次</button></div>`);
      $('jRetry').onclick = start;
    }

    // ---- 登录 / 注册
    function screenLogin(mode) {
      const reg = mode === 'reg', closed = info.register === 'closed';
      const $ = view(`<h2>${reg ? '注册账号' : '登录'}</h2>
        <label>账号<input id="jName" maxlength="16" autocomplete="username" autocapitalize="off" spellcheck="false" inputmode="latin" placeholder="${reg ? '字母开头，3–16 位字母、数字、下划线' : ''}"></label>
        ${reg ? '<label>昵称<input id="jNick" maxlength="12" autocomplete="nickname"></label>' : ''}
        <label>密码<input id="jPass" type="password" maxlength="72" autocomplete="${reg ? 'new-password' : 'current-password'}" placeholder="${reg ? '至少 6 位' : ''}"></label>
        ${reg ? '<label>再输一次密码<input id="jPass2" type="password" maxlength="72" autocomplete="new-password"></label>' : ''}
        ${reg && info.register === 'code' ? '<label>注册码<input id="jCode" maxlength="32" autocomplete="off" ></label>' : ''}
        <p id="jErr" role="alert"></p>
        <div class="row"><button type="button" id="jSwap">${reg ? '已有账号，去登录' : closed ? '' : '没有账号？注册'}</button><button type="button" id="jGo" class="pri">${reg ? '注册并上岛' : '登录'}</button></div>
        ${!reg && closed ? '<p class="fine">服务器暂时不开放注册，找管理员开账号。</p>' : ''}`);
      const err = errOf($); $('jName').value = c.name || '';
      if (!$('jSwap').textContent) $('jSwap').remove(); else $('jSwap').onclick = () => screenLogin(reg ? 'login' : 'reg');
      $('jName').oninput = () => { const v = $('jName').value, f = v.replace(/[^A-Za-z0-9_]/g, ''); if (v !== f) { $('jName').value = f; err('账号只能用英文字母、数字和下划线'); } };
      const go = () => busyBtn($('jGo'), async () => {
        const name = $('jName').value.trim(), pass = $('jPass').value, nick = $('jNick')?.value.trim() || '';
        if (!name || !pass) return err('账号和密码都要填');
        if (reg && !/^[A-Za-z][A-Za-z0-9_]{2,15}$/.test(name)) return err('账号要 3–16 位，英文字母开头，只能用字母、数字和下划线');
        if (reg && !nick) return err('起一个昵称吧');
        if (reg && pass !== $('jPass2').value) return err('两次密码不一样');
        err(''); ui.status(reg ? '正在注册……' : '正在登录……');
        try {
          const r = await API(reg ? '/register' : '/login', { name, nick, pass, code: $('jCode')?.value || '' });
          Object.assign(c, { token: r.token, name: r.me.name }); saveCred(c); me = r.me; ui.status(''); afterLogin();
        } catch (e) { ui.status(''); err(e.message); }
      });
      $('jGo').onclick = go; box.onkeydown = e => { if (e.key === 'Enter') go(); };
      setTimeout(() => ($('jName').value ? $('jPass') : $('jName')).focus(), 50);
    }
    function afterLogin() {
      box.onkeydown = null;
      if (!me.look) return screenLook(true);
      c.look = me.look; saveCred(c);
      let auto = false; try { auto = sessionStorage.getItem('island-auto') === '1'; } catch (e) { }
      if (hashId) { const id = hashId; hashId = ''; return enter(id); }
      if (auto && c.island) return enter(c.island);
      screenList();
    }

    // ---- 外观（第一次登录必须先捏人）
    function screenLook(first) {
      const look = Object.assign({}, me.look || c.look || randomLook());
      const $ = view(`<h2>${first ? '先捏一个自己' : '外观'}</h2><div id="jLook"></div><p id="jErr" role="alert"></p>
        <div class="row">${first ? '' : '<button type="button" id="jBack">返回</button>'}<button type="button" id="jGo" class="pri">${first ? '就这样，上岛' : '保存'}</button></div>`);
      $('jLook').append(creatorView(look, l => Object.assign(look, l))); const err = errOf($);
      if ($('jBack')) $('jBack').onclick = screenList;
      $('jGo').onclick = () => busyBtn($('jGo'), async () => {
        try { await API('/me/look', { look }); me.look = look; c.look = look; saveCred(c); first ? afterLogin() : screenList(); } catch (e) { err(e.message); }
      });
    }

    // ---- 岛屿列表
    async function screenList(msg, passFor) {
      const $ = view(`<div class="jp">
        <aside class="jp-me"><div id="jHero"></div>
          <div class="jp-who"><b class="jp-nick">${esc(me.nick || me.name)}</b><span class="jp-acc">账号 ${esc(me.name)}</span></div>
          <div class="jp-btns"><button type="button" id="jLk">换外观</button><button type="button" id="jNk">改昵称</button><button type="button" id="jPw">改密码</button><button type="button" id="jOut" class="ghost">退出登录</button></div></aside>
        <section class="jp-main"><h2>今天去哪座岛？</h2><p id="jErr" role="alert"></p><div id="jList" class="jl"><p class="fine">正在读岛屿列表……</p></div></section></div>`);
      const err = errOf($); err(msg);
      $('jHero').append(heroCanvas(me.look || c.look || {}));
      $('jLk').onclick = () => screenLook(false); $('jPw').onclick = screenPassword; $('jNk').onclick = screenNick;
      $('jOut').onclick = async () => { try { await API('/logout', {}); } catch (e) { } c.token = ''; c.island = ''; saveCred(c); me = null; screenLogin('login'); };
      let list; try { const r = await API('/islands'); list = r.islands; me = r.me; } catch (e) { if (e.login) { c.token = ''; saveCred(c); return screenLogin('login'); } return err(e.message); }
      const L = $('jList'); L.innerHTML = '';
      const groups = [['我的小岛', i => i.mine], ['好友的小岛', i => !i.mine && i.kind === 'home'], ['公共岛', i => i.kind === 'public']];
      for (const [title, f] of groups) {
        const items = list.filter(f); if (!items.length && title !== '我的小岛') continue;
        L.append(el('h3', '', title));
        if (!items.length) { L.append(el('p', 'fine', info.homes ? '还没有，刷新一下试试' : '服务器关掉了个人小岛，去公共岛玩吧')); continue; }
        for (const i of items) {
          const r = el('div', 'jl-row');
          const who = i.online.length ? `${i.online.length}/${i.max} 在线：${(i.onlineNick || i.online).join('、')}` : `0/${i.max} 在线`;
          r.innerHTML = `<div class="jl-n"><b>${esc(i.name)}</b><small>${i.kind === 'home' && !i.mine ? esc(i.owner) + ' 的岛 · ' : ''}${esc(who)}${i.lastSeen ? ' · 上次来是' + ago(i.lastSeen) : ''}</small></div>`;
          const act = el('div', 'jl-a');
          if (i.need) act.append(el('span', 'jl-tag', NEED[i.need] || i.need));
          if (i.mine) { const s = el('button', '', '设置'); s.type = 'button'; s.onclick = () => screenMine(i); act.append(s); }
          if (i.need !== 'not_invited' && i.need !== 'paused') {
            const g = el('button', 'pri', '进岛'); g.type = 'button'; act.append(g);
            const ask = () => { if (r.querySelector('.jl-pass')) return; const p = el('div', 'jl-pass'); p.innerHTML = '<input type="password" maxlength="32" placeholder="这座岛的口令" aria-label="口令">'; r.append(p); const inp = p.querySelector('input'); inp.focus(); inp.onkeydown = e => { if (e.key === 'Enter') enter(i.id, inp.value); }; };
            g.onclick = () => { const inp = r.querySelector('.jl-pass input'); if (i.need === 'need_pass' && !inp) return ask(); enter(i.id, inp?.value); };
            if (passFor === i.id) ask();
          }
          r.prepend(act); r.prepend(r.querySelector('.jl-n')); r.prepend(el('span', 'jl-ic ' + (i.kind === 'public' ? 'pub' : 'home'))); L.append(r);
        }
      }
    }

    // ---- 我的小岛设置
    function screenMine(i) {
      const opts = Array.from({ length: info.maxPlayers || 8 }, (_, k) => `<option value="${k + 1}"${k + 1 === Math.min(i.ownerMax, info.maxPlayers || 8) ? ' selected' : ''}>${k + 1} 人</option>`).join('');
      const link = `${location.origin}/#${i.id}`;
      const $ = view(`<h2>设置</h2>
        <label>岛名<input id="mName" maxlength="20"></label>
        <label>谁能上岛<select id="mAcc"><option value="members">只有我邀请的好友</option><option value="pass">好友，再加上知道口令的人</option></select></label>
        <label id="mPassL">口令<input id="mPass" maxlength="32" autocomplete="off" ></label>
        <label>同时在线最多<select id="mMax">${opts}</select></label>
        <div><b class="fine">好友</b><div id="mMem" class="jl-mem"></div>
          <div class="jl-add"><input id="mAdd" maxlength="16" autocapitalize="off" spellcheck="false" placeholder="好友的账号" aria-label="好友的账号"><button type="button" id="mAddB">邀请</button></div></div>
        <p class="fine">邀请链接：<code id="mLink"></code> <button type="button" id="mCopy">复制</button></p>
        <p id="jErr" role="alert"></p>
        <div class="row"><button type="button" id="mBack">返回</button><button type="button" id="mSave" class="pri">保存</button></div>
        <section class="jdanger"><b>危险操作</b>
          <p class="fine">重置后整座岛会换成一张新地图，建筑、田地、所有人的背包都清空（服务器会先备份）。</p>
          <div class="row"><button type="button" id="mReset" class="hold" title="按住不放，进度条走满后再确认">按住重置小岛</button></div></section>`);
      const err = errOf($);
      $('mName').value = i.name; $('mAcc').value = i.access === 'pass' ? 'pass' : 'members'; $('mPass').value = i.pass || ''; $('mLink').textContent = link;
      const sync = () => { $('mPassL').style.display = $('mAcc').value === 'pass' ? '' : 'none'; }; $('mAcc').onchange = sync; sync();
      const mem = () => { const M = $('mMem'); M.innerHTML = ''; if (!i.members.length) M.append(el('span', 'fine', '还没有邀请谁')); for (const n of i.members) { const t = el('span', 'jl-chip', n + ' '); const x = el('button', '', '×'); x.type = 'button'; x.title = '移出'; x.setAttribute('aria-label', '移出 ' + n); x.onclick = () => post({ remove: n }); t.append(x); M.append(t); } };
      const post = async b => { try { const r = await API('/my-island', b); Object.assign(i, r.island); mem(); err(''); return true; } catch (e) { err(e.message); return false; } };
      mem();
      $('mAddB').onclick = async () => { const n = $('mAdd').value.trim(); if (n && await post({ add: n })) $('mAdd').value = ''; };
      $('mAdd').onkeydown = e => { if (e.key === 'Enter') $('mAddB').click(); };
      $('mCopy').onclick = () => { navigator.clipboard?.writeText(link).then(() => { $('mCopy').textContent = '已复制'; }, () => { }); };
      $('mBack').onclick = () => screenList();
      $('mSave').onclick = () => busyBtn($('mSave'), async () => { if (await post({ name: $('mName').value, access: $('mAcc').value, pass: $('mPass').value, max: +$('mMax').value })) screenList('设置已保存'); });
      // 重置：先按住按钮 1.5 秒（进度条走满），再在面板里确认一次，防止手滑
      holdButton($('mReset'), 1500, () => {
        const row = $('mReset').parentElement, keep = [...row.childNodes];
        const box = el('div', 'jconfirm');
        box.append(el('p', null, '真的要重置吗？这一步不能撤销。'));
        const btns = el('div', 'row'), no = el('button', null, '取消'), yes = el('button', 'danger', '确定重置');
        no.type = yes.type = 'button'; btns.append(no, yes); box.append(btns);
        row.replaceChildren(box); no.focus();
        no.onclick = () => row.replaceChildren(...keep);
        yes.onclick = () => busyBtn(yes, async () => { try { await API('/my-island/reset', {}); screenList('小岛已经重置'); } catch (e) { err(e.message); row.replaceChildren(...keep); } });
      });
    }

    // ---- 改昵称
    function screenNick() {
      const $ = view(`<h2>改昵称</h2><label>昵称<input id="nNick" maxlength="12" autocomplete="nickname"></label>
        <p id="jErr" role="alert"></p><div class="row"><button type="button" id="nBack">返回</button><button type="button" id="nGo" class="pri">保存</button></div>`);
      const err = errOf($); $('nNick').value = me.nick || ''; $('nBack').onclick = () => screenList();
      const go = () => busyBtn($('nGo'), async () => { try { const r = await API('/me/nick', { nick: $('nNick').value }); me = r.me; screenList('昵称改好了'); } catch (e) { err(e.message); } });
      $('nGo').onclick = go; $('nNick').onkeydown = e => { if (e.key === 'Enter') go(); };
      setTimeout(() => $('nNick').focus(), 50);
    }

    // ---- 改密码
    function screenPassword() {
      const $ = view(`<h2>改密码</h2><label>原密码<input id="pOld" type="password" autocomplete="current-password"></label>
        <label>新密码<input id="pNew" type="password" autocomplete="new-password" placeholder="至少 6 位"></label><label>再输一次<input id="pNew2" type="password" autocomplete="new-password"></label>
        <p id="jErr" role="alert"></p><div class="row"><button type="button" id="pBack">返回</button><button type="button" id="pGo" class="pri">改好了</button></div>`);
      const err = errOf($); $('pBack').onclick = () => screenList();
      $('pGo').onclick = () => busyBtn($('pGo'), async () => {
        if ($('pNew').value !== $('pNew2').value) return err('两次新密码不一样');
        try { const r = await API('/me/password', { old: $('pOld').value, pass: $('pNew').value }); c.token = r.token; saveCred(c); screenList('密码改好了，其他设备要重新登录'); } catch (e) { err(e.message); }
      });
    }

    // ---- 进岛
    async function enter(id, pass) {
      ui.status('正在上岛……');
      const net = new Net(); let welcomed = false, failed = false;
      const back = (msg, passFor) => { if (failed) return; failed = true; ui.status(''); try { sessionStorage.removeItem('island-auto'); } catch (e) { } screenList(msg, passFor); };
      try { await net.connect(); } catch (e) { return back(e.message); }
      net.on('error', m => {
        if (m.code === 'login') { c.token = ''; saveCred(c); failed = true; ui.status(''); return screenLogin('login'); }
        back(m.msg || '服务器拒绝了', m.code === 'need_pass' ? id : null);
      });
      net.on('close', () => { if (!welcomed) back('连接断开了，再试一次'); });
      net.on('welcome', w => {
        welcomed = true; net.buffer = []; net.h = {};
        c.island = id; saveCred(c);
        try { sessionStorage.setItem('island-auto', '1'); } catch (e) { }
        try { history.replaceState(null, '', '#' + encodeURIComponent(id)); } catch (e) { }
        box.remove(); ui.status('正在生成你们的小岛……');
        resolve({ net, w, look: me.look, name: w.you });
      });
      net.send({ t: 'hello', v: 3, token: c.token, island: id, pass: pass || undefined, look: me.look });
    }
  });
}

// 服务器的世界数据 → 游戏的存档格式
export function welcomeToSave(w) {
  const W = w.world || {};
  let player = w.me?.player || null;
  if (player?.boat && w.boatBy && w.boatBy !== w.you) player = null;     // 船被别人开走了
  return {
    v: 2, seed: w.seed, inv: w.me?.inv || null, slots: w.me?.slots || null, mods: w.me?.mods || null, clock: w.clock, player, boat: W.boat || null,
    tiles: W.tiles || {}, chests: W.chests || [], taken: W.taken || {},
    structs: Object.entries(W.structs || {}).map(([id, s]) => ({ id, ...s })),
  };
}

// ---------------------------------------------------------------- 游戏里的联机部分（混入 Game）
export const netActions = {
  attachNet(net, w, name) {
    Object.assign(this, { net, me: name, myNick: w.youNick || name, island: w.island, mail: w.mail || [], ac: 0, _pa: null, _posT: 0, _posLast: '', _posIdle: 0 });
    this.others = new Map();
    this._ck = { at: performance.now(), min: w.clock }; this._ckLast = this.clock = w.clock;
    document.body.classList.add('net');
    this.boat.by = w.boatBy && w.boatBy !== name ? w.boatBy : null;
    if (this.boat.by && this.boat.on) { this.boat.on = false; this.p.x = this.W.spawn.x; this.p.y = this.W.spawn.y; }
    for (const o of w.others || []) this.addOther(o);
    this.unread = this.mail.filter(m => m.from !== name && m.at > (w.since || 0)).length;
    if (this.boat.on) this.emit({ type: 'boat', on: 1, x: this.boat.x, y: this.boat.y, d: this.boat.d });
    this.netSave();
    const H = {
      pos: m => this.onPos(m),
      op: m => this.applyOp(m.op, m.by),
      join: m => { const r = this.addOther({ name: m.name, nick: m.nick, look: m.look, online: true }); r.has = false; this._posLast = ''; if (!m.re) { this.notify(`${this.nk(m.name)} 上岛了`); this.ui.toast(`${this.nk(m.name)} 上岛了`); this.chatLine(null, `${this.nk(m.name)} 上岛了`); SFX.open(); } this.netStatus(); },
      leave: m => { const r = this.others.get(m.name); if (r) { r.online = false; r.has = false; r.lastSeen = m.lastSeen; } this.chatLine(null, `${this.nk(m.name)} 离开了小岛`); this.netStatus(); },
      look: m => { const r = this.others.get(m.name); if (r) this.addOther({ name: m.name, look: m.look, online: r.online }); },
      chat: m => { this.notify(`${this.nk(m.name)}：${m.text}`); this.chatLine(m.name, m.text); const r = this.others.get(m.name); if (r) { r.say = m.text; r.sayT = 7; } SFX.pop(); },
      emote: m => { const r = this.others.get(m.name); if (r) { r.waveT = 1.6; r.say = '（挥手）'; r.sayT = 2; } this.ui.toast(`${this.nk(m.name)} 向你挥手`); },
      nick: m => { if (m.name === this.me) this.myNick = m.nick; else { const r = this.others.get(m.name); if (r) r.nick = m.nick; } this.netStatus(); },
      petState: m => this.pets?.onNet(m),
      petPos: m => this.pets?.onNet(m),
      mail: m => this.onMail(m.m),
      mailUpd: m => { const x = this.mail.find(q => q.id === m.id); if (x) x.claimed = m.claimed; if (this.mailVisible()) this.openNetMail(); },
      claimed: m => this.onClaimed(m),
      takeRes: m => { const f = this._takes?.get(m.rid); if (f) { this._takes.delete(m.rid); if (m.ok) this.taken.set(m.key, m.by); f({ ok: m.ok, by: m.by }); } },
      campRes: m => {
        const pending = this._campRequest;
        if (!pending || pending.timedOut) return;
        clearTimeout(pending.timer);
        this._campRequest = null;
        pending.resolve(m);
      },
      error: m => { if (KICK.has(m.code)) { this._kick = m.msg; try { sessionStorage.removeItem('island-auto'); } catch (e) { } } else this.ui.toast(m.msg || '服务器出错了'); },
      notice: m => { this.notify('公告：' + m.text); this.chatLine(null, '【公告】' + m.text); this.ui.toast('公告：' + m.text); SFX.pop(); },
      close: () => {
        const pending = this._campRequest;
        if (pending) { clearTimeout(pending.timer); pending.resolve(null); }
        this.lostConnection();
      },
    };
    for (const [k, f] of Object.entries(H)) net.on(k, f);
    const q = net.buffer || []; net.buffer = null; for (const m of q) net.h[m.t]?.(m);   // 生成世界期间收到的消息
    this.setupChat(); this.netStatus();
    addEventListener('pagehide', () => { this.netSave(); this._lost = true; try { net.ws.close(1000); } catch (e) { } });
    addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
    setTimeout(() => { if (!w.first && ((w.log && w.log.length) || this.unread)) this.openAway(w); }, 700);   // 第一次来不弹玩法说明：开场动画和螃蟹叫醒就是引导
  },

  // ---- 每一帧：时间、位置 ----
  netUpdate(dt) {
    const a = this.p.act; if (a && a !== this._pa) { this.ac++; this._acTool = a.tool || (a.frame != null ? 'f' + a.frame : ''); } this._pa = a;
    const want = (this._ck.min + (performance.now() - this._ck.at) / 1000) % 1440;   // 全岛共用的时间：1 秒 = 1 游戏分钟
    if (Math.abs(this.clock - this._ckLast) > 2 && Math.abs(this.clock - want) > 2) this._ck = { at: performance.now(), min: this.clock };
    else this.clock = want;
    this._ckLast = this.clock;
    if (this.p.waveT > 0) this.p.waveT -= dt;
    this.updateOthers(dt);
    if ((this._posT -= dt) <= 0) { this._posT = .1; this.sendPos(); }
    if ((this._stT = (this._stT || 0) - dt) <= 0) { this._stT = 30; this.netStatus(); }
  },
  sendPos() {
    const p = this.p, b = this.boat, r1 = v => Math.round(v * 10) / 10;
    const m = { t: 'pos', x: r1(b.on ? b.x : p.x), y: r1(b.on ? b.y : p.y), d: p.d, mv: Math.round(p.mv), ac: this.ac, tl: this._acTool || '', boat: b.on ? 1 : 0, sit: p.sit ? 1 : 0, sw: p.pose === 'swim' ? 1 : 0, wv: p.waveT > 0 ? 1 : 0 };
    const s = JSON.stringify(m); this._posIdle -= .1;
    if (s === this._posLast && this._posIdle > 0) return;
    this._posLast = s; this._posIdle = 1.5; this.net.send(m);
  },
  netSave() {
    if (this._campRequest) return;       // 等营地应答，避免中途用旧快照覆盖扣料或睡觉存档
    const b = this.boat, p = this.p;
    this.net.send({ t: 'me', inv: this.inv, slots: this.slots, mods: this.modSaves, player: b.on ? { x: b.x, y: b.y, d: p.d, boat: 1 } : { x: p.x, y: p.y, d: p.d }, boat: b.on ? { x: b.x, y: b.y, d: b.d } : null });
    this.pets?.syncNow?.();
  },
  requestCamp(action) {
    if (this._campRequest || this.net.ws?.readyState !== WebSocket.OPEN) return null;
    this.netSave();
    return new Promise(resolve => {
      const timer = setTimeout(() => {
        // 结果未知时重连读服务器状态，避免重复扣料或回写旧存档。
        this._campRequest.timedOut = true;
        resolve(null);
        this.net.ws.close();
      }, 8000);
      this._campRequest = { resolve, timer };
      this.net.send({ t: 'camp', action });
    });
  },

  // ---- 朋友的角色 ----
  nk(n) { return n === this.me ? this.myNick || n : this.others?.get(n)?.nick || n; },   // 账号 → 昵称
  addOther(o) {
    let r = this.others.get(o.name); const key = JSON.stringify(o.look || {});
    if (!r) { r = { name: o.name, x: 0, y: 0, tx: 0, ty: 0, d: 0, mv: 0, anim: 0, ac: 0, act: null, has: false, say: '', sayT: 0, waveT: 0, look: null, boat: false }; this.others.set(o.name, r); }
    if (!r.sheet || (o.look && r.lookKey !== key)) { r.look = o.look || r.look || {}; r.sheet = charSheet(r.look); r.lookKey = key; }
    if (o.nick) r.nick = o.nick; r.online = !!o.online; if (o.lastSeen) r.lastSeen = o.lastSeen;
    if (!r.online) r.has = false;
    if (o.pos) this.onPos({ ...o.pos, name: o.name });
    return r;
  },
  onPos(m) {
    const r = this.others.get(m.name) || this.addOther({ name: m.name, online: true });
    r.online = true; r.tx = m.x; r.ty = m.y; r.d = m.d | 0; r.tmv = m.mv || 0; r.boat = !!m.boat; r.sit = !!m.sit; r.sw = !!m.sw;
    if (m.wv && !(r.waveT > 0)) r.waveT = 1.2;
    if (!r.has) { r.x = m.x; r.y = m.y; r.has = true; r.ac = m.ac; }
    else if (m.ac > r.ac) { r.ac = m.ac; const tl = m.tl || ''; r.act = { t: 0, dur: .42, tool: tl && tl[0] !== 'f' ? tl : null, frame: tl[0] === 'f' ? +tl.slice(1) : undefined }; }
  },
  updateOthers(dt) {
    const k = 1 - Math.exp(-dt * 12);
    for (const r of this.others.values()) {
      if (r.sayT > 0) r.sayT -= dt; if (r.waveT > 0) r.waveT -= dt;
      if (r.act) { r.act.t += dt; if (r.act.t >= r.act.dur) r.act = null; }
      if (!r.online || !r.has) continue;
      if (Math.hypot(r.tx - r.x, r.ty - r.y) > 200) { r.x = r.tx; r.y = r.ty; }
      const x0 = r.x, y0 = r.y; r.x += (r.tx - r.x) * k; r.y += (r.ty - r.y) * k;
      const moved = Math.hypot(r.x - x0, r.y - y0); r.mv = r.tmv > 1 || moved > .3 ? Math.max(r.tmv, moved / dt) : 0; r.anim += moved / 13;
      if (r.boat) { r.bx = r.x; r.by = r.y; if (this.boat.by === r.name) { this.boat.x = r.x; this.boat.y = r.y; this.boat.d = r.d; } }
    }
  },
  wave(r) {
    const dx = r.x - this.p.x, dy = r.y - this.p.y; this.face(Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : 0, Math.abs(dx) > Math.abs(dy) ? 0 : Math.sign(dy) || 1);
    this.p.waveT = 1.6; this.say = { text: '（挥手）', t: 2 }; this.net.send({ t: 'emote', e: 'wave' }); SFX.pop();
  },
  netStatus() {
    const s = document.querySelector('#title small'); if (!s || !this.others) return;
    const fr = [...this.others.values()], on = fr.filter(r => r.online).map(r => r.nick || r.name);
    const last = fr.filter(r => !r.online && r.lastSeen).sort((a, b) => b.lastSeen - a.lastSeen)[0];
    s.textContent = `「${this.island}」· ` + (on.length ? on.join('、') + ' 在线' : last ? `${last.nick || last.name} ${ago(last.lastSeen)}来过` : '等朋友上岛');
  },

  // ---- 世界变化（别人做的） ----
  applyOp(o, by) {
    if (!o) return;
    switch (o.type) {
      case 'take': if (!this.taken.has(o.key)) { this.taken.set(o.key, by); this.events.emit('island:take', { key: o.key, by, nick: this.nk(by) }); } break;
      case 'struct+': if (DEFS[o.k] && !DEFS[o.k].fixed && !this.structs.some(s => s.id === o.id)) {
        const s = this.addStruct(o.k, o.x, o.y, { id: o.id, by: o.by || by, npc: o.npc, roof: o.roof, text: o.text });
        if (o.k === 'house') this.chatLine(null, s.npc ? `${this.nk(by)} 盖了一间小木屋，${s.npc.name} 搬了进来` : `${this.nk(by)} 盖了一间小木屋`);
        if (o.k === 'sign') this.chatLine(null, `${this.nk(by)} 立了一块留言牌`);
      } break;
      case 'struct-': { const s = this.structs.find(q => q.id === o.id); if (s) this.removeStruct(s); break; }
      case 'tile': {
        const before = this.obj(o.i), bt = before?.k === 'tree' ? this.treeInfo(before) : null;
        if (o.v) this.ts.set(o.i, o.v); else this.ts.delete(o.i);
        const after = this.obj(o.i), x = (o.i % this.W.W) * TILE + 8, y = Math.floor(o.i / this.W.W) * TILE + 12;
        if (bt && !bt.stump && after?.k === 'tree' && this.treeInfo(after).stump) this.falls.push({ i: o.i, v: bt.v, seed: before.n ? before.n.s : 7, x, y: y + 3, t: 0, dir: 1, fruit: bt.fruit });
        else if (before?.k === 'rock' && !after) this.burst(x, y, 'stone', 10);
        else if (before && before.k !== after?.k) this.burst(x, y, before.k === 'flower' ? 'petal' : 'dirt', 6);
        break;
      }
      case 'chest': this.chests[o.i] = true; break;
      case 'clock': this.clock = o.min; this._ck = { at: performance.now(), min: o.min }; this._ckLast = o.min; if (by !== this.me) this.ui.toast(`${by} 在帐篷里睡到了天亮`); break;
      case 'boat': this.onBoat(o); break;
    }
  },
  onBoat(o) {
    const b = this.boat;
    if (o.by && o.by !== this.me) {
      b.by = o.by;
      if (b.on) { b.on = false; const d = this.W.dock; this.p.x = (d.x + .5) * TILE + 8; this.p.y = (d.y1 - 1) * TILE + 12; this.ui.toast(`${o.by} 先上了船`); }
    } else if (!o.by) b.by = null;
    if (!b.on && Number.isFinite(o.x)) { b.x = o.x; b.y = o.y; b.d = o.d | 0; }
  },

  // ---- 聊天 ----
  setupChat() {
    const bar = el('div', 'glass'); bar.id = 'chat';
    bar.innerHTML = '<input id="chatIn" maxlength="120" placeholder="说点什么，Enter 发送，Esc 取消" autocomplete="off" enterkeyhint="send"><button type="button" class="pri">发送</button>';
    const log = el('div'); log.id = 'chatlog';
    document.getElementById('stage').append(log, bar);
    const inp = bar.querySelector('input');
    const sendIt = () => { const t = inp.value.trim(); inp.value = ''; this.closeChat(); if (!t) return; this.net.send({ t: 'chat', text: t }); this.say = { text: t, t: 7 }; this.chatLine(this.me, t); };
    inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); sendIt(); } else if (e.key === 'Escape') { e.preventDefault(); this.closeChat(); } });
    bar.querySelector('button').onclick = sendIt;
    Object.assign(this, { chatEl: log, chatBar: bar, chatIn: inp });
  },
  openChat() { if (this.ui.modalOpen || !this.chatBar) return; this.held.clear(); this.chatOpen = true; this.chatBar.classList.add('on'); this.chatEl.classList.add('open'); this.chatIn.focus(); },
  closeChat() { if (!this.chatBar) return; this.chatOpen = false; this.chatBar.classList.remove('on'); this.chatEl.classList.remove('open'); this.chatIn.blur(); },
  chatLine(name, text) {
    if (!this.chatEl) return;
    const d = el('div', 'cl' + (name ? '' : ' sys'));
    if (name) d.append(el('b', '', this.nk(name) + '：'));
    d.append(document.createTextNode(text)); this.chatEl.append(d);
    while (this.chatEl.children.length > 30) this.chatEl.firstChild.remove();
    setTimeout(() => d.classList.add('old'), 15000);
  },

  // ---- 信件与礼物 ----
  mailVisible() { return this.ui.modalOpen && document.getElementById('mT').textContent === '信箱'; },
  onMail(m) {
    if (this.mail.some(x => x.id === m.id)) return;
    this.mail.push(m);
    if (m.from !== this.me) {
      this.unread++; this.notify(`${this.nk(m.from)} 寄来一封信`); this.ui.toast(`${this.nk(m.from)} 给你寄了一封信${m.gift ? '，还附了礼物' : ''}`);
      this.chatLine(null, `${this.nk(m.from)} 寄来一封信，去村口的信箱看看`); SFX.open();
    }
    if (this.mailVisible()) this.openNetMail();
  },
  onClaimed(m) {
    const x = this.mail.find(q => q.id === m.id);
    if (!m.ok) this.ui.toast('这份礼物已经被收下了');
    else { for (const [k, n] of Object.entries(m.gift || {})) this.give(k, n); this.ui.toast('收下了：' + fmtG(m.gift)); SFX.coin(); this.netSave(); if (x) x.claimed = this.me; }
    if (this.mailVisible()) this.openNetMail();
  },
  openNetMail() {
    this.unread = 0;
    const box = el('div'), list = [...this.mail].sort((a, b) => b.at - a.at).slice(0, 30);
    if (!list.length) box.append(el('p', '', '信箱还是空的。给朋友写第一封信吧，还可以附上礼物。'));
    for (const m of list) {
      const mine = m.from === this.me, d = el('div', 'letter' + (mine ? ' mine' : ''));
      d.append(el('div', 'lh', mine ? `你寄出的 · ${ago(m.at)}` : `${this.nk(m.from)} 寄来 · ${ago(m.at)}`));
      if (m.text) d.append(el('div', '', m.text));
      if (m.gift) {
        const st = m.claimed ? (m.claimed === this.me ? '（你已收下）' : `（${this.nk(m.claimed)} 收下了）`) : mine ? '（对方还没收）' : '';
        d.append(el('div', 'gift', '礼物：' + fmtG(m.gift) + st));
        if (!mine && !m.claimed) { const b = el('button', 'pri', '收下礼物'); b.onclick = () => { b.disabled = true; this.net.send({ t: 'claim', id: m.id }); }; d.append(b); }
      }
      box.append(d);
    }
    const ta = el('textarea'); ta.placeholder = '写给朋友的信……'; ta.maxLength = 300;
    const row = el('div', 'giftrow'), sel = el('select'), nIn = el('input');
    sel.setAttribute('aria-label', '附带的礼物'); nIn.setAttribute('aria-label', '礼物数量');
    sel.append(new Option('不附礼物', ''));
    for (const k of Object.keys(ITEMS)) if ((this.inv[k] || 0) > 0) sel.append(new Option(`${ITEMS[k].n}（有 ${this.inv[k]}）`, k));
    nIn.type = 'number'; nIn.min = 1; nIn.value = 1; nIn.inputMode = 'numeric';
    row.append(el('span', '', '附礼物'), sel, nIn); box.append(ta, row);
    this.ui.openModal('信箱', box, [
      { label: '寄出', pri: 1, fn: () => {
        const text = ta.value.trim(), k = sel.value; let gift = null;
        if (k) { const n = Math.min(Math.floor(+nIn.value || 0), this.inv[k] || 0); if (n <= 0) return this.ui.toast('礼物数量不对'); gift = { [k]: n }; }
        if (!text && !gift) return this.ui.toast('写点什么，或者附个礼物');
        if (gift) { for (const [g, n] of Object.entries(gift)) this.inv[g] -= n; this.dirtyHud = true; }
        this.net.send({ t: 'mail', text, gift }); this.netSave(); SFX.open(); this.ui.toast('信寄出去了');
      } },
      { label: '关闭', fn: () => this.ui.closeModal() },
    ]);
  },
  openAway(w) {
    const box = el('div');
    box.append(el('p', '', w.since ? `你上次离开是${ago(w.since)}。这段时间岛上发生了：` : '岛上发生了：'));
    const g = new Map();
    for (const e of w.log || []) { const k = e.by + '|' + e.text, x = g.get(k) || { by: e.by, text: e.text, n: 0, at: 0 }; x.n++; x.at = Math.max(x.at, e.at); g.set(k, x); }
    const items = [...g.values()].sort((a, b) => b.at - a.at).slice(0, 14);
    for (const x of items) { const d = el('div', 'li'); d.append(el('span', '', `${x.by} ${x.text}${x.n > 1 ? ' ×' + x.n : ''}`), el('small', '', ago(x.at))); box.append(d); }
    if (!items.length) box.append(el('p', '', '岛上很安静。'));
    if (this.unread) box.append(el('p', 'away-mail', `信箱里有 ${this.unread} 封新信。`));
    this.ui.openModal('你不在的时候', box, [this.unread ? { label: '现在看信', fn: () => this.openNetMail() } : null, { label: '知道了', pri: 1, fn: () => this.ui.closeModal() }].filter(Boolean));
  },

  notify(text) {
    if (!document.hidden) return;
    if (!this._title) { this._title = document.title; addEventListener('visibilitychange', () => { if (!document.hidden) { document.title = this._title; this._unseen = 0; } }); }
    this._unseen = (this._unseen || 0) + 1; document.title = `(${this._unseen}) ${text.slice(0, 24)} · ${this._title}`;
  },

  // ---- 断线、换岛 ----
  lostConnection() {
    if (this._lost) return; this._lost = true; this.closeChat();
    const o = el('div', 'over on'); o.id = 'offline';
    if (this._kick) {      // 被请出去 / 岛被重置 / 在别处登录：不自动重连，回岛屿列表
      o.innerHTML = '<div class="sheet glass"><h2>离开了小岛</h2><p></p><div class="row"><button type="button" class="pri">回到岛屿列表</button></div></div>';
      o.querySelector('p').textContent = this._kick; o.querySelector('button').onclick = () => this.leaveIsland();
      document.getElementById('stage').append(o); this.held.clear(); this.ui.modalOpen = true; return;
    }
    o.innerHTML = '<div class="sheet glass"><h2>和小岛断开了</h2><p>正在重新连接……你刚才做的事大多已经存到服务器上了。</p><div class="row"><button type="button" class="pri">马上重连</button></div></div>';
    o.querySelector('button').onclick = () => location.reload();
    document.getElementById('stage').append(o); this.held.clear(); this.ui.modalOpen = true; setInterval(() => { this.ui.modalOpen = true; this.held.clear(); }, 200);
    const probe = () => { let ok = false; const ws = new WebSocket(wsUrl()); ws.onopen = () => { ok = true; ws.close(); location.reload(); }; ws.onclose = () => { if (!ok) setTimeout(probe, 3000); }; };
    setTimeout(probe, 1500);
  },
  leaveIsland() {
    this.netSave(); try { sessionStorage.removeItem('island-auto'); } catch (e) { }
    try { history.replaceState(null, '', location.pathname); } catch (e) { }
    setTimeout(() => location.reload(), 200);
  },
};
