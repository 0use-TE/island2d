// Studio「玩法」：核心循环图、合成树。
// 合成树直接读游戏代码里的配方（ITEMS / TOOL_RECIPES / RECIPES / BUY / DEFS），改了配方这里自动跟着变；
// 「草案」节点来自 docs/核心循环.md 和 src/游玩设计.md，还没做进游戏，用虚线标出来。
import {assets,characters} from './studio-assets.js';
import {BREED_LIST,SPECIES,RARITY} from '/js/pets/catalog.js';
import '/js/features/index.js';
import {FEATURES,CORE_API} from '/js/core/features.js';
import {SCENES} from '/js/core/sandbox.js';
import {ITEMS} from '/js/ui.js';
import {TOOL_RECIPES,RECIPES,BUY} from '/js/actions.js';
import {DEFS} from '/js/world.js';
import {CROPS,icon as itemIcon} from '/js/art.js';

const CSS=`
.dz-cols{display:grid;grid-template-columns:repeat(var(--n),minmax(150px,1fr));gap:28px;position:relative;padding:8px 4px 24px}
.dz-col h3{margin:0 0 10px;font-size:13px;color:#687d79;font-weight:700;letter-spacing:.04em}
.dz-col{display:flex;flex-direction:column;gap:8px;position:relative;z-index:1}
.dz-node{display:flex;align-items:center;gap:8px;background:#fff;border:1.5px solid #dee6e3;border-radius:10px;padding:5px 9px 5px 5px;cursor:pointer;font:inherit;text-align:left;color:#233b39;min-height:42px;transition:opacity .15s,border-color .15s,box-shadow .15s}
.dz-node:hover{border-color:#63a991}
.dz-node.plan{border-style:dashed;background:#fbfdfc;color:#53706a}
.dz-node.sel{border-color:#087b64;box-shadow:0 0 0 3px #087b6422}
.dz-node.dim{opacity:.28}
.dz-node .im{width:32px;height:32px;flex:none;display:grid;place-items:center;background:#eef4f2;border-radius:7px;overflow:hidden}
.dz-node .im img{max-width:32px;max-height:32px;image-rendering:pixelated}
.dz-node .im i{font-style:normal;font-size:10px;color:#93a6a2}
.dz-node b{font-weight:600;font-size:13px;line-height:1.25}
.dz-node small{display:block;font-size:11px;color:#8aa09b;font-weight:400}
.dz-edges{position:absolute;inset:0;pointer-events:none;z-index:0;overflow:visible}
.dz-edges path{fill:none;stroke:#b9cbc6;stroke-width:1.2;opacity:.55}
.dz-edges path.plan{stroke-dasharray:4 4}
.dz-edges path.hi{stroke:#087b64;stroke-width:2;opacity:1}
.dz-edges path.lo{opacity:.08}
.dz-wrap{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:18px;align-items:start}
.dz-side{position:sticky;top:0;background:#fff;border:1px solid #dee6e3;border-radius:14px;padding:16px;display:flex;flex-direction:column;gap:10px}
.dz-side .big{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;background:linear-gradient(#eaf4f1,#dfeee9);border-radius:10px;padding:14px;min-height:120px;align-items:center}
.dz-side .big img{image-rendering:pixelated}
.dz-side .big i{font-style:normal;color:#93a6a2}
.dz-side h2{margin:0;font-size:18px}
.dz-side .tag{display:inline-block;font-size:12px;border-radius:9px;padding:1px 8px;background:#e7f3ef;color:#087b64;margin-right:4px}
.dz-side .tag.plan{background:#fff1dc;color:#9a6512}
.dz-side h4{margin:6px 0 2px;font-size:12px;color:#687d79}
.dz-chips{display:flex;flex-wrap:wrap;gap:5px}
.dz-chip{display:inline-flex;align-items:center;gap:4px;border:1px solid #dee6e3;border-radius:8px;padding:2px 7px 2px 3px;font-size:12px;background:#f8fbfa;cursor:pointer}
.dz-chip img{width:18px;height:18px;image-rendering:pixelated}
.dz-chip.plan{border-style:dashed}
.dz-bar{display:flex;gap:14px;align-items:center;flex-wrap:wrap;margin:6px 0 12px;color:#687d79;font-size:13px}
.dz-bar label{display:flex;gap:6px;align-items:center;cursor:pointer}
.dz-legend span{display:inline-flex;align-items:center;gap:5px;margin-right:12px}
.dz-legend i{display:inline-block;width:22px;height:12px;border:1.5px solid #b9cbc6;border-radius:4px;background:#fff}
.dz-legend i.plan{border-style:dashed}
@media(max-width:1100px){.dz-wrap{grid-template-columns:1fr}.dz-side{position:static;order:-1}}
.lp-sec{background:#fff;border:1px solid #dee6e3;border-radius:14px;padding:18px 20px;margin-bottom:16px}
.lp-sec h2{margin:0 0 4px;font-size:17px}
.lp-sec>p{margin:0 0 14px;color:#687d79}
.lp-ring{position:relative;width:min(560px,100%);aspect-ratio:1/0.78;margin:0 auto}
.lp-ring svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.lp-step{position:absolute;transform:translate(-50%,-50%);width:150px;background:#f8fbfa;border:1.5px solid #cfe0db;border-radius:12px;padding:8px 10px;text-align:center}
.lp-step img{height:36px;image-rendering:pixelated;display:block;margin:0 auto 4px}
.lp-step b{display:block;font-size:14px}
.lp-step small{display:block;color:#687d79;font-size:12px;line-height:1.4}
.lp-mid{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);text-align:center;color:#087b64;font-weight:700;font-size:13px;line-height:1.5}
.lp-chain{display:flex;align-items:stretch;gap:0;flex-wrap:wrap;justify-content:center}
.lp-chain .lp-c{background:#f8fbfa;border:1.5px solid #cfe0db;border-radius:12px;padding:10px 12px;min-width:120px;text-align:center}
.lp-chain .lp-c b{display:block}
.lp-chain .lp-c small{color:#687d79;font-size:12px}
.lp-chain .lp-c img{height:34px;image-rendering:pixelated;display:block;margin:0 auto 4px}
.lp-chain .arr{align-self:center;color:#087b64;font-size:20px;padding:0 6px}
.lp-back{text-align:center;color:#9a6512;font-size:13px;margin-top:10px}
.lp-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px}
.lp-grid div{background:#f8fbfa;border:1px solid #dee6e3;border-radius:10px;padding:10px 12px}
.lp-grid div b{display:block}.lp-grid div small{color:#687d79}
.lp-flow{display:grid;grid-template-columns:1fr auto 1fr auto 1fr;gap:10px;align-items:center}
.lp-flow .box{background:#f8fbfa;border:1px solid #dee6e3;border-radius:12px;padding:10px 12px}
.lp-flow .box h4{margin:0 0 6px;font-size:13px;color:#687d79}
.lp-flow .arr{color:#087b64;font-size:22px}
.lp-icons{display:flex;flex-wrap:wrap;gap:6px}
.lp-icons span{display:inline-flex;align-items:center;gap:3px;font-size:12px;background:#fff;border:1px solid #e3ece9;border-radius:8px;padding:2px 6px 2px 2px}
.lp-icons img{width:20px;height:20px;image-rendering:pixelated}
.lp-coin{text-align:center;margin-top:8px;color:#9a6512;font-size:13px}
.lp-q{width:100%;border-collapse:collapse;font-size:13px}
.lp-q th,.lp-q td{text-align:left;padding:7px 8px;border-bottom:1px solid #e8efed;vertical-align:top}
.lp-q th{color:#687d79;font-weight:600}
.lp-q .st{font-size:12px;border-radius:9px;padding:1px 8px;background:#fff1dc;color:#9a6512;white-space:nowrap}
@media(max-width:760px){.lp-flow{grid-template-columns:1fr}.lp-flow .arr{transform:rotate(90deg);justify-self:center}.lp-step{width:118px;padding:6px}.lp-step small{display:none}}

.cf-st{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px}
.cf-st>div{background:#f8fbfa;border:1.5px solid #cfe0db;border-radius:12px;padding:12px}
.cf-st>div.plan{border-style:dashed}
.cf-st h4{margin:0;display:flex;align-items:center;gap:8px;font-size:15px}
.cf-st h4 img{height:32px;image-rendering:pixelated}
.cf-st h4 i{font-style:normal;width:32px;height:32px;display:grid;place-items:center;background:#eef4f2;border-radius:8px;color:#93a6a2;font-size:18px}
.cf-st .how{color:#687d79;font-size:12px;margin:6px 0 8px}
.cf-tag{display:inline-block;font-size:11px;border-radius:8px;padding:1px 7px;background:#e7f3ef;color:#087b64;font-weight:400}
.cf-tag.plan{background:#fff1dc;color:#9a6512}
.cf-ex{display:flex;flex-direction:column;gap:10px}
.cf-ex .lp-chain{justify-content:flex-start}
.cf-ex .lp-c{min-width:110px}
.cf-bar{height:8px;border-radius:4px;background:#e3ece9;overflow:hidden;margin:8px 0 4px}
.cf-bar b{display:block;height:100%;background:#63a991}
`;
let styled=false;
function style(){if(styled)return;styled=true;const s=document.createElement('style');s.textContent=CSS;document.head.append(s)}

