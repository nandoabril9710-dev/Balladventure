'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const scope={Math,Set,console};vm.createContext(scope);vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/main/assets/physics3d.js'),'utf8'),scope);
const P=scope.LabPhysics,dt=1/120,must=(v,m)=>{if(!v)throw Error(m)},base={need:35,start:{x:0,y:0,z:0},platforms:[{id:'ground',x:0,z:0,y:0,w:30,d:30,material:'grass'}],objects:[],obstacles:[]};
function arc(hold){const w=P.create(base);let max=0,squash=0,landedSquash=0;for(let i=0;i<300;i++){P.step(w,base,dt,{jump:i*dt<hold});max=Math.max(max,w.p.y-P.halfHeight(w.p.m));squash=Math.max(squash,w.p.squash);if(w.p.grounded)landedSquash=Math.min(landedSquash,w.p.squash);}return {w,max,squash,landedSquash};}
const tap=arc(.025),held=arc(.3);must(held.max>tap.max+.55,'held jump is higher than a tap');must(held.max>1.5&&held.max<2.5,'jump height has a controlled physical arc');must(held.w.p.grounded&&held.w.p.m===100,'jump lands without losing mass');must(held.squash>.05&&held.landedSquash<-.05,'vertical liquid spring stretches and splashes on landing');
let w=P.create(base);for(let i=0;i<400;i++)P.step(w,base,dt,{jump:true});must(w.events.filter(e=>e.type==='jump').length===1,'holding jump cannot repeat or create an infinite jump');P.step(w,base,dt,{jump:false});P.step(w,base,dt,{jump:true});must(w.events.filter(e=>e.type==='jump').length===2,'jump rearms only after landing and a new press');
const edge={...base,start:{x:1.9,y:0,z:0},platforms:[{id:'edge',x:0,z:0,y:0,w:4,d:8,material:'grass'}]};w=P.create(edge);w.p.vx=3;while(w.p.grounded)P.step(w,edge,dt,{x:1});for(let i=0;i<6;i++)P.step(w,edge,dt,{x:1});P.step(w,edge,dt,{x:1,jump:true});must(w.p.vy>5&&w.p.jumping,'coyote jump works shortly after leaving edge');
w=P.create(edge);w.p.vx=3;while(w.p.grounded)P.step(w,edge,dt,{x:1});for(let i=0;i<20;i++)P.step(w,edge,dt,{x:1});P.step(w,edge,dt,{jump:true});must(w.p.vy<0&&!w.p.jumping,'coyote window expires');
w=P.create(base);w.p.y=P.halfHeight(100)+.12;w.p.vy=-2;w.p.grounded=false;w.p.support=null;w.p.jumping=true;w.p.jumpConsumed=true;for(let i=0;i<12;i++)P.step(w,base,dt,{jump:true});must(w.events.some(e=>e.type==='jump')&&w.p.vy>4,'jump buffer launches upon landing');
const upper={...base,start:{x:0,y:0,z:0},platforms:[...base.platforms,{id:'upper',type:'box',x:4,z:0,y:1,w:5,d:6,h:.5,material:'rock'}]};w=P.create(upper);w.p.vx=3;let landedUpper=false;for(let i=0;i<150;i++){P.step(w,upper,dt,{x:i<60?.5:0,jump:i<30});if(w.p.grounded&&w.p.support==='upper')landedUpper=true;}must(landedUpper,'swept landing reaches elevated overlapping platform');
const ceiling={...base,platforms:[...base.platforms,{id:'ceiling',x:0,z:0,y:1.7,w:4,d:4,h:.4}]};w=P.create(ceiling);let head=0,bad=false;for(let i=0;i<180;i++){P.step(w,ceiling,dt,{jump:i<40});head=Math.max(head,w.p.y+P.halfHeight(w.p.m));bad ||= w.p.support==='ceiling';}must(head<=1.32&&!bad,'underside prevents jumping through ceiling or snapping atop it');
const wall={...base,platforms:[...base.platforms,{id:'wall',x:2,z:0,y:2,w:2,d:8,h:2}]};w=P.create(wall);for(let i=0;i<180;i++)P.step(w,wall,dt,{x:1});must(w.p.x<.65&&w.p.y<.4,'platform volumes block lateral penetration without lifting player');
const moving={...base,platforms:[{id:'leaf',type:'lift',x:0,z:0,y:0,w:8,d:8,amp:.4,period:4,travelX:.3,material:'wet'}]};w=P.create(moving);for(let i=0;i<480;i++)P.step(w,moving,dt,{});const pose=P.platformPose(moving.platforms[0],w.time,w);must(w.p.grounded&&Math.abs(w.p.y-P.halfHeight(w.p.m)-pose.y)<.01&&Math.abs(w.p.x-pose.x)<.02,'moving leaf carries player vertically and laterally');
const spring={...base,refillCheckpoints:true,objects:[{id:'cp',type:'checkpoint',x:0,z:0,y:0}]};w=P.create(spring);w.p.m=40;P.interact(w,spring);must(w.p.m>=75&&w.checkpoint.m>=75,'manantial refills checkpoint to playable water budget');w.state='fail';const time=w.time;P.restore(w,spring);must(w.p.m>=75&&w.time===time,'nature restoration has no artificial time penalty');
console.log('PASS nature physics: variable jump, coyote, buffer, no repeated impulse, layered landing, ceilings, side volumes, moving carry, water deformation, mass and checkpoint refill');
// Broad-phase equivalence against exhaustive narrow-phase sampling. This includes
// yawed ramps, tall overlapping floors and the full horizontal travel envelope.
const platforms=[];
for(let i=0;i<420;i++)platforms.push({id:'indexed-'+i,type:i%7===0?'disc':i%5===0?'lift':i%3===0?'ramp':'box',x:(i%6)*13-32,z:-Math.floor(i/6)*14,y:i%4,w:4+i%4,d:5+i%3,r:2.7,yaw:i*.37,rise:1.2,axis:i%2?'x':'z',travelX:i%5===0?3:0,travelZ:i%5===0?2:0,amp:.7,period:4});
const indexed={platforms};
for(let i=0;i<3500;i++){
 const x=((i*17.134)%96)-48,z=-((i*23.77)%1000),time=(i%73)/7;
 let expected=null;for(const o of platforms){const hit=P.sample(o,x,z,time);if(hit&&(!expected||hit.height>expected.height))expected=hit;}
 const actual=P.surface(indexed,x,z,time);
 must((!actual&&!expected)||(actual&&expected&&Math.abs(actual.height-expected.height)<1e-9),'spatial index matches exhaustive surface query');
}
const stats=P.broadphaseStats(indexed);must(stats.averageCandidates<25&&stats.maxCandidates<40,'large map queries stay local');
indexed.platforms.push({id:'new-floor',x:0,z:0,y:12,w:4,d:4});must(P.surface(indexed,0,0).platform.id==='new-floor','platform-count change invalidates spatial cache');
console.log('PASS nature spatial index:',JSON.stringify(stats));
// Falling from a canopy should return control promptly even when the level has
// deep cave floors. A legitimate descent remains far above this safety margin.
const canopy={...base,fastRecovery:true,start:{x:1.9,y:11,z:0},platforms:[{id:'canopy',x:0,z:0,y:11,w:4,d:8},{id:'cave-floor',x:40,z:0,y:-14,w:4,d:4}]};w=P.create(canopy);w.p.vx=5;let leaveTime=null;for(let i=0;i<480&&w.state==='run';i++){P.step(w,canopy,dt,{x:1});if(!w.p.grounded&&leaveTime===null)leaveTime=w.time;}must(w.state==='fail'&&w.time-leaveTime<1.3,'canopy fall fails promptly relative to last safe ground');
// A released buffered press still produces a short single hop on landing.
w=P.create(base);w.p.y=P.halfHeight(100)+.12;w.p.vy=-2;w.p.grounded=false;w.p.support=null;w.p.jumping=true;w.p.jumpConsumed=true;P.step(w,base,dt,{jump:true});for(let i=0;i<16;i++)P.step(w,base,dt,{jump:false});must(w.totalJumps===1&&w.p.y>P.halfHeight(100)+.05,'released input buffer remains one short landing jump');
// Moving leaves impart their lateral velocity to take-off rather than leaving
// the body behind when it loses support.
w=P.create(moving);P.step(w,moving,dt,{});P.step(w,moving,dt,{jump:true});must(w.p.vx>.3&&!w.p.grounded,'take-off inherits moving support lateral velocity');
console.log('PASS nature recovery/input details: prompt canopy fall, released landing buffer, moving support take-off');
// Restoring a lower-floor checkpoint must not place the player on a roof above it.
const layeredSave={...base,refillCheckpoints:true,platforms:[...base.platforms,{id:'save-roof',x:0,z:0,y:2.5,w:5,d:5,h:.6}],objects:[{id:'lower-save',type:'checkpoint',x:0,z:0,y:0}]};
const layeredWorld=P.create(layeredSave);P.interact(layeredWorld,layeredSave);layeredWorld.state='fail';P.restore(layeredWorld,layeredSave);must(layeredWorld.p.support==='ground'&&layeredWorld.p.y<1,'checkpoint restores its own floor below an overlapping roof');
console.log('PASS layered checkpoint restore');
