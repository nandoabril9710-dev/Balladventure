const {spawn}=require('node:child_process'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{pathToFileURL}=require('node:url');
const app=spawn(process.argv[2],['--headless','--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking','--remote-debugging-port=0','--remote-allow-origins=*','--user-data-dir='+fs.mkdtempSync(path.join(os.tmpdir(),'vector-3d-')),'about:blank'],{stdio:['ignore','ignore','pipe']});
const delay=ms=>new Promise(r=>setTimeout(r,ms));const timeout=setTimeout(()=>{app.kill();process.exit(2)},180000);
(async()=>{
 const base=await new Promise((r,j)=>{let s='';app.stderr.on('data',d=>{s+=d;const m=s.match(/DevTools listening on ws:\/\/([^/]+)/);if(m)r('http://'+m[1]);});app.on('exit',()=>j(Error('Chrome exited')));});
 const page=(await(await fetch(base+'/json/list')).json()).find(x=>x.type==='page');const ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise(r=>ws.addEventListener('open',r,{once:true}));let seq=0;const jobs=new Map();let errors=[];
 ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);if(m.id){const j=jobs.get(m.id);if(j){jobs.delete(m.id);m.error?j[1](Error(m.error.message)):j[0](m.result);}}});
 const send=(method,params={})=>new Promise((r,j)=>{const id=++seq;jobs.set(id,[r,j]);ws.send(JSON.stringify({id,method,params}));});const run=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
 await send('Runtime.enable');await send('Emulation.setDeviceMetricsOverride',{width:430,height:932,deviceScaleFactor:1,mobile:true});await send('Page.navigate',{url:pathToFileURL(path.resolve(process.argv[3])).href});
 let ready=false;for(let i=0;i<100;i++){await delay(100);if(await run('!!window.LabApp')){ready=true;break;}}
 if(!ready)throw Error('Game not initialized: '+await run('document.getElementById("dialog").textContent')+' '+errors.join('\n'));
 await run('LabApp.start();0');await delay(300);
 await run("LabApp.save.settings.quality='low';LabApp.tick(0);0");
 const must=(ok,msg)=>{if(!ok)throw Error(msg)};
 await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:2});
 for(const [width,height] of [[430,932],[900,500],[1024,900]]){
  await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true});
  for(const i of [0,4,8,12,15]){
   await run(`LabApp.load(${i},true);0`);await delay(120);
   const info=await run('({stats:LabApp.renderer.stats,p:LabApp.renderer.project(LabApp.world.p),perspective:LabApp.renderer.camera.isPerspectiveCamera,scroll:document.documentElement.scrollWidth<=innerWidth})');
   must(info.perspective&&info.stats.triangles>1000&&info.stats.webgl&&info.scroll,'3D scene or layout failed '+i);
   must(info.p.visible&&info.p.x>0&&info.p.x<width&&info.p.y>0&&info.p.y<height,'Player outside camera '+i);
  }
  await run('LabApp.load(0,true);0');await delay(100);
  const origin={x:Math.round(width*.22),y:Math.round(height*.64),id:1};
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[origin]});
  must(await run('Math.hypot(LabApp.controls.axis(LabApp.renderer.cameraBasis()).x,LabApp.controls.axis(LabApp.renderer.cameraBasis()).z)<.001'),'Touch is not neutral');
  const moved={...origin,x:origin.x+45,y:origin.y-45};await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[moved]});await delay(300);
  must(await run('LabApp.world.p.x>.03&&LabApp.world.p.z<.97'),'Free diagonal movement failed');
  const b=await run('(()=>{const r=document.getElementById("brake").getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2,id:2}})()');
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[moved,b]});must(await run('LabApp.controls.brake'),'Multitouch brake failed');
  await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  must(await run('!LabApp.controls.pointer&&!LabApp.controls.brake'),'Inputs not released');
  await run('window.vectorPause();0');must(await run('LabApp.paused&&!document.getElementById("modal").hidden'),'Native pause failed');
  console.log('PASS 3D scenes, camera and real multitouch '+width+'×'+height);
 }
 await run("LabApp.load(0,true);const tw=LabApp.world,tl=LabApp.level,tg=tl.objects.find(o=>o.type==='goal');for(const o of tl.objects)if(o.type==='checkpoint')tw.visited.add(o.id);tw.p.x=tg.x;tw.p.z=tg.z;tw.p.y=LabPhysics.objectHeight(tw,tl,tg)+LabPhysics.halfHeight(tw.p.m);tw.p.grounded=true;LabApp.interact();0");
 must(await run("LabApp.world.state==='win'&&LabApp.paused&&!document.getElementById('modal').hidden&&LabApp.save.unlock>=1"),'Win menu or progression failed');
 console.log('PASS UI goal completion, result screen and saved unlock');
 await send('Emulation.setDeviceMetricsOverride',{width:430,height:932,deviceScaleFactor:1,mobile:true});
 await run("LabApp.save.settings.quality='high';0");
 await run('LabApp.load(4,true);0');await delay(300);
 console.log(await run('({levels:LabLevels.length,stats:LabApp.renderer.stats})'));
 if(process.argv[4]){const s=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});fs.writeFileSync(process.argv[4],Buffer.from(s.data,'base64'));}
 if(process.argv[4]){
  for(const i of [8,15]){await run(`LabApp.load(${i},true);0`);await delay(250);const s=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});fs.writeFileSync(process.argv[4].replace('.png','-world'+i+'.png'),Buffer.from(s.data,'base64'));}
  await run(`LabApp.save.settings.quality='low';LabApp.load(0,true);LabApp.pause(true);document.getElementById('modal').hidden=true;window.demoChunks=[];window.demoStream=document.getElementById('board').captureStream(24);window.demoRecorder=new MediaRecorder(demoStream,{mimeType:'video/webm;codecs=vp8',videoBitsPerSecond:1400000});demoRecorder.ondataavailable=e=>{if(e.data.size)demoChunks.push(e.data)};demoRecorder.start();window.demoTimer=setInterval(()=>{for(let i=0;i<24;i++)LabPhysics.step(LabApp.world,LabApp.level,1/120,{x:0,z:-.4,brake:false});LabApp.renderer.render(LabApp.world,LabApp.level,.2,{quality:'low'});},200);0`);
  await delay(6500);
  const data=await run(`new Promise(resolve=>{clearInterval(demoTimer);LabApp.controls.keys.clear();demoRecorder.onstop=async()=>{const blob=new Blob(demoChunks,{type:'video/webm'}),reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.readAsDataURL(blob);demoStream.getTracks().forEach(t=>t.stop())};demoRecorder.stop()})`);
  fs.writeFileSync(process.argv[4].replace('.png','-demo.webm'),Buffer.from(data,'base64'));console.log('Recorded real gameplay demo');
 }
 if(errors.length)throw Error(errors.join('\n'));console.log('PASS: WebGL 3D initialized, perspective scene rendered');ws.close();
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{clearTimeout(timeout);app.kill()});
