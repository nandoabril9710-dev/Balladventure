// node tests/render-smoke.cjs <chrome executable> <index.html> [screenshot.png]
// Portable CDP runner: real layout, every circuit, top-down camera, optional clean image.
const {spawn}=require('node:child_process');
const {readFileSync,mkdtempSync,writeFileSync}=require('node:fs');
const {join,resolve}=require('node:path');
const {tmpdir}=require('node:os');
const {pathToFileURL}=require('node:url');
const app=spawn(process.argv[2],['--headless','--no-sandbox','--disable-gpu','--disable-background-networking','--remote-debugging-port=0','--remote-allow-origins=*','--user-data-dir='+mkdtempSync(join(tmpdir(),'vector-render-')),'about:blank'],{stdio:['ignore','ignore','pipe']});
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const timeout=setTimeout(()=>{app.kill();process.exit(2);},60000);
(async()=>{
 const base=await new Promise((r,j)=>{let out='';app.stderr.on('data',d=>{out+=d;const m=out.match(/DevTools listening on ws:\/\/([^/]+)/);if(m)r('http://'+m[1]);});app.on('exit',()=>j(Error('Chrome exited')));});
 const page=(await(await fetch(base+'/json/list')).json()).find(t=>t.type==='page');
 const ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise(r=>ws.addEventListener('open',r,{once:true}));
 let next=0;const jobs=new Map();
 ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(!m.id)return;const job=jobs.get(m.id);if(!job)return;jobs.delete(m.id);m.error?job[1](Error(m.error.message)):job[0](m.result);});
 const send=(method,params={})=>new Promise((r,j)=>{const id=++next;jobs.set(id,[r,j]);ws.send(JSON.stringify({id,method,params}));});
 const run=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
 await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:2});
 for(const [width,height] of [[393,852],[800,430],[1024,900]]){
  await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true});
  await send('Page.navigate',{url:pathToFileURL(resolve(process.argv[3])).href});
  let ready=false;for(let i=0;i<40;i++){await delay(40);if(await run("!!document.querySelector('#dialog .primary')")){ready=true;break;}}
  if(!ready)throw Error('Game did not load');
  await run("save={unlock:0,best:{},muted:true};persist();reset(0);0");
  await run(readFileSync(join(__dirname,'browser-smoke.js'),'utf8'));
  await run(readFileSync(join(__dirname,'camera-layout.js'),'utf8'));
  const result=await run('({smoke:document.body.dataset.smoke,camera:document.body.dataset.camera})');
  console.log(width+'×'+height,JSON.stringify(result));
  if(!result.smoke?.startsWith('pass ')||!result.camera?.startsWith('pass '))throw Error('Render/game regression');
 }
 if(process.argv[4]){
  await send('Emulation.setDeviceMetricsOverride',{width:430,height:932,deviceScaleFactor:1,mobile:true});
  await run("document.body.dataset.control='touch';document.body.dataset.motion='';isoLayoutDirty=true;reset(6,true);draw(10);0");
  await delay(100);
  const shot=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
  writeFileSync(process.argv[4],Buffer.from(shot.data,'base64'));console.log('Screenshot:',process.argv[4]);
 }
 ws.close();
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{clearTimeout(timeout);app.kill();});
