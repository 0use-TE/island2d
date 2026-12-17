// 32 × 32 pet sprites. Feet rest at row 28. Right profiles are mirrored for left.
import { P } from '../art.js';
import { BREEDS, OUTFITS, outfitAllowed } from './catalog.js';

const SIZE=32, OUT='#291d30', cream='#fff2d5', white='#fffaf0', rose='#f68883';
const cache=new Map(), urlCache=new Map();

// Shadow, coat, sunlit edge. Cooler shadows keep small shapes readable at 1×.
const coats={
  corgi:['#a54e32','#ee933d','#ffc363'],
  shiba:['#873b32','#d76833','#ffac54'],
  labrador:['#ad6942','#efbc71','#ffe1a1'],
  orange:['#b24a27','#fa9834','#ffcc65'],
  tabby:['#494153','#898998','#b7b6bb'],
  ragdoll:['#a58ba0','#ecd9cd','#fff8e9'],
  african:['#50303a','#915642','#d99560'],
  apricot:['#a05239','#e68e4f','#ffcc85'],
  budgie:['#177471','#4fc569','#b2eb68'],
  cockatiel:['#57526b','#9295a3','#c7c6cd'],
  java:['#41374e','#827685','#c3b4b3'],
  corn:['#952e34','#eb6231','#ffae48'],
  ball:['#4b2c38','#946034','#ffd16d'],
  king:['#29233e','#45405a','#fff0be']
};
function oval(p,x,y,w,h,color){p.ell(x+.5,y+.5,w,h,color)}
function layer(p,fn){
  const q=new P(SIZE,SIZE);
  fn(q);
  p.blit(q.outline(OUT),0,0);
}
function bead(p,x,y,iris='#985142',large=true){
  const h=large?4:3;
  p.rect(x-1,y-1,3,h,OUT);
  p.rect(x-1,y+h-2,2,1,iris);
  p.set(x,y-1,white);
}
function stroke(p,points,r,color){
  for(let i=1;i<points.length;i++){
    const [x,y]=points[i-1],[u,v]=points[i],steps=Math.max(1,Math.abs(u-x),Math.abs(v-y));
    for(let j=0;j<=steps;j++)oval(p,Math.round(x+(u-x)*j/steps),Math.round(y+(v-y)*j/steps),r,r,color);
  }
}
function tail(p,k,side,f){
  const [dark,mid,lit]=coats[k];
  const q=new P(32,32);
  const x=side?9:17,y=side?20:24,s=side?-1:1;
  const path=pts=>pts.map(([u,v])=>[x+u*s,y+v]);
  if(k==='corgi'){
    oval(q,x+2*s,y-1-f,3,2.5,mid);oval(q,x+3*s,y-2-f,1.6,1.4,cream);
  }else if(k==='shiba'){
    const pts=path([[0,0],[5,-1],[6,-5-f],[4,-8-f],[0,-8-f],[-1,-5-f],[1,-4-f]]);
    stroke(q,pts,1.65,mid);stroke(q,pts.slice(2,5),1.1,lit);
    stroke(q,pts.slice(5),1.5,cream);
  }else if(k==='labrador'){
    stroke(q,path([[0,0],[4,0],[6,-2-f*2]]),1.6,mid);
    q.set(x+6*s,y-3-f*2,lit);
  }else{
    const fluffy=k==='ragdoll',end=side?5:10;
    const pts=path([[0,0],[end-2,-1],[end,-5],[end,-9-f],[end-2,-11-f],[end-3,-11-f]]);
    stroke(q,pts,fluffy?2.3:1.6,fluffy?'#786078':mid);
    stroke(q,pts.slice(3),1.6,dark);
    for(const j of [3,7])q.rect(x+end*s-1,y-j-f,3,2,fluffy?'#9d8290':dark);
  }
  p.blit(q.outline(OUT),0,0);
}
// 0 is a balanced idle pose. 1..8 span one full stride, with opposite paws
// half a cycle apart. A paw travels back on the ground and lifts on return.
export function hasStride(id){
  const species=BREEDS[id]?.species;
  return species==='dog'||species==='cat';
}
export function motionFrame(id,cycles){
  return hasStride(id)?1+(Math.floor(cycles*8)&7):Math.floor(cycles*2)&1;
}
const travel=[3,2,0,-2,-3,-2,0,2],lift=[0,0,0,0,0,1,2,1];
function petBody(p,b,d,pose){
  const k=b.pattern,cat=b.species==='cat',side=d===2,back=d===3;
  const [dark,mid,lit]=coats[k],short=k==='corgi',fluff=k==='ragdoll';
  const phase=pose-1, rise=pose&&[1,2].includes(phase%4)?1:0;
  const x=side?14:16,y=(short?23:22)-rise;
  const wag=pose?[0,1,1,1,0,-1,-1,-1][phase]:0;
  if(!back)tail(p,k,side,wag);
  function leg(s,far){
    const hind=side?s<0:back!==far;
    const opposite=side?far:s<0;
    const offset=(hind?(cat?2:3):0)+(opposite?4:0);
    const t=(phase+offset)&7;
    const stride=pose?travel[t]:0, height=pose?lift[t]:0;
    const root=x+s*(side?5:far?2:4);
    const depth=side?0:Math.round(stride/3)*(back?-1:1);
    const u=root+(side?stride:0),v=27-height-(far?1:0)+depth;
    const joint=root+(side?Math.round(stride*.4):0)+(side&&height?(hind?-1:1):0);
    const coat=far?dark:mid;
    for(let j=-1;j<=1;j++){
      p.line(root+j,y,joint+j,v-2,coat);
      p.line(joint+j,v-2,u+j,v,coat);
    }
    oval(p,u,v,cat?1.85:2.1,1.45,far?'#ba8167':cream);
    p.rect(u-1,v+1,3,1,far?dark:'#dca27a');
  }
  for(const s of [-1,1])leg(s,true);
  oval(p,x,y,side?8.9:6.6,short?4.1:5.3,dark);
  oval(p,x,y-1,side?8.7:6.4,short?3.6:4.9,mid);
  if(side){
    p.rect(9,y-3,7,1,lit);
    oval(p,18,y+1,4.4,2.3,cream);
    if(cat&&!fluff)for(const u of [9,12,15])p.rect(u,y-4,2,u===12?4:3,dark);
  }else if(!back){
    oval(p,x,y,fluff?5.5:4.1,4.1,cream);
    p.rect(14,24,4,1,white);
  }else{
    if(short)for(const u of [13,19])oval(p,u,24,3,2.2,cream);
    if(cat&&!fluff)for(const u of [12,15,18])p.rect(u,20,2,3,dark);
    tail(p,k,false,wag);
  }
  for(const s of [-1,1])leg(s,false);
  return {head:[side?20:16,8],neck:[side?19:16,21-rise],back:[side?11:back?16:21,23-rise]};
}
function ears(p,k,x,y,side,back){
  const [dark,mid,lit]=coats[k],wide=k==='corgi',point=k==='ragdoll';
  for(const s of [-1,1]){
    const u=x+s*(side?4:k==='shiba'?5:6),v=y-(wide?11:k==='shiba'?10:9);
    if(k==='labrador')continue;
    const ear=wide?['.MMM..','MLLLM.','MLPPMM','MLPPPM','MMPPPM','MMPPPM','MMMMMM','MMMMMM']:
      k==='shiba'?['.MM...','MLMM..','MLPPM.','MLPPMM','MMPPMM','MMMMMM']:
      ['M.....','MMM...','MLMM..','MLPPM.','MMPPPM','MMMMMM'];
    const rows=s<0?ear:ear.map(row=>[...row].reverse().join(''));
    p.map(rows,u-3,v,{M:point?'#654a59':mid,L:point?'#987687':lit,P:back?dark:'#f58c84'});
  }
}
function mammal(p,b,d,f){
  const k=b.pattern,cat=b.species==='cat',side=d===2,back=d===3;
  const [dark,mid,lit]=coats[k],lab=k==='labrador',rag=k==='ragdoll',shiba=k==='shiba';
  const nod=f&&!cat&&[2,3].includes((f-1)%4)?1:0;
  const x=side?20:16,y=(k==='corgi'?14:13)-nod;
  const anchors=petBody(p,b,d,f);
  layer(p,q=>{
    ears(q,k,x,y,side,back);
    oval(q,x,y,side?7.5:9.1,7.35,dark);
    oval(q,x,y-1,side?7.35:9,6.6,mid);
    oval(q,x-2,y-5,4.5,1.9,lit);
    if(cat&&!rag){
      for(const i of [-1,0,1])q.rect(x+i*3-1,y-(i?6:7),2,i?3:5,dark);
      for(const s of [-1,1]){
        q.rect(x+s*(side?6:8)-1,y,3,1,dark);
        q.rect(x+s*(side?5:7)-1,y+2,3,1,dark);
      }
    }
    if(lab){
      for(const s of [-1,1]){
        if(side&&s===1)continue;
        const u=x+s*(side?5:8);
        oval(q,u,y,3.4,5.8,dark);oval(q,u-1,y-1,2.3,4.5,'#c88a4b');
        q.rect(u-2,y-4,2,3,mid);
      }
    }
    if(back)return;
    if(rag){
      for(const s of [-1,1])oval(q,x+s*4,y,4.15,4.8,'#806377');
      oval(q,x,y+2,2.2,4.1,white);
    }
    if(k==='corgi'){
      if(!side){q.rect(x-1,y-7,3,10,cream);q.rect(x-2,y-3,5,6,cream)}
      else q.rect(x+4,y-5,2,5,cream);
    }
    const iris=rag?'#45bafa':k==='tabby'?'#72dba7':cat?'#b87a30':'#815041';
    if(side){
      oval(q,x+5,y+3,cat?3.2:4.2,2.65,cream);
      if(!cat)q.rect(x+1,y+3,6,2,cream);
      bead(q,x+3,y,iris);
      q.rect(x+7,y+1,2,2,cat?rose:OUT);
      q.rect(x+5,y+4,2,1,dark);
      q.rect(x,y+2,2,1,rose);
      if(shiba)q.rect(x+2,y-3,3,1,cream);
      return;
    }
    if(!cat||rag){
      for(const i of [-1,1])oval(q,x+i*4,y+3,3.75,2.75,cream);
      oval(q,x,y+4,4.6,2.8,cream);
    }
    for(const i of [-1,1]){
      if(shiba||lab)q.rect(x+i*4-1,y-4,3,2,cream);
      if(cat)oval(q,x+i*2,y+3,2.6,2.1,cream);
      bead(q,x+i*4,y,iris);
      q.rect(x+i*6-1,y+3,3,1,rose);
      if(cat){q.rect(x+i*8-1,y+3,3,1,dark);q.set(x+i*8,y+5,dark)}
    }
    if(!cat){
      oval(q,x,y+3,4.2,2.8,white);
      q.rect(x-2,y+1,5,1,OUT);q.rect(x-1,y+2,3,2,OUT);
      q.set(x-1,y+1,'#906060');
      q.rect(x-2,y+4,5,1,OUT);
      if(shiba){q.set(x-3,y+3,OUT);q.set(x+3,y+3,OUT)}
      else q.rect(x-1,y+5,3,2,'#f16a74');
      return;
    }
    q.rect(x-1,y+2,3,1,'#b14d56');q.set(x,y+3,OUT);
    q.set(x-1,y+4,OUT);q.set(x+1,y+4,OUT);
  });
  anchors.head[1]=y-6;
  return anchors;
}