// ---- 素材图：按 Studio 素材库里的 id 取
const byId=new Map(assets.map(a=>[a.id,a]));
const imagesOf=id=>byId.get(id)?.images||[];
const src=(id,i=0)=>{const c=imagesOf(id)[i];return c?c.toDataURL():''};
const imgEl=(url,h)=>{const im=document.createElement('img');im.src=url;im.alt='';if(h)im.style.height=h+'px';return im};

// ---------------------------------------------------------------- 合成树数据
const SOURCES=[
  ['src.tree','树木','tree.oak','砍树（斧头）',{wood:1}],
  ['src.apple','苹果树','tree.apple','摇树；果树苗种下几分钟长成',{apple:1}],
  ['src.palm','椰子树','tree.palm','摇树',{coconut:1}],
  ['src.rock','岩石','rock.rock','敲石头（镐）',{stone:1}],
  ['src.ore','矿石','rock.ore','敲带矿的石头（镐）',{stone:1,gem:1}],
  ['src.flower','野花','art.flower','走过去摘',{flower:1}],
  ['src.beach','海边','art.shell','沙滩上捡',{shell:1}],
  ['src.dig','挖掘点','art.digSpot','闪光的地面（铲子）',{fossil:1}],
  ['src.ruins','遗迹岛','art.pillar','坐码头的小船过去',{relic:1}],
  ['src.shop','杂货铺','art.shop','用贝壳币买种子、果树苗',Object.fromEntries(BUY.map(([k])=>[k,1]))],
  ['src.sell','卖东西','item.coin','把物品卖给杂货铺',{coin:1}],
];
// 草案：还没做进游戏（docs/核心循环.md、src/游玩设计.md）
const PLAN_ITEMS=[
  ['p.sand','沙子',1,'沙滩上挖（草案）'],['p.wreck','沉船残骸',0,'开局在沙滩上，之后礁石上每轮多一艘'],
  ['p.wire','铁丝',1,'从沉船残骸里拆'],['p.tube','真空管',2,'海鸥号船身的报务室里找'],['p.lens','古透镜',2,'遗迹岛里找'],
  ['p.glass','玻璃',2,'沙子在篝火边烧'],['p.fishoil','鱼油',2,'鱼熬油'],['p.cocooil','椰子油',2,'椰子榨油'],
  ['p.plank','木板',2,'木材加工（核心循环草案里缺的加工层）'],
  ['p.antenna','天线',3,'立在高处'],['p.stairs','灯塔楼梯和门',3,''],['p.crank','手摇发电机',3,'无线电电源的另一种做法'],
  ['p.offer','祭品',3,'每一轮都一样'],
  ['g.radio','修好无线电',4,'求救条件一'],['g.light','点亮灯塔',4,'求救条件二'],['g.curse','解除诅咒',4,'求救条件三'],
  ['g.ship','救援船 → 循环',5,'三个条件都完成，第二天救援船靠岸'],
];
const PLAN_EDGES=[
  ['p.wreck','p.wire'],['p.wreck','p.tube'],['src.ruins','p.lens'],['src.beach','p.sand'],
  ['p.sand','p.glass'],['wood','p.glass'],['fish','p.fishoil'],['coconut','p.cocooil'],['wood','p.plank'],
  ['wood','p.antenna',10],['p.wire','p.antenna'],['wood','p.stairs',20],['stone','p.stairs',20],
  ['wood','p.crank'],['stone','p.crank'],['coin','p.crank'],
  ['shell','p.offer',10],['bigfish','p.offer',1],['gem','p.offer',1],
  ['p.antenna','g.radio'],['p.tube','g.radio'],['windmill','g.radio','电源'],['p.crank','g.radio','或'],
  ['p.stairs','g.light'],['p.glass','g.light'],['p.lens','g.light'],['p.fishoil','g.light','灯油'],['p.cocooil','g.light','或'],
  ['p.offer','g.curse'],['g.radio','g.ship'],['g.light','g.ship'],['g.curse','g.ship'],
];
const COLS=['来源','原材料','加工 · 制作','建造 · 料理','求救','循环'];

function buildGraph(){
  const N=new Map(),E=[];
  const node=(id,o)=>{if(!N.has(id))N.set(id,{id,ins:[],outs:[],...o});return N.get(id)};
  const edge=(from,to,n,plan=false,label='')=>{if(!N.has(from)||!N.has(to))return;E.push({from,to,n,plan,label});N.get(from).outs.push(E.at(-1));N.get(to).ins.push(E.at(-1))};
  for(const [id,name,art,how] of SOURCES)node(id,{name,col:0,art,how,kind:'来源'});
  const seeds=new Set(BUY.map(([k])=>k)),crops=new Set(Object.values(CROPS).map(c=>c.item));
  const tools=new Set(TOOL_RECIPES.map(r=>r[0])),dishes=new Set(RECIPES.map(r=>r[0]));
  for(const [k,v] of Object.entries(ITEMS)){
    const col=crops.has(k)||tools.has(k)?2:dishes.has(k)?3:k==='coin'?1:1;
    const kind=v.tool?'工具':seeds.has(k)?'种子':crops.has(k)?'作物':dishes.has(k)?'料理':k==='coin'?'货币':'材料';
    node(k,{name:v.n,col,art:'item.'+k,kind,price:v.p});
  }
  for(const [id,d] of Object.entries(DEFS))if(d.cost)node(id,{name:d.n,col:3,art:'art.'+id,kind:'建筑',how:d.d});
  for(const [id,name,art,,gives] of SOURCES)for(const k in gives)edge(id,k);
  for(const c of Object.values(CROPS))edge(c.seed,c.item,1,false,'种田');
  for(const [k,cost,why] of TOOL_RECIPES){N.get(k).how=why;for(const [m,n] of Object.entries(cost))edge(m,k,n)}
  for(const [k,cost] of RECIPES){N.get(k).how='篝火边做';for(const [m,n] of Object.entries(cost))edge(m,k,n)}
  for(const [id,d] of Object.entries(DEFS))if(d.cost)for(const [m,n] of Object.entries(d.cost))edge(m,id,n);
  for(const [id,name,col,how] of PLAN_ITEMS)node(id,{name,col,how,plan:true,kind:id.startsWith('g.')?'求救目标':'草案'});
  for(const [a,b,x] of PLAN_EDGES)edge(a,b,typeof x==='number'?x:0,true,typeof x==='string'?x:'');
  return {N,E};
}

