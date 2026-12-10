'use strict';
const $=id=>document.getElementById(id), canvas=$('board'), ctx=canvas.getContext('2d');
const MAX_SPEED=4.2;
const levels=[
 {name:'Despegue',need:55,par:13,hint:'Domina la inercia. Frena antes de la curva.',m:['.........','.........','....FFF..','....FCF..','....FFF..','..FFF....','..FSF....','..FFF....','.........']},
 {name:'El hilo',need:59,par:17,hint:'El puente tiene un solo carril.',m:['.........','......FFF','......FCF','...FFFFFF','...F.....','...F.....','.FFFF....','.FSFF....','.........']},
 {name:'Peaje de plata',need:55,par:20,hint:'Activa el relé violeta cediendo 25% de masa.',m:['.........','.....FFFF','.....CF.F','.....F.FF','.....FFGF','......RF.','...FFFFF.','...FSFF..','.........']},
 {name:'Viento cruzado',need:60,par:24,hint:'Las turbinas empujan. La cápsula verde repone masa.',m:['.........','.FFF.....','.FCFFFFF.','.FF>>KFF.','......FF.','..FF<<FF.','..F......','.FSFF....','.........']},
 {name:'Pulso doble',need:43,par:27,hint:'Cada relé consume masa. No dejes pasar la cápsula.',m:['.........','.....FCF.','.....J...','...FFFQ..','...F.....','...G.....','..RFFK...','..FSFF...','.........']},
 {name:'El colector',need:64,par:32,hint:'Abre el relé; cruza los impulsores y toma la cápsula.',m:['.........','.....CFF.','...R.G...','.FFF.F^..','.F...F^..','.K...F^F.','.F...FFK.','.FS..FF..','..FFFF...']}
 ];
