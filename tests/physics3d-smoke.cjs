'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const scope={console,Math,Set};vm.createContext(scope);vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/main/assets/physics3d.js'),'utf8'),scope);
const P=scope.LabPhysics,must=(ok,msg)=>{if(!ok)throw Error(msg);},near=(a,b,e=1e-6)=>Math.abs(a-b)<e;
const board={need:50,start:{x:0,z:0},platforms:[{id:'p',x:0,y:0,z:-4,w:8,d:16}],objects:[{id:'cp',type:'checkpoint',x:0,z:-2,y:0},{id:'goal',type:'goal',x:0,z:-8,y:0}],obstacles:[]};
let w=P.create(board);
for(let i=0;i<120;i++)P.step(w,board,1/120,{x:0,z:-.5});must(w.p.z<-.6&&w.p.grounded,'free planar movement keeps ground contact');
for(let i=0;i<300;i++)P.step(w,board,1/120,{brake:true});must(w.p.m===100&&Math.abs(w.p.vz)<.01,'braking settles without mass loss');
// Interaction tests isolate the object contract; traversability is separately
// exercised by routes3d.cjs with actual physics and no position changes.
w.p.z=-8;P.interact(w,board);must(w.state==='run','goal cannot skip mandatory checkpoint');
w.p.z=-2;P.interact(w,board);must(w.checkpoint&&w.visited.has('cp'),'checkpoint snapshot');w.p.z=-8;P.interact(w,board);must(w.state==='win','goal after checkpoint');w.state='fail';const t=w.time;P.restore(w,board);must(w.state==='run'&&w.p.z===-2&&near(w.time,t+8),'checkpoint restores state with penalty');
const ramp={id:'r',type:'ramp',x:0,z:0,y:1,w:6,d:8,rise:2,axis:'z'};must(near(P.sample(ramp,0,-4).height,0)&&near(P.sample(ramp,0,4).height,2),'ramp endpoints match geometry');must(near(P.sample(ramp,0,0).nz,.25),'ramp gravity gradient');
const lift={id:'e',type:'lift',x:0,z:0,y:1,w:4,d:4,amp:2,period:8};must(near(P.sample(lift,0,0,2).height,3)&&near(P.sample(lift,0,0,6).height,-1),'lift sinusoidal extrema');must(near(P.platformPose(lift,0).vy,Math.PI/2),'lift velocity');
const tilt={id:'t',type:'tilt',x:0,z:0,y:1,w:6,d:6};must(near(P.sample(tilt,1,0,0,{tilts:{t:{x:.2,z:0}}}).height,1.2),'tilt pose matches support');
const tiltable={...board,start:{x:1,z:0},platforms:[tilt],objects:[]};w=P.create(tiltable);for(let i=0;i<120;i++)P.step(w,tiltable,1/120,{brake:true});must(Math.abs(w.tilts.t.x)>.01,'player distribution drives tilt');
const gate={id:'g',type:'gate',x:0,y:0,z:0,length:6,period:4};must(!P.obstaclePose(gate,0).open&&P.obstaclePose(gate,1).open,'timed gate windows');const relayGate={...gate,relay:'r'};must(!P.obstaclePose(relayGate,1,{activated:new Set()}).open&&P.obstaclePose(relayGate,0,{activated:new Set(['r'])}).open,'relay gate latch');
w=P.create(board);w.p.vz=-1;const bump={...board,obstacles:[{id:'b',type:'bumper',x:0,z:0,y:0,radius:1}]};P.step(w,bump,1/120,{});must(Math.hypot(w.p.x,w.p.z)>=1+P.radius(w.p.m)*.84-.01,'solid bumper penetration resolved');
w=P.create(board);w.p.z=.05;const spinner={...board,obstacles:[{id:'s',type:'spinner',x:0,z:0,y:0,length:4,speed:1}]};P.step(w,spinner,1/120,{});must(Math.abs(w.p.z)>.4,'spinner contact resolves bar footprint');
const edge={...board,start:{x:3.85,z:0},objects:[]};w=P.create(edge);for(let i=0;i<50;i++)P.step(w,edge,1/120,{brake:true});must(w.p.m<100&&w.beads.length>0,'edge releases physical droplets');must(near(w.p.m+w.loss+w.committed,100),'spill mass conserved');w.p.x=0;const before=w.p.m;w.beads=[{x:0,z:0,y:.15,vx:0,vy:0,vz:0,m:2,amount:2,life:1,born:w.time-.3,relay:false}];P.step(w,edge,1/120,{brake:true});must(w.p.m>before&&w.recovered>0&&near(w.p.m+w.loss,100),'contact merge preserves mass');
const p=w.p;p.wobble=p.shear=p.lipX=p.lipZ=0;p.vx=5;p.vz=0;for(let i=0;i<180;i++)P.evolveSkin(p,1/180);must(p.skin.length===32&&p.skin[0]>p.skin[8]+.1,'32-node skin deforms along velocity');p.vx=0;P.evolveSkin(p,1/180);must(p.skinV.some(v=>Math.abs(v)>.001),'surface tension retains dynamics after stopping');for(let i=0;i<720;i++){P.evolveSkin(p,i%2?1/180:1/90);must(p.skin.every(v=>Number.isFinite(v)&&v>=.76&&v<=1.28),'bounded skin');must(Math.abs(p.skin.reduce((a,r)=>a+r*r,0)/32-1)<.001,'skin area conserved');}must(Math.max(...p.skin.map(v=>Math.abs(v-1)))<.001,'surface settles at rest');
console.log('PASS physics3d: movement, brake, checkpoint, goal rules, restore, ramps, lifts, tilt, gates, collisions, spill/merge, mass and 32-node surface stability');