// ---------------------------------------------------------------- 合成树页面
function treePage(root){
  const {N,E}=buildGraph();
  root.insertAdjacentHTML('beforeend',`<p class="dz-intro">从游戏代码里的配方自动生成：物品、工具配方、篝火料理、杂货铺、建筑造价。虚线是 <a href="#" data-doc>核心循环草案</a> 和游玩设计里计划要加、还没做进游戏的东西。点一个节点，看它从哪来、能做什么。</p>
    <div class="dz-bar"><label><input type="checkbox" id="dzPlan" checked> 显示草案</label>
    <span class="dz-legend"><span><i></i>游戏里已有</span><span><i class="plan"></i>草案</span></span></div>
    <div class="dz-wrap"><div class="dz-scroll" style="overflow-x:auto"><div class="dz-cols"></div></div><aside class="dz-side"></aside></div>`);
  root.querySelector('[data-doc]').onclick=e=>{e.preventDefault();document.querySelector('#categories a')?.click()};
  const cols=root.querySelector('.dz-cols'),side=root.querySelector('.dz-side'),showPlan=root.querySelector('#dzPlan');
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.classList.add('dz-edges');
  const els=new Map();let sel=null;
  const ORDER=['来源','货币','材料','种子','作物','工具','料理','建筑','草案','求救目标'];
  function draw(){
    const plan=showPlan.checked,vis=[...N.values()].filter(n=>(plan||!n.plan)&&(n.ins.length||n.outs.length));
    const used=COLS.map((_,i)=>vis.some(n=>n.col===i));
    cols.style.setProperty('--n',used.filter(Boolean).length);cols.replaceChildren(svg);els.clear();
    COLS.forEach((title,i)=>{
      if(!used[i])return;
      const col=document.createElement('div');col.className='dz-col';col.innerHTML='<h3>'+title+'</h3>';
      for(const n of vis.filter(n=>n.col===i).sort((a,b)=>ORDER.indexOf(a.kind)-ORDER.indexOf(b.kind))){
        const b=document.createElement('button');b.type='button';b.className='dz-node'+(n.plan?' plan':'');
        const im=document.createElement('span');im.className='im';
        const url=n.art&&src(n.art);if(url)im.append(imgEl(url));else im.innerHTML='<i>待画</i>';
        b.append(im);b.insertAdjacentHTML('beforeend','<span><b>'+n.name+'</b><small>'+n.kind+(n.price?' · '+n.price+' 币':'')+'</small></span>');
        b.onclick=()=>select(n.id);b.onmouseenter=()=>highlight(n.id);b.onmouseleave=()=>highlight(sel);
        els.set(n.id,b);col.append(b);
      }
      cols.append(col);
    });
    requestAnimationFrame(()=>{edges();highlight(sel)});
  }
  function edges(){
    const box=cols.getBoundingClientRect();svg.setAttribute('width',box.width);svg.setAttribute('height',box.height);svg.replaceChildren();
    for(const e of E){
      const a=els.get(e.from),b=els.get(e.to);if(!a||!b)continue;
      const r1=a.getBoundingClientRect(),r2=b.getBoundingClientRect();
      const x1=r1.right-box.left,y1=r1.top+r1.height/2-box.top,x2=r2.left-box.left,y2=r2.top+r2.height/2-box.top,dx=Math.max(30,(x2-x1)/2);
      const p=document.createElementNS('http://www.w3.org/2000/svg','path');
      p.setAttribute('d',`M${x1} ${y1}C${x1+dx} ${y1} ${x2-dx} ${y2} ${x2} ${y2}`);if(e.plan)p.classList.add('plan');
      p.dataset.from=e.from;p.dataset.to=e.to;svg.append(p);
    }
  }
  // 选中一个节点：它的所有上游（怎么来）和下游（拿去做什么）都亮起来
  function chain(id){
    const on=new Set([id]),walk=(k,dir)=>{for(const e of N.get(k)[dir]){const nk=dir==='ins'?e.from:e.to;if(!on.has(nk)&&els.has(nk)){on.add(nk);walk(nk,dir)}}};
    walk(id,'ins');walk(id,'outs');return on;
  }
  function highlight(id){
    const on=id&&els.has(id)?chain(id):null;
    for(const [k,b] of els){b.classList.toggle('dim',!!on&&!on.has(k));b.classList.toggle('sel',k===sel)}
    for(const p of svg.children){const hit=on&&on.has(p.dataset.from)&&on.has(p.dataset.to);p.classList.toggle('hi',!!hit);p.classList.toggle('lo',!!on&&!hit)}
  }
  function chip(id,n,label){
    const m=N.get(id),c=document.createElement('span');c.className='dz-chip'+(m.plan?' plan':'');
    const url=m.art&&src(m.art);if(url)c.append(imgEl(url));
    c.append((label?label+' · ':'')+m.name+(n?' ×'+n:''));c.onclick=()=>select(id);return c;
  }
  function select(id){
    sel=id;highlight(id);const n=N.get(id);side.replaceChildren();
    const big=document.createElement('div');big.className='big';
    const imgs=n.art?imagesOf(n.art).slice(0,6):[];
    if(imgs.length)for(const c of imgs){const s=Math.max(2,Math.min(6,Math.floor((imgs.length>1?72:120)/Math.max(c.width,c.height))));big.append(imgEl(c.toDataURL(),c.height*s))}
    else big.innerHTML='<i>还没有素材</i>';
    side.append(big);
    side.insertAdjacentHTML('beforeend','<h2>'+n.name+'</h2><div><span class="tag'+(n.plan?' plan':'')+'">'+(n.plan?'草案 · 还没做':'游戏里已有')+'</span><span class="tag">'+n.kind+'</span>'+(n.price?'<span class="tag">售价 '+n.price+' 币</span>':'')+'</div>'+(n.how?'<p style="margin:0;color:#49625c">'+n.how+'</p>':''));
    const list=(title,arr,pick)=>{if(!arr.length)return;side.insertAdjacentHTML('beforeend','<h4>'+title+'</h4>');const d=document.createElement('div');d.className='dz-chips';for(const e of arr)d.append(chip(pick(e),e.n,e.label));side.append(d)};
    list('从哪来 · 要什么',n.ins.filter(e=>showPlan.checked||!e.plan),e=>e.from);
    list('能拿去做',n.outs.filter(e=>showPlan.checked||!e.plan),e=>e.to);
    if(n.art&&imagesOf(n.art).length){const a=document.createElement('a');a.href='/studio?view=assets&category=all';a.textContent='在素材库里看 →';a.style.fontSize='13px';side.append(a)}
    els.get(id)?.scrollIntoView({block:'nearest',inline:'nearest'});
  }
  showPlan.onchange=()=>{if(sel&&N.get(sel).plan&&!showPlan.checked)sel=null;draw();sel?select(sel):select('wood')};
  const ro=new ResizeObserver(()=>edges());ro.observe(cols);
  draw();select('wood');
}