function hedgehog(p,b,d,f){
  const [dark,mid,lit]=coats[b.pattern],side=d===2,back=d===3;
  const x=side?14:16,y=18+f;
  for(const i of [-1,1])oval(p,x+i*5,27-(i===1?f:1-f),2.3,1.4,'#e99479');
  // Three tiers of quills, each tuft has a lit tip and a dark base.
  oval(p,x,y,10,9.1,dark);
  for(let row=0;row<3;row++){
    const count=13-row*3;
    for(let j=0;j<count;j++){
      const a=(j/(count-1)*1.36+.82)*Math.PI;
      const u=x+Math.round(Math.cos(a)*(10-row*2.5)),v=y+Math.round(Math.sin(a)*(9-row*2.6));
      const tipX=u+Math.round(Math.cos(a)*2),tipY=v+Math.round(Math.sin(a)*2);
      oval(p,u,v,2.1,2.4,mid);
      p.line(u,v,tipX,tipY,lit);p.set(tipX,tipY,cream);
      p.rect(u-1,v+1,2,1,dark);
    }
  }
  if(back){
    for(let i=-2;i<=2;i++)p.line(x+i*3-1,y+5-Math.abs(i),x+i*3,y+6-Math.abs(i),lit);
  }else{
    const cx=side?20:16,cy=y+2;
    for(const i of [-1,1]){
      if(side&&i===1)continue;
      oval(p,cx+6*i,cy-5,2.6,2.6,dark);
      oval(p,cx+6*i,cy-5,1.55,1.55,rose);
    }
    oval(p,cx,cy+1,7.6,6.1,'#d39167');
    for(const i of [-1,1])oval(p,cx+3*i,cy,4.5,5.5,cream);
    oval(p,cx+(side?5:0),cy+2,4.6,3.1,white);
    for(const i of [-1,1]){
      if(side&&i<0)continue;
      bead(p,side?cx+1:cx+i*4,cy-1,'#875035',false);
      p.rect(side?cx-2:cx+i*5-1,cy+1,3,1,rose);
    }
    const nx=side?27:cx;
    p.rect(nx-1,cy+1,3,2,OUT);p.set(nx-1,cy+1,'#ac7d68');
    if(!side)for(const i of [-1,1])oval(p,cx+i*4,cy+5,1.55,1.35,'#efb38d');
  }
  return {head:[side?19:16,y-9],neck:[side?20:16,y+5],back:[12,17]};
}
function bird(p,b,d,f){
  const k=b.pattern,[dark,mid,lit]=coats[k],side=d===2,back=d===3;
  const cock=k==='cockatiel',bud=k==='budgie',java=k==='java';
  const x=side?19:16,y=(cock?13:12)+f,cap=java?'#373047':cock?'#ffdc55':'#faee59';
  for(const i of [-1,1]){
    const u=(side?16:16)+i*3,v=28-(i===1?f:1-f);
    p.rect(u-1,24,2,4,'#d97a51');p.rect(u-1,v,4,1,'#ffac69');
  }
  if(side){
    for(let j=0;j<4;j++)p.line(3+j,25-f,15,19+j,j===0?lit:dark);
    p.line(5,25-f,14,21,mid);
  }
  oval(p,16,20+f,7.5,7.45,dark);
  oval(p,16,19+f,7.2,7.2,mid);
  if(!back)oval(p,side?19:16,21+f,5.4,5.2,java?cream:lit);
  const wing=u=>{
    oval(p,u,20+f,side?4.9:2.6,4.8,dark);
    oval(p,u,19+f,side?4.2:2.1,4,mid);
    for(let h=0;h<3;h++)p.line(u-2,18+h*2+f,u,19+h*2+f,bud?navyBlue:lit);
    if(cock)p.rect(u-1,19+f,3,3,white);
  };
  if(side)wing(13);else{wing(10);wing(22)}
  if(back){
    p.rect(14,22,5,7,dark);p.rect(15,23,2,5,mid);
  }
  layer(p,q=>{
    oval(q,x,y,7.8,6.8,java?dark:'#cc8533');
    oval(q,x,y-1,7.7,6.4,cap);
    if(cock){
      for(let i=0;i<3;i++)q.line(x-3+i*2,y-5,x-7+i*2,y-10+i,cap);
      q.line(x-3,y-6,x-5,y-8,'#f5a638');
    }
    if(bud)for(let j=0;j<3;j++){
      q.rect(x-5+j,y-4+j*2,2,1,'#727f32');
      if(!side)q.rect(x+4-j,y-4+j*2,2,1,'#727f32');
    }
    if(back){
      oval(q,x,y+2,7.1,4.3,java?cap:mid);
      if(bud)for(let j=0;j<3;j++)q.rect(x-4,y-4+j*2,9,1,navyBlue);
      return;
    }
    for(const i of [-1,1]){
      if(side&&i<0)continue;
      const u=side?x+1:x+i*4;
      if(java)oval(q,side?u-2:u,y+2,3.25,3,white);
      if(cock)oval(q,side?u-3:u+i,y+2,2.15,2.1,'#f46328');
      if(bud)q.rect(side?u-3:u-1,y+3,3,2,'#3555a8');
      bead(q,u,y-1,'#914b40',false);
    }
    const bill=side?x+7:x;
    oval(q,bill,y+1,java?3:2.3,2,java?'#ee5365':'#ec8428');
    q.rect(bill-1,y,3,1,java?'#ffaba4':'#ffc755');
    q.set(bill,y+3,'#bc4931');
    if(bud)q.rect(bill-1,y-1,3,1,'#77b4dd');
  });
  return {head:[x,Math.max(5,y-6)],neck:[x,y+7],back:[side?11:back?16:21,22]};
}
const navyBlue='#2b4660';

