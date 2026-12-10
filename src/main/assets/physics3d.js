'use strict';
/* Lightweight fixed-step liquid-body approximation. World axes: +Y up, -Z forward.
   A coupled radial spring surface redistributes volume; support sampling releases
   real mass into ballistic droplets. Not a volumetric fluid solver. */
(function(root){
 const TAU=Math.PI*2,N=32,G=14;
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),len=Math.hypot;
 const radius=m=>.48*Math.cbrt(Math.max(0,m)/100);
 const halfHeight=m=>radius(m)*.78;
 const directions=Array.from({length:N},(_,i)=>[Math.cos(i*TAU/N),Math.sin(i*TAU/N)]);
 const phase=(o,t)=>(t/(o.period||5)+(o.phase||0))*TAU;
 // Immutable level footprints are indexed in world XZ, including the full travel
 // range of moving platforms. Height is deliberately not culled: overlapping
 // floors, ramps and bascules still use exact narrow-phase surface tests.
 const spatialCache=new WeakMap(),BIN=20,emptyPlatforms=[];
 function spatial(level){
  const platforms=level.platforms||emptyPlatforms;let cache=spatialCache.get(level);
  if(cache&&cache.platforms===platforms&&cache.count===platforms.length)return cache;
  cache={platforms,count:platforms.length,bins:new Map(),byId:new Map(),tilts:[],queries:0,tested:0,maxCandidates:0};
  for(const o of platforms){
   cache.byId.set(o.id,o);if(o.type==='tilt')cache.tilts.push(o);
   const c=Math.abs(Math.cos(o.yaw||0)),s=Math.abs(Math.sin(o.yaw||0)),r=o.r||Math.min(o.w||4,o.d||4)*.5;
   const round=o.type==='disc'&&o.visual!=='leaf';
   const ex=(round?r:c*(o.w||4)*.5+s*(o.d||4)*.5)+Math.abs(o.travelX||0)+.001;
   const ez=(round?r:s*(o.w||4)*.5+c*(o.d||4)*.5)+Math.abs(o.travelZ||0)+.001;
   for(let x=Math.floor(((o.x||0)-ex)/BIN);x<=Math.floor(((o.x||0)+ex)/BIN);x++)for(let z=Math.floor(((o.z||0)-ez)/BIN);z<=Math.floor(((o.z||0)+ez)/BIN);z++){
    const key=x+','+z;let list=cache.bins.get(key);if(!list)cache.bins.set(key,list=[]);list.push(o);
   }
  }
  spatialCache.set(level,cache);return cache;
 }
 function candidates(level,x,z,x2=x,z2=z,padding=0){
  const cache=spatial(level),minX=Math.floor((Math.min(x,x2)-padding)/BIN),maxX=Math.floor((Math.max(x,x2)+padding)/BIN),minZ=Math.floor((Math.min(z,z2)-padding)/BIN),maxZ=Math.floor((Math.max(z,z2)+padding)/BIN);
  let list;
  if(minX===maxX&&minZ===maxZ)list=cache.bins.get(minX+','+minZ)||emptyPlatforms;
  else{const found=new Set();for(let bx=minX;bx<=maxX;bx++)for(let bz=minZ;bz<=maxZ;bz++)for(const o of cache.bins.get(bx+','+bz)||emptyPlatforms)found.add(o);list=[...found];}
  cache.queries++;cache.tested+=list.length;cache.maxCandidates=Math.max(cache.maxCandidates,list.length);return list;
 }
 function broadphaseStats(level){const c=spatial(level);return {platforms:c.count,bins:c.bins.size,queries:c.queries,averageCandidates:c.queries?c.tested/c.queries:0,maxCandidates:c.maxCandidates};}
 function platformPose(o,t,world){
  const pose={x:o.x||0,z:o.z||0,y:o.y||0,yaw:o.yaw||0,tiltX:0,tiltZ:0,vy:0};
  const swing=Math.sin(phase(o,t));pose.x+=(o.travelX||0)*swing;pose.z+=(o.travelZ||0)*swing;
  if(o.type==='lift'){
   const a=o.amp??1.2,w=TAU/(o.period||5),p=phase(o,t);
   pose.y+=Math.sin(p)*a;pose.vy=Math.cos(p)*a*w;
  }
  if(o.type==='tilt'){
   const weight=world?.tilts?.[o.id]||{x:0,z:0};
   pose.tiltX=weight.x;pose.tiltZ=weight.z;
  }
  return pose;
 }
 function sample(o,x,z,t=0,world){
  if(o.relay&&!world?.activated?.has(o.relay))return null;
  const q=platformPose(o,t,world),dx=x-q.x,dz=z-q.z,c=Math.cos(q.yaw),s=Math.sin(q.yaw);
  const lx=dx*c-dz*s,lz=dx*s+dz*c;
  if(o.visual==='leaf'){
   if((lx/((o.w||4)*.5))**2+(lz/((o.d||4)*.5))**2>1.00001)return null;
  }else if(o.type==='disc'){
   if(lx*lx+lz*lz>(o.r||Math.min(o.w||4,o.d||4)*.5)**2+.00001)return null;
  }else if(Math.abs(lx)>(o.w||4)*.5+.00001||Math.abs(lz)>(o.d||4)*.5+.00001)return null;
  let gx=0,gz=0;
  if(o.type==='ramp'){
   if(o.axis==='x')gx=(o.rise||0)/(o.w||4);else gz=(o.rise||0)/(o.d||4);
  }
  gx+=q.tiltX;gz+=q.tiltZ;
  const gradientX=gx*c+gz*s,gradientZ=-gx*s+gz*c;
  return {height:q.y+gx*lx+gz*lz,nx:gradientX,nz:gradientZ,vy:q.vy,platform:o,flowX:o.flowX||0,flowZ:o.flowZ||0};
 }
 function surface(level,x,z,t=0,world){
  let best=null;
  const ceiling=world?.p?world.p.y-halfHeight(world.p.m)+.48:Infinity;
  for(const o of candidates(level,x,z)){
   const hit=sample(o,x,z,t,world);
   if(hit&&hit.height<=ceiling&&(!best||hit.height>best.height))best=hit;
  }
  return best;
 }
 function obstaclePose(o,t=0,world){
  const angle=(o.yaw||0)+(o.type==='spinner'?t*(o.speed??.8):0);
  let open=false;
  if(o.type==='gate')open=o.relay?!!world?.activated?.has(o.relay):Math.sin(phase(o,t))>(o.threshold??.15);
  return {x:o.x||0,y:o.y||0,z:o.z||0,angle,open,radius:o.radius||.6,length:o.length||4};
 }
 function emit(world,type,text,extra={}){
  world.events.push({type,text,time:world.time,...extra});
  if(world.events.length>64)world.events.splice(0,world.events.length-64);
 }
 function burst(w,x,y,z,color,n=12){
  for(let i=0;i<n;i++){
   const a=i*TAU/n;w.particles.push({x,y,z,vx:Math.cos(a)*(1+Math.random()),vy:1+Math.random()*2,vz:Math.sin(a)*(1+Math.random()),life:.5+Math.random()*.3,color});
  }
 }
 function create(level){
  const start=level.start||{x:0,y:0,z:0};
  const w={p:{x:start.x||0,y:start.y||0,z:start.z||0,vx:0,vy:0,vz:0,m:100,skin:Array(N).fill(1),skinV:Array(N).fill(0),grounded:true,support:null,fall:0,wobble:0,shear:0,lipX:0,lipZ:0},time:0,state:'run',beads:[],particles:[],activated:new Set(),collected:new Set(),visited:new Set(),checkpoint:null,events:[],tilts:{},loss:0,committed:0,explored:0,recovered:0,spillBank:0,spillCooldown:0,collisionCooldown:0};
  Object.assign(w.p,{squash:0,squashV:0,slushX:0,slushZ:0,expression:'calm',jumpAge:0,jumpConsumed:false,lastGroundedTime:0});w.jumpHeld=false;w.jumpBufferUntil=-1;
  let hit=null;for(const o of candidates(level,w.p.x,w.p.z)){const q=sample(o,w.p.x,w.p.z,0,w);if(q&&q.height<=(start.y??0)+.65&&(!hit||q.height>hit.height))hit=q;}
  hit??=surface(level,w.p.x,w.p.z,0);w.p.y=(hit?.height??start.y??0)+halfHeight(100);w.p.support=hit?.platform.id||null;w.p.grounded=!!hit;w.lastGroundY=hit?.height??start.y??0;if(!hit)w.p.lastGroundedTime=-Infinity;
  w.minY=Math.min(...(level.platforms||[]).map(p=>(p.y||0)-Math.abs(p.amp||0)),0)-6;
  return w;
 }
 function evolveSkin(p,dt,ax=0,az=0){
  if(!p.skin||p.skin.length!==N){p.skin=Array(N).fill(1);p.skinV=Array(N).fill(0);}
  const speed=len(p.vx,p.vz),accel=len(ax,az),vx=p.vx/(speed||1),vz=p.vz/(speed||1),fx=ax/(accel||1),fz=az/(accel||1);
  const stretch=.13*clamp(speed/4.8,0,1),squash=.06*clamp(accel/20,0,1),count=Math.max(1,Math.ceil(dt*180)),h=dt/count;
  const target=directions.map(([x,z])=>1+stretch*(2*(x*vx+z*vz)**2-1)-squash*(2*(x*fx+z*fz)**2-1)+.12*(p.shear||0)*Math.max(0,x*(p.lipX||0)+z*(p.lipZ||0))**3+.035*(p.wobble||0)*(4*x*x*x-3*x));
  for(let k=0;k<count;k++){
   const old=p.skin.slice();
   for(let i=0;i<N;i++){
    const force=100*(target[i]-old[i])+68*(old[(i+N-1)%N]+old[(i+1)%N]-2*old[i]);
    p.skinV[i]=clamp((p.skinV[i]+force*h)*Math.exp(-8*h),-3,3);p.skin[i]=clamp(old[i]+p.skinV[i]*h,.76,1.28);
   }
   const mean=p.skin.reduce((a,r)=>a+r*r,0)/N,f=1/Math.sqrt(mean);
   for(let i=0;i<N;i++)p.skin[i]=clamp(p.skin[i]*f,.76,1.28);
   const radial=p.skin.reduce((a,r,i)=>a+r*p.skinV[i],0)/p.skin.reduce((a,r)=>a+r*r,0);
   for(let i=0;i<N;i++)p.skinV[i]-=p.skin[i]*radial;
  }
 }
 function updateTilts(w,level,dt){
  for(const o of spatial(level).tilts){
   const q=w.tilts[o.id]??=( {x:0,z:0} );
   const on=w.p.support===o.id&&w.p.grounded,c=Math.cos(o.yaw||0),s=Math.sin(o.yaw||0),dx=w.p.x-(o.x||0),dz=w.p.z-(o.z||0);
   const targetX=on?clamp((dx*c-dz*s)/((o.w||4)*.5),-1,1)*-.22:0;
   const targetZ=on?clamp((dx*s+dz*c)/((o.d||4)*.5),-1,1)*-.22:0;
   const a=1-Math.exp(-dt*2.8);q.x+=(targetX-q.x)*a;q.z+=(targetZ-q.z)*a;
  }
 }
 function collide(w,level,dt){
  const p=w.p,r=radius(p.m)*.84;
  for(const o of level.obstacles||[]){
   const q=obstaclePose(o,w.time,w);
   if(q.open||Math.abs(p.y-(q.y+.28))>1.0)continue;
   let nx=0,nz=0,penetration=0;
   if(o.type==='bumper'){
    const dx=p.x-q.x,dz=p.z-q.z,d=len(dx,dz),limit=r+q.radius;
    if(d<limit){nx=dx/(d||1);nz=dz/(d||1);if(!d)nx=1;penetration=limit-d;}
   }else{
    const c=Math.cos(q.angle),s=Math.sin(q.angle),dx=p.x-q.x,dz=p.z-q.z;
    const along=clamp(dx*c+dz*s,-q.length*.5,q.length*.5),cx=q.x+along*c,cz=q.z+along*s;
    const vx=p.x-cx,vz=p.z-cz,d=len(vx,vz),limit=r+(o.width||.24)*.5;
    if(d<limit){nx=d?vx/d:-s;nz=d?vz/d:c;penetration=limit-d;}
   }
   if(penetration>0){
    p.x+=nx*(penetration+.005);p.z+=nz*(penetration+.005);
    const moving=o.type==='spinner'?(o.speed??.8):0,dx=p.x-q.x,dz=p.z-q.z,ovx=-dz*moving,ovz=dx*moving;
    const rel=(p.vx-ovx)*nx+(p.vz-ovz)*nz;
    if(rel<0){p.vx-=nx*rel*1.28;p.vz-=nz*rel*1.28;}
    p.vx+=ovx*dt*2;p.vz+=ovz*dt*2;p.wobble=Math.min(1,p.wobble+.4);
    if(w.collisionCooldown<=0){emit(w,'impact','Impacto: frena y busca otra trayectoria.');w.collisionCooldown=.6;}
   }
  }
 }
 function spill(w,level,dt){
  const p=w.p,r=radius(p.m),foot=p.y-halfHeight(p.m);let missing=0,lx=0,lz=0;
  if(!p.grounded||p.fall>.04){p.shear*=Math.exp(-dt*6);return;}
  for(let i=0;i<16;i++){
   const [x,z]=directions[i*2],rr=r*p.skin[i*2],s=surface(level,p.x+x*rr,p.z+z*rr,w.time,w);
   if(!s||s.height<foot-.4){missing++;lx+=x;lz+=z;}
  }
  const a=1-Math.exp(-dt*14);p.shear+=(missing/16-p.shear)*a;p.lipX+=((missing?lx/missing:0)-p.lipX)*a;p.lipZ+=((missing?lz/missing:0)-p.lipZ)*a;
  if(missing>2){
   const amount=Math.min(p.m,(missing-2)/14*23*dt);p.m-=amount;w.loss+=amount;w.spillBank+=amount;
   if(w.spillBank>=.65&&w.spillCooldown<=0){
    const length=len(lx,lz)||1,dx=lx/length,dz=lz/length;
    w.beads.push({x:p.x+dx*r*.92,y:foot+.14,z:p.z+dz*r*.92,vx:p.vx*.4+dx*.65,vy:.6,vz:p.vz*.4+dz*.65,m:w.spillBank,amount:w.spillBank,life:3,born:w.time,relay:false});
    w.spillBank=0;w.spillCooldown=.08;
   }
  }else if(w.spillBank>.01){
   // Release the remainder as a recoverable bead: never strand recoverable
   // budget in an invisible accumulator after leaving an exposed edge.
   w.beads.push({x:p.x+p.lipX*r,y:foot+.14,z:p.z+p.lipZ*r,vx:p.vx*.4,vy:.3,vz:p.vz*.4,m:w.spillBank,amount:w.spillBank,life:3,born:w.time,relay:false});
   w.spillBank=0;
  }
 }
 function updateEffects(w,level,dt){
  const p=w.p;
  for(const b of w.beads){
   b.life-=dt;if(b.life<=0||b.m<=0)continue;
   b.vy-=G*dt;b.x+=b.vx*dt;b.z+=b.vz*dt;b.y+=b.vy*dt;
   const s=surface(level,b.x,b.z,w.time),br=radius(b.m)*.52;
   if(s&&b.y-br<s.height&&b.y>s.height-.5){b.y=s.height+br;b.vy=0;b.vx*=Math.exp(-dt*4);b.vz*=Math.exp(-dt*4);}
   if(!b.relay&&w.time-b.born>.16&&p.grounded&&Math.abs(b.y-p.y)<.45&&len(b.x-p.x,b.z-p.z)<radius(p.m)+radius(b.m)*.8){
    const gain=Math.min(b.m,100-p.m);p.m+=gain;b.m-=gain;b.amount=b.m;w.loss=Math.max(0,w.loss-gain);w.recovered+=gain;p.wobble=.65;
    if(b.m<.001)b.life=0;
   }
  }
  w.beads=w.beads.filter(b=>b.life>0&&b.m>.001&&b.y>w.minY-2);
  for(const q of w.particles){q.life-=dt;q.vy-=G*.5*dt;q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt;}
  w.particles=w.particles.filter(q=>q.life>0);
  if(w.particles.length>120)w.particles.splice(0,w.particles.length-120);
 }
 function recoverable(w,level){
  const capsules=(level.objects||[]).filter(o=>o.type==='capsule'&&!w.collected.has(o.id)).reduce((n,o)=>n+(o.amount||24),0);
  const droplets=w.beads.filter(b=>!b.relay&&b.life>0&&b.y>w.minY).reduce((n,b)=>n+b.m,0);
  return w.p.m+capsules+droplets+w.spillBank>=(level.need||50)-.01;
 }
 function startJump(w,held,carry=0){
  const p=w.p;w.totalJumps=(w.totalJumps||0)+1;p.vy=6.6+Math.max(0,carry);p.grounded=false;p.support=null;p.jumping=true;p.jumpAge=0;p.jumpConsumed=true;p.jumpCut=!held;p.lastGroundedTime=-Infinity;
  p.vx+=w.carryX||0;p.vz+=w.carryZ||0;w.carryX=w.carryZ=0;
  p.squashV=(p.squashV||0)+2.6;p.wobble=.8;p.expression='jump';w.jumpBufferUntil=-1;
  if(!held)p.vy*=.55;
  emit(w,'jump','Salto. Mantén pulsado para ganar altura.');
 }
 function bodyDeformation(p,dt,ax,az){
  p.squashV??=0;p.squash??=0;p.slushX??=0;p.slushZ??=0;
  const target=p.grounded?0:clamp(p.vy*.013,-.08,.11),count=Math.max(1,Math.ceil(dt*180)),h=dt/count;
  for(let i=0;i<count;i++){p.squashV+=(90*(target-p.squash)-10*p.squashV)*h;p.squash=clamp(p.squash+p.squashV*h,-.30,.24);}
  const follow=1-Math.exp(-dt*9);p.slushX+=(clamp(-ax*.003,-.11,.11)-p.slushX)*follow;p.slushZ+=(clamp(-az*.003,-.11,.11)-p.slushZ)*follow;
  if(p.grounded)p.expression=p.squash<-.055?'land':p.shear>.25?'strain':'calm';else p.expression=p.vy>0?'jump':'fall';
 }
 function volumeCollision(w,level){
  const p=w.p,r=radius(p.m)*.80,hh=halfHeight(p.m);
  for(const o of candidates(level,p.x,p.z,p.x,p.z,r+.01)){
   if(o.relay&&!w.activated.has(o.relay))continue;
   const pose=platformPose(o,w.time,w),c=Math.cos(pose.yaw),s=Math.sin(pose.yaw),dx=p.x-pose.x,dz=p.z-pose.z,lx=dx*c-dz*s,lz=dx*s+dz*c;
   const localX=clamp(lx,-(o.w||4)*.5,(o.w||4)*.5),localZ=clamp(lz,-(o.d||4)*.5,(o.d||4)*.5);
   const edgeX=pose.x+localX*c+localZ*s,edgeZ=pose.z-localX*s+localZ*c;
   const top=sample(o,p.x,p.z,w.time,w)?.height??sample(o,edgeX,edgeZ,w.time,w)?.height??pose.y,bottom=top-(o.h??.6);
   if(p.y-hh>=top-.065||p.y+hh<=bottom+.02)continue;
   let nx=0,nz=0,depth=0;
   if(o.visual==='leaf'){
    const rx=(o.w||4)*.5+r,rz=(o.d||4)*.5+r,q=len(lx/rx,lz/rz);
    if(q<1){const tx=q?lx/q:rx,tz=q?lz/q:0,ex=tx-lx,ez=tz-lz,d=len(ex,ez);nx=d?ex/d:1;nz=d?ez/d:0;depth=d;}
   }else if(o.type==='disc'){
    const R=o.r||Math.min(o.w||4,o.d||4)*.5,d=len(lx,lz);if(d<R+r){nx=d?lx/d:1;nz=d?lz/d:0;depth=R+r-d;}
   }else{
    const a=(o.w||4)*.5,b=(o.d||4)*.5,qx=clamp(lx,-a,a),qz=clamp(lz,-b,b),ex=lx-qx,ez=lz-qz,d=len(ex,ez);
    if(d>0&&d<r){nx=ex/d;nz=ez/d;depth=r-d;}
    else if(d===0){const px=a+r-Math.abs(lx),pz=b+r-Math.abs(lz);if(px<pz){nx=lx>=0?1:-1;depth=px;}else{nz=lz>=0?1:-1;depth=pz;}}
   }
   if(depth>0){const wx=nx*c+nz*s,wz=-nx*s+nz*c;p.x+=wx*(depth+.002);p.z+=wz*(depth+.002);const v=p.vx*wx+p.vz*wz;if(v<0){p.vx-=wx*v;p.vz-=wz*v;}p.wobble=Math.max(p.wobble,.45);}
  }
 }
 function step(w,level,dt,command={}){
  if(w.state!=='run'||!Number.isFinite(dt)||dt<=0)return;
  dt=Math.min(dt,.04);const previousTime=w.time;w.time+=dt;w.spillCooldown-=dt;w.collisionCooldown-=dt;
  const p=w.p,oldX=p.vx,oldZ=p.vz,br=!!command.brake,held=!!command.jump,mag=len(command.x||0,command.z||0),div=Math.max(1,mag),ax=(command.x||0)/div,az=(command.z||0)/div;
  if(held&&!w.jumpHeld)w.jumpBufferUntil=w.time+.13;
  if(!held&&w.jumpHeld&&p.jumping&&p.vy>0&&!p.jumpCut){if(p.jumpAge<.18)p.vy*=.45;p.jumpCut=true;}
  w.jumpHeld=held;updateTilts(w,level,dt);
  w.carryX=w.carryZ=0;
  if(p.grounded&&p.support){
   const o=spatial(level).byId.get(p.support);
   if(o){const a=platformPose(o,previousTime,w),b=platformPose(o,w.time,w);w.carryX=(b.x-a.x)/dt;w.carryZ=(b.z-a.z)/dt;p.x+=b.x-a.x;p.z+=b.z-a.z;const q=sample(o,p.x,p.z,w.time,w);if(q){p.y=q.height+halfHeight(p.m);p.vy=q.vy;}}
  }
  let ground=surface(level,p.x,p.z,w.time,w),foot=p.y-halfHeight(p.m);
  const near=ground&&!p.jumping&&foot>=ground.height-.07&&foot<=ground.height+.17&&p.vy<=ground.vy+.6;
  if(near){p.grounded=true;p.support=ground.platform.id;p.y=ground.height+halfHeight(p.m);p.vy=ground.vy;p.fall=0;p.lastGroundedTime=w.time;p.jumpConsumed=false;}else{p.grounded=false;p.support=null;}
  if(w.jumpBufferUntil>=w.time&&!p.jumpConsumed&&(p.grounded||w.time-(p.lastGroundedTime??-Infinity)<=.12))startJump(w,held,ground?.vy||0);
  const material=ground?.platform.material||'grass',drag=br?11:material==='ice'||material==='wet'?.85:material==='gel'?6:material==='rock'?2.8:material==='wood'?2.3:2.5;
  const acceleration=br?5.5:material==='gel'?9:13.5,gx=p.grounded?-G*(ground.nx||0):0,gz=p.grounded?-G*(ground.nz||0):0;
  let fx=0,fz=0;if(p.grounded){fx=ground.flowX||0;fz=ground.flowZ||0;if(material==='current'){const f=Math.sin(w.time*TAU/(ground.platform.flowPeriod||4));fx*=f;fz*=f;}}
  const grip=p.grounded?1:.35;
  p.vx=(p.vx+(ax*acceleration*grip+gx+fx)*dt)*Math.exp(-dt*(p.grounded?drag:.12));p.vz=(p.vz+(az*acceleration*grip+gz+fz)*dt)*Math.exp(-dt*(p.grounded?drag:.12));
  const speed=len(p.vx,p.vz),max=material==='ice'||material==='wet'?6.2:5.2;if(speed>max){p.vx*=max/speed;p.vz*=max/speed;}
  const previous={x:p.x,y:p.y,z:p.z,foot:p.y-halfHeight(p.m),head:p.y+halfHeight(p.m)};
  p.x+=p.vx*dt;p.z+=p.vz*dt;collide(w,level,dt);
  const next=surface(level,p.x,p.z,w.time,w);
  if(p.grounded&&next&&Math.abs(next.height-previous.foot)<.23){p.y=next.height+halfHeight(p.m);p.vy=next.vy;p.support=next.platform.id;}
  else{
   p.grounded=false;p.support=null;p.jumpAge=(p.jumpAge||0)+dt;
   p.vy-=G*(p.jumping&&held&&p.jumpAge<.2&&p.vy>0?.65:1)*dt;p.y+=p.vy*dt;p.fall+=dt;
   let landing=null;
   for(const o of candidates(level,previous.x,previous.z,p.x,p.z,.01)){
    const a=sample(o,previous.x,previous.z,previousTime,w),b=sample(o,p.x,p.z,w.time,w);if(!b)continue;
    const oldHeight=a?.height??b.height,relative=p.vy-b.vy;
    if(relative<=0&&previous.foot>=oldHeight-.035&&p.y-halfHeight(p.m)<=b.height+.015&&(!landing||b.height>landing.height))landing=b;
   }
   if(landing){
    const impact=Math.max(0,landing.vy-p.vy);p.y=landing.height+halfHeight(p.m);p.vy=landing.vy;p.grounded=true;p.support=landing.platform.id;p.fall=0;p.jumping=false;p.jumpConsumed=false;p.lastGroundedTime=w.time;p.wobble=Math.min(1,.25+impact*.07);
    p.squashV=(p.squashV||0)-Math.min(4.5,impact*.55);p.expression='land';if(impact>2)emit(w,'land','Aterrizaje.');if(w.jumpBufferUntil>=w.time)startJump(w,held,landing.vy);
   }else if(p.vy>0){
    let ceiling=null;
    for(const o of candidates(level,previous.x,previous.z,p.x,p.z,.01)){
     const a=sample(o,previous.x,previous.z,previousTime,w),b=sample(o,p.x,p.z,w.time,w);if(!b)continue;
     const bottom=b.height-(o.h??.6),oldBottom=(a?.height??b.height)-(o.h??.6);
     if(previous.head<=oldBottom+.025&&p.y+halfHeight(p.m)>=bottom&&(!ceiling||bottom<ceiling.bottom))ceiling={bottom,vy:b.vy};
    }
    if(ceiling){p.y=ceiling.bottom-halfHeight(p.m)-.003;p.vy=Math.min(0,ceiling.vy);p.jumpCut=true;p.squashV=-1.3;}
   }
  }
  volumeCollision(w,level);evolveSkin(p,dt,(p.vx-oldX)/dt,(p.vz-oldZ)/dt);bodyDeformation(p,dt,(p.vx-oldX)/dt,(p.vz-oldZ)/dt);p.wobble*=Math.exp(-dt*4);
  spill(w,level,dt);updateEffects(w,level,dt);if(p.grounded)w.lastGroundY=p.y-halfHeight(p.m);
  const failFloor=level.fastRecovery?Math.max(w.minY,(w.lastGroundY??p.y)-5.5):w.minY;
  if(p.y<failFloor||p.m<1){w.state='fail';emit(w,'fail','Has caído. Reintenta desde la última baliza.');}else if(p.m<(level.need||35)&&!recoverable(w,level)){w.state='fail';emit(w,'fail','No queda agua suficiente. Recupera desde el manantial.');}
 }
 function objectHeight(w,level,o){
  let best=null,distance=Infinity;for(const p of candidates(level,o.x,o.z)){
   if(o.platform&&p.id!==o.platform)continue;
   const q=sample(p,o.x,o.z,w.time,w);if(!q)continue;
   const d=Math.abs(q.height-(o.y??0));if(d<distance){best=q;distance=d;}
  }
  return best?best.height:(o.y||0);
 }
 function nearby(w,level){
  if(w.state!=='run'||!w.p.grounded)return null;
  let nearest=null,distance=1.15;
  for(const o of level.objects||[]){
   if((o.type==='capsule'||o.type==='explore')&&w.collected.has(o.id)||o.type==='relay'&&w.activated.has(o.id)||o.type==='checkpoint'&&w.visited.has(o.id))continue;
   const d=len(o.x-w.p.x,o.z-w.p.z);
   if(d<distance&&Math.abs(objectHeight(w,level,o)+halfHeight(w.p.m)-w.p.y)<.8){distance=d;nearest=o;}
  }
  return nearest;
 }
 function interact(w,level){
  const o=nearby(w,level);if(!o)return null;
  const p=w.p;
  if(o.type==='capsule'){
   const gain=Math.min(100-p.m,o.amount||24);p.m+=gain;w.collected.add(o.id);burst(w,o.x,p.y,o.z,'#a4ffb2');emit(w,'power','Cápsula: +'+Math.round(gain)+'% de masa.');
  }else if(o.type==='checkpoint'){
   if(level.refillCheckpoints&&p.m<75){const gain=75-p.m;p.m=75;w.loss=Math.max(0,w.loss-gain);}
   w.visited.add(o.id);w.checkpoint={x:o.x,y:objectHeight(w,level,o)+halfHeight(p.m),z:o.z,m:p.m,activated:[...w.activated],collected:[...w.collected],visited:[...w.visited],loss:w.loss,committed:w.committed,explored:w.explored};burst(w,o.x,p.y,o.z,'#81e9ff',16);emit(w,'checkpoint','Baliza guardada.');
  }else if(o.type==='relay'){
   const cost=o.cost??25;
   if(p.m<=cost+1){emit(w,'blocked','Necesitas más masa para activar este mecanismo.');return o;}
   p.m-=cost;w.committed+=cost;w.activated.add(o.id);if(o.target)w.activated.add(o.target);burst(w,o.x,p.y,o.z,'#d8a4ff',16);emit(w,'relay','Mecanismo activado: −'+cost+'% de masa.');
  }else if(o.type==='explore'){
   w.collected.add(o.id);w.explored++;burst(w,o.x,p.y,o.z,'#ffce65',16);emit(w,'explore','Descubrimiento encontrado.');
  }else if(o.type==='goal'){
   const required=(level.objects||[]).filter(q=>q.type==='checkpoint'&&q.required!==false);
   if(required.some(q=>!w.visited.has(q.id))){emit(w,'blocked','Activa las balizas del recorrido antes de salir.');return o;}
   if(p.m<(level.need||50)){emit(w,'blocked','La meta necesita '+(level.need||50)+'% de masa.');return o;}
   w.state='win';w.stars=1+(p.m>=Math.min(95,(level.need||50)+20)?1:0)+(w.time<=(level.par||120)?1:0);emit(w,'win','Experimento completado.');burst(w,p.x,p.y,p.z,'#a8ffe4',28);
  }
  p.wobble=.7;return o;
 }
 function restore(w,level){
  if(!w.checkpoint)return false;
  const c=w.checkpoint;if(level.refillCheckpoints&&c.m<75)c.m=75;w.p={x:c.x,y:c.y,z:c.z,m:c.m,vx:0,vy:0,vz:0,skin:Array(N).fill(1),skinV:Array(N).fill(0),grounded:true,support:null,fall:0,wobble:0,shear:0,lipX:0,lipZ:0};
  Object.assign(w.p,{squash:0,squashV:0,slushX:0,slushZ:0,expression:'calm',jumpAge:0,jumpConsumed:false,lastGroundedTime:w.time});w.jumpHeld=false;w.jumpBufferUntil=-1;
  w.activated=new Set(c.activated);w.collected=new Set(c.collected);w.visited=new Set(c.visited);w.loss=c.loss;w.committed=c.committed;w.explored=c.explored;w.beads=[];w.particles=[];w.spillBank=0;w.tilts={};w.time+=level.checkpointPenalty??0;w.state='run';
  const s=surface(level,c.x,c.z,w.time,w);if(s){w.p.y=s.height+halfHeight(c.m);w.p.support=s.platform.id;w.lastGroundY=s.height;}
  emit(w,'checkpoint','Agua recuperada desde el último manantial.');return true;
 }
 root.LabPhysics={create,step,sample,surface,platformPose,obstaclePose,nearby,interact,restore,radius,halfHeight,evolveSkin,recoverable,objectHeight,broadphaseStats};
})(typeof window!=='undefined'?window:globalThis);
