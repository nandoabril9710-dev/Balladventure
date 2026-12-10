'use strict';
(function(root){
 class LabControls {
 constructor(main,brake,callbacks){
  this.main=main;this.button=brake;this.jumpButton=document.getElementById('jump');this.pad=document.getElementById('action-pad');this.callbacks=callbacks;this.keys=new Set();this.pointer=null;this.actionId=null;this.brake=false;this.jump=false;this.sensitivity=1;this.guide=null;this.tilt=new TiltControl();this.mode='touch';this.joy=document.getElementById('joystick');this.thumb=this.joy.querySelector('i');this.gamepadJump=false;
  main.addEventListener('pointerdown',e=>{if(e.button!==0||this.pointer||e.target.closest('button,#modal,#action-pad,select,input')||!callbacks.enabled())return;e.preventDefault();this.pointer={id:e.pointerId,sx:e.clientX,sy:e.clientY,x:e.clientX,y:e.clientY};main.setPointerCapture(e.pointerId);this.updateGuide();});
  main.addEventListener('pointermove',e=>{if(e.pointerId!==this.pointer?.id)return;this.pointer.x=e.clientX;this.pointer.y=e.clientY;this.updateGuide();});
  const end=e=>{if(e.pointerId===this.pointer?.id){this.pointer=null;this.guide=null;this.joy.hidden=true;}};
  for(const type of ['pointerup','pointercancel','lostpointercapture'])main.addEventListener(type,end);
  const action=e=>{const r=this.pad.getBoundingClientRect(),cut=r.top+r.height*.67;this.lastAction={y:e.clientY,id:e.pointerId,cut};this.setJump(e.clientY<cut);this.setBrake(e.clientY>=cut);};
  this.pad.addEventListener('pointerdown',e=>{if(!callbacks.enabled()||this.actionId!==null||e.button!==0)return;e.preventDefault();e.stopPropagation();this.actionId=e.pointerId;this.pad.setPointerCapture(e.pointerId);action(e);});
  window.addEventListener('pointermove',e=>{if(e.pointerId===this.actionId)action(e);},{capture:true});
  window.addEventListener('pointerrawupdate',e=>{if(e.pointerId===this.actionId)action(e);},{capture:true});
  // Some WebViews coalesce secondary-pointer moves while another finger steers.
  // Touch movement provides the same action state, never another jump impulse.
  this.pad.addEventListener('touchstart',e=>{if(!callbacks.enabled())return;this.actionTouchId=e.changedTouches[0]?.identifier;},{passive:true});
  window.addEventListener('touchmove',e=>{if(this.actionTouchId===undefined)return;const t=Array.from(e.touches).find(t=>t.identifier===this.actionTouchId);if(t){e.preventDefault();action({clientY:t.clientY,pointerId:this.actionId});}},{passive:false,capture:true});
  const endActionTouch=e=>{if(Array.from(e.changedTouches).some(t=>t.identifier===this.actionTouchId)){this.actionTouchId=undefined;this.setJump(false);this.setBrake(false);}};
  window.addEventListener('touchend',endActionTouch);window.addEventListener('touchcancel',endActionTouch);
  const release=e=>{if(e.pointerId===this.actionId){this.actionId=null;this.setJump(false);this.setBrake(false);}};
  for(const type of ['pointerup','pointercancel','lostpointercapture'])this.pad.addEventListener(type,release);
  for(const [button,type] of [[this.jumpButton,'jump'],[brake,'brake']]){
   button.addEventListener('keydown',e=>{if((e.key===' '||e.key==='Enter')&&callbacks.enabled()){e.preventDefault();type==='jump'?this.setJump(true):this.setBrake(true);}});
   button.addEventListener('keyup',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();this.setJump(false);this.setBrake(false);}});
   button.addEventListener('blur',()=>{if(this.actionId===null){this.setJump(false);this.setBrake(false);}});
  }
  window.addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(e.target.closest?.('#modal')&&k!=='escape')return;if(['arrowup','arrowdown','arrowleft','arrowright','w','a','s','d',' ','shift','escape','e','r'].includes(k))e.preventDefault();if(k==='escape'&&!e.repeat){callbacks.pause();return;}if(!callbacks.enabled())return;this.keys.add(k);if(k==='e'&&!e.repeat)callbacks.interact();if(k==='r'&&!e.repeat)callbacks.restart();});
  window.addEventListener('keyup',e=>this.keys.delete(e.key.toLowerCase()));window.addEventListener('blur',()=>{this.clear();callbacks.pause(true);});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){this.clear();this.tilt.suspend();callbacks.pause(true);}});
  window.vectorMotion=(x,y,z,rot)=>{if(this.mode==='tilt'){if(this.lastRotation!==undefined&&rot!==this.lastRotation)this.tilt.center(performance.now());this.lastRotation=rot;this.tilt.sample(x,y,z,performance.now());}};
  if(!window.VectorAndroid)window.addEventListener('devicemotion',e=>{const a=e.accelerationIncludingGravity;if(a&&this.mode==='tilt'){const angle=((screen.orientation?.angle||0)%360+360)%360;let x=-a.x,y=a.y;if(angle===90)[x,y]=[-y,x];else if(angle===180)[x,y]=[-x,-y];else if(angle===270)[x,y]=[y,-x];window.vectorMotion(x,y,a.z,angle);}});
 }
 setBrake(on){this.brake=on;this.button.classList.toggle('pressed',on);this.button.setAttribute('aria-pressed',String(on));}
 setJump(on){this.jump=on;this.jumpButton.classList.toggle('pressed',on);this.jumpButton.setAttribute('aria-pressed',String(on));}
 updateGuide(){const p=this.pointer,dx=p.x-p.sx,dy=p.y-p.sy,d=Math.hypot(dx,dy),r=64;this.guide={sx:p.sx,sy:p.sy,x:p.sx+dx/Math.max(1,d/r),y:p.sy+dy/Math.max(1,d/r)};this.joy.hidden=false;this.joy.style.left=p.sx+'px';this.joy.style.top=p.sy+'px';this.thumb.style.transform='translate('+(this.guide.x-p.sx)+'px,'+(this.guide.y-p.sy)+'px)';}
 axis(basis){
  let x=(this.keys.has('d')||this.keys.has('arrowright')?1:0)-(this.keys.has('a')||this.keys.has('arrowleft')?1:0),y=(this.keys.has('s')||this.keys.has('arrowdown')?1:0)-(this.keys.has('w')||this.keys.has('arrowup')?1:0),jump=this.jump||this.keys.has(' '),brake=this.brake||this.keys.has('shift');
  const gamepad=Array.from(navigator.getGamepads?.()||[]).find(p=>p?.connected);
  if(gamepad){const gx=gamepad.axes[0]||0,gy=gamepad.axes[1]||0;if(Math.hypot(gx,gy)>.16){x=gx;y=gy;}jump||=!!gamepad.buttons[0]?.pressed;brake||=!!gamepad.buttons[1]?.pressed;}
  if(!x&&!y&&this.pointer){const dx=this.pointer.x-this.pointer.sx,dy=this.pointer.y-this.pointer.sy,d=Math.hypot(dx,dy),m=Math.min(1,Math.max(0,(d-7)/57))*this.sensitivity;x=d?dx/d*m:0;y=d?dy/d*m:0;}
  else if(!x&&!y&&this.mode==='tilt'){const v=this.tilt.output(performance.now());x=v[0]*this.sensitivity;y=v[1]*this.sensitivity;}
  const mag=Math.hypot(x,y);if(mag>1){x/=mag;y/=mag;}
  const right=basis?.right||{x:1,z:0},forward=basis?.forward||{x:0,z:-1};
  return {x:right.x*x-forward.x*y,z:right.z*x-forward.z*y,brake:brake||Math.hypot(x,y)<.01,jump};
 }
 clear(){const p=this.pointer,a=this.actionId;this.pointer=null;this.guide=null;this.keys.clear();this.actionId=null;this.actionTouchId=undefined;this.setJump(false);this.setBrake(false);this.joy.hidden=true;if(p&&this.main.hasPointerCapture(p.id))this.main.releasePointerCapture(p.id);if(a!==null&&this.pad.hasPointerCapture(a))this.pad.releasePointerCapture(a);}
 async switchMode(){if(this.mode==='tilt'){this.mode='touch';window.VectorAndroid?.setTiltEnabled(false);return;}if(typeof DeviceMotionEvent!=='undefined'&&DeviceMotionEvent.requestPermission&&await DeviceMotionEvent.requestPermission()!=='granted')throw Error('No se concedió acceso al sensor');this.mode='tilt';this.tilt.center(performance.now());window.VectorAndroid?.setTiltEnabled(true);}
 }
 root.LabControls=LabControls;
})(window);
