// 宠物面板：我的宠物 / 图鉴 / 装扮 / 宠物窝 / 宠物商店
// 只通过 pets 对象的方法读写，界面细节都待在这个文件里。
import { ITEMS } from '../ui.js';
import { SPECIES, SPECIES_ORDER, BREEDS, BREED_LIST, breedsOf, RARITY, TAGS, SLOTS, OUTFITS, OUTFIT_LIST, BEDS, BED_LIST, outfitAllowed, foodName } from './catalog.js';
import * as M from './model.js';
import { spriteURL } from './art.js';
import { personaOf } from './voice.js';

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const btn = (text, fn, cls = '') => { const b = el('button', cls, text); b.type = 'button'; b.onclick = fn; return b; };
const tagsText = arr => (arr || []).map(t => TAGS[t] || t).join('、') || '无';
const costText = c => Object.entries(c || {}).map(([k, n]) => `${ITEMS[k]?.n || foodName(k)}×${n}`).join('  ');

function ensureStyle() {
  if (document.getElementById('pet-style')) return;
  const s = document.createElement('style'); s.id = 'pet-style';
  s.textContent = `
.pets{min-width:0}
.pet-tabs{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px;border-bottom:2px solid #d9b880;padding-bottom:8px}
.pet-tabs button{min-height:34px;padding:0 12px;font-size:13px;background:#e8cc94;color:var(--wood2);text-shadow:none;box-shadow:none}
.pet-tabs button.on{background:#6ab04a;color:#fff;text-shadow:0 1px 0 #2f5a1e;box-shadow:inset 0 2px 0 #9ad478}
.pets button{min-height:32px;padding:0 10px;font-size:13px}
.pet-pic{width:64px;height:64px;image-rendering:pixelated;flex:none;background:radial-gradient(ellipse 60% 22% at 50% 85%,rgba(60,40,20,.18),transparent);border-radius:8px}
.pet-pic.big{width:96px;height:96px}
.pet-card{display:flex;gap:10px;align-items:flex-start;padding:9px 10px;border:2px solid #d8bd8a;border-radius:8px;background:#fffaf0;margin:7px 0}
.pet-card.active{border-color:#6ab04a;box-shadow:0 0 0 1px #9ad478 inset}
.pet-info{flex:1;min-width:0}
.pet-title{font-weight:700;font-size:16px;color:var(--wood2)}
.pet-title small{font-weight:400;font-size:12px;color:var(--muted);margin-left:6px}
.pet-badge{display:inline-block;font-size:11px;font-weight:700;border-radius:9px;padding:1px 7px;margin-left:6px;background:#e8cc94;color:var(--wood2);vertical-align:1px}
.pet-badge.on{background:#6ab04a;color:#fff}.pet-badge.bad{background:#d8593a;color:#fff}
.pet-actions{display:flex;flex-wrap:wrap;gap:6px;margin-top:7px}
.pet-quick{font-size:13px;color:var(--muted);margin-top:3px}
.pet-bar{display:flex;align-items:center;gap:8px;margin:4px 0;font-size:13px}
.pet-bar>span{width:4.5em;font-weight:700;color:var(--wood);flex:none}
.pet-bar>i{flex:1;height:10px;background:#e2c48e;border-radius:5px;overflow:hidden;border:1px solid #c4a46e}
.pet-bar>i>b{display:block;height:100%;border-radius:4px}
.pet-bar>em{width:3.2em;text-align:right;font-style:normal;font-size:12px;color:var(--muted)}
.pet-bar .health{background:#6ab04a}.pet-bar .affection{background:#e8738c}.pet-bar .lonely{background:#8c7ac9}.pet-bar .full{background:#e7a23d}
.pet-hr{border:0;border-top:2px dashed #d9b880;margin:12px 0}
.pet-block{background:#fff3d6;border:1px solid #e2c48e;border-radius:7px;padding:8px 10px;margin:7px 0;font-size:14px}
.pet-block h4{margin:0 0 4px;font-size:14px;color:var(--wood)}
.pet-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.pet-feedrow{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}
.pet-muted{color:var(--muted);font-size:12px}
.pet-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(205px,1fr));gap:8px}
.pet-tile{display:flex;flex-direction:column;gap:4px;padding:8px 9px;border:2px solid #d8bd8a;border-radius:8px;background:#fffaf0;font-size:13px}
.pet-tile h4{margin:0;font-size:15px;color:var(--wood2)}
.pet-tile .pet-pic{width:56px;height:56px;align-self:center}
.pet-tile small{color:var(--muted)}
.pet-codex-card{display:flex;gap:10px;padding:9px 10px;border:2px solid #d8bd8a;border-radius:8px;background:#fffaf0;margin:6px 0}
.pet-codex-card.locked{background:#ecdcb8}
.pet-codex-card.locked .pet-pic{filter:brightness(0);opacity:.23}
.pet-codex-card p{margin:3px 0;font-size:13px}
.pet-codex-card .pet-pic{width:72px;height:72px}
.pet-codex-detail{flex:1;min-width:0}
.pet-section-head{display:flex;align-items:center;justify-content:space-between;margin:14px 0 4px;border-bottom:2px solid #d9b880;padding-bottom:2px}
.pet-section-head h3{margin:0}
.pet-codex-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:6px}
.pet-sel{font:14px/1.3 inherit;padding:5px 8px;border-radius:6px;border:2px solid #b8955e;background-color:#fffaf0;color:var(--ink);max-width:100%}select.pet-sel{padding-right:28px;min-height:32px;font-size:14px}
.pet-feedrow button{min-height:30px}
.pet-shop-card .pet-actions{margin-top:4px}
@media(max-width:560px){.pet-codex-grid{grid-template-columns:1fr}.pet-codex-card{flex-direction:column}.pet-card{flex-wrap:wrap}.pet-pic.big{width:72px;height:72px}}
`;
  document.head.append(s);
}