// ---------------------------------------------------------------- 核心循环页面
function loopPage(root){
  const icon=(id,i=0)=>src(id,i);
  root.insertAdjacentHTML('beforeend',`<p>草案，详见 <code>docs/核心循环.md</code>。<b>日常经营是主体，求救是贯穿始终的长期目标，循环是给老玩家的谜。</b></p>
  <section class="lp-sec"><h2>第一层 · 每次上线（15–40 分钟）</h2><p>「明天为什么还来」：庄稼按真实时间成熟、海边每天冲上来新东西、求救清单还差几样。</p><div class="lp-ring" id="lpRing"></div></section>
  <section class="lp-sec"><h2>第二层 · 一轮求救（第一轮 4–6 小时，之后每轮 1–2 小时）</h2><p>清单上要的材料全部来自第一层，所以求救是日常的最大消耗口。进度全岛共享。</p><div class="lp-chain" id="lpChain"></div><div class="lp-back">↺ 回到沙滩：房子、田、背包都在；三样东西各坏一点，礁石上多一艘残骸，多一条线索</div></section>
  <section class="lp-sec"><h2>第三层 · 长期（几周）</h2><p>没有结局，岛就是你们的家。</p><div class="lp-grid" id="lpLong"></div></section>
  <section class="lp-sec"><h2>资源怎么流动</h2><p>现在最大的问题是用掉东西的地方太少，下面标「草案」的是要补的。</p><div class="lp-flow" id="lpFlow"></div><div class="lp-coin">贝壳币：卖东西得到 → 买种子、图纸、洒水器这类贵东西</div></section>
  <section class="lp-sec"><h2>已定的问题</h2><p>2026-12-17 开发者确认：全部按建议来。</p><table class="lp-q"><thead><tr><th>#</th><th>问题</th><th>决定</th><th>状态</th></tr></thead><tbody id="lpQ"></tbody></table></section>
  <section class="lp-sec"><h2>岛屿扩展（草案，方向待定）</h2><p>由近到远三层，雾是自然的边界：灯塔、无线电修好一项，雾退一圈。</p><div class="lp-chain" id="lpGrow"></div><div class="lp-back">一座岛 = 一个群岛：主岛一张图，每个小岛一张小图，坐船切换；同一个房间、进度共享</div></section>`);
  // 环形的 5 步
  const steps=[
    ['上岛看一眼','art.mailbox',1,'庄稼长了、下过雨、信箱有信、海边冲上来东西'],
    ['收获、采集','crop.pumpkin',0,'收菜、砍树、敲石头、钓鱼'],
    ['加工、做饭','art.campfire',0,'工具、建材、料理'],
    ['用掉','art.house',1,'建造、交给求救清单、卖钱、送朋友'],
    ['留点东西再下线','item.radishseed',0,'种下种子、放洒水器、给朋友留言'],
  ];
  const ring=root.querySelector('#lpRing'),NS='http://www.w3.org/2000/svg',svg=document.createElementNS(NS,'svg');
  svg.setAttribute('viewBox','0 0 100 78');svg.setAttribute('preserveAspectRatio','none');
  svg.innerHTML='<defs><marker id="lpA" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" fill="#087b64"/></marker></defs>';
  const cx=50,cy=39,rx=36,ry=29,ang=i=>-Math.PI/2+i*2*Math.PI/steps.length;
  steps.forEach((_,i)=>{
    const a1=ang(i)+.36,a2=ang(i+1)-.36,p=document.createElementNS(NS,'path');
    p.setAttribute('d',`M${cx+rx*Math.cos(a1)} ${cy+ry*Math.sin(a1)}A${rx} ${ry} 0 0 1 ${cx+rx*Math.cos(a2)} ${cy+ry*Math.sin(a2)}`);
    p.setAttribute('fill','none');p.setAttribute('stroke','#087b64');p.setAttribute('stroke-width','.6');p.setAttribute('marker-end','url(#lpA)');p.setAttribute('vector-effect','non-scaling-stroke');p.style.strokeWidth='2px';svg.append(p);
  });
  ring.append(svg);
  steps.forEach(([t,art,i,d],k)=>{
    const s=document.createElement('div');s.className='lp-step';s.style.left=(cx+rx*Math.cos(ang(k)))+'%';s.style.top=((cy+ry*Math.sin(ang(k)))/78*100)+'%';
    const u=icon(art,i);if(u)s.append(imgEl(u));s.insertAdjacentHTML('beforeend','<b>'+t+'</b><small>'+d+'</small>');ring.append(s);
  });
  ring.insertAdjacentHTML('beforeend','<div class="lp-mid">每天<br>一圈</div>');
  // 求救链
  const chain=root.querySelector('#lpChain');
  [['求救清单','item.shell','无线电 · 灯塔 · 诅咒'],['修无线电','art.windmill','天线 · 真空管 · 电源'],['修灯塔','art.lighthouse','楼梯 · 玻璃 · 透镜 · 灯油',1],['解除诅咒','art.statue','还给海：贝壳、大鱼、宝石'],['救援船','art.boat','上船 / 留下']].forEach(([t,art,d,i],k)=>{
    if(k)chain.insertAdjacentHTML('beforeend','<span class="arr">→</span>');
    const c=document.createElement('div');c.className='lp-c';const u=icon(art,i||0);if(u)c.append(imgEl(u));c.insertAdjacentHTML('beforeend','<b>'+t+'</b><small>'+d+'</small>');chain.append(c);
  });
  // 长期
  root.querySelector('#lpLong').innerHTML=[['把岛建成自己喜欢的样子','09 建造'],['图鉴收集','13 图鉴'],['灯塔墙上的刻痕、残骸、日记揭开真相','12 剧情'],['宠物长大、性格越来越熟','03 宠物'],['外观收集','01 外观']].map(([a,b])=>'<div><b>'+a+'</b><small>'+b+'</small></div>').join('');
  // 资源流
  const ic=(k,t)=>{const u=src('item.'+k)||src(k);return '<span>'+(u?'<img src="'+u+'" alt="">':'')+(t||ITEMS[k]?.n||k)+'</span>'};
  root.querySelector('#lpFlow').innerHTML=
    '<div class="box"><h4>来源</h4><div class="lp-icons">'+['wood','stone','apple','coconut','flower','shell','fish','gem'].map(k=>ic(k)).join('')+ic('radish','田里的作物')+'</div></div><span class="arr">→</span>'+
    '<div class="box"><h4>加工</h4><div class="lp-icons">'+ic('hoe','工具')+ic('grilledfish','篝火料理')+'<span>木板 · 玻璃 · 鱼油（草案）</span></div></div><span class="arr">→</span>'+
    '<div class="box"><h4>去处</h4><div class="lp-icons">'+['建造','卖钱','送朋友'].map(t=>'<span>'+t+'</span>').join('')+['求救清单','建造升级','料理加成','宠物零食','小铺图纸'].map(t=>'<span style="border-style:dashed">'+t+'（草案）</span>').join('')+'</div></div>';
  // 待定问题
  root.querySelector('#lpQ').innerHTML=[
    ['以日常经营为主，还是剧情推进为主？','日常经营为主'],['要不要体力、饥饿？','不要，料理只给加成'],['工具会不会坏？','不会'],
    ['一天多长？','保持 24 分钟一天；庄稼、漂流物按现实时间刷新'],['每次上线多长？','不限制；保证 15–40 分钟能做完一圈，想多玩有事可做，不设每日上限'],
    ['每座岛有不同特产，让大家串门？','要，每座岛 1–2 种'],['贝壳币留不留？','留，主要买种子和图纸'],['求救清单一开局就给，还是玩着解锁？','先搭帐篷过第一晚，搜到无线电后出现'],
  ].map(([q,a],i)=>'<tr><td>'+(i+1)+'</td><td>'+q+'</td><td>'+a+'</td><td><span class="st" style="background:#e1f3ec;color:#087b64">已定</span></td></tr>').join('');
  const grow=root.querySelector('#lpGrow');
  [['① 主岛分区','tree.oak','倒树、落石、断桥挡路，用工具和木板清开'],['② 周边小岛','art.boat','矿石岛、椰子环礁、珊瑚礁、遗迹岛、沉船；船和雾决定能去多远'],['③ 朋友的群岛','art.mailbox','外圈小岛随机，特产不同，串门交换']].forEach(([t,art,d],k)=>{
    if(k)grow.insertAdjacentHTML('beforeend','<span class="arr">→</span>');
    const c=document.createElement('div');c.className='lp-c';c.style.maxWidth='220px';const u=icon(art);if(u)c.append(imgEl(u));c.insertAdjacentHTML('beforeend','<b>'+t+'</b><small>'+d+'</small>');grow.append(c);
  });
}

