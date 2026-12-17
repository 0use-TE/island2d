import * as A from '/js/art.js';
import {charSheet,CW,CH} from '/js/farmer.js';
import {ITEMS} from '/js/ui.js';

export const assets=[];
export const characters=[];
export function canvas(w,h){
  const c=document.createElement('canvas'); c.width=w;c.height=h;return c;
}
// Hash raw pixels of every view, including walking frames. No PNG encoder differences.
function add(group,id,name,type,images,labels=[],character=false,thumbnail=null){
  let hash=2166136261;
  for(const c of images){
    const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
    for(const byte of [c.width,c.height,...pixels]) hash=Math.imul(hash^byte,16777619);
  }
  const version=(hash>>>0).toString(16).padStart(8,'0');
  (character?characters:assets).push({group,id,name,type,images,labels,version,character,thumbnail});
}
const dirs=['正面','左侧','右侧','背面'];
// Change only the hair pigment, keeping the brow fixed. This isolates the
// actual visible hair pixels, including locks behind the shoulders.
function hairPreview(look){
  const sample={...look,brow:'#382014'};
  const read=hair=>charSheet({...sample,hair}).getContext('2d').getImageData(0,0,CW,CH).data;
  const source=read(look.hair),mask=read('#12f1cc');
  const p=new A.P(CW,CH);
  for(let i=0;i<source.length;i+=4){
    if(source[i]===mask[i]&&source[i+1]===mask[i+1]&&source[i+2]===mask[i+2])continue;
    p.d[i/4]=new DataView(source.buffer).getUint32(i,true);
  }
  p.outline('#24181c');
  const bottom=Math.ceil((p.d.findLastIndex(v=>v!==0)+1)/CW);
  const c=canvas(CW,Math.max(17,bottom));
  c.getContext('2d').drawImage(p.canvas(),0,0);
  return c;
}
function thumbnail(type,look,front){
  if(type==='发型')return hairPreview(look);
  const [top,height]=({上衣:[13,14],下装:[20,14],体型:[0,CH]})[type]||[0,17];
  const c=canvas(CW,height);
  c.getContext('2d').drawImage(front,0,-top);
  return c;
}
function person(id,name,type,look){
  const sheet=charSheet(look);
  const images=Array.from({length:16},(_,i)=>{
    const c=canvas(CW,CH);
    c.getContext('2d').drawImage(sheet,(i%4)*CW,(i>>2)*CH,CW,CH,0,0,CW,CH);
    return c;
  });
  add('角色',id,name,type,images,dirs,true,thumbnail(type,look,images[0]));
}
for(const [key,type] of Object.entries({hs:'发型',ss:'上衣',ps:'下装',hat:'帽子',acc:'配饰',ey:'眼型',bs:'眉型',sex:'体型'})){
  A.LOOK_OPTS[key].forEach((name,i)=>{
    const look={...A.LOOK_DEF,[key]:i};
    if(key==='hs')look.hair='#794632';
    person('look.'+key+'.'+i,name==='无'?'无'+type:name,type,look);
  });
}
for(const [key,name,seeds] of [['oak','橡树',[11,12,13]],['pine','松树',[21,22,23]],['apple','苹果树',[31,32]],['palm','椰子树',[41,42,43]]]){
  const fruit=['apple','palm'].includes(key);
  const variants=seeds.flatMap(s=>fruit?[{s,fruit:true},{s,fruit:false}]:[{s}]);
  add('自然','tree.'+key,name,'树木',variants.map(v=>A.tree(key,v.s,v).img),variants.map(v=>'#'+v.s+(fruit?(v.fruit?' 结果':' 采摘后'):'')));
}
function variants(group,key,name,type,args=[[]],labels=[]){
  add(group,'art.'+key,name,type,args.map(a=>A[key](...a)),labels.length?labels:args.map((_,i)=>'样式 '+(i+1)));
}
for(const [key,name,args] of [
  ['stump','树桩'],['sapling','树苗',[[0],[1]]],['bush','灌木',[[1],[2],[3]]],
  ['tuft','草丛',[[1,0],[1,1],[2,0],[2,1],[3,0],[3,1]]],
  ['flower','野花',A.FLOWER_COLORS.flatMap((_,i)=>[[i,7*i+1],[i,7*i+2]])],
  ['shell','贝壳',[[0],[1]]],['lily','睡莲',[[0],[1]]],['digSpot','挖掘点',[[0],[1]]],
  ['soilTile','耕地',[[false],[true]]],['pathTile','小径',[[1],[2],[3],[4]]],['plankTile','木板',[[1,true],[1,false]]]
])variants('自然',key,name,'地表',args);
for(const [k,n,seeds] of [['rock','岩石',[1,2,3]],['ore','矿石',[4,5]]])
  add('自然','rock.'+k,n,'矿物',seeds.map(s=>A.rock(k,s)),seeds.map(s=>'#'+s));
for(const [k,v] of Object.entries(A.CROPS))
  add('作物','crop.'+k,v.n,'生长阶段',[3,0,1,2].map(i=>A.crop(k,i)),['成熟','播种','幼苗','生长']);
variants('建筑','house','小木屋','房屋',A.ROOFS.flatMap(r=>[[r,false],[r,true]]),['红','蓝','绿','棕','紫','橙'].flatMap(n=>[n+'屋顶',n+'屋顶 · 亮灯']));
for(const [key,name] of Object.entries({tent:'帐篷',windmill:'风车塔身',well:'水井',statue:'猫头鹰石像',bench:'长椅',board:'公告板',sign:'路牌',campfire:'篝火底座',scarecrow:'稻草人',sprinkler:'洒水器'}))
  variants('建筑',key,name,'设施');
for(const [key,name,labels] of [['lamp','路灯'],['lighthouse','灯塔'],['mailbox','信箱',['无信','有信']],['chest','宝箱',['关闭','打开']]])
  variants('建筑',key,name,'设施',[[false],[true]],labels||['熄灯','亮灯']);
variants('建筑','fence','栅栏','设施',Array.from({length:16},(_,i)=>[i]));
variants('建筑','flowerbed','花坛','设施',[[1],[2],[3]]);
variants('建筑','pillar','遗迹石柱','设施',[[0],[1]]);
variants('建筑','flames','篝火火焰','动画帧',[[0],[1],[2]]);
const blades=A.blades();
add('建筑','art.blades','风车叶片','动画帧',blades,blades.map((_,i)=>'帧 '+(i+1)));
for(const [k,v] of Object.entries(A.toolArt()))
  add('工具','tool.'+k,ITEMS[k]?.n||({hand:'手',rod:'鱼竿',basket:'篮子'})[k],'手持',Object.values(v),['上','右','下','左']);
for(const [k,v] of Object.entries(ITEMS))add('物品','item.'+k,v.n,'图标',[A.icon(k)]);


function compose(layers){
  const c=canvas(Math.max(...layers.map(x=>x.width)),Math.max(...layers.map(x=>x.height)));
  for(const im of layers)c.getContext('2d').drawImage(im,(c.width-im.width)/2,c.height-im.height);
  return c;
}
const shop=A.shop();
add('建筑','art.shop','商店','房屋',[compose([shop.back,shop.front]),shop.back,shop.front],['整体','后层','前层']);
add('建筑','art.boat','小船','设施',Object.values(A.boat()).map(compose),['右','左','上']);

