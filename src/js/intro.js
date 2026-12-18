// 开场动画：海鸥号在暴雨夜撞上礁石，玩家坐救生艇逃出来，漂到岛上（每个人第一次进岛播放，可以跳过）
// 全部在 256×144 的小画布上逐像素画，再放大显示；角色用玩家自己捏的外观
import { P, pc, PAL } from './art.js';
import { charSheet, CW, CH } from './farmer.js';
import { lifeboatArt, lifeboatSide } from './features/wreck/art.js';
import { bayer, hash, clamp, noise, fbm, audio, out, noiseHit, tone } from './util.js';

const W = 256, H = 144;
// 两层：fb 是船后面的背景，fo 是船前面的东西（雨、礁石、浪花）。船单独画，整张图一起旋转
const fb = new Uint32Array(W * H), fo = new Uint32Array(W * H);
let cur = fb, BOAT = null;
const S = (x, y, v) => { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < W && y < H) cur[y * W + x] = v; };
const boatAt = (cx, cy, ang, im) => { BOAT = [cx, cy, ang, im]; cur = fo; };      // 先记下船的位置和角度，之后画的都在船前面
const fill = (x, y, w, h, v) => { for (let j = Math.max(0, y | 0); j < Math.min(H, (y + h) | 0); j++) for (let i = Math.max(0, x | 0); i < Math.min(W, (x + w) | 0); i++) cur[j * W + i] = v; };
const C = c => pc(c);
const unpack = v => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255];
const pack = (r, g, b) => ((255 << 24) | (clamp(b, 0, 255) << 16) | (clamp(g, 0, 255) << 8) | clamp(r, 0, 255)) >>> 0;
// 把一张 P 或 canvas 变成 {w,h,d}
const spr = p => { if (p.d) return p; const g = p.getContext('2d'), id = g.getImageData(0, 0, p.width, p.height); return { w: p.width, h: p.height, d: new Uint32Array(id.data.buffer) }; };
// 贴图：flip 左右翻转；rot 顺时针转 90°
function blit(sp, x0, y0, o = {}) {
  const { w, h, d } = sp, tilt = o.tilt || 0, sx = o.sx || 0, sy = o.sy || 0, sw = o.sw || w, sh = o.sh || h;
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
    const v = d[(sy + y) * w + sx + (o.flip ? sw - 1 - x : x)]; if (!(v >>> 24)) continue;
    if (o.rot) S(x0 + sh - 1 - y, y0 + x, v);
    else S(x0 + x, y0 + y + Math.round((x - sw / 2) * tilt), o.map ? o.map(v) : v);
  }
}

