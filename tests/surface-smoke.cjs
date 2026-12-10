const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const element={getContext:()=>({}),addEventListener(){},setAttribute(){},classList:{toggle(){}},hasPointerCapture:()=>false};
const sandbox={console,Math,Set,performance:{now:()=>0},localStorage:{getItem:()=>null},window:{addEventListener(){}},document:{getElementById:()=>element,querySelector:()=>element,addEventListener(){},body:{dataset:{}}},screen:{},requestAnimationFrame(){}};
vm.createContext(sandbox);
for(const name of ['campaign.js','tilt.js','game.js']){
 let code=fs.readFileSync(path.join(__dirname,'../src/main/assets',name),'utf8');
 if(name==='game.js')code=code.replace('reset(0);requestAnimationFrame(frame);','');
 vm.runInContext(code,sandbox);
}
vm.runInContext(`
 const check=(ok,msg)=>{if(!ok)throw Error(msg)};
 p={vx:4.2,vy:0,m:100,lipX:0,lipY:0,shear:0,wobble:0};
 for(let i=0;i<180;i++)evolveSkin(1/180);
 check(p.skin[0]>p.skin[8]+.1,'surface stretches along velocity');
 const massBefore=p.m,shapeBefore=p.skin.slice();p.vx=0;evolveSkin(1/180);
 check(p.skinV.some(v=>Math.abs(v)>.001),'surface retains dynamic tension after stopping');
 for(let i=0;i<720;i++){
  evolveSkin(i%2?1/180:1/90);
  check(p.skin.every(v=>Number.isFinite(v)&&v>=.80&&v<=1.22),'stable bounded surface');
  check(Math.abs(p.skin.reduce((a,r)=>a+r*r,0)/32-1)<.001,'area remains conserved');
 }
 check(Math.max(...p.skin.map(v=>Math.abs(v-1)))<.001,'surface settles at rest');
 check(p.m===massBefore,'deformation does not create mass');
`,sandbox);
console.log('PASS: physical surface deformation, tension, settling, bounded stability and area/mass conservation');
