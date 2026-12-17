// 环境声：海浪、鸟叫、夜里的虫鸣、雨声，还有一段轻轻的背景音乐（全部实时合成）
import { tone, out, onBus } from './util.js';

const NOTE = n => 440 * Math.pow(2, (n - 69) / 12);
const CHORDS = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62], [60, 64, 67], [57, 60, 64], [62, 65, 69], [55, 59, 62]];
const MELODY = [76, 0, 79, 76, 74, 0, 72, 74, 76, 0, 72, 0, 69, 72, 74, 0, 72, 0, 74, 76, 79, 0, 76, 74, 72, 0, 69, 0, 67, 0, 0, 0];

export class Ambience {
  constructor() {
    this.music = true;
    this.bird = 2; this.cricket = 0; this.nodes = null; this.next = 0; this.step = 0;
  }
  setup(ac) {
    const len = ac.sampleRate * 2, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
    let b0 = 0; for (let i = 0; i < len; i++) { b0 = .985 * b0 + .015 * (Math.random() * 2 - 1); d[i] = b0 * 6; }   // 低沉的噪声 → 海浪
    const mk = (type, f, q) => { const s = ac.createBufferSource(); s.buffer = buf; s.loop = true; const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = ac.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(out('amb')); s.start(); return g; };
    const wn = ac.createBuffer(1, len, ac.sampleRate), w = wn.getChannelData(0); for (let i = 0; i < len; i++) w[i] = Math.random() * 2 - 1;
    const rs = ac.createBufferSource(); rs.buffer = wn; rs.loop = true; const rf = ac.createBiquadFilter(); rf.type = 'highpass'; rf.frequency.value = 2500; const rg = ac.createGain(); rg.gain.value = 0; rs.connect(rf); rf.connect(rg); rg.connect(out('amb')); rs.start();
    this.nodes = { sea: mk('lowpass', 520, .7), rain: rg };
  }
  update(dt, { night, rain, sea }) {
    const A = window.__ac; if (!A || A.state !== 'running') return;
    if (!this.nodes) this.setup(A);
    const t = A.currentTime, N = this.nodes;
    const swell = .5 + .5 * Math.sin(t * .55) * Math.sin(t * .23 + 1);
    N.sea.gain.setTargetAtTime((.05 + sea * .22) * (.45 + .55 * swell), t, .3);
    N.rain.gain.setTargetAtTime(rain * .05, t, .5);
    onBus('amb', () => this.critters(dt, night, rain));
    if (this.music) onBus('music', () => this.tune(t, night));
  }
  critters(dt, night, rain) {
    if (night < .5 && rain < .3 && (this.bird -= dt) < 0) { this.bird = 2 + Math.random() * 6; const f = 2200 + Math.random() * 1600, n = 2 + (Math.random() * 3 | 0); for (let i = 0; i < n; i++) tone(f * (1 + (i % 2) * .12), .07, 'sine', .018, 1.25, i * .11); }
    if (night > .6 && (this.cricket -= dt) < 0) { this.cricket = .6 + Math.random() * 1.4; for (let i = 0; i < 3; i++) tone(4400 + Math.random() * 300, .035, 'sine', .008, 1, i * .06); }
  }
  tune(t, night) {
    {
      if (this.next < t) this.next = t + .1;
      const beat = 60 / 74 / 2;
      while (this.next < t + .4) {
        const s = this.step, ch = CHORDS[(s >> 3) % CHORDS.length], at = this.next - t, soft = night > .5 ? .6 : 1;
        if (s % 8 === 0) tone(NOTE(ch[0] - 24), beat * 7, 'sine', .035 * soft, 1, at);
        tone(NOTE(ch[[0, 1, 2, 1][s % 4]]), beat * 1.6, 'triangle', .016 * soft, 1, at);
        const m = MELODY[s % MELODY.length]; if (m && (s >> 5) % 2 === 0) tone(NOTE(m), beat * 1.8, 'sine', .02 * soft, 1, at);
        if (m && (s >> 5) % 2 === 1 && s % 4 === 0) tone(NOTE(m + 12), beat * 3, 'sine', .009 * soft, 1, at);
        this.step++; this.next += beat;
      }
    }
  }
}
