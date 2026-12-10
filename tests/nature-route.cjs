'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const scope={Math,Set,console};vm.createContext(scope);vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/main/assets/physics3d.js'),'utf8'),scope);
const P=scope.LabPhysics,dt=1/120,must=(v,m)=>{if(!v)throw Error(m)};
// The shipped route is completed exclusively through inputs. Approach waypoints
// preceding a jump retain run-up momentum, as a human would; no body edits occur.
vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/main/assets/levels3d.js'),'utf8'),scope);
function traverse(level,route,tag,expect={}){
 const world=P.create(level);let jumps=0;
 for(let k=0;k<route.length;k++){
  const target=route[k],runup=!!route[k+1]?.jump;let reached=false;
  for(let tick=0;tick<120*90;tick++){
   if(world.state!=='run')break;
   const dx=target.x-world.p.x,dz=target.z-world.p.z,distance=Math.hypot(dx,dz),speed=Math.hypot(world.p.vx,world.p.vz);
   if(distance<(runup?.12:.24)&&(runup||speed<.4)&&world.p.grounded){
    if(target.interact)for(let j=0;j<4&&P.nearby(world,level);j++)P.interact(world,level);
    reached=true;break;
   }
   const support=P.surface(level,world.p.x,world.p.z,world.time,world),air=!world.p.grounded;
   const jump=!!target.jump&&tick*dt<(target.hold||.2),brake=!target.jump&&!air&&!runup&&distance<1.5;
   const drag=air?.12:brake?11:support?.platform.material==='wet'?.85:2.5,acceleration=air?13.5*.35:brake?5.5:13.5;
   const desired=target.jump||air?3.4:brake?.48:1.8,magnitude=runup?1.8:Math.min(desired,distance*2);
   const vx=distance?dx/distance*magnitude:0,vz=distance?dz/distance*magnitude:0;
   let fx=support?.flowX||0,fz=support?.flowZ||0;if(support?.platform.material==='current'){const f=Math.sin(world.time*Math.PI*2/(support.platform.flowPeriod||4));fx*=f;fz*=f;}
   let x=((vx-world.p.vx)*7+drag*world.p.vx+(air?0:14*(support?.nx||0))-fx)/acceleration;
   let z=((vz-world.p.vz)*7+drag*world.p.vz+(air?0:14*(support?.nz||0))-fz)/acceleration;
   const norm=Math.max(1,Math.hypot(x,z));P.step(world,level,dt,{x:x/norm,z:z/norm,jump,brake});
  }
  if(!reached&&world.state!=='win')throw Error('Continuous nature route failed: '+JSON.stringify({level:level.id,variant:tag,waypoint:k,target,p:world.p,state:world.state,events:world.events.slice(-4)}));
  if(world.state==='win'&&k<route.length-1)throw Error('Goal completed before the authored route ended at waypoint '+k);
 }
 jumps=world.totalJumps||0;
 must(world.state==='win'&&jumps>=route.filter(p=>p.jump).length,'nature route finishes through every authored jump');
 for(const id of expect.expectCollected||[])must(world.collected.has(id),'branch '+tag+' collects '+id);
 for(const id of expect.expectActivated||[])must(world.activated.has(id),'branch '+tag+' activates '+id);
 console.log('PASS nature continuous route:',level.id+'/'+tag,world.time.toFixed(1)+'s',world.p.m.toFixed(1)+'% water',jumps+' jumps',world.visited.size+' checkpoint(s)',JSON.stringify(P.broadphaseStats(level))); 
}

for(const level of scope.LabLevels){
 const selected=process.argv.find(v=>v.startsWith('--variant='))?.slice(10);
 if(!selected||selected==='main')traverse(level,level.route,'main');
 const branches=(level.branchRoutes||[]).filter(b=>selected?b.id===selected:process.argv.includes('--all-branches')||['fern-lookout','cave-upper'].includes(b.id));
 for(const branch of branches){const route=[...level.route.slice(0,branch.fromIndex+1),...branch.waypoints,...level.route.slice(branch.fromIndex+1)];traverse(level,route,branch.id,branch);}
}
