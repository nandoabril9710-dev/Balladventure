'use strict';
/* Hand-authored routes, continuous 3D surfaces. No tile grid. Top heights are shared
   by the renderer and physics. Every experiment has a tested main path. */
(function(root){
 const levels=[];
 const platform=(id,x,z,y,w,d,extra={})=>({id,type:'box',x,z,y,w,d,...extra});
 function routeLevel(id,name,world,points,options={}){
  const platforms=[],objects=[],route=[];
  const width=options.width||(world===3?2.8:world===2?3.1:3.6);
  points.forEach((a,i)=>{
   const [x,z,y=0]=a,r=a[3]||width*.75;
   platforms.push({id:'hub'+i,type:'disc',x,z,y,r,material:options.hubMaterials?.[i]||'ceramic'});
   route.push({x,z});
   if(i){const b=points[i-1],dx=x-b[0],dz=z-b[1],dy=y-(b[2]||0),length=Math.hypot(dx,dz);
    const dynamic=['lift','tilt'].includes(options.paths?.[i]?.type),from=dynamic?0:(b[3]||width*.75)*.65,to=dynamic?0:r*.65;
    const span=Math.max(1.5,length-from-to),d=span+.30,cx=b[0]+dx/length*(from+span/2),cz=b[1]+dz/length*(from+span/2);
    platforms.push(platform('path'+i,cx,cz,(y+(b[2]||0))/2,width,d,{type:dy?'ramp':'box',axis:'z',rise:dy*d/span,yaw:Math.atan2(dx,dz),material:options.materials?.[i]||'ceramic',...options.paths?.[i]}));
   }
  });
  const goal=points[points.length-1];objects.push({id:'goal',type:'goal',x:goal[0],z:goal[1],y:goal[2]||0});route[route.length-1].interact=true;
  const level={id,name,world,campaign:world>0,theme:world?world-1:0,need:options.need||60,par:options.par||90,description:options.description||'',lesson:options.lesson||'Busca las balizas y conserva tu masa.',start:{x:points[0][0],y:(points[0][2]||0)+.2496,z:points[0][1]},platforms,objects,obstacles:[],route,...options};
  delete level.paths;delete level.materials;delete level.hubMaterials;levels.push(level);return level;
 }
 function checkpoint(l,i,id='checkpoint'){const p=l.route[i],s=l.platforms.find(x=>x.id==='hub'+i);l.objects.push({id,type:'checkpoint',x:p.x,z:p.z,y:s.y});p.interact=true;}
 function pickup(l,i){const p=l.route[i],hub=l.platforms.find(q=>q.id==='hub'+i);l.objects.push({id:'capsule'+i,type:'capsule',x:p.x+.8,z:p.z+.5,y:hub.y});p.interact=true;}
 function secret(l,i,dx,dz){const p=l.route[i],hub=l.platforms.find(s=>s.id==='hub'+i),x=p.x+dx,z=p.z+dz;const n=Math.hypot(dx,dz);l.platforms.push(platform('secret-path'+i,p.x+dx/2,p.z+dz/2,hub.y,2,n+.2,{yaw:Math.atan2(dx,dz),material:'gel'}),{id:'secret-hub'+i,type:'disc',x,z,y:hub.y,r:1.5});l.objects.push({id:'secret'+i,type:'explore',x,z,y:hub.y});}
 function relay(l,i,pathIndex,cost=25){const p=l.route[i];l.objects.push({id:'relay'+i,type:'relay',x:p.x,z:p.z,y:l.platforms.find(q=>q.id==='hub'+i).y,cost});p.interact=true;l.platforms.find(q=>q.id==='path'+pathIndex).relay='relay'+i;}
 // Vertical slice verified before building the rest of the campaign.
 let l=routeLevel('tutorial-01','Primer contacto',0,[[0,1,0,3.6],[0,-5,-.4,2.6],[0,-11,-1.2,3.2],[0,-16,-1.2,2],[0,-22,-1.2,3.6]],{need:55,par:75,description:'Inclina una gota viva, controla una bajada y cruza la mesa móvil.',lesson:'Apoya y arrastra. Mantén Freno para bajar con precisión.',paths:{3:{type:'lift',rise:0,amp:.23,period:5}}});checkpoint(l,2);
 l=routeLevel('tutorial-02','Cambiar de tacto',0,[[0,0,0,3.5],[0,-7,0,2.8],[4,-13,0,3],[0,-20,-.7,3.2]],{par:80,materials:{1:'ice',2:'gel'},description:'El hielo conserva el impulso; el gel permite girar con calma.',lesson:'Frena antes del hielo. En el gel, busca una trayectoria limpia.'});checkpoint(l,2);secret(l,1,-4,0);
 l=routeLevel('tutorial-03','El precio del puente',0,[[0,0,0,3.5],[0,-7,0,3],[0,-14,0,3],[0,-21,0,3.5]],{need:70,par:85,description:'Entrega masa al relé para construir un puente. Recupera una cápsula al otro lado.',lesson:'Activa el relé violeta: −25%. La cápsula verde repone +24%.'});relay(l,1,2);pickup(l,2);checkpoint(l,2);
 l=routeLevel('tutorial-04','Ritmo y memoria',0,[[0,0,0,3.5],[0,-8,0,4.4],[4,-16,-.5,3.8],[0,-24,-.5,3.5]],{par:95,description:'Observa la barra giratoria y guarda una baliza antes del tramo final.',lesson:'El centro de un mecanismo no siempre es el camino más seguro.'});l.obstacles.push({id:'rotor',type:'spinner',x:-2.3,z:-8,y:0,length:3.1,speed:.65});checkpoint(l,2);
 // WORLD 1 — Gardens: readable balance, trajectories and alternate paths.
 l=routeLevel('garden-01','Pétalos en equilibrio',1,[[0,0,0,4],[0,-8,.6,3.5],[5,-15,.6,3.4],[5,-23,-.3,3.4],[0,-30,-.3,4]],{par:110,description:'Plataformas como pétalos enlazan dos alturas. Explora el balcón lateral.',lesson:'Las curvas amplias permiten conservar el impulso.'});checkpoint(l,2);secret(l,1,-4.5,0);
 l=routeLevel('garden-02','La mesa que escucha',1,[[0,0,0,3.6],[0,-8,0,3.5],[0,-16,0,3],[5,-24,0,3.7],[0,-31,-.8,4]],{par:120,paths:{2:{type:'tilt',w:4.4}},description:'Tu peso inclina el balancín. Corrige con suavidad y cruza por su centro.',lesson:'El peso inclina la plataforma. Los cambios pequeños son más estables.'});checkpoint(l,1);checkpoint(l,3,'checkpoint2');secret(l,3,4,0);
 l=routeLevel('garden-03','Danza de los brazos',1,[[0,0,0,3.6],[0,-8,0,4.8],[-5,-17,.4,4.3],[0,-26,.4,4.5],[0,-34,-.4,3.6]],{par:130,description:'Dos barras giran a distinto ritmo. Tienes espacio para rodearlas.',lesson:'Observa el ritmo. Las islas amplias permiten esquivar.'});l.obstacles.push({id:'spin1',type:'spinner',x:2,z:-8,y:0,length:4,speed:.7},{id:'spin2',type:'spinner',x:-7,z:-17,y:.4,length:3.5,speed:-.85});checkpoint(l,3);pickup(l,2);secret(l,1,-5,0);
 l=routeLevel('garden-04','El jardín suspendido',1,[[0,0,0,3.6],[0,-8,.5,3.5],[6,-16,.5,3.7],[6,-24,.5,3.5],[0,-32,0,3.8],[0,-40,0,4]],{par:145,paths:{3:{type:'tilt',w:3.8}},description:'Combina desniveles, un balancín y un puente construido con tu masa.',lesson:'Guarda la baliza antes de pagar el puente.'});checkpoint(l,2);relay(l,3,4,20);pickup(l,4);secret(l,1,-4.5,0);
 // WORLD 2 — Tide factory: inertia, reversible flows and timed doors.
 l=routeLevel('tide-01','La corriente cambia',2,[[0,0,0,3.6],[0,-8,0,3.3],[0,-16,0,3.3],[5,-24,-.7,3.8],[0,-32,-.7,4]],{par:120,paths:{2:{material:'current',flowX:3.4,flowZ:0,flowPeriod:5,w:4.2}},description:'Una corriente lateral cambia de sentido. Cruza o espera la fase favorable.',lesson:'La corriente alterna: frena para observar y corrige al pasar.'});checkpoint(l,1);checkpoint(l,3,'checkpoint2');secret(l,2,-4.5,0);
 l=routeLevel('tide-02','Freno de cristal',2,[[0,0,0,3.8],[0,-9,-.6,3.7],[6,-16,-.6,3.6],[6,-24,-.6,3.4],[0,-32,-1,4]],{par:125,materials:{1:'ice',3:'gel'},description:'Una bajada de hielo desemboca en una curva de gel.',lesson:'Planifica la frenada antes de entrar al hielo.'});checkpoint(l,2);pickup(l,3);secret(l,2,4.5,0);
 l=routeLevel('tide-03','Las puertas respiran',2,[[0,0,0,3.8],[0,-8,0,3.8],[0,-16,0,3.7],[-5,-24,.6,3.8],[0,-32,.6,4]],{par:145,description:'Compuertas con ciclos distintos. Las islas previas son lugares seguros para esperar.',lesson:'Una compuerta cerrada bloquea, no destruye. Espera su apertura.'});l.obstacles.push({id:'gate1',type:'gate',x:0,z:-11.4,y:0,length:4.7,period:5,phase:.1},{id:'gate2',type:'gate',x:-2.5,z:-20,y:.3,length:4.5,period:6,phase:.5,yaw:.56});checkpoint(l,1);checkpoint(l,3,'checkpoint2');secret(l,2,4.4,0);
 l=routeLevel('tide-04','Turno de mareas',2,[[0,0,0,3.8],[0,-8,0,3.8],[5,-16,0,3.7],[5,-24,0,3.6],[0,-32,0,3.8],[0,-40,-.6,4]],{par:160,paths:{2:{material:'current',flowX:2.2,flowZ:1,flowPeriod:4,w:4.2},4:{material:'ice'}},description:'Combina corrientes, una puerta y un atajo opcional que exige precisión.',lesson:'La ruta exterior es más larga; el puente interior exige frenar.'});l.obstacles.push({id:'gate',type:'gate',x:5,z:-20,y:0,length:4.5,period:5.5});checkpoint(l,1);checkpoint(l,3,'checkpoint2');secret(l,4,-4.5,0);
 // A narrow alternate crossing skips the outer arc but never bypasses checkpoints.
 l.platforms.push(platform('shortcut',2.5,-28,0,1.65,10,{yaw:-.56,material:'gel'}));
 // WORLD 3 — Prism observatory: lifts, machinery, deliberate combinations.
 l=routeLevel('prism-01','Mesas flotantes',3,[[0,0,0,4],[0,-8,0,3.3],[0,-16,0,3.3],[5,-24,.8,3.6],[0,-32,.8,4]],{par:140,paths:{2:{type:'lift',amp:.34,period:5,w:3.8}},description:'Una mesa asciende y desciende mientras la gota viaja sobre ella.',lesson:'Entra cerca de la altura de la isla. Mantén el centro de la mesa.'});checkpoint(l,1);checkpoint(l,3,'checkpoint2');secret(l,2,-4.5,0);
 l=routeLevel('prism-02','Contrapesos de luz',3,[[0,0,0,4],[0,-8,.6,3.6],[-5,-16,.6,3.7],[-5,-24,.6,3.6],[0,-32,0,4]],{par:150,paths:{2:{type:'tilt',w:4.2}},description:'Un balancín conduce a un puente de masa. Recupera lo entregado con una cápsula.',lesson:'Equilibra primero, activa después. La baliza conserva tus mecanismos.'});checkpoint(l,1);relay(l,2,3,25);pickup(l,3);checkpoint(l,3,'checkpoint2');secret(l,2,-4,0);
 l=routeLevel('prism-03','Órbitas cruzadas',3,[[0,0,0,4],[0,-9,0,4.8],[6,-18,.6,4.8],[0,-27,.6,4.8],[0,-36,0,4]],{par:165,materials:{2:'gel',4:'ice'},description:'Rotores, gel y hielo exigen cambiar de ritmo sin perder la trayectoria.',lesson:'No luches contra cada impulso: busca huecos y zonas de descanso.'});l.obstacles.push({id:'rotor1',type:'spinner',x:2.2,z:-9,y:0,length:4.2,speed:1.05},{id:'rotor2',type:'spinner',x:8.2,z:-18,y:.6,length:4.2,speed:-.9},{id:'bumper',type:'bumper',x:-2,z:-27,y:.6,radius:.65});checkpoint(l,2);pickup(l,3);secret(l,1,-5,0);
 l=routeLevel('prism-04','La máquina imposible',3,[[0,0,0,4],[0,-8,.6,3.7],[5,-16,.6,3.8],[5,-24,.6,3.7],[0,-32,.6,3.8],[0,-40,0,3.8],[-5,-48,0,3.8],[0,-56,0,4.5]],{need:65,par:210,paths:{2:{type:'tilt',w:4.3},4:{material:'current',flowX:2.6,flowPeriod:5,w:4.3},6:{type:'lift',amp:.32,period:5,w:3.7}},description:'La prueba final reúne equilibrio, sacrificio, corrientes y mecanismos temporizados.',lesson:'Divide la ruta en etapas. Cada baliza guarda tu masa y los relés.'});checkpoint(l,1);relay(l,2,3,25);pickup(l,3);checkpoint(l,3,'checkpoint2');l.obstacles.push({id:'lastgate',type:'gate',x:0,z:-36,y:.3,length:4.3,period:5.5});checkpoint(l,5,'checkpoint3');secret(l,4,-5,0);
 root.LabLevels=levels;
})(typeof window!=='undefined'?window:globalThis);
