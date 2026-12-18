import {createFlicker,readFlickerOverride} from './flicker.js?v=double1';
import {createRenderer} from './renderer.js?v=poses1';
import {styleMonitor} from './monitor.js';
import {readProfileValues} from './parameters.js?v=double1';
import {frameFor,artworkFor,initialImage,phoneMedia} from './framing.js';
import {createSceneController} from './scene.js?v=poses1';
const monitor=document.querySelector('#monitor');
const fallback=document.querySelector('#fallback');
const canvas=document.querySelector('#display');
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const phone=matchMedia(phoneMedia);
function settings(){
 const profile=phone.matches?'mobile':'desktop';
 const values=frameFor(profile,readProfileValues(profile));
 return {profile,values,art:artworkFor(profile,values)};
}
const first=settings();
const renderer=createRenderer({canvas,fallback,imageUrl:initialImage(first.art),onStatus(state){
 monitor.classList.toggle('no-webgl',state==='fallback');
}});
const scene=createSceneController(renderer);
const flicker=createFlicker(canvas.closest('.screen'),{onPulse:()=>scene.advancePose()});
function render(){
 const {profile,values,art}=settings();
 document.body.classList.toggle('mobile-wide',profile==='mobile'&&values.orientation==='landscape');
 styleMonitor(monitor,values);
 renderer.update(values,{reducedMotion:motion.matches});
 flicker.update(values,{reducedMotion:motion.matches&&!readFlickerOverride(profile)});
 scene.update(art,values);
}
motion.addEventListener('change',render);
phone.addEventListener('change',render);
window.addEventListener('storage',render);
render();