const tutorialCount=levels.length;
levels.push(...campaign);
const key='gota-vector-v01', isNative=!!window.VectorAndroid;
let save={unlock:0,best:{},muted:false};try{const a=JSON.parse(localStorage.getItem(key));if(a&&Number.isInteger(a.unlock)&&a.best) save=a;}catch{}
const persist=()=>{try{localStorage.setItem(key,JSON.stringify(save));}catch{}};
const clip=(v,l,h)=>Math.max(l,Math.min(h,v));
const hypot=Math.hypot;
let index=0, level, p, particles, trail, losses, beads, pickups, fired, sampled, mode='touch', touch=null, nudge=null, guide=null, brake=false;
let visited, checkpoint;
let state='ready', menu=false, elapsed=0, hintFor=0,last=0, audio;
const keys=new Set(),surfaceInput=document.querySelector('main'),action=$('interact');
const brakeControl=$('brake');
let brakePointer=null;
function setBrake(on){
 brake=on;
 brakeControl?.classList.toggle('pressed',on);
 brakeControl?.setAttribute('aria-pressed',String(on));
}
function clearControls(){
 clearTouch();keys.clear();
 const previous=brakePointer;brakePointer=null;setBrake(false);
 if(previous!==null&&brakeControl?.hasPointerCapture(previous))brakeControl.releasePointerCapture(previous);
}
function pauseGame(){
 clearControls();menu=true;action.hidden=true;show('levels');
}
// Android calls this explicitly before its WebView is suspended. A backgrounded
// game must remain paused when resumed, even if the platform sends no blur.
window.vectorPause=()=>{if(state==='run'&&!menu)pauseGame();};
function beep(type){
 if(save.muted)return;
 try{
  audio??=new (window.AudioContext||window.webkitAudioContext)();
  if(audio.state==='suspended')audio.resume().catch(()=>{});
  const sounds={go:[270,460,.11],edge:[168,60,.11],power:[485,815,.18],fail:[240,53,.30],win:[480,920,.37]};
  const [a,b,d]=sounds[type]||sounds.go, t=audio.currentTime, osc=audio.createOscillator(), amp=audio.createGain();
  osc.type=type==='edge'?'triangle':'sine';osc.frequency.setValueAtTime(a,t);osc.frequency.exponentialRampToValueAtTime(b,t+d);
  amp.gain.setValueAtTime(.0001,t);amp.gain.exponentialRampToValueAtTime(.085,t+.018);amp.gain.exponentialRampToValueAtTime(.0001,t+d);
  osc.connect(amp).connect(audio.destination);osc.start(t);osc.stop(t+d+.01);
 }catch{}
}
function take(x,y){return level.m[Math.floor(y)]?.[Math.floor(x)]||'.';}
function gateClose(t){return (t==='G'&&!fired.has('R'))||(t==='J'&&!fired.has('Q'));}
function safe(x,y){const t=take(x,y);return t!=='.'&&!gateClose(t);}
const objectNames={R:'Ceder 25%',Q:'Ceder 25%',K:'Absorber +24%',B:'Activar baliza',C:'Entrar a la meta'};
function nearby(){
 if(state!=='run'||menu||p.fall>.06)return null;
 let found=null,dist=.91;
 for(let y=Math.floor(p.y)-1;y<=Math.floor(p.y)+1;y++)for(let x=Math.floor(p.x)-1;x<=Math.floor(p.x)+1;x++){
  const t=take(x+.5,y+.5),k=x+','+y;
  if(!(t in objectNames)||fired.has(t)||pickups.has(k)||visited.has(k))continue;
  const d=hypot(p.x-x-.5,p.y-y-.5);
  if(d<dist){dist=d;found={x:x+.5,y:y+.5,t,k};}
 }
 return found;
}
function interact(){
 const ob=nearby();
 if(!ob)return;
 clearTouch();
 if(ob.t==='R'||ob.t==='Q'){
  if(p.m>=26)spread(ob);else feedback('El relé necesita al menos 26% de masa.');
 }else if(ob.t==='K'){
  pickups.add(ob.k);p.m=Math.min(100,p.m+24);burst(ob.x,ob.y,13,'#6bffd6');feedback('Cápsula absorbida: +24% de masa.');hintFor=2;beep('power');
 }else if(ob.t==='B')markCheckpoint(ob);
 else if(ob.t==='C'){
  if(level.count&&visited.size<level.count){feedback('Activa todas las balizas azules antes de llegar.');hintFor=2;}
  else if(p.m<level.need){feedback('La meta necesita '+level.need+'% de masa. Busca una cápsula verde.');hintFor=2;}
  else finish(true);
 }
 ui();draw(performance.now()/1000);
}
function feedback(s){$('status').textContent=s;}
function reset(i,play=false){
 index=clip(i,0,levels.length-1);level=levels[index];particles=[];trail=[];losses={rim:0,committed:0};beads=[];pickups=new Set();fired=new Set();elapsed=0;hintFor=0;sampled=0;brake=false;visited=new Set();checkpoint=null;clearControls();resetCamera();
 const y=level.m.findIndex(row=>row.includes('S')),x=level.m[y].indexOf('S');
 p={x:x+.5,y:y+.5,z:terrainHeight(level,x+.5,y+.5),vx:0,vy:0,m:100,fall:0,hot:0,lipX:0,lipY:0,shear:0,drip:0,wobble:0};state=play?'run':'ready';
 menu=false;show(play?'':'ready');ui();feedback(level.count?'Activa las balizas azules y conserva tu masa.':'Cruza sin derramar. El borde cuesta masa.');draw(0);
}
function clearTouch(){
 const prev=touch;touch=null;nudge=null;guide=null;
 if(prev&&surfaceInput.hasPointerCapture(prev.id))surfaceInput.releasePointerCapture(prev.id);
}
function ui(){
 $('mass').textContent=Math.ceil(Math.max(0,p.m))+'%';$('loss').textContent=losses.rim>=1?'−'+Math.floor(losses.rim)+'%':'';$('fill').style.width=clip(p.m,0,100)+'%';
 $('fill').style.background=p.m<level.need?'var(--pink)':'var(--aqua)';
 $('time').textContent=elapsed.toFixed(1)+' s';$('goal').textContent=level.need+'%';
 $('sector').textContent=String(index+1).padStart(2,'0')+' · '+level.name;
 $('hint').textContent=level.count?'BALIZAS '+visited.size+'/'+level.count:'TUTORIAL '+(index+1)+'/'+tutorialCount;

}
function show(kind, data={}){
 const modal=$('modal'), el=$('dialog');modal.hidden=!kind;if(!kind){el.replaceChildren();return;}
 const title=(s)=>{const e=document.createElement('h2');e.textContent=s;el.append(e)};
 const para=(s,cls)=>{const e=document.createElement('p');e.textContent=s;if(cls)e.className=cls;el.append(e)};
 const button=(s,f,c='',parent=el)=>{const e=document.createElement('button');e.textContent=s;e.className=c;e.onclick=f;parent.append(e);return e;};
 el.replaceChildren();
 if(kind==='levels'){
  title('Pausa');
  button('Continuar',()=>{menu=false;show(state==='ready'?'ready':state==='win'?'win':state==='fail'?'fail':'',lastResult);},'primary');
  button('Reiniciar sector',()=>reset(index,true));
  button(mode==='tilt'?'Usar toques':'Usar inclinación',()=>switchMode());
  if(mode==='tilt'){
   button('Centrar y continuar',()=>{menu=false;show(state==='ready'?'ready':state==='win'?'win':state==='fail'?'fail':'',lastResult);startCenter();});
   button('Sensibilidad: '+({low:'Suave',normal:'Normal',high:'Rápida'}[sensitivity]),()=>{
    sensitivity=sensitivity==='low'?'normal':sensitivity==='normal'?'high':'low';
    motionState.setSensitivity(sensitivity);try{localStorage.setItem('gota-vector-tilt',sensitivity);}catch{}show('levels');
   });
  }
  for(const [label,lo,hi] of [['Tutorial',0,tutorialCount],['Campaña · Ciudad suspendida',tutorialCount,levels.length]]){
   para(label,'chapter');const grid=document.createElement('div');grid.className='levels';el.append(grid);
   for(let i=lo;i<hi;i++){
    const stars=save.best[i]?.stars||0;
    button((i+1)+'. '+levels[i].name+(stars?' '+'★'.repeat(stars):''),()=>reset(i),i===index?'primary':'',grid).disabled=i>save.unlock;
   }
  }
  button(save.muted?'Activar sonido':'Silenciar',()=>{save.muted=!save.muted;persist();show('levels');});return;
 }
 if(kind==='ready'){
  para(level.count?'CAMPAÑA · '+(index-tutorialCount+1)+' / '+campaign.length:'TUTORIAL · '+(index+1)+' / '+tutorialCount,'chapter');
  title(level.name);para(level.hint);para('Llega a la meta con '+level.need+'% de masa'+(level.count?' y todas las balizas.':'.'));
  if(index===0)para('Apoya un dedo en cualquier zona libre y deslízalo en la dirección deseada: arriba es arriba y derecha es derecha. Un arrastre corto mueve despacio; uno largo acelera. Suelta para desacelerar o mantén Freno con otro dedo. Cerca de un objeto, tócalo. En teclado: WASD o flechas, Espacio para frenar y E para interactuar.');
  if(level.count)para('Estrella de tiempo: '+level.par+' s.','time-goal');
  button('Jugar',()=>{state='run';show('');beep('go');},'primary');return;
 }
 if(kind==='win'){
  title(index===levels.length-1?'Campaña superada':index===tutorialCount-1?'Tutorial completo':'Sector superado');para('★'.repeat(data.stars||1),'stars');
  para(Math.ceil(p.m)+'% de masa · '+elapsed.toFixed(1)+' s');
  if(index+1<levels.length)button(index===tutorialCount-1?'Abrir campaña':'Siguiente',()=>reset(index+1),'primary');
  button('Otra vuelta',()=>reset(index,true));return;
 }
 title('Gota perdida');para(data.reason||'Retoma el circuito y frena antes del borde.');
 if(checkpoint)button('Volver a la baliza (+8 s)',resumeCheckpoint,'primary');
 button(checkpoint?'Desde el inicio':'Reintentar',()=>{reset(index,true);beep('go');},checkpoint?'':'primary');
}
let lastResult={};
function markCheckpoint(ob){
 const loc=ob.k;
 if(visited.has(loc))return;
 visited.add(loc);checkpoint={x:ob.x,y:ob.y,m:p.m,fired:[...fired],pickups:[...pickups],visited:[...visited]};
 burst(p.x,p.y,19,'#78f9ff');hintFor=2.4;feedback('Baliza '+visited.size+' de '+level.count+' guardada.');beep('power');
}
function resumeCheckpoint(){
 if(!checkpoint||state!=='fail')return;
 const c=checkpoint;
 p={x:c.x,y:c.y,z:terrainHeight(level,c.x,c.y),vx:0,vy:0,m:c.m,fall:0,hot:0,lipX:0,lipY:0,shear:0,drip:0,wobble:0};
 fired=new Set(c.fired);pickups=new Set(c.pickups);visited=new Set(c.visited);
 beads=[];particles=[];trail=[];losses={rim:0,committed:0};sampled=0;clearControls();resetCamera();
 elapsed+=8;state='run';menu=false;show('');hintFor=2;feedback('De vuelta en la baliza.');ui();beep('go');
}
function windPhase(time){return Math.sin(time*Math.PI/1.45);}