function bar(label, val, max, cls) {
  const d = el('div', 'pet-bar'); d.append(el('span', '', label));
  const i = el('i'), b = el('b', cls); b.style.width = Math.max(0, Math.min(100, val / max * 100)) + '%'; i.append(b);
  d.append(i, el('em', '', `${Math.round(val)}/${max}`)); return d;
}

function fmtDayTime(now) { if (!now) return ''; const d = new Date(now); return `${d.getMonth() + 1}月${d.getDate()}日`; }

// ---------------------------------------------------------------- 打开面板
export function openPetPanel(pets, tab = 'pets', selectedId = null) {
  ensureStyle();
  const ui = pets.g.ui, wrap = el('div', 'pets');
  const tabs = el('div', 'pet-tabs');
  const TABS = [['pets', '我的宠物'], ['codex', '图鉴'], ['wardrobe', '装扮'], ['nest', '宠物窝'], ['adopt', '宠物商店']];
  for (const [k, label] of TABS) {
    const b = btn(label, () => openPetPanel(pets, k, null), k === tab ? 'on' : ''); tabs.append(b);
  }
  wrap.append(tabs);
  if (tab === 'pets') renderMine(pets, wrap, selectedId);
  else if (tab === 'codex') renderCodex(pets, wrap);
  else if (tab === 'wardrobe') renderWardrobe(pets, wrap);
  else if (tab === 'nest') renderNest(pets, wrap);
  else if (tab === 'adopt') renderAdopt(pets, wrap);
  ui.openModal('宠物小窝', wrap, [{ label: '关闭', pri: 1, fn: () => ui.closeModal() }]);
}

