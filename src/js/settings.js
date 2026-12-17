// 设置：存在本机，改了立刻生效
const KEY = 'island-settings';
export const DEF = { master: 70, music: 60, sfx: 80, amb: 70, zoom: 0, ui: 0, names: true, weather: true, autorun: false, fullscreen: false };
export const S = Object.assign({}, DEF, (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })());
try { const m = localStorage.getItem('island-music'); if (m === '0' && !localStorage.getItem(KEY)) S.music = 0; } catch (e) { }
const subs = [];
export const onSet = fn => { subs.push(fn); fn(S); };
export function set(k, v) { S[k] = v; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } subs.forEach(f => f(S, k)); }
export function reset() { for (const k of Object.keys(DEF)) if (k !== 'fullscreen') S[k] = DEF[k]; set('fullscreen', S.fullscreen); }

const TABS = [['sound', '声音'], ['video', '画面'], ['keys', '操作']];
const KEYS = [['WASD / 方向键', '移动（可以斜着走）'], ['Shift', '跑步（开了自动奔跑时是慢走）'], ['E / 空格', '和面前的东西互动'], ['鼠标左键', '点角色身边一格：转过去并互动'], ['Q', '换种子'], ['B', '建造'], ['I', '背包'], ['Enter', '聊天（联机时）'], ['滚轮 / + -', '画面缩放'], ['Esc', '菜单 / 退出当前操作']];
const el = (t, c, txt) => { const e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; };

export function settingsView(tab = 'sound', rerender) {
  const box = el('div', 'set');
  const nav = el('div', 'set-tabs'), body = el('div', 'set-body');
  for (const [k, n] of TABS) { const b = el('button', k === tab ? 'on' : '', n); b.type = 'button'; b.onclick = () => rerender(k); nav.append(b); }
  const row = (label, ctl) => { const r = el('label', 'set-row'); r.append(el('span', '', label), ctl); body.append(r); };
  const slider = (k, min = 0, max = 100, step = 5, fmt = v => v + '%') => {
    const w = el('div', 'set-sl'), i = el('input'), o = el('output', '', fmt(S[k]));
    i.type = 'range'; i.min = min; i.max = max; i.step = step; i.value = S[k];
    const paint = () => i.style.setProperty('--p', ((i.value - min) / (max - min) * 100) + '%'); paint();
    i.oninput = () => { set(k, +i.value); o.textContent = fmt(+i.value); paint(); };
    i.addEventListener('keydown', e => e.stopPropagation());
    w.append(i, o); return w;
  };
  const toggle = (k, fn) => { const b = el('button', 'set-tg' + (S[k] ? ' on' : ''), S[k] ? '开' : '关'); b.type = 'button'; b.onclick = e => { e.preventDefault(); if (fn) fn(!S[k]); else set(k, !S[k]); b.classList.toggle('on', !!S[k]); b.textContent = S[k] ? '开' : '关'; }; return b; };
  const choice = (k, opts) => { const w = el('div', 'set-ch'); for (const [v, n] of opts) { const b = el('button', S[k] === v ? 'on' : '', n); b.type = 'button'; b.onclick = e => { e.preventDefault(); set(k, v); [...w.children].forEach(c => c.classList.toggle('on', c === b)); }; w.append(b); } return w; };
  if (tab === 'sound') {
    row('总音量', slider('master')); row('音乐', slider('music')); row('音效', slider('sfx')); row('环境声（海浪、鸟、雨）', slider('amb'));
  } else if (tab === 'video') {
    row('画面缩放', slider('zoom', -4, 6, 1, v => (v > 0 ? '+' : '') + v));
    row('界面大小', choice('ui', [[0, '自动'], [.8, '小'], [1, '中'], [1.25, '大']]));
    if (document.fullscreenEnabled) row('全屏', toggle('fullscreen', v => { (v ? document.documentElement.requestFullscreen() : document.exitFullscreen()).catch(() => { }); }));
    row('显示名字', toggle('names')); row('雨和萤火虫', toggle('weather'));
  } else {
    row('自动奔跑', toggle('autorun'));
    const t = el('div', 'set-keys'); for (const [k, d] of KEYS) t.append(el('kbd', '', k), el('span', '', d)); body.append(t);
  }
  box.append(nav, body); return box;
}
