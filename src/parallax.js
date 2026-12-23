// Small relative tilt, calibrated to the user's current holding position.
const clamp = v => Math.max(-1, Math.min(1, v));
const angleDelta = (v, base) => ((v-base+540)%360)-180;
export function tiltOffset(beta,gamma,baseline,angle=0){
 if(!Number.isFinite(beta)||!Number.isFinite(gamma))return null;
 const x=angleDelta(gamma,baseline.gamma)/14, y=angleDelta(beta,baseline.beta)/14;
 const r=angle*Math.PI/180,c=Math.cos(r),s=Math.sin(r);
 return {x:clamp(x*c+y*s),y:clamp(-x*s+y*c)};
}
export function setupParallax({stage,pointer,mobile,enabled,button,status,label}){
 const set=(x,y)=>pointer.set(clamp(x),clamp(y));
 if(!mobile){stage.addEventListener('pointermove',e=>{if(!enabled.checked)return;const r=stage.getBoundingClientRect();set((e.clientX-r.left)/r.width*2-1,(e.clientY-r.top)/r.height*2-1);});stage.addEventListener('pointerleave',()=>set(0,0));enabled.addEventListener('change',()=>set(0,0));return {read(){}};}
 stage.classList.add('touch-parallax');label.textContent='Phone tilt / drag';button.hidden=false;status.hidden=false;
 let baseline=null,gyro=null,lastEvent=0,drag=null,dragX=0,dragY=0,lastDrag=0,blocked=false,requested=false;
 const sensor=window.DeviceOrientationEvent;
 const permissionRequired=typeof sensor?.requestPermission==='function';
 const screenAngle=()=>window.screen.orientation?.angle??window.orientation??0;
 function report(message){if(status.textContent!==message)status.textContent=message;}
 function calibrate(){baseline=null;gyro=null;lastEvent=0;dragX=0;dragY=0;lastDrag=0;set(0,0);}
 function onOrientation(e){if(!enabled.checked||!Number.isFinite(e.beta)||!Number.isFinite(e.gamma))return;const angle=screenAngle();if(!baseline||baseline.angle!==angle)baseline={beta:e.beta,gamma:e.gamma,angle};gyro=tiltOffset(e.beta,e.gamma,baseline,angle);lastEvent=performance.now();button.setAttribute('aria-label','Recenter tilt');button.title='Recenter tilt';if(!drag&&(!lastDrag||performance.now()-lastDrag>=1800))report('Tilt active');}
 if(sensor)window.addEventListener('deviceorientation',onOrientation,{passive:true});
 function waiting(){if(!enabled.checked)return;if(permissionRequired&&!requested){report('Tap Enable tilt or drag the room');return;}if(!sensor||blocked){report('Tilt unavailable - drag the room');return;}report('Waiting for tilt - drag the room');setTimeout(()=>{if(enabled.checked&&(!lastEvent||performance.now()-lastEvent>2500)){report('No tilt data - drag the room');button.setAttribute('aria-label','Retry tilt');button.title='Retry tilt';}},2600);}
 button.addEventListener('click',async()=>{enabled.checked=true;calibrate();blocked=false;if(permissionRequired&&!requested){try{const result=await sensor.requestPermission();if(result!=='granted'){blocked=true;report('Tilt permission denied - drag the room');return;}requested=true;}catch{blocked=true;report('Tilt unavailable - drag the room');return;}}waiting();});
 enabled.addEventListener('change',()=>{calibrate();stage.classList.toggle('touch-parallax',enabled.checked);if(enabled.checked)waiting();else report('Parallax off');});
 stage.addEventListener('pointerdown',e=>{if(!enabled.checked||e.pointerType==='mouse'||drag||e.target.closest('button,input,a'))return;drag={id:e.pointerId,x:e.clientX,y:e.clientY};stage.setPointerCapture(e.pointerId);});
 stage.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId||!enabled.checked)return;const r=stage.getBoundingClientRect();dragX=clamp(dragX+(e.clientX-drag.x)/Math.max(60,r.width*.35));dragY=clamp(dragY+(e.clientY-drag.y)/Math.max(60,r.height*.35));drag.x=e.clientX;drag.y=e.clientY;lastDrag=performance.now();set(dragX,dragY);report('Touch drag active');});
 function endDrag(e){if(drag?.id!==e.pointerId)return;drag=null;lastDrag=performance.now();}
 stage.addEventListener('pointerup',endDrag);stage.addEventListener('pointercancel',endDrag);stage.addEventListener('lostpointercapture',endDrag);
 window.addEventListener('orientationchange',()=>{calibrate();waiting();});waiting();
 return {read(){if(!enabled.checked)return;const now=performance.now();if(drag||lastDrag&&now-lastDrag<1800)return;if(gyro&&now-lastEvent<2000){set(gyro.x,gyro.y);report('Tilt active');}else if(lastDrag){set(dragX,dragY);report('Touch drag active');}else if(lastEvent&&now-lastEvent>=2000){report('Tilt paused - drag the room');}}};
}