// ---------------------------------------------------------------- 我的宠物
function renderMine(pets, wrap, selectedId) {
  const chosen = selectedId ? pets.pet(selectedId) : null;
  if (chosen) return renderDetail(pets, wrap, chosen);
  if (!pets.list.length) {
    const b = el('div', 'pet-block');
    b.append(el('p', '', '还没有宠物。去「宠物商店」买一只，或者在野外遇见野生宠物、等小流浪来到家门口，按 E 试着收留它。'));
    b.append(btn('去宠物商店看看', () => openPetPanel(pets, 'adopt')));
    wrap.append(b); return;
  }
  const count = el('p', 'pet-muted', `共 ${pets.list.length} 只宠物 · 每只都有自己的性格 · 同时只能带 1 只随行，其余留在家里。随行宠物才会给主人提供加成。`);
  wrap.append(count);
  const grid = el('div', 'pet-grid');
  for (const p of pets.list) {
    const b = pets.breedOf(p); if (!b) continue;
    const active = pets.state.active === p.id;
    const card = el('div', 'pet-card' + (active ? ' active' : ''));
    const img = el('img', 'pet-pic'); img.src = spriteURL(p.breed, p.outfit, 0, 3); img.alt = b.name;
    const info = el('div', 'pet-info');
    const title = el('div', 'pet-title', p.name); title.append(el('small', '', `${SPECIES[b.species].name} · ${b.name}`));
    if (active) title.append(el('span', 'pet-badge on', '随行中'));
    if (M.isWeak(p)) title.append(el('span', 'pet-badge bad', '虚弱'));
    info.append(title);
    const vp = personaOf(p); info.append(el('div', 'pet-quick', `性格：${vp.name}——${vp.desc}`));
    info.append(el('div', 'pet-quick', `健康 ${Math.round(p.health)} · 好感 ${Math.round(p.affection)} · 孤独 ${Math.round(p.loneliness)} · 今日陪伴 ${Math.round(p.attention)}/${b.social.min}–${b.social.max}`));
    const h = pets.habitatInfo(p);
    info.append(el('div', 'pet-quick', `${h.kind === 'outdoor' ? '户外环境' : '宠物窝'}：${M.habitatWord(h.score)}（${Math.round(h.score * 100)}%）${active ? (M.isWeak(p) ? ' · 随行中（虚弱，加成停止）' : ' · 加成生效中') : ' · 留在家'}`));
    const row = el('div', 'pet-actions');
    row.append(btn('查看 / 照顾', () => openPetPanel(pets, 'pets', p.id)));
    if (active) row.append(btn('让它留在家', () => { pets.setActive(null); openPetPanel(pets, 'pets', p.id); }));
    else row.append(btn('设为随行', () => { pets.setActive(p.id); openPetPanel(pets, 'pets', p.id); }));
    info.append(row); card.append(img, info); grid.append(card);
  }
  wrap.append(grid);
}

