'use strict';
/* Angle-based gravity steering. Units: sample acceleration in m/s², time in ms.
   The neutral is a pose, not a single noisy reading. No learning while playing. */
class TiltControl {
 constructor(){
  this.range=19*Math.PI/180;
  this.neutral=null;
  this.lastSeen=-Infinity;
  this.lastGood=-Infinity;
  this.lastSample=-Infinity;
  this.lastOutput=NaN;
  this.current=[0,0];
  this.want=[0,0];
  this.history=[];
  this.window=[];
  this.active=false;
  this.centerAt=-Infinity;
 }
 setSensitivity(s){
  this.range=({low:26,normal:19,high:14}[s]||19)*Math.PI/180;
 }
 suspend(){
  this.lastSeen=this.lastGood=this.lastSample=-Infinity;
  this.lastOutput=NaN;
  this.current=[0,0];this.want=[0,0];this.active=false;
  this.history=[];this.window=[];this.filtered=null;
 }
 center(t){this.neutral=null;this.centerAt=t;this.suspend();}
 status(t){
  if(t-this.lastSeen>400)return this.neutral?'stale':'waiting';
  if(!this.neutral)return 'calibrating';
  return t-this.lastGood>260?'stale':'tracking';
 }
 static angleDistance(a,b){return Math.atan2(Math.sin(a-b),Math.cos(a-b));}
 sample(x,y,z,t){
  if(![x,y,z,t].every(Number.isFinite)||t<=this.lastSeen)return;
  this.lastSeen=t;
  // A large change in total acceleration is not a tilt. Reject shakes and free fall.
  const g=Math.hypot(x,y,z);
  if(g<7.45||g>12.20)return;
  const dt=t-this.lastSample;
  if(dt>230){
   this.history=[];this.filtered=null;this.current=[0,0];this.want=[0,0];this.active=false;this.lastOutput=NaN;
  }
  this.lastSample=t;
  this.history.push([x/g,y/g,z/g]);
  if(this.history.length>3)this.history.shift();
  if(this.history.length<3)return;
  const med=i=>this.history.map(a=>a[i]).sort((a,b)=>a-b)[1];
  const a=med(0),b=med(1),c=med(2);
  // Avoid the singular pose with the phone on its side during neutral capture.
  if(Math.hypot(b,c)<.28)return;
  const h=Math.atan2(a,Math.hypot(b,c)),v=Math.atan2(b,c);
  if(!this.neutral){
   const w=this.window;w.push({h,v,t});
   while(w.length>1&&t-w[0].t>420)w.shift();
   const first=w[0], dd=TiltControl.angleDistance;
   let loH=0,hiH=0,loV=0,hiV=0,sumH=0,sumV=0;
   for(const k of w){
    const dh=dd(k.h,first.h),dv=dd(k.v,first.v);
    loH=Math.min(loH,dh);hiH=Math.max(hiH,dh);loV=Math.min(loV,dv);hiV=Math.max(hiV,dv);sumH+=dh;sumV+=dv;
   }
   if(w.length>=8&&t-first.t>=330&&hiH-loH<.052&&hiV-loV<.052){
    this.neutral=[first.h+sumH/w.length,first.v+sumV/w.length];
    this.filtered=[0,0];this.lastGood=t;this.window=[];
   }
   return;
  }
  this.lastGood=t;
  const d=[TiltControl.angleDistance(h,this.neutral[0]),TiltControl.angleDistance(v,this.neutral[1])];
  const f=this.filtered||(this.filtered=[0,0]);
  const gain=1-Math.exp(-Math.min(60,Math.max(1,dt))/58);
  for(let i=0;i<2;i++)f[i]+=(d[i]-f[i])*gain;
  const magnitude=Math.hypot(...f);
  if(magnitude<.033)this.active=false;else if(magnitude>.049)this.active=true;
  const force=this.active?Math.pow(Math.max(0,Math.min(1,(magnitude-.033)/(this.range-.033))),1.18):0;
  this.want=force&&magnitude?[f[0]*force/magnitude,f[1]*force/magnitude]:[0,0];
 }
 output(t){
  const dt=Number.isFinite(this.lastOutput)?Math.max(0,Math.min(42,t-this.lastOutput)):0;
  this.lastOutput=t;
  if(this.status(t)!=='tracking'){
   this.current=[0,0];
   if(t-this.lastGood>260){
    this.want=[0,0];this.filtered=null;this.active=false;
   }
   return this.current;
  }
  const d=[this.want[0]-this.current[0],this.want[1]-this.current[1]],length=Math.hypot(...d);
  if(length===0)return this.current;
  const f=Math.min(1,1-Math.exp(-dt/(Math.hypot(...this.want)<.04?33:48)),dt*.0115/length);
  this.current=[this.current[0]+d[0]*f,this.current[1]+d[1]*f];
  if(Math.hypot(...this.current)<.004&&Math.hypot(...this.want)<.004)this.current=[0,0];
  return this.current;
 }
}
if(typeof module!=='undefined')module.exports=TiltControl;