// ---------------------------------------------------------------- 素材
function ship() {      // 海鸥号：白色客船（船头朝右），夜里的配色，舷窗亮着暖光
  const p = new P(96, 40), lit = '#ffd870', off = '#4a5270', W0 = '#d4dbe6', W1 = '#b0b8ca', W2 = '#868ea6';
  const top = x => 24 - (x > 68 ? Math.round(((x - 68) / 26) ** 1.6 * 6) : 0) - (x < 8 ? 1 : 0);      // 船舷：船头翘起
  for (let x = 2; x <= 95; x++) for (let y = top(x); y <= 35; y++) {
    const right = 95 - (y - 18) * .6, left = 2 + Math.max(0, y - 30) * .9; if (x > right || x < left) continue;      // 船头前倾、船尾收圆
    const k = y - top(x); p.set(x, y, y >= 34 ? '#3a2030' : y >= 31 ? '#8a2a30' : k === 0 ? '#eef2f6' : x > right - 3 ? W2 : y > 28 ? W1 : W0);
  }
  for (let x = 10; x < 68; x += 5) p.rect(x, 27, 2, 2, hash(x, 2, 7) < .8 ? lit : off);       // 舷窗
  for (let y = 16; y < 24; y++) { const r = 66 + (y - 16) * .8; for (let x = 15; x <= r; x++) p.set(x, y, y === 23 ? W1 : x > r - 2 ? W2 : W0); }     // 一层客舱
  for (let x = 18; x < 66; x += 4) p.rect(x, 18, 2, 2, hash(x, 1, 3) < .75 ? lit : off);
  for (let y = 10; y < 16; y++) { const r = 58 + (y - 10) * .8; for (let x = 26; x <= r; x++) p.set(x, y, y === 15 ? W1 : x > r - 2 ? W2 : W0); }     // 二层和驾驶台
  p.rect(48, 12, 12, 2, lit); for (const x of [51, 54, 57]) p.set(x, 12, '#8a7a40');
  for (let y = 0; y < 10; y++) { const o = Math.round((9 - y) * .4); for (let x = 34 - o; x <= 41 - o; x++) p.set(x, y, y === 0 ? '#1a1a24' : y === 3 || y === 4 ? '#e4e8ee' : x > 39 - o ? '#86262c' : '#b8343a'); }    // 烟囱，向后斜
  for (const x0 of [17, 62]) { p.rect(x0, 13, 7, 2, '#e07a2a'); p.rect(x0 + 1, 15, 5, 1, '#a04a1a'); }       // 救生艇
  p.outline('#0a0d16');
  const R = '#5a6278';
  p.line(80, 5, 80, top(80) - 1, '#6a7290'); p.line(11, 9, 11, 22, '#6a7290');      // 两根桅杆和缆绳
  p.line(80, 5, 95, top(95) - 1, R); p.line(11, 9, 2, 22, R); p.line(11, 9, 37, 1, R); p.line(41, 1, 80, 5, R);
  p.set(80, 4, '#fff8d0'); p.set(11, 8, '#fff8d0'); p.set(88, 20, '#60e070');
  return p;
}
function island(litUp) {      // 远处的小岛和一座黑着的灯塔；闪电照亮时能看清颜色
  const p = new P(70, 34), hill = litUp ? ['#2a4a3a', '#3c6a4a', '#5a8a5a'] : ['#0b141c', '#0e1a24', '#122230'];
  for (let x = 0; x < 70; x++) { const top = 26 - Math.sin(x / 70 * Math.PI) * 10 - Math.sin(x * .3) * 1.2; for (let y = Math.round(top); y < 34; y++) p.set(x, y, hill[y < top + 2 ? 2 : y < top + 6 ? 1 : 0]); }
  for (const [px, s] of [[12, 1], [22, 2], [55, 3]]) { const top = 26 - Math.sin(px / 70 * Math.PI) * 10; p.line(px, top, px + 1, top - 7, hill[0]); for (let a = 0; a < 5; a++) p.line(px + 1, top - 7, px + 1 + Math.round(Math.cos(a * 1.25 + s) * 4), top - 7 + Math.round(Math.sin(a * 1.25 + s) * 2 + 1), hill[1]); }
  const tx = 38, base = 15;     // 灯塔
  for (let y = 0; y < 16; y++) { const hw = 1.5 + y * .08; for (let x = Math.round(tx - hw); x <= tx + hw; x++) p.set(x, base - 16 + y + 8, litUp ? (((y / 4) | 0) % 2 ? '#d8d0c4' : '#b0544c') : '#0a1018'); }
  p.rect(tx - 2, base - 10, 5, 3, litUp ? '#24242c' : '#070b10');      // 灯室：黑的
  p.rect(tx - 1, base - 12, 3, 2, litUp ? '#8a3a34' : '#070b10');
  return p;
}
function rocks() {
  const p = new P(60, 26), R = ['#1a1e2a', '#262c3a', '#343c4e', '#48526a'];
  for (const [cx, w, hgt] of [[10, 9, 14], [24, 11, 22], [38, 8, 16], [50, 7, 10]]) for (let y = 26 - hgt; y < 26; y++) { const hw = w * Math.sqrt((y - (26 - hgt)) / hgt); for (let x = Math.round(cx - hw); x <= cx + hw; x++) p.set(x, y, R[x < cx - hw / 3 ? 3 : x < cx + hw / 3 ? 2 : 1]); }
  p.outline('#07090f'); return p;
}
const port = {x:187, y:73, radius:22};
function cabinWall() {
  const p = new P(W,H);
  const r = (...args)=>p.rect(...args);
  const ink='#241c28', oak='#683f34', edge='#ab6942', brass='#d8a454', gold='#ffda87';
  const navy='#202c44', teal='#306375', sea='#4a9297', linen='#fff0ce', shade='#ae9e97';
  const trim=(y,colors)=>colors.forEach((c,i)=>r(0,y+i,W,1,c));

  // 邮轮客房：嵌灯顶线、织纹墙纸、胡桃木护墙板。
  r(0,0,W,H,ink);
  r(0,2,W,6,'#443039');
  trim(8,[oak,edge,'#f1bc73','#ffe4a3','#cc8e52',ink]);
  for(let y=14;y<87;y++)for(let x=0;x<W;x++){
    const v=Math.max(0,1-(y-14)/18);
    const t=(x%8===0?-.08:0)+(bayer(x,y)-.5)*.065;
    p.set(x,y,pack(160+v*65+t*180,122+v*49+t*140,101+v*21+t*96));
  }
  for(let x=0;x<W;x+=32){
    r(x+1,88,30,23,oak);r(x+3,90,26,19,'#412836');
    r(x+4,91,25,18,'#56323a');r(x+3,109,27,1,edge);
  }
  trim(84,[ink,edge,brass,oak,ink]);trim(111,[edge,oak,ink,ink]);
  // 蓝绿色地毯和镶边。
  for(let y=115;y<H;y++)for(let x=0;x<W;x++)
    p.set(x,y,(x+y*2)%11===0?'#364359':navy);
  for(const [y,c] of [[120,'#916849'],[122,brass],[127,brass],[129,'#916849']])r(0,y,W,1,c);
  for(let x=0;x<W;x+=9)p.line(x,125,x+2,123,edge).line(x+2,123,x+4,125,edge).line(x+4,125,x+2,126,edge);
  // 镶框帆船画，晚霞与海鸥。
  r(30,25,55,36,'#725044');r(28,23,55,36,ink);r(29,24,53,34,brass);
  r(30,25,51,32,oak);r(32,27,47,28,linen);r(34,29,43,24,'#7896a2');
  r(34,36,43,8,'#dfa486');p.disc(67,39,4,'#ffda91');r(34,44,43,9,teal);
  for(let i=0;i<19;i++)r(34+i*17%39,45+i*5%8,3,1,sea);
  r(52,31,1,14,oak);
  for(let j=0;j<11;j++){r(51-(j*.7|0),33+j,1+(j*.7|0),1,linen);r(54,35+j*.8|0,1+(j*.5|0),1,'#fff9e1')}
  r(43,45,19,1,ink);r(45,46,15,2,oak);
  for(const x of [39,44])p.line(x,33,x+2,34,navy).line(x+2,34,x+4,33,navy);
  // 软包床头与两只枕头。
  p.ell(56,118,51,5,'#171c30');
  r(14,69,82,47,ink);r(16,67,78,46,ink);r(17,68,76,44,brass);
  r(18,69,74,41,oak);r(20,71,70,31,navy);
  for(let x=21;x<89;x+=10){r(x,72,8,20,teal);r(x,72,1,20,sea);r(x+4,77,1,1,navy)}
  r(13,99,84,20,ink);r(15,110,80,6,oak);r(15,113,80,1,brass);
  for(const x of [21,56]){
    r(x,83,33,14,shade);r(x+1,81,30,14,'#d7c4b1');r(x+3,80,26,12,linen);
    r(x+2,83,29,8,'#fff6dc');r(x+3,90,26,2,'#ecd8c1');
    r(x+5,82,3,1,'#e1c9b4');r(x+25,88,3,1,'#e1c9b4');
  }
  r(14,95,82,16,shade);r(16,93,78,11,'#f6e5c9');r(17,93,76,2,'#fff9df');
  r(14,101,82,10,'#d7c7b5');r(18,99,74,13,teal);r(18,99,74,4,sea);
  for(const x of [19,22,87,90])r(x,99,1,13,brass);
  for(let x=28;x<=82;x+=9)p.line(x,106,x+2,108,'#80b1ab').line(x+2,108,x+4,106,'#80b1ab');
  // 床头柜、阅读灯与旅行箱。
  r(99,93,25,24,ink);r(100,94,23,2,edge);
  for(const y of [97,106]){r(101,y,21,8,oak);r(101,y,21,1,edge);r(109,y+3,5,2,brass)}
  r(105,91,12,2,brass);r(110,77,2,15,oak);r(110,80,1,11,gold);
  for(let y=0;y<12;y++){
    const w=6+(y/3|0);r(111-w,70+y,w*2,1,y===0||y===11?brass:'#ffda84');
    if(y>0&&y<11)r(113-w,70+y,w*2-4,1,'#fff2be');
  }
  p.ell(134,119,16,3,'#171b2b');
  r(130,99,9,5,ink);r(132,101,5,3,oak);
  r(121,103,27,16,ink);r(122,104,25,14,'#95432d');r(122,104,25,2,'#cd7041');
  r(122,109,25,1,ink);
  for(const x of [125,141]){r(x,104,2,14,'#482832');r(x,108,3,3,brass)}
  r(131,111,5,4,linen);r(132,112,3,1,sea);

  // 舷窗两侧束起的蓝绒窗帘。
  const {x:cx,y:cy,radius}=port;
  r(137,28,100,3,ink);r(137,28,100,1,gold);
  for(const side of [-1,1]){
    p.disc(cx+side*50,29,3,brass);
    for(let y=31;y<105;y++){
      const w=Math.round(11+19*Math.pow(Math.abs(y-80)/49,1.35));
      for(let j=0;j<w;j++){
        const f=Math.floor(j/w*16);
        const col=[navy,teal,sea,teal][f%4];
        p.set(cx+side*(46-j),y,j===w-1||y===102?brass:y>=78&&y<82?gold:y===104?ink:col);
      }
    }
    for(let x=0;x<6;x++)r(cx+side*(19+x*5),27,2,7,brass);
  }
  for(let dy=-31;dy<=31;dy++)for(let dx=-31;dx<=31;dx++){
    const d=Math.hypot(dx,dy),lit=dx+dy<0;
    if(d<31)p.set(cx+dx,cy+dy,d>=30?ink:d>=29?lit?gold:oak:d>=25?lit?brass:'#9b6032':d>=24?lit?oak:gold:d>=radius?ink:navy);
  }
  for(let i=0;i<12;i++){
    const x=cx+Math.round(Math.cos(i*Math.PI/6)*27),y=cy+Math.round(Math.sin(i*Math.PI/6)*27);
    p.disc(x,y,1.5,oak);p.set(x-1,y-1,gold);
  }
  p.ell(157,117,11,2,'#141c30');
  return p;
}
function beach() {      // 早上的沙滩（静态部分）：沙子、湿沙、残骸
  const p = new P(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const h = hash(x, y, 11); p.set(x, y, h < .04 ? '#f6e6b8' : h < .08 ? '#dcc28a' : '#ecd59d'); }
  return p;
}
function crate() { const p = new P(16, 14), Wd = PAL.wood; p.rect(1, 2, 14, 11, Wd[3]); p.rect(1, 2, 14, 1, Wd[5]); for (const y of [6, 10]) p.rect(1, y, 14, 1, Wd[2]); p.line(2, 3, 13, 12, Wd[2]); p.rect(1, 12, 14, 1, Wd[1]); p.outline(PAL.ol); return p; }
function plank(w) { const p = new P(w, 5), Wd = PAL.wood; p.rect(0, 1, w, 3, Wd[3]); p.rect(0, 1, w, 1, Wd[4]); p.set(w - 3, 2, Wd[1]); p.set(2, 2, Wd[1]); p.outline(PAL.ol); return p; }
function mast() {      // 折断的桅杆和一块破帆
  const p = new P(64, 40), Wd = PAL.wood;
  p.line(2, 34, 58, 8, Wd[3]); p.line(2, 35, 58, 9, Wd[2]); p.line(3, 35, 59, 9, Wd[2]); p.line(56, 6, 62, 12, Wd[1]);
  for (let y = 0; y < 18; y++) for (let x = 0; x < 22 - y; x++) p.set(22 + x + y, 18 + y - Math.round(x * .45), x === 0 || y === 17 - x % 3 ? '#b8b0a0' : x < 5 ? '#f4eee2' : y % 6 === 5 ? '#d0c8b8' : '#e4dccc');
  p.line(14, 29, 30, 36, '#a88a5a'); p.outline(PAL.ol); return p;
}
function ring() { const p = new P(16, 12); for (let y = 0; y < 12; y++) for (let x = 0; x < 16; x++) { const d = Math.hypot((x - 7.5) / 7.5, (y - 5.5) / 5.5); if (d <= 1 && d > .5) p.set(x, y, ((Math.atan2(y - 5.5, x - 7.5) + 3.15) / 1.57 | 0) % 2 ? '#e8e4dc' : '#d8402f'); } p.outline(PAL.ol); return p; }
function gull(f) { const p = new P(11, 6), up = f % 2; p.rect(4, 2, 4, 2, '#f4f4f0'); p.set(8, 2, '#f4f4f0'); p.set(9, 2, '#e8a030'); for (let i = 0; i < 4; i++) { p.set(4 - i, up ? 2 - (i >> 1) : 3 + (i >> 1), i > 2 ? '#5a5a60' : '#c8c8cc'); p.set(5 + i, up ? 1 - (i >> 1) : 4, '#c8c8cc'); } p.outline('#2a2a30'); return p; }