// ---------------------------------------------------------------- 合成设计（docs/合成系统.md）
function craftPage(root){
  // 模块的物品（草纤维、燧石……）登记得比素材库晚，素材库里没有，就直接用游戏的 icon() 画
  const ic=(k,t)=>{const u=src('item.'+k)||src(k)||(ITEMS[k]?itemIcon(k).toDataURL():'');return '<span>'+(u?'<img src="'+u+'" alt="">':'')+(t||ITEMS[k]?.n||k)+'</span>'};
  const plan=t=>'<span style="border-style:dashed">'+t+'（草案）</span>';
  const img=(id,i=0)=>{const u=src(id,i)||(id.startsWith('item.')&&ITEMS[id.slice(5)]?itemIcon(id.slice(5)).toDataURL():'');return u?'<img src="'+u+'" alt="">':'<i>？</i>'};
  root.insertAdjacentHTML('beforeend',`<p>草案，详见 <code>docs/合成系统.md</code>。<b>原材料先加工，再做成东西；在哪做决定能做什么，不靠等级解锁。</b></p>
  <section class="lp-sec"><h2>三层：原材料 → 加工材料 → 成品</h2><p>中间这层是现在缺的。盖小木屋要木板、不要原木，玩家就得先加工，循环变长、有过程感。</p><div class="lp-flow" id="cfFlow"></div></section>
  <section class="lp-sec"><h2>在哪做，决定能做什么</h2><p>工作站本身就是建筑：盖工作台 → 多一批配方 → 用产物盖更好的东西。虚线框是还没有的。</p><div class="cf-st" id="cfSt"></div></section>
  <section class="lp-sec"><h2>三个例子</h2><p>从采集到用掉，每一步在哪做。</p><div class="cf-ex" id="cfEx"></div></section>
  <section class="lp-sec"><h2>立刻做好，或者要等</h2><p>要等的放进去就能走开，按真实时间进行，下线也照样，接上「明天为什么还来」。</p><div class="lp-grid" id="cfWait"></div></section>
  <section class="lp-sec"><h2>配方一打开就全看得到</h2><p>站在工作站前，这里能做的全列出来；材料不够的显示灰色，写一句缺的东西去哪拿。只有少数要「做过某件事」才出现。不做：工具耐久、工具升级、合成等级。</p></section>
  <section class="lp-sec"><h2>分四步做</h2><p>每一步先在训练场做，确认后再进主线。</p><div class="lp-chain" id="cfSteps"></div></section>`);
  root.querySelector('#cfFlow').innerHTML=
    '<div class="box"><h4>原材料</h4><div class="lp-icons">'+['wood','stone','fiber','flint','apple','radish'].map(k=>ic(k)).join('')+plan('沙子')+'</div></div><span class="arr">→</span>'+
    '<div class="box"><h4>加工材料</h4><div class="lp-icons">'+ic('rope')+plan('木板')+plan('打火石')+plan('玻璃')+'</div></div><span class="arr">→</span>'+
    '<div class="box"><h4>成品</h4><div class="lp-icons">'+['hoe','can','shovel'].map(k=>ic(k)).join('')+'<span><img src="'+src('art.house')+'" alt="">小木屋</span>'+ic('veggiesoup')+plan('家具')+plan('灯塔部件')+'</div></div>';
  const ST=[
    ['随身手搓',img('item.fiber'),'一开始就有',['rope'],['打火石'],0],
    ['工作台','<i>⚒</i>','自己盖，便宜，是第一个目标',['hoe','can','shovel','sickle'],['木板','家具'],1],
    ['篝火',img('art.campfire'),'自己盖，用打火石 + 草纤维点着',['veggiesoup','jam','pie'],[],0],
    ['窑','<i>▲</i>','用加工材料盖，中期才有',[],['玻璃','砖'],1],
  ];
  root.querySelector('#cfSt').innerHTML=ST.map(([n,im,how,has,pl,isPlan])=>'<div'+(isPlan?' class="plan"':'')+'><h4>'+im+n+' <span class="cf-tag'+(isPlan?' plan':'')+'">'+(isPlan?'草案':'有一部分')+'</span></h4><div class="how">'+how+'</div><div class="lp-icons">'+has.map(k=>ic(k)).join('')+pl.map(plan).join('')+'</div></div>').join('');
  const EX=[
    [['砍树','item.wood','木材'],['工作台','','做成木板'],['建造','art.house','盖小木屋']],
    [['割草','item.fiber','草纤维'],['随身手搓','item.rope','搓成绳子'],['营地','art.tent','搭帐篷']],
    [['敲石头','item.flint','燧石'],['随身手搓','','做打火石'],['篝火','art.campfire','点着、做饭']],
  ];
  const ex=root.querySelector('#cfEx');
  for(const row of EX){
    const c=document.createElement('div');c.className='lp-chain';
    row.forEach(([t,art,d],k)=>{
      if(k)c.insertAdjacentHTML('beforeend','<span class="arr">→</span>');
      const b=document.createElement('div');b.className='lp-c';const u=art&&(src(art)||(art.startsWith('item.')&&ITEMS[art.slice(5)]?itemIcon(art.slice(5)).toDataURL():''));
      b.innerHTML=(u?'<img src="'+u+'" alt="">':'<img alt="" style="visibility:hidden">')+'<b>'+t+'</b><small>'+d+'</small>';c.append(b);
    });
    ex.append(c);
  }
  root.querySelector('#cfWait').innerHTML=
    '<div><b>立刻做好</b><div class="cf-bar"><b style="width:100%"></b></div><small>工具、木板、绳子：人站着做一个小动作就拿到，可以一次做 5 个。</small></div>'+
    '<div><b>要等一会儿</b><div class="cf-bar"><b style="width:40%"></b></div><small>烧玻璃、晒鱼干：放进去走开，过几分钟（真实时间）再来拿。</small></div>';
  const steps=root.querySelector('#cfSteps');
  [['① 统一配方表','手搓面板；搓绳子、打火石搬进来'],['② 工作台 + 木板','工具改到工作台做，小木屋改用木板'],['③ 篝火料理并进来','接上打火石点火'],['④ 要等的加工','窑、玻璃']].forEach(([t,d],k)=>{
    if(k)steps.insertAdjacentHTML('beforeend','<span class="arr">→</span>');
    steps.insertAdjacentHTML('beforeend','<div class="lp-c" style="max-width:170px"><b>'+t+'</b><small>'+d+'</small></div>');
  });
}

export function showDesign(host,page){
  style();
  const root=document.createElement('div');host.replaceChildren(root);host.scrollTop=0;
  root.innerHTML='<div class="bar"><h1>'+page+'</h1><small class="draft">玩法草案 · 非玩家存档</small></div>';
  if(page==='合成树')treePage(root);else if(page==='合成设计')craftPage(root);else loopPage(root);
}

// ---------------------------------------------------------------- 14 个核心系统（docs/核心玩法系统.md）
// 「现在游戏里有」照着代码写；规则、数值、解锁还没设计的一律标「待设计」，不在这里替设计拍板。

