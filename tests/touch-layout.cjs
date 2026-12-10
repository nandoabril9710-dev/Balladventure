// Usage: node tests/touch-layout.cjs /path/to/chrome-headless-shell /absolute/path/to/index.html
const {spawn}=require('node:child_process'),{pathToFileURL}=require('node:url'),{mkdtempSync}=require('node:fs');
const app=spawn(process.argv[2],['--headless','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--remote-debugging-port=0','--remote-allow-origins=*','--user-data-dir='+mkdtempSync(require('node:path').join(require('node:os').tmpdir(),'vector-06-')),'about:blank'],{stdio:['ignore','ignore','pipe']});
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const timeout=setTimeout(()=>{app.kill();process.exit(2);},32000);
const must=(flag,msg)=>{if(!flag)throw Error(msg);};
(async()=>{
 const base=await new Promise((r,j)=>{let s='';app.stderr.on('data',d=>{s+=d;const m=s.match(/DevTools listening on ws:\/\/([^/]+)/);if(m)r('http://'+m[1]);});app.on('exit',()=>j(Error('Chrome exited')));});
 const target=(await (await fetch(base+'/json/list')).json()).find(t=>t.type==='page');
 const ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise(r=>ws.addEventListener('open',r,{once:true}));
 let seq=0;const jobs=new Map();ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(!m.id)return;const [r,j]=jobs.get(m.id);jobs.delete(m.id);m.error?j(Error(m.error.message)):r(m.result);});
 const send=(method,params={})=>new Promise((r,j)=>{const id=++seq;jobs.set(id,[r,j]);ws.send(JSON.stringify({id,method,params}));});
 const run=async(expression)=>(await send('Runtime.evaluate',{expression,returnByValue:true})).result.value;
 const file=pathToFileURL(process.argv[3]).href;
 await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:2});
 for(const [width,height] of [[320,580],[360,640],[393,852],[430,932],[800,430]]){
  await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true});
  await send('Page.navigate',{url:file});
  let ready=false;for(let i=0;i<30;i++){await delay(45);if(await run("!!document.querySelector('#dialog .primary')")){ready=true;break;}}
  must(ready,'No intro button');
  const center=async(id,dx=0,dy=0)=>run("(()=>{const b=document.querySelector("+JSON.stringify(id)+").getBoundingClientRect();return {x:b.x+b.width/2+("+dx+"),y:b.y+b.height/2+("+dy+")};})()");
  const touch=(type,point)=>send('Input.dispatchTouchEvent',{type,touchPoints:point?[point]:[]});
  await touch('touchStart',await center('#dialog .primary'));await touch('touchEnd');
  must(await run('state')==='run','Tap did not start');
  await touch('touchStart',await center('#brake'));
  must(await run("brake&&document.querySelector('#brake').getAttribute('aria-pressed')==='true'"),'Touch brake engages');
  await touch('touchEnd');
  must(await run('!brake&&!touch'),'Touch brake releases without steering');
  const dims=await run("(()=>{const b=document.querySelector('.stage').getBoundingClientRect();return {w:b.width,h:b.height,vw:innerWidth,vh:innerHeight,scroll:document.documentElement.scrollHeight}})()");
  must(dims.w>=dims.vw*.95&&dims.h>=dims.vh*.95&&dims.scroll<=dims.vh+2,'Not full screen '+JSON.stringify(dims));
  must(await run("!!document.querySelector('#brake')&&!document.querySelector('#stick,#drop,#retry,#mode')"),'Brake missing or obsolete controls present');
  must(await run("action.hidden&&state==='run'"),'Action showing away from an object');
  const player=async()=>{const [x,y]=await run('projection.world(p.x,p.y,p.z)');return {x,y};};
  const initial=await run('elevate(p.x,p.y)');
  let q=await player();
  await touch('touchStart',{x:q.x+60,y:q.y});await delay(220);
  await touch('touchMove',{x:q.x+75,y:q.y-10});await delay(130);
  const after=await run('elevate(p.x,p.y)');await touch('touchEnd');
  must(after[0]-initial[0]>.19&&Math.abs(after[1]-initial[1])<.25,'Wrong direction from touch and drag '+JSON.stringify([initial,after]));
  await delay(350);
  must(await run('!touch&&!nudge&&hypot(p.vx,p.vy)<.20')===true,'Touch release did not brake '+JSON.stringify(await run('({touch:!!touch,nudge:!!nudge,v:hypot(p.vx,p.vy),state,menu})')));
  await run('reset(0,true);0');q=await player();
  const tap0=await run('elevate(p.x,p.y)[0]');
  await touch('touchStart',{x:q.x-58,y:q.y});await touch('touchEnd');await delay(350);
  const tap1=await run('elevate(p.x,p.y)[0]');
  must(tap1<tap0-.05,'Tap should give a short nudge');
  await run('reset(0,true);0');q=await player();
  await touch('touchStart',{x:q.x-44,y:q.y});await touch('touchCancel');await delay(90);
  must(await run('!touch&&!nudge&&!guide')===true,'Cancel should not steer again');
  await run('reset(2,true);0');must(await run('action.hidden'),'Remote relay badge');
  await run('p.x=6.5;p.y=5.5;p.vx=p.vy=0;draw(performance.now()/1000);0');
  const label=await run('action.hidden?"":action.textContent');
  must(label==='Ceder 25%'&&await run("gateClose('G')&&p.m===100"),'Nearby label or premature relay action');
  await touch('touchStart',await center('#interact'));await touch('touchEnd');
  must(await run("!gateClose('G')&&p.m===75&&action.hidden&&!touch"),'Context button should open gate only once');
  await run('reset(2,true); p.x=6.5;p.y=5.5;draw(performance.now()/1000);0');
  const [ox,oy]=await run('projection.object(nearby(),.12)');
  await touch('touchStart',{x:ox,y:oy});await touch('touchEnd');
  must(await run("fired.has('R')&&p.m===75&&!touch"),'Touching the object should activate it');
  await run('reset(tutorialCount,true);0');q=await player();
  const campaign0=await run('p.x-p.y');
  await touch('touchStart',{x:q.x+52,y:q.y});await delay(350);await touch('touchEnd');
  must(await run("state==='run'&&isoCache.get(level).big&&!!isoCache.get(level).map&&p.x-p.y>"+(campaign0+.08)),'Campaign motion');
  await touch('touchStart',await center('#select'));await touch('touchEnd');
  must(await run("menu&&Array.from($('dialog').querySelectorAll('button')).some(x=>x.textContent==='Usar inclinación')"),'Inclination belongs in pause');
  console.log('PASS: '+width+'×'+height+' tap, drag, brake, cancel, near/far actions, real object hit, campaign and pause');
 }
 ws.close();
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{clearTimeout(timeout);app.kill();});