// ---------------------------------------------------------------- 背景
const cloudN = noise(77);
let CLOUD = null;
function clouds() { if (CLOUD) return CLOUD; CLOUD = new Float32Array(512 * 96); for (let y = 0; y < 96; y++) for (let x = 0; x < 512; x++) CLOUD[y * 512 + x] = fbm(cloudN, x / 40, y / 22, 4); return CLOUD; }
const SKY = ['#05080f', '#080d18', '#0c1322', '#111a2e', '#17223a'].map(C), CL = ['#141c30', '#1b253c', '#243049'].map(C);
const SEA = ['#08131f', '#0b1a2b', '#0f2236', '#132b42', '#183550'].map(C), CREST = C('#2e5878'), FOAM = C('#6c8eac');
function storm(t, hz, o = {}) {
  const cl = clouds(), off = (t * 6) | 0;
  for (let y = 0; y < hz; y++) for (let x = 0; x < W; x++) {
    const c = cl[y * 512 + ((x + off) & 511)] - .45 + y / hz * .15, b = bayer(x, y) - .5;
    fb[y * W + x] = c > .08 ? CL[clamp(Math.round(c * 9 + b), 0, 2)] : SKY[clamp(Math.round(y / hz * 4 + b), 0, 4)];
  }
  for (let y = hz; y < H; y++) { const d = (y - hz) / (H - hz); for (let x = 0; x < W; x++) {
    const wv = Math.sin(x * .07 + t * 1.6 + y * .45) * Math.sin(x * .023 - t * .6 + y * .17) * (.6 + d), b = bayer(x, y) - .5;
    fb[y * W + x] = wv > .78 ? FOAM : wv > .5 ? CREST : SEA[clamp(Math.round(d * 4 + wv * 1.2 + b), 0, 4)];
  } }
}
const DROPS = Array.from({ length: 170 }, (_, i) => [hash(i, 1, 5) * (W + 60), hash(i, 2, 5) * H, 90 + hash(i, 3, 5) * 60]);
function rain(t, k = 1, box) {
  const a = C('#4a5e84'), b = C('#8aa2cc');
  for (const [x0, y0, sp] of DROPS.slice(0, (DROPS.length * k) | 0)) {
    const y = (y0 + t * sp) % (H + 10) - 5, x = (x0 - (y0 + t * sp) * .35) % (W + 60); const xx = x < -10 ? x + W + 60 : x;
    for (let i = 0; i < 4; i++) { const px = xx - i * .35 | 0, py = y - i | 0; if (box && !box(px, py)) continue; S(px, py, i === 0 ? b : a); }
  }
}
let BOLT = null;
function bolt(x0, y1) { const pts = [[x0, 0]]; let x = x0; for (let y = 0; y < y1; y += 5) { x += (Math.random() - .5) * 10; pts.push([x, y + 5]); } return pts; }
function drawBolt(pts) { const w = C('#ffffff'), g = C('#c8d8ff'); for (let i = 1; i < pts.length; i++) { const [ax, ay] = pts[i - 1], [bx, by] = pts[i], n = Math.max(Math.abs(bx - ax), by - ay) | 0; for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, y = ay + (by - ay) * k / n; S(x - 1, y, g); S(x + 1, y, g); S(x, y, w); } } }
function post(bright, warm) {      // 整体加亮（闪电）或变暗（淡入淡出）
  if (bright === 1 && !warm) return;
  for (let i = 0; i < fb.length; i++) { let [r, g, b] = unpack(fb[i]); if (bright > 1) { const k = bright - 1; r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; } else { r *= bright; g *= bright; b *= bright; } fb[i] = pack(r | 0, g | 0, b | 0); }
}
function lampLight(lx, ly, r, k) {       // 船舱里吊灯的暖光
  for (let y = Math.max(0, ly - r | 0); y < Math.min(H, ly + r); y++) for (let x = Math.max(0, lx - r | 0); x < Math.min(W, lx + r); x++) {
    const d = Math.hypot(x - lx, (y - ly) * 1.1) / r; if (d >= 1) continue;
    const f = (1 - d) ** 1.6 * k + (bayer(x, y) - .5) * .06, [R, G, B] = unpack(fb[y * W + x]);
    fb[y * W + x] = pack(R + (255 - R) * f * .9 + 40 * f | 0, G + (200 - G) * f * .8 | 0, B + (110 - B) * f * .5 | 0);
  }
}

