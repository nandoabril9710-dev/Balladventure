'use strict';
/* A true 3D woodland renderer. Nature is procedural and bundled offline. +Y up, -Z ahead. */
(function(root){
 const T=root.THREE,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),TAU=Math.PI*2;
 class LabRenderer{
  constructor(canvas,options={}){
   if(!T)throw Error('No se pudo cargar el mundo 3D.');
   this.canvas=canvas;this.options={quality:'auto',reducedMotion:false,...options};
   try{this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});}catch(e){throw Error('WebGL no está disponible. Actualiza Android System WebView.');}
   this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=.95;this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFSoftShadowMap;
   this.scene=new T.Scene();this.camera=new T.PerspectiveCamera(47,1,.1,170);this.stats={drawCalls:0,triangles:0,frameMs:0,quality:'high',webgl:true};
   this.stage=new T.Group();this.actors=new T.Group();this.scene.add(this.stage,this.actors);this.materials=[];this.resources=[];this.platforms=[];this.objects=[];this.obstacles=[];this.beadMeshes=[];this.water=[];this.foliage=[];this.clock=0;this.level=null;
   this.target=new T.Vector3();this.look=new T.Vector3();this.desired=new T.Vector3();this.vector=new T.Vector3();this.dummy=new T.Object3D();this.color=new T.Color();
   this.hemi=new T.HemisphereLight(0xd9f8ff,0x45562f,1.05);this.scene.add(this.hemi);
   this.sun=new T.DirectionalLight(0xffe5ac,2.8);this.sun.position.set(-8,14,5);this.sun.castShadow=true;this.sun.shadow.mapSize.set(1024,1024);Object.assign(this.sun.shadow.camera,{left:-13,right:13,top:15,bottom:-15,near:.2,far:48});this.sun.shadow.normalBias=.045;this.sun.shadow.bias=-.0003;this.scene.add(this.sun,this.sun.target);
   const fill=new T.DirectionalLight(0x7cc9dd,.5);fill.position.set(7,5,-7);this.scene.add(fill);
   this.environment=this.makeEnvironment();this.scene.environment=this.environment;
   this.contactTexture=this.makeContact();this.flowTexture=this.makeFlow();
   this.waterBody=new T.MeshPhysicalMaterial({color:0x31bce5,metalness:0,roughness:.12,clearcoat:1,clearcoatRoughness:.08,transparent:true,opacity:.84,depthWrite:true,envMapIntensity:.85,ior:1.333});
   this.blobGeometry=new T.SphereGeometry(1,40,24);this.blobGeometry.attributes.position.setUsage(T.DynamicDrawUsage);this.blobBase=this.blobGeometry.attributes.position.array.slice();
   this.blob=new T.Mesh(this.blobGeometry,this.waterBody);this.blob.castShadow=true;this.blob.receiveShadow=true;this.actors.add(this.blob);
   this.face=new T.Group();this.actors.add(this.face);this.faceWhite=new T.MeshStandardMaterial({color:0xfcfff3,roughness:.26});this.faceDark=new T.MeshBasicMaterial({color:0x123748});
   this.eyes=[];for(const side of [-1,1]){const eye=new T.Mesh(new T.SphereGeometry(1,16,12),this.faceWhite);const pupil=new T.Mesh(new T.SphereGeometry(1,12,8),this.faceDark);this.face.add(eye,pupil);this.eyes.push({side,eye,pupil});}
   this.mouth=new T.Mesh(new T.TorusGeometry(1,.18,6,16,Math.PI),this.faceDark);this.face.add(this.mouth);
   this.glint=new T.Mesh(new T.SphereGeometry(1,16,8),new T.MeshBasicMaterial({color:0xd7fbff,transparent:true,opacity:.62,depthWrite:false}));this.actors.add(this.glint);
   this.contact=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:this.contactTexture,transparent:true,opacity:.5,depthWrite:false}));this.contact.rotation.x=-Math.PI/2;this.actors.add(this.contact);
   this.landing=new T.Mesh(new T.RingGeometry(.4,.45,40),new T.MeshBasicMaterial({color:0xd9ffff,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide}));this.landing.rotation.x=-Math.PI/2;this.actors.add(this.landing);
   this.beadGeometry=new T.SphereGeometry(1,14,10);
   this.sparkGeometry=new T.IcosahedronGeometry(.04,0);this.sparkMaterial=new T.MeshBasicMaterial({color:0xc7fcff});this.sparkles=new T.InstancedMesh(this.sparkGeometry,this.sparkMaterial,96);this.sparkles.instanceMatrix.setUsage(T.DynamicDrawUsage);this.sparkles.count=0;this.sparkles.frustumCulled=false;this.actors.add(this.sparkles);
   this.applyQuality(this.options.quality);this.onResize=()=>this.resize();window.addEventListener('resize',this.onResize);this.resizeObserver=typeof ResizeObserver==='function'?new ResizeObserver(this.onResize):null;this.resizeObserver?.observe(canvas);
  }
  mat(color,roughness=.8,metalness=0,extra={}){const m=new T.MeshStandardMaterial({color,roughness,metalness,envMapIntensity:.25,...extra});this.materials.push(m);return m;}
  mesh(g,m,parent=this.stage){const mesh=new T.Mesh(g,m);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;}
  makeEnvironment(){
   const images=[];
   for(let f=0;f<6;f++){const canvas=document.createElement('canvas');canvas.width=canvas.height=256;const c=canvas.getContext('2d'),g=c.createLinearGradient(0,0,0,256);g.addColorStop(0,'#c5f0ff');g.addColorStop(.42,'#e6ffff');g.addColorStop(.57,'#9bd5c7');g.addColorStop(.65,'#386d54');g.addColorStop(1,'#172f2a');c.fillStyle=g;c.fillRect(0,0,256,256);
    for(let i=0;i<12;i++){c.fillStyle=i%2?'#36744d':'#5b9463';c.beginPath();c.ellipse((i*63+f*29)%256,160+(i%3)*27,20+i%4*8,30,0,0,TAU);c.fill();}c.fillStyle='#fff9d1';c.beginPath();c.arc(45+f*24%160,37,15,0,TAU);c.fill();images.push(canvas);}
   const cube=new T.CubeTexture(images);cube.colorSpace=T.SRGBColorSpace;cube.needsUpdate=true;const pmrem=new T.PMREMGenerator(this.renderer);const target=pmrem.fromCubemap(cube);this.environmentTarget=target;pmrem.dispose();cube.dispose();return target.texture;
  }
  makeContact(){const canvas=document.createElement('canvas');canvas.width=canvas.height=128;const c=canvas.getContext('2d'),g=c.createRadialGradient(64,64,5,64,64,62);g.addColorStop(0,'rgba(20,43,26,.65)');g.addColorStop(.45,'rgba(20,43,26,.28)');g.addColorStop(1,'rgba(20,43,26,0)');c.fillStyle=g;c.fillRect(0,0,128,128);return new T.CanvasTexture(canvas);}
  makeFlow(){const canvas=document.createElement('canvas');canvas.width=canvas.height=256;const c=canvas.getContext('2d');c.fillStyle='#52b4bb';c.fillRect(0,0,256,256);for(let i=0;i<38;i++){const x=(i*73)%256,y=(i*47)%256;c.strokeStyle=i%3?'#a2e8d546':'#eaffef85';c.lineWidth=i%3?1:3;c.beginPath();c.moveTo(x,y);c.bezierCurveTo(x+16,y+7,x-9,y+31,x+5,y+51);c.stroke();}const t=new T.CanvasTexture(canvas);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(2,8);t.colorSpace=T.SRGBColorSpace;return t;}
  applyQuality(value){this.options.quality=value;const low=value==='low'||(value==='auto'&&(this.autoLow||(navigator.hardwareConcurrency||4)<4||(navigator.deviceMemory||4)<3));this.low=low;const b=this.canvas.getBoundingClientRect();this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,low?1.1:1.6,1450/Math.max(b.width,b.height,1)));this.renderer.shadowMap.enabled=!low;this.sun.castShadow=!low;this.stats.quality=low?'low':'high';this.resize();}
  resize(){const b=this.canvas.getBoundingClientRect();this.width=Math.max(1,b.width);this.height=Math.max(1,b.height);this.renderer.setSize(this.width,this.height,false);this.camera.aspect=this.width/this.height;this.camera.fov=this.camera.aspect<.8?49:46;this.camera.updateProjectionMatrix();}
  disposeStage(){this.stage.traverse(o=>o.geometry?.dispose());this.scene.remove(this.stage);this.stage=new T.Group();this.scene.add(this.stage);for(const m of this.materials)m.dispose();for(const r of this.resources)r.dispose?.();this.materials=[];this.resources=[];this.platforms=[];this.objects=[];this.obstacles=[];this.water=[];this.foliage=[];}
  roundedGeometry(w,d,h=.5,r=.3){r=Math.min(r,w*.22,d*.22);const x=-w/2,y=-d/2,s=new T.Shape();s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+d-r);s.quadraticCurveTo(x+w,y+d,x+w-r,y+d);s.lineTo(x+r,y+d);s.quadraticCurveTo(x,y+d,x,y+d-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);const g=new T.ExtrudeGeometry(s,{depth:h,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.06,bevelThickness:.04,curveSegments:3});g.rotateX(-Math.PI/2);g.translate(0,-h,0);return g;}
  organicCylinder(r,h,seed=0,segments=13){const g=new T.CylinderGeometry(r,r*1.05,h,segments,3),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),y=p.getY(i),a=Math.atan2(z,x);const edge=1+.08*Math.sin(a*3+seed)+.045*Math.cos(a*5-seed);p.setX(i,x*edge);p.setZ(i,z*edge);if(y<h*.49&&y>-h*.49)p.setY(i,y+.16*Math.sin(a*2+seed));}g.computeVertexNormals();return g;}
  setLevel(level){
   this.disposeStage();this.level=level;this.lastCamera=false;this.scene.background=new T.Color(0xbadfd4);this.scene.fog=new T.Fog(0xbadfd4,22,90);
   this.rock=this.mat(0x756f5f,.95);this.rockDark=this.mat(0x484c42,.95);this.earth=this.mat(0x806440,.95);this.moss=this.mat(0x6c9b46,.9);this.grass=this.mat(0x8bb657,.85);this.bark=this.mat(0x6b4c30,.93);this.wood=this.mat(0xb48a4d,.8);this.leaf=this.mat(0x3b8d51,.7,0,{side:T.DoubleSide});
   this.blue=this.mat(0x5bc4d0,.2,0,{transparent:true,opacity:.8});this.gold=this.mat(0xf4cd67,.4);this.white=this.mat(0xf2f3cc,.5);
   this.makeLandscape(level);
   for(const p of level.platforms||[])this.addPlatform(p);
   this.makeVegetation(level);
   for(const o of level.objects||[])this.addObject(o);
   for(const o of level.obstacles||[])this.addObstacle(o);
   for(const d of level.decorations||[])this.addDecoration(d);
   if(!(level.decorations||[]).some(d=>d.type==='waterfall')){
    for(const p of (level.platforms||[]).filter(p=>p.visual==='water'||(p.type==='ramp'&&p.material==='wet')).slice(0,3)){
     this.addDecoration({type:'waterfall',x:p.x+(p.w||3)*.5+.12,z:p.z-(p.d||3)*.22,y:(p.y||0)+Math.abs(p.rise||0)*.35,w:.8,h:Math.max(2.5,(p.y||0)+5.4),yaw:Math.PI/2});
    }
   }
  }
  makeLandscape(level){
   const platforms=level.platforms||[],minZ=Math.min(0,...platforms.map(p=>p.z-(p.d||p.r*2||4)/2))-20,maxZ=Math.max(8,...platforms.map(p=>p.z+(p.d||p.r*2||4)/2))+16,length=maxZ-minZ,mid=(minZ+maxZ)/2;
   const minX=Math.min(0,...platforms.map(p=>p.x-(p.w||p.r*2||4)/2)),maxX=Math.max(0,...platforms.map(p=>p.x+(p.w||p.r*2||4)/2)),centerX=(minX+maxX)/2,terrainWidth=Math.max(90,maxX-minX+40);
   const terrain=new T.PlaneGeometry(terrainWidth,length+30,Math.min(80,Math.ceil(terrainWidth/2.5)),Math.min(180,Math.ceil(length/3)));terrain.rotateX(-Math.PI/2);const a=terrain.attributes.position;
   for(let i=0;i<a.count;i++){const x=a.getX(i)+centerX,z=a.getZ(i)+mid;const ridge=Math.max(0,Math.abs(x-centerX)-terrainWidth*.32);a.setY(i,-6.8+Math.sin(x*.22+z*.1)*1.0+Math.cos(z*.21)*.8+Math.min(7,ridge*.17));}terrain.computeVertexNormals();const ground=this.mesh(terrain,this.mat(0x567848,.95));ground.position.set(centerX,0,mid);ground.castShadow=false;
   const riverGeo=new T.PlaneGeometry(5.8,length,6,Math.max(12,Math.ceil(length/2)));riverGeo.rotateX(-Math.PI/2);const p=riverGeo.attributes.position;
   for(let i=0;i<p.count;i++){const z=p.getZ(i)+mid;p.setX(i,p.getX(i)+Math.sin(z*.055)*4);p.setY(i,-5.3+Math.sin(z*.2)*.015);}riverGeo.computeVertexNormals();
   const river=this.mesh(riverGeo,this.mat(0x74c8c5,.19,0,{map:this.flowTexture,transparent:true,opacity:.91,envMapIntensity:.6}));river.position.z=mid;river.castShadow=false;this.water.push(river);
   // Layered hills and boulders provide grounded geography below the traversable ledges.
   const count=Math.min(120,Math.ceil(length/2)),geo=new T.IcosahedronGeometry(1,1),rocks=new T.InstancedMesh(geo,this.rockDark,count);rocks.castShadow=false;rocks.receiveShadow=true;
   for(let i=0;i<count;i++){const z=minZ+i/count*length,x=(i%2?1:-1)*(7+Math.sin(i*4.7)*2);this.dummy.position.set(x,-6+Math.sin(i)*.5,z);this.dummy.rotation.set(i*.2,i*1.9,i*.1);this.dummy.scale.set(1.3+(i%4)*.4,1.4+(i%3),1.5);this.dummy.updateMatrix();rocks.setMatrixAt(i,this.dummy.matrix);}this.stage.add(rocks);
  }
  addPlatform(spec){
   const group=new T.Group();group.position.set(spec.x||0,spec.y||0,spec.z||0);group.rotation.y=spec.yaw||0;this.stage.add(group);
   const w=spec.w||spec.r*2||3,d=spec.d||spec.r*2||3,r=spec.r||Math.min(w,d)/2,visual=spec.visual||((spec.material==='wood'||spec.material==='belt')?'log':spec.material==='current'?'water':'rock'),h=spec.h||.5;
   let topGeometry=spec.type==='disc'?new T.CylinderGeometry(r,r,.18,18):this.roundedGeometry(w,d,.18,Math.min(w,d)*.12);if(spec.type==='disc')topGeometry.translate(0,-.09,0);
   if(visual==='leaf'){
    topGeometry.dispose();const shape=new T.Shape();shape.moveTo(0,-d*.5);shape.bezierCurveTo(w*.667,-d*.2,w*.667,d*.2,0,d*.5);shape.bezierCurveTo(-w*.667,d*.2,-w*.667,-d*.2,0,-d*.5);
    topGeometry=new T.ExtrudeGeometry(shape,{depth:.09,bevelEnabled:true,bevelSegments:1,bevelSize:.035,bevelThickness:.025,curveSegments:12});topGeometry.rotateX(-Math.PI/2);topGeometry.translate(0,-.09,0);
   }
   const topMat=visual==='log'?this.wood:visual==='leaf'?this.leaf:visual==='water'?this.blue:spec.material==='wet'?this.rock:visual==='earth'?this.grass:this.moss;
   const top=this.mesh(topGeometry,topMat,group);
   if(spec.type==='ramp'){const a=topGeometry.attributes.position;for(let i=0;i<a.count;i++){const coord=spec.axis==='x'?a.getX(i):a.getZ(i);a.setY(i,a.getY(i)+(spec.rise||0)*coord/(spec.axis==='x'?w:d));}topGeometry.computeVertexNormals();}
   if(visual==='log'){
    top.visible=false;
    const n=Math.max(2,Math.min(6,Math.round(w/.65)));
    for(let i=0;i<n;i++){const radius=w/n*.53,log=this.mesh(new T.CylinderGeometry(radius*.95,radius,d+.15,12,1),[this.bark,this.wood,this.wood],group);log.rotation.x=Math.PI/2;log.position.set((i-(n-1)/2)*w/n,-radius,0);if(spec.type==='ramp')log.rotation.x+=-Math.atan((spec.rise||0)/d);}
   }else if(visual==='leaf'){
    const vein=this.mesh(new T.BoxGeometry(.055,.022,d*.86),this.mat(0xc1d98a,.8),group);vein.position.y=.03;
    for(let k=-2;k<=2;k++){const vein2=this.mesh(new T.BoxGeometry(w*.5,.015,.035),this.moss,group);vein2.position.set(0,.04,k*d*.14);vein2.rotation.y=k<0?-.3:.3;}
    const stemCurve=new T.CubicBezierCurve3(new T.Vector3(0,-.15,d*.25),new T.Vector3(.6,-1.5,d*.38),new T.Vector3(-.8,-3,d*.7),new T.Vector3(-.4,-5.8,d*.6));
    this.mesh(new T.TubeGeometry(stemCurve,12,.07,5,false),this.moss,group);
   }else{
    const depth=spec.overhang?Math.max(.08,(spec.h||.6)-.12):Math.max(2.4,(spec.y||0)+6.5),geo=spec.type==='disc'?this.organicCylinder(r*.98,depth,(spec.x||0)+(spec.z||0),14):this.roundedGeometry(w*.98,d*.98,depth,.35);
    if(spec.type==='disc')geo.translate(0,-depth/2-.12,0);else geo.translate(0,-.12,0);
    const cliffVertices=geo.attributes.position;
    for(let i=0;i<cliffVertices.count;i++){
     const y=cliffVertices.getY(i),fade=clamp((-y-.1)/1.5,0,1),x=cliffVertices.getX(i),z=cliffVertices.getZ(i),seed=(spec.x||0)*.7+(spec.z||0)*.3;
     cliffVertices.setX(i,x+Math.sin(y*1.8+z*.9+seed)*.18*fade);cliffVertices.setZ(i,z+Math.sin(y*1.4+x*.8-seed)*.18*fade);
     if(spec.type==='ramp'){const coord=spec.axis==='x'?x:z,gradient=(spec.rise||0)/(spec.axis==='x'?w:d);cliffVertices.setY(i,y+gradient*coord*clamp(1+y/depth,0,1));}
    }geo.computeVertexNormals();
    const cliff=this.mesh(geo,this.rock,group);if(spec.type==='lift'||spec.type==='tilt')cliff.scale.y=.16;
    if(visual==='water'){
     const foam=this.mesh(new T.PlaneGeometry(w*.94,d*.94),this.mat(0x76d4cd,.16,0,{map:this.flowTexture,transparent:true,opacity:.62,depthWrite:false})),slope=spec.type==='ramp'?(spec.rise||0)/(spec.axis==='x'?w:d):0;foam.rotation.x=-Math.PI/2;foam.position.set(spec.x||0,(spec.y||0)+.035,spec.z||0);foam.rotation.z=spec.yaw||0;if(slope)foam.rotation.x-=Math.atan(slope);foam.castShadow=false;this.water.push(foam);
    }
   }
   // Roots hug the ledge silhouette and make rock transitions feel naturally anchored.
   if(visual==='earth'||visual==='rock'){
    const root=new T.Mesh(new T.TorusGeometry(Math.min(w,d)*.47,.08,6,18,Math.PI*.72),this.bark);root.rotation.x=-Math.PI/2;root.position.set(0,-.15,0);root.rotation.z=(spec.x||0)*.13;group.add(root);
   }
   const fadeMaterials=[];
   if(spec.overhang)group.traverse(mesh=>{if(!mesh.material)return;const copy=m=>{const n=m.clone();n.transparent=true;this.materials.push(n);fadeMaterials.push(n);return n;};mesh.material=Array.isArray(mesh.material)?mesh.material.map(copy):copy(mesh.material);});
   this.platforms.push({spec,group,top,fadeMaterials});
  }
  makeVegetation(level){
   const plants=[];for(let i=0;i<(level.platforms||[]).length;i++){const p=level.platforms[i],w=p.w||p.r*2||4,d=p.d||p.r*2||4;
    if(p.visual==='leaf'||p.visual==='log')continue;
    for(let k=0;k<4;k++){const side=k%2?1:-1,lx=side*(w*.5+.65+(k%2)*1.1),lz=(k-1.5)*Math.min(1.6,d*.2),c=Math.cos(p.yaw||0),s=Math.sin(p.yaw||0),x=p.x+lx*c+lz*s,z=p.z-lx*s+lz*c;
     const support=root.LabPhysics?.surface(level,x,z,0,{p:{y:(p.y||0)+.8,m:100}});if(support&&Math.abs(support.height-(p.y||0))<.6)continue;
     plants.push({x,z,y:(p.y||0)-.5,seed:i*11+k});}}
   const trees=plants.filter((p,i)=>i%3===0),bushGeo=new T.IcosahedronGeometry(1,1),bushMat=this.mat(0x3b7047,.95),bushes=new T.InstancedMesh(bushGeo,bushMat,plants.length);bushes.receiveShadow=true;bushes.castShadow=false;
   for(let i=0;i<plants.length;i++){const p=plants[i];this.dummy.position.set(p.x,p.y-.1,p.z);this.dummy.rotation.set(.1,p.seed,.1);this.dummy.scale.set(.65+.15*Math.sin(p.seed),.7,.75);this.dummy.updateMatrix();bushes.setMatrixAt(i,this.dummy.matrix);this.color.setHex(i%3===0?0x537f3c:i%3===1?0x3c7449:0x6c9948);bushes.setColorAt(i,this.color);}this.stage.add(bushes);
   const trunks=new T.InstancedMesh(new T.CylinderGeometry(.12,.23,1,7),this.bark,trees.length),crowns=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),this.mat(0x4b8a48,.9),trees.length*3);trunks.castShadow=true;crowns.castShadow=!this.low;trunks.receiveShadow=true;crowns.receiveShadow=true;
   for(let i=0;i<trees.length;i++){const p=trees[i],height=2.3+(i%4)*.45;this.dummy.position.set(p.x,p.y+height*.5,p.z);this.dummy.scale.set(1,height,1);this.dummy.rotation.set(.03,i,.08*Math.sin(i));this.dummy.updateMatrix();trunks.setMatrixAt(i,this.dummy.matrix);
    for(let k=0;k<3;k++){this.dummy.position.set(p.x+Math.sin(k*2.4+i)*.5,p.y+height+(k===1?.5:0),p.z+Math.cos(k*2.4+i)*.45);this.dummy.scale.set(1.25,1.2,1.1);this.dummy.rotation.set(i,.4*k,.2);this.dummy.updateMatrix();crowns.setMatrixAt(i*3+k,this.dummy.matrix);this.color.setHex(k===1?0x78a954:0x42784a);crowns.setColorAt(i*3+k,this.color);}}
   const fade=new T.InstancedBufferAttribute(new Float32Array(trees.length*3).fill(1),1);crowns.geometry.setAttribute('instanceFade',fade);crowns.material.transparent=true;crowns.material.depthWrite=false;
   const wind={value:0};crowns.material.onBeforeCompile=shader=>{
    shader.uniforms.windTime=wind;
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float instanceFade; varying float canopyFade; uniform float windTime;').replace('#include <begin_vertex>','#include <begin_vertex>\ncanopyFade=instanceFade; transformed.x+=sin(windTime+position.y+instanceMatrix[3].z*.3)*.035;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float canopyFade;').replace('#include <dithering_fragment>','gl_FragColor.a*=canopyFade;\n#include <dithering_fragment>');
   };
   this.stage.add(trunks,crowns);this.foliage.push({mesh:crowns,type:'canopy',trees,fade,wind,trunks,trunkBase:trunks.instanceMatrix.array.slice(),trunkFade:new Float32Array(trees.length).fill(1)});
   // Reeds and flowers are instanced: a rich valley without hundreds of draw calls.
   const blades=new T.InstancedMesh(new T.ConeGeometry(.06,.65,3),this.mat(0x89a958,.9),plants.length*5);
   for(let i=0;i<plants.length*5;i++){const p=plants[Math.floor(i/5)];this.dummy.position.set(p.x+Math.sin(i*7.3)*.65,p.y+.05,p.z+Math.cos(i*5.7)*.65);this.dummy.scale.set(1,.6+(i%4)*.2,1);this.dummy.rotation.set(.1,i,.3*Math.sin(i));this.dummy.updateMatrix();blades.setMatrixAt(i,this.dummy.matrix);}this.stage.add(blades);
  }
  addDecoration(d){
   if(d.type==='waterfall'){
    const w=d.w||2,h=d.h||4,g=new T.PlaneGeometry(w,h,3,8),m=this.mat(0x8bded4,.18,0,{map:this.flowTexture,transparent:true,opacity:.8,side:T.DoubleSide,depthWrite:false});const fall=this.mesh(g,m);fall.position.set(d.x||0,(d.y||0)-h*.5,d.z||0);fall.rotation.y=d.yaw||0;fall.castShadow=false;this.water.push(fall);
    const foam=this.mesh(new T.CircleGeometry(w*.8,20),this.mat(0xd5fff0,.5,0,{transparent:true,opacity:.55,depthWrite:false}));foam.rotation.x=-Math.PI/2;foam.position.set(d.x||0,(d.y||0)-h+.03,d.z||0);
   }else if(d.type==='rock'){
    const rock=this.mesh(new T.IcosahedronGeometry(1,1),this.rock);rock.position.set(d.x||0,d.y||0,d.z||0);rock.scale.set(d.w||1.5,d.h||1,d.d||1.3);rock.rotation.y=d.yaw||.4;
   }
  }
  addObject(spec){
   const group=new T.Group();group.position.set(spec.x||0,spec.y||0,spec.z||0);this.stage.add(group);
   const color={checkpoint:0x8ee3e3,capsule:0x5fcde3,relay:0xe4b96e,goal:0xebd68d,explore:0xf8bc73}[spec.type]||0xffffff,mat=this.mat(color,.25,0,{emissive:color,emissiveIntensity:.12});
   if(spec.type==='goal'){
    const boulder=this.mesh(this.organicCylinder(.8,.35,2),this.rockDark,group);boulder.position.y=.1;
    const ring=this.mesh(new T.TorusGeometry(.76,.13,8,36,Math.PI*1.7),this.bark,group);ring.position.y=.78;ring.rotation.z=.9;group.userData.spin=null;
    const leaf=this.mesh(new T.SphereGeometry(.25,12,8),mat,group);leaf.position.set(0,.7,0);leaf.scale.set(1.2,.5,.35);
   }else if(spec.type==='checkpoint'){
    const stone=this.mesh(this.organicCylinder(.35,.15,1),this.rockDark,group);stone.position.y=.05;
    const drop=this.mesh(new T.SphereGeometry(.22,16,12),mat,group);drop.scale.y=1.35;drop.position.y=.47;group.userData.bob=drop;
   }else if(spec.type==='capsule'){
    const drop=this.mesh(new T.SphereGeometry(.2,16,12),mat,group);drop.scale.y=1.3;drop.position.y=.42;group.userData.bob=drop;
   }else if(spec.type==='explore'){
    const flower=this.mesh(new T.OctahedronGeometry(.22),mat,group);flower.position.y=.4;group.userData.bob=flower;
   }else{const stone=this.mesh(this.organicCylinder(.3,.25,1),this.wood,group);stone.position.y=.13;const rune=this.mesh(new T.OctahedronGeometry(.16),mat,group);rune.position.y=.4;}
   this.objects.push({spec,group,mat,color});
  }
  addObstacle(spec){
   const group=new T.Group();group.position.set(spec.x||0,spec.y||0,spec.z||0);this.stage.add(group);
   if(spec.type==='spinner'){
    const log=this.mesh(new T.CylinderGeometry(.16,.22,spec.length||3.4,10),this.bark,group);log.rotation.z=Math.PI/2;log.position.y=.33;const rotor=new T.Group();group.remove(log);rotor.add(log);group.add(rotor);group.userData.rotor=rotor;
    const knot=this.mesh(this.organicCylinder(.3,.5,1),this.wood,group);knot.position.y=.25;
   }else if(spec.type==='gate'){
    const log=this.mesh(new T.BoxGeometry(spec.length||3,.6,.25),this.bark,group);log.position.y=.3;group.userData.panel=log;
   }else{const rock=this.mesh(new T.IcosahedronGeometry(spec.radius||.5,1),this.rockDark,group);rock.scale.y=.8;rock.position.y=.3;}
   this.obstacles.push({spec,group});
  }
  updateBlob(p,t){
   const r=.48*Math.cbrt(Math.max(.1,p.m)/100),halfHeight=root.LabPhysics?.halfHeight(p.m)??r*.52,squash=clamp(1+(p.squash||0),.65,1.3),width=1/Math.sqrt(squash),centerY=r*.8*squash-halfHeight,positions=this.blobGeometry.attributes.position;
   const slushX=p.slushX||0,slushZ=p.slushZ||0,breath=p.grounded?Math.sin(t*2.1)*.007:0;
   for(let i=0;i<positions.count;i++){const x=this.blobBase[i*3],y=this.blobBase[i*3+1],z=this.blobBase[i*3+2],a=(Math.atan2(z,x)+TAU)%TAU,k=a/TAU*32,n=Math.floor(k),f=k-n,skin=p.skin?.length===32?p.skin[n%32]*(1-f)+p.skin[(n+1)%32]*f:1,radial=r*skin*width*(1+breath),belly=1-y*y;
    positions.setXYZ(i,x*radial+slushX*belly,y*r*.8*squash+centerY+slushX*x*.08+slushZ*z*.08,z*radial+slushZ*belly);
   }
   positions.needsUpdate=true;this.blobGeometry.computeVertexNormals();this.blob.position.set(p.x,p.y,p.z);this.blob.visible=p.m>.1;
   this.glint.position.set(p.x-r*.25+slushX*.4,p.y+centerY+r*.65*squash,p.z+r*.18+slushZ*.4);this.glint.scale.set(r*.24,r*.075,r*.2);this.glint.rotation.z=-.3;this.glint.visible=this.blob.visible;
   const expression=p.expression||'calm',blink=(t%4.7>4.52)||expression==='land',wide=expression==='jump'||expression==='fall',strain=expression==='strain',eyeY=r*.19,faceZ=r*.83;
   this.face.position.set(p.x+slushX*.6,p.y+centerY,p.z+slushZ*.6);this.face.visible=this.blob.visible;
   for(const {side,eye,pupil} of this.eyes){const ex=side*r*.31;eye.position.set(ex,eyeY,faceZ);eye.scale.set(r*.205,r*(blink ? .045 : wide ? .27 : strain ? .16 : .23),r*.13);eye.rotation.z=strain?side*.18:0;pupil.position.set(ex+clamp(p.vx||0,-3,3)*r*.018,eyeY+(wide?r*.025:0),faceZ+r*.108);pupil.scale.set(r*.09,r*(blink ? .018 : wide ? .15 : .12),r*.045);}
   this.mouth.position.set(0,-r*.05,faceZ+r*.06);this.mouth.rotation.z=Math.PI;this.mouth.scale.set(r*(wide?.14:.17),r*(wide?.15:.09),r*.1);this.mouth.visible=!blink;
  }
  predictLanding(world,level){
   const p=world.p;if(p.grounded||!root.LabPhysics)return null;
   const half=root.LabPhysics.halfHeight(p.m);let x=p.x,y=p.y,z=p.z,vy=p.vy||0,vx=p.vx||0,vz=p.vz||0,oldFoot=y-half;
   for(let elapsed=.05;elapsed<=1.5;elapsed+=.05){
    const held=!!(world.jumpHeld||p.jumpHeld)&&((p.jumpAge||0)+elapsed)<.2&&vy>0;
    vy-=14*(held?.65:1)*.05;x+=vx*.05;z+=vz*.05;y+=vy*.05;vx*=Math.exp(-.12*.05);vz*=Math.exp(-.12*.05);
    const sampleWorld={p:{y,m:p.m},activated:world.activated,tilts:world.tilts},hit=root.LabPhysics.surface(level,x,z,(world.time||0)+elapsed,sampleWorld),foot=y-half;
    if(hit&&vy<=0&&oldFoot>=hit.height-.04&&foot<=hit.height+.10)return {x,z,y:hit.height,seconds:elapsed};oldFoot=foot;
   }
   return null;
  }
  render(world,level,dt,options={}){
   const before=performance.now();if(level!==this.level)this.setLevel(level);if(options.quality&&options.quality!==this.options.quality)this.applyQuality(options.quality);this.options.reducedMotion=options.reducedMotion??this.options.reducedMotion;const p=world.p,t=world.time||0;this.clock=t;
   for(const {spec,group,fadeMaterials} of this.platforms){
    const pose=root.LabPhysics?.platformPose(spec,t,world);if(pose){group.position.set(pose.x,pose.y,pose.z);group.rotation.set(-Math.atan(pose.tiltZ),pose.yaw,Math.atan(pose.tiltX));}
    const bound=Math.max(spec.w||spec.r*2||4,spec.d||spec.r*2||4)*.6;group.visible=Math.abs(group.position.z-p.z)<75+bound&&Math.abs(group.position.x-p.x)<55+bound&&(!spec.relay||!!world.activated?.has(spec.relay));
    if(spec.overhang&&fadeMaterials.length){
     const dy=this.camera.position.y-p.y,f=(group.position.y-p.y)/(dy||1),ix=p.x+(this.camera.position.x-p.x)*f,iz=p.z+(this.camera.position.z-p.z)*f;
     const under=group.position.y>p.y+.2&&!!root.LabPhysics?.sample(spec,p.x,p.z,t,world),inSight=f>0&&f<1&&!!root.LabPhysics?.sample(spec,ix,iz,t,world),opacity=(under||inSight) ? .12 : 1;
     for(const m of fadeMaterials){m.opacity=opacity;m.depthWrite=opacity===1;}
    }
   }
   for(const {spec,group} of this.obstacles){const q=root.LabPhysics?.obstaclePose(spec,t,world);if(q){if(group.userData.rotor)group.userData.rotor.rotation.y=-q.angle;if(group.userData.panel){group.rotation.y=-q.angle;group.userData.panel.visible=!q.open;}}}
   for(const {spec,group,mat,color} of this.objects){const done=world.collected?.has(spec.id)||world.visited?.has(spec.id)||world.activated?.has(spec.id);group.visible=!(done&&(spec.type==='capsule'||spec.type==='explore'));if(group.userData.bob){group.userData.bob.position.y=.46+Math.sin(t*2+spec.x)*.05;group.userData.bob.rotation.y=t*.4;}if(spec.type==='checkpoint'){mat.color.setHex(done?0x88e0a0:color);mat.emissive.setHex(done?0x88e0a0:color);}}
   this.updateBlob(p,t);
   const surface=root.LabPhysics?.surface(level,p.x,p.z,t,world),foot=p.y-(root.LabPhysics?.halfHeight(p.m)??.48*Math.cbrt(Math.max(1,p.m)/100)*.52),groundY=surface?.height??(p.y-4),gap=Math.max(0,foot-groundY),r=.48*Math.cbrt(Math.max(1,p.m)/100);
   this.contact.position.set(p.x,groundY+.02,p.z);this.contact.scale.setScalar(r*(3.1+gap*.5));this.contact.material.opacity=clamp(.56-gap*.07,.08,.56);this.contact.visible=!!surface;
   const predicted=this.predictLanding(world,level);this.landing.visible=!!predicted;
   if(predicted){this.landing.position.set(predicted.x,predicted.y+.033,predicted.z);this.landing.scale.setScalar(1+predicted.seconds*.15);this.landing.material.opacity=.58;}
   const beads=world.beads||[];while(this.beadMeshes.length<Math.min(48,beads.length)){const mesh=new T.Mesh(this.beadGeometry,this.waterBody);mesh.castShadow=!this.low;this.actors.add(mesh);this.beadMeshes.push(mesh);}this.beadMeshes.forEach((mesh,i)=>{const b=beads[i];mesh.visible=!!b&&(b.amount??b.m)>0;if(b){const radius=.48*Math.cbrt(Math.max(.01,b.amount??b.m)/100);mesh.position.set(b.x,b.y,b.z);mesh.scale.set(radius,radius*.65,radius);}});
   const particles=world.particles||[];this.sparkles.count=Math.min(96,particles.length);for(let i=0;i<this.sparkles.count;i++){const a=particles[i];this.dummy.position.set(a.x,a.y,a.z);this.dummy.scale.setScalar(clamp(a.life*3,0,1));this.dummy.updateMatrix();this.sparkles.setMatrixAt(i,this.dummy.matrix);this.sparkles.setColorAt(i,this.color.set(a.color||0xc7fcff));}if(this.sparkles.count){this.sparkles.instanceMatrix.needsUpdate=true;if(this.sparkles.instanceColor)this.sparkles.instanceColor.needsUpdate=true;}
   this.flowTexture.offset.y=-t*.095;this.flowTexture.offset.x=Math.sin(t*.15)*.04;
   const landscape=this.width/this.height>1.2,height=landscape?6.8:7.8,distance=landscape?8.9:10.2,vx=clamp(p.vx||0,-3,3),vz=clamp(p.vz||0,-3,3),baseY=surface?.height??foot,focusY=baseY*.65+p.y*.35;
   this.target.set(p.x+vx*.13,focusY+.3,p.z-(this.options.reducedMotion?1.3:2.3)+Math.min(0,vz)*.3);this.desired.set(p.x+vx*.13,focusY+height+Math.max(0,p.y-baseY)*.15,p.z+distance);
   if(!this.lastCamera||this.options.reducedMotion){this.camera.position.copy(this.desired);this.look.copy(this.target);this.lastCamera=true;}else{const a=1-Math.exp(-Math.min(dt||.016,.05)*5.5);this.camera.position.lerp(this.desired,a);this.look.lerp(this.target,a);}this.camera.lookAt(this.look);this.camera.updateMatrixWorld();
   this.sun.position.set(p.x-8,baseY+14,p.z+5);this.sun.target.position.set(p.x,baseY,p.z-4);this.sun.target.updateMatrixWorld();
   // Fade only crowns intersecting the camera-player corridor, not the entire forest.
   for(const f of this.foliage){
    f.wind.value=t*.8;
    const cx=this.camera.position.x-p.x,cz=this.camera.position.z-p.z,ray2=cx*cx+cz*cz,blend=dt>0?1-Math.exp(-Math.min(dt,.05)*12):1;
    for(let i=0;i<f.trees.length;i++){const tree=f.trees[i],q=((tree.x-p.x)*cx+(tree.z-p.z)*cz)/(ray2||1),along=clamp(q,0,1),lineDistance=Math.hypot(tree.x-p.x-cx*along,tree.z-p.z-cz*along),obstructs=q>-.12&&q<1.12&&lineDistance<2.25,target=obstructs?.06:1;
     for(let k=0;k<3;k++){const n=i*3+k,old=f.fade.getX(n);f.fade.setX(n,old+(target-old)*blend);}
     const trunkBlocked=q>-.05&&q<1.05&&lineDistance<.9,scale=f.trunkFade[i]+((trunkBlocked?.001:1)-f.trunkFade[i])*blend;f.trunkFade[i]=scale;
     for(let k=0;k<12;k++)f.trunks.instanceMatrix.array[i*16+k]=f.trunkBase[i*16+k]*scale;
    }
    f.trunks.instanceMatrix.needsUpdate=true;
    f.fade.needsUpdate=true;
   }
   this.renderer.render(this.scene,this.camera);this.stats.drawCalls=this.renderer.info.render.calls;this.stats.triangles=this.renderer.info.render.triangles;this.stats.frameMs=performance.now()-before;
   if(this.options.quality==='auto'&&!this.low&&dt>0){this.slowFrames=(this.stats.frameMs>28||dt>.04?(this.slowFrames||0)+1:Math.max(0,(this.slowFrames||0)-1));if(this.slowFrames>90){this.autoLow=true;this.applyQuality('auto');}}
  }
  project(object){this.vector.set(object.x,object.y??0,object.z).project(this.camera);const b=this.canvas.getBoundingClientRect();return {x:b.left+(this.vector.x*.5+.5)*b.width,y:b.top+(-this.vector.y*.5+.5)*b.height,visible:this.vector.z>-1&&this.vector.z<1&&Math.abs(this.vector.x)<1&&Math.abs(this.vector.y)<1};}
  cameraBasis(){return {right:{x:1,z:0},forward:{x:0,z:-1}};}
  dispose(){window.removeEventListener('resize',this.onResize);this.resizeObserver?.disconnect();this.disposeStage();for(const o of [this.blobGeometry,this.beadGeometry,this.waterBody,this.faceWhite,this.faceDark,this.sparkGeometry,this.sparkMaterial,this.contact.geometry,this.contact.material,this.contactTexture,this.flowTexture,this.landing.geometry,this.landing.material,this.glint.geometry,this.glint.material])o.dispose();this.face.traverse(o=>o.geometry?.dispose());this.environmentTarget?.dispose();this.renderer.dispose();}
 }
 root.LabRenderer=LabRenderer;
})(globalThis);
