/* Dear Wency 3.1 — lightweight original isometric garden renderer.
   Orthographic 3-D projection, canvas 2D rasterizer; no WebGL/CDN dependency. */
'use strict';
window.Garden3D = (() => {
  const W=880,H=620;
  let SCALE=27, zone=-1, plots=[], islandW=20.2,islandD=18.7;
  const flowers={
    melaleuca:{petal:'#fff9e5',light:'#ffffff',dark:'#dbcda5',center:'#e0c99c',name:'白千层',type:3},
    senna:{petal:'#f7ca35',light:'#fff2a0',dark:'#d79b23',center:'#d99b29',name:'黄槐决明',type:1},
    tabebuia:{petal:'#bd8cdf',light:'#ead5fa',dark:'#8d5db0',center:'#ffe1a5',name:'紫花风铃木',type:4},
    mussaenda:{petal:'#eea4bc',light:'#ffe2ed',dark:'#d5789d',center:'#fff6b4',name:'粉纸扇',type:5},
    jasmine:{petal:'#fffef2',light:'#ffffff',dark:'#dddfc7',center:'#f0dca0',name:'茉莉花',type:2},
    memory:{petal:'#ef91ad',light:'#ffd8e1',dark:'#c85b80',center:'#f5ca79',name:'纪念花',type:0}
  };
  function arrange(){
    const large=zone<0, cols=large?6:3, rows=cols;
    SCALE=large?27:47;islandW=large?20.2:11.0;islandD=large?18.7:10.5;
    plots=Array.from({length:cols*rows},(_,j)=>{
      const col=j%cols,row=Math.floor(j/cols);
      const i=large?j:(Math.floor(zone/2)*3+row)*6+(zone%2*3+col);
      return {i,x:(col-(cols-1)/2)*2.95,z:(row-(rows-1)/2)*2.72};
    });
  }
  arrange();
  const stageNames=['空花圃','刚刚发芽','长出新叶','含苞待放','开花啦','花香满园','盛放中','满满的花意'];
  let canvas,ctx,onSelect,state={beds:Array(36).fill(0),owners:[],species:[]},enabled=false,angle=0,hover=-1,hit=[],resizeObserver,frame=0,drag=null,flash=null;
  let yaw=Math.PI/4;
  function project(x,z,y=0){const c=Math.cos(yaw),s=Math.sin(yaw);return [W/2+SCALE*(x*c-z*s),H*.52+SCALE*(.52*(x*s+z*c)-y*.9)];}
  const depth=(x,z)=>x*Math.sin(yaw)+z*Math.cos(yaw);
  function path(points){ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();}
  function poly(points,color,stroke=null,width=1){path(points);ctx.fillStyle=color;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}}
  function line(points,color,w=1){ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.lineWidth=w;ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle=color;ctx.stroke();}
  function ellipse(x,y,rx,ry,color,rot=0){ctx.beginPath();ctx.ellipse(x,y,rx,ry,rot,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();}
  function roundRect(x,y,w,h,r,color,stroke){ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=color;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1.5;ctx.stroke();}}
  function shade(c,k){const v=c.slice(1);return '#'+[0,2,4].map(i=>Math.max(0,Math.min(255,Math.round(parseInt(v.slice(i,i+2),16)*k))).toString(16).padStart(2,'0')).join('');}
  function corners(x,z,w,d,y){return [[x-w/2,z-d/2,y],[x+w/2,z-d/2,y],[x+w/2,z+d/2,y],[x-w/2,z+d/2,y]];}
  const pp=a=>project(...a);
  function box(x,z,w,d,bottom,top,color,edge=null){
    const up=corners(x,z,w,d,top),down=corners(x,z,w,d,bottom);
    const faces=[0,1,2,3].map(i=>{let j=(i+1)%4;return {p:[up[i],up[j],down[j],down[i]].map(pp),v:depth((up[i][0]+up[j][0])/2,(up[i][1]+up[j][1])/2),color:shade(color,i%2===0?.78:.65)}});
    faces.sort((a,b)=>a.v-b.v).slice(2).forEach(f=>poly(f.p,f.color,edge));
    poly(up.map(pp),color,edge);
  }
  function flat(x,z,w,d,y,color,stroke){poly(corners(x,z,w,d,y).map(pp),color,stroke);}
  function rand(i){return ((Math.sin(i*91.721+13.7)*43758.5453)%1+1)%1;}
  function stone(x,z,r=.22){
    const p=project(x,z,.04);
    ellipse(p[0],p[1]+2,r*SCALE,.48*r*SCALE,'#648a5c66');
    ellipse(p[0],p[1],r*SCALE,.46*r*SCALE,'#e3dbb8');
    ellipse(p[0]-r*SCALE*.14,p[1]-r*SCALE*.12,r*SCALE*.68,.22*r*SCALE,'#f6edd2');
  }
  function leaf(x,y,dx,dy,size,light){
    const len=Math.hypot(dx,dy)||1,ux=dx/len,uy=dy/len,px=-uy,py=ux;
    ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+dx*.55+px*size,y+dy*.55+py*size,x+dx,y+dy);ctx.quadraticCurveTo(x+dx*.42-px*size*.70,y+dy*.42-py*size*.70,x,y);ctx.fillStyle=light?'#80ad5d':'#4e8955';ctx.fill();
    line([[x,y],[x+dx*.72,y+dy*.72]],light?'#b4cd83':'#70a66b',1.2);
  }
  function blossom(x,y,r,p,bud=false){
    if(bud){ellipse(x+1,y+2,r*.65,r*.92,p.dark,-.2);ellipse(x,y-1,r*.58,r*.87,p.petal,-.2);ellipse(x-1.8,y-3,r*.22,r*.54,p.light,-.2);return;}
    if(p.type===3){
      // Bottlebrush: a soft cylindrical cluster with radiating pale stamens.
      ellipse(x,y,r*.65,r*.95,p.dark,-.23);
      for(let k=0;k<18;k++){const a=k*2.39996, yy=y+(rand(k+11)*2-1)*r*.78, xx=x+(yy-y)*-.26;
        line([[xx,yy],[xx+Math.cos(a)*r*.61,yy+Math.sin(a)*r*.33]],p.petal,Math.max(.8,r*.09));
        ellipse(xx+Math.cos(a)*r*.61,yy+Math.sin(a)*r*.33,r*.07,r*.07,p.light);}
      return;
    }
    if(p.type===5){
      // Mussaenda is recognized by large pink, leaf-shaped bracts and tiny flowers.
      for(let k=0;k<4;k++){const a=k*Math.PI/2+.35;ellipse(x+Math.cos(a)*r*.48,y+Math.sin(a)*r*.4,r*.73,r*.34,p.dark,a);ellipse(x+Math.cos(a)*r*.48,y+Math.sin(a)*r*.4-1,r*.67,r*.31,p.petal,a);}
      ellipse(x,y,r*.25,r*.23,p.center);return;
    }
    const n=p.type===1?5:p.type===2?7:p.type===4?5:7;
    for(let i=0;i<n;i++){const a=i*2*Math.PI/n-Math.PI/2,px=x+Math.cos(a)*r*.59,py=y+Math.sin(a)*r*.51;
      ellipse(px+1,py+1,r*.56,r*.31,p.dark,a);
      ellipse(px,py-1,r*.53,r*.30,p.petal,a);
      ellipse(px-Math.cos(a)*r*.10,py-1.8,r*.30,r*.13,p.light,a);
    }
    ellipse(x,y,r*.35,r*.32,p.center);ellipse(x-r*.07,y-r*.10,r*.14,r*.12,'#fff1b8aa');
    if(p.type===1)for(let i=0;i<6;i++){const a=i*Math.PI/3;ellipse(x+Math.cos(a)*r*.17,y+Math.sin(a)*r*.15,1,1,p.dark);}
  }
  function flower(x,z,h,p,stage,seed){
    const k=SCALE/49,a=project(x,z,.34),top=project(x,z,.34+h),sway=(rand(seed)-.5)*11*k;
    top[0]+=sway;
    ellipse(a[0],a[1]+1,12*k,4*k,'#5f59343b');
    line([a,[a[0]+sway*.3,(a[1]+top[1])*.53],top],'#477f4e',Math.max(1.2,3*h*k));
    const dif=a[1]-top[1],ls=(stage>=2?Math.min(21,9+h*9):10)*k;
    leaf(a[0]+sway*.25,a[1]-dif*.38,-ls,-ls*.62,ls*.29,false);
    leaf(a[0]+sway*.4,a[1]-dif*.55,ls*.9,-ls*.64,ls*.26,true);
    if(stage>=3){leaf(a[0]+sway*.54,a[1]-dif*.73,-ls*.72,-ls*.46,ls*.21,true);}
    if(stage===1||stage===2){leaf(top[0],top[1],-ls*.7,-ls*.52,ls*.24,true);leaf(top[0],top[1],ls*.7,-ls*.52,ls*.24,false);}
    else blossom(top[0],top[1],(stage===3?10:Math.min(19,10+h*5))*k,p,stage===3);
    return top;
  }
  function fencePost(x,z){box(x,z,.12,.12,0,.52,'#f7ead0');box(x,z,.18,.18,.51,.59,'#fffae9');}
  function fence(x,z,horiz){const w=horiz?.83:.085,d=horiz?.085:.83;box(x,z,w,d,.16,.23,'#f7e7ca');box(x,z,w,d,.34,.41,'#fff0d2');fencePost(x,z);}
  function tree(x,z,seed){box(x,z,.18,.18,0,.95,'#a97953');const p=project(x,z,1.18);ellipse(p[0]+2,p[1]+12,26,15,'#477958');ellipse(p[0]-13,p[1]-5,20,23,'#679e69');ellipse(p[0]+13,p[1]-5,19,21,'#82b879');ellipse(p[0],p[1]-18,23,24,'#96c986');ellipse(p[0]-7,p[1]-26,14,12,'#b4d998');for(let j=0;j<4;j++){ellipse(p[0]+(rand(seed+j)*2-1)*18,p[1]+(rand(seed+j+12)*2-1)*20,3,3,'#f4d9a2');}}
  function pot(x,z,p){box(x,z,.34,.34,0,.31,'#c38369');box(x,z,.43,.43,.27,.34,'#d99c7d');flower(x,z,.55,p,4,37);}
  function bench(x,z){box(x-.42,z-.18,.1,.12,0,.34,'#a97b57');box(x+.42,z+.18,.1,.12,0,.34,'#a97b57');box(x,z,1.05,.46,.32,.42,'#e8c397');box(x,z-.22,1.05,.09,.42,.82,'#dcb98e');}
  function pond(x,z){const p=project(x,z,.02);line([[p[0]-35,p[1]],[p[0]+35,p[1]]],'#769c6760',25);ellipse(p[0],p[1],44,23,'#e9dfbd',-.12);ellipse(p[0],p[1]-1,39,19,'#71c0bf',-.12);ellipse(p[0]-7,p[1]-6,26,9,'#a5ded8',-.14);line([[p[0]+8,p[1]+5],[p[0]+29,p[1]+3]],'#c9f0e7',2);ellipse(p[0]-15,p[1]+3,8,4,'#7daa6d',-.2);ellipse(p[0]-15,p[1]-1,4,3,'#ffc7d7');}
  function cat(x,z){
    const p=project(x,z,.03),k=Math.max(.65,SCALE/49),cx=p[0],cy=p[1];
    ellipse(cx,cy+2,19*k,7*k,'#648a5c72');
    ellipse(cx+13*k,cy-3*k,12*k,5*k,'#be8a48',-.35);
    ellipse(cx,cy-11*k,13*k,15*k,'#d4a468');
    ellipse(cx-1*k,cy-8*k,8*k,11*k,'#f0d7ac');
    ellipse(cx,cy-29*k,16*k,14*k,'#e3b67b');
    poly([[cx-13*k,cy-34*k],[cx-12*k,cy-46*k],[cx-3*k,cy-37*k]],'#c89555');
    poly([[cx+4*k,cy-37*k],[cx+13*k,cy-45*k],[cx+14*k,cy-33*k]],'#c89555');
    poly([[cx-10*k,cy-36*k],[cx-10*k,cy-42*k],[cx-5*k,cy-37*k]],'#f4c4ad');
    poly([[cx+7*k,cy-37*k],[cx+12*k,cy-41*k],[cx+12*k,cy-35*k]],'#f4c4ad');
    ellipse(cx-6*k,cy-30*k,4*k,4.6*k,'#75965d');ellipse(cx+6*k,cy-30*k,4*k,4.6*k,'#75965d');
    ellipse(cx-6*k,cy-30*k,1.6*k,3.1*k,'#38423a');ellipse(cx+6*k,cy-30*k,1.6*k,3.1*k,'#38423a');
    ellipse(cx-6.8*k,cy-31*k,1*k,1*k,'#fff');ellipse(cx+5.2*k,cy-31*k,1*k,1*k,'#fff');
    ellipse(cx-4*k,cy-23*k,5*k,4*k,'#fff1db');ellipse(cx+4*k,cy-23*k,5*k,4*k,'#fff1db');
    ellipse(cx,cy-25*k,2*k,1.5*k,'#b67f70');
    ellipse(cx-5*k,cy-1*k,5*k,3*k,'#f3d3a1');ellipse(cx+5*k,cy-1*k,5*k,3*k,'#f3d3a1');
    roundRect(cx-23*k,cy+7*k,46*k,22*k,8*k,'#fff8e8','#c9b58f');ctx.font='bold '+(14*k)+'px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#906740';ctx.fillText('豆豆',cx,cy+18*k);
  }
  function plot(p,stage){
    const {x,z,i}=p,col=flowers[state.species?.[i]]||flowers.memory,k=SCALE/49;
    const top=corners(x,z,2.53,2.23,.34).map(pp), base=project(x,z,.34);
    // Raised wooden edge and textured soil.
    flat(x,z,2.79,2.48,0,'#77986570');
    box(x,z,2.53,2.23,0,.28,'#c8a47e','#ae8865');
    box(x,z,2.61,2.31,.28,.36,i===hover?'#fae4a9':'#e0c49a','#bfa47d');
    flat(x,z,2.32,2.02,.365,'#967455','#7e624a');
    for(let j=0;j<4;j++){
      const zz=z-.71+j*.48;
      line([project(x-1.07,zz,.37),project(x+1.07,zz,.37)],'#785a4566',2.3);
      line([project(x-1.04,zz-.065,.37),project(x+1.05,zz-.065,.37)],'#aa8d6c99',1.7);
    }
    for(let j=0;j<19;j++){const q=project(x+(rand(i*100+j)*2-1)*1.02,z+(rand(i*100+j+25)*2-1)*.86,.375);ellipse(q[0],q[1],1.5,1,'#c9a58399');}
    let plantTops=[];
    if(stage>0){
      const pts=stage===1?[[0,0]]:stage===2?[[0,0],[-.48,.38]]:stage===3?[[0,-.2],[-.50,.42],[.48,.35]]:stage===4?[[0,0]]:stage===5?[[-.52,-.28],[.55,.28]]:stage===6?[[-.62,-.25],[.45,-.42],[.12,.54]]:[[-.68,-.48],[.1,-.56],[.65,-.05],[-.42,.53],[.42,.53]];
      pts.sort((a,b)=>depth(x+a[0],z+a[1])-depth(x+b[0],z+b[1])).forEach((q,j)=>{
        const h=stage===1?.29:stage===2?.58:stage===3?.78+rand(i+j)*.2:1.0+rand(i*12+j)*.43+(stage>=6?.12:0);
        plantTops.push(flower(x+q[0],z+q[1],h,col,stage,i*9+j));});
    }else{
      ctx.save();ctx.globalAlpha=.8;const a=project(x,z,.39);
      ellipse(a[0],a[1],19*k,10*k,'#cbb391');line([[a[0]-8*k,a[1]],[a[0]+8*k,a[1]]],'#fff0cf',2);line([[a[0],a[1]-6*k],[a[0],a[1]+6*k]],'#fff0cf',2);ctx.restore();
    }
    // A little numbered sign at the front, facing the camera.
    const front=top.reduce((a,b)=>b[1]>a[1]?b:a), sx=front[0],sy=front[1]+1;
    roundRect(sx-17*k,sy-15*k,34*k,23*k,8*k,'#fff8e6','#c9b58f');
    ctx.fillStyle='#78614c';ctx.font='bold '+(14*k)+'px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(i+1),sx,sy-3*k);
    hit.push({i,polygon:top,base,heads:plantTops,sign:[sx,sy]});
  }
  function draw(){
    if(!ctx)return;if(frame)cancelAnimationFrame(frame);frame=0;hit=[];ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);ctx.clearRect(0,0,W,H);
    const bg=ctx.createLinearGradient(0,0,0,H);bg.addColorStop(0,'#e6f1ed');bg.addColorStop(.57,'#f3f0da');bg.addColorStop(1,'#f7e8df');ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
    const halo=ctx.createRadialGradient(W*.47,H*.43,5,W*.47,H*.43,380);halo.addColorStop(0,'#fff9df99');halo.addColorStop(1,'#fff9df00');ctx.fillStyle=halo;ctx.fillRect(0,0,W,H);
    ellipse(W/2+4,H*.75,326,110,'#a78d7750');ellipse(W/2+4,H*.75,285,91,'#927e5733');
    box(0,0,islandW,islandD,-.65,-.22,'#a78060','#8d6b54');
    box(0,0,islandW+.06,islandD+.06,-.22,0,'#9eba79','#8aa467');
    flat(0,0,islandW-.4,islandD-.4,.011,'#a8c586');
    const hx=islandW/2,hz=islandD/2;
    for(let j=0;j<120;j++){const x=(rand(j+400)*2-1)*(hx-.25),z=(rand(j+700)*2-1)*(hz-.25),p=project(x,z,.024);line([p,[p[0]+(rand(j)-.5)*4,p[1]-2-rand(j+2)*2]],j%2?'#90b577':'#bed6a1',1.2);}
    for(let x=-hx+.6;x<hx-.4;x+=.88){stone(x,hz-.55,.21);stone(x,-hz+.55,.19);}
    for(let z=-hz+.9;z<hz-.5;z+=.9)stone(-hx+.55,z,.18);
    if(zone<0){for(let x=-hx+.6;x<hx-.4;x+=1.1)stone(x,0,.16);for(let z=-hz+.6;z<hz-.4;z+=1.0)stone(0,z,.16);}
    const objects=[];
    const add=(x,z,f)=>objects.push({d:depth(x,z),f});
    plots.forEach(p=>add(p.x,p.z,()=>plot(p,state.beds[p.i]||0)));
    add(-hx+.6,-hz+.6,()=>tree(-hx+.6,-hz+.6,19));
    add(hx-.6,-hz+.6,()=>tree(hx-.6,-hz+.6,41));
    add(-hx+.6,hz*.18,()=>pond(-hx+.6,hz*.18));
    add(hx-.6,hz*.05,()=>bench(hx-.6,hz*.05));
    add(-hx+.7,hz-.5,()=>pot(-hx+.7,hz-.5,flowers.jasmine));
    add(hx-.7,hz-.55,()=>cat(hx-.7,hz-.55));
    for(let x=-hx+.65;x<hx-.3;x+=1.2){let px=x;add(px,-hz+.15,()=>fence(px,-hz+.15,true));}
    for(let z=-hz+.65;z<hz-.3;z+=1.2){let pz=z;add(-hx+.15,pz,()=>fence(-hx+.15,pz,false));}
    objects.sort((a,b)=>a.d-b.d).forEach(o=>o.f());
    if(flash&&Date.now()-flash.start<650){const h=hit.find(x=>x.i===flash.i);if(h){let t=(Date.now()-flash.start)/650;ctx.globalAlpha=1-t;for(let j=0;j<8;j++){let a=j*Math.PI/4;ellipse(h.base[0]+Math.cos(a)*(15+42*t),h.base[1]-35*t+Math.sin(a)*(8+22*t),3,4,flash.kind==='water'?'#8fd8f3':'#fff2b5');}ctx.globalAlpha=1;}frame=requestAnimationFrame(draw);}else flash=null;
  }
  function size(){if(!canvas)return;const r=canvas.getBoundingClientRect();if(r.width<2)return;const dpr=Math.min(window.devicePixelRatio||1,2);canvas.width=Math.max(320,Math.round(r.width*dpr));canvas.height=Math.round(canvas.width*H/W);draw();}
  function inside(pt,poly){let b=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],c=poly[j];if((a[1]>pt[1])!==(c[1]>pt[1])&&pt[0]<(c[0]-a[0])*(pt[1]-a[1])/(c[1]-a[1])+a[0])b=!b;}return b;}
  function pointer(e){const r=canvas.getBoundingClientRect();return [(e.clientX-r.left)*W/r.width,(e.clientY-r.top)*H/r.height];}
  function pick(pt){
    for(let j=hit.length-1;j>=0;j--){const h=hit[j];if(h.heads.some(p=>Math.hypot(pt[0]-p[0],pt[1]-p[1])<24*SCALE/49))return h.i;if(inside(pt,h.polygon)||Math.hypot(pt[0]-h.sign[0],pt[1]-h.sign[1])<12*SCALE/49)return h.i;}
    return -1;
  }
  function init(el,cb){
    canvas=el;onSelect=cb;ctx=canvas.getContext('2d');
    if(!ctx)return false;
    // Compatibility for older mobile Canvas implementations.
    if(!ctx.roundRect)ctx.roundRect=function(x,y,w,h,r){r=Math.min(r,w/2,h/2);this.moveTo(x+r,y);this.arcTo(x+w,y,x+w,y+h,r);this.arcTo(x+w,y+h,x,y+h,r);this.arcTo(x,y+h,x,y,r);this.arcTo(x,y,x+w,y,r);};
    canvas.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'){let i=pick(pointer(e));if(hover!==i){hover=i;canvas.style.cursor=i>=0&&enabled?'pointer':'default';draw();}}});
    canvas.addEventListener('pointerleave',()=>{hover=-1;draw();});
    canvas.addEventListener('click',e=>{if(!enabled)return;const i=pick(pointer(e));if(i>=0)onSelect(i);});
    if(window.ResizeObserver){resizeObserver=new ResizeObserver(size);resizeObserver.observe(canvas);}else window.addEventListener('resize',size);
    size();return true;
  }
  function update(next,canAct){const old=state;state=next;enabled=canAct;
    if(old&&old!==next){const i=next.beds.findIndex((v,j)=>v>(old.beds[j]||0));if(i>=0){flash={i,start:Date.now(),kind:old.beds[i]?'water':'plant'};}}
    if(canvas){if(canvas.getBoundingClientRect().width>2&&canvas.width===300)size();else{if(frame)cancelAnimationFrame(frame);draw();}}
  }
  function rotate(){if(!ctx)return;angle=(angle+1)%4;yaw=Math.PI/4+angle*Math.PI/2;hover=-1;draw();}
  function setZone(i){zone=Number(i);if(![-1,0,1,2,3].includes(zone))zone=-1;arrange();hover=-1;draw();}
  return {init,update,rotate,setZone,stageNames,flowerNames:Object.fromEntries(Object.entries(flowers).map(([k,v])=>[k,v.name]))};
})();