// ---------------------------------------------------------------- 声音
function makeSound() {
  const ac = audio(); if (!ac || ac.state !== 'running') return { set() { }, stop() { } };
  const len = ac.sampleRate * 2, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const loop = (type, f) => { const s = ac.createBufferSource(); s.buffer = buf; s.loop = true; const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f; const g = ac.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(out('amb')); s.start(); return { s, g }; };
  const rainL = loop('highpass', 1800), seaL = loop('lowpass', 420);
  return {
    set(r, s) { const t = ac.currentTime; rainL.g.gain.setTargetAtTime(r * .09, t, .4); seaL.g.gain.setTargetAtTime(s * .5, t, .5); },
    stop() { const t = ac.currentTime; for (const L of [rainL, seaL]) { L.g.gain.setTargetAtTime(0, t, .3); L.s.stop(t + 1.5); } },
  };
}
const thunder = () => { noiseHit(.25, 2400, .35, .6, 0, 'highpass'); noiseHit(2.2, 160, .55, .7, .05, 'lowpass'); noiseHit(1.6, 90, .4, .7, .5, 'lowpass'); };
const crash = () => { noiseHit(1.4, 140, .8, .6, 0, 'lowpass'); noiseHit(.6, 900, .4, 1); tone(55, 1.2, 'sawtooth', .08, .5); tone(80, .9, 'square', .04, .6, .1); };
const gullCry = () => { for (let i = 0; i < 3; i++) tone(1500 - i * 80, .16, 'triangle', .03, .72, i * .2); };

