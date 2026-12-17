// 一次性的无头浏览器冒烟测试：不依赖 npm 包，直接用 Edge 的 DevTools 协议。
// 用法：先启动服务器（默认 http://127.0.0.1:8791），再 node tests/pets-browser-smoke.mjs
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PERSONALITY_IDS, VOICE_CONTEXTS, PERSONALITIES } from '../src/js/pets/voice.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const EDGE = process.env.EDGE_PATH || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = +(process.env.CDP_PORT || 9333);
const URL = process.env.GAME_URL || 'http://127.0.0.1:8791/';
const PROFILE = path.join(HERE, '.edge-pet-profile-' + process.pid);
const SHOTS = path.join(HERE, 'shots');
const sleep = ms => new Promise(r => setTimeout(r, ms));

class CDP {
  constructor(url) { this.url = url; this.id = 0; this.pending = new Map(); this.listeners = new Map(); this.errors = []; }
  open() { return new Promise((res, rej) => {
    this.ws = new WebSocket(this.url);
    this.ws.onopen = () => res();
    this.ws.onerror = e => rej(new Error('WS error ' + (e.message || '')));
    this.ws.onmessage = e => {
      const m = JSON.parse(e.data);
      if (m.id) { const p = this.pending.get(m.id); if (p) { this.pending.delete(m.id); m.error ? p.reject(new Error(JSON.stringify(m.error))) : p.resolve(m.result); } return; }
      if (m.method === 'Runtime.exceptionThrown') { const d = m.params.exceptionDetails; this.errors.push('EXCEPTION: ' + (d.exception?.description || d.text)); }
      if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') this.errors.push('console.error: ' + m.params.args.map(a => a.value || a.description || '').join(' '));
      for (const f of this.listeners.get(m.method) || []) f(m.params);
    };
  }); }
  send(method, params = {}) { return new Promise((resolve, reject) => { const id = ++this.id; this.pending.set(id, { resolve, reject }); this.ws.send(JSON.stringify({ id, method, params })); }); }
  on(method, fn) { if (!this.listeners.has(method)) this.listeners.set(method, []); this.listeners.get(method).push(fn); }
  close() { try { this.ws.close(); } catch (e) { } }
}

