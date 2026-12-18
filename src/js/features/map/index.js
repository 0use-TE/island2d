// 大地图：按 M（或点右上角的小地图）打开，再按 M / Esc 关掉。
// 整座岛放大画在一张羊皮纸上：建筑带名字，自己是一个朝着面向方向的白箭头，岛上的朋友是彩色点加名字，还有小船。说明见 README.md。
import { defineFeature } from '../../core/features.js';
import { BUILDINGS } from '../../core/registry.js';
import { TILE } from '../../util.js';
import { MW, MH } from '../../world.js';
import './sandbox.js';

const M = defineFeature({
  id: 'map',
  name: '大地图',
  status: 'sandbox',
  version: '0.1.0',
  deps: ['base'],
  desc: '按 M 打开整座岛的大地图：看得到建筑名字、自己在哪、朋友在哪、船停在哪。',
  install,
});
export default M;

const S = 6;                    // 1 格放大成 6 像素
const LABEL = new Set(['shop', 'house', 'tent', 'lighthouse', 'windmill', 'well', 'statue', 'mailbox', 'board']);
const CSS = `
.sheet:has(.bigmap){width:auto;max-width:96vw}
.bigmap{position:relative;padding:10px;border-radius:8px;background:#e9d3a2;box-shadow:inset 0 0 0 2px #c49a5e,inset 0 0 18px rgba(120,70,25,.35)}
.bigmap canvas{display:block;width:min(${MW * S}px,calc(96vw - 70px));height:auto;max-height:calc(100vh - 200px);aspect-ratio:${MW}/${MH};image-rendering:pixelated;border:3px solid #5a3518;border-radius:4px}
.bigmap .legend{display:flex;gap:14px;justify-content:center;margin-top:8px;font-size:13px;color:#5a3518;font-weight:700}
.bigmap .legend i{display:inline-block;width:10px;height:10px;margin-right:4px;border:2px solid #2a1d1b;vertical-align:-1px}`;

function install(game) {
  if (!document.getElementById('map-css')) { const st = document.createElement('style'); st.id = 'map-css'; st.textContent = CSS; document.head.append(st); }
  let open = false, raf = 0;

  function draw(cv, t) {
    const g = cv.getContext('2d'), W = cv.width, H = cv.height;
    g.imageSmoothingEnabled = false; g.drawImage(game.W.cv.mini, 0, 0, W, H);
    // 淡淡的格线，像手绘的地图
    g.fillStyle = 'rgba(60,30,10,.07)';
    for (let x = 8; x < MW; x += 8) g.fillRect(x * S, 0, 1, H);
    for (let y = 8; y < MH; y += 8) g.fillRect(0, y * S, W, 1);
    // 建筑
    const labels = [];
    for (const s of game.structs) {
      const d = BUILDINGS[s.k]; if (!d || d.floor) continue;
      g.fillStyle = '#2a1d1b'; g.fillRect(s.x * S - 1, s.y * S - 1, s.w * S + 2, s.h * S + 2);
      g.fillStyle = s.k === 'house' ? (s.roof || '#b8483a') : s.k === 'shop' ? '#e85a4a' : '#a0703c'; g.fillRect(s.x * S, s.y * S, s.w * S, s.h * S);
      if (LABEL.has(s.k)) labels.push([s.k === 'house' && s.npc ? `${s.npc.name}家` : d.n, (s.x + s.w / 2) * S, s.y * S - 4]);
    }
    const tag = (txt, x, y, col = '#fff8e4') => { g.font = '700 13px "PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif'; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = '#2a1d1b'; g.strokeText(txt, x, y); g.fillStyle = col; g.fillText(txt, x, y); };
    for (const [txt, x, y] of labels) tag(txt, x, y);
    // 小船
    const b = game.boat;
    if (!b.hidden) { const bx = (b.on ? b.x : b.x) / TILE * S, by = b.y / TILE * S; g.fillStyle = '#2a1d1b'; g.fillRect(bx - 6, by - 3, 12, 6); g.fillStyle = '#a06c3c'; g.fillRect(bx - 5, by - 2, 10, 4); g.fillStyle = '#d8a868'; g.fillRect(bx - 5, by - 2, 10, 1); }
    // 朋友
    for (const r of game.others.values()) {
      if (!r.online || !r.has) continue;
      const x = (r.boat ? r.bx : r.x) / TILE * S, y = (r.boat ? r.by : r.y) / TILE * S;
      g.fillStyle = '#2a1d1b'; g.fillRect(x - 5, y - 5, 10, 10); g.fillStyle = r.look?.shirt || '#7fd8c0'; g.fillRect(x - 4, y - 4, 8, 8);
      tag(r.name || '', x, y - 9, '#bff0e0');
    }
    // 自己：朝着面向方向的白箭头，一闪一闪
    const p = game.p, px = p.x / TILE * S, py = p.y / TILE * S, ang = [Math.PI / 2, Math.PI, 0, -Math.PI / 2][p.d] ?? 0;
    const pulse = 9 + Math.sin(t * 5) * 2;
    g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 2; g.beginPath(); g.arc(px, py, pulse + 4, 0, Math.PI * 2); g.stroke();
    g.save(); g.translate(px, py); g.rotate(ang); g.scale(1.5, 1.5);
    g.beginPath(); g.moveTo(9, 0); g.lineTo(-6, -7); g.lineTo(-3, 0); g.lineTo(-6, 7); g.closePath();
    g.fillStyle = '#ffffff'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#2a1d1b'; g.stroke(); g.restore();
    tag('我', px, py - 18);
  }

  function show() {
    if (open || game.ui.modalOpen) return;
    const box = document.createElement('div'); box.className = 'bigmap';
    const cv = document.createElement('canvas'); cv.width = MW * S; cv.height = MH * S;
    const lg = document.createElement('div'); lg.className = 'legend';
    lg.innerHTML = '<span><i style="background:#fff"></i>我</span><span><i style="background:#7fd8c0"></i>朋友</span><span><i style="background:#a06c3c"></i>小船</span><span><i style="background:#e85a4a"></i>建筑</span>';
    box.append(cv, lg);
    open = true;
    game.ui.openModal('地图', box, [{ label: '关闭（M）', pri: 1, fn: () => game.ui.closeModal() }], () => { open = false; cancelAnimationFrame(raf); });
    const loop = () => { if (!open) return; draw(cv, performance.now() / 1000); raf = requestAnimationFrame(loop); };
    loop();
  }

  addEventListener('keydown', e => {
    if (e.code !== 'KeyM' || e.repeat || game.chatOpen || e.target.closest?.('input,textarea,select')) return;
    if (open) game.ui.closeModal(); else show();
  });
  const mm = document.getElementById('mm');
  if (mm) { mm.style.cursor = 'pointer'; mm.title = '地图（M）'; mm.addEventListener('click', show); }
  game.openMap = show;
}