function renderDetail(pets, wrap, p) {
  const b = pets.breedOf(p), ui = pets.g.ui, g = pets.g;
  const back = btn('← 全部宠物', () => openPetPanel(pets, 'pets')); wrap.append(back);
  const head = el('div', 'pet-card' + (pets.state.active === p.id ? ' active' : ''));
  const img = el('img', 'pet-pic big'); img.src = spriteURL(p.breed, p.outfit, 0, 3); img.alt = b.name;
  const info = el('div', 'pet-info');
  const title = el('div', 'pet-title', p.name); title.append(el('small', '', `${SPECIES[b.species].name} · ${b.name} · ${RARITY[b.rarity]}`));
  if (pets.state.active === p.id) title.append(el('span', 'pet-badge on', '随行中'));
  if (M.isWeak(p)) title.append(el('span', 'pet-badge bad', '虚弱 · 停止加成'));
  info.append(title);
  info.append(el('p', 'pet-quick', b.desc));
  info.append(el('p', 'pet-quick', `来源：${p.source === 'shop' ? '宠物商店' : p.source === 'wild' ? '野外收服' : '收留的流浪宠物'} · ${fmtDayTime(p.acquiredAt)}`));
  const nameRow = el('div', 'pet-row'); const nameInput = el('input', 'pet-sel'); nameInput.maxLength = 12; nameInput.value = p.name; nameInput.setAttribute('aria-label', '宠物名字');
  nameRow.append(nameInput, btn('改名', () => { pets.rename(p.id, nameInput.value); openPetPanel(pets, 'pets', p.id); }));
  info.append(nameRow); head.append(img, info); wrap.append(head);

  // 性格与当前语录
  const vp = personaOf(p), voice = el('div', 'pet-block');
  voice.append(el('h4', '', `性格 · ${vp.name}`));
  voice.append(el('p', '', vp.desc));
  const lastSay = pets.voiceText(p);
  voice.append(el('p', 'pet-quick', lastSay ? `刚刚说：“${lastSay}”` : '它还没说话。语录会跟着它的状态和遇到的事情变化。'));
  voice.append(btn('听它说一句', () => { pets.chat(p.id); openPetPanel(pets, 'pets', p.id); }));
  wrap.append(voice);

  // 属性
  const st = el('div', 'pet-block'); st.append(el('h4', '', '状态'));
  st.append(bar('健康值', p.health, 100, 'health')); st.append(bar('好感度', p.affection, 100, 'affection')); st.append(bar('孤独感', p.loneliness, 100, 'lonely')); st.append(bar('饱腹', p.fullness, 100, 'full'));
  if (M.isWeak(p)) st.append(el('p', '', '健康值已归零：它很虚弱，随行加成停止。喂它吃点东西、把栖息环境照顾好，等健康恢复。'));
  st.append(el('p', 'pet-quick', `今日陪伴 ${Math.round(p.attention)} 点（舒适区间 ${b.social.min}–${b.social.max} 点/天）。${M.socialHint(p, b)}`));
  wrap.append(st);

  // 加成
  const ef = el('div', 'pet-block'); ef.append(el('h4', '', '随行加成'));
  const eff = b.effect;
  ef.append(el('p', '', eff.label));
  ef.append(el('p', 'pet-muted', pets.state.active === p.id ? (M.isWeak(p) ? '当前健康为 0：加成已停止。' : '当前生效中。') : '把它设为随行后才会生效。'));
  wrap.append(ef);

  // 栖息地
  const h = pets.habitatInfo(p), hb = el('div', 'pet-block');
  hb.append(el('h4', '', h.kind === 'outdoor' ? '户外栖息环境（实时判定）' : '留在家 · 室内宠物窝'));
  if (h.kind === 'outdoor') {
    hb.append(el('p', '', `当前环境：${tagsText(h.tags)}`));
    hb.append(el('p', '', `它喜欢：${tagsText(b.habitat.outdoor)}；${h.avoided.length ? '现在正踩着讨厌的：' + tagsText(h.avoided) : '没有踩到讨厌的环境。'}`));
  } else {
    hb.append(el('p', '', h.bed ? `选中的窝：${h.bed.name}（${tagsText(h.bed.tags)}）` : '还没有给它选宠物窝，只能将就着休息。'));
    hb.append(el('p', '', `它喜欢：${tagsText(b.habitat.indoor)}`));
  }
  hb.append(el('p', '', `匹配度 ${Math.round(h.score * 100)}% · ${M.habitatWord(h.score)}。${h.kind === 'outdoor' ? '随行时按脚边的户外环境判定；' : ''}留在家时按你选的宠物窝判定。`));
  const bedSel = el('select', 'pet-sel'); bedSel.setAttribute('aria-label', '选择宠物窝');
  bedSel.append(new Option('不指定宠物窝', '')); for (const [id, n] of Object.entries(pets.state.beds)) if (BEDS[id]) bedSel.append(new Option(`${BEDS[id].name}（×${n}）`, id));
  bedSel.value = p.bed || ''; bedSel.onchange = () => { pets.setBed(p.id, bedSel.value || null); openPetPanel(pets, 'pets', p.id); };
  hb.append(el('p', 'pet-muted', '选择后随行中先按户外环境算，留在家时按这个窝算：'), bedSel);
  wrap.append(hb);

  // 互动
  const care = el('div', 'pet-block'); care.append(el('h4', '', '照顾它'));
  const now = Date.now(), tleft = Math.max(0, M.TOUCH_COOLDOWN - (now - (p.lastTouch || 0))), pleft = Math.max(0, M.PLAY_COOLDOWN - (now - (p.lastPlay || 0)));
  const ar = el('div', 'pet-actions');
  const tb = btn(tleft > 0 ? `摸摸它（${Math.ceil(tleft / 1000)}s）` : '摸摸它（陪伴 +1）', () => { pets.touch(p.id); openPetPanel(pets, 'pets', p.id); }); tb.disabled = tleft > 0; ar.append(tb);
  if (pets.state.active !== p.id) ar.append(btn('设为随行', () => { pets.setActive(p.id); openPetPanel(pets, 'pets', p.id); }));
  else ar.append(btn('让它留在家', () => { pets.setActive(null); openPetPanel(pets, 'pets', p.id); }));
  care.append(ar);
  const hob = el('div', 'pet-feedrow');
  for (const hobby of b.hobbies) {
    const bt = btn(pleft > 0 ? `${hobby}（${Math.ceil(pleft / 1000)}s）` : `陪它${hobby}（陪伴 +4）`, () => { pets.play(p.id, hobby); openPetPanel(pets, 'pets', p.id); });
    bt.disabled = pleft > 0; hob.append(bt);
  }
  care.append(el('p', 'pet-muted', `爱好：${b.hobbies.join('、')}。满足爱好会提升好感；陪伴低于 ${b.social.min} 点会孤独，超过 ${b.social.max} 点还强行陪它会掉好感。`), hob);
  const feedRow = el('div', 'pet-feedrow');
  for (const k of b.diet.foods) {
    const n = pets.g.inv[k] || 0; if (!n) continue;
    const fav = b.diet.favorites.includes(k);
    feedRow.append(btn(`${fav ? '★ ' : ''}喂${foodName(k)}（有${n}）`, () => { pets.feed(p.id, k); openPetPanel(pets, 'pets', p.id); }));
  }
  if (!feedRow.children.length) feedRow.append(el('span', 'pet-muted', '背包里没有它吃的食物了。'));
  care.append(el('p', 'pet-muted', `吃：${b.diet.foods.map(foodName).join('、')}；最爱：${b.diet.favorites.map(foodName).join('、')}。吃对了会回复饱腹和健康，最爱的还会加好感。`), feedRow);
  wrap.append(care);

  // 装扮
  const dress = el('div', 'pet-block'); dress.append(el('h4', '', '给它的装扮'));
  for (const slot of SPECIES[b.species].slots) {
    const row = el('label', 'pet-row'); row.append(el('span', '', SLOTS[slot] + '：'));
    const sel = el('select', 'pet-sel'); sel.setAttribute('aria-label', SLOTS[slot]); sel.append(new Option('不穿戴', ''));
    for (const [id, o] of Object.entries(OUTFITS)) if (o.slot === slot && outfitAllowed(o, b.species) && (pets.state.wardrobe[id] > 0)) sel.append(new Option(o.name, id));
    sel.value = p.outfit[slot] || ''; sel.onchange = () => { pets.equip(p.id, slot, sel.value || null); openPetPanel(pets, 'pets', p.id); };
    row.append(sel); dress.append(row);
  }
  dress.append(el('p', 'pet-muted', '没有喜欢的装扮？去「装扮」页购买或制作。'));
  wrap.append(dress);

  // 返回
  wrap.append(btn('← 全部宠物', () => openPetPanel(pets, 'pets')));
}

