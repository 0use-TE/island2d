import '/js/ui-select.js';   // 下拉列表统一样式（颜色在 studio.html 里用 --psel-* 换成 Studio 的）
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
  动画:{icon:'M5 3l14 9-14 9z'},
  角色:{icon:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M4 21v-2q0-5 8-5t8 5v2',pages:{
    角色编辑器:['ui?view=creator']
  }},
  宠物:{icon:'M6 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M11 6a2 2.5 0 1 1-4 0 2 2.5 0 1 1 4 0 M17 6a2 2.5 0 1 1-4 0 2 2.5 0 1 1 4 0 M22 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M6 18Q12 5 18 18Q20 23 12 20Q4 23 6 18Z'},
  玩法:{icon:'M12 3v4 M12 17v4 M5 12H3 M21 12h-2 M7 7l-1.5-1.5 M18.5 18.5 17 17 M17 7l1.5-1.5 M5.5 18.5 7 17 M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0'},
  剧情:{icon:'M12 6Q8 3 2 5v15q6-2 10 1 4-3 10-1V5q-6-2-10 1v15',pages:{
    开场剧情:['intro','海鸥号 · 点击播放后可逐镜预览，按 Esc 跳过。']
  }},
  UI:{icon:'M3 4h18v16H3z M3 9h18 M10 9v11',pages:{
    登录:['ui?view=login','开始界面：海上看小岛的动画背景 + 登录框。示例数据，不会登录真实账号。'],
    注册:['ui?view=register','英文账号 + 昵称 + 密码。'],
    岛屿列表:['ui?view=islands','左边个人卡片（角色预览、换外观、改昵称、改密码、退出），右边按我的 / 好友 / 公共分组的岛。'],
    小岛设置:['ui?view=settings','岛名、谁能上岛、人数上限、邀请好友、邀请链接。'],
    改昵称:['ui?view=nick'],
    改密码:['ui?view=password','密码框右边可以切换显示。'],
    游戏主界面:['ui?view=hud','真实的游戏画面，只在内存里跑：能走动，菜单、设置、背包、建造都能打开。'],
    建造面板:['ui?view=build','使用示例背包检查配方和材料不足的显示效果。']
  }}
};
let workspace='素材';
const routes={
  素材:{view:'assets',pages:{全部素材:'all',自然:'nature',作物:'crops',建筑:'buildings',工具:'tools',物品:'items'}},
  动画:{view:'anim',pages:{全部工具:'all',单个工具:'tools'}},
  角色:{view:'characters',pages:{角色编辑器:'creator',外观图鉴:'gallery'}},
  宠物:{view:'pets',pages:{全部宠物:'all',狗:'dog',猫:'cat',刺猬:'hedgehog',鸟:'bird',蛇:'snake'}},
  玩法:{view:'design',pages:{核心循环:'loop',合成树:'tree',合成设计:'craft',全部系统:'systems',训练场:'sandbox','01 外观':'sys01','02 烹饪':'sys02','03 宠物':'sys03','04 采集':'sys04','05 钓鱼':'sys05','06 农业':'sys06','07 畜牧':'sys07','08 制作':'sys08','09 建造':'sys09','10 环境':'sys10','11 探索':'sys11','12 剧情':'sys12','13 图鉴':'sys13','14 社交':'sys14'},
    // 14 个系统页不放侧栏：从「全部系统」里点进去，URL 照样能直接打开，侧栏高亮「全部系统」
    hidden:/^\d\d /,parent:'全部系统'},
  剧情:{view:'story',pages:{主线总览:'overview',开场剧情:'intro',求救进度:'rescue',循环线索:'loops'}},
  UI:{view:'ui',pages:{登录:'login',注册:'register',岛屿列表:'islands',小岛设置:'settings',改昵称:'nick',改密码:'password',游戏主界面:'hud',建造面板:'build'}}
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
    const q=routeParams(key,page);
    if(pages[page]==='sandbox'&&params.get('scene'))q.set('scene',params.get('scene'));   // 训练场记住打开的是哪个场景
    if(pages[page]==='tools'&&params.get('tool'))q.set('tool',params.get('tool'));       // 工具页记住看的是哪样工具
    history.replaceState(null,'','/studio?'+q);
    showWorkspace(key,page);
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
let petPreview;
function showWorkspace(key,page){
  workspace=key;
  const isLibrary=key==='素材'||page==='外观图鉴';
  playing=false;
  aside.classList.remove('open');
  aside.hidden=$('library').hidden=!isLibrary;
  const story=(key==='剧情'&&page!=='开场剧情')||key==='玩法'||key==='动画';
  $('story').hidden=!story;
  $('preview').hidden=isLibrary||key==='宠物'||story;
  $('t-pets').hidden=key!=='宠物';
  $('categoryTitle').textContent=key+'分类';
  // 切换预览页时旧画面先留着，新页面画好了再换上，免得闪一下白
  if($('preview').hidden)$('frame').replaceChildren();
  for(const b of $('primary').children){
    b.classList.toggle('active',b.dataset.key===key);
    if(b.dataset.key===key)b.setAttribute('aria-current','page');
    else b.removeAttribute('aria-current');
  }
  if(key==='素材'){render();return}
  const pages=modules[key].pages;
  page=page||Object.keys(routes[key].pages)[0];
  $('categories').replaceChildren();
  const route=routes[key],navPage=route.hidden?.test(page)?route.parent:page;
  for(const name in route.pages){
    if(route.hidden?.test(name))continue;
    $('categories').append(navLink(key,name,name===navPage));
  }
  if(isLibrary){render();return}
  if(key==='玩法'){
    const p=page||Object.keys(routes[key].pages)[0];
    import('./studio-design.js').then(m=>p==='核心循环'||p==='合成树'||p==='合成设计'?m.showDesign($('story'),p):p==='训练场'?m.showSandbox($('story'),new URLSearchParams(location.search).get('scene')):m.showSystem($('story'),p)).catch(()=>toast('玩法页加载失败，请刷新后重试'));
    return;
  }
  if(key==='动画'){
    import('/js/animbench.js').then(m=>(page==='全部工具'?m.showOverview($('story')):m.showBench($('story'),new URLSearchParams(location.search).get('tool')))).catch(()=>toast('动画页加载失败，请刷新后重试'));
    return;
  }
  if(story){showStory(page);return}
  if(key==='宠物'){
    const species=routes[key].pages[page];
    petPreview??=Promise.all([import('/js/pets/catalog.js'),import('/js/pets/art.js'),import('/js/pets/voice.js')])
      .then(parts=>createPetPreview(...parts));
    petPreview.then(filter=>filter(species==='all'?'':species))
      .catch(()=>{petPreview=null;toast('宠物预览加载失败，请刷新后重试')});
    return;
  }
  const [url,hint]=pages[page];
  $('previewTitle').textContent=page;
  $('previewHint').hidden=!hint;
  $('previewHint').textContent=hint||'';
  const iframe=document.createElement('iframe');
  iframe.title=page;
  iframe.className='pending';
  let shown=false,fallback=0;
  const show=()=>{
    if(shown||!iframe.isConnected)return;shown=true;clearTimeout(fallback);removeEventListener('message',onMsg);
    for(const f of [...$('frame').children])if(f!==iframe)f.remove();
    iframe.classList.remove('pending');
  };
  const onMsg=e=>{if(e.source===iframe.contentWindow&&e.data?.studioReady)show()};
  addEventListener('message',onMsg);
  iframe.onload=()=>{fallback=setTimeout(show,1500)};   // 不会报「画好了」的页面（比如开场剧情），加载完稍等就换
  iframe.src='/studio/'+url;
  $('frame').append(iframe);
  $('restart').onclick=()=>showWorkspace(key,page);
}
function exit(){
  document.body.replaceChildren();
  localStorage.removeItem('island-admin');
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

// Studio-only design prototype. Never read or write player / island state here.
const chapters=[
  ['boat','序章 · 已可播放','海鸥号的第三夜','从客房舷窗看见一座黑着的灯塔。下一道闪电照出暗礁，巨响之后只剩海浪声。','伏笔 · 灯塔为什么没有亮？'],
  ['chest','上岸 · 0–10 分钟','潮水退去以后','翻找自己的行李箱，拿到工具和种子。木箱里有一台摔坏的无线电，航海日志上圈着灯塔。','第一次选择 · 先安家，或跟着海图走。'],
  ['tent','安家 · 10–30 分钟','第一盏灯','捡漂流木、拆旧帆布，选址搭帐篷并点起篝火。天黑时，海岬上的灯塔仍是一片黑。','回报 · 有地方过夜，获得营地标记。'],
  ['house','生活 · 30–60 分钟','在岛上住下来','种下第一批作物、钓鱼或布置小屋。让宠物陪你去林间找材料，也可以独自沿海岸探路。','自由玩法 · 生活目标不阻挡主线。'],
  ['lighthouse','探索 · 首轮目标 4–6 小时','向海上发出信号','修复无线电、点亮旧灯塔、让遗迹石像闭眼。三条线可以任意顺序推进，岛上的人共享成果。','回报 · 夜里，海面出现回应灯塔的光。'],
  ['statue','回返 · 后续每轮约 1–2 小时','又是这片沙滩','救援船靠岸。上船和留下的人看到不同的暴雨，清晨却在同一座岛重逢。礁石上多了一艘海鸥号。','新线索 · 船长日志的日期是明天。']
];
const objectives=[
  ['chest','无线电','让远方听见你',['用漂流木和铁丝架起天线','划船到海鸥号报务室找真空管','接上风车或手摇发电机','发出呼救，收到断续回音'],'“雾太大了……我们看不见岸。”'],
  ['lighthouse','旧灯塔','让船看到海岸',['木材和石头各 20 份，修好门和楼梯','在篝火旁烧制灯罩玻璃','带回遗迹岛的古透镜','加入鱼油或椰子油，入夜点灯'],'光扫过海面，照出一排被刮掉的刻痕。'],
  ['statue','遗迹石台','让海面平静一夜',['读完遗迹岛的三块石碑','收集 10 枚贝壳、1 条大鱼和 1 颗宝石','夜里归还祭品，观察石像闭眼'],'“诅咒好像解除了。” 海浪声忽然停了。']
];
const clues=[
  ['失灯之夜','船长日志、三块石碑','按海图，这里应该有灯塔指路。','岛上只看得见一艘残骸。玩家第一次尝试修复三处设施。'],
  ['相同的船名','第二艘海鸥号、无线电录音','这里是海鸥号……我们撞上了礁石……','两艘船的编号完全一样。玩家在无线电里听见自己的求救声。'],
  ['守灯人是谁','遗迹暗门、守灯人日记','今天又有一艘海鸥号撞上礁石。冲上来的人里，有一个和我很像。','日记署着来过这座岛的玩家名字。守灯人是过去某一轮的自己。'],
  ['引船而来的光','石台下的暗格','灯亮了，海静了。下一艘船就要来了。','所谓解除诅咒只让海平静一晚。无线电、灯塔和石台合在一起，恰好把船引来。'],
  ['岛就是家','灯塔刻痕、不断下沉的沉船','这一回，还要点灯吗？','不再增加强制剧情。玩家可以继续求救，也可以留在岛上，过自己的日子。']
];
const simulation={checks:new Set(),ending:'',round:0};
function storyLink(page,text){
  const a=navLink('剧情',page);
  a.textContent=text;
  return a;
}
function storyImage(key){
  const image=copy(assets.find(a=>a.id==='art.'+key).images[0]);
  image.style.height=Math.min(70,image.height*3)+'px';
  return image;
}
function storyBanner(){
  const c=canvas(168,112),g=c.getContext('2d');
  g.imageSmoothingEnabled=false;
  const box=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h)};
  ['#143143','#193a50','#224862','#375e77','#637f90','#dcaa83','#41778b','#356777','#285864','#204851','#173942','#122f37'].forEach((color,i)=>box(0,i*10,168,10,color));
  g.fillStyle='#ffe6ac';g.beginPath();g.arc(44,35,11,0,Math.PI*2);g.fill();
  for(let i=0;i<46;i++){
    const x=(i*67+i*i*7)%167,y=(i*23+i*i*3)%47;
    if(Math.hypot(x-44,y-35)>13)box(x,y,1,1,'#bfe2db');
  }
  for(let i=0;i<62;i++)box(i*43%168,61+i*31%47,2+i%8,1,i%3?'#65949a':'#407787');
  for(let i=0;i<10;i++)box(32+i*13%17,61+i*4,4+i%9,1,'#ffcd94');
  for(let i=76;i<168;i+=3){
    const y=69+Math.floor(Math.abs(i-121)/3)+Math.floor(Math.cos(i)*2);
    box(i,y,3,112-y,'#172e38');box(i,y,3,3,'#45675f');
  }
  g.drawImage(storyImage('lighthouse'),108,11,24,62);
  g.drawImage(storyImage('boat'),53,79,26,13);
  c.setAttribute('aria-label','月光下的海湾和熄灭的灯塔');
  return c;
}
function showStory(page){
  const host=$('story'),root=document.createElement('div');
  host.replaceChildren(root);host.scrollTop=0;
  root.innerHTML='<div class="bar"><h1>'+page+'</h1><small class="draft">玩法草案 · 非玩家存档</small></div>';
  if(page==='主线总览'){
    root.insertAdjacentHTML('beforeend','<div class="storyHero"><div><h2>海鸥号 · 熄灭的灯塔</h2><p>暴雨过后，你在陌生的海滩醒来。有人想修好无线电离开，有人决定先盖一间海边小屋。等救援船真的出现，你会上船吗？</p></div></div><div class="bar"><h2>从漂流到回返</h2><small>时间为单人设计目标</small></div><div class="storyGrid"></div>');
    root.querySelector('.storyHero div').append(storyLink('开场剧情','▶ 播放开场剧情'));
    root.querySelector('.storyHero').append(storyBanner());
    for(const [art,step,title,action,reward] of chapters){
      const card=document.createElement('article');
      card.innerHTML='<div class="storyArt"></div><small>'+step+'</small><h3>'+title+'</h3><p>'+action+'</p><p><b>'+reward+'</b></p>';
      card.firstChild.append(storyImage(art));root.querySelector('.storyGrid').append(card);
    }
    const next=storyLink('求救进度','模拟三个求救条件 →');next.className='storyLink';root.append(next);
  }else if(page==='求救进度'){
    root.insertAdjacentHTML('beforeend','<div class="storyBox"><div class="bar"><h2 id="rescueCount" aria-live="polite"></h2><button id="resetStory">重置模拟</button></div><progress max="3" id="rescueMeter"></progress><p>分头探索或独自完成，任意顺序均可。勾选步骤模拟全岛共享进度，刷新页面会清空模拟。</p></div><div class="storyGrid"></div><div class="storyBox" id="rescueEnd"></div>');
    const sim=simulation;
    const update=()=>{
      let done=0;
      root.querySelectorAll('article').forEach((card,i)=>{
        const n=card.querySelectorAll(':checked').length,total=objectives[i][3].length;
        card.querySelector('small').textContent=n+' / '+total+' 步';
        card.classList.toggle('done',n===total);
        card.querySelector('blockquote').hidden=n!==total;
        if(n===total)done++;
      });
      $('rescueMeter').value=done;$('rescueCount').textContent='求救条件 · '+done+' / 3';
      if(done<3)sim.ending='';
      const end=$('rescueEnd');
      end.innerHTML='<h2>'+(done===3?'次日清晨 · 救援船靠岸':'码头 · 等待海上回应')+'</h2><p>'+(done===3?'每个人独立选择去留。切换视角查看同一夜发生的事。':'还差 '+(3-done)+' 个条件。三处完成后，当晚会有一盏灯从海上回应。')+'</p>';
      const buttons=document.createElement('div');buttons.className='storyTabs';end.append(buttons);
      for(const choice of ['上船','留下']){
        const b=button(choice,()=>{sim.ending=choice;update()});
        b.disabled=done<3;b.setAttribute('aria-pressed',String(choice===sim.ending));buttons.append(b);
      }
      if(sim.ending){
        const shot=sim.ending==='上船'?'雾里传来自己的求救声。闪电划过，前方又是那座熄灭的灯塔。巨响之后，你在熟悉的沙滩醒来。':'你看着灯塔一闪一闪地熄灭。遗迹石像睁开了眼睛。天亮时，昨天上船的人从沙滩走了回来。';
        end.insertAdjacentHTML('beforeend','<blockquote>'+shot+'</blockquote><p>下一轮保留家园、背包、宠物和图鉴。只损坏部分设施，石台需要重新归还祭品。</p>');
        end.append(storyLink('循环线索','查看每一轮的新线索 →'));
      }
    };
    objectives.forEach(([art,title,goal,steps,result],i)=>{
      const card=document.createElement('article');
      card.innerHTML='<div class="storyArt"></div><div class="bar"><h3>'+title+'</h3><small></small></div><p>'+goal+'</p>';
      card.firstChild.append(storyImage(art));
      steps.forEach((text,j)=>{
        const label=document.createElement('label'),box=document.createElement('input'),id=i+'-'+j;
        box.type='checkbox';box.checked=sim.checks.has(id);
        box.onchange=()=>{if(box.checked)sim.checks.add(id);else sim.checks.delete(id);update()};
        label.append(box,text);card.append(label);
      });
      card.insertAdjacentHTML('beforeend','<blockquote>'+result+'</blockquote>');
      root.querySelector('.storyGrid').append(card);
    });
    $('resetStory').onclick=()=>{sim.checks.clear();sim.ending='';showStory(page)};
    update();
  }else{
    root.insertAdjacentHTML('beforeend','<div class="storyTabs"></div><article></article><div class="storyBox"><h2>循环时保留什么？</h2><p><b>全岛共享</b>　房屋、农田、建筑和已发现线索保留。每次离港新增一道灯塔刻痕，海面最多同时出现三艘残骸。</p><p><b>个人保留</b>　背包、贝壳币、宠物和图鉴都保留。中途加入的玩家跟随当前轮次，错过离港的人上线补看留岛视角。</p><p><b>部分重置</b>　无线电和灯塔各损坏一部分，石像睁眼。第二轮起无需从零重建。</p></div>');
    const reveal=i=>{
      simulation.round=i;
      const [title,item,line,truth]=clues[i];
      root.querySelector('article').innerHTML='<small>'+item+'</small><h2>'+title+'</h2><blockquote>“'+line+'”</blockquote><p>'+truth+'</p>';
      [...root.querySelector('.storyTabs').children].forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
    };
    clues.forEach((_,i)=>root.querySelector('.storyTabs').append(button(i===4?'第 5 轮起':'第 '+(i+1)+' 轮',()=>reveal(i))));
    reveal(simulation.round);
    root.append(storyLink('求救进度','← 返回求救进度模拟'));
  }
}
start().catch(err=>toast(err.message));

