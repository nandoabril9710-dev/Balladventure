'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const scope={console,Math,Set};vm.createContext(scope);for(const f of ['physics3d.js','levels3d.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/main/assets',f),'utf8'),scope);
const P=scope.LabPhysics,levels=scope.LabLevels,dt=1/120,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
let failures=0;
for(const level of levels){
 const w=P.create(level);let index=0,steps=0;const maxSteps=120*1200;
 try{
  if(!Array.isArray(level.route)||level.route.length<2)throw Error('missing route specification');
  for(;index<level.route.length;index++){
   const target=level.route[index];let reached=false,wait=target.wait||0;
   for(let tick=0;tick<120*120;tick++){
    if(w.state!=='run')break;
    const dx=target.x-w.p.x,dz=target.z-w.p.z,dist=Math.hypot(dx,dz),speed=Math.hypot(w.p.vx,w.p.vz);
    if(dist<.24&&speed<.35){
     if(wait>0){wait-=dt;P.step(w,level,dt,{brake:true});continue;}
     if(target.interact){
      for(let tries=0;tries<4;tries++){const ob=P.nearby(w,level);if(!ob)break;P.interact(w,level);}
     }
     reached=true;break;
    }
    const s=P.surface(level,w.p.x,w.p.z,w.time,w),mat=s?.platform.material;
    const brake=dist<1.5,drag=brake?11:mat==='ice'?.75:mat==='gel'?6:2.5,accel=brake?5.5:mat==='gel'?9:13.5;
    let fx=s?.flowX||0,fz=s?.flowZ||0;if(mat==='current'){const f=Math.sin(w.time*Math.PI*2/(s.platform.flowPeriod||4));fx*=f;fz*=f;}
    // Inverse ground dynamics with proportional position and velocity feedback.
    // This controller changes only input; it never edits body position or mass.
    const desiredSpeed=brake?.48:1.8;
    const vdx=dist?dx/dist*Math.min(desiredSpeed,dist*2):0,vdz=dist?dz/dist*Math.min(desiredSpeed,dist*2):0;
    let x=((vdx-w.p.vx)*7+drag*w.p.vx+11.5*(s?.nx||0)-fx)/accel;
    let z=((vdz-w.p.vz)*7+drag*w.p.vz+11.5*(s?.nz||0)-fz)/accel;
    const mag=Math.max(1,Math.hypot(x,z));x/=mag;z/=mag;
    P.step(w,level,dt,{x,z,brake});steps++;
    if(steps>maxSteps)throw Error('route exceeded 1200s');
   }
   if(w.state==='win')break;
   if(!reached)throw Error('waypoint not reached');
  }
  if(w.state!=='win')throw Error('route ended without reaching goal');
  console.log('PASS route',level.id,Math.round(w.time)+'s',w.p.m.toFixed(1)+'%',w.visited.size+' checkpoints');
 }catch(e){failures++;console.error('FAIL route',level.id,e.message,JSON.stringify({waypoint:index,target:level.route?.[index],p:{x:w.p.x,y:w.p.y,z:w.p.z,m:w.p.m,vx:w.p.vx,vy:w.p.vy,vz:w.p.vz,support:w.p.support},state:w.state,time:w.time,events:w.events.slice(-3)}));}
}
if(failures)process.exitCode=1;else console.log('PASS all '+levels.length+' routes with continuous physics, no teleportation');
