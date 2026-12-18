// Studio「玩法」：核心循环图、合成树。
// 合成树直接读游戏代码里的配方（ITEMS / TOOL_RECIPES / RECIPES / BUY / DEFS），改了配方这里自动跟着变；
// 「草案」节点来自 docs/核心循环.md 和 src/游玩设计.md，还没做进游戏，用虚线标出来。
import {assets} from './studio-assets.js';
import {ITEMS} from '/js/ui.js';
import {TOOL_RECIPES,RECIPES,BUY} from '/js/actions.js';
import {DEFS} from '/js/world.js';
import {CROPS} from '/js/art.js';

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
  ['src.fish','钓鱼','tool.rod','池塘、海边；出海更容易钓到大鱼',{fish:1,bigfish:1}],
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
  <section class="lp-sec"><h2>需要拍板的问题</h2><table class="lp-q"><thead><tr><th>#</th><th>问题</th><th>草案建议</th><th>状态</th></tr></thead><tbody id="lpQ"></tbody></table></section>`);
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
    ['一天多长？','保持 24 分钟一天；庄稼、漂流物按现实时间刷新'],['每次上线多长？','15–40 分钟做完一圈'],
    ['每座岛有不同特产，让大家串门？','要，每座岛 1–2 种'],['贝壳币留不留？','留，主要买种子和图纸'],['求救清单一开局就给，还是玩着解锁？','先修帐篷过第一晚，搜到无线电后出现'],
  ].map(([q,a],i)=>'<tr><td>'+(i+1)+'</td><td>'+q+'</td><td>'+a+'</td><td><span class="st">待定</span></td></tr>').join('');
}

export function showDesign(host,page){
  style();
  const root=document.createElement('div');host.replaceChildren(root);host.scrollTop=0;
  root.innerHTML='<div class="bar"><h1>'+page+'</h1><small class="draft">玩法草案 · 非玩家存档</small></div>';
  if(page==='合成树')treePage(root);else loopPage(root);
}
