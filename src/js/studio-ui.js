import { UI, ITEMS } from '/js/ui.js';
import { creatorView } from '/js/creator.js';
import { DEFS } from '/js/world.js';
import { icon } from '/js/art.js';

// Only mount UI components. No game loop, network session or persistent inventory.
const ui = new UI();
const inv={coin:320,axe:1,pick:1,hoe:1,can:1,wood:28,stone:14,apple:5,shell:3,berry:1};
for(const k in inv) ui.icons[k]=icon(k).toDataURL();
ui.hud(inv,'axe');
ui.loaded();
document.querySelector('#stage').style.background='linear-gradient(140deg,#85b66d,#b5d97f 61%,#f6dc98 62% 70%,#65c6d3 71%)';
const mode=new URLSearchParams(location.search).get('view');
if(mode==='creator'){
  ui.openModal('角色编辑器',creatorView({},undefined,{filterable:true}),[{label:'结束试穿',pri:true,fn:()=>ui.closeModal()}]);
}else if(mode==='build'){
  ui.openBuild(Object.entries(DEFS).filter(([,d])=>d.cost),
    cost=>Object.entries(cost).every(([k,n])=>(inv[k]||0)>=n),
    cost=>Object.entries(cost).map(([k,n])=>ITEMS[k].n+' × '+n).join(' · '),
    k=>ui.toast('预览选择 · '+DEFS[k].n),()=>ui.toast('预览 · 拆除模式'));
}else{
  document.querySelector('#inv').onclick=e=>{
    const k=e.target.closest('.slot')?.dataset.k;
    if(k)ui.hud(inv,k);
  };
  document.querySelector('#bMenu').onclick=()=>ui.toast('主界面预览');
}