async function main() {
  fs.mkdirSync(SHOTS, { recursive: true });
  try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) { }
  const args = ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--window-size=1280,920', `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`, 'about:blank'];
  const proc = spawn(EDGE, args, { stdio: 'ignore', windowsHide: true });
  let targets = null;
  for (let i = 0; i < 80; i++) { await sleep(250); try { const r = await fetch(`http://127.0.0.1:${PORT}/json/list`); if (r.ok) { targets = await r.json(); if (targets.length) break; } } catch (e) { } }
  if (!targets) throw new Error('Edge DevTools endpoint not ready');
  const page = targets.find(t => t.type === 'page');
  const cdp = new CDP(page.webSocketDebuggerUrl); await cdp.open();
  await cdp.send('Runtime.enable'); await cdp.send('Page.enable'); await cdp.send('Log.enable');
  cdp.on('Log.entryAdded', p => { if (p.entry.level === 'error') cdp.errors.push('LOG: ' + p.entry.text + ' ' + (p.entry.url || '')); });
  const ev = async (expression) => { const r = await cdp.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error('page eval: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text)); return r.result.value; };
  const waitFor = async (expression, label, ms = 20000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (await ev(expression)) return true; } catch (e) { } await sleep(150); } throw new Error('timeout waiting: ' + (label || expression)); };
  const shot = async (name) => { await sleep(350); const r = await cdp.send('Page.captureScreenshot', { format: 'png' }); const f = path.join(SHOTS, name); fs.writeFileSync(f, Buffer.from(r.data, 'base64')); console.log('shot:', f); };

  await cdp.send('Page.navigate', { url: URL });
  await waitFor(`!!document.querySelector('#join')`, 'join screen');
  const joinText = await ev(`document.body.innerText.slice(0,200)`);
  console.log('screen ready:', joinText.replace(/\n/g, ' | ').slice(0, 160));
  // 离线模式
  const off = await ev(`(()=>{const a=document.querySelector('#jOff'); if(a){a.click(); return true} return false})()`);
  console.log('clicked offline:', off);
  await waitFor(`!!window.__game && !!window.__game.pets`, 'game + pets', 30000);
  await sleep(300);
  // 跳过开场（如果有）：点它的“跳过”按钮（不要伪造 window 上的 keydown，那会绕过 capture 顺序）
  if (await ev(`Array.from(document.querySelectorAll('button')).some(b=>b.textContent.includes('跳过'))`)) await ev(`Array.from(document.querySelectorAll('button')).find(b=>b.textContent.includes('跳过')).click()`);
  await sleep(1100);
  await waitFor(`window.__game.T0 > 0.2`, 'game loop', 10000);
  console.log('boot state:', await ev(`JSON.stringify({pets: window.__game.pets.list.length, active: window.__game.pets.state.active, mode: window.__game.net?'net':'solo', clock: window.__game.clock, save: !!localStorage.getItem('our-island-2d')})`));

  // ---- 核心互动测试（离线）----
  const result = await ev(`(()=>{
    const g=window.__game, ps=g.pets, A=window.__petAudit={};
    g.inv.coin=5000; g.inv.fish=9; g.inv.grilledfish=5; g.inv.bigfish=2; g.inv.wood=30; g.inv.stone=30; g.inv.flower=30; g.dirtyHud=true;
    ps.buyPet('dog.corgi');
    A.afterBuy = { n: ps.list.length, active: ps.state.active, petId: ps.list[0]?.id, pet: ps.list[0]?.name, coin: g.inv.coin, codex: Object.keys(ps.state.codex) };
    const p=ps.list[0], b=ps.breedOf(p);
    A.persona = p.persona; A.voiceAdopt = ps.voiceText(p);
    ps.feed(p.id,'grilledfish'); A.afterFeed = { health:p.health, affinity:p.affection, full:p.fullness };
    A.voiceFeed = ps.voiceText(p);
    ps.touch(p.id); A.voiceTouch = ps.voiceText(p);
    ps.play(p.id,b.hobbies[0]); A.voicePlay = ps.voiceText(p);
    A.afterPlay = { attention:p.attention, affection:p.affection, lonely:p.loneliness };
    A.speed = ps.speedMul();
    ps.buyOutfit('hat_straw'); ps.equip(p.id,'head','hat_straw');
    ps.buyBed('basket'); ps.setBed(p.id,'basket');
    ps.buyOutfit('scarf_leaf'); ps.equip(p.id,'neck','scarf_leaf');
    A.outfit = p.outfit; A.bed=p.bed;
    ps.buyPet('cat.orange'); const p2=ps.list[1];
    ps.setActive(p2.id); A.active2=ps.state.active; ps.setActive(p.id);
    A.habitat = ps.habitatInfo(p); A.active=ps.activePet().name;
    ps.adopt('snake.corn','wild'); A.list=ps.list.map(x=>x.name);
    g.save();
    A.saved = JSON.parse(localStorage.getItem('our-island-2d')).pets?.list?.length;
    return A;
  })()`);
  console.log('audit:', JSON.stringify(result, null, 1).slice(0, 1700));
  if (result.afterBuy.active !== result.afterBuy.petId) throw new Error('first adopted pet was not set active');
  if (Math.abs(result.speed - 1.06) > 1e-9) throw new Error('expected corgi speed multiplier 1.06, got ' + result.speed);
  if (!PERSONALITY_IDS.includes(result.persona)) throw new Error('pet has invalid persona: ' + result.persona);
  if (!result.voiceAdopt || !result.voiceFeed || !result.voiceFeed.includes('烤鱼') || !result.voiceTouch || !result.voicePlay) throw new Error('voice lines missing after interactions: ' + JSON.stringify(result));
  if (new Set([result.voiceAdopt, result.voiceFeed, result.voiceTouch, result.voicePlay]).size < 4) throw new Error('different care interactions should trigger different lines');
  console.log('voice samples:', JSON.stringify({ persona: result.persona, adopt: result.voiceAdopt, feed: result.voiceFeed, touch: result.voiceTouch, play: result.voicePlay }));
  await sleep(900);
  const follow = await ev(`(()=>{const g=window.__game, ps=g.pets, p=ps.activePet(), r=ps.rt.get(p.id); return {dist: Math.round(Math.hypot(r.x-g.p.x,r.y-g.p.y)), mv:r.mv, weak: ps.activeEffect()!==null}})()`);
  console.log('follow after wait:', follow);
  console.log('pre-move:', await ev(`JSON.stringify({modal:window.__game.ui.modalOpen,act:!!window.__game.p.act,chat:!!window.__game.chatOpen,build:!!window.__game.build,held:[...window.__game.held],fishing:!!window.__game.fishing,sit:!!window.__game.p.sit,px:window.__game.p.x,py:window.__game.p.y})`));
  const followMove = await ev(`(()=>{const g=window.__game, ps=g.pets, p=ps.activePet(), r=ps.rt.get(p.id); const x0=g.p.x, y0=g.p.y, r0x=r.x, r0y=r.y; g.held.add('KeyD'); for(let i=0;i<30;i++) g.update(1/60); g.held.delete('KeyD'); for(let i=0;i<180;i++) g.update(1/60); return {dx:Math.round(g.p.x-x0), dy:Math.round(g.p.y-y0), rdx:Math.round(r.x-r0x), rdy:Math.round(r.y-r0y), dist:Math.round(Math.hypot(r.x-g.p.x,r.y-g.p.y)), px:Math.round(g.p.x), py:Math.round(g.p.y)}})()`);
  console.log('player moved / pet followed:', followMove);
  if (Math.abs(followMove.dx) < 5) throw new Error('player did not move in simulated frames');
  if (followMove.dist > 55) throw new Error('pet did not follow player, dist=' + followMove.dist);
  await ev(`window.__game.pets.openPanel('pets', window.__game.pets.state.active)`);
  await sleep(300);
  await shot('pet-detail.png');
  console.log('modal title:', await ev(`document.querySelector('#mT')?.textContent`));
  console.log('modal text sample:', (await ev(`document.querySelector('#modal .sheet')?.innerText`)).slice(0, 500).replace(/\n/g, ' | '));
  await ev(`window.__game.pets.openPanel('codex')`); await sleep(200); await shot('pet-codex.png');
  await ev(`window.__game.pets.openPanel('adopt')`); await sleep(200); await shot('pet-adopt.png');
  await ev(`window.__game.pets.openPanel('wardrobe')`); await sleep(200); await shot('pet-wardrobe.png');
  await ev(`window.__game.pets.openPanel('nest')`); await sleep(200); await shot('pet-nest.png');
  await ev(`window.__game.ui.closeModal()`);
  await shot('pet-world.png');

  // 交互入口：野生遭遇 + 流浪上门（通过真实 DOM 按钮点击）
  const acq = await ev(`(async()=>{
    const g=window.__game, ps=g.pets, ui=g.ui; const out={};
    ps.wild.push({uid:'testwild',breed:'cat.tabby',x:g.p.x+18,y:g.p.y,d:0,fed:null,boost:0});
    ps.openTame('testwild'); await new Promise(r=>setTimeout(r,50));
    const before=ps.list.length, oldRandom=Math.random; Math.random=()=>0;
    document.querySelectorAll('#mA button')[0].click(); Math.random=oldRandom;
    out.tamed=ps.list.length-before; out.wildLeft=ps.wild.length;
    ps.stray={uid:'teststray',breed:'bird.cockatiel',x:g.p.x+24,y:g.p.y+12,d:0};
    ps.askStray(); await new Promise(r=>setTimeout(r,50));
    document.querySelectorAll('#mA button')[0].click();
    out.strayAdopted=ps.list.length; out.strayLeft=!!ps.stray;
    ui.closeModal(); g.save();
    return out;
  })()`);
  console.log('acquisition:', acq);
  if (acq.tamed !== 1 || acq.wildLeft !== 0 || acq.strayAdopted !== 5 || acq.strayLeft) throw new Error('acquisition flows failed');

  // 健康归零 → 加成停止；重新喂食可扶起来
  const weak = await ev(`(()=>{const ps=window.__game.pets; const p=ps.list[0]; p.health=0; const mul=ps.speedMul(); p.health=70; return {mul, back:ps.speedMul()}})()`);
  console.log('weak effect:', weak);
  if (weak.mul !== 1 || weak.back <= 1) throw new Error('weak pet effect gate failed');

  // 存档重载：再点离线一个人玩，宠物/图鉴/衣柜应还原（旧存档没有 pets 字段时走默认空状态）
  await cdp.send('Page.reload', { ignoreCache: true });
  await sleep(1200);
  await waitFor(`!!document.querySelector('#jOff')`, 'join screen after reload');
  await ev(`document.querySelector('#jOff').click()`);
  await waitFor(`!!window.__game && !!window.__game.pets && window.__game.T0 > 0.1`, 'game after reload', 30000);
  const reload = await ev(`(()=>{const g=window.__game, ps=g.pets; return {list:ps.list.length, codex:Object.keys(ps.state.codex).length, outfits:Object.keys(ps.state.wardrobe).length, beds:Object.keys(ps.state.beds).length, active:ps.activePet()?.name, petPic: !!ps.rt.get(ps.activePet().id)}})()`);
  console.log('after reload:', reload);
  if (reload.list !== 5 || reload.active !== '柯基') throw new Error('persistence after reload failed');
  // 状态语境：三高 / 三低 / 虚弱 必须触发不同情境；chat 的台词必须来自对应性格的台词池
  const voiceCheck = await ev(`(async()=>{
    const g=window.__game, ps=g.pets, V=await import('/js/pets/voice.js'); const p=ps.activePet(), r=ps.rt.get(p.id), b=ps.breedOf(p);
    const saved={health:p.health,affection:p.affection,loneliness:p.loneliness,fullness:p.fullness,attention:p.attention};
    const pool=V.PERSONALITIES[p.persona].lines;
    p.health=95;p.affection=85;p.loneliness=10; r.vcd={}; const ctxGood=ps.pickVoiceContext(p,b,r); ps.chat(p.id); const lineGood=ps.voiceText(p); const okGood=ctxGood==='all_good' && pool.all_good.includes(lineGood);
    p.health=20;p.affection=10;p.loneliness=85; r.vcd={}; const ctxBad=ps.pickVoiceContext(p,b,r); ps.chat(p.id); const lineBad=ps.voiceText(p); const okBad=ctxBad==='all_bad' && pool.all_bad.includes(lineBad);
    p.health=0; r.vcd={}; const ctxWeak=ps.pickVoiceContext(p,b,r);
    Object.assign(p,saved); r.vcd={}; r.say=null; r.lastLine=''; r.voiceGap=0;
    return {persona:p.persona, contexts:V.VOICE_CONTEXTS.length, validPersonas:V.PERSONALITY_IDS.length, okGood, ctxGood, lineGood, okBad, ctxBad, lineBad, ctxWeak};
  })()`);
  console.log('voice check:', JSON.stringify(voiceCheck));
  if (!voiceCheck.okGood || !voiceCheck.okBad || voiceCheck.ctxWeak !== 'weak') throw new Error('state-based voice context failed');
  if (voiceCheck.contexts !== VOICE_CONTEXTS.length || voiceCheck.validPersonas !== PERSONALITY_IDS.length) throw new Error('voice catalog mismatch');
  const personas = await ev(`window.__game.pets.list.map(p=>p.persona)`);
  if (!personas.every(x => PERSONALITY_IDS.includes(x))) throw new Error('persona not persisted after reload');
  await sleep(2400);
  const autoVoice = await ev(`(()=>{const ps=window.__game.pets,p=ps.activePet(),r=ps.rt.get(p.id);return {text:ps.voiceText(p), last:r.lastLine||'', modal:window.__game.ui.modalOpen}})()`);
  console.log('automatic voice:', JSON.stringify(autoVoice));
  if (!autoVoice.text) throw new Error('ambient voice did not trigger automatically');
  const gatherTest = await ev(`(()=>{const g=window.__game, ps=g.pets; const b=ps.adopt('dog.shiba','wild'); ps.setActive(b.id); Math.random=()=>0; const before=g.inv.wood||0; g.gather('wood',2); return {before, after:g.inv.wood, mul:1}})()`);
  console.log('gather bonus:', gatherTest); if (gatherTest.after - gatherTest.before !== 3) throw new Error('gather bonus hook failed');

  const errs = [...new Set(cdp.errors)].filter(e => !/favicon/.test(e));
  console.log('unique errors:', JSON.stringify(errs));
  cdp.close();
  try { proc.kill(); } catch (e) { }
  if (errs.length) process.exitCode = 2;
}
main().catch(async e => { console.error(e.stack || e); process.exitCode = 1; setTimeout(() => process.exit(1), 100); });
