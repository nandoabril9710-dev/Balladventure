'use strict';
/* Orthographic overhead renderer. x/y are screen directions; height affects physics,
   material and falling effects, never the direction of the player's input. */
const elevate=(x,y,z=0)=>[x,y];
const zones=[
 ['#527d88','#b5d5d4','#eaf3e8','#bfd2cf','#527683','#f5fff2','#f28958'],
 ['#697e9b','#c5ceda','#f1eee4','#c5cfda','#6b7e98','#fff9ec','#fc9b71'],
 ['#708b89','#cbdcd1','#f6f0df','#d1d7c9','#798b82','#ffffee','#e78e62'],
 ['#507f87','#badbd5','#e9f5e9','#b4d2ce','#497b80','#f3fff4','#efb65d'],
 ['#a77e76','#e4c7b7','#fff2e2','#ddc6b6','#9c7d76','#fff9ed','#ec8368'],
 ['#617e9e','#c6d4e0','#eff3f4','#b7ccda','#677e9e','#ffffff','#f29b6e']
];
const cityPal=[zones[4],zones[3],zones[5]];
let camera=null,projection=null,isoLayout=null,isoLayoutDirty=true,observedCanvas;
let isoCache=new WeakMap();
function resetCamera(){camera=null;}
function canvasLayout(canvas){
 if(canvas!==observedCanvas){
  observedCanvas=canvas;isoLayoutDirty=true;
  const dirty=()=>{isoLayoutDirty=true;};
  if(typeof ResizeObserver==='function'){
   const observer=new ResizeObserver(dirty);
   for(const id of ['board','hud-top','hud-bottom']){const el=document.getElementById(id);if(el)observer.observe(el);}
  }
  window.addEventListener('resize',dirty,{passive:true});
 }
 if(!isoLayoutDirty&&isoLayout)return isoLayout;
 const rect=canvas.getBoundingClientRect(),cw=Math.max(1,rect.width),ch=Math.max(1,rect.height);
 const d=Math.min(2,window.devicePixelRatio||1,1450/Math.max(cw,ch));
 const width=Math.max(1,Math.round(cw*d)),height=Math.max(1,Math.round(ch*d));
 const topHUD=document.getElementById('hud-top').getBoundingClientRect(),bottomHUD=document.getElementById('hud-bottom').getBoundingClientRect();
 let top=Math.max(0,(topHUD.bottom-rect.top+12)*d),bottom=Math.min(height,(bottomHUD.top-rect.top-12)*d);
 if(bottom-top<60*d){top=height*.3;bottom=height*.75;}
 if(!isoLayout||width!==isoLayout.width||height!==isoLayout.height||Math.abs(top-isoLayout.top)>.5||Math.abs(bottom-isoLayout.bottom)>.5){
  isoCache=new WeakMap();if(canvas.width!==width)canvas.width=width;if(canvas.height!==height)canvas.height=height;
  isoLayout={width,height,top,bottom,d};
 }
 isoLayoutDirty=false;return isoLayout;
}
function stroke(c,a,b,color,width=1){c.beginPath();c.moveTo(...a);c.lineTo(...b);c.strokeStyle=color;c.lineWidth=width;c.stroke();}
function poly(c,points,fill,edge=null,width=1){
 c.beginPath();c.moveTo(...points[0]);for(let i=1;i<points.length;i++)c.lineTo(...points[i]);c.closePath();
 if(fill){c.fillStyle=fill;c.fill();}if(edge){c.strokeStyle=edge;c.lineWidth=width;c.lineJoin='round';c.stroke();}
}
function roundBox(c,x,y,w,h,r,fill,edge=null,line=1){
 c.beginPath();c.roundRect(x,y,w,h,r);if(fill){c.fillStyle=fill;c.fill();}if(edge){c.lineWidth=line;c.strokeStyle=edge;c.stroke();}
}
function ring(c,x,y,r,color,width=1,start=0,end=Math.PI*2){c.beginPath();c.arc(x,y,r,start,end);c.strokeStyle=color;c.lineWidth=width;c.stroke();}
function arrow(c,x,y,dx,dy,size,color,width=2){
 const nx=-dy,ny=dx;c.lineCap='round';
 c.beginPath();c.moveTo(x-dx*size*.42+nx*size*.45,y-dy*size*.42+ny*size*.45);c.lineTo(x+dx*size*.2,y+dy*size*.2);c.lineTo(x-dx*size*.42-nx*size*.45,y-dy*size*.42-ny*size*.45);c.strokeStyle=color;c.lineWidth=width;c.stroke();
}
function makeScene(level,index,layout){
 const cells=[],lookup=new Set(),big=!!level.ramps,pal=big?cityPal[level.theme]:zones[index%zones.length];
 for(let y=0;y<level.m.length;y++)for(let x=0;x<level.m[y].length;x++){const tile=level.m[y][x];if(tile!=='.'){cells.push({x,y,tile});lookup.add(x+','+y);}}
 const minX=Math.min(...cells.map(a=>a.x)),minY=Math.min(...cells.map(a=>a.y));
 const maxX=Math.max(...cells.map(a=>a.x))+1,maxY=Math.max(...cells.map(a=>a.y))+1;
 const {width,height,top,bottom,d}=layout;
 const scale=big?Math.min(60*d,Math.max(34*d,Math.min(width*.135,(bottom-top)*.175)),2900/(maxX-minX+2),2300/(maxY-minY+2)):
  Math.min((width-36*d)/(maxX-minX+.55),(bottom-top-18*d)/(maxY-minY+.55),100*d);
 const ox=big?(1-minX)*scale:width*.5-(minX+maxX)*scale*.5;
 const oy=big?(1-minY)*scale:(top+bottom)*.5-(minY+maxY)*scale*.5;
 const pr=(x,y,z=0)=>[ox+x*scale,oy+y*scale];
 const sky=document.createElement('canvas');sky.width=width;sky.height=height;const b=sky.getContext('2d');
 const bg=b.createLinearGradient(0,0,width,height);bg.addColorStop(0,pal[1]);bg.addColorStop(.55,pal[0]);bg.addColorStop(1,pal[4]);b.fillStyle=bg;b.fillRect(0,0,width,height);
 // Soft studio pools and large machined rings keep the environment tactile and quiet.
 const glow=b.createRadialGradient(width*.12,height*.18,0,width*.12,height*.18,height*.8);glow.addColorStop(0,'#f0fff254');glow.addColorStop(1,'#e8fff000');b.fillStyle=glow;b.fillRect(0,0,width,height);
 b.save();b.translate(width*.94,height*.56);b.strokeStyle='#eafff31a';
 for(const r of [.27,.39,.53]){b.lineWidth=(r===.39?13:1)*d;ring(b,0,0,Math.max(width,height)*r,'#edfff31a',b.lineWidth);}
 b.restore();
 let seed=3217+index*731;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 for(let i=0;i<160;i++){b.fillStyle=i%3?'#effff207':'#2749570d';b.fillRect(rand()*width,rand()*height,1.2*d,1.2*d);}
 // Recessed laboratory panels at the periphery, rather than a distracting grid.
 b.save();b.translate(width*.11,height*.68);b.rotate(-.12);
 for(let i=0;i<5;i++)roundBox(b,0,i*15*d,65*d,5*d,2*d,'#254e5f0c');b.restore();
 const terrain=document.createElement('canvas');terrain.width=big?Math.ceil((maxX-minX+2)*scale):width;terrain.height=big?Math.ceil((maxY-minY+2)*scale):height;
 const c=terrain.getContext('2d'),dep=Math.max(4*d,scale*.12);
 // One silhouette receives the shadow so adjacent cells never cast seams.
 c.save();c.shadowColor='#193d5260';c.shadowBlur=scale*.32;c.shadowOffsetY=scale*.28;
 for(const {x,y} of cells){const [u,v]=pr(x,y);c.fillStyle='#365565';c.fillRect(u-.5,v-.5,scale+1,scale+dep+1);}c.restore();
 for(const {x,y} of cells){const [u,v]=pr(x,y);c.fillStyle='#4b6872';c.fillRect(u,v+dep,scale,scale);}
 for(const {x,y,tile} of cells){
  const [u,v]=pr(x,y),s=scale,h=terrainHeight(level,x+.5,y+.5);
  const slope=big&&(Math.abs(terrainHeight(level,x+1,y+.5)-terrainHeight(level,x,y+.5))+Math.abs(terrainHeight(level,x+.5,y+1)-terrainHeight(level,x+.5,y))>.08);
  const face=c.createLinearGradient(u,v,u+s,v+s);face.addColorStop(0,slope?'#f7dfbd':pal[2]);face.addColorStop(1,slope?'#d7bf9e':pal[3]);
  c.fillStyle=face;c.fillRect(u-.35,v-.35,s+.7,s+.7);
  // Glazed ceramic panel with a restrained bevel, milled grooves and recessed screws.
  roundBox(c,u+s*.045,v+s*.045,s*.91,s*.91,s*.08,null,'#56727e29',Math.max(.65,d*.65));
  stroke(c,[u+s*.13,v+s*.08],[u+s*.87,v+s*.08],'#ffffff85',Math.max(.8,d));
  if(tile==='F'&&(x+y*3)%4===0){
   for(let k=0;k<3;k++)stroke(c,[u+s*.26,v+s*(.35+k*.13)],[u+s*.74,v+s*(.35+k*.13)],'#6a899b1b',Math.max(.6,s*.013));
  }
  if((x*3+y)%3===0){for(const [a,b] of [[.12,.12],[.88,.88]]){c.beginPath();c.arc(u+s*a,v+s*b,Math.max(.6,s*.018),0,7);c.fillStyle='#45667752';c.fill();}}
  if(slope){
   const ax=terrainHeight(level,x+1,y+.5)-terrainHeight(level,x,y+.5),ay=terrainHeight(level,x+.5,y+1)-terrainHeight(level,x+.5,y);
   const dx=Math.abs(ax)>Math.abs(ay)?-Math.sign(ax):0,dy=dx?0:-Math.sign(ay);
   arrow(c,u+s*.5,v+s*.52,dx,dy,s*.23,'#a47e4660',Math.max(1,s*.035));
  }
  if(tile==='<'||tile==='>'||tile==='^'){
   const dx=tile==='<'?-1:tile==='>'?1:0,dy=tile==='^'?-1:0;
   roundBox(c,u+s*.1,v+s*.1,s*.8,s*.8,s*.13,'#e49a4e33');
   for(const k of [-.17,.17])arrow(c,u+s*(.5+dx*k),v+s*(.5+dy*k),dx,dy,s*.25,'#ae7542',Math.max(1,s*.045));
  }
  // Only exposed rims receive a rail; gaps stay physically and visually open.
  const edges=[[-1,0,[u,v],[u,v+s]],[1,0,[u+s,v],[u+s,v+s]],[0,-1,[u,v],[u+s,v]],[0,1,[u,v+s],[u+s,v+s]]];
  for(const [dx,dy,a,b] of edges)if(!lookup.has((x+dx)+','+(y+dy))){
   stroke(c,a,b,'#375b6c',Math.max(2,s*.075));stroke(c,a,b,'#f7fff0',Math.max(1,s*.026));
   if((x+y)%3===0){const aa=[a[0]+(b[0]-a[0])*.35,a[1]+(b[1]-a[1])*.35],bb=[a[0]+(b[0]-a[0])*.65,a[1]+(b[1]-a[1])*.65];stroke(c,aa,bb,pal[6],Math.max(2,s*.07));}
  }
 }
 let map;
 if(big){
  map=document.createElement('canvas');map.width=105;map.height=85;const m=map.getContext('2d'),q=Math.min(91/level.m[0].length,71/level.m.length);
  roundBox(m,0,0,105,85,12,'#e9f5efed','#234f5b33');
  for(const {x,y,tile} of cells){m.fillStyle=tile==='P'?'#d89d66':tile==='C'?'#58a497':'#8ba8b1';m.fillRect(7+x*q,7+y*q,q+.25,q+.25);}
 }
 const scene={pr,scale,cells,sky,terrain,pal,layout,big,map,objects:cells.filter(a=>'SRQCGJKBP'.includes(a.tile))};isoCache.set(level,scene);return scene;
}
function disc(c,s,x,y,z,r,fill,edge=null,width=1.5){
 const [u,v]=s.pr(x,y,z);c.beginPath();c.arc(u,v,r*s.scale,0,Math.PI*2);
 if(fill){c.fillStyle=fill;c.fill();}if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke();}
}
function marker(c,s,x,y,tile,t,active){
 const [u,v]=s.pr(x,y),r=s.scale*.33,relay=tile==='R'||tile==='Q',exit=tile==='C';
 const color=active?'#5db2a1':relay?'#be82ae':exit?'#4fa799':'#6b94ba';
 c.save();c.shadowColor='#28465838';c.shadowOffsetY=r*.12;c.shadowBlur=r*.15;
 const base=c.createLinearGradient(u-r,v-r,u+r,v+r);base.addColorStop(0,'#f9fbec');base.addColorStop(.5,'#b8cbd0');base.addColorStop(1,'#819da8');
 roundBox(c,u-r,v-r,r*2,r*2,r*.35,base,'#496b7d',Math.max(1,s.scale*.025));c.restore();
 disc(c,s,x,y,0,.26,'#314f60',color,Math.max(1,s.scale*.035));disc(c,s,x,y,0,.20,color);
 if(exit){
  ring(c,u,v,r*.91,'#f5ffe9',Math.max(1,s.scale*.025));
  c.save();c.translate(u,v);c.rotate(t*.65);
  ring(c,0,0,r*.71,'#e8ffe9',Math.max(1,s.scale*.045),-.1,1.2);ring(c,0,0,r*.71,'#e8ffe9',Math.max(1,s.scale*.045),Math.PI-.1,Math.PI+1.2);c.restore();
  c.fillStyle='#f6ffec';c.beginPath();c.moveTo(u-r*.22,v);c.lineTo(u-r*.05,v+r*.16);c.lineTo(u+r*.25,v-r*.18);c.lineWidth=Math.max(1,s.scale*.045);c.strokeStyle='#f6ffec';c.stroke();
  // A finish-line inlay distinguishes the collector from the start and checkpoints.
  const check=r*.24;
  for(let row=0;row<2;row++)for(let col=0;col<6;col++){
   c.fillStyle=(row+col)%2?'#287e73':'#f7fff0';
   c.fillRect(u-check*3+col*check,v+r*.54+row*check,check+.2,check+.2);
  }
 }else if(relay){
  c.fillStyle=active?'#eaffdc':'#fff0ff';c.font='800 '+Math.max(7,s.scale*.14)+'px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillText(active?'ON':'−25',u,v);
  for(let k=0;k<4;k++){const a=k*Math.PI*.5;c.fillStyle=active?'#9be6ba':'#e0a4d3';c.beginPath();c.arc(u+Math.cos(a)*r*.84,v+Math.sin(a)*r*.84,s.scale*.026,0,7);c.fill();}
 }else{
  const a=s.scale*.12;arrow(c,u,v,0,-1,a*1.4,'#f7fffa',Math.max(1,a*.2));
 }
}
function checkpointMarker(c,s,x,y,t,on){
 const [u,v]=s.pr(x,y),r=s.scale*.31,color=on?'#63b690':'#598bc8';
 c.save();c.translate(u,v);c.rotate(Math.PI*.25);roundBox(c,-r,-r,r*2,r*2,r*.22,'#f5f8ee','#5d7e8a',s.scale*.035);roundBox(c,-r*.73,-r*.73,r*1.46,r*1.46,r*.13,color);c.restore();
 ring(c,u,v,r*.5,'#e9fff5',Math.max(1,s.scale*.035));
 if(on){c.strokeStyle='#f5fff5';c.lineWidth=s.scale*.04;c.beginPath();c.moveTo(u-r*.24,v);c.lineTo(u-r*.05,v+r*.17);c.lineTo(u+r*.25,v-r*.2);c.stroke();}
 else{ring(c,u,v,r*(1.25+.08*Math.sin(t*3)),'#cbefff70',Math.max(1,s.scale*.025));}
}
function drawGate(c,s,x,y,closed,t){
 const [u,v]=s.pr(x,y),size=s.scale*.79;
 if(!closed){roundBox(c,u-size*.5,v-size*.5,size,size,size*.17,'#85bb9c24','#5e9e8070',s.scale*.025);return;}
 c.save();c.shadowColor='#4d455449';c.shadowBlur=size*.12;c.shadowOffsetY=size*.09;
 const g=c.createLinearGradient(u,v-size*.5,u,v+size*.5);g.addColorStop(0,'#ffc398');g.addColorStop(.48,'#e88a65');g.addColorStop(1,'#b15b52');roundBox(c,u-size*.5,v-size*.5,size,size,size*.15,g,'#874b49',s.scale*.035);c.restore();
 c.save();c.beginPath();c.roundRect(u-size*.42,v-size*.42,size*.84,size*.84,size*.1);c.clip();
 for(let i=-2;i<4;i++)stroke(c,[u-size+i*size*.34,v-size*.55],[u+i*size*.34,v+size*.55],'#783f4c52',size*.13);c.restore();
 ring(c,u,v,size*.17,'#fff4d5',s.scale*.04);stroke(c,[u-size*.1,v],[u+size*.1,v],'#fff4d5',s.scale*.04);
}
function jewel(c,s,x,y,t){
 const [u,v]=s.pr(x,y),r=s.scale*.20;
 disc(c,s,x,y,0,.31,'#8acabd20','#609b8f80');
 c.save();c.translate(u,v);c.rotate(Math.sin(t*2+x)*.13);c.shadowBlur=r*.35;c.shadowColor='#447a6850';c.shadowOffsetY=r*.3;
 const g=c.createLinearGradient(-r,-r,r,r);g.addColorStop(0,'#fbffd6');g.addColorStop(.4,'#b5eab1');g.addColorStop(1,'#58a78b');roundBox(c,-r,-r,r*2,r*2,r*.55,g,'#477e70',Math.max(1,r*.1));c.restore();
 stroke(c,[u-r*.44,v],[u+r*.44,v],'#f5ffda',Math.max(1,r*.16));stroke(c,[u,v-r*.44],[u,v+r*.44],'#f5ffda',Math.max(1,r*.16));
}
function fluid(c,s,x,y,z,r,dx,dy,t,sp=0,shear=0,lipX=0,lipY=0,fall=0,skin=null){
 if(r<.008)return;const [u,v]=s.pr(x,y,z),speed=Math.min(1,Math.hypot(dx,dy)/4.2),R=r*s.scale,angle=Math.atan2(dy,dx),lip=Math.atan2(lipY,lipX);
 c.save();c.translate(u,v);c.scale(1-Math.min(.6,fall*.5),1-Math.min(.6,fall*.5));
 const stretch=1+speed*.23,flat=1-speed*.13;
 const outline=new Path2D();
 for(let i=0;i<=64;i++){
  const a=i*Math.PI/32,front=Math.cos(a-angle),stretchR=1/Math.sqrt((front*front)/(stretch*stretch)+(1-front*front)/(flat*flat));
  const wave=.018*Math.sin(a*3+t*3.4)+(.012+sp*.025)*Math.sin(a*4-t*5);
  const edge=1+Math.max(0,Math.cos(a-lip))**8*shear*.42;
  const k=i*0.5,shape=skin?.length===32?skin[Math.floor(k)%32]*(1-k%1)+skin[(Math.floor(k)+1)%32]*(k%1):(stretchR+wave)*edge;
  const rr=R*shape,px=Math.cos(a)*rr,py=Math.sin(a)*rr;
  if(i===0)outline.moveTo(px,py);else outline.lineTo(px,py);
 }
 outline.closePath();
 // Chrome is rendered as a coherent reflected studio environment: bright ceiling,
 // blue horizon, dark lower wall and a narrow warm floor bounce. No image assets.
 const g=c.createLinearGradient(-R*.2,-R,R*.35,R);
 g.addColorStop(0,'#fbfff5');g.addColorStop(.16,'#effffb');g.addColorStop(.31,'#b4d9e2');g.addColorStop(.41,'#517c93');g.addColorStop(.46,'#253d5d');g.addColorStop(.50,'#effbff');g.addColorStop(.57,'#b2d5dd');g.addColorStop(.73,'#42647f');g.addColorStop(.88,'#1d3e59');g.addColorStop(.96,'#87b7c5');g.addColorStop(1,'#d6e8dd');
 c.fillStyle=g;c.fill(outline);
 c.save();c.clip(outline);
 const radial=c.createRadialGradient(-R*.30,-R*.4,R*.05,0,0,R*1.2);radial.addColorStop(0,'#ffffff00');radial.addColorStop(.65,'#26496b00');radial.addColorStop(1,'#061d4570');c.fillStyle=radial;c.fillRect(-R*2,-R*2,R*4,R*4);
 // Reflected softboxes, offset subtly by the velocity for a rolling liquid surface.
 c.save();c.translate(-dx*R*.025,-dy*R*.025);c.rotate(-.3);
 c.fillStyle='#ffffffc7';c.beginPath();c.ellipse(-R*.24,-R*.51,R*.5,R*.14,0,0,7);c.fill();
 c.fillStyle='#ffffff5c';c.beginPath();c.ellipse(R*.64,-R*.05,R*.08,R*.41,.16,0,7);c.fill();
 c.strokeStyle='#e7fff5b8';c.lineWidth=Math.max(.7,R*.065);c.beginPath();c.ellipse(0,R*.23,R*.83,R*.55,0,.24,2.75);c.stroke();
 c.strokeStyle='#f6c49b80';c.lineWidth=R*.06;c.beginPath();c.ellipse(-R*.2,R*.36,R*.86,R*.58,.15,.4,2.1);c.stroke();c.restore();c.restore();
 c.strokeStyle='#e6ffed';c.lineWidth=Math.max(.7,R*.035);c.stroke(outline);c.restore();
}
function renderIso(c,world){
 const {t,level,index,p,particles,trail,pickups,fired,beads,state,radius:r,take,visited,elapsed,guide,activeObject}=world;
 const layout=canvasLayout(c.canvas),base=isoCache.get(level)||makeScene(level,index,layout);c.drawImage(base.sky,0,0);
 let tx=0,ty=0;
 if(base.big){
  const [x,y]=base.pr(p.x,p.y),targetX=layout.width*.5-x,targetY=(layout.top+layout.bottom)*.5-y;
  if(!camera||camera.base!==base)camera={base,x:targetX,y:targetY,t};
  const dt=Math.min(.05,Math.max(0,t-camera.t)),a=1-Math.exp(-dt*8.5);
  camera.x+=(targetX-camera.x)*a;camera.y+=(targetY-camera.y)*a;camera.t=t;tx=camera.x;ty=camera.y;
 }
 const raw=(x,y,z=0)=>{const q=base.pr(x,y,z);return[q[0]+tx,q[1]+ty];},s={...base,pr:raw};
 const box=c.canvas.getBoundingClientRect(),sx=box.width/layout.width,sy=box.height/layout.height;
 const screen=([x,y])=>[box.left+x*sx,box.top+y*sy];
 projection={world:(x,y,z)=>screen(raw(x,y,z)),object:(o,z)=>screen(raw(o.x,o.y,z)),scale:base.scale*sx,minY:layout.top*sy};
 c.drawImage(base.terrain,tx,ty);
 // Soft contacts and short wet traces ground the liquid without obscuring the track.
 for(const a of trail)if(take(a.x,a.y)!=='.'){c.globalAlpha=Math.max(0,a.t*.13);disc(c,s,a.x,a.y,0,a.r*(.4+a.t),'#51819c');}c.globalAlpha=1;
 for(const {x,y,tile} of base.objects){
  const [u,v]=raw(x+.5,y+.5);if(u< -90||u>layout.width+90||v< -90||v>layout.height+90)continue;
  const xx=x+.5,yy=y+.5;
  if(activeObject?.t===tile&&activeObject.x===xx&&activeObject.y===yy){ring(c,u,v,s.scale*(.43+.012*Math.sin(t*5)),'#fffceac0',Math.max(1,s.scale*.045));}
  if(tile==='G'||tile==='J')drawGate(c,s,xx,yy,!fired.has(tile==='G'?'R':'Q'),t);
  else if(tile==='B')checkpointMarker(c,s,xx,yy,t,visited.has(x+','+y));
  else if(tile==='K'){if(!pickups.has(x+','+y))jewel(c,s,xx,yy,t);}
  else if(tile==='P'){
   const phase=windPhase(elapsed),dir=phase>=0?1:-1;
   roundBox(c,u-s.scale*.4,v-s.scale*.4,s.scale*.8,s.scale*.8,s.scale*.14,'#f2c4854a','#ba8c5250',Math.max(1,s.scale*.02));
   for(let k=-1;k<=1;k++){const offset=((t*.65+k*.25)%1)*.5-.25;arrow(c,u+offset*s.scale,v+k*s.scale*.20,dir,0,s.scale*.25,'#a87946b0',Math.max(1,s.scale*.035));}
  }else marker(c,s,xx,yy,tile,t,fired.has(tile));
 }
 const bead=(b)=>{
  const sinking=Math.max(0,-b.z),alpha=Math.min(1,b.life*3)*Math.max(0,1-sinking*.25);c.globalAlpha=alpha;
  const br=.4*Math.cbrt(b.amount/100);disc(c,s,b.x+.025,b.y+.06,0,br*1.1,'#1a3c5745');fluid(c,s,b.x,b.y,0,br,b.vx,b.vy,t,0,0,0,0,sinking);c.globalAlpha=1;
 };
 for(const b of beads)bead(b);
 if(!(state==='fail'&&p.fall>.28)){
  const sinking=p.fall>0?Math.min(1.6,5*p.fall*p.fall):0,[u,v]=raw(p.x,p.y);
  c.save();c.globalAlpha=Math.max(0,1-sinking*.5);c.shadowColor='#173c5b66';c.shadowBlur=r*s.scale*.26;c.shadowOffsetY=r*s.scale*.15;
  disc(c,s,p.x+.025,p.y+.05,0,r*1.04,'#244c6166');c.restore();
  fluid(c,s,p.x,p.y,0,r,p.vx,p.vy,t,p.wobble,p.shear,p.lipX,p.lipY,sinking,p.skin);
 }
 for(const a of particles){const [x,y]=raw(a.x,a.y);c.globalAlpha=Math.min(1,a.t*4);c.fillStyle=a.color;c.beginPath();c.arc(x,y,Math.max(.7,a.r*s.scale),0,7);c.fill();}c.globalAlpha=1;
 if(base.map){
  const d=layout.d,w=Math.min(99,layout.width/d*.24)*d,f=w/105,x=layout.width-w-12*d,y=layout.top+5*d;
  c.save();c.translate(x,y);c.scale(f,f);c.drawImage(base.map,0,0);const q=Math.min(91/level.m[0].length,71/level.m.length);
  for(const b of base.objects)if(b.tile==='B'){c.fillStyle=visited.has(b.x+','+b.y)?'#4f9876':'#2e72b4';c.beginPath();c.arc(7+(b.x+.5)*q,7+(b.y+.5)*q,2.2,0,7);c.fill();}
  c.fillStyle='#ffffff';c.strokeStyle='#355466';c.lineWidth=1.2;c.beginPath();c.arc(7+p.x*q,7+p.y*q,3,0,7);c.fill();c.stroke();c.restore();
 }
 if(guide&&state==='run'){
  const d=layout.d,baseX=((guide.sx??guide.x)-box.left)/sx,baseY=((guide.sy??guide.y)-box.top)/sy;
  const x=(guide.x-box.left)/sx,y=(guide.y-box.top)/sy,R=(guide.radius||64)/sx;
  c.save();c.globalAlpha=.83;
  disc(c,{pr:()=>[baseX,baseY],scale:1},0,0,0,R,'#eaf7ed15','#eaffeb70',1.5*d);
  ring(c,baseX,baseY,(guide.deadzone||6)/sx,'#f8fff04d',d);
  stroke(c,[baseX,baseY],[x,y],'#eaffed70',2*d);
  const thumb=c.createRadialGradient(x-3*d,y-4*d,1,x,y,13*d);thumb.addColorStop(0,'#ffffffdc');thumb.addColorStop(1,'#c7efe978');
  c.beginPath();c.arc(x,y,13*d,0,7);c.fillStyle=thumb;c.fill();c.strokeStyle='#fafff3';c.lineWidth=1.5*d;c.stroke();c.restore();
 }
 c.globalAlpha=1;
}