// ---------------------------------------------------------------- 图鉴
function codexCard(pets, b, unlocked) {
  const card = el('div', 'pet-codex-card' + (unlocked ? '' : ' locked'));
  const img = el('img', 'pet-pic'); img.src = spriteURL(b.id, null, 0, 3); img.alt = b.name; card.append(img);
  const d = el('div', 'pet-codex-detail');
  d.append(el('div', 'pet-title', unlocked ? b.name : '？？？')); d.append(el('div', 'pet-muted', `${SPECIES[b.species].name} · ${RARITY[b.rarity]}`));
  if (!unlocked) { d.append(el('p', '', '尚未收集。去野外碰碰运气，或者到宠物商店、家门口遇见它。')); card.append(d); return card; }
  d.append(el('p', '', b.desc));
  d.append(el('p', '', `食性：${b.diet.foods.map(foodName).join('、')}；最爱：${b.diet.favorites.map(foodName).join('、')}`));
  d.append(el('p', '', `户外栖息：${tagsText(b.habitat.outdoor)}；讨厌：${tagsText(b.habitat.avoid)}`));
  d.append(el('p', '', `室内宠物窝偏好：${tagsText(b.habitat.indoor)}`));
  d.append(el('p', '', `爱好：${b.hobbies.join('、')}`));
  d.append(el('p', '', `陪伴：每天 ${b.social.min}–${b.social.max} 点最舒服，独处时孤独增长 ×${b.social.lonely}`));
  d.append(el('p', '', `随行加成：${b.effect.label}`));
  d.append(el('p', 'pet-muted', `获取：宠物商店 ${b.price} 贝壳币 · 野外收服基础成功率 ${Math.round(b.tame * 100)}% · 门口流浪可遇`));
  card.append(d); return card;
}