function createPetPreview({BREED_LIST,BREEDS,SPECIES,SLOTS,OUTFIT_LIST,outfitAllowed,foodName},{spriteFor,motionFrame},{PERSONALITIES,pickVoiceLine}){
  const el=id=>document.getElementById('pet'+id);
  let breed=BREED_LIST[0], outfit={}, walking=false, frame=0;
  const ctx=el('Sprite').getContext('2d');
  function draw(){
    ctx.clearRect(0,0,32,32);
    ctx.drawImage(spriteFor(breed.id,el('Dir').selectedIndex,frame,outfit),0,0);
  }
  let timer, started;
  function tick(now){
    const next=motionFrame(breed.id,(now-started)/480);
    if(next!==frame&&el('Sprite').offsetWidth){frame=next;draw()}
    timer=requestAnimationFrame(tick);
  }
  el('Walk').onclick=()=>{
    walking=!walking;
    el('Walk').textContent=walking?'停止':'行走';
    cancelAnimationFrame(timer);
    if(walking){started=performance.now();timer=requestAnimationFrame(tick)}
    else {frame=0;draw()}
  };
  el('Dir').onchange=draw;
  for(const p of Object.values(PERSONALITIES))el('Persona').add(new Option(p.name,p.id));
  const contexts={adopt:'初次见面',idle:'日常',touch:'抚摸',favorite:'最爱食物',play:'陪玩',rain:'下雨',night:'夜晚',hungry:'饥饿',lonely_high:'孤独',weak:'虚弱',owner_fish:'钓鱼',dressed:'装扮',boat:'乘船'};
  for(const [id,label] of Object.entries(contexts))el('Context').add(new Option(label,id));
  function talk(){
    const vars={food:foodName(breed.diet.favorites[0]),name:breed.name,hobby:breed.hobbies[0],item:'小鱼'};
    el('Line').textContent=pickVoiceLine({breed:breed.id,persona:el('Persona').value},el('Context').value,vars,el('Line').textContent);
  }
  el('Talk').onclick=el('Persona').onchange=el('Context').onchange=talk;
  function choose(b){
    breed=b;
    el('Breed').value=b.id;
    for(const btn of el('List').children)btn.setAttribute('aria-pressed',String(btn.dataset.id===b.id));
    el('Name').textContent=b.name+' · '+b.price+' 贝壳币';
    el('Effect').textContent=b.effect.label;
    el('Diet').textContent='最爱 '+b.diet.favorites.map(foodName).join('、')+'　喜欢 '+b.hobbies.join('、');
    el('Wear').replaceChildren();
    const previous=outfit;
    outfit={};
    for(const slot of SPECIES[b.species].slots){
      const select=document.createElement('select');
      select.ariaLabel=SLOTS[slot];
      select.add(new Option('无'+SLOTS[slot],''));
      for(const item of OUTFIT_LIST.filter(o=>o.slot===slot&&outfitAllowed(o,b.species))){
        select.add(new Option(item.name,item.id));
        if(previous[slot]===item.id)select.value=outfit[slot]=item.id;
      }
      select.onchange=()=>{outfit[slot]=select.value;draw()};
      el('Wear').append(select);
    }
    draw();talk();
  }
  function filter(key){
    const list=BREED_LIST.filter(b=>!key||b.species===key);
    el('Count').textContent=list.length+' 种';

    el('List').replaceChildren();el('Breed').replaceChildren();
    for(const b of list){
      const btn=document.createElement('button'),c=document.createElement('canvas');
      c.width=c.height=32;
      c.getContext('2d').drawImage(spriteFor(b.id),0,0);
      btn.dataset.id=b.id;btn.append(c,b.name);btn.onclick=()=>choose(b);
      el('List').append(btn);el('Breed').add(new Option(b.name,b.id));
    }
    choose(list.includes(breed)?breed:list[0]);
  }
  el('Breed').onchange=()=>choose(BREEDS[el('Breed').value]);

  return filter;
}
