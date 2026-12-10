const must=(flag,s)=>{if(!flag)throw Error(s);};
const routes=[];
function bfs(target,avoidWind=false){
 const start=[Math.floor(p.x),Math.floor(p.y)], q=[[start]], seen=new Set([start.join()]);
 for(let head=0;head<q.length;head++){
  const path=q[head];const [x,y]=path.at(-1);
  if(take(x+.5,y+.5)===target&&(target!=='K'||!pickups.has(x+','+y))&&(target!=='B'||!visited.has(x+','+y)))return path.slice(1);
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
   const a=x+dx,b=y+dy,k=[a,b].join();if(safe(a+.5,b+.5)&&!(avoidWind&&take(a+.5,b+.5)==='P')&&!seen.has(k)){seen.add(k);q.push([...path,[a,b]]);}
  }
 }
 throw Error('unreachable '+target+' in '+index);
}
function go(target){
 for(const [x,y] of bfs(target)){
  let d=0;
  do{const dx=x+.5-p.x,dy=y+.5-p.y;d=hypot(dx,dy);let v=Math.max(1,d*12);
   brake=true;
   let ax=dx*12/v,ay=dy*12/v;
   if(level.count){
    const gx=4.9*(terrainHeight(level,p.x+.04,p.y)-terrainHeight(level,p.x-.04,p.y))/.08;
    const gy=4.9*(terrainHeight(level,p.x,p.y+.04)-terrainHeight(level,p.x,p.y-.04))/.08;
    const wx=take(p.x,p.y)==='P'?3.8*windPhase(elapsed+1/90):0;
    ax=clip(ax*.55+(gx-wx)/7,-1,1);ay=clip(ay*.78+gy/7,-1,1);
   }
   step(1/90,[ax,ay]);
  }while(d>.065&&state==='run'&&elapsed<240);
  if(state!=='run')break;
 }
 brake=false;
 if(['B','K','C'].includes(target)&&state==='run'){draw(1);must(!action.hidden&&nearby()?.t===target,'context prompt '+target+' in '+index);action.click();}
}
try{
 must(document.documentElement.scrollWidth<=innerWidth,'horizontal layout');
 must(!$('stick')&&!!$('brake')&&!$('drop')&&!$('retry')&&!$('mode'),'brake available and obsolete controls removed');
 $('dialog').querySelector('.primary').click();must(state==='run','start button');
 for(const [sx,sy] of [[1,0],[0,1],[-1,0],[0,-1],[.6,.8]]){const [wx,wy]=toWorld(sx,sy),[px,py]=elevate(wx,wy,4);must(Math.abs(wx-sx)<1e-8&&Math.abs(wy-sy)<1e-8&&Math.abs(px-sx)<1e-8&&Math.abs(py-sy)<1e-8,'free screen-aligned axes independent of elevation');}
 reset(0,true);p.x=2.065;p.y=6.55;const startR=radius();
 for(let n=0;n<25;n++)step(.015,[0,0]);
 must(p.m<100&&radius()<startR&&beads.some(b=>!b.relay)&&Math.abs(p.m+losses.rim-100)<1e-7,'loss, smaller drop and detached fragments');
 const old=p.m;p.x=3.5;p.y=6.5;for(let n=0;n<18;n++)step(.012,[0,0]);must(p.m>=old&&Math.abs(p.m+losses.rim-100)<1e-7,'no loss away from edges; recovered mass remains conserved');
 draw(1);must(isoCache.has(level)&&canvas.width>=innerWidth*.8&&canvas.height>=innerHeight*.8,'top-down render');
 reset(0,true);p.m=80;losses.rim=20;elapsed=1;
 const fragment={x:p.x,y:p.y,base:p.z,z:.05,amount:10,life:.5,born:0,relay:false};
 beads=[{...fragment,relay:true}];reabsorb();must(p.m===80&&beads[0].life>0,'relay mass cannot be reclaimed');
 beads=[{...fragment,z:-.2}];reabsorb();must(p.m===80,'falling mass cannot be reclaimed');
 beads=[{...fragment,born:.99}];reabsorb();must(p.m===80,'fresh spill cannot immediately self-absorb');
 beads=[{...fragment}];reabsorb();must(p.m===90&&losses.rim===10&&beads[0].life===0,'recover nearby liquid and preserve mass accounting');
 p.m=50;beads=[{...fragment,born:elapsed}];must(recoverable(),'surface liquid preserves a recoverable run during grace');
 beads=[];must(!recoverable(),'insufficient mass without recovery ends the run');
 reset(0);window.vectorPause();must(!menu&&state==='ready','native pause leaves ready screen intact');
 reset(0,true);window.vectorPause();must(menu&&state==='run'&&!touch&&!brake&&keys.size===0,'native lifecycle pauses and clears controls');
 for(let i=0;i<tutorialCount;i++){
  must(levels[i].m.length===9&&levels[i].m.every(x=>x.length===9),'map dimensions');
  reset(i,true);
  if(index===2||index===4||index===5){must(gateClose('G'),'closed at start');go('R');const old=p.m;draw(1);must(action.textContent==='Ceder 25%','relay affordance');action.click();must(!gateClose('G')&&Math.abs(p.m-old+25)<.01,'relay price and latch');}
  if(index===4){must(gateClose('J'),'second gate closed');go('Q');interact();must(!gateClose('J'),'second relay');}
  if(index===3||index===5){const old=p.m, n=pickups.size;go('K');must(pickups.size>n&&p.m>=old-.5,'capsule '+index+' '+pickups.size+' '+old+' '+p.m+' '+state+' '+p.x+','+p.y+' elapsed '+elapsed);}
  go('C');must(state==='win','not won: '+i+' '+state+' '+Math.ceil(p.m)+' '+p.x+','+p.y);
  routes.push((i+1)+':'+Math.ceil(p.m)+'%');
 }
 must(save.unlock===tutorialCount&&JSON.parse(localStorage.getItem(key)).unlock===tutorialCount,'tutorial unlock');
 const advance=$('dialog').querySelector('.primary');must(advance.textContent==='Abrir campaña','chapter transition');
 advance.click();must(level===campaign[0]&&state==='ready','campaign entry');
 for(let i=tutorialCount;i<levels.length;i++){
  reset(i,true);
  const levelStart={x:p.x,y:p.y}; const startCamera=camera.x;
  const exit=level.tiles.find(t=>t[2]==='C');
  p.x=exit[0]+.5;p.y=exit[1]+.5;step(1/90,[0,0]);interact();must(state==='run'&&visited.size===0,'cannot skip balizas');
  reset(i,true);
  const heights=isoCache.get(level).cells.map(a=>terrainHeight(level,a.x,a.y));
  must(Math.max(...heights)-Math.min(...heights)>2,'elevation range');
  if(i===6){
   p.x=14.5;p.y=11.5;p.vx=0;p.vy=0;step(1/90,[0,0]);must(p.vy>.01,'gravity acts on slope');reset(i,true);
   go('B');must(visited.size===1&&checkpoint,'first beacon');
   draw(10);for(let j=1;j<40;j++)draw(10+j/60);
   must(Math.abs(camera.x-startCamera)>10,'camera follows');
   const saved={...checkpoint};p.x=.01;p.y=.01;for(let n=0;n<60&&state==='run';n++)step(.015,[0,0]);
   must(state==='fail','checkpoint fall');const oldTime=elapsed;
   $('dialog').querySelector('.primary').click();
   must(state==='run'&&p.x===saved.x&&p.y===saved.y&&p.m===saved.m&&elapsed===oldTime+8,'checkpoint restore and penalty');
   go('B');
  }
  if(i===7){
   const quick=bfs('B'),safeRoute=bfs('B',true);must(quick.length<safeRoute.length&&quick.some(([x,y])=>take(x+.5,y+.5)==='P'),'risk versus safe route');
   p.x=10.5;p.y=13.5;elapsed=.65;step(1/90,[0,0]);must(p.vx>0,'vent pushes right');
   p.x=10.5;p.y=13.5;p.vx=0;elapsed=2;step(1/90,[0,0]);must(p.vx<0,'vent reverses');
   reset(i,true);go('K');go('B');go('B');go('K');
  }
  if(i===8){
   must(gateClose('G')&&gateClose('J'),'both gates closed');
   go('R');must(take(p.x,p.y)==='R','arrived first relay');interact();must(!gateClose('G')&&gateClose('J'),'first gate only');
   go('K');go('B');
   const q=checkpoint;
   p.x=.01;p.y=.01;for(let n=0;n<60&&state==='run';n++)step(.015,[0,0]);
   must(state==='fail','core fall to test checkpoint state');resumeCheckpoint();
   must(p.m===q.m&&fired.has('R')&&!fired.has('Q')&&pickups.size===1,'restore gates and previously collected capsules');
   go('Q');interact();must(!gateClose('J'),'second gate open');
   go('K');go('B');
  }
  must(visited.size===level.count,'beacons in '+i);go('C');
  must(state==='win','campaign not won: '+i+' '+state+' '+p.x+','+p.y+' mass '+p.m+' time '+elapsed);
  routes.push((i+1)+':'+Math.ceil(p.m)+'%/'+Math.round(elapsed)+'s');
 }
 must(save.unlock===levels.length-1&&JSON.parse(localStorage.getItem(key)).unlock===levels.length-1,'campaign save');

 reset(3,true);const kx=5.5,ky=3.5;p.x=kx;p.y=ky;p.m=80;
 step(1/90,[0,0]);draw(1);
 must(p.m===80&&!action.hidden&&action.textContent==='Absorber +24%','capsule waits for touch');
 interact();must(p.m===100,'capsule tapped');
 reset(2,true);draw(1);must(action.hidden&&!nearby(),'far relay hidden');
 const before=p.m;interact();must(p.m===before&&!fired.size,'no remote activation');
 reset(0,true);p.x=.08;p.y=.08;for(let t=0;t<48&&state==='run';t++)step(.01);
 must(state==='fail'&&p.m===0&&beads.some(b=>b.z<0),'whole drop fall and gameover');
 document.body.dataset.smoke='pass '+routes.join(' ');
}catch(e){document.body.dataset.smoke='fail '+e.message;}

