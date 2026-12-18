import { UI, ITEMS } from '/js/ui.js';
import { creatorView } from '/js/creator.js';
import { DEFS } from '/js/world.js';
import { icon } from '/js/art.js';
import '/js/ui-select.js';

// Only mount UI components. No game loop, network session or persistent inventory.
const ui = new UI();
const inv={coin:320,axe:1,pick:1,hoe:1,can:1,wood:28,stone:14,apple:5,shell:3,berry:1};
for(const k in inv) ui.icons[k]=icon(k).toDataURL();
const mode=new URLSearchParams(location.search).get('view');
const OUTSIDE={login:1,register:1,islands:1,settings:1,nick:1,password:1};
const ready=()=>requestAnimationFrame(()=>requestAnimationFrame(()=>parent.postMessage({studioReady:true},location.origin)));   // 画好了，告诉 Studio 可以换上来
const HUD=!OUTSIDE[mode]&&mode!=='creator'&&mode!=='build';
if(!OUTSIDE[mode]){
  document.querySelector('#loading').style.transition='none';   // 预览里开场画面直接消失，不要淡出
  if(!HUD){
    // 弹窗类预览：物品栏 + 假地面就够了
    ui.hud(inv,'axe');
    ui.loaded();
    document.querySelector('#stage').style.background='linear-gradient(140deg,#85b66d,#b5d97f 61%,#f6dc98 62% 70%,#65c6d3 71%)';
  }
}
if(OUTSIDE[mode]){
  // 游戏外界面：真的跑 joinIsland，但 /api 用示例数据回答，账号凭据只放在内存里，不碰真实登录
  const { joinIsland } = await import('/js/net.js');
  const { startBackground } = await import('/js/startbg.js');
  const { randomLook } = await import('/js/creator.js');
  const memCred={}, get=Storage.prototype.getItem, set=Storage.prototype.setItem;
  Storage.prototype.getItem=function(k){return k==='our-island-net'?memCred[k]??null:get.call(this,k)};
  Storage.prototype.setItem=function(k,v){if(k==='our-island-net')memCred[k]=v;else set.call(this,k,v)};
  if(mode!=='login'&&mode!=='register')memCred['our-island-net']=JSON.stringify({token:'preview',name:'Ouse'});
  const me={name:'Ouse',nick:'小欧',look:randomLook(),home:'a1b2c3'};
  const isl=(o)=>Object.assign({kind:'home',mine:false,online:[],onlineNick:[],max:8,access:'members',paused:false,lastSeen:Date.now()-3600e3},o);
  const islands=[
    isl({id:'a1b2c3',name:'小欧的小岛',mine:true,owner:'小欧',pass:'',members:['阿青','Momo'],ownerMax:8,lastSeen:Date.now()-120e3}),
    isl({id:'d4e5f6',name:'阿青的小岛',owner:'阿青',online:['aqing'],onlineNick:['阿青']}),
    isl({id:'p1',name:'大家的岛',kind:'public',access:'open',online:['momo','kk'],onlineNick:['Momo','KK'],max:16}),
    isl({id:'p2',name:'夜钓俱乐部',kind:'public',access:'pass',need:'need_pass',lastSeen:0}),
  ];
  const answers={'/api/info':{register:'open',homes:true,maxPlayers:8},'/api/me':{me},'/api/islands':{islands,me}};
  const realFetch=fetch;
  window.fetch=async(u,o)=>{
    const p=String(u);
    if(!p.startsWith('/api'))return realFetch(u,o);
    const body=answers[p]||{ok:true,me,island:islands[0],token:'preview'};
    if(o?.method==='POST'&&p!=='/api/my-island')ui.toast('预览 · 不会真的保存');
    return new Response(JSON.stringify(body),{status:200,headers:{'Content-Type':'application/json'}});
  };
  startBackground(document.querySelector('#loading'));
  joinIsland(ui);
  const click=async(sel,tries=40)=>{for(let i=0;i<tries;i++){const b=[...document.querySelectorAll('#join button')].find(x=>x.textContent.trim()===sel);if(b){b.click();return}await new Promise(r=>setTimeout(r,50))}};
  const target={register:'没有账号？注册',settings:'设置',nick:'改昵称',password:'改密码'}[mode];
  if(target)await click(target);
  // 等面板里真的有内容（岛屿列表要等示例数据回来）再报「画好了」
  for(let i=0;i<40&&!document.querySelector(mode==='islands'?'#join .jl-row':'#join .jb input');i++)await new Promise(r=>setTimeout(r,50));
  ready();
}else if(mode==='creator'){
  ui.openModal('角色编辑器',creatorView({},undefined,{filterable:true}),[{label:'结束试穿',pri:true,fn:()=>ui.closeModal()}]);
}else if(mode==='build'){
  ui.openBuild(Object.entries(DEFS).filter(([,d])=>d.cost),
    cost=>Object.entries(cost).every(([k,n])=>(inv[k]||0)>=n),
    cost=>Object.entries(cost).map(([k,n])=>ITEMS[k].n+' × '+n).join(' · '),
    k=>ui.toast('预览选择 · '+DEFS[k].n),()=>ui.toast('预览 · 拆除模式'));
}else{
  // 游戏主界面：跑一局真的游戏（只在内存里，和训练场一样），菜单、设置、小地图、物品栏都是真的
  const mem=new Map(),keep=k=>k==='island-settings',get=Storage.prototype.getItem,set=Storage.prototype.setItem;
  Storage.prototype.getItem=function(k){return keep(k)?get.call(this,k):mem.get(k)??null};
  Storage.prototype.setItem=function(k,v){if(keep(k))set.call(this,k,v);else mem.set(k,String(v))};
  const [{World},{Game},{setMode,installFeatures}]=await Promise.all([import('/js/world.js'),import('/js/game.js'),import('/js/core/features.js'),import('/js/features/index.js')]);
  setMode('sandbox');
  const world=new World(20261217);
  await world.paint();
  const game=new Game({world,ui,save:{inv:{...inv},clock:420,tiles:{},structs:[],chests:[]},look:null,canvas:document.getElementById('cv')});
  installFeatures(game);
  ui.loaded();
  game.start();
}
if(!OUTSIDE[mode])ready();
