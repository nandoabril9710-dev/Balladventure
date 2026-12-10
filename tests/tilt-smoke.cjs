'use strict';
const assert=require('node:assert/strict');
const TiltControl=require('../src/main/assets/tilt.js');
const model=new TiltControl();
let t=0;
function sample(a,b,z=9.80665){model.sample(a,b,z,t);const out=model.output(t);t+=25;return out;}
let out;
// Deliberate calibration at handheld neutral with a nonzero initial slope.
const neutral=[.29,-1.35,9.70];
model.center(0);
for(let n=0;n<23;n++)out=sample(neutral[0]+Math.sin(n*.7)*.09,neutral[1]+Math.cos(n)*.09,neutral[2]);
assert.equal(model.status(t),'tracking');
assert.deepEqual(out,[0,0],'rest jitters inside deadband');
const original=model.neutral.slice();
for(let n=0;n<80;n++){
 out=sample(neutral[0]+Math.sin(n*1.71)*.16,neutral[1]+Math.cos(n*2.3)*.16,neutral[2]);
 assert.deepEqual(out,[0,0],'no drift under rest noise');
}
// One plausible impulse in range, then an actual magnitude spike from a shake.
sample(3.8,neutral[1],9.08);
sample(neutral[0],neutral[1],neutral[2]);
assert.deepEqual(sample(neutral[0],neutral[1],neutral[2]),[0,0],'isolated impulse rejected by median');
assert.deepEqual(sample(22,-8,18),[0,0],'a shake does not register as a tilt');
// Deliberate right tilt ramps in but steers at a strong useful rate.
for(let n=0;n<26;n++)out=sample(3.40,neutral[1],9.10);
assert.ok(out[0]>.7&&Math.abs(out[1])<.10,'intentional right tilt');
assert.deepEqual(model.neutral,original,'no recenter during continuous movement');
for(let n=0;n<35;n++)out=sample(neutral[0],neutral[1],neutral[2]);
assert.deepEqual(out,[0,0],'release returns to neutral');
for(let n=0;n<26;n++)out=sample(neutral[0],2.55,9.37);
assert.ok(out[1]>.9&&Math.abs(out[0])<.10,'intentional downward tilt');
assert.deepEqual(model.output(t+700),[0,0],'stale data neutralizes input');
assert.equal(model.status(t+700),'stale');
t+=800;model.suspend();
for(let n=0;n<26;n++)out=sample(neutral[0],neutral[1],neutral[2]);
assert.deepEqual(model.neutral,original,'resume keeps calibrated neutral');
assert.deepEqual(out,[0,0]);
model.center(t);
for(let n=0;n<25;n++)out=sample(3.4,-1.35,9.1);
assert.deepEqual(out,[0,0],'explicit recenter accepts new stable pose');
assert.notDeepEqual(model.neutral,original);
t+=1000;model.center(t);
for(let n=0;n<26;n++)sample(neutral[0],neutral[1],neutral[2]);
model.setSensitivity('low');
for(let n=0;n<30;n++)out=sample(2.0,neutral[1],9.50);
const soft=out[0];
model.setSensitivity('high');
for(let n=0;n<30;n++)out=sample(2.0,neutral[1],9.50);
assert.ok(out[0]>soft+.18,'sensitivity changes deliberate response');
console.log('PASS: calm calibration, hold noise, impulses/shake, signed axes, release, stale safety, preserved neutral, recenter and sensitivity');