// The pattern follows the arc of the body, including the raised neck.
function snake(p,b,d,f){
  const k=b.pattern,[dark,mid,lit]=coats[k],side=d===2,back=d===3,king=k==='king',ball=k==='ball';
  const x=side?22:15+f,y=13+f;
  function coil(points,r){
    layer(p,q=>{
      const spine=[];
      for(let i=1;i<points.length;i++){
        const [u,v]=points[i-1],[ex,ey]=points[i];
        const steps=Math.max(Math.abs(ex-u),Math.abs(ey-v));
        for(let j=0;j<steps;j++)spine.push([u+(ex-u)*j/steps,v+(ey-v)*j/steps]);
      }
      // Sample the nearest spine point to keep bands visible at tight bends.
      for(let v=0;v<SIZE;v++)for(let u=0;u<SIZE;u++){
        let dist=r*r,index=-1;
        for(let i=0;i<spine.length;i++){
          const [sx,sy]=spine[i],dd=(sx-u)**2+(sy-v)**2;
          if(dd<=dist){dist=dd;index=i}
        }
        if(index<0)continue;
        const band=index%8,dy=v-spine[index][1];
        let color=mid;
        if(king)color=band<3?lit:mid;
        else if(ball)color=band>=5?dark:band===2&&dist<2?dark:lit;
        else color=band<2?lit:band<6&&dist<3?dark:mid;
        if(dy>1.3)color=color===lit?mid:dark;
        q.set(u,v,color);
      }
    });
  }
  stroke(p,[[20,26],[26,27],[28,24+f]],1.4,mid);
  coil([[8,24],[11,21],[20,20],[24,23],[21,26],[11,26],[7,24],[9,22],[15,22]],ball?3.1:2.7);
  coil([[14,23],[18,21],[19+f,18],[x,y+1]],2.6);
  layer(p,q=>{
    oval(q,x,y,6.5,5.2,dark);oval(q,x,y-1,6.4,4.7,mid);
    oval(q,x-1,y-4,3.4,1.3,lit);
    if(back){q.rect(x-2,y,5,2,lit);return}
    oval(q,x+(side?2:0),y+2,side?4.6:5.3,2.15,cream);
    for(const i of [-1,1]){
      if(side&&i<0)continue;
      const u=side?x+1:x+i*4;
      q.rect(u-1,y-3,3,1,lit);
      bead(q,u,y-1,king?'#96c9ed':'#ffc256');
      q.set(side?x+5:x+i,y+1,dark);
    }
    q.rect(side?x+4:x-1,y+3,3,1,dark);
  });
  if(!back&&!f){
    const a=side?x+5:x;
    p.rect(a,y+4,1,3,'#d93257');p.set(a-1,y+6,rose);p.set(a+1,y+6,rose);
  }
  return {head:[x,y-5],neck:[side?21:17,y+7],back:[15,23]};
}

