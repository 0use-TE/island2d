// 生成宠物精灵检查用的接触页：每个种类一张图（品类 × 4 方向 × 2 帧）
// 用法：先启动服务器（默认 8790），node tests/pets-art-preview.mjs [后缀]
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const EDGE = process.env.EDGE_PATH || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = +(process.env.CDP_ART_PORT || 9335);
const BASE = process.env.GAME_URL || 'http://127.0.0.1:8790';
const suffix = process.argv[2] || 'preview';
const SHOTS = path.join(HERE, 'shots');
const PROFILE = path.join(HERE, '.edge-art-profile-' + process.pid);
const sleep = ms => new Promise(r => setTimeout(r, ms));

class CDP {
  constructor(url) { this.id = 0; this.pending = new Map(); this.wsUrl = url; }
  open() { return new Promise((res, rej) => { this.ws = new WebSocket(this.wsUrl); this.ws.onopen = res; this.ws.onerror = () => rej(new Error('cdp ws error')); this.ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { const p = this.pending.get(m.id); if (p) { this.pending.delete(m.id); m.error ? p.reject(new Error(JSON.stringify(m.error))) : p.resolve(m.result); } } }; }); }
  send(method, params = {}) { return new Promise((resolve, reject) => { const id = ++this.id; this.pending.set(id, { resolve, reject }); this.ws.send(JSON.stringify({ id, method, params })); }); }
  close() { try { this.ws.close(); } catch (e) { } }
}

async function main() {
  fs.mkdirSync(SHOTS, { recursive: true });
  const proc = spawn(EDGE, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`, 'about:blank'], { stdio: 'ignore', windowsHide: true });
  let targets = null;
  for (let i = 0; i < 80; i++) { await sleep(250); try { const r = await fetch(`http://127.0.0.1:${PORT}/json/list`); if (r.ok) { targets = await r.json(); if (targets.length) break; } } catch (e) { } }
  if (!targets) throw new Error('no devtools');
  const cdp = new CDP(targets.find(t => t.type === 'page').webSocketDebuggerUrl); await cdp.open();
  await cdp.send('Runtime.enable'); await cdp.send('Page.enable');
  const ev = async expression => { const r = await cdp.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  await cdp.send('Page.navigate', { url: BASE + '/health' }); await sleep(500);
  await ev(`(async()=>{ window.__A=await import('/js/pets/art.js'); window.__C=await import('/js/pets/catalog.js'); return 1 })()`);
  const allSpecies = await ev(`window.__C.SPECIES_ORDER`);
  const species = process.env.ART_SPECIES ? allSpecies.filter(s => process.env.ART_SPECIES.split(',').includes(s)) : allSpecies;
  const outfit = process.env.ART_OUTFIT ? JSON.parse(process.env.ART_OUTFIT) : null;
  const scale = +(process.env.ART_SCALE || 4), cell = 32 * scale, pad = 8, labelW = 92;
  for (const sp of species) {
    const data = await ev(`(()=>{
      const A=window.__A, C=window.__C, list=C.breedsOf(${JSON.stringify(sp)}), S=${scale}, C32=32*S, pad=${pad}, labelW=${labelW};
      const dirs=['正面','左侧','右侧','背面']; const frames=['站','走'];
      const w=labelW + 8*(C32+pad)+pad, h=48 + list.length*(C32+pad+22)+pad;
      const c=document.createElement('canvas'); c.width=w; c.height=h; const g=c.getContext('2d'); g.imageSmoothingEnabled=false;
      g.fillStyle='#6ba153'; g.fillRect(0,0,w,h);
      g.fillStyle='#24301b'; g.font='bold 18px sans-serif'; g.fillText(C.SPECIES[${JSON.stringify(sp)}].name+' · 精灵检查（每格 4×）', 10, 28);
      list.forEach((b,row)=>{
        const y=48+row*(C32+pad+22);
        g.fillStyle='#24301b'; g.font='bold 16px sans-serif'; g.fillText(b.name, 8, y+22);
        for(let di=0;di<4;di++) for(let fr=0;fr<2;fr++){
          const col=di*2+fr, x=labelW+col*(C32+pad), yy=y+8;
          g.fillStyle=(di+fr)%2?'#7aad60':'#77a85c'; g.fillRect(x,yy,C32,C32);
          g.drawImage(A.spriteFor(b.id,di,fr,${JSON.stringify(outfit)}),x,yy,C32,C32);
        }
        g.fillStyle='#eef7dd'; g.font='12px sans-serif';
        dirs.forEach((d,di)=>{ g.fillText(d+' 站/走', labelW+di*2*(C32+pad), y+4); });
      });
      return c.toDataURL('image/png');
    })()`);
    const f = path.join(SHOTS, `art-${sp}-${suffix}.png`);
    fs.writeFileSync(f, Buffer.from(data.split(',')[1], 'base64')); console.log('wrote', f);
  }
  cdp.close(); try { proc.kill(); } catch (e) { }
  process.exit(0);
}
main().catch(e => { console.error(e.stack || e); process.exit(1); });
