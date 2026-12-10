'use strict';
/* True perspective WebGL renderer. Simulation coordinates: +Y up, forward -Z. */
(function(root){
 const T=root.THREE;
 const palettes=[
  {sky:0x7baac1,fog:0xb0cfda,ceramic:0xdce7ca,accent:0xf15b2e,metal:0x1c3c56,light:0xfff0cf,back:0x59889f},
  {sky:0x79aca6,fog:0xb5d8c9,ceramic:0xbfe4b7,accent:0x8443d5,metal:0x174653,light:0xffffdd,back:0x538d83},
  {sky:0x8a91b8,fog:0xc2c4e0,ceramic:0xc5c6e9,accent:0xf2ac21,metal:0x34355a,light:0xffe8d5,back:0x6a6a94}
 ];
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 class LabRenderer{
  constructor(canvas,options={}){
   if(!T)throw Error('El motor 3D no está disponible. Reinstala el juego.');
   this.canvas=canvas;this.options={quality:'auto',reducedMotion:false,...options};
   try{this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:false});}
   catch(error){throw Error('Este dispositivo no pudo iniciar WebGL. Actualiza Android System WebView y vuelve a abrir el juego.');}
   this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=.82;
   this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFSoftShadowMap;
   this.scene=new T.Scene();this.camera=new T.PerspectiveCamera(47,1,.1,180);this.camera.position.set(0,7,10);
   this.clock=0;this.level=null;this.platforms=[];this.objects=[];this.obstacles=[];this.beadMeshes=[];this.lastCamera=null;this.materials=[];this.resources=[];
   this.stats={drawCalls:0,triangles:0,frameMs:0,quality:'auto',webgl:true};
   this.target=new T.Vector3();this.cameraTarget=new T.Vector3();this.desiredCamera=new T.Vector3();this.v=new T.Vector3();
   this.scene.add(new T.HemisphereLight(0xdbf4ff,0x253a59,.78));
   this.key=new T.DirectionalLight(0xffe6c4,2.8);this.key.position.set(-6,12,7);this.key.castShadow=true;this.key.shadow.mapSize.set(1024,1024);this.key.shadow.camera.left=-13;this.key.shadow.camera.right=13;this.key.shadow.camera.top=15;this.key.shadow.camera.bottom=-15;this.key.shadow.camera.near=.2;this.key.shadow.camera.far=55;this.key.shadow.normalBias=.035;this.key.shadow.bias=-.0002;this.scene.add(this.key,this.key.target);
   const fill=new T.DirectionalLight(0x69bbec,.65);fill.position.set(8,4,-8);this.scene.add(fill);
   this.environment=this.makeEnvironment();this.scene.environment=this.environment;
   this.contactTexture=this.makeContact();
   this.stage=new T.Group();this.scene.add(this.stage);this.actorGroup=new T.Group();this.scene.add(this.actorGroup);
   this.chrome=new T.MeshPhysicalMaterial({color:0xb9d2df,metalness:1,roughness:.105,clearcoat:.7,clearcoatRoughness:.08,envMapIntensity:1.1});
   this.blobGeometry=new T.SphereGeometry(1,40,24);this.blobGeometry.attributes.position.setUsage(T.DynamicDrawUsage);this.blobBase=this.blobGeometry.attributes.position.array.slice();
   this.blob=new T.Mesh(this.blobGeometry,this.chrome);this.blob.castShadow=true;this.blob.receiveShadow=true;this.actorGroup.add(this.blob);
   this.contact=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:this.contactTexture,transparent:true,opacity:.58,depthWrite:false}));this.contact.rotation.x=-Math.PI/2;this.actorGroup.add(this.contact);
   this.beadGeometry=new T.SphereGeometry(1,16,10);
   this.sparkGeometry=new T.IcosahedronGeometry(.045,0);this.sparkMaterial=new T.MeshBasicMaterial({color:0xffffff});
   this.sparkles=new T.InstancedMesh(this.sparkGeometry,this.sparkMaterial,96);this.sparkles.instanceMatrix.setUsage(T.DynamicDrawUsage);this.sparkles.count=0;this.sparkles.frustumCulled=false;this.actorGroup.add(this.sparkles);this.sparkDummy=new T.Object3D();this.sparkColor=new T.Color();
   this.applyQuality(this.options.quality);this.resize();
   this.onResize=()=>this.resize();window.addEventListener('resize',this.onResize);
   this.resizeObserver=typeof ResizeObserver==='function'?new ResizeObserver(this.onResize):null;this.resizeObserver?.observe(canvas);
  }
  mat(color,roughness=.35,metalness=0,extra={}){const m=new T.MeshStandardMaterial({color,roughness,metalness,...extra});this.materials.push(m);return m;}
  makeEnvironment(){
   const images=[];
   for(let i=0;i<6;i++){
    const canvas=document.createElement('canvas');canvas.width=canvas.height=256;const c=canvas.getContext('2d');
    const g=c.createLinearGradient(0,0,0,256);g.addColorStop(0,'#f5ffff');g.addColorStop(.25,'#b0d9eb');g.addColorStop(.38,'#375d7b');g.addColorStop(.43,'#0a142a');g.addColorStop(.61,'#13243b');g.addColorStop(.65,'#eaf7ff');g.addColorStop(.72,'#6395b2');g.addColorStop(1,'#09182f');c.fillStyle=g;c.fillRect(0,0,256,256);
    c.fillStyle=i===2?'#ffffff':'#ffffed';c.fillRect(i%2?18:140,15,62,83);c.fillStyle='#ffffff';c.fillRect(i%2?153:20,48,18,92);c.fillStyle='#edbb8a';c.fillRect(0,215,256,12);images.push(canvas);
   }
   const cube=new T.CubeTexture(images);cube.needsUpdate=true;cube.colorSpace=T.SRGBColorSpace;
   const pmrem=new T.PMREMGenerator(this.renderer);pmrem.compileCubemapShader();const target=pmrem.fromCubemap(cube);pmrem.dispose();cube.dispose();this.environmentTarget=target;return target.texture;
  }
  makeContact(){const canvas=document.createElement('canvas');canvas.width=canvas.height=128;const c=canvas.getContext('2d'),g=c.createRadialGradient(64,64,6,64,64,62);g.addColorStop(0,'rgba(13,35,53,.7)');g.addColorStop(.35,'rgba(13,35,53,.4)');g.addColorStop(1,'rgba(13,35,53,0)');c.fillStyle=g;c.fillRect(0,0,128,128);return new T.CanvasTexture(canvas);}
  applyQuality(value){
   this.options.quality=value;const low=value==='low'||(value==='auto'&&(this.autoLow||(navigator.hardwareConcurrency||4)<4||(navigator.deviceMemory||4)<3));
   const box=this.canvas.getBoundingClientRect();
   this.low=low;this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,low?1.15:1.65,1450/Math.max(1,box.width,box.height)));this.renderer.shadowMap.enabled=!low;
   this.key.castShadow=!low;this.stats.quality=low?'low':'high';this.resize();
  }
  resize(){
   const box=this.canvas.getBoundingClientRect(),w=Math.max(1,box.width),h=Math.max(1,box.height);
   this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.camera.fov=w/h<.8?49:46;this.camera.updateProjectionMatrix();this.width=w;this.height=h;
  }
  roundedGeometry(w,d,h=.38,r=.22){
   r=Math.min(r,w*.22,d*.22);const x=-w/2,y=-d/2,s=new T.Shape();
   s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+d-r);s.quadraticCurveTo(x+w,y+d,x+w-r,y+d);s.lineTo(x+r,y+d);s.quadraticCurveTo(x,y+d,x,y+d-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);
   const g=new T.ExtrudeGeometry(s,{depth:h,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.055,bevelThickness:.035,curveSegments:4});g.rotateX(-Math.PI/2);g.translate(0,-h,0);return g;
  }
  mesh(geometry,material,parent=this.stage){const m=new T.Mesh(geometry,material);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
  cylinder(r,h,material,parent){return this.mesh(new T.CylinderGeometry(r,r,h,32),material,parent);}
  ring(r,tube,material,parent){const m=this.mesh(new T.TorusGeometry(r,tube,8,40),material,parent);m.rotation.x=-Math.PI/2;return m;}
  disposeStage(){
   this.stage.traverse(o=>{if(o.geometry)o.geometry.dispose();});this.scene.remove(this.stage);this.stage=new T.Group();this.scene.add(this.stage);
   for(const m of this.materials)m.dispose();this.materials=[];this.platforms=[];this.objects=[];this.obstacles=[];
  }
  setLevel(level){
   this.disposeStage();this.level=level;this.lastCamera=null;const theme=level.theme??level.world??0,pal=palettes[typeof theme==='number'?theme%3:0];this.pal=pal;
   this.scene.background=new T.Color(pal.sky);this.scene.fog=new T.Fog(pal.fog,23,90);
   this.ceramic=this.mat(pal.ceramic,.38,.02,{envMapIntensity:.32});this.edge=this.mat(pal.metal,.36,.55,{envMapIntensity:.48});this.accent=this.mat(pal.accent,.31,.05,{envMapIntensity:.4});this.trim=this.mat(0xe4f1e4,.3,.25,{envMapIntensity:.55});this.glass=this.mat(0x62bbd8,.08,.1,{transparent:true,opacity:.42,depthWrite:false});
   this.surfaceMaterials={ceramic:this.ceramic,ice:this.mat(0x7bc9ed,.12,.32),gel:this.mat(0xc58adf,.3,.12),belt:this.mat(0x345d72,.52,.25),current:this.mat(0x4fb8ae,.23,.2)};
   const ground=this.mesh(new T.PlaneGeometry(600,600),this.mat(pal.back,.8,0));ground.rotation.x=-Math.PI/2;ground.position.y=-9;ground.receiveShadow=false;
   // The lower laboratory reservoir supplies depth and a horizon, without enclosing corridors.
   const decorationMat=this.mat(pal.metal,.5,.45),pipeMat=this.mat(pal.accent,.38,.25);
   for(let i=0;i<14;i++){
    const x=(i%2?1:-1)*(11+(i%4)*3),z=-i*7+8;
    const column=this.cylinder(.5+(i%3)*.2,4+(i%4),decorationMat);column.position.set(x,-7,z);
    const collar=this.ring(.8+(i%3)*.2,.13,pipeMat);collar.position.set(x,-4.8+(i%4)*.4,z);
   }
   for(const spec of level.platforms||[])this.addPlatform(spec);
   for(const spec of level.obstacles||[])this.addObstacle(spec);
   for(const spec of level.objects||[])this.addObject(spec);
  }
  addPlatform(spec){
   const group=new T.Group();group.position.set(spec.x||0,spec.y||0,spec.z||0);group.rotation.y=spec.yaw||0;this.stage.add(group);
   const w=spec.w||spec.r*2||3,d=spec.d||spec.r*2||3,h=spec.h||.4;
   let geo=spec.type==='disc'?new T.CylinderGeometry(spec.r||w/2,spec.r||w/2,h,48):this.roundedGeometry(w,d,h,Math.min(w,d)*.1);
   if(spec.type==='disc')geo.translate(0,-h/2,0);
   if(spec.type==='ramp'){
    const a=geo.attributes.position;
    for(let i=0;i<a.count;i++){const coord=spec.axis==='x'?a.getX(i):a.getZ(i);a.setY(i,a.getY(i)+(spec.rise||0)*coord/(spec.axis==='x'?w:d));}geo.computeVertexNormals();
   }
   const surface=this.surfaceMaterials[spec.material]||this.ceramic;
   const slab=this.mesh(geo,spec.type==='disc'?[this.edge,surface,this.edge]:[surface,this.edge],group);
   const under=this.mesh(spec.type==='disc'?new T.CylinderGeometry((spec.r||w/2)*.98,(spec.r||w/2)*.94,.15,48):this.roundedGeometry(w*.98,d*.98,.13,.18),this.edge,group);under.position.y=-h-.08;
   if(spec.type==='ramp')under.visible=false;
   if(spec.type==='ramp'){
    const axis=spec.axis==='x',slope=(spec.rise||0)/(axis?w:d);
    for(const side of [-1,1]){
     const strip=this.mesh(new T.BoxGeometry(axis?w*.84:.065,.025,axis ? .065 : d*.84),this.accent,group);
     strip.position.set(axis?0:side*(w*.5-.16),.035,axis?side*(d*.5-.16):0);
     if(axis)strip.rotation.z=Math.atan(slope);else strip.rotation.x=-Math.atan(slope);
    }
   }
   // Small edge fittings and purposeful colored inlays replace tile-grid decoration.
   if(spec.type!=='disc'&&spec.type!=='ramp'){
    for(const side of [-1,1]){const strip=this.mesh(new T.BoxGeometry(Math.min(w*.62,1.6),.027,.09),this.accent,group);strip.position.set(0,.018,side*(d/2-.11));}
    for(const side of [-1,1]){const fitting=this.mesh(new T.BoxGeometry(.12,.06,Math.min(1,d*.55)),this.edge,group);fitting.position.set(side*(w/2-.09),.018,0);}
   }
   if(spec.type==='disc'){
    const r=spec.r||w/2,trim=this.ring(r-.1,.045,this.accent,group);trim.position.y=.015;
    const inlay=this.mesh(new T.RingGeometry(r*.81,r*.835,64),this.accent,group);inlay.rotation.x=-Math.PI/2;inlay.position.y=.027;inlay.castShadow=false;
    for(let i=0;i<4;i++){
     const a=i*Math.PI*.5+.3,bolt=this.cylinder(.065,.025,this.edge,group);bolt.position.set(Math.cos(a)*r*.91,.02,Math.sin(a)*r*.91);bolt.castShadow=false;
    }
   }
   if(spec.type!=='disc'&&spec.type!=='ramp'&&spec.material!=='belt'&&spec.material!=='current'){
    const insetMat=this.mat(new T.Color(this.pal.metal).lerp(new T.Color(this.pal.ceramic),.68),.5,.08,{envMapIntensity:.2});
    const inset=this.mesh(this.roundedGeometry(w*.6,d*.64,.008,.18),insetMat,group);inset.position.y=.018;inset.castShadow=false;
    const panel=this.mesh(new T.BoxGeometry(Math.min(.7,w*.22),.012,.035),this.accent,group);panel.position.set(0,.044,-d*.23);panel.castShadow=false;
   }
   if(spec.type==='lift'){
    const shaft=this.cylinder(.19,3.2,this.edge,group);shaft.position.y=-2.1;
    for(const y of [-.65,-1.3,-1.95]){const collar=this.ring(.36,.065,this.accent,group);collar.position.y=y;}
   }
   if(spec.type==='tilt'){
    const pivot=this.mesh(new T.SphereGeometry(.34,20,12),this.accent,group);pivot.position.y=-h-.3;
    const foot=this.cylinder(.7,.16,this.edge,group);foot.position.y=-h-.64;
   }
   if(spec.material==='belt'||spec.material==='current'){
    for(let z=-d*.35;z<d*.4;z+=.75){
     const arrow=new T.Group();const a=this.mesh(new T.BoxGeometry(.09,.025,.42),this.trim,arrow);a.rotation.y=-.62;a.position.x=-.1;const b=this.mesh(new T.BoxGeometry(.09,.025,.42),this.trim,arrow);b.rotation.y=.62;b.position.x=.1;arrow.position.set(0,.04,z);if(spec.flowX)arrow.rotation.y=Math.sign(spec.flowX)*Math.PI/2;group.add(arrow);
    }
   }
   if(spec.material==='ice'||spec.material==='gel'){
    const color=spec.material==='ice'?0xd9ffff:0xffdafd;const mat=this.mat(color,.15,.12,{transparent:true,opacity:.35});
    for(let k=0;k<3;k++){const line=this.mesh(new T.BoxGeometry(w*.7,.015,.035),mat,group);line.position.set(0,.045,(k-1)*d*.22);line.rotation.y=.15;}
   }
   this.platforms.push({spec,group,slab});
  }
  addObstacle(spec){
   const group=new T.Group();group.position.set(spec.x||0,spec.y||0,spec.z||0);this.stage.add(group);
   if(spec.type==='spinner'){
    const base=this.cylinder(.38,.3,this.edge,group);base.position.y=.15;
    const rotor=new T.Group();group.add(rotor);const length=spec.length||3.4;
    const bar=this.mesh(this.roundedGeometry(length,.28,.27,.12),this.accent,rotor);bar.position.y=.45;
    for(const side of [-1,1]){const cap=this.mesh(new T.SphereGeometry(.21,16,10),this.trim,rotor);cap.position.set(side*(length/2-.12),.35,0);}
    const hub=this.cylinder(.24,.48,this.trim,group);hub.position.y=.35;group.userData.rotor=rotor;
   }else if(spec.type==='gate'){
    const length=spec.length||2.8;const frame=this.mesh(new T.BoxGeometry(length,.7,.24),this.accent,group);frame.position.y=.35;group.userData.panel=frame;
    for(const side of [-1,1]){const post=this.cylinder(.12,1.0,this.edge,group);post.position.set(side*(length*.5+.1),.5,0);}
    for(let k=-2;k<=2;k++){const stripe=this.mesh(new T.BoxGeometry(.13,.5,.025),this.trim,frame);stripe.position.set(k*length*.16,0,.135);stripe.rotation.z=-.3;}
   }else{
    const post=this.cylinder(spec.radius||.45,.55,this.accent,group);post.position.y=.275;const cap=this.cylinder((spec.radius||.45)*.75,.09,this.trim,group);cap.position.y=.6;
   }
   this.obstacles.push({spec,group});
  }
  addObject(spec){
   const group=new T.Group();group.position.set(spec.x||0,spec.y||0,spec.z||0);this.stage.add(group);
   const colors={checkpoint:0x478fdf,capsule:0x71c594,relay:0xb67bcc,goal:0x28b6b0,explore:0xf8c650},color=colors[spec.type]||0xffffff;
   const mat=this.mat(color,.22,.35,{emissive:color,emissiveIntensity:.14});
   if(spec.type==='goal'){
    const pad=this.cylinder(.75,.1,this.edge,group);pad.position.y=.05;
    const ring=this.mesh(new T.TorusGeometry(.73,.075,10,48),mat,group);ring.position.y=.84;group.userData.spin=ring;
    for(const side of [-1,1]){const post=this.cylinder(.07,1.1,this.trim,group);post.position.set(side*.73,.55,0);}
    for(let x=0;x<6;x++)for(let z=0;z<2;z++){const square=this.mesh(new T.BoxGeometry(.2,.018,.2),(x+z)%2?this.trim:mat,group);square.position.set((x-2.5)*.2,.12,(z-.5)*.2);}
   }else if(spec.type==='checkpoint'){
    const base=this.cylinder(.42,.12,this.edge,group);base.position.y=.06;
    const crystal=this.mesh(new T.OctahedronGeometry(.28),mat,group);crystal.position.y=.55;group.userData.spin=crystal;
    const ring=this.ring(.38,.035,this.trim,group);ring.position.y=.15;
   }else if(spec.type==='relay'){
    const base=this.cylinder(.38,.15,this.edge,group);base.position.y=.075;
    const core=this.mesh(new T.BoxGeometry(.42,.36,.42),mat,group);core.position.y=.32;core.rotation.y=Math.PI/4;group.userData.spin=core;
    const plate=this.mesh(new T.BoxGeometry(.26,.025,.07),this.trim,group);plate.position.set(0,.52,0);
   }else if(spec.type==='capsule'){
    const capsule=this.mesh(new T.SphereGeometry(.24,20,12),mat,group);capsule.scale.y=1.3;capsule.position.y=.38;group.userData.spin=capsule;
    const belt=this.ring(.25,.04,this.trim,group);belt.rotation.x=0;belt.position.y=.38;
   }else{
    const core=this.mesh(new T.OctahedronGeometry(.24),mat,group);core.position.y=.45;group.userData.spin=core;
   }
   this.objects.push({spec,group,mat,baseColor:color});
  }
  updateBlob(p,t){
   const radius=.48*Math.cbrt(Math.max(1,p.m)/100),positions=this.blobGeometry.attributes.position,base=this.blobBase,speed=Math.hypot(p.vx||0,p.vz||0),stretch=clamp(speed/4,0,1)*.12;
   for(let i=0;i<positions.count;i++){
    const x=base[i*3],y=base[i*3+1],z=base[i*3+2],a=(Math.atan2(z,x)+Math.PI*2)%(Math.PI*2),k=a/(Math.PI*2)*32,n=Math.floor(k),f=k-n;
    const skin=Array.isArray(p.skin)?(p.skin[n%32]*(1-f)+p.skin[(n+1)%32]*f):1;
    const radial=typeof skin==='number'?skin:(skin?.r||1),equator=Math.sqrt(Math.max(0,1-y*y));
    const ripple=p.skin?0:.022*Math.sin(a*3+t*4)*equator;
    const r=radius*(radial+ripple),motionX=(p.vx||0)*.012,motionZ=(p.vz||0)*.012;
    positions.setXYZ(i,x*r*(1+stretch*.3)+motionX*(1-y*y),y*radius*.52,z*r+motionZ*(1-y*y));
   }
   positions.needsUpdate=true;this.blobGeometry.computeVertexNormals();
   this.blob.position.set(p.x,p.y,p.z);this.blob.visible=p.m>.1;
   this.contact.position.set(p.x,p.y-radius*.52+.018,p.z);this.contact.scale.set(radius*3.2,radius*3.2,1);
  }
  render(world,level,dt,options={}){
   const before=performance.now();if(level!==this.level)this.setLevel(level);if(options.quality&&options.quality!==this.options.quality)this.applyQuality(options.quality);
   if(this.options.quality==='auto'&&!this.low&&dt>0){
    this.slowFrames=dt>.035?(this.slowFrames||0)+1:Math.max(0,(this.slowFrames||0)-2);
    if(this.slowFrames>90){this.autoLow=true;this.applyQuality('auto');}
   }
   this.options.reducedMotion=options.reducedMotion??this.options.reducedMotion;
   const p=world.p,t=world.time||0;this.clock=t;
   for(const {spec,group} of this.platforms){
    if(spec.type==='lift')group.position.y=(spec.y||0)+(spec.amp??1.2)*Math.sin((t/(spec.period||5)+(spec.phase||0))*Math.PI*2);
    if(spec.relay)group.visible=!!world.activated?.has(spec.relay);
    if(spec.type==='tilt'){
     const tilt=world.tilts?.[spec.id]||{};const sx=tilt.x||0,sz=tilt.z||0;
     group.rotation.x=-Math.atan(sz);group.rotation.z=Math.atan(sx);
    }
   }
   for(const {spec,group} of this.obstacles){
    if(spec.type==='spinner')group.userData.rotor.rotation.y=-((spec.yaw||0)+t*(spec.speed??.8));
    if(spec.type==='gate'){
     const open=(spec.relay&&world.activated?.has(spec.relay))||(!spec.relay&&Math.sin((t/(spec.period||5)+(spec.phase||0))*Math.PI*2)>(spec.threshold??.15));
     group.rotation.y=-(spec.yaw||0);group.userData.panel.position.y=open?-.42:.35;group.userData.panel.visible=!open;
     const material=group.userData.panel.material;
     const occludes=!open&&spec.z>p.z&&spec.z-p.z<2.2&&Math.abs(spec.x-p.x)<1.2;
     if(material){material.transparent=occludes;material.opacity=occludes?.35:1;}
    }
   }
   for(const {spec,group,mat,baseColor} of this.objects){
    const done=world.collected?.has(spec.id)||world.visited?.has(spec.id)||world.activated?.has(spec.id);
    group.visible=!(done&&(spec.type==='capsule'||spec.type==='explore'));
    if(group.userData.spin){group.userData.spin.rotation.y=t*.9;group.userData.spin.position.y+=(Math.sin(t*2+spec.x)*.035-(group.userData.lastBob||0));group.userData.lastBob=Math.sin(t*2+spec.x)*.035;}
    if(spec.type==='checkpoint'){mat.color.setHex(done?0x65ce93:baseColor);mat.emissive.setHex(done?0x65ce93:baseColor);}
   }
   this.updateBlob(p,t);
   const beads=world.beads||[];
   while(this.beadMeshes.length<Math.min(48,beads.length)){const mesh=new T.Mesh(this.beadGeometry,this.chrome);mesh.castShadow=!this.low;this.actorGroup.add(mesh);this.beadMeshes.push(mesh);}
   this.beadMeshes.forEach((mesh,i)=>{const b=beads[i];mesh.visible=!!b&&b.amount>0;if(b){const r=.48*Math.cbrt(Math.max(.01,b.amount)/100);mesh.position.set(b.x,b.y,b.z);mesh.scale.set(r,r*.7,r);}});
   const particles=world.particles||[];this.sparkles.count=Math.min(96,particles.length);
   for(let i=0;i<this.sparkles.count;i++){
    const a=particles[i],size=clamp((a.life||0)*3,0,1);this.sparkDummy.position.set(a.x,a.y,a.z);this.sparkDummy.scale.setScalar(size);this.sparkDummy.rotation.set(t+i,t*.7,0);this.sparkDummy.updateMatrix();this.sparkles.setMatrixAt(i,this.sparkDummy.matrix);this.sparkles.setColorAt(i,this.sparkColor.set(a.color||0xffe3b4));
   }
   if(this.sparkles.count){this.sparkles.instanceMatrix.needsUpdate=true;if(this.sparkles.instanceColor)this.sparkles.instanceColor.needsUpdate=true;}
   const landscape=this.width/this.height>1.2;
   const distance=landscape?9.4:11.0,height=landscape?6.8:8.0,lookAhead=this.options.reducedMotion?1.5:2.4;
   const vx=clamp(p.vx||0,-2,2),vz=clamp(p.vz||0,-2,2);
   this.target.set(p.x+vx*.12,p.y+.35,p.z-lookAhead+Math.min(0,vz)*.3);
   this.desiredCamera.set(p.x+vx*.12,p.y+height,p.z+distance);
   if(!this.lastCamera||this.options.reducedMotion){this.camera.position.copy(this.desiredCamera);this.cameraTarget.copy(this.target);this.lastCamera=true;}
   else{const a=1-Math.exp(-Math.min(dt||.016,.05)*6);this.camera.position.lerp(this.desiredCamera,a);this.cameraTarget.lerp(this.target,a);}
   this.camera.lookAt(this.cameraTarget);this.camera.updateMatrixWorld();
   this.key.position.set(p.x-7,p.y+12,p.z+6);this.key.target.position.set(p.x,p.y,p.z-3);this.key.target.updateMatrixWorld();
   this.renderer.render(this.scene,this.camera);
   this.stats.drawCalls=this.renderer.info.render.calls;this.stats.triangles=this.renderer.info.render.triangles;this.stats.frameMs=performance.now()-before;
  }
  project(object){
   this.v.set(object.x,object.y??0,object.z).project(this.camera);const box=this.canvas.getBoundingClientRect();
   return {x:box.left+(this.v.x*.5+.5)*box.width,y:box.top+(-this.v.y*.5+.5)*box.height,visible:this.v.z>-1&&this.v.z<1&&Math.abs(this.v.x)<1&&Math.abs(this.v.y)<1};
  }
  cameraBasis(){return {right:{x:1,z:0},forward:{x:0,z:-1}};}
  dispose(){
   window.removeEventListener('resize',this.onResize);this.resizeObserver?.disconnect();this.disposeStage();
   this.blobGeometry.dispose();this.beadGeometry.dispose();this.sparkGeometry.dispose();this.sparkMaterial.dispose();this.chrome.dispose();this.contact.geometry.dispose();this.contact.material.dispose();this.contactTexture.dispose();this.environmentTarget?.dispose();this.renderer.dispose();
  }
 }
 root.LabRenderer=LabRenderer;
})(globalThis);