// ---------------------------------------------------------------- 装扮叠加
function drawOutfit(p, o, a, d) {
  if (!a) return; const [x, y] = a; const c = o.color;
  switch (o.style) {
    case 'collar': p.rect(x - 3, y, 7, 2, c); p.set(x - 3, y + 1, '#9b2c21'); p.set(x + 3, y + 1, '#9b2c21'); break;
    case 'bell': p.rect(x - 3, y, 7, 1, '#9b4e2f'); p.rect(x - 1, y + 1, 3, 2, c); p.set(x, y + 2, '#8a621d'); break;
    case 'scarf': p.rect(x - 4, y, 9, 2, c); p.rect(x + 2, y + 2, 2, 3, '#3f7e35'); p.rect(x + 3, y + 4, 2, 2, '#3f7e35'); p.set(x - 3, y + 1, '#7dbb59'); break;
    case 'straw': p.rect(x - 5, y - 1, 11, 1, '#f5e0a0'); p.rect(x - 3, y - 4, 7, 3, c); p.rect(x - 3, y - 2, 7, 1, '#9b7439'); p.set(x, y - 3, '#d5524a'); break;
    case 'bow': p.rect(x - 3, y - 2, 3, 2, c); p.rect(x + 1, y - 2, 3, 2, c); p.rect(x, y - 1, 1, 1, '#c94e73'); break;
    case 'wreath': { const cs = ['#ffd85a', '#f57f91', '#ffffff', '#f6a649']; for (let i = -4; i <= 4; i++) { p.set(x + i, y - 1 - Math.round(Math.cos(i / 4 * 1.4) * 2), cs[(i + 4) % cs.length]); if (i % 2 === 0) p.set(x + i, y - Math.round(Math.cos(i / 4 * 1.4) * 2), '#5da449'); } break; }
    case 'satchel': p.rect(x - 2, y - 2, 5, 5, c); p.rect(x - 2, y - 2, 5, 1, '#6e4827'); p.rect(x - 1, y - 1, 3, 1, '#e8c98f'); p.set(x, y + 1, '#f2d08a'); break;
  }
}