const itemRow=k=>({art:'item.'+k,name:ITEMS[k]?.n||k});
const costText=c=>Object.entries(c||{}).map(([k,n])=>(ITEMS[k]?.n||k)+' ×'+n).join('、');
const assetsOf=(...ids)=>ids.flat().filter(id=>byId.has(id));
const crops=Object.values(CROPS);
export const SYSTEMS=[
  {id:'01',cat:'角色与生活',name:'外观',scope:'角色编辑、发型、服装、饰品、染色',status:'已有基础',phase:'阶段 3 · 持续追加款式与染色',
    now:['第一次登录先捏人，之后随时「换外观」','发型、眉毛、衣服等部件，配色自由调','角色编辑器里能试穿看效果'],
    assets:()=>characters.filter(c=>c.id.startsWith('look.hs.')).slice(0,10).map(c=>c.id),
    ui:[['角色编辑器','characters','creator'],['外观图鉴','characters','gallery']],links:[['13','外观收集算进图鉴'],['14','别人能看到你的打扮']]},
  {id:'02',cat:'角色与生活',name:'烹饪',scope:'食材、菜谱、烹饪设备、料理、食物效果',status:'已有基础',phase:'阶段 1 · 基础循环',
    now:['在篝火边做饭，'+RECIPES.length+' 道料理','料理现在只能卖钱，吃了没有效果'],
    todo:['核心循环草案：料理吃了给短时加成（采集多掉、钓鱼更快、跑得快），不做饥饿'],
    assets:()=>assetsOf('art.campfire',RECIPES.map(r=>'item.'+r[0])),
    data:()=>[['料理','材料','售价'],...RECIPES.map(([k,c])=>[itemRow(k),costText(c),(ITEMS[k].p||'—')+' 币'])],
    links:[['04','食材来自采集'],['05','鱼'],['06','作物'],['13','料理图鉴']]},
  {id:'03',cat:'角色与生活',name:'宠物',scope:'驯养、成长、性格、陪伴、互动',status:'已有基础',phase:'阶段 3 · 成长、更多互动',
    now:[Object.keys(SPECIES).length+' 个物种、'+BREED_LIST.length+' 个品种','性格和情境台词','头饰 / 颈饰 / 背饰穿戴、宠物窝','跟着主人走，采集时有加成','联机时大家能看到彼此的宠物'],
    data:()=>[['品种','物种','稀有度','价格'],...BREED_LIST.map(b=>[{name:b.name},SPECIES[b.species].name,RARITY[b.rarity]||b.rarity,b.price+' 币'])],
    ui:[['宠物图鉴与预览','pets','all']],links:[['04','随行宠物的采集加成'],['02','以后：宠物零食']]},
  {id:'04',cat:'资源与生产',name:'采集',scope:'砍树、挖矿、拾取、赶海、捕虫',status:'已有基础',phase:'阶段 1 · 基础循环',
    now:['砍树、敲石头（带矿的石头出宝石）','摇苹果树、椰子树，摘野花，海边捡贝壳','铲子挖闪光点出化石'],todo:['赶海、捕虫还没有'],
    assets:()=>assetsOf('tree.oak','tree.apple','tree.palm','rock.rock','rock.ore','art.flower','art.shell','art.digSpot'),
    data:()=>[['来源','怎么采','得到'],...SOURCES.filter(s=>!['src.shop','src.sell','src.ruins'].includes(s[0])).map(([,n,art,how,g])=>[{art,name:n},how,Object.keys(g).map(k=>ITEMS[k].n).join('、')])],
    links:[['08','材料拿去做工具、加工'],['09','建材'],['10','天气、昼夜决定什么时候刷新（待设计）']]},
  {id:'05',cat:'资源与生产',name:'钓鱼',scope:'鱼种、鱼饵、钓具、鱼群、稀有鱼',status:'未开始',phase:'待定 · 旧的钓鱼玩法已删除',
    now:['旧的钓鱼玩法已删除（抛竿、等鱼咬钩、收线、鱼竿都没有了）','小鱼、大鱼、烤鱼这几样物品还留着，现在暂时拿不到'],todo:['要不要重做、怎么做还没定'],
    assets:()=>assetsOf('item.fish','item.bigfish','art.lily'),
    data:()=>[['鱼','售价'],...['fish','bigfish'].map(k=>[itemRow(k),ITEMS[k].p+' 币'])],
    links:[['02','烤鱼'],['12','灯塔灯油（草案：鱼油）'],['13','鱼类图鉴']]},
  {id:'06',cat:'资源与生产',name:'农业',scope:'种植、果树、施肥、灌溉、杂交',status:'已有基础',phase:'阶段 1 · 基础循环',
    now:['锄头开地、播种、浇水、镰刀收获',crops.length+' 种作物，按真实时间长','洒水器自动浇周围 8 格，下雨也会浇（没人在线也照样）','杂货铺买果树苗，几分钟长成果树'],todo:['施肥、杂交还没有'],
    assets:()=>assetsOf(crops.map(c=>'crop.'+c.item),'art.soilTile','art.sprinkler','art.scarecrow'),
    data:()=>[['作物','种子价格','成熟','售价'],...crops.map(c=>{const b=BUY.find(x=>x[0]===c.seed);return [{art:'crop.'+c.item,name:c.n},b?b[2]+' 币 / '+b[1]+' 颗':'—',Math.round(c.grow/60*10)/10+' 分钟（一直浇着水约 '+Math.round(c.grow/120*10)/10+' 分钟）',ITEMS[c.item].p+' 币']})],
    links:[['02','作物做料理'],['10','下雨浇地'],['13','作物图鉴']]},
  {id:'07',cat:'资源与生产',name:'畜牧',scope:'饲养、繁殖、动物产物、牧场',status:'未开始',phase:'阶段 3',now:[],links:[['09','牧场设施由建造放置'],['03','和宠物分开：宠物管陪伴，畜牧管牧场']]},
  {id:'08',cat:'制作与建设',name:'制作',scope:'工具、装备、配方、材料加工',status:'已有基础',phase:'阶段 1 · 基础循环',
    now:['按 K 用木材和石头做 '+TOOL_RECIPES.length+' 种工具','工具不会坏，弄丢了能再做'],todo:['材料加工层（木板、绳子、玻璃、鱼油……）还没有，设计见「合成设计」页和 docs/合成系统.md'],
    assets:()=>assetsOf(TOOL_RECIPES.map(r=>'item.'+r[0])),
    data:()=>[['工具','材料','用途'],...TOOL_RECIPES.map(([k,c,why])=>[itemRow(k),costText(c),why])],
    ui:[['合成设计','design','craft'],['合成树','design','tree']],links:[['04','材料'],['09','建材'],['12','求救零件（草案）']]},
  {id:'09',cat:'制作与建设',name:'建造',scope:'房屋、家具、装修、道路、围栏',status:'已有基础',phase:'阶段 1–2',
    now:[Object.values(DEFS).filter(d=>d.cost).length+' 种可建造的东西，可以拆除','栅栏自动连成一排，路灯和小木屋夜里亮灯'],todo:['家具、装修、房屋升级还没有'],
    assets:()=>assetsOf(Object.keys(DEFS).filter(k=>DEFS[k].cost).map(k=>'art.'+k)),
    data:()=>[['建筑','造价','说明'],...Object.entries(DEFS).filter(([,d])=>d.cost).map(([k,d])=>[{art:'art.'+k,name:d.n},costText(d.cost),d.d||''])],
    ui:[['建造面板','ui','build']],links:[['04','建材'],['07','牧场设施'],['12','风车、灯塔是求救的一部分']]},
  {id:'10',cat:'世界与冒险',name:'环境',scope:'昼夜、天气、季节、潮汐、自然事件',status:'已有基础',phase:'阶段 3',
    now:['昼夜：现实 1 秒 = 游戏 1 分钟，一天 24 分钟','下雨：全岛一致，会自动浇地','夜里路灯、窗户亮灯，萤火虫'],todo:['季节、潮汐、自然事件还没有'],
    assets:()=>assetsOf('art.lamp'),links:[['06','下雨浇地'],['04','刷新时间（待设计）'],['12','暴雨夜、海雾']]},
  {id:'11',cat:'世界与冒险',name:'探索',scope:'航海、沉船、洞穴、遗迹、隐藏区域',status:'已有基础',phase:'阶段 2 · 沉船报务室、遗迹透镜',
    now:['码头坐小船去遗迹岛','遗迹岛有宝箱、古董、石像'],todo:['沉船、洞穴、隐藏区域还没有'],
    assets:()=>assetsOf('art.boat','art.pillar','art.statue','art.chest','item.relic'),links:[['12','真空管、透镜、石碑'],['13','宝物图鉴']]},
  {id:'12',cat:'世界与冒险',name:'剧情',scope:'求救、循环、世界秘密、隐藏剧情',status:'草案',phase:'阶段 2 · 剧情主干',
    now:['开场动画（海鸥号沉没）已经做好','求救三条件、救援船、循环都还是设计稿'],
    assets:()=>assetsOf('art.lighthouse','art.statue','art.windmill'),
    ui:[['主线总览','story','overview'],['开场剧情','story','intro'],['求救进度','story','rescue']],links:[['09','风车、灯塔'],['11','沉船、遗迹'],['05','灯油'],['08','求救零件']]},
  {id:'13',cat:'收集与社交',name:'图鉴',scope:'物品、鱼类、昆虫、动物、料理、收集进度',status:'已有基础',phase:'阶段 1 · 基础循环',
    now:['作物、采集、钓鱼、宝物、料理五类','没发现的物品显示获取提示'],todo:['昆虫、动物、外观收集还没有'],
    assets:()=>assetsOf('item.gem','item.fossil','item.relic'),links:[['04',''],['05',''],['06',''],['02','']]},
  {id:'14',cat:'收集与社交',name:'社交',scope:'聊天、赠送、表情、合作、多人互动',status:'已有基础',phase:'阶段 3',
    now:['聊天（气泡显示在头顶）','寄信可以附礼物','留言牌','邀请好友上岛、口令、邀请链接','昵称'],todo:['表情、合作玩法还没有'],
    assets:()=>assetsOf('art.mailbox','art.sign','art.board'),ui:[['小岛设置（邀请好友）','ui','settings']],links:[['12','求救进度全岛共享'],['03','能看到彼此的宠物']]},
];
const STATUS_CLS={'已有基础':'ok','草案':'plan','未开始':'none'};
const SECTIONS=['玩法设计','解锁进度','数据配置','关联素材','界面预览','玩法模拟','系统关联'];