// ---------------------------------------------------------------- 镜头
const LINES = ['开往南方群岛的「海鸥号」，第三个晚上。', '雨下得很大。', '那边……是灯塔吗？怎么没亮？', '轰——！',
  '船卡在礁石上了。快，上救生艇！', '抓紧船桨，跟着浪往岛那边划……', '雨渐渐小了。眼皮越来越沉……', '……', '醒来的时候，雨已经停了。'];

export function playIntro(look = {}) {
  return new Promise(resolve => {
    const sheet = spr(charSheet(look)), SHIP = ship(), SHIPC = SHIP.canvas(), ISL = island(false), ISLL = island(true), ROCK = rocks(), CAB = cabinWall(), BCH = beach();
    const LB = spr(lifeboatSide()), LBT = spr(lifeboatArt());
    const SHIPE = ship(); SHIPE.rect(17, 13, 7, 3, '#d4dbe6'); const SHIPEC = SHIPE.canvas();   // 左边那艘救生艇放下去了
    // 坐在救生艇里的人：只露出上半身；row 是划桨的进度（0~1），null 不划
    const rower = (x, y, dir, row, tilt = 0, slump = 0) => {
      blit(sheet, x + 5, y - 15 + slump, { sx: 0, sy: dir * CH, sw: CW, sh: 20 - slump });
      if (row != null) { const a = row * Math.PI * 2, ox = x + 15, oy = y + 1; for (let k = 0; k < 14; k++) { const px = ox - 4 + Math.cos(a) * k * .9 - k * .5, py = oy + k * .55 + Math.sin(a) * k * .25; S(px, py, C(k > 10 ? '#e8c890' : '#c89a5a')); S(px, py + 1, C('#6a4828')); } }
      blit(LB, x, y, { tilt });
    };
    const ripple = (x, y, t, w = 34) => { for (let i = 0; i < w; i++) if ((i + (t * 8 | 0)) % 5 < 3) S(x + i - 2, y + 8 + Math.sin(i * .5 + t * 4), FOAM); };
    const CR = crate(), PL1 = plank(18), PL2 = plank(11), MAST = mast(), RING = ring(), GULL = [gull(0), gull(1)];
    const frame = (dir, f) => ({ w: sheet.w, h: sheet.h, d: sheet.d, sx: f * CW, sy: dir * CH, sw: CW, sh: CH });
    const person = (dir, f, x, y, o = {}) => { const fr = frame(dir, f); blit(sheet, x, y, { ...o, sx: fr.sx, sy: fr.sy, sw: CW, sh: CH }); };
    const snd = makeSound();
    let flash = 0;

    const shots = [
      { d: 7, snd: [1, .9], draw(t) {
        storm(t, 84); blit(ISL, 196, 58);
        boatAt(128, 76 + Math.sin(t * 1.7) * 2, Math.sin(t * 1.3) * .06); rain(t);
      } },
      { d: 6.5, snd: [.55, .6], draw(t) {
        const sway = Math.sin(t * 1.2) * 1.6;
        fb.set(CAB.d);
        const {x:cx,y:cy,radius}=port;           // 舷窗里：倾斜的海平线、雨、偶尔的闪光
        for (let y = cy - radius; y <= cy + radius; y++) for (let x = cx - radius; x <= cx + radius; x++) {
          if (Math.hypot(x - cx, y - cy) >= radius) continue;
          const hz = cy + 4 + sway + (x - cx) * Math.sin(t * 1.2) * .12, b = bayer(x, y) - .5;
          S(x, y, y < hz ? SKY[clamp(Math.round((y - cy + radius) / 26 * 3 + b), 0, 4)] : (Math.sin(x * .3 + t * 3 + y) > .7 ? CREST : SEA[clamp(Math.round((y - hz) / 6 + 1 + b), 0, 4)]));
        }
        rain(t * .6, .5, (x, y) => Math.hypot(x - cx, y - cy) < radius - 1);
        for (let i = 0; i < 6; i++) { const x = cx - 14 + i * 5 + (hash(i, 3, 3) * 3 | 0), y0 = cy - 12 + ((t * 9 + i * 13) % 26); for (let k = 0; k < 4; k++) if (Math.hypot(x - cx, y0 + k - cy) < radius - 1) S(x, y0 + k, C('#5c74a0')); }
        lampLight(111, 77, 58, .48 + Math.sin(t*3)*.015);
        person(2, 0, 147, 85 + Math.round(sway * .45));
        // 吊灯随船摆动，舷窗固定在墙上，海面相对窗框起伏。
        const a = Math.sin(t*1.6)*.21, lx=Math.round(113+Math.sin(a)*30), ly=Math.round(Math.cos(a)*30);
        for(let k=0;k<=30;k++) S(113+Math.sin(a)*k,Math.cos(a)*k,C('#30202a'));
        lampLight(lx,ly+6,54,.4);
        fill(lx-2,ly,5,3,C('#72432c'));
        for(let j=0;j<7;j++){
          const w=4+(j*.7|0);
          fill(lx-w,ly+3+j,w*2+1,1,C(j===6?'#754229':j<2?'#38515a':'#233342'));
        }
        fill(lx-6,ly+10,13,1,C('#ffdc86'));fill(lx-3,ly+11,7,2,C('#fff5cd'));
        post(.92 + Math.sin(t * 9) * .02);
      } },
      { d: 6, snd: [1, .9], enter() { BOLT = bolt(186, 60); }, draw(t) {
        const strike = t > 1.2 && t < 1.55;
        if (t > 1.2 && !this.boom) { this.boom = 1; thunder(); }
        storm(t + 7, 84); blit(t > 1.2 && t < 2.3 ? ISLL : ISL, 162, 58);      // 闪电照亮的一瞬间，看得见灯塔是黑的
        boatAt(60, 90 + Math.sin(t * 1.7) * 2, Math.sin(t * 1.3) * .06);
        if (strike) drawBolt(BOLT);
        rain(t + 3);
        flash = t > 1.2 && t < 1.4 ? 1.7 : t >= 1.4 && t < 1.9 ? 1 + (1.9 - t) * .5 : 1;
      } },
      { d: 4, snd: [1, 1], draw(t) {
        const hit = 2.2, sx = 6 + Math.min(t, hit) * 45, shake = t > hit && t < hit + .7 ? (Math.random() - .5) * 6 * (hit + .7 - t) : 0;
        if (t > hit && t < hit + .05) crash();
        storm(t + 13, 80); blit(ISL, 190, 54);
        const tl = t > hit ? -.14 - Math.min(t - hit, .6) * .12 : Math.sin(t * 2) * .06;      // 撞上后船头翘起
        boatAt(sx + 48 + shake, 80 + shake + (t > hit ? 3 : Math.sin(t * 2) * 2), tl);
        blit(ROCK, 150 + shake, 84 + shake);
        if (t > hit) for (let i = 0; i < 40; i++) { const a = hash(i, 7, 1) * Math.PI, r = (t - hit) * (40 + hash(i, 8, 1) * 60); S(150 + Math.cos(a) * r, 96 - Math.sin(a) * r * .8 + (t - hit) ** 2 * 60, FOAM); }
        rain(t + 9);
        flash = t > hit && t < hit + .12 ? 2 : 1;
      } },
      { d: 6.5, snd: [.9, 1], draw(t) {        // 船卡在礁石上歪着，救生艇放下来往外划
        const creak = Math.sin(t * 1.4) * .012;
        storm(t + 17, 80); blit(ISL, 190, 54);
        boatAt(153, 84, -.26 + creak, SHIPEC);
        blit(ROCK, 150, 84);
        const k = Math.min(1, t / 6), bx = 112 - k * 70, by = 100 + k * 18 + Math.sin(t * 2.2) * 1.5;
        rower(bx, by, 2, (t * .9) % 1, Math.sin(t * 2.2) * .05); ripple(bx, by, t);
        rain(t + 11);
      } },
      { d: 6.5, snd: [1, .8], draw(t) {        // 暴雨里划船：浪很大，远处是黑乎乎的岛
        storm(t * 1.6 + 30, 70); blit(ISL, 186, 38);
        const swell = Math.sin(t * 1.5), bx = 96 + t * 3, by = 96 + swell * 6;
        cur = fo;
        rower(bx, by, 2, (t * .8) % 1, Math.cos(t * 1.5) * .12); ripple(bx, by, t);
        for (let x = 0; x < W; x++) { const y = 112 + Math.sin(x * .05 + t * 1.5) * 5 + Math.sin(x * .13 - t) * 2; for (let j = y | 0; j < H; j++) S(x, j, j - y < 1.5 ? FOAM : j - y < 3 ? CREST : SEA[clamp(3 + ((j - y) / 10 | 0) + (bayer(x, j) > .5), 0, 4)]); }   // 前面一道浪挡住船底
        rain(t + 21);
      } },
      { d: 7, snd: [.25, .5], draw(t) {        // 雨小了，天边发白，小船漂向岛；人累得趴下了
        const hz = 74, SK = ['#121830', '#1c2240', '#2e2c4c', '#4a3a58', '#6a4a5c'].map(C), SE = ['#10182c', '#152036', '#1a2840', '#203250'].map(C);
        for (let y = 0; y < hz; y++) for (let x = 0; x < W; x++) fb[y * W + x] = SK[clamp(Math.round(y / hz * 4 + bayer(x, y) - .5), 0, 4)];
        for (let y = hz; y < H; y++) for (let x = 0; x < W; x++) { const wv = Math.sin(x * .09 + t + y * .6) * Math.sin(x * .031 - t * .4 + y * .2); fb[y * W + x] = wv > .82 ? C('#5a6a8a') : SE[clamp(Math.round((y - hz) / (H - hz) * 3 + bayer(x, y) - .5), 0, 3)]; }
        blit(ISL, 150, hz - 33);
        const bx = 60 + t * 5, by = 100 + Math.sin(t * 1.1) * 1.5;
        rower(bx, by, 2, null, Math.sin(t * 1.1) * .03, Math.min(4, t * 1.2 | 0)); ripple(bx, by, t * .5);
        rain(t, .2);
        flash = t > 4.5 ? Math.max(.2, 1 - (t - 4.5) / 2.5) : 1;      // 慢慢黑下去：睡着了
      } },
      { d: 3, snd: [0, .5], draw() { fb.fill(C('#000000')); } },
      { d: 8.5, snd: [0, .45], enter() { gullCry(); }, draw(t) {
        fb.set(BCH.d);
        const WA = ['#2b67a4', '#317bb4', '#3a92c4', '#49acd0', '#62c6d8', '#86dce0'].map(C);
        for (let x = 0; x < W; x++) {       // 海和一涨一落的浪花
          const shore = 34 + Math.sin(x * .045 + 1) * 3 + Math.sin(x * .13) * 1, reach = shore + 3 + Math.sin(t * 1.1 + x * .02) * 3;
          for (let y = 0; y < reach + 6 && y < H; y++) {
            if (y < shore) S(x, y, WA[clamp(Math.round(y / shore * 5 + (bayer(x, y) - .5) + Math.sin(x * .2 + y * .5 + t * 2) * .4), 0, 5)]);
            else if (y < reach) S(x, y, Math.abs(y - reach + 1) < 1.2 ? C('#ffffff') : C('#a8e4ec'));
            else S(x, y, C('#d4bb84'));
          }
        }
        blit(LBT, 140, 30);       // 救生艇冲上了岸
        blit(MAST, 22, 74); blit(PL1, 168, 64); blit(PL2, 98, 120); blit(PL2, 214, 112); blit(CR, 190, 82); blit(RING, 60, 116);
        for (const [x, y] of [[132, 60], [140, 63], [70, 70]]) { S(x, y, C('#3c7d38')); S(x + 1, y, C('#559a3f')); S(x + 1, y + 1, C('#2b6233')); }
        if (t < 4.2) person(0, 0, 112, 82, { rot: 1 });           // 躺在沙滩上
        else { const k = t - 4.2, hop = k < .25 ? Math.round(Math.sin(k / .25 * Math.PI) * 3) : 0;
          const dir = k < 1 ? 0 : k < 1.7 ? 1 : k < 2.4 ? 2 : 0;
          person(dir, 0, 118, 74 - hop); }
        const gx = -20 + t * 34, gy = 22 + Math.sin(t * 1.5) * 6, g = GULL[(t * 6 | 0) % 2];
        for (let i = 0; i < 7; i++) S(gx + 2 + i, gy + 40, C('#c8b07a'));
        blit(g, gx, gy);
        flash = t < 1.2 ? 1 + (1.2 - t) * .6 : 1;
      } },
    ];

    // ---------- 画面和界面
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;inset:0;z-index:2000;background:#000;display:flex;align-items:center;justify-content:center;cursor:pointer;user-select:none';
    const K = 5, cv = document.createElement('canvas'); cv.width = W * K; cv.height = H * K;
    const lay = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; }, A = lay(), B = lay();
    cv.style.cssText = 'width:100vw;height:100vh;object-fit:contain;image-rendering:pixelated;display:block';
    const g = cv.getContext('2d'), imA = new ImageData(new Uint8ClampedArray(fb.buffer), W, H), imB = new ImageData(new Uint8ClampedArray(fo.buffer), W, H);
    const txt = document.createElement('div'); txt.className = 'glass';
    txt.style.cssText = 'position:absolute;left:50%;bottom:7vh;transform:translateX(-50%);max-width:86vw;padding:10px 22px 11px;font:700 clamp(15px,2.4vw,22px)/1.5 "PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif;color:#3b2612;letter-spacing:.06em;white-space:nowrap;opacity:0;transition:opacity .3s';
    // 画面上不放「跳过」「点击继续」之类的字，免得出戏；点击画面 / 空格 / 回车进下一镜，Esc 整段跳过
    box.append(cv, txt); document.body.append(box);

    let i = -1, t0 = 0, raf = 0, done = false;
    const go = n => {
      i = n; t0 = performance.now(); flash = 1;
      if (i >= shots.length) return finish();
      shots[i].enter?.(); snd.set(...shots[i].snd);
      txt.style.opacity = '0'; txt.textContent = '';
    };
    const finish = () => {
      if (done) return; done = true; cancelAnimationFrame(raf); snd.stop(); removeEventListener('keydown', key, true);
      box.style.transition = 'opacity .8s'; box.style.opacity = '0'; setTimeout(() => { box.remove(); resolve(); }, 800);
    };
    const key = e => { e.stopPropagation(); if (e.code === 'Escape') finish(); else if (e.code === 'Space' || e.code === 'Enter') go(i + 1); };
    addEventListener('keydown', key, true);
    box.onclick = () => go(i + 1);
    const loop = now => {
      if (done) return;
      const fz = window.__introFreeze; if (fz && fz[0] !== i) go(fz[0]);
      const sh = shots[i], t = fz ? fz[1] : (now - t0) / 1000;
      if (t > sh.d) { go(i + 1); if (done) return; raf = requestAnimationFrame(loop); return; }
      flash = 1; cur = fb; BOAT = null; fo.fill(0); sh.draw(t);
      A.getContext('2d').putImageData(imA, 0, 0); B.getContext('2d').putImageData(imB, 0, 0);
      g.imageSmoothingEnabled = false;
      g.drawImage(A, 0, 0, W * K, H * K);
      if (BOAT) {          // 船：整张图绕中心旋转
        const [cx, cy, ang, im] = BOAT; g.save(); g.translate(cx * K, cy * K); g.rotate(ang);
        g.drawImage(im || SHIPC, -SHIP.w / 2 * K, -SHIP.h / 2 * K, SHIP.w * K, SHIP.h * K); g.restore();
      }
      g.drawImage(B, 0, 0, W * K, H * K);
      const fade = Math.max(0, Math.min(1, t / .5, (sh.d - t) / .5)), f = flash * fade;         // 每个镜头淡入淡出、闪电闪白
      if (f < 1) { g.fillStyle = `rgba(0,0,0,${1 - f})`; g.fillRect(0, 0, W * K, H * K); }
      else if (f > 1) { g.fillStyle = `rgba(255,255,255,${Math.min(1, f - 1)})`; g.fillRect(0, 0, W * K, H * K); }
      const line = LINES[i], shown = Math.max(0, Math.floor((t - .5) * 14));       // 字一个一个出来
      if (t > .5 && txt.textContent.length < line.length) { txt.textContent = line.slice(0, shown); txt.style.opacity = '1'; }
      if (t > sh.d - .4) txt.style.opacity = '0';
      raf = requestAnimationFrame(loop);
    };
    go(0); raf = requestAnimationFrame(loop);
  });
}

