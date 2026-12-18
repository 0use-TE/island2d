// 统一的下拉列表：收起时还是原生 <select>（样式在各页面 CSS 里），点开时不用浏览器自带的列表，
// 换成我们自己画的像素风列表：左右边缘和选择框对齐，每一项的文字和框里的文字对齐。
// 只要 import 一次就对整页生效（事件委托），后加进页面的 select 也一样；值、change 事件、表单都照旧。
// 手机触屏保留系统自带的选择器（更好点）。
// 颜色可以用 CSS 变量覆盖：--psel-bg 底色、--psel-edge 边框、--psel-hi 高亮、--psel-ink 文字、--psel-pick 选中项。

const CSS = `
.psel-list{position:fixed;z-index:2147483000;box-sizing:border-box;margin:0;padding:4px;list-style:none;overflow-y:auto;overscroll-behavior:contain;
  background:var(--psel-bg,#fffaf0);border:2px solid var(--psel-edge,#3a2210);border-radius:6px;color:var(--psel-ink,#3b2612);
  box-shadow:inset 0 0 0 2px var(--psel-inner,#fff6dc),0 4px 0 rgba(0,0,0,.28)}
.psel-list li{display:flex;align-items:center;gap:8px;border-radius:4px;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.psel-list li span{flex:1;overflow:hidden;text-overflow:ellipsis}
.psel-list li i{flex:none;width:10px;height:8px;font-style:normal}
.psel-list li.on{background:var(--psel-hi,#f6d9a0)}
.psel-list li.sel{font-weight:700;color:var(--psel-pick,#5a3518)}
.psel-list li.sel i{background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 8' shape-rendering='crispEdges'%3E%3Cpath d='M0 4h2v2h2V4h2V2h2V0h2v2H8v2H6v2H4v2H2V6H0z' fill='%235a3518'/%3E%3C/svg%3E") center/10px 8px no-repeat}
.psel-list li.dis{opacity:.45;cursor:not-allowed}
.psel-list::-webkit-scrollbar{width:10px}.psel-list::-webkit-scrollbar-thumb{background:var(--psel-edge,#3a2210);border:3px solid var(--psel-bg,#fffaf0);border-radius:6px}
`;

let open = null;   // { sel, list, items, hi }

function close(focus = true) {
  if (!open) return;
  const { sel, list } = open; open = null;
  list.remove(); removeEventListener('resize', onWin); removeEventListener('scroll', onScroll, true);
  if (focus) sel.focus({ preventScroll: true });
}
const onWin = () => close(false);
const onScroll = e => { if (!open || !open.list.contains(e.target)) close(false); };

function pick(i) {
  const { sel } = open, o = sel.options[i];
  if (!o || o.disabled) return;
  const changed = sel.selectedIndex !== i;
  close();
  if (changed) { sel.selectedIndex = i; sel.dispatchEvent(new Event('input', { bubbles: true })); sel.dispatchEvent(new Event('change', { bubbles: true })); }
}
function highlight(i, scroll) {
  const o = open; if (!o.items.length) return;
  i = Math.max(0, Math.min(o.items.length - 1, i));
  o.items[o.hi]?.classList.remove('on'); o.hi = i; o.items[i].classList.add('on');
  if (scroll) o.items[i].scrollIntoView({ block: 'nearest' });
}
function step(d) {   // 跳过不能选的项
  const o = open, n = o.items.length; let i = o.hi;
  for (let k = 0; k < n; k++) { i += d; if (i < 0 || i >= n) return; if (!open.sel.options[i].disabled) return highlight(i, true); }
}