const SYS_CSS=`
.sy-cat{margin:18px 0 8px;font-size:14px;color:#687d79}
.sy-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px}
.sy-card{display:flex;gap:10px;align-items:center;background:#fff;border:1px solid #dee6e3;border-radius:12px;padding:10px 12px;color:inherit;text-decoration:none}
.sy-card:hover{border-color:#63a991}
.sy-card .no{font:700 18px/1 ui-monospace,monospace;color:#9db3ae;width:28px}
.sy-card b{display:block}.sy-card small{color:#687d79;font-size:12px}
.sy-card .ims{margin-left:auto;display:flex;gap:2px}.sy-card .ims img{width:24px;height:24px;object-fit:contain;image-rendering:pixelated}
.sy-st{display:inline-block;font-size:11px;border-radius:8px;padding:0 7px;margin-left:6px;vertical-align:2px;font-weight:600}
.sy-st.ok{background:#e1f3ec;color:#087b64}.sy-st.plan{background:#fff1dc;color:#9a6512}.sy-st.none{background:#eef1f0;color:#7b8c88}
.sy-head{display:flex;align-items:center;gap:12px;margin:4px 0 14px;flex-wrap:wrap}
.sy-head .no{font:700 30px/1 ui-monospace,monospace;color:#9db3ae}
.sy-head p{margin:2px 0 0;color:#687d79}
.sy-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
.sy-sec{background:#fff;border:1px solid #dee6e3;border-radius:14px;padding:14px 16px}
.sy-sec.wide{grid-column:1/-1}
.sy-sec h2{margin:0 0 8px;font-size:15px;display:flex;align-items:center;gap:8px}
.sy-sec h2 i{font-style:normal;font-size:11px;color:#93a6a2;font-weight:400}
.sy-sec ul{margin:4px 0;padding-left:18px;line-height:1.8}
.sy-sec .todo{color:#9a6512}
.sy-sec .tbd{color:#93a6a2;font-size:13px}
.sy-tab{width:100%;border-collapse:collapse;font-size:13px}
.sy-tab th,.sy-tab td{text-align:left;padding:5px 8px;border-bottom:1px solid #edf2f0;vertical-align:middle}
.sy-tab th{color:#687d79;font-weight:600}
.sy-tab td img{width:24px;height:24px;object-fit:contain;image-rendering:pixelated;vertical-align:middle;margin-right:6px}
.sy-assets{display:flex;flex-wrap:wrap;gap:8px}
.sy-assets figure{margin:0;width:84px;text-align:center;font-size:11px;color:#687d79}
.sy-assets figure div{height:64px;display:grid;place-items:center;background:linear-gradient(#eaf4f1,#dfeee9);border-radius:8px;margin-bottom:3px}
.sy-assets img{max-width:76px;max-height:58px;object-fit:contain;image-rendering:pixelated}
.sy-links{display:flex;flex-wrap:wrap;gap:6px}
.sy-links a{border:1px solid #dee6e3;border-radius:9px;padding:4px 9px;font-size:13px;color:#233b39;text-decoration:none;background:#f8fbfa}
.sy-links a:hover{border-color:#63a991}
.sy-links a small{color:#687d79}
@media(max-width:900px){.sy-grid{grid-template-columns:1fr}}
`;
let sysStyled=false;
function sysStyle(){if(sysStyled)return;sysStyled=true;const s=document.createElement('style');s.textContent=SYS_CSS;document.head.append(s)}
const studioLink=(view,category)=>'/studio?'+new URLSearchParams({view,category});
const sysById=id=>SYSTEMS.find(s=>s.id===id);
// 卡片上用的小图：系统自己的前三个素材
const anyAsset=id=>byId.get(id)||characters.find(c=>c.id===id);
const thumbs=s=>(s.assets?s.assets():[]).slice(0,3).map(id=>{const a=anyAsset(id);return a&&(a.thumbnail||a.images[0]).toDataURL()}).filter(Boolean);

function overviewPage(root){
  root.insertAdjacentHTML('beforeend','<p>2026-12-17 确认的 5 大分类、14 个核心系统（<code>docs/核心玩法系统.md</code>）。每个系统一页，按同样 7 个栏目写：'+SECTIONS.join('、')+'。</p>');
  for(const cat of [...new Set(SYSTEMS.map(s=>s.cat))]){
    root.insertAdjacentHTML('beforeend','<h3 class="sy-cat">'+cat+'</h3>');
    const g=document.createElement('div');g.className='sy-cards';
    for(const s of SYSTEMS.filter(s=>s.cat===cat)){
      const a=document.createElement('a');a.className='sy-card';a.href=studioLink('design','sys'+s.id);a.dataset.nav='sys'+s.id;
      a.innerHTML='<span class="no">'+s.id+'</span><span><b>'+s.name+'<span class="sy-st '+STATUS_CLS[s.status]+'">'+s.status+'</span></b><small>'+s.scope+'</small></span>';
      const ims=document.createElement('span');ims.className='ims';for(const u of thumbs(s))ims.append(imgEl(u));a.append(ims);g.append(a);
    }
    root.append(g);
  }
}