function renderCodex(pets, wrap) {
  const unlocked = pets.state.codex;
  let total = 0; try { total = BREED_LIST.filter(b => unlocked[b.id]).length; } catch (e) { }
  const barWrap = el('div', 'pet-block'); barWrap.append(el('p', '', `宠物图鉴 ${total}/${BREED_LIST.length} · 收集到一种宠物就会永久点亮对应品类（按角色保存）。`));
  const pb = el('div', 'dexbar'), pi = el('i'); pi.style.width = (total / BREED_LIST.length * 100) + '%'; pb.append(pi); barWrap.append(pb); wrap.append(barWrap);
  for (const sp of SPECIES_ORDER) {
    const list = breedsOf(sp), got = list.filter(b => unlocked[b.id]).length;
    const head = el('div', 'pet-section-head'); head.append(el('h3', '', `${SPECIES[sp].name} · ${got}/${list.length}`)); head.append(el('span', 'pet-muted', SPECIES[sp].blurb)); wrap.append(head);
    const grid = el('div', 'pet-codex-grid'); for (const b of list) grid.append(codexCard(pets, b, !!unlocked[b.id])); wrap.append(grid);
  }
}

// ---------------------------------------------------------------- 装扮
function renderWardrobe(pets, wrap) {
  const inv = pets.g.inv;
  wrap.append(el('p', '', '装扮可以用贝壳币购买，也可以自己收集材料制作。买/做好后会一直留在宠物衣柜；到「我的宠物」里给宠物试穿。'));
  const grid = el('div', 'pet-grid');
  for (const o of OUTFIT_LIST) {
    const card = el('div', 'pet-tile pet-shop-card');
    card.append(el('h4', '', o.name)); card.append(el('small', '', `${SLOTS[o.slot]} · 已有 ${pets.state.wardrobe[o.id] || 0} 件`));
    card.append(el('p', '', o.desc));
    card.append(el('small', '', `适合：${o.species ? o.species.map(s => SPECIES[s].name).join('、') : '所有种类'}`));
    const row = el('div', 'pet-actions');
    if (o.buy) { const b = btn(`购买 ${o.buy} 币`, () => { pets.buyOutfit(o.id); openPetPanel(pets, 'wardrobe'); }); b.disabled = (inv.coin || 0) < o.buy; row.append(b); }
    if (o.craft) { const b = btn('制作', () => { pets.craftOutfit(o.id); openPetPanel(pets, 'wardrobe'); }); b.disabled = !pets._hasCost(o.craft); b.title = '需要：' + costText(o.craft); row.append(b); }
    card.append(row); if (o.craft) card.append(el('small', '', '配方：' + costText(o.craft)));
    grid.append(card);
  }
  wrap.append(grid);
}