const DRAW = { dog: mammal, cat: mammal, hedgehog, bird, snake };

export function spriteFor(breedId, dir = 0, frame = 0, outfit = null) {
  const b = BREEDS[breedId]; if (!b) return null;
  const pose=hasStride(breedId)?Math.max(0,Math.min(8,frame|0)):Number(!!frame);
  const key = breedId + '|' + dir + '|' + pose + '|' + JSON.stringify(outfit || {});
  let cv = cache.get(key); if (cv) return cv;
  let d = dir; const flip = dir === 1; if (flip) d = 2;
  const p = new P(SIZE, SIZE);
  const anchors = DRAW[b.species](p, b, d, pose);
  if (outfit) for (const slot of ['back', 'neck', 'head']) {
    const o = OUTFITS[outfit[slot]]; if (!o || o.slot !== slot || !outfitAllowed(o, b.species)) continue;
    drawOutfit(p, o, anchors[slot], d);
  }
  p.outline(OUT);
  cv = (flip ? p.flip() : p).canvas();
  cache.set(key, cv); return cv;
}

export function spriteURL(breedId, outfit = null, dir = 0, scale = 3) {
  const key = breedId + '|' + dir + '|' + JSON.stringify(outfit || {}) + '|' + scale;
  let u = urlCache.get(key); if (u) return u;
  const src = spriteFor(breedId, dir, 0, outfit); if (!src) return '';
  if (scale === 1) { u = src.toDataURL(); }
  else {
    const c = document.createElement('canvas'); c.width = SIZE * scale; c.height = SIZE * scale;
    const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(src, 0, 0, c.width, c.height);
    u = c.toDataURL();
  }
  urlCache.set(key, u); return u;
}

export function invalidate() { cache.clear(); urlCache.clear(); }
