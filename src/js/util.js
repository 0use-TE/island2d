// 通用小工具：随机数、噪声、颜色、抖动矩阵、音效
export const TILE = 16;

export function rng(a) {
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
export function hash(x, y, s = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296;
}
export function noise(seed) {
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash(xi, yi, seed), b = hash(xi + 1, yi, seed), c = hash(xi, yi + 1, seed), d = hash(xi + 1, yi + 1, seed);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}
export function fbm(n, x, y, oct = 4) { let s = 0, a = .5, f = 1, t = 0; for (let i = 0; i < oct; i++) { s += a * n(x * f, y * f); t += a; a *= .5; f *= 2.03; } return s / t; }
const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bayer = (x, y) => (B4[(y & 3) * 4 + (x & 3)] + .5) / 16;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;

// 颜色
export const rgb = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
export const hex = a => '#' + a.map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
export const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };
export const dark = (c, k) => { const [r, g, b] = rgb(c); return hex([r * k, g * k * 0.97 + 0, b * k * 1.02]); };     // 变暗时略偏冷
export const light = (c, k) => mix(c, '#fff8e0', k);                                                                  // 变亮时略偏暖
export const ramp = (c, n = 5) => { const o = []; for (let i = 0; i < n; i++) { const t = i / (n - 1); o.push(t < .5 ? dark(c, .45 + t * 1.1) : light(c, (t - .5) * .7)); } return o; };

// 音效（第一次按键/点击后才能出声）
let AC = null, master = null, BUS = 'sfx';
const buses = {}, VOL = { master: .7, sfx: .8, music: .6, amb: .7 };
export function setVol(k, v) { VOL[k] = v; if (k === 'master' && master) master.gain.value = v * .7; else if (buses[k]) buses[k].gain.value = v; }
export function onBus(name, fn) { const b = BUS; BUS = name; try { fn(); } finally { BUS = b; } }
export function audio() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = VOL.master * .7; master.connect(AC.destination); for (const k of ['sfx', 'music', 'amb']) { buses[k] = AC.createGain(); buses[k].gain.value = VOL[k]; buses[k].connect(master); } window.__ac = AC; } catch (e) { return null; } }
  if (AC.state === 'suspended') AC.resume();
  return AC;
}
export const out = (b = BUS) => buses[b] || master;
export function tone(f, d = .12, type = 'triangle', v = .06, slide = 0, at = 0) {
  const ac = AC; if (!ac || ac.state !== 'running') return;
  const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t + d);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0005, t + d);
  o.connect(g); g.connect(out()); o.start(t); o.stop(t + d + .02);
}
let NB = null;
export function noiseHit(d = .1, f = 1200, v = .12, q = 1, at = 0, type = 'bandpass') {
  const ac = AC; if (!ac || ac.state !== 'running') return;
  if (!NB) { NB = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const a = NB.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; }
  const t = ac.currentTime + at, s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = NB; fl.type = type; fl.frequency.value = f; fl.Q.value = q;
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0005, t + d);
  s.connect(fl); fl.connect(g); g.connect(out()); s.start(t, Math.random() * .5); s.stop(t + d + .02);
}
export const SFX = {
  chop() { noiseHit(.09, 900, .35, 2); tone(140, .08, 'square', .05, .6); },
  mine() { noiseHit(.06, 3200, .3, 4); tone(900, .07, 'square', .03, .7); },
  dig() { noiseHit(.14, 500, .35, 1, 0, 'lowpass'); },
  till() { noiseHit(.1, 700, .3, 1, 0, 'lowpass'); },
  fell() { noiseHit(.5, 300, .4, .7, 0, 'lowpass'); tone(90, .4, 'sine', .08, .5); },
  pick() { tone(880, .07, 'sine', .06); tone(1320, .09, 'sine', .05, 1, .06); },
  coin() { tone(1046, .08, 'square', .035); tone(1568, .16, 'square', .035, 1, .07); },
  place() { noiseHit(.08, 400, .3, 1); tone(220, .12, 'triangle', .07, .8); },
  water() { noiseHit(.35, 2400, .12, .6, 0, 'highpass'); },
  splash() { noiseHit(.25, 1600, .25, .8); },
  bite() { tone(660, .06, 'square', .05); tone(990, .08, 'square', .05, 1, .07); },
  no() { tone(180, .12, 'square', .04, .8); },
  open() { tone(523, .08, 'triangle', .07); tone(659, .08, 'triangle', .07, 1, .08); tone(784, .2, 'triangle', .07, 1, .16); },
  pop() { tone(500, .05, 'sine', .07, 1.8); },
  step(s) { noiseHit(.03, s ? 1800 : 700, .04, 1); },
};