// ---------------------------------------------------------------- 宠物窝
function renderNest(pets, wrap) {
  const inv = pets.g.inv;
  wrap.append(el('p', '', '随行时按户外环境判定栖息；留在家时按你指定的宠物窝判定。不同品类喜欢的窝标签不同，没有一只窝是绝对“最好”的，要看它喜欢什么。'));
  const grid = el('div', 'pet-grid');
  for (const b of BED_LIST) {
    const card = el('div', 'pet-tile pet-shop-card');
    card.append(el('h4', '', b.name)); card.append(el('small', '', `标签：${tagsText(b.tags)} · 已有 ${pets.state.beds[b.id] || 0} 个`));
    card.append(el('p', '', b.desc));
    const row = el('div', 'pet-actions');
    if (b.buy) { const bt = btn(`购买 ${b.buy} 币`, () => { pets.buyBed(b.id); openPetPanel(pets, 'nest'); }); bt.disabled = (inv.coin || 0) < b.buy; row.append(bt); }
    if (b.craft) { const bt = btn('制作', () => { pets.craftBed(b.id); openPetPanel(pets, 'nest'); }); bt.disabled = !pets._hasCost(b.craft); bt.title = '需要：' + costText(b.craft); row.append(bt); }
    card.append(row); if (b.craft) card.append(el('small', '', '配方：' + costText(b.craft)));
    grid.append(card);
  }
  wrap.append(grid);
  if (!pets.list.length) { wrap.append(el('p', 'pet-muted', '还没有宠物可以选窝。')); return; }
  wrap.append(el('h3', '', '给宠物选窝'));
  for (const p of pets.list) {
    const row = el('div', 'pet-row'); row.style.margin = '6px 0';
    row.append(el('b', '', `${p.name}`));
    const sel = el('select', 'pet-sel'); sel.setAttribute('aria-label', p.name + '的宠物窝'); sel.append(new Option('随机将就（不指定）', ''));
    for (const [id, n] of Object.entries(pets.state.beds)) if (BEDS[id]) sel.append(new Option(`${BEDS[id].name} ×${n}`, id));
    sel.value = p.bed || ''; sel.onchange = () => { pets.setBed(p.id, sel.value || null); openPetPanel(pets, 'nest'); };
    row.append(sel);
    const h = pets.habitatInfo(p); row.append(el('span', 'pet-muted', p.id === pets.state.active ? '随行中（户外判定）' : `室内匹配 ${Math.round(h.score * 100)}%`));
    wrap.append(row);
  }
}

// ---------------------------------------------------------------- 宠物商店
function renderAdopt(pets, wrap) {
  const inv = pets.g.inv;
  wrap.append(el('p', '', '欢迎来到宠物商店。带一只回家会解锁对应图鉴；同时只能有一只随行宠物。'));
  const note = el('div', 'pet-block'); note.append(el('b', '', '还有两种方式遇见宠物：'), el('br'), el('span', '', '① 离家远一点探索，草地上会出现野生宠物，靠近按 E 尝试用喜欢的食物提高成功率并收服。② 有时小流浪会自己来到你家门口，按 E 可以决定是否收留。'));
  wrap.append(note);
  for (const sp of SPECIES_ORDER) {
    wrap.append(el('h3', '', SPECIES[sp].name));
    const grid = el('div', 'pet-grid');
    for (const b of breedsOf(sp)) {
      const card = el('div', 'pet-tile pet-shop-card');
      const img = el('img', 'pet-pic'); img.src = spriteURL(b.id, null, 0, 3); img.alt = b.name; card.append(img);
      card.append(el('h4', '', b.name), el('small', '', `${RARITY[b.rarity]} · ${b.price} 贝壳币`));
      card.append(el('p', '', b.desc));
      card.append(el('small', '', b.effect.label));
      const row = el('div', 'pet-actions'); const bt = btn(`购买（${b.price} 币）`, () => { pets.buyPet(b.id); openPetPanel(pets, 'adopt'); });
      bt.disabled = (inv.coin || 0) < b.price || pets.list.length >= M.MAX_PETS; row.append(bt); card.append(row); grid.append(card);
    }
    wrap.append(grid);
  }
}
