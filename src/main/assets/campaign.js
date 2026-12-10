'use strict';
// Coordenadas originales de la campaña. Cada línea conecta dos puntos ortogonales.
function circuit(spec){
 const m=Array.from({length:spec.size[1]},()=>Array(spec.size[0]).fill('.'));
 const paint=(x,y)=>{if(!m[y]||m[y][x]===undefined)throw Error('Fuera de mapa');m[y][x]='F';};
 for(const [x0,y0,x1,y1,r] of spec.lanes)
  for(let y=Math.min(y0,y1)-r;y<=Math.max(y0,y1)+r;y++)
   for(let x=Math.min(x0,x1)-r;x<=Math.max(x0,x1)+r;x++)paint(x,y);
 for(const [x,y,rx,ry] of spec.rooms)
  for(let j=y-ry;j<=y+ry;j++)for(let i=x-rx;i<=x+rx;i++)paint(i,j);
 for(const [x,y,t] of spec.tiles){
  if(m[y]?.[x]!=='F')throw Error('Dispositivo fuera de pista');
  m[y][x]=t;
 }
 if(spec.holes)for(const [x,y] of spec.holes)m[y][x]='.';
 return {...spec,m:m.map(row=>row.join('')),count:spec.tiles.filter(c=>c[2]==='B').length};
}
// Altura continua. Las plataformas, las rampas y la gravedad usan el mismo perfil.
function terrainHeight(l,x,y){
 if(!l.ramps)return 0;
 let z=0;
 for(const [axis,from,to,delta] of l.ramps)
  z+=delta*Math.max(0,Math.min(1,((axis==='x'?x:y)-from)/(to-from)));
 return z;
}
const campaign=[
 circuit({
  name:'Azoteas de cobre',need:64,par:60, size:[18,16], theme:0,
  hint:'Cruza las azoteas, carga las balizas y baja por la rampa de cobre.',
  lanes:[[3,13,14,13,0],[14,13,14,9,1],[14,9,3,9,0],[3,9,3,5,1],[3,5,14,5,0],[14,5,14,2,1],[14,2,9,2,0]],
  rooms:[[3,13,1,1],[8,13,1,1],[14,13,1,1],[14,9,1,1],[8,9,1,1],[3,9,1,1],[3,5,1,1],[8,5,1,1],[14,5,1,1],[9,2,1,1]],
  tiles:[[3,13,'S'],[8,13,'K'],[14,11,'B'],[8,9,'K'],[3,7,'B'],[8,5,'K'],[9,2,'C']],
  ramps:[['y',7,13,-1.9],['x',5,10,1.55],['x',11,15,-.95]]
 }),
 circuit({
  name:'Pulmón de la ciudad',need:64,par:72,size:[21,18],theme:1,
  hint:'El viento alterna el empuje. El atajo central es más corto, pero está expuesto.',
  lanes:[[3,15,17,15,0],[17,15,17,10,1],[17,10,3,10,0],[10,15,10,10,0],[3,10,3,5,0],[3,5,17,5,0],[17,5,17,2,1],[17,2,11,2,0]],
  rooms:[[3,15,1,1],[10,15,1,1],[14,15,1,1],[17,15,1,1],[17,10,1,1],[10,10,1,1],[3,10,1,1],[3,5,1,1],[10,5,1,1],[17,5,1,1],[11,2,1,1]],
  tiles:[[3,15,'S'],[10,14,'P'],[10,13,'P'],[10,12,'P'],[14,15,'K'],[10,10,'B'],[3,8,'P'],[3,7,'P'],[10,5,'B'],[17,4,'K'],[11,2,'C']],
  ramps:[['y',5,12,-2.1],['x',5,9,1.4],['x',12,16,-1.2]]
 }),
 circuit({
  name:'Núcleo prisma',need:71,par:94,size:[23,22],theme:2,
  hint:'Dos relés, dos recuperaciones. Guarda masa y frena en las bajadas.',
  lanes:[[3,19,19,19,0],[19,19,19,14,0],[19,14,4,14,0],[4,14,4,9,1],[4,9,18,9,0],[18,9,18,4,0],[18,4,4,4,0],[4,4,4,2,0]],
  rooms:[[3,19,1,1],[8,19,1,1],[15,19,1,1],[19,14,1,1],[11,14,1,1],[4,14,1,1],[4,9,1,1],[10,9,1,1],[14,9,1,1],[18,4,1,1],[10,4,1,1],[4,2,1,1]],
  tiles:[[3,19,'S'],[8,19,'R'],[19,17,'G'],[11,14,'K'],[4,12,'B'],[10,9,'Q'],[18,6,'J'],[10,4,'K'],[7,4,'B'],[4,2,'C'],[13,19,'P'],[12,9,'P'],[18,8,'P']],
  ramps:[['y',14,19,-1.75],['y',4,9,-2.1],['x',5,9,1.35],['x',12,17,-1.1]]
 })
];
