'use strict';
(function(root){
 class LabControls {
 constructor(main,brake,callbacks){
  this.main=main;this.button=brake;this.callbacks=callbacks;this.keys=new Set();this.pointer=null;this.brakeId=null;this.brake=false;this.sensitivity=1;this.guide=null;this.tilt=new TiltControl();this.mode='touch';this.joy=document.getElementById('joystick');this.thumb=this.joy.querySelector('i');
  main.addEventListener('pointerdown',e=>{
   if(e.button!==0||this.pointer||e.target.closest('button,#modal,select,input')||!callbacks.enabled())return;
   e.preventDefault();this.pointer={id:e.pointerId,sx:e.clientX,sy:e.clientY,x:e.clientX,y:e.clientY};main.setPointerCapture(e.pointerId);this.updateGuide();
  });
  main.addEventListener('pointermove',e=>{if(e.pointerId!==this.pointer?.id)return;this.pointer.x=e.clientX;this.pointer.y=e.clientY;this.updateGuide();});
  const end=e=>{if(e.pointerId===this.pointer?.id){this.pointer=null;this.guide=null;this.joy.hidden=true;}};
  for(const type of ['pointerup','pointercancel','lostpointercapture'])main.addEventListener(type,end);
  brake.addEventListener('pointerdown',e=>{if(!callbacks.enabled()||this.brakeId!==null)return;e.preventDefault();this.brakeId=e.pointerId;this.setBrake(true);brake.setPointerCapture(e.pointerId);});
  const release=e=>{if(e.pointerId===this.brakeId){this.brakeId=null;this.setBrake(false);}};
  for(const type of ['pointerup','pointercancel','lostpointercapture'])brake.addEventListener(type,release);
  brake.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();this.setBrake(true);}});brake.addEventListener('keyup',()=>this.setBrake(false));brake.addEventListener('blur',()=>this.setBrake(false));
  window.addEventListener('keydown',e=>{
   const k=e.key.toLowerCase();if(['arrowup','arrowdown','arrowleft','arrowright','w','a','s','d',' ','shift','escape','e','r'].includes(k))e.preventDefault();
   if(k==='escape'&&!e.repeat){callbacks.pause();return;}if(!callbacks.enabled())return;
   this.keys.add(k);if(k==='e'&&!e.repeat)callbacks.interact();if(k==='r'&&!e.repeat)callbacks.restart();
  });
  window.addEventListener('keyup',e=>this.keys.delete(e.key.toLowerCase()));window.addEventListener('blur',()=>{this.clear();callbacks.pause(true);});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){this.clear();this.tilt.suspend();callbacks.pause(true);}});
  window.vectorMotion=(x,y,z,rot)=>{if(this.mode==='tilt'){
   if(this.lastRotation!==undefined&&rot!==this.lastRotation)this.tilt.center(performance.now());
   this.lastRotation=rot;this.tilt.sample(x,y,z,performance.now());
  }};
  if(!window.VectorAndroid)window.addEventListener('devicemotion',e=>{const a=e.accelerationIncludingGravity;if(a&&this.mode==='tilt'){
   const angle=((screen.orientation?.angle||0)%360+360)%360;let x=-a.x,y=a.y;
   if(angle===90)[x,y]=[-y,x];else if(angle===180)[x,y]=[-x,-y];else if(angle===270)[x,y]=[y,-x];
   window.vectorMotion(x,y,a.z,angle);
  }});
 }
 setBrake(on){this.brake=on;this.button.classList.toggle('pressed',on);this.button.setAttribute('aria-pressed',String(on));}
 updateGuide(){const p=this.pointer,dx=p.x-p.sx,dy=p.y-p.sy,d=Math.hypot(dx,dy),r=64;this.guide={sx:p.sx,sy:p.sy,x:p.sx+dx/Math.max(1,d/r),y:p.sy+dy/Math.max(1,d/r)};this.joy.hidden=false;this.joy.style.left=p.sx+'px';this.joy.style.top=p.sy+'px';this.thumb.style.transform='translate('+((this.guide.x-p.sx))+'px,'+((this.guide.y-p.sy))+'px)';}
 axis(basis){
  let x=(this.keys.has('d')||this.keys.has('arrowright')?1:0)-(this.keys.has('a')||this.keys.has('arrowleft')?1:0),y=(this.keys.has('s')||this.keys.has('arrowdown')?1:0)-(this.keys.has('w')||this.keys.has('arrowup')?1:0);
  if(!x&&!y&&this.pointer){const dx=this.pointer.x-this.pointer.sx,dy=this.pointer.y-this.pointer.sy,d=Math.hypot(dx,dy),m=Math.min(1,Math.max(0,(d-7)/57))*this.sensitivity;x=d?dx/d*m:0;y=d?dy/d*m:0;}
  else if(!x&&!y&&this.mode==='tilt'){const v=this.tilt.output(performance.now());x=v[0]*this.sensitivity;y=v[1]*this.sensitivity;}
  const mag=Math.hypot(x,y);if(mag>1){x/=mag;y/=mag;}
  const right=basis?.right||{x:1,z:0},forward=basis?.forward||{x:0,z:-1};
  return {x:right.x*x-forward.x*y,z:right.z*x-forward.z*y,brake:this.brake||this.keys.has(' ')||this.keys.has('shift')||Math.hypot(x,y)<.01};
 }
 clear(){const p=this.pointer;this.pointer=null;this.guide=null;this.keys.clear();this.brakeId=null;this.setBrake(false);this.joy.hidden=true;if(p&&this.main.hasPointerCapture(p.id))this.main.releasePointerCapture(p.id);}
 async switchMode(){
  if(this.mode==='tilt'){this.mode='touch';window.VectorAndroid?.setTiltEnabled(false);return;}
  if(typeof DeviceMotionEvent!=='undefined'&&DeviceMotionEvent.requestPermission&&await DeviceMotionEvent.requestPermission()!=='granted')throw Error('No se concedió acceso al sensor');
  this.mode='tilt';this.tilt.center(performance.now());window.VectorAndroid?.setTiltEnabled(true);
 }
 }
 root.LabControls=LabControls;
})(window);
