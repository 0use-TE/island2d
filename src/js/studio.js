import {assets,characters,canvas} from './studio-assets.js';
const $=id=>document.getElementById(id);
const aside=document.querySelector('aside');
const paths={
  全部素材:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  自然:'M12 2 5 11h3l-5 6h18l-5-6h3z M12 17v5',
  作物:'M12 21v-8Q2 14 3 5q9 0 9 8Q12 3 21 3q0 10-9 10M6 21h12',
  建筑:'M2 11 12 3l10 8 M5 10v11h5v-7h4v7h5V10',
  工具:'M4 21l11-11 M7 6l4-4 10 10-4 4z',
  物品:'M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5 M12 12v10 M8 4l9 5'
};
const colors=['#e0f1e7','#f6eada','#e1ecf7','#ece7f7','#f6e4df','#e4efe1'];
let group='全部素材',type='',list=[],current=assets[0],view=0,frame=0,playing=false;
const collection=()=>group==='外观图鉴'?characters:assets.filter(a=>group==='全部素材'||a.group===group);
const button=(label,click,cls='')=>{
  const b=document.createElement('button');b.textContent=label;b.onclick=click;b.className=cls;return b;
};
let toastTimer;
function toast(message){
  $('toast').textContent=message;$('toast').hidden=false;
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,3500);
}
function copy(im){
  const c=canvas(im.width,im.height);c.getContext('2d').drawImage(im,0,0);return c;
}
// A fixed pixel-art backdrop keeps different sprite silhouettes comparable.
function landscape(){
  const g=$('scene').getContext('2d');
  const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
  rect(0,0,144,104,'#9cdbef');rect(0,25,144,35,'#b9e9f2');
  for(const [x,y] of [[7,17],[99,28],[116,9],[-10,34]]){
    rect(x,y,32,4,'#f8ffff');rect(x+5,y-4,19,4,'#f8ffff');rect(x+10,y-7,9,4,'#f8ffff');
  }
  for(let i=0;i<144;i+=3){
    const h=Math.round(8+4*Math.sin(i/6)+3*Math.cos(i/13));
    rect(i,55-h,3,h,'#68b7b1');
  }
  rect(0,54,144,28,'#50bace');rect(0,55,144,2,'#9ce2e7');
  for(let i=0;i<32;i++)rect(i*47%144,58+i*7%18,2+i%7,1,'#a9eaf0');
  rect(0,76,144,28,'#f9e3aa');rect(0,75,144,2,'#fff7dc');
  for(let i=0;i<144;i+=3){
    const y=81+Math.round(Math.cos(i/11)*2);
    rect(i,y,3,26,'#a9d77b');rect(i,y,3,2,'#d2ea8d');
  }
  for(let i=0;i<68;i++)rect(i*59%144,85+i*11%19,2+i%3,1,i%2?'#85be6d':'#d0e891');
  const palm=assets.find(a=>a.id==='tree.palm').images[0];
  g.drawImage(palm,-27,23);g.drawImage(palm,116,25);
  const flower=assets.find(a=>a.id==='art.flower').images;
  g.drawImage(flower[0],19,82);g.drawImage(flower[2],110,86);
  const logo=$('logo').getContext('2d');logo.imageSmoothingEnabled=false;
  logo.fillStyle='#58b9ad';logo.fillRect(1,33,36,4);logo.fillStyle='#ecbb65';logo.fillRect(5,30,28,5);logo.drawImage(palm,4,0,30,34);
}
function render(){
  const gallery=group==='外观图鉴';
  document.querySelector('#library h1').textContent=gallery?'外观图鉴':'素材库';
  aside.querySelector('h3').textContent=gallery?'角色详情':'素材详情';
  if(!gallery)$('categories').replaceChildren();
  if(!gallery)for(const [key,path] of Object.entries(paths)){
    const b=navLink('素材',key,group===key);
    b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="'+path+'"/></svg>'+key+'<span>'+assets.filter(a=>key==='全部素材'||a.group===key).length+'</span>';
    $('categories').append(b);
  }
  const base=collection();
  const q=$('search').value.toLowerCase().trim();
  const matches=base.filter(a=>[a.id,a.name,a.type].some(t=>t.toLowerCase().includes(q)));
  list=matches.filter(a=>!type||type===a.type);
  $('filters').replaceChildren();
  $('filters').hidden=gallery;
  const tabs=$('appearanceTypes');
  tabs.hidden=!gallery;
  tabs.replaceChildren();
  const types=['',...new Set(base.map(a=>a.type))];
  function selectType(value){
    if(value===type)return;
    type=value;current=undefined;
    render();saveLibrary(false);
  }
  if(gallery){
    for(const label of types){
      const tab=button(label||'全部',()=>selectType(label));
      tab.setAttribute('aria-pressed',String(type===label));
      const count=document.createElement('small');
      count.textContent=label?matches.filter(a=>a.type===label).length:matches.length;
      tab.append(count);tabs.append(tab);
    }
  }else{
    const select=document.createElement('select');select.id='type';
    select.ariaLabel='素材类型';
    for(const label of types)select.add(new Option(label||'全部类型',label));
    select.value=type;select.onchange=()=>selectType(select.value);$('filters').append(select);
  }
  $('total').textContent=list.length+' 项';
  $('grid').replaceChildren();
  list.forEach((a,i)=>{
    const b=button('',()=>{
      choose(a);
      saveLibrary(true);
      if(matchMedia('(max-width:900px)').matches){aside.classList.add('open');aside.scrollTop=0}
    });
    const c=copy(a.thumbnail||a.images[0]);
    c.style.height=c.height*Math.max(1,Math.floor(Math.min(106/c.height,123/c.width)))+'px';
    b.innerHTML='<div class="thumb"></div><div class="caption"><b>'+a.name+'</b><small>'+a.type+(a.character?'':' · '+c.width+' × '+c.height)+'</small></div>';
    b.style.setProperty('--bg',colors[i%colors.length]);
    b.firstChild.append(c);$('grid').append(b);
  });
  if(!list.length)$('grid').innerHTML='<div class="empty">没有匹配的内容，请调整筛选条件</div>';
  choose(list.includes(current)?current:list[0]);
}
function choose(a){
  if(a!==current){view=0;frame=0;playing=false;current=a;$('zoom').value='0'}
  const i=list.indexOf(a);
  $('position').textContent=(i+1)+' / '+list.length;
  $('prev').disabled=i<=0;$('next').disabled=i>=list.length-1;
  [...$('grid').children].forEach((b,j)=>b.classList.toggle('active',i===j));
  $('detail').hidden=!a;
  if(!a){aside.classList.remove('open');return}
  $('name').textContent=a.name;
  $('views').replaceChildren();
  if(a.labels.length>1)a.labels.forEach((label,j)=>{
    const b=button(label,()=>{view=j;frame=0;playing=false;paint();saveLibrary(true,true)});
    if(a.character){b.className='dir';b.prepend(copy(a.images[j*4]))}
    $('views').append(b);
  });
  paint();
}
function paint(){
  if(!current)return;
  const a=current,c=$('sprite'),stage=$('stage');
  const im=a.images[a.character?view*4+frame:view];
  c.width=im.width;c.height=im.height;
  c.getContext('2d').drawImage(im,0,0);
  const scale=parseInt($('zoom').value)||Math.max(1,Math.floor(Math.min((stage.clientWidth-16)/im.width,(stage.clientHeight-30)/im.height)));
  c.style.width=im.width*scale+'px';c.style.height=im.height*scale+'px';
  $('meta').textContent=a.id+' · '+im.width+' × '+im.height+' px · #'+a.version;
  $('play').hidden=!a.character&&a.type!=='动画帧';
  $('play').textContent=playing?'Ⅱ 暂停':a.character?'▷ 行走':'▷ 播放';
  [...$('views').children].forEach((b,j)=>b.classList.toggle('active',j===view));
}
setInterval(()=>{
  if(!playing||!current||document.hidden)return;
  if(current.character)frame=(frame+1)%4;
  else view=(view+1)%current.images.length;
  paint();
},170);
$('play').onclick=()=>{playing=!playing;paint()};
$('zoom').onchange=paint;
$('bg').onchange=()=>{$('stage').className=$('bg').value;$('scene').hidden=$('bg').value!=='island'};
new ResizeObserver(paint).observe($('stage'));
function step(n){
  const i=list.indexOf(current)+n;
  if(!list[i])return;
  choose(list[i]);saveLibrary(true);$('grid').children[i].scrollIntoView({block:'nearest'});
}
$('prev').onclick=()=>step(-1);$('next').onclick=()=>step(1);
$('close').onclick=()=>{aside.classList.remove('open');saveLibrary(false,true)};
matchMedia('(max-width:900px)').onchange=()=>aside.classList.remove('open');
$('search').oninput=()=>{render();saveLibrary(false,true)};
addEventListener('keydown',e=>{
  if($('library').hidden||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;
  if(e.key==='Escape'&&aside.classList.contains('open'))$('close').click();
  if(e.key==='ArrowRight')step(1);
  if(e.key==='ArrowLeft')step(-1);
});

const modules={
  素材:{icon:'M12 2 2 7l10 5 10-5z M2 12l10 5 10-5 M2 17l10 5 10-5'},
  角色:{icon:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M4 21v-2q0-5 8-5t8 5v2',pages:{
    角色编辑器:['ui?view=creator']
  }},
  剧情:{icon:'M12 6Q8 3 2 5v15q6-2 10 1 4-3 10-1V5q-6-2-10 1v15',pages:{
    开场剧情:['intro','海鸥号 · 点击播放后可逐镜预览，按 Esc 跳过。']
  }},
  UI:{icon:'M3 4h18v16H3z M3 9h18 M10 9v11',pages:{
    游戏主界面:['ui?view=hud','示例物品栏与状态信息。点击物品切换选中状态。'],
    建造面板:['ui?view=build','使用示例背包检查配方和材料不足的显示效果。']
  }}
};
let workspace='素材';
const routes={
  素材:{view:'assets',pages:{全部素材:'all',自然:'nature',作物:'crops',建筑:'buildings',工具:'tools',物品:'items'}},
  角色:{view:'characters',pages:{角色编辑器:'creator',外观图鉴:'gallery'}},
  剧情:{view:'story',pages:{开场剧情:'intro'}},
  UI:{view:'ui',pages:{游戏主界面:'hud',建造面板:'build'}}
};
function routeParams(key,page){
  const route=routes[key];
  return new URLSearchParams({view:route.view,category:route.pages[page]});
}
function navLink(key,page,active=false){
  const a=document.createElement('a');
  a.href='/studio?'+routeParams(key,page);
  a.textContent=page;
  a.classList.toggle('active',active);
  if(active)a.setAttribute('aria-current','page');
  a.onclick=e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0)return;
    e.preventDefault();
    if(location.href===a.href)return;
    history.pushState(null,'',a.href);
    restoreRoute();
  };
  return a;
}
function saveLibrary(detail,replace=false){
  const params=routeParams(workspace,group);
  if(type)params.set('type',type);
  if($('search').value)params.set('q',$('search').value);
  if(detail&&current){
    params.set('asset',current.id);
    if(view)params.set('variant',view);
  }
  const url='/studio?'+params;
  if(location.pathname+location.search!==url)history[replace?'replaceState':'pushState'](null,'',url);
}
function restoreRoute(){
  const params=new URLSearchParams(location.search);
  const key=Object.keys(routes).find(k=>routes[k].view===params.get('view'))||'素材';
  const pages=routes[key].pages;
  const page=Object.keys(pages).find(k=>pages[k]===params.get('category'))||Object.keys(pages)[0];
  document.title=page+' · '+key+' · 小岛 Studio';
  if(key!=='素材'&&page!=='外观图鉴'){
    showWorkspace(key,page);
    history.replaceState(null,'','/studio?'+routeParams(key,page));
    return;
  }
  group=page;
  type=params.get('type')||'';
  if(!collection().some(a=>a.type===type))type='';
  $('search').value=params.get('q')||'';
  current=collection().find(a=>a.id===params.get('asset'));
  view=frame=0;
  $('zoom').value='0';
  showWorkspace(key,page);
  const detail=!!current&&current.id===params.get('asset');
  if(detail){
    const index=Number(params.get('variant'));
    if(Number.isInteger(index)&&index>0&&index<current.labels.length)view=index;
    paint();
    $('grid').children[list.indexOf(current)].scrollIntoView({block:'nearest'});
    if(matchMedia('(max-width:900px)').matches){aside.classList.add('open');aside.scrollTop=0}
  }else $('library').scrollTop=0;
  saveLibrary(detail,true);
}
function showWorkspace(key,page){
  workspace=key;
  const isLibrary=key==='素材'||page==='外观图鉴';
  playing=false;
  aside.classList.remove('open');
  aside.hidden=$('library').hidden=!isLibrary;
  $('preview').hidden=isLibrary;
  $('categoryTitle').textContent=key+'分类';
  $('frame').replaceChildren();
  for(const b of $('primary').children){
    b.classList.toggle('active',b.dataset.key===key);
    if(b.dataset.key===key)b.setAttribute('aria-current','page');
    else b.removeAttribute('aria-current');
  }
  if(key==='素材'){render();return}
  const pages=modules[key].pages;
  page=page||Object.keys(pages)[0];
  $('categories').replaceChildren();
  for(const name in routes[key].pages){
    $('categories').append(navLink(key,name,name===page));
  }
  if(isLibrary){render();return}
  const [url,hint]=pages[page];
  $('previewTitle').textContent=page;
  $('previewHint').hidden=!hint;
  $('previewHint').textContent=hint||'';
  const iframe=document.createElement('iframe');
  iframe.title=page;
  iframe.src='/studio/'+url;
  $('frame').append(iframe);
  $('restart').onclick=()=>showWorkspace(key,page);
}
function exit(){
  document.body.replaceChildren();
  sessionStorage.removeItem('island-admin');
  location.reload();
}
async function api(path,body){
  const r=await fetch('/studio/'+path,{method:body?'POST':'GET',headers:{'X-Studio':'1','Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store'});
  if(r.status===401){exit();throw Error('请重新登录')}
  const data=await r.json();
  if(!r.ok)throw Error(data.error||'请求失败');
  return data;
}
$('account').onclick=async()=>{
  try{await api('logout',{});exit()}catch(err){toast(err.message)}
};
async function verify(){
  const {expires}=await api('check');
  clearTimeout(verify.timer);
  verify.timer=setTimeout(()=>verify().catch(exit),Math.max(1000,Math.min(60000,expires-Date.now())));
}
addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
document.addEventListener('visibilitychange',async()=>{
  document.body.style.visibility='hidden';
  if(!document.hidden){
    try{await verify();document.body.style.visibility=''}catch{exit()}
  }
});
async function start(){
  await verify();
  for(const [key,{icon}] of Object.entries(modules)){
    const b=navLink(key,Object.keys(routes[key].pages)[0]);
    b.dataset.key=key;
    b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="'+icon+'"/></svg>'+key;
    $('primary').append(b);
  }
  landscape();
  addEventListener('popstate',restoreRoute);
  restoreRoute();
}
start().catch(err=>toast(err.message));