function show(sel) {
  if (open?.sel === sel) return close();
  close(false);
  const cs = getComputedStyle(sel), r = sel.getBoundingClientRect();
  const list = document.createElement('ul'); list.className = 'psel-list'; list.setAttribute('role', 'listbox');
  // 文字对齐：列表的边框（2px）和选择框一样，列表内边距 4px，所以选项左边再空「选择框左内边距 - 4」
  const padL = parseFloat(cs.paddingLeft) || 10, padT = parseFloat(cs.paddingTop) || 6;
  const itemPad = `${Math.max(4, padT)}px ${Math.max(4, padL - 4)}px`;
  list.style.font = cs.font; list.style.minWidth = r.width + 'px'; list.style.width = 'max-content'; list.style.maxWidth = Math.max(r.width, 360) + 'px'; list.style.left = r.left + 'px';   // 一般和框一样宽；框太窄、名字放不下时才往右多伸一点
  const items = [...sel.options].map((o, i) => {
    const li = document.createElement('li'); li.setAttribute('role', 'option');
    li.style.padding = itemPad;
    const t = document.createElement('span'); t.textContent = o.textContent; const mark = document.createElement('i');
    li.append(t, mark);
    if (o.disabled) li.classList.add('dis');
    if (i === sel.selectedIndex) { li.classList.add('sel'); li.setAttribute('aria-selected', 'true'); }
    li.addEventListener('pointerdown', e => e.preventDefault());       // 别让选择框失焦
    li.addEventListener('pointerup', () => pick(i));
    li.addEventListener('pointermove', () => { if (open && open.hi !== i && !o.disabled) highlight(i, false); });
    return li;
  });
  list.append(...items);
  document.body.append(list);
  const lw = list.offsetWidth; if (r.left + lw > innerWidth - 8) list.style.left = Math.max(8, r.right - lw) + 'px';   // 右边出屏幕就改成右对齐
  // 放在框下面；下面放不下而上面更宽敞就翻到上面
  const gap = 4, below = innerHeight - r.bottom - gap - 8, above = r.top - gap - 8, h = list.offsetHeight;   // 含边框
  const up = h > below && above > below, room = Math.max(120, up ? above : below);
  list.style.maxHeight = Math.min(h, room) + 'px';
  list.style.top = (up ? r.top - gap - Math.min(h, room) : r.bottom + gap) + 'px';
  open = { sel, list, items, hi: -1 };
  highlight(Math.max(0, sel.selectedIndex), true);
  addEventListener('resize', onWin); addEventListener('scroll', onScroll, true);
}

function usable(t) { return t instanceof HTMLSelectElement && !t.multiple && t.size <= 1 && !t.disabled; }

let typed = '', typedAt = 0;
function install() {
  if (window.__pselInstalled) return; window.__pselInstalled = true;
  const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
  let touch = false;
  document.addEventListener('pointerdown', e => { touch = e.pointerType === 'touch'; }, true);
  document.addEventListener('mousedown', e => {
    if (touch) return;   // 触屏用系统选择器
    if (open && !open.list.contains(e.target) && e.target !== open.sel) close(false);
    if (e.button !== 0 || !usable(e.target)) return;
    e.preventDefault(); e.target.focus({ preventScroll: true }); show(e.target);
  }, true);
  document.addEventListener('keydown', e => {
    const t = e.target;
    if (open && t === open.sel) {
      const k = e.key;
      if (k === 'ArrowDown') step(1); else if (k === 'ArrowUp') step(-1);
      else if (k === 'Home') highlight(0, true); else if (k === 'End') highlight(open.items.length - 1, true);
      else if (k === 'PageDown') highlight(open.hi + 6, true); else if (k === 'PageUp') highlight(open.hi - 6, true);
      else if (k === 'Enter' || k === ' ') pick(open.hi);
      else if (k === 'Escape') close();
      else if (k === 'Tab') { close(false); return; }
      else if (k.length === 1) {   // 打字跳到开头相同的那一项
        const now = performance.now(); typed = (now - typedAt < 700 ? typed : '') + k.toLowerCase(); typedAt = now;
        const i = [...open.sel.options].findIndex(o => o.textContent.trim().toLowerCase().startsWith(typed)); if (i >= 0) highlight(i, true);
      } else return;
      e.preventDefault(); e.stopPropagation(); return;
    }
    if (usable(t) && (e.key === 'Enter' || e.key === ' ' || e.key === 'F4' || (e.altKey && (e.key === 'ArrowDown' || e.key === 'ArrowUp')))) {
      e.preventDefault(); e.stopPropagation(); show(t);
    }
  }, true);
  document.addEventListener('focusout', e => { if (open && e.target === open.sel) setTimeout(() => { if (open && document.activeElement !== open.sel) close(false); }); }, true);
}
install();
