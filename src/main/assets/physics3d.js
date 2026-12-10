'use strict';
/* Lightweight fixed-step liquid-body approximation. World axes: +Y up, -Z forward.
   A coupled radial spring surface redistributes volume; support sampling releases
   real mass into ballistic droplets. Not a volumetric fluid solver. */
(function(root){
 const TAU=Math.PI*2,N=32,G=11.5;
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),len=Math.hypot;
 const radius=m=>.48*Math.cbrt(Math.max(0,m)/100);
 const halfHeight=m=>radius(m)*.52;
 const directions=Array.from({length:N},(_,i)=>[Math.cos(i*TAU/N),Math.sin(i*TAU/N)]);
 const phase=(o,t)=>(t/(o.period||5)+(o.phase||0))*TAU;
 function platformPose(o,t,world){
  const pose={x:o.x||0,z:o.z||0,y:o.y||0,yaw:o.yaw||0,tiltX:0,tiltZ:0,vy:0};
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
  if(o.type==='disc'){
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
  for(const o of level.platforms||[]){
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
  const hit=surface(level,w.p.x,w.p.z,0);w.p.y=(hit?.height??start.y??0)+halfHeight(100);w.p.support=hit?.platform.id||null;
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
  for(const o of level.platforms||[])if(o.type==='tilt'){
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
 function step(w,level,dt,command={}){
  if(w.state!=='run'||!Number.isFinite(dt)||dt<=0)return;
  dt=Math.min(dt,.04);w.time+=dt;w.spillCooldown-=dt;w.collisionCooldown-=dt;
  const p=w.p,oldX=p.vx,oldZ=p.vz,br=!!command.brake,mag=len(command.x||0,command.z||0),div=Math.max(1,mag),ax=(command.x||0)/div,az=(command.z||0)/div;
  updateTilts(w,level,dt);
  const ground=surface(level,p.x,p.z,w.time,w),foot=p.y-halfHeight(p.m);
  const near=ground&&foot>=ground.height-.48&&foot<=ground.height+.16&&p.vy<=ground.vy+1;
  if(near){p.grounded=true;p.support=ground.platform.id;p.y=ground.height+halfHeight(p.m);p.vy=ground.vy;p.fall=0;}else{p.grounded=false;p.support=null;}
  const material=ground?.platform.material||'ceramic',drag=br?11:material==='ice'?.75:material==='gel'?6:2.5;
  const acceleration=br?5.5:material==='gel'?9:13.5;
  const gx=p.grounded?-G*(ground.nx||0):0,gz=p.grounded?-G*(ground.nz||0):0;
  let fx=0,fz=0;
  if(p.grounded){
   fx=ground.flowX||0;fz=ground.flowZ||0;
   if(material==='current'){const f=Math.sin(w.time*TAU/(ground.platform.flowPeriod||4));fx*=f;fz*=f;}
  }
  const grip=p.grounded?1:.18;
  p.vx=(p.vx+(ax*acceleration*grip+gx+fx)*dt)*Math.exp(-dt*(p.grounded?drag:.15));
  p.vz=(p.vz+(az*acceleration*grip+gz+fz)*dt)*Math.exp(-dt*(p.grounded?drag:.15));
  const speed=len(p.vx,p.vz),max=material==='ice'?6.2:5.2;if(speed>max){p.vx*=max/speed;p.vz*=max/speed;}
  p.x+=p.vx*dt;p.z+=p.vz*dt;
  collide(w,level,dt);
  const next=surface(level,p.x,p.z,w.time,w);
  if(p.grounded&&next&&Math.abs(next.height-(p.y-halfHeight(p.m)))<.5){p.y=next.height+halfHeight(p.m);p.vy=next.vy;p.support=next.platform.id;}
  else{
   p.grounded=false;p.vy-=G*dt;p.y+=p.vy*dt;p.fall+=dt;
   if(next&&p.y-halfHeight(p.m)<=next.height&&p.y-halfHeight(p.m)>next.height-.5&&p.vy<next.vy){p.y=next.height+halfHeight(p.m);p.vy=next.vy;p.grounded=true;p.support=next.platform.id;p.fall=0;p.wobble=.8;}
  }
  evolveSkin(p,dt,(p.vx-oldX)/dt,(p.vz-oldZ)/dt);p.wobble*=Math.exp(-dt*4);
  spill(w,level,dt);updateEffects(w,level,dt);
  if(p.y<w.minY||p.m<1){w.state='fail';emit(w,'fail','Has caído. Reintenta desde la última baliza.');}
  else if(p.m<(level.need||50)&&!recoverable(w,level)){w.state='fail';emit(w,'fail','No queda masa suficiente. Recupera desde la baliza.');}
 }
 function objectHeight(w,level,o){
  const s=surface(level,o.x,o.z,w.time);
  return s?s.height:(o.y||0);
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
  const c=w.checkpoint;w.p={x:c.x,y:c.y,z:c.z,m:c.m,vx:0,vy:0,vz:0,skin:Array(N).fill(1),skinV:Array(N).fill(0),grounded:true,support:null,fall:0,wobble:0,shear:0,lipX:0,lipZ:0};
  w.activated=new Set(c.activated);w.collected=new Set(c.collected);w.visited=new Set(c.visited);w.loss=c.loss;w.committed=c.committed;w.explored=c.explored;w.beads=[];w.particles=[];w.spillBank=0;w.tilts={};w.time+=8;w.state='run';
  const s=surface(level,c.x,c.z,w.time);if(s){w.p.y=s.height+halfHeight(c.m);w.p.support=s.platform.id;}
  emit(w,'checkpoint','Recuperación desde baliza: +8 s.');return true;
 }
 root.LabPhysics={create,step,sample,surface,platformPose,obstaclePose,nearby,interact,restore,radius,halfHeight,evolveSkin,recoverable,objectHeight};
})(typeof window!=='undefined'?window:globalThis);
