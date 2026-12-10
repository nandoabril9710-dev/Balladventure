'use strict';
/* Orthographic 30° isometry. World (x,y,z) remains independent of the screen and gameplay grid. */
const elevate=(x,y,z=0)=>[(x-y)*Math.sqrt(3)/2,(x+y)/2-z];
const zones=[
 ['#06131f','#132e42','#46788c','#24475e','#142c40','#a7f5ed','#ffbd78'],
 ['#1b1440','#492958','#aa74cc','#633e88','#402857','#f6c0ff','#ffbd77'],
 ['#291941','#49305f','#ce79af','#8d426d','#542951','#ffd0ea','#ffd476'],
 ['#102d41','#25606e','#67b3b2','#348384','#1d5865','#cbffe1','#ffde91'],
 ['#341a39','#663751','#bf7777','#924b61','#603a50','#ffe1c5','#ffdc76'],
 ['#171839','#3d386d','#7d8bd0','#5353a1','#34356e','#e8d4ff','#89ffdb']
];
const cityPal=[
 ['#392443','#8d4d58','#d89f7a','#975263','#4e2b48','#ffd7a2','#98f7ee'],
 ['#0b253d','#166571','#67c6b8','#226982','#133857','#9effee','#ffd180'],
 ['#211543','#563078','#ae8cec','#6045a7','#332858','#e3ceff','#ffb22f']
];
let camera=null,projection=null;
function resetCamera(){camera=null;}
let isoCache=new WeakMap();
let isoLayout=null,isoLayoutDirty=true,observedCanvas;
function canvasLayout(canvas){
 if(canvas!==observedCanvas){
  observedCanvas=canvas;isoLayoutDirty=true;
  const markDirty=()=>{isoLayoutDirty=true;};
  if(typeof ResizeObserver==='function'){
   const ob=new ResizeObserver(markDirty);
   for(const id of ['board','hud-top','hud-bottom']){
    const el=document.getElementById(id); if(el)ob.observe(el);
   }
  }
  window.addEventListener('resize',markDirty,{passive:true});
 }
 if(!isoLayoutDirty&&isoLayout)return isoLayout;
 const rect=canvas.getBoundingClientRect(),wCss=Math.max(1,rect.width),hCss=Math.max(1,rect.height);
 // Cap pixel load on high-density devices. Logical geometry always follows the actual canvas, not a square viewport.
 const d=Math.min(2,window.devicePixelRatio||1,1450/Math.max(wCss,hCss));
 const width=Math.max(1,Math.round(wCss*d)),height=Math.max(1,Math.round(hCss*d));
 const topHud=document.getElementById('hud-top').getBoundingClientRect(),bottomHud=document.getElementById('hud-bottom').getBoundingClientRect();
 const frameTop=Math.max(0,(topHud.bottom-rect.top+6)*d);
 const frameBottom=Math.min(height,(bottomHud.top-rect.top-5)*d);
 const top=frameBottom-frameTop>40*d?frameTop:height*.30;
 const bottom=frameBottom-frameTop>40*d?frameBottom:height*.74;
 if(!isoLayout||width!==isoLayout.width||height!==isoLayout.height||Math.abs(top-isoLayout.top)>.5||Math.abs(bottom-isoLayout.bottom)>.5){
  isoCache=new WeakMap();
  if(canvas.width!==width)canvas.width=width;
  if(canvas.height!==height)canvas.height=height;
  isoLayout={width,height,top,bottom,d};
 }
 isoLayoutDirty=false;
 return isoLayout;
}
function makeScene(level,index,layout){
 const cells=[],lookup=new Set(),big=!!level.ramps;
 const h=(x,y)=>terrainHeight(level,x,y);
 for(let y=0;y<level.m.length;y++)for(let x=0;x<level.m[y].length;x++){
  const tile=level.m[y][x];if(tile==='.')continue;
  cells.push({x,y,tile});lookup.add(x+','+y);
 }
 cells.sort((a,b)=>a.x+a.y-b.x-b.y);
 let minX=1e9,maxX=-1e9,minY=1e9,maxY=-1e9;
 for(const {x,y} of cells)for(const [a,b] of [[0,0],[0,1],[1,0],[1,1]]){
  const [u,v]=elevate(x+a,y+b,h(x+a,y+b));
  minX=Math.min(minX,u);maxX=Math.max(maxX,u);minY=Math.min(minY,v);maxY=Math.max(maxY,v);
 }
 const {width,height,top,bottom,d}=layout;
 // Reserve both control shelves, with world-space breathing room for raised markers and tile faces.
 const innerW=Math.max(20,width-22*d),innerH=Math.max(20,bottom-top-10*d);
 const scale=big?Math.min(56*d,Math.max(34*d,Math.min(width*.132,(bottom-top)*.165)),2900/(maxX-minX+3),2300/(maxY-minY+4)):
  Math.min(innerW/(maxX-minX+.10),innerH/(maxY-minY+.95),150*d);
 const ox=big?(1-minX)*scale:width/2-(minX+maxX)*scale/2;
 const oy=big?(1.5-minY)*scale:(top+bottom)/2-(minY+maxY-.34)*scale/2;
 const pr=(x,y,z=0)=>{const [u,v]=elevate(x,y,z);return [ox+u*scale,oy+v*scale];};
 const ground=(x,y,z=0)=>pr(x,y,h(x,y)+z);
 const sky=document.createElement('canvas');sky.width=width;sky.height=height;
 const b=sky.getContext('2d'),pal=big?cityPal[level.theme]:zones[index],unit=Math.min(width,height)/720;
 let g=b.createLinearGradient(0,0,width,height);g.addColorStop(0,pal[0]);g.addColorStop(.5,pal[1]);g.addColorStop(1,'#080c24');b.fillStyle=g;b.fillRect(0,0,width,height);
 let z=33689+index*419;function rand(){z=(Math.imul(z,1664525)+1013904223)>>>0;return z/4294967296;}
 for(let k=0;k<103;k++){
  const x=rand()*width,y=rand()*height,r=(.65+rand()*2.3)*unit;
  b.globalAlpha=.11+rand()*.46;b.fillStyle=k%8===0?pal[6]:pal[5];
  if(k%11===0){b.fillRect(x-r*2,y,r*4,.9*unit);b.fillRect(x,y-r*2,.9*unit,r*4);}else{b.beginPath();b.arc(x,y,r,0,7);b.fill();}
 }
 b.globalAlpha=1;
 // Fine navigation grid stays in the cached sky, with no extra per-frame work.
 b.save();b.strokeStyle=pal[5]+'09';b.lineWidth=Math.max(.6,unit);
 const grid=54*Math.max(.6,unit);
 for(let x=-height;x<width+height;x+=grid)stroke(b,[x,0],[x+height*.58,height],pal[5]+'09',Math.max(.6,unit));
 for(let y=0;y<height;y+=grid*.55)stroke(b,[0,y],[width,y],pal[5]+'07',Math.max(.6,unit));
 b.restore();
 function cloud(x,y,w,h){const g=b.createRadialGradient(x,y,0,x,y,w);g.addColorStop(0,pal[2]+'2e');g.addColorStop(1,pal[2]+'00');b.save();b.translate(x,y);b.scale(1,h/w);b.translate(-x,-y);b.fillStyle=g;b.beginPath();b.arc(x,y,w,0,7);b.fill();b.restore();}
 if(big){
  const sun=b.createRadialGradient(width*.20,height*.25,10*unit,width*.20,height*.25,230*unit);
  sun.addColorStop(0,pal[5]+'4f');sun.addColorStop(1,pal[5]+'00');b.fillStyle=sun;b.fillRect(0,0,width,height);
  for(let j=0;j<26;j++){
   const x=rand()*width,y=height*(.38+rand()*.44),w=(9+rand()*21)*unit,h=(35+rand()*125)*unit;
   poly(b,[[x-w,y],[x,y-w*.46],[x+w,y],[x,y+w*.46]],pal[3]+'58');
   poly(b,[[x-w,y],[x,y+w*.46],[x,y+w*.46+h],[x-w,y+h]],pal[4]+'78');
   poly(b,[[x+w,y],[x,y+w*.46],[x,y+w*.46+h],[x+w,y+h]],pal[0]+'a0');
   for(let k=1;k<5;k++)stroke(b,[x-w*.72,y+w*.2+h*k/5],[x-w*.35,y+w*.39+h*k/5],pal[5]+'46',1.6*unit);
  }
 }
 cloud(width*.17,height*.56,200*unit,78*unit);cloud(width*.79,height*.72,220*unit,66*unit);cloud(width*.48,height*.87,240*unit,88*unit);cloud(width*.82,height*.22,153*unit,55*unit);
 const vignette=b.createRadialGradient(width*.5,height*.48,width*.16,width*.5,height*.48,Math.max(width,height)*.74);
 vignette.addColorStop(0,'#02091300');vignette.addColorStop(1,'#020913bb');b.fillStyle=vignette;b.fillRect(0,0,width,height);
 for(let j=0;j<16;j++){
  const x=rand()*(width+80*unit)-40*unit,y=height*(.64+rand()*.37),w=(14+rand()*53)*unit,h=(15+rand()*64)*unit;
  poly(b,[[x-w,y],[x,y-w*.42],[x+w,y],[x,y+w*.45]],pal[2]+'38');
  poly(b,[[x-w,y],[x,y+w*.45],[x,y+w*.45+h],[x-w,y+h]],pal[3]+'32');
  poly(b,[[x+w,y],[x,y+w*.45],[x,y+w*.45+h],[x+w,y+h]],pal[4]+'58');
 }
 // Cache all fixed surfaces; only active effects, characters, and switches are redrawn each frame.
 const terrain=document.createElement('canvas');terrain.width=big?Math.ceil((maxX-minX+2.2)*scale):width;terrain.height=big?Math.ceil((maxY-minY+4.1)*scale):height;const c=terrain.getContext('2d');
 for(const {x,y,tile} of cells){
  const p=[ground(x,y),ground(x+1,y),ground(x+1,y+1),ground(x,y+1)];
  const dep=big?.86:.31;
  const fx=!lookup.has((x+1)+','+y),fy=!lookup.has(x+','+(y+1));
  if(big&&fx&&fy&&((x*7+y*11)%9===0)){
   const a=ground(x+.74,y+.75,-.67),b=ground(x+.40,y+.94,-.67),k=(.85+((x+y)%4)*.19)*scale;
   poly(c,[a,b,[b[0],b[1]+k],[a[0],a[1]+k]],pal[4],pal[0]);
   stroke(c,[a[0]-2,a[1]],[a[0]-2,a[1]+k*.8],pal[6]+'80',2);
  }
  if(!lookup.has((x+1)+','+y)){
   poly(c,[p[1],p[2],ground(x+1,y+1,-dep),ground(x+1,y,-dep)],pal[3],pal[4],1);
   stroke(c, ground(x+1,y+.08,big?-.62:-.23),ground(x+1,y+.92,big?-.62:-.23),pal[5]+'78',2);
   if(big)for(const k of [.18,.5,.82])stroke(c,ground(x+1,y+k,-.26),ground(x+1,y+k,-.76),pal[4],1.8);
  }
  if(!lookup.has(x+','+(y+1))){
   poly(c,[p[2],p[3],ground(x,y+1,-dep),ground(x+1,y+1,-dep)],pal[4],pal[0],1);
   stroke(c,ground(x+.08,y+1,big?-.62:-.21),ground(x+.92,y+1,big?-.62:-.21),pal[5]+'68',2);
   if(big)for(const k of [.2,.5,.8])stroke(c,ground(x+k,y+1,-.25),ground(x+k,y+1,-.72),pal[0],2);
  }
  let face=c.createLinearGradient(p[0][0],p[0][1],p[2][0],p[2][1]);face.addColorStop(0,big&&Math.abs(h(x,y)-h(x+1,y+1))>.10?pal[6]:pal[2]);face.addColorStop(1,pal[3]);
  poly(c,p,face,pal[5]+'60',1.1);
  poly(c,[ground(x+.09,y+.09,.006),ground(x+.91,y+.09,.006),ground(x+.91,y+.91,.006),ground(x+.09,y+.91,.006)],pal[4]+'6b',pal[5]+'38',1);
  // Recessed panels and short circuit traces give the track a machined finish.
  if(tile==='F'&&(x*3+y)%4===0){
   stroke(c,ground(x+.17,y+.74,.012),ground(x+.46,y+.74,.012),pal[5]+'53',1.3);
   stroke(c,ground(x+.46,y+.74,.012),ground(x+.57,y+.63,.012),pal[5]+'53',1.3);
  }
  if(!lookup.has((x-1)+','+y))stroke(c,p[0],p[3],pal[5]+'a3',1.8);
  if(!lookup.has(x+','+(y-1)))stroke(c,p[0],p[1],pal[5]+'a3',1.8);
  for(const [a,b] of [[.12,.12],[.87,.87]]){
   const dot=ground(x+a,y+b,.01);c.fillStyle=pal[0]+'ad';c.beginPath();c.arc(...dot,2.1,0,7);c.fill();
  }
  if(big&&tile==='F'){
   const ax=h(x+1,y+.5)-h(x,y+.5),ay=h(x+.5,y+1)-h(x+.5,y);
   if(Math.abs(ax)+Math.abs(ay)>.12){
    const vx=Math.abs(ax)>Math.abs(ay)?-Math.sign(ax):0,vy=vx?0:-Math.sign(ay),u=x+.5,v=y+.5;
    const tip=ground(u+vx*.18,v+vy*.18,.02);
    for(const k of [-1,1])stroke(c,tip,ground(u-vx*.10+k*vy*.18,v-vy*.10-k*vx*.18,.02),pal[5]+'88',1.7);
   }
  }
  const bounce=tile==='<'||tile==='>'||tile==='^';
  if(bounce){
   const v=tile==='<'?[-1,0]:tile==='>'?[1,0]:[0,-1];
   for(const k of [-.17,.12]){
    const cx=x+.5+v[0]*k,cy=y+.5+v[1]*k;
    poly(c,[ground(cx-v[0]*.11-v[1]*.18,cy-v[1]*.11+v[0]*.18,.014),ground(cx+v[0]*.12,cy+v[1]*.12,.014),ground(cx-v[0]*.11+v[1]*.18,cy-v[1]*.11-v[0]*.18,.014)],pal[6]+'2b',pal[6],2.4);
   }
  }
  if(!lookup.has((x+1)+','+y))stroke(c,p[1],p[2],pal[5],2.6);
  if(!lookup.has(x+','+(y+1)))stroke(c,p[2],p[3],pal[5],2.6);
 }
 let map;
 if(big){
  map=document.createElement('canvas');map.width=105;map.height=85;
  const mx=map.getContext('2d'),q=Math.min(91/level.m[0].length,71/level.m.length);
  mx.fillStyle='#080e27dc';mx.beginPath();mx.roundRect(0,0,105,85,10);mx.fill();
  mx.strokeStyle=pal[5]+'58';mx.stroke();
  for(const {x,y,tile} of cells){mx.fillStyle=tile==='P'?'#f9be66':tile==='C'?'#aaffb3':'#607998';mx.fillRect(7+x*q,7+y*q,q+.24,q+.24);}
 }
 const scene={pr,scale,cells,sky,terrain,pal,layout,big,map,objects:cells.filter(z=>'SRQCGJKBP'.includes(z.tile))};isoCache.set(level,scene);return scene;
}
function poly(c,points,fill,edge=null,width=1){
 c.beginPath();c.moveTo(...points[0]);for(let i=1;i<points.length;i++)c.lineTo(...points[i]);c.closePath();
 if(fill){c.fillStyle=fill;c.fill();}
 if(edge){c.strokeStyle=edge;c.lineWidth=width;c.lineJoin='round';c.stroke();}
}
function stroke(c,a,b,col,width){c.beginPath();c.moveTo(...a);c.lineTo(...b);c.strokeStyle=col;c.lineWidth=width;c.stroke();}
function disc(c,scene,x,y,z,r,color,edge=null){
 const [u,v]=scene.pr(x,y,z);c.beginPath();c.ellipse(u,v,r*scene.scale*1.225,r*scene.scale*.707,0,0,7);
 if(color){c.fillStyle=color;c.fill();}
 if(edge){c.strokeStyle=edge;c.lineWidth=2.4;c.stroke();}
}
function solid(c,s,x,y,z,r,height,colors){
 const q=s.pr,p=[q(x-r,y-r,z),q(x+r,y-r,z),q(x+r,y+r,z),q(x-r,y+r,z)],base=[q(x-r,y-r,z-height),q(x+r,y-r,z-height),q(x+r,y+r,z-height),q(x-r,y+r,z-height)];
 poly(c,[p[1],p[2],base[2],base[1]],colors[1],colors[3],1.3);
 poly(c,[p[2],p[3],base[3],base[2]],colors[2],colors[3],1.3);
 poly(c,p,colors[0],colors[3],1.4);
}
function drawGate(c,s,x,y,isClosed,t){
 const q=s.pr,colors=isClosed?['#ffd6a6','#cc715f','#91385d','#ffe3bd']:['#ceffed','#57d2aa','#249387','#e5fff0'];
 if(isClosed){
  solid(c,s,x,y,.39,.42,.37,colors);
  for(const z of [.12,.23]){stroke(c,q(x-.33,y+.423,z),q(x+.38,y+.423,z),'#ffcb9b',3);stroke(c,q(x+.423,y-.33,z),q(x+.423,y+.37,z),'#ffdfab',2);}
  disc(c,s,x,y,.4,.145,'#4d2b54','#fff49b');
 }else{
  solid(c,s,x,y,.06,.38,.051,colors);disc(c,s,x,y,.075,.17,'#245e6f','#b6ffe0');
 }
}
function drawMarker(c,s,x,y,tile,t,active){
 const exit=tile==='C', relay=tile==='R'||tile==='Q';
 let base,edge;
 if(exit||active){base='#167968';edge='#a5ffcc';}
 else if(relay){base='#6b337f';edge='#f3bcff';}
 else {base='#296093';edge='#aeeaff';}
 solid(c,s,x,y,.10,.33,.086,[edge,base,'#24305b','#161b47']);
 disc(c,s,x,y,.107,.245,base,edge);
 if(relay&&!active){
  const q=s.pr(x,y,.43+.035*Math.sin(t*3));
  c.save();c.translate(q[0],q[1]);c.rotate(Math.PI/4);
  c.fillStyle='#321d4d';c.strokeStyle=edge;c.lineWidth=1.5;c.fillRect(-s.scale*.08,-s.scale*.08,s.scale*.16,s.scale*.16);c.strokeRect(-s.scale*.08,-s.scale*.08,s.scale*.16,s.scale*.16);c.restore();
 }
 if(exit){
  const pulse=.235+.037*Math.sin(t*4);
  disc(c,s,x,y,.117,pulse,null,'#d3ffab');
  const a=s.pr(x,y,.18),b=s.pr(x,y,.68+.07*Math.sin(t*4));const glow=c.createLinearGradient(a[0],a[1],b[0],b[1]);
  glow.addColorStop(0,'#91ffdba2');glow.addColorStop(1,'#91ffdb00');
  poly(c,[[a[0]-s.scale*.23,a[1]],[a[0]+s.scale*.23,a[1]],[b[0]+s.scale*.13,b[1]],[b[0]-s.scale*.13,b[1]]],glow);
  disc(c,s,x,y,.52+.07*Math.sin(t*4),.20,null,'#adffe8');
 }
 const [u,v]=s.pr(x,y,.118);
 c.fillStyle='#f7fbff';c.font='900 '+Math.max(9,s.scale*.16)+'px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillText(exit?'META':relay?(active?'ON':'−25'):'INICIO',u,v);
}
function jewel(c,s,x,y,t){
 const q=s.pr,z=.5+.075*Math.sin(t*5+x),a=q(x,y,z+.21),b=q(x+.24,y,z),d=q(x,y+.24,z),e=q(x-.18,y,z),f=q(x,y-.18,z),g=q(x,y,z-.22);
 disc(c,s,x,y,.01,.28,'#163d5c75','#a4ffcf');
 poly(c,[a,e,d,g], '#30c1b6','#abffd0',1.2);
 poly(c,[a,d,b,g], '#5294d7','#abffd0',1.2);
 poly(c,[a,b,f], '#e8ffac','#f4ffce',1.2);
 poly(c,[a,f,e], '#a1ffca','#f4ffce',1.2);
}
function fluid(c,s,x,y,z,r,dx,dy,t,sp=0){
 if(r<.01)return;
 const [u,v]=s.pr(x,y,z),[a,b]=elevate(dx,dy,0),amt=Math.min(1,Math.hypot(dx,dy)/4.2);
 const angle=Math.atan2(b,a);c.save();c.translate(u,v);c.rotate(angle);
 c.scale(1+amt*.23,1-amt*.115);
 const R=r*s.scale*1.08, g=c.createRadialGradient(-R*.33,-R*.45,R*.065,0,0,R*1.13);
 g.addColorStop(0,'#fffff8');g.addColorStop(.20,'#d8fff0');g.addColorStop(.45,'#89edf3');g.addColorStop(.65,'#699cde');g.addColorStop(.84,'#353464');g.addColorStop(.95,'#659cef');g.addColorStop(1,'#bafeef');
 c.beginPath();
 for(let i=0;i<=36;i++){
  const a=i*Math.PI/18,wave=.034+sp*.035, rr=R*(1+wave*Math.sin(a*3+t*8)+.02*Math.cos(a*5-t*5));
  const px=rr*Math.cos(a),py=.87*rr*Math.sin(a);
  if(i===0)c.moveTo(px,py);else c.lineTo(px,py);
 }
 c.closePath();c.fillStyle=g;c.fill();c.strokeStyle='#ddfff6';c.lineWidth=Math.max(.6,R*.04);c.stroke();
 if(R>8){
  c.beginPath();c.ellipse(-R*.27,-R*.37,R*.26,R*.105,-.35,0,7);c.fillStyle='#ffffffac';c.fill();
  c.beginPath();c.ellipse(R*.21,R*.32,R*.47,R*.23,-.3,.15,2.45);c.strokeStyle='#80fff7a3';c.lineWidth=Math.max(1,R*.055);c.stroke();
 }
 c.restore();
}
function renderIso(c,world){
 const {t,level,index,p,particles,trail,pickups,fired,beads,state,radius:r,take,visited,elapsed,guide,activeObject}=world;
 const layout=canvasLayout(c.canvas),base=isoCache.get(level)||makeScene(level,index,layout);
 c.drawImage(base.sky,0,0);
 let tx=0,ty=0;
 if(base.big){
  const [x,y]=base.pr(p.x+p.vx*.22,p.y+p.vy*.22,p.z);
  const ox=layout.width*.5-x, oy=(layout.top+layout.bottom)*.5-y;
  if(!camera||camera.base!==base)camera={base,x:ox,y:oy,t};
  const a=1-Math.exp(-Math.min(.045,Math.max(0,t-camera.t))*7.5);
  camera.x+=(ox-camera.x)*a;camera.y+=(oy-camera.y)*a;camera.t=t;
  tx=camera.x;ty=camera.y;
 }
 const raw=(x,y,z=0)=>{const q=base.pr(x,y,z);return [q[0]+tx,q[1]+ty];};
 const s={...base,pr:(x,y,z=0)=>raw(x,y,terrainHeight(level,x,y)+z)};
 const absolute={...base,pr:raw};
 const box=c.canvas.getBoundingClientRect(),sx=box.width/layout.width,sy=box.height/layout.height;
 const screen=([u,v])=>[box.left+u*sx,box.top+v*sy];
 projection={world:(x,y,z)=>screen(raw(x,y,z)),object:(o,z)=>screen(s.pr(o.x,o.y,z)),
   scale:base.scale*sx,minY:layout.top*sy};

 const fadeBead=(b)=>{c.globalAlpha=Math.min(1,b.life*2.5);fluid(c,absolute,b.x,b.y,(b.base||0)+b.z,.4*Math.cbrt(b.amount/100),b.vx,b.vy,t);c.globalAlpha=1;};
 for(const b of beads)if(b.z<0)fadeBead(b);
 c.drawImage(s.terrain,tx,ty);
 // A falling drop is drawn in the open gap, never shrunk just to fake distance.
 const sink=p.fall>0?Math.min(2.2,12*p.fall*p.fall):0;
 for(const a of trail)if(take(a.x,a.y)!=='.'){
  c.globalAlpha=Math.max(0,a.t*.49);disc(c,s,a.x,a.y,.013,a.r*(.2+a.t),'#a8ffed');c.globalAlpha=1;
 }
 const objects=s.objects.map(a=>({...a,depth:a.x+a.y+1}));
 objects.push({tile:'player',x:p.x,y:p.y,depth:p.x+p.y});
 objects.sort((a,b)=>a.depth-b.depth);
 for(const {tile,x,y} of objects){
  if(base.big){const [u,v]=s.pr(x,y);if(u< -100||u>layout.width+100||v< -100||v>layout.height+100)continue;}
  if(tile==='player'){
   if(state==='fail'&&p.fall>.28)continue;
   if(!sink){
    disc(c,s,x+.055,y+.055,.01,r*1.18,'#02091383');
    disc(c,s,x,y,.016,r*1.24,'#a1ffee0d','#a1ffee38');
   }
   if(p.shear>.065&&p.fall<.28){
    const d=r*(.58+p.shear*1.05),lx=x+p.lipX*d,ly=y+p.lipY*d;
    fluid(c,absolute,lx,ly,p.z+.075-sink,r*(.26+p.shear*.36),p.lipX*2,p.lipY*2,t,p.wobble);
   }
   fluid(c,absolute,x,y,p.z+r*.57-sink,r,p.vx,p.vy,t,p.wobble);
  }else{
   const u=x+.5,v=y+.5;
   if(activeObject?.t===tile&&activeObject.x===u&&activeObject.y===v){
    c.save();c.globalAlpha=.68+.25*Math.cos(t*6);
    disc(c,s,u,v,.035,.39,null,'#9affea');c.restore();
   }

   if(tile==='G'||tile==='J')drawGate(c,s,u,v,!fired.has(tile==='G'?'R':'Q'),t);
   else if(tile==='B'){
    const on=visited.has(x+','+y),color=on?'#b1ffc8':'#75eeff';
    solid(c,s,u,v,.16,.33,.15,[color,'#28729c','#254666','#244967']);
    disc(c,s,u,v,.174,.22,'#15385a',color);
    const a=s.pr(u,v,.20),b=s.pr(u,v,.84+Math.sin(t*5)*.09);
    const glow=c.createLinearGradient(a[0],a[1],b[0],b[1]);glow.addColorStop(0,color+'b8');glow.addColorStop(1,color+'08');
    poly(c,[[a[0]-s.scale*.14,a[1]],[a[0]+s.scale*.14,a[1]],[b[0]+s.scale*.08,b[1]],[b[0]-s.scale*.08,b[1]]],glow);
    disc(c,s,u,v,.82+Math.sin(t*5)*.09,.075,color);
   }else if(tile==='P'){
    const phase=windPhase(elapsed),dir=phase>=0?1:-1,amp=Math.abs(phase),color='#ffd396';
    poly(c,[s.pr(x+.12,y+.12,.025),s.pr(x+.88,y+.12,.025),s.pr(x+.88,y+.88,.025),s.pr(x+.12,y+.88,.025)],'#f9b95645',color,1.5);
    c.globalAlpha=.42+amp*.58;
    for(let k=-1;k<=1;k++){
     const w=u+k*.22;
     stroke(c,s.pr(w-dir*.075,v-.18,.045),s.pr(w+dir*.103,v,.045),color,2.5);
     stroke(c,s.pr(w+dir*.103,v,.045),s.pr(w-dir*.075,v+.18,.045),color,2.5);
    }
    c.globalAlpha=1;
   }else if(tile==='K'){if(!pickups.has(x+','+y))jewel(c,s,u,v,t);}
   else drawMarker(c,s,u,v,tile,t,fired.has(tile));
  }
 }
 for(const b of beads)if(b.z>=0)fadeBead(b);
 for(const a of particles){
  const [x,y]=s.pr(a.x,a.y,.09);c.globalAlpha=Math.min(1,a.t*4);c.fillStyle=a.color;c.beginPath();c.arc(x,y,a.r*s.scale,0,7);c.fill();
 }
 c.globalAlpha=1;
 if(base.map){
  const d=layout.d, w=Math.min(93,layout.width/d*.23)*d, f=w/105, x=layout.width-w-9*d,y=layout.top+6*d;
  c.save();c.translate(x,y);c.scale(f,f);c.drawImage(base.map,0,0);
  const q=Math.min(91/level.m[0].length,71/level.m.length);
  for(const b of base.objects)if(b.tile==='B'){
   c.fillStyle=visited.has(b.x+','+b.y)?'#abffbd':'#64edff';
   c.beginPath();c.arc(7+(b.x+.5)*q,7+(b.y+.5)*q,2.5,0,7);c.fill();
  }
  c.fillStyle='#ffffff';c.strokeStyle='#29355c';c.lineWidth=1.3;
  c.beginPath();c.arc(7+p.x*q,7+p.y*q,3,0,7);c.fill();c.stroke();c.restore();
 }
 if(guide&&state==='run'){
  const u=(guide.x-box.left)/sx,v=(guide.y-box.top)/sy,d=layout.d;
  c.beginPath();c.arc(u,v,9*d,0,Math.PI*2);c.strokeStyle='#b4fff6b0';c.lineWidth=1.5*d;c.stroke();
  c.beginPath();c.arc(u,v,2*d,0,Math.PI*2);c.fillStyle='#d2fffa';c.fill();
 }
 c.globalAlpha=1;
}