function finish(won,reason){
 if(state!=='run')return;
 state=won?'win':'fail';clearControls();
 if(!won&&p.fall>.28&&p.m>0){
  beads.push({x:p.x,y:p.y,base:p.z,z:radius()*.55-12*p.fall*p.fall,vx:p.vx*.72,vy:p.vy*.72,vz:-3.9,amount:p.m,relay:false,life:.88});
  losses.rim+=p.m;p.m=0;p.drip=0;ui();
 }
 if(won){
  const stars=1+(p.m>=Math.min(95,level.need+19)?1:0)+(elapsed<=level.par?1:0);
  const past=save.best[index];
  if(!past||stars>past.stars||(stars===past.stars&&elapsed<past.t))save.best[index]={stars,t:elapsed};
  save.unlock=Math.max(save.unlock,Math.min(index+1,levels.length-1));persist();lastResult={stars};beep('win');
 } else {lastResult={reason};burst(p.x,p.y,18,'#78d8fa');beep('fail');}
 show(state,lastResult);
}
function spread(ob=nearby()){
 if(state!=='run'||menu||!ob||!['R','Q'].includes(ob.t)||p.m<26)return;
 const type=ob.t;
 fired.add(type);p.m-=25;losses.committed+=25;
 for(let i=0;i<5;i++){const a=i*Math.PI*2/5;beads.push({x:p.x+.12*Math.cos(a),y:p.y+.12*Math.sin(a),base:p.z,z:.25,vx:Math.cos(a)*.23,vy:Math.sin(a)*.23,vz:.6,amount:5,relay:true,life:.43});}
 p.wobble=.7;burst(p.x,p.y,14,'#cc9fff');feedback('Relé encendido. La puerta quedó abierta.');hintFor=2;beep('power');ui();
}
function burst(x,y,n,color){
 for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2,v=.25+Math.random()*2;particles.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,t:.25+Math.random()*.45,color,r:.018+Math.random()*.043});}
 if(particles.length>100)particles.splice(0,particles.length-100);
}
function touchSteering(){
 const x=(keys.has('arrowright')||keys.has('d')?1:0)-(keys.has('arrowleft')||keys.has('a')?1:0);
 const y=(keys.has('arrowdown')||keys.has('s')?1:0)-(keys.has('arrowup')||keys.has('w')?1:0);
 if(x||y)return {axis:toWorld(x/hypot(x,y),y/hypot(x,y)),br:false};
 if(touch){
  // Relative analog input in CSS pixels. Neither player position, camera scale,
  // elevation nor display density may rotate or change the control response.
  const dx=touch.x-touch.sx,dy=touch.y-touch.sy,dist=hypot(dx,dy);
  const range=64,deadzone=7,mag=clip((dist-deadzone)/(range-deadzone),0,1);
  return {axis:dist?[dx/dist*mag,dy/dist*mag]:[0,0],br:dist<=deadzone};
 }
 if(mode==='tilt'){
  const t=performance.now(),tilt=motionState.output(t);
  if(motionState.status(t)==='tracking')return {axis:toWorld(...tilt),br:hypot(...tilt)<.03};
 }
 return {axis:[0,0],br:true};
}
function radius(m=p.m){return .40*Math.cbrt(Math.max(0,m)/100);}
const SKIN_N=32,skinDirections=Array.from({length:SKIN_N},(_,i)=>[Math.cos(i*Math.PI*2/SKIN_N),Math.sin(i*Math.PI*2/SKIN_N)]);
function ensureSkin(){
 if(!p.skin||p.skin.length!==SKIN_N){p.skin=Array(SKIN_N).fill(1);p.skinV=Array(SKIN_N).fill(0);}
 else if(!p.skinV||p.skinV.length!==SKIN_N)p.skinV=Array(SKIN_N).fill(0);
}
function evolveSkin(dt,accelX=0,accelY=0){
 ensureSkin();
 if(dt<=0)return;
 const speed=hypot(p.vx,p.vy),acceleration=hypot(accelX,accelY);
 const vx=speed?p.vx/speed:0,vy=speed?p.vy/speed:0;
 const ax=acceleration?accelX/acceleration:0,ay=acceleration?accelY/acceleration:0;
 const lip=hypot(p.lipX,p.lipY),lx=lip?p.lipX/lip:0,ly=lip?p.lipY/lip:0;
 const stretch=.095*clip(speed/MAX_SPEED,0,1),squash=.055*clip(acceleration/20,0,1);
 const target=skinDirections.map(([x,y])=>{
  const along=x*vx+y*vy,force=x*ax+y*ay,edge=Math.max(0,x*lx+y*ly);
  return 1+stretch*(2*along*along-1)-squash*(2*force*force-1)+.10*clip(p.shear,0,1)*edge*edge*edge+.025*p.wobble*(4*x*x*x-3*x);
 });
 // A ring of damped radial springs shares curvature forces with its neighbors.
 // Integrate smaller physical steps so surface waves remain stable on slow frames.
 const count=Math.max(1,Math.ceil(dt*180)),h=dt/count,damping=Math.exp(-9*h);
 for(let step=0;step<count;step++){
  const old=p.skin.slice();
  for(let i=0;i<SKIN_N;i++){
   const curvature=old[(i+SKIN_N-1)%SKIN_N]+old[(i+1)%SKIN_N]-2*old[i];
   const force=100*(target[i]-old[i])+65*curvature;
   p.skinV[i]=clip((p.skinV[i]+force*h)*damping,-3,3);
   p.skin[i]=clip(old[i]+p.skinV[i]*h,.80,1.22);
  }
  // Project out uniform expansion: mass sets the base radius, while shape waves
  // redistribute its area. Also remove radial velocity that would inflate it.
  const area=p.skin.reduce((sum,r)=>sum+r*r,0)/SKIN_N,normalize=1/Math.sqrt(area);
  for(let i=0;i<SKIN_N;i++)p.skin[i]=clip(p.skin[i]*normalize,.80,1.22);
  const radial=p.skin.reduce((sum,r,i)=>sum+r*p.skinV[i],0)/p.skin.reduce((sum,r)=>sum+r*r,0);
  for(let i=0;i<SKIN_N;i++)p.skinV[i]-=p.skin[i]*radial;
 }
}
function toWorld(sx,sy){
 // The simulation axes match the overhead camera's screen axes exactly.
 return [sx,sy];
}
function chip(amount,x,y){
 const f=Math.max(.001,hypot(x,y)),dx=x/f,dy=y/f,r=radius();
 beads.push({x:p.x+dx*(r+.035),y:p.y+dy*(r+.035),base:p.z,z:.12,vx:dx*.86+p.vx*.55,vy:dy*.86+p.vy*.55,vz:.45,amount,relay:false,life:1.25,born:elapsed});
 if(beads.length>42)beads.shift();
}
function spill(dt){
 const r=radius(),samples=16;
 let n=0,x=0,y=0;
 for(let i=0;i<samples;i++){const a=i*Math.PI*2/samples,dx=Math.cos(a),dy=Math.sin(a),localRadius=r*(p.skin?.[i*2]??1);
  if(take(p.x+localRadius*dx,p.y+localRadius*dy)==='.'){n++;x+=dx;y+=dy;}
 }
 const supported=take(p.x,p.y)!=='.';
 if(!supported)p.fall+=dt;else p.fall=Math.max(0,p.fall-3*dt);
 if(n>=2&&r>.01){
  const fade=1-Math.exp(-dt*20);
  p.lipX+=(x/n-p.lipX)*fade;p.lipY+=(y/n-p.lipY)*fade;p.shear+=((n/samples)-p.shear)*fade;
  const leak=Math.min(p.m,(n-1)/(samples-1)*(supported?31:95)*dt);
  p.m-=leak;losses.rim+=leak;p.drip+=leak;
  if(p.drip>=1.1&&p.hot<=0){
   chip(p.drip,p.lipX,p.lipY);p.drip=0;p.hot=.092;p.wobble=Math.min(1,p.shear*1.1+.28);
   if(n>=5&&hintFor<.65){beep('edge');feedback('¡Derrame! Frena antes del borde.');hintFor=1.05;}
  }
 }else{
  if(p.drip>.1)chip(p.drip,p.lipX,p.lipY);
  p.drip=0;
  const fade=Math.exp(-dt*13);p.lipX*=fade;p.lipY*=fade;p.shear*=fade;
 }
 p.hot=Math.max(0,p.hot-dt);p.wobble*=Math.exp(-dt*5);
}
function collide(x,y){
 for(const [dx,dy] of [[0,0],[.19,0],[-.19,0],[0,.19],[0,-.19]]) if(gateClose(take(x+dx,y+dy)))return true;
 return false;
}
function recoverableBead(bead){
 return !bead.relay&&Number.isFinite(bead.born)&&bead.life>0&&bead.amount>0&&bead.z>=-.05&&Math.abs(bead.base-p.z)<=.2;
}
function reabsorb(){
 if(p.fall>.03||!safe(p.x,p.y)||p.m>=100)return;
 let recovered=0;
 for(const bead of beads){
  // Relay sacrifices and falling drops are final; only freshly spilled surface
  // droplets can merge back. Grace time prevents undoing a spill immediately.
  if(!recoverableBead(bead)||elapsed-bead.born<.12)continue;
  const beadRadius=.40*Math.cbrt(bead.amount/100);
  if(hypot(bead.x-p.x,bead.y-p.y)>radius()+beadRadius*.8)continue;
  const amount=Math.min(bead.amount,100-p.m);
  p.m+=amount;bead.amount-=amount;recovered+=amount;
  if(bead.amount<.001)bead.life=0;
 }
 if(recovered>0){
  losses.rim=Math.max(0,losses.rim-recovered);p.wobble=Math.min(1,p.wobble+.22);
  if(hintFor<=0){feedback('Gotas recuperadas: +'+recovered.toFixed(1)+'% de masa.');hintFor=1.4;}
 }
}
function step(dt, steering=null){
 elapsed+=dt;
 const cmd=steering?{axis:steering,br:false}:touchSteering(),[ax,ay]=cmd.axis,surface=take(p.x,p.y);
 const boosting=surface==='<'||surface==='>'||surface==='^'||surface==='P';
 let bx=surface==='<'?-4.0:surface==='>'?4.0:surface==='P'?3.8*windPhase(elapsed):0,by=surface==='^'?-4.0:0;
 if(surface!=='.'&&level.ramps){
  bx-=4.9*(terrainHeight(level,p.x+.04,p.y)-terrainHeight(level,p.x-.04,p.y))/.08;
  by-=4.9*(terrainHeight(level,p.x,p.y+.04)-terrainHeight(level,p.x,p.y-.04))/.08;
 }
 const br=brake||cmd.br||keys.has('shift')||keys.has(' ');
 const oldVX=p.vx,oldVY=p.vy;
 const drag=Math.exp(-dt*(br?10:3.0));
 p.vx=(p.vx+(ax*(br?7:12)+bx)*dt)*drag;p.vy=(p.vy+(ay*(br?7:12)+by)*dt)*drag;
 const speed=hypot(p.vx,p.vy);
 if(speed>MAX_SPEED){p.vx*=MAX_SPEED/speed;p.vy*=MAX_SPEED/speed;}
 const nx=p.x+p.vx*dt,ny=p.y+p.vy*dt;
 if(collide(nx,p.y))p.vx*=-.23;else p.x=nx;
 if(collide(p.x,ny))p.vy*=-.23;else p.y=ny;
 if(take(p.x,p.y)!=='.')p.z=terrainHeight(level,p.x,p.y);
 evolveSkin(dt,dt?(p.vx-oldVX)/dt:0,dt?(p.vy-oldVY)/dt:0);
 spill(dt);
 reabsorb();
 if(p.fall>.28||p.m<level.need-.01&&!recoverable()&&p.fall<.08){finish(false,p.fall>.28?'Caíste al vacío. Baja la velocidad cerca del borde.':'No queda suficiente masa para la meta.');return;}
 if(p.m<1){finish(false,'Tu gota se agotó.');return;}
 if(hypot(p.vx,p.vy)>.4&&(sampled+=dt)>.03){
  sampled=0;trail.push({x:p.x,y:p.y,t:.5,r:radius()*(boosting?.8:.63)});
 }
 if(hintFor>0){hintFor-=dt;if(hintFor<=0)feedback(level.count?'Activa las balizas azules y conserva tu masa.':mode==='tilt'?'Inclina suavemente. Puedes recalibrar cuando quieras.':'Cruza sin derramar. El borde cuesta masa.');}
}
function recoverable(){
 const capsules=Math.max(0,level.m.join('').split('K').length-1-pickups.size);
 // Include droplets still in their short emission grace period: they become
 // collectible before falling, so spilling must not cause an immediate loss.
 const liquid=beads.reduce((total,bead)=>total+(recoverableBead(bead)?bead.amount:0),0);
 return p.m+capsules*24+liquid>=level.need-.01;
}
function draw(t){ensureSkin();renderIso(ctx,{t,level,index,p,particles,trail,pickups,fired,beads,state,radius:radius(),take,visited,elapsed,guide,activeObject:nearby()});placeAction();}
function frame(now){
 const dt=last?clip((now-last)/1000,0,.045):0;last=now;
 if(!menu && state==='run'){
  for(let i=0;i<3&&state==='run';i++)step(dt/3);
  ui();
 }
 updateMotion(now);
 if(!menu){
  for(const a of particles){a.x+=a.vx*dt;a.y+=a.vy*dt;a.t-=dt;}
  for(const a of trail)a.t-=dt;
  for(const b of beads){b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;b.vz-=(b.relay?3:7.9)*dt;b.life-=dt;}
  beads=beads.filter(b=>b.life>0);
  particles=particles.filter(a=>a.t>0);trail=trail.filter(a=>a.t>0);
 }
 draw(now/1000);requestAnimationFrame(frame);
}
function placeAction(){
 const ob=projection&&nearby();
 action.hidden=!ob;if(!ob)return;
 const rect=surfaceInput.getBoundingClientRect(), [x,y]=projection.object(ob, .58);
 const badge=objectNames[ob.t];
 if(action.textContent!==badge)action.textContent=badge;
 action.dataset.kind=ob.t;
 action.style.left=clip(x-rect.left,64,rect.width-64)+'px';
 action.style.top=clip(y-rect.top,projection.minY+42,rect.height-10)+'px';
}
action.onclick=interact;
if(brakeControl){
 brakeControl.setAttribute('aria-pressed','false');
 brakeControl.addEventListener('pointerdown',e=>{
  if(state!=='run'||menu||e.button!==0||brakePointer!==null)return;
  e.preventDefault();brakePointer=e.pointerId;setBrake(true);
  brakeControl.setPointerCapture(e.pointerId);
 });
 const releaseBrake=e=>{
  if(e.pointerId!==brakePointer)return;
  brakePointer=null;setBrake(false);
 };
 for(const event of ['pointerup','pointercancel','lostpointercapture'])brakeControl.addEventListener(event,releaseBrake);
 brakeControl.addEventListener('keydown',e=>{
  if((e.key===' '||e.key==='Enter')&&state==='run'&&!menu){e.preventDefault();setBrake(true);}
 });
 brakeControl.addEventListener('keyup',e=>{
  if(e.key===' '||e.key==='Enter'){e.preventDefault();setBrake(false);}
 });
 brakeControl.addEventListener('blur',()=>{brakePointer=null;setBrake(false);});
}
surfaceInput.addEventListener('pointerdown',e=>{
 if(state!=='run'||menu||touch||e.button!==0||e.target.closest('button,#modal')||!projection)return;
 const ob=nearby();
 if(ob){
  const [u,v]=projection.object(ob,.20);
  const [a,b]=projection.object(ob,ob.t==='B'?.75:.43);
  const r=clip(projection.scale*.29,13,30);
  if(hypot(e.clientX-u,e.clientY-v)<r||hypot(e.clientX-a,e.clientY-b)<r){interact();return;}
 }
 e.preventDefault();
 nudge=null;touch={id:e.pointerId,x:e.clientX,y:e.clientY,at:performance.now(),sx:e.clientX,sy:e.clientY};
 guide={x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,radius:64,deadzone:7};
 surfaceInput.setPointerCapture(e.pointerId);
});
surfaceInput.addEventListener('pointermove',e=>{
 if(e.pointerId!==touch?.id)return;
 touch.x=e.clientX;touch.y=e.clientY;
 const dx=touch.x-touch.sx,dy=touch.y-touch.sy,d=hypot(dx,dy),limit=Math.min(1,64/(d||1));
 guide={x:touch.sx+dx*limit,y:touch.sy+dy*limit,sx:touch.sx,sy:touch.sy,radius:64,deadzone:7};
});
function endContact(e){
 if(e.pointerId!==touch?.id)return;
 clearTouch();
}
surfaceInput.addEventListener('pointerup',endContact);
for(const event of ['pointercancel','lostpointercapture'])surfaceInput.addEventListener(event,endContact);
const motionState=new TiltControl();
let motionSince=0,motionUI='',orientation=null;
let sensitivity='normal';
try{const known=localStorage.getItem('gota-vector-tilt');if(['low','normal','high'].includes(known))sensitivity=known;}catch{}
motionState.setSensitivity(sensitivity);
function tiltWidgets(){
 const on=mode==='tilt';
 document.body.dataset.control=on?'tilt':'touch';
 if(!on)document.body.dataset.motion='';
 try{window.VectorAndroid?.setTiltEnabled(on);}catch{}
}
function startCenter(t=performance.now()){
 if(mode!=='tilt')return;
 motionSince=t;motionUI='';document.body.dataset.motion='waiting';motionState.center(t);
 feedback('Mantén el teléfono quieto un instante para centrar.');
}