function systemPage(root,s){
  root.insertAdjacentHTML('beforeend','<div class="sy-head"><span class="no">'+s.id+'</span><div><h2 style="margin:0">'+s.name+'<span class="sy-st '+STATUS_CLS[s.status]+'">'+s.status+'</span></h2><p>'+s.cat+' · '+s.scope+'</p></div></div><div class="sy-grid"></div>');
  const grid=root.querySelector('.sy-grid');
  const sec=(title,note,wide)=>{const d=document.createElement('section');d.className='sy-sec'+(wide?' wide':'');d.innerHTML='<h2>'+title+(note?'<i>'+note+'</i>':'')+'</h2>';grid.append(d);return d};
  const tbd=t=>'<p class="tbd">'+(t||'待设计')+'</p>';
  // 1 玩法设计
  const d1=sec('玩法设计','玩家目标、操作流程、规则和反馈');
  d1.insertAdjacentHTML('beforeend',(s.now.length?'<b style="font-size:13px">现在游戏里有</b><ul>'+s.now.map(x=>'<li>'+x+'</li>').join('')+'</ul>':'<p class="tbd">游戏里还没有。</p>')+
    (s.todo?'<b style="font-size:13px">还没有 / 草案</b><ul class="todo">'+s.todo.map(x=>'<li>'+x+'</li>').join('')+'</ul>':'')+tbd('完整规则待设计。'));
  // 2 解锁进度
  sec('解锁进度','前置条件、发展阶段、解锁内容').insertAdjacentHTML('beforeend','<p style="margin:0">路线图：<b>'+s.phase+'</b></p>'+tbd('解锁条件等核心循环拍板、合成树分层后再定。'));
  // 3 数据配置
  const d3=sec('数据配置','直接读游戏代码，改了配置这里跟着变',true);
  const rows=s.data?s.data():null;
  if(rows){
    const t=document.createElement('table');t.className='sy-tab';
    t.innerHTML='<thead><tr>'+rows[0].map(h=>'<th>'+h+'</th>').join('')+'</tr></thead>';
    const tb=document.createElement('tbody');
    for(const r of rows.slice(1)){const tr=document.createElement('tr');for(const c of r){const td=document.createElement('td');if(c&&typeof c==='object'){const u=c.art&&src(c.art);if(u)td.append(imgEl(u));td.append(c.name)}else td.textContent=c;tr.append(td)}tb.append(tr)}
    t.append(tb);d3.append(t);
  }else d3.insertAdjacentHTML('beforeend',tbd('还没有配置数据。'));
  // 4 关联素材
  const d4=sec('关联素材','物品、角色动作、动画、音效',true);
  const ids=s.assets?s.assets():[];
  if(ids.length){const w=document.createElement('div');w.className='sy-assets';for(const id of ids){const a=anyAsset(id);if(!a)continue;const f=document.createElement('figure');const c=a.thumbnail||a.images[0],k=Math.max(1,Math.min(4,Math.floor(56/Math.max(c.width,c.height))));const box=document.createElement('div');box.append(imgEl(c.toDataURL(),c.height*k));f.append(box,a.name);w.append(f)}d4.append(w)}
  else d4.insertAdjacentHTML('beforeend',s.id==='03'?'<p class="tbd">宠物素材在「宠物」分类里看。</p>':tbd('还没有素材。'));
  // 5 界面预览
  const d5=sec('界面预览','实际界面及不同交互状态');
  if(s.ui){const l=document.createElement('div');l.className='sy-links';for(const [t,v,c] of s.ui){const a=document.createElement('a');a.href=studioLink(v,c);a.textContent=t+' →';l.append(a)}d5.append(l)}
  else d5.insertAdjacentHTML('beforeend',tbd('还没有专门的界面。'));
  // 6 玩法模拟
  const d6=sec('玩法模拟','训练场：独立体验核心流程，不改动正式存档');
  const scenes=[...SCENES.values()].filter(x=>x.systems.includes(s.id)),extra=s.id==='03'?[['宠物预览（走动、穿戴、台词）',studioLink('pets','all')]]:s.id==='12'?[['求救进度模拟',studioLink('story','rescue')]]:[];
  if(scenes.length||extra.length){const l=document.createElement('div');l.className='sy-links';
    for(const x of scenes){const a=document.createElement('a');a.href=studioLink('design','sandbox')+'&scene='+encodeURIComponent(x.id);a.dataset.nav='sandbox';a.dataset.scene=x.id;a.textContent='🧪 训练场 · '+x.name+' →';l.append(a)}
    for(const [t,u] of extra){const a=document.createElement('a');a.href=u;a.textContent=t+' →';l.append(a)}d6.append(l)}
  else d6.insertAdjacentHTML('beforeend',tbd('还没有训练场场景。'));
  // 7 系统关联
  const d7=sec('系统关联','依赖的系统、提供的资源、触发的变化',true);
  const l=document.createElement('div');l.className='sy-links';
  for(const [id,why] of s.links){const o=sysById(id),a=document.createElement('a');a.href=studioLink('design','sys'+id);a.dataset.nav='sys'+id;a.innerHTML=id+' '+o.name+(why?' <small>· '+why+'</small>':'');l.append(a)}
  d7.append(l);
}
export function showSystem(host,page){
  style();sysStyle();
  const root=document.createElement('div');host.replaceChildren(root);host.scrollTop=0;
  const s=SYSTEMS.find(x=>x.id+' '+x.name===page);
  root.innerHTML='<div class="bar"><h1>'+(s?s.name:page)+'</h1><small class="draft">玩法草案 · 非玩家存档</small></div>';
  if(s)systemPage(root,s);else overviewPage(root);
  // 站内链接走 Studio 自己的导航，不整页刷新
  root.addEventListener('click',e=>{
    const a=e.target.closest('a[data-nav]');if(!a||e.ctrlKey||e.metaKey||e.shiftKey||e.button!==0)return;
    e.preventDefault();history.pushState(null,'',a.href);dispatchEvent(new PopStateEvent('popstate'));   // 记进浏览历史，Studio 按 URL 重新打开（场景 id 也在 URL 里）
  });
  if(s){   // 系统页顶上放一个返回「全部系统」
    const back=document.createElement('a');back.href=studioLink('design','systems');back.dataset.nav='systems';back.textContent='← 全部系统';back.style.cssText='font-size:13px;color:#087b64';
    root.querySelector('.bar').after(back);
  }
}

// ---------------------------------------------------------------- 训练场
const SB_CSS=`
.sb-wrap{display:grid;grid-template-columns:240px minmax(0,1fr);gap:14px;align-items:start}
.sb-list{display:flex;flex-direction:column;gap:6px}
.sb-list h3{margin:8px 0 2px;font-size:12px;color:#687d79}
.sb-list a{display:block;background:#fff;border:1.5px solid #dee6e3;border-radius:10px;padding:7px 10px;color:#233b39;text-decoration:none}
.sb-list a.on{border-color:#087b64;box-shadow:0 0 0 3px #087b6422}
.sb-list a small{display:block;color:#687d79;font-size:12px}
.sb-frame{position:relative;height:min(72vh,720px);border-radius:14px;overflow:hidden;border:1px solid #dee6e3;background:#143d3d}
.sb-frame iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
.sb-bar{display:flex;gap:10px;align-items:center;margin:0 0 8px;color:#687d79;font-size:13px}
.sb-bar a{margin-left:auto}
.sb-feat{width:100%;border-collapse:collapse;font-size:13px;margin-top:6px}
.sb-feat th,.sb-feat td{text-align:left;padding:6px 8px;border-bottom:1px solid #edf2f0}
.sb-feat th{color:#687d79;font-weight:600}
@media(max-width:900px){.sb-wrap{grid-template-columns:1fr}}
`;
let sbStyled=false;
export function showSandbox(host,sceneId){
  style();sysStyle();if(!sbStyled){sbStyled=true;const st=document.createElement('style');st.textContent=SB_CSS;document.head.append(st)}
  const root=document.createElement('div');host.replaceChildren(root);host.scrollTop=0;
  const scene=SCENES.get(sceneId)||SCENES.get('wreck.beach');
  root.innerHTML='<div class="bar"><h1>训练场</h1><small class="draft">只在内存里 · 不连服务器 · 不写数据库</small></div>'+
    '<p>每个功能先在这里做、在这里玩，合格了再把功能开关拨到「主线」。场景由各模块自己的 <code>sandbox.js</code> 登记；左上角的调试面板可以给物品、调时间、让作物立刻成熟，还能看到模块之间发出的事件。</p>'+
    '<div class="sb-wrap"><div class="sb-list"></div><div><div class="sb-bar"><b></b><a target="_blank" rel="noopener">新窗口打开 ↗</a></div><div class="sb-frame"></div></div></div>'+
    '<section class="sy-sec" style="margin-top:16px"><h2>功能模块<i>核心接口版本 '+CORE_API+'</i></h2><table class="sb-feat"><thead><tr><th>模块</th><th>状态</th><th>版本</th><th>系统</th><th>说明</th></tr></thead><tbody></tbody></table></section>';
  const list=root.querySelector('.sb-list'),url=id=>'/studio/sandbox?scene='+encodeURIComponent(id);
  const byFeat=new Map();for(const s of SCENES.values()){if(!byFeat.has(s.feature))byFeat.set(s.feature,[]);byFeat.get(s.feature).push(s)}
  for(const [f,arr] of byFeat){
    list.insertAdjacentHTML('beforeend','<h3>'+(FEATURES.get(f)?.name||f)+'</h3>');
    for(const s of arr){const a=document.createElement('a');a.href=studioLink('design','sandbox')+'&scene='+encodeURIComponent(s.id);a.dataset.nav='sandbox';a.className=s===scene?'on':'';a.innerHTML=s.name+'<small>'+s.desc+'</small>';list.append(a)}
  }
  root.querySelector('.sb-bar b').textContent=scene?scene.name+'（'+scene.id+'）':'还没有场景';
  root.querySelector('.sb-bar a').href=scene?url(scene.id):'#';
  if(scene){const f=document.createElement('iframe');f.title='训练场 · '+scene.name;f.src=url(scene.id);root.querySelector('.sb-frame').append(f)}
  const ST={main:'主线',sandbox:'只在训练场',off:'关闭'};
  root.querySelector('.sb-feat tbody').innerHTML=[...FEATURES.values()].map(m=>'<tr><td><b>'+m.name+'</b> <code>'+m.id+'</code></td><td>'+ST[m.status]+'</td><td>'+m.version+'</td><td>'+m.systems.join('、')+'</td><td>'+(m.desc||'')+'</td></tr>').join('');
  root.addEventListener('click',e=>{const a=e.target.closest('a[data-nav]');if(!a||e.ctrlKey||e.metaKey||e.shiftKey||e.button!==0)return;e.preventDefault();history.pushState(null,'',a.href);dispatchEvent(new PopStateEvent('popstate'))});
}
