'use strict';
/* One continuous nature adventure. Collision boxes are deliberately irregular in
   plan; visual meshes supply rounded banks, bark and foliage without a tile grid.
   +Y is up, -Z is forward. Platform y is the top surface at its centre. */
(function(root){
 const box=(id,x,z,y,w,d,extra={})=>({id,type:'box',x,z,y,w,d,material:'grass',visual:'earth',...extra});
 const level={
  id:'nature-01',name:'El despertar del manantial',world:1,theme:0,campaign:false,
  need:35,refillCheckpoints:true,fastRecovery:true,par:90,version:'0.9-slice',
  description:'Una sola aventura natural. Remonta el arroyo, salta las grietas de la ribera y cruza un tronco hasta la hoja suspendida.',
  lesson:'Arrastra para rodar libremente. Suelta para frenar. Salta antes del borde y mantén el salto un instante para ganar alcance.',
  start:{x:0,y:.2496,z:2},
  sections:[
   {id:'stream',name:'Arroyo de los primeros pasos',x:0,z:0,description:'La ribera se estrecha y una pendiente conduce al primer salto.'},
   {id:'roots',name:'Raíces sobre el agua',x:0,z:-16,description:'El tronco diagonal exige corregir la dirección sin perder el equilibrio.'},
   {id:'wetland',name:'La hoja que respira',x:7,z:-28,description:'Guarda la memoria del recorrido y enlaza dos saltos sobre una hoja móvil.'},
   {id:'spring',name:'El umbral del manantial',x:7,z:-51,description:'Desciende por roca húmeda y reúne tu masa en el remanso.'}
  ],
  platforms:[
   box('stream-bank',0,0,0,7,10,{visual:'earth',section:'stream'}),
   box('stream-shoulder',-2.5,-3.8,0,2.5,3,{yaw:-.32,visual:'rock',material:'rock'}),
   box('climb',0,-8,.4,3.1,6,{type:'ramp',axis:'z',rise:-.8,visual:'earth',material:'grass',section:'stream'}),
   // Exactly 1.20 units of unsupported space: -11.00 to -12.20.
   box('first-landing',0,-15.2,.8,4.2,6,{visual:'rock',material:'rock',section:'roots'}),
   // A real oblique crossing: its width is not an axis-aligned corridor.
   box('fallen-log',3.5,-21.7,.8,1.65,11.9,{yaw:Math.atan2(7,-8.6),visual:'log',material:'wood',section:'roots'}),
   box('root-rest',7,-28,.8,4.8,5,{visual:'earth',material:'grass',section:'wetland'}),
   // A vertical leaf lift changes the landing height but never hides the gaps.
   // Gap 2: 1.60 (-30.50..-32.10). Gap 3: 1.80 (-36.10..-37.90).
   box('breathing-leaf',7,-34.1,.8,3.2,4,{type:'lift',amp:.18,period:4.8,phase:.25,visual:'leaf',material:'wet',section:'wetland'}),
   box('far-root',7,-40.4,.8,4.4,5,{visual:'rock',material:'rock',section:'spring'}),
   box('waterfall-descent',7,-46.5,-.1,2.6,8,{type:'ramp',axis:'z',rise:1.8,visual:'rock',material:'wet',section:'spring'}),
   box('spring-pool',7,-54.3,-1,6.2,8,{visual:'water',material:'current',flowX:.28,flowZ:.1,flowPeriod:6,section:'spring'}),
   // A short optional side branch. It offers exploration, never a gap bypass.
   box('root-spur',-2.55,-15.7,.8,1.45,3.4,{yaw:Math.PI/2,visual:'log',material:'wood'}),
   box('moss-secret',-5,-15.7,.8,2.5,2.8,{yaw:.18,visual:'earth',material:'grass'})
  ],
  objects:[
   {id:'memory-root',type:'checkpoint',x:7,z:-28,y:.8,section:'wetland'},
   {id:'dewdrop',type:'capsule',x:7,z:-40.3,y:.8,amount:18,section:'spring'},
   {id:'hidden-seed',type:'explore',x:-5,z:-15.7,y:.8},
   {id:'spring-goal',type:'goal',x:7,z:-56.5,y:-1,temporary:true}
  ],
  obstacles:[],
  // Persistent automation route: no teleportation or mass overrides. jump:true
  // starts once when leaving the preceding waypoint, toward this landing point.
  // hold is seconds for which command.jump remains pressed (no repeated jumps).
  route:[
   {x:0,z:2},{x:0,z:-3.5},{x:0,z:-8.5},{x:0,z:-10.35},
   {x:0,z:-13.1,jump:true,hold:.2},{x:0,z:-16.6},
   {x:2,z:-19.85},{x:4.4,z:-22.8},{x:7,z:-26.8},
   {x:7,z:-28,interact:true},{x:7,z:-29.85},
   {x:7,z:-33,jump:true,hold:.2},{x:7,z:-35.45},
   {x:7,z:-38.8,jump:true,hold:.2},{x:7,z:-40.3,interact:true},
   {x:7,z:-44},{x:7,z:-49.7},{x:7,z:-53},{x:7,z:-56.5,interact:true}
  ],
  gaps:[
   {id:'riven-bank',from:{x:0,z:-11,y:.8},to:{x:0,z:-12.2,y:.8},width:1.2},
   {id:'leaf-entry',from:{x:7,z:-30.5,y:.8},to:{x:7,z:-32.1,y:.8},width:1.6},
   {id:'leaf-exit',from:{x:7,z:-36.1,y:.8},to:{x:7,z:-37.9,y:.8},width:1.8}
  ]
 };
// Full adventure extension: the approved nineteen-waypoint stream remains intact.
// Every region below has an authored trajectory and a different physical problem.
level.version='0.9';level.par=900;level.name='Numa · El corazón del manantial';
level.description='Una sola aventura por el arroyo, las raíces, el bosque, sus copas, una cueva de dos alturas y las cornisas de una cascada.';
level.lesson='Conserva impulso antes de saltar. Explora desvíos naturales y guarda tu agua en cada manantial.';
level.objects=level.objects.filter(o=>o.id!=='spring-goal');
level.sections=level.sections.slice(0,1);
let cursor={x:7,z:-56.5,y:-1},heading={x:0,z:-1},incomingSlope=0,serial=0,activeSection='stream';
const fullRoute=level.route;level.branchRoutes=[{id:'hidden-seed',fromIndex:5,waypoints:[{x:0,z:-15.7},{x:-5,z:-15.7,interact:true},{x:0,z:-15.7},{x:0,z:-16.6}],expectCollected:['hidden-seed']}];
const nextId=prefix=>prefix+'-'+(++serial);
function walk(dx,dz,dy=0,options={}){
 const length=Math.hypot(dx,dz),end={x:cursor.x+dx,z:cursor.z+dz,y:cursor.y+dy};
 if(length<.01)throw Error('Nature path needs length');
 const d=length+.16,yaw=Math.atan2(dx,dz),material=options.material||'grass',visual=options.visual||(material==='wood'?'log':material==='wet'?'rock':material==='current'?'water':'earth');
 level.platforms.push(box(nextId('trail'),(cursor.x+end.x)/2,(cursor.z+end.z)/2,(cursor.y+end.y)/2,options.width||2.7,d,{type:Math.abs(dy)>.001?'ramp':'box',axis:'z',rise:dy*d/length,yaw,visual,material,section:activeSection,...options}));
 heading={x:dx/length,z:dz/length};incomingSlope=dy/length;cursor=end;fullRoute.push({x:end.x,z:end.z});return end;
}
function rest(id,description){
 level.platforms.push(box(nextId('rest'),cursor.x,cursor.z,cursor.y,4.4,4.1,{visual:'earth',material:'grass',section:activeSection}));
 level.objects.push({id,type:'checkpoint',x:cursor.x,z:cursor.z,y:cursor.y,section:activeSection,description});
 fullRoute[fullRoute.length-1].interact=true;
}
function leap(gap,rise=0,options={}){
 const w=options.width||3.0,depth=options.depth||1.6,landingBack=depth/2;
 const distance=gap+.6+landingBack,x=cursor.x+heading.x*distance,z=cursor.z+heading.z*distance,y=cursor.y+rise,yaw=Math.atan2(heading.x,heading.z),id=nextId('jump');
 level.platforms.push(box(id+'-launch',cursor.x,cursor.z,cursor.y,Math.max(2.5,w),1.2,{yaw,type:Math.abs(incomingSlope)>.001?'ramp':'box',axis:'z',rise:incomingSlope*1.2,visual:options.launchVisual||'rock',material:options.launchMaterial||'rock',section:activeSection}));
 level.platforms.push(box(id+'-landing',x,z,y,w,depth,{yaw,visual:options.visual||'earth',material:options.material||'grass',section:activeSection,...options}));
 level.gaps.push({id,from:{x:cursor.x+heading.x*.6,z:cursor.z+heading.z*.6,y:cursor.y},to:{x:x-heading.x*landingBack,z:z-heading.z*landingBack,y},width:gap,rise,section:activeSection});
 cursor={x,z,y};incomingSlope=0;fullRoute.push({x,z,jump:true,hold:options.hold||.2});return cursor;
}
function begin(id,name,description){
 activeSection=id;walk(heading.x*3.5,heading.z*3.5,0,{width:3.4,visual:'earth',material:'grass'});level.sections.push({id,name,x:cursor.x,z:cursor.z,y:cursor.y,description});rest('memory-'+id,description);
}
function beat(dx,dz,dy,gap,rise=0,options={}){const approach=options.visual==='leaf'?{...options,visual:'log',material:'wood',amp:0}:options;if(options.visual==='leaf')delete approach.type;walk(dx,dz,dy,approach);leap(gap,rise,options);}
function branch(id,dx,dz,rise=0,options={}){
 const a={...cursor},length=Math.hypot(dx,dz),x=a.x+dx,z=a.z+dz,y=a.y+rise,yaw=Math.atan2(dx,dz),platformId='branch-'+id;
 level.platforms.push(box(platformId+'-path',a.x+dx/2,a.z+dz/2,(a.y+y)/2,options.width||1.8,length+.1,{type:rise?'ramp':'box',axis:'z',rise:rise*(length+.1)/length,yaw,visual:'log',material:'wood',section:activeSection,overhang:true,h:.42}),box(platformId,x,z,y,3.2,3.1,{type:rise?'ramp':'box',axis:'z',rise:rise*3.1/length,yaw,visual:'earth',material:'grass',section:activeSection}));
 level.objects.push({id:'seed-'+id,type:'explore',x,z,y,section:activeSection});
 level.branchRoutes.push({id,fromIndex:fullRoute.length-1,waypoints:[{x,z,interact:true},{x:a.x,z:a.z}],expectCollected:['seed-'+id]});return {x,z,y,platformId};
}
// 2. Root weave: low ceilings, changing log axes and rising root terraces.
begin('roots','El tejido de raíces','Pasa bajo la raíz, encuentra el eje del tronco y gana altura salto a salto.');
walk(-5,-12,0,{visual:'log',material:'wood',width:2.3});
level.platforms.push(box('root-low-ceiling',cursor.x,cursor.z+5,cursor.y+2.05,7,2.8,{yaw:.36,visual:'log',material:'wood',overhang:true,h:.48,section:'roots'}));
leap(1.35,.35,{visual:'rock',material:'rock'});
beat(5,-13,.45,1.1,.5,{visual:'log',material:'wood',width:2.1});
branch('fern-lookout',-5,1,.3);
beat(-10,-12,.5,1.6,0,{visual:'earth',material:'grass',width:2.5});
beat(-5,-12,.45,1.2,.55,{visual:'log',material:'wood',width:1.8});
beat(-8,-12,.4,1.45,0,{visual:'rock',material:'rock',width:2.7});
// Free relay opens an optional short return bridge, never bypassing a region.
const rootRelay=branch('root-return',4,-1.5,.1);level.branchRoutes.find(b=>b.id==='root-return').expectActivated=['relay-root-return'];
level.objects.push({id:'relay-root-return',type:'relay',x:rootRelay.x,z:rootRelay.z,y:rootRelay.y,cost:0,section:'roots'});
level.platforms.push(box('root-return-bridge',cursor.x+1.6,cursor.z+3,cursor.y,1.5,6,{yaw:-.45,visual:'log',material:'wood',relay:'relay-root-return',overhang:true,h:.35,section:'roots'}));
// 3. Creek crossing: water pushes sideways; banks receive at different angles.
begin('current','El cauce impaciente','Lee la corriente y cambia de orilla conservando una línea limpia de despegue.');
beat(10,-9,-.2,1.3,0,{visual:'water',material:'current',flowX:1.2,flowZ:.15,flowPeriod:7,width:3.1});
beat(-4,-10,-.2,1.6,-.2,{visual:'rock',material:'wet',width:2.5});
beat(12,-10,-.1,1.45,.2,{visual:'water',material:'current',flowX:-1.4,flowZ:.15,flowPeriod:6,width:3.2});
branch('river-stone',4,1,0,{width:1.6});
beat(-8,-10,-.35,1.8,-.2,{visual:'rock',material:'rock',width:3.0});
beat(10,-10,-.25,1.15,.3,{visual:'water',material:'current',flowX:1.0,flowZ:-.1,flowPeriod:8,width:3.3});
beat(8,-11,-.2,1.55,-.2,{visual:'earth',material:'grass',width:2.5});
// 4. Canopy ascent: no lift teleports upward; every elevation is traversed.
begin('ascent','Escalera del bosque','Sube por raíces anchas, alinea el salto y recoge el impulso en cada terraza.');
beat(-10,-10,.8,1.05,.45,{visual:'log',material:'wood',width:2.2});
beat(6,-11,.9,1.2,.35,{visual:'earth',material:'grass',width:2.6});
beat(-10,-10,.85,1.0,.5,{visual:'rock',material:'rock',width:2.3});
branch('canopy-nest',-4,0,.4);
beat(5,-11,.8,1.35,.25,{visual:'log',material:'wood',width:1.85});
beat(-8,-10,.9,1.1,.4,{visual:'earth',material:'grass',width:2.5});
beat(-6,-10,.8,1.2,.3,{visual:'rock',material:'rock',width:2.5});
// 5. Crown crossing: broad leaves breathe around a changing diagonal route.
begin('canopy','Las copas que respiran','Las hojas se elevan suavemente; aterriza en el centro antes de buscar el siguiente tronco.');
beat(14,-10,0,1.45,0,{visual:'log',material:'wood',width:2.2});
walk(heading.x*1.8,heading.z*1.8,0,{visual:'log',material:'wood',width:2});
beat(-8,-12,-.15,1.3,0,{visual:'leaf',material:'wet',type:'lift',amp:.10,period:5.7,phase:.1,width:3.7});
beat(12,-10,0,1.65,-.15,{visual:'log',material:'wood',width:2.0});
branch('orchid-view',4,1,0,{width:1.7});
beat(-4,-12,-.15,1.25,.2,{visual:'leaf',material:'wet',type:'lift',amp:.10,period:4.9,phase:.45,width:3.6});
beat(12,-10,-.25,1.6,0,{visual:'earth',material:'grass',width:2.2});
beat(12,-12,-.2,1.4,-.15,{visual:'log',material:'wood',width:2.1});
// 6. Real over/under cave: the same x/z has two floors, with a physical side ramp.
begin('cave','Dos caminos de piedra','El techo es sólido: sigue el paso bajo o descubre la pasarela superior.');
const caveEntry={...cursor};
walk(-10,-14,-.6,{visual:'rock',material:'rock',width:3.0});
const caveLowStart={...cursor},caveLowStartIndex=fullRoute.length-1;
walk(0,-14,-.4,{visual:'rock',material:'wet',width:3.3});
level.platforms.push(box('cave-upper-crossing',cursor.x,cursor.z+6,cursor.y+2.4,9,10,{visual:'rock',material:'rock',overhang:true,h:.6,section:'cave'}));
// The upper path is reached from a side ramp, not by popping through the ceiling.
const topY=cursor.y+2.4;
level.platforms.push(box('cave-side-ascent',caveLowStart.x+5,caveLowStart.z-1,(caveLowStart.y+topY)/2,2.2,11,{type:'ramp',axis:'z',rise:-(topY-caveLowStart.y)*11/10,yaw:.0,visual:'rock',material:'rock',overhang:true,h:.5,section:'cave'}),box('cave-side-link',caveLowStart.x+2.4,caveLowStart.z+4,caveLowStart.y,6,2.6,{visual:'rock',material:'rock',section:'cave'}),box('cave-upper-link',cursor.x+3.4,cursor.z+3.2,topY,3.2,3,{visual:'rock',material:'rock',overhang:true,h:.6,section:'cave'}));
level.objects.push({id:'seed-cave-upper',type:'explore',x:cursor.x+1.5,z:cursor.z+5,y:topY,platform:'cave-upper-crossing',section:'cave'},{id:'relay-cave-return',type:'relay',x:cursor.x+1.8,z:cursor.z+4,y:topY,cost:0,platform:'cave-upper-crossing',section:'cave'});
level.platforms.push(box('cave-unlocked-shortcut',cursor.x-3,cursor.z+2,topY,1.8,7,{yaw:-.4,visual:'log',material:'wood',relay:'relay-cave-return',overhang:true,h:.4,section:'cave'}));
level.branchRoutes.push({id:'cave-upper',fromIndex:caveLowStartIndex,waypoints:[{x:caveLowStart.x+2.4,z:caveLowStart.z+4},{x:caveLowStart.x+5,z:caveLowStart.z+4},{x:caveLowStart.x+5,z:caveLowStart.z-6},{x:caveLowStart.x+3.5,z:caveLowStart.z-6},{x:cursor.x+1.5,z:cursor.z+5,interact:true},{x:cursor.x+1.8,z:cursor.z+4,interact:true},{x:caveLowStart.x+3.5,z:caveLowStart.z-6},{x:caveLowStart.x+5,z:caveLowStart.z-6},{x:caveLowStart.x+5,z:caveLowStart.z+4},{x:caveLowStart.x+2.4,z:caveLowStart.z+4},{x:caveLowStart.x,z:caveLowStart.z}],expectCollected:['seed-cave-upper'],expectActivated:['relay-cave-return']});
rest('memory-cave-inside','Bajo piedra firme, guarda tu agua antes de salir a la cascada.');
beat(-12,-14,-.7,1.3,-.3,{visual:'rock',material:'rock',width:2.7});
beat(6,-14,-.65,1.55,-.25,{visual:'rock',material:'wet',width:2.8});
beat(-10,-14,-.65,1.2,-.35,{visual:'earth',material:'grass',width:2.6});
beat(0,-10,-.5,1.4,-.25,{visual:'rock',material:'rock',width:2.7});
// 7. Waterfall descent: wide receptions and braking, not a blind free fall.
begin('falls','La caída del agua','La roca mojada conserva el impulso. Baja de cornisa en cornisa sin lanzarte al vacío.');
beat(10,-12,-.9,1.3,-.6,{visual:'rock',material:'wet',width:2.9});
beat(-6,-12,-.85,1.55,-.45,{visual:'water',material:'current',flowX:.35,flowZ:.35,flowPeriod:7,width:3.0});
beat(10,-12,-.9,1.25,-.65,{visual:'rock',material:'wet',width:2.8});
branch('rainbow-ledge',4,1,0,{width:1.7});
beat(-8,-12,-.85,1.7,-.35,{visual:'rock',material:'rock',width:2.9});
beat(8,-12,-.85,1.35,-.65,{visual:'water',material:'current',flowX:-.25,flowZ:.4,flowPeriod:6,width:3.2});
// 8. Climbing the spray: alternating ledges, logs and short high receptions.
begin('ledges','Cornisas del retorno','La salida está arriba: aprovecha la carrera corta y apunta a una recepción seca.');
beat(-10,-10,.8,1.0,.45,{visual:'rock',material:'rock',width:2.5});
beat(8,-12,.7,1.25,.4,{visual:'log',material:'wood',width:1.9});
beat(-10,-10,.9,1.1,.35,{visual:'rock',material:'wet',width:2.6});
beat(8,-12,.8,1.2,.3,{visual:'earth',material:'grass',width:2.5});
branch('spray-garden',4,0,.2,{width:1.6});
beat(-10,-12,.8,1.0,.5,{visual:'log',material:'wood',width:1.85});
beat(-8,-12,.75,1.25,.25,{visual:'rock',material:'rock',width:2.7});
// 9. Spring finale: combine familiar decisions, then a quiet final basin.
begin('heart','El corazón del manantial','Une lo aprendido: tronco, hoja, salto oblicuo y una última llegada serena.');
beat(8,-10,.25,1.5,0,{visual:'log',material:'wood',width:2.0});
beat(-6,-12,.2,1.25,.2,{visual:'leaf',material:'wet',type:'lift',amp:.10,period:5.5,phase:.2,width:3.7});
beat(8,-12,.25,1.65,-.15,{visual:'rock',material:'rock',width:2.6});
beat(-4,-10,.2,1.1,.4,{visual:'log',material:'wood',width:1.9});
beat(6,-12,.3,1.55,0,{visual:'earth',material:'grass',width:3.0});
walk(0,-7,-.15,{visual:'earth',material:'grass',width:4.0});
level.platforms.push(box('heart-basin',cursor.x,cursor.z,cursor.y,7,6,{visual:'water',material:'wet',section:'heart'}));
level.objects.push({id:'heart-goal',type:'goal',x:cursor.x,z:cursor.z,y:cursor.y,section:'heart'});fullRoute[fullRoute.length-1].interact=true;
level.design={regions:9,jumps:46,initialHumanMinutes:[15,25],humanTimeMeasured:false,optimalRouteTargetMinutes:[5,8],singleAdventure:true};
level.routeDistance=fullRoute.reduce((sum,p,i)=>i?sum+Math.hypot(p.x-fullRoute[i-1].x,p.z-fullRoute[i-1].z):0,0);

 // Resting saves progress; missing a rest point must never force a long return
 // journey after the player has already reached the spring legitimately.
 for(const object of level.objects)if(object.type==='checkpoint')object.required=false;
 root.LabLevels=[level];
})(typeof window!=='undefined'?window:globalThis);