function updateMotion(now){
 if(mode!=='tilt')return;
 const status=motionState.status(now);
 if(status!==motionUI){
  motionUI=status;document.body.dataset.motion=status;
  if(status==='tracking'){
   feedback('Centro listo. Inclina suavemente.');

  }else if(status==='stale'){
   feedback('Señal de inclinación interrumpida. Puedes seguir tocando la pista.');

  }else{
   feedback('Mantén el teléfono quieto un instante para centrar.');

  }
 }
 if(status==='waiting'&&now-motionSince>1850){
  mode='touch';tiltWidgets();feedback('No llegó señal del sensor. Puedes seguir tocando la pista.');
 }
}
window.addEventListener('blur',()=>{clearControls();if(state==='run'&&!menu)pauseGame();});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){last=0;clearControls();motionState.suspend();if(state==='run'&&!menu)pauseGame();}
 else if(mode==='tilt'){motionSince=performance.now();motionUI='';}
});
$('select').onclick=pauseGame;
async function switchMode(){
 if(mode==='tilt'){
  mode='touch';tiltWidgets();motionState.suspend();feedback('Control por toques activado.');show('levels');return;
 }
 if(!isNative&&typeof DeviceMotionEvent!=='undefined'&&typeof DeviceMotionEvent.requestPermission==='function'){
  try{if(await DeviceMotionEvent.requestPermission()!=='granted'){feedback('No se concedió acceso al sensor.');return;}}catch{feedback('El sensor no está disponible.');return;}
 }
 mode='tilt';tiltWidgets();menu=false;show(state==='ready'?'ready':state==='win'?'win':state==='fail'?'fail':'',lastResult);startCenter();
}
function motion(x,y,z,rot){
 if(mode!=='tilt'||document.hidden)return;
 const t=performance.now();
 if(Number.isInteger(rot)&&orientation!==rot){
  if(orientation!==null)startCenter(t);
  orientation=rot;
 }
 motionState.sample(x,y,z,t);
}
window.vectorMotion=motion;
if(!isNative)window.addEventListener('devicemotion',e=>{
 const a=e.accelerationIncludingGravity;
 if(!a||![a.x,a.y,a.z].every(Number.isFinite))return;
 const rot=(screen.orientation?.angle??window.orientation??0),k=((rot%360)+360)%360;
 // Browser acceleration sign depends on platform; only Android uses the native calibrated stream.
 let x=-a.x,y=a.y;
 if(k===90)[x,y]=[-y,x];
 if(k===180)[x,y]=[-x,-y];
 if(k===270)[x,y]=[y,-x];
 motion(x,y,a.z,k);
});
tiltWidgets();
window.addEventListener('keydown',e=>{
 const k=e.key.toLowerCase();
 if(['arrowup','arrowdown','arrowleft','arrowright','w','a','s','d','shift',' ','e','r','escape'].includes(k))e.preventDefault();
 if(k==='escape'&&!e.repeat){
  if(menu){menu=false;clearControls();show(state==='ready'?'ready':state==='win'?'win':state==='fail'?'fail':'',lastResult);}
  else pauseGame();
  return;
 }
 if(k==='r'&&!e.repeat&&!menu){reset(index,true);return;}
 if(menu||state!=='run')return;
 if(['arrowup','arrowdown','arrowleft','arrowright','w','a','s','d','shift',' '].includes(k))keys.add(k);
 if(k==='e'&&!e.repeat)interact();
});
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
reset(0);requestAnimationFrame(frame);
