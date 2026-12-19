import {createFlicker} from './flicker.js?v=default1';
import {createRenderer} from './renderer.js?v=bleed1';
import {styleMonitor} from './monitor.js';
import {readProfileValues} from './parameters.js?v=orientation1';
import {frameFor,artworkFor,initialImage,portraitMedia,profileForOrientation} from './framing.js?v=orientation1';
import {createSceneController} from './scene.js?v=vending3';
const monitor=document.querySelector('#monitor');
const fallback=document.querySelector('#fallback');
const canvas=document.querySelector('#display');
const screen=canvas.closest('.screen');
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const orientation=matchMedia(portraitMedia);
const widePhone=matchMedia('(orientation:landscape) and (max-height:560px)');
function settings(){
 const profile=profileForOrientation(orientation.matches);
 const values=frameFor(profile,readProfileValues(profile));
 return {profile,values,art:artworkFor(profile)};
}
const first=settings();
const renderer=createRenderer({canvas,fallback,imageUrl:initialImage(first.art),onStatus(state){
 monitor.classList.toggle('no-webgl',state==='fallback');
}});
const scene=createSceneController(renderer);
const flicker=createFlicker(screen,{onPulse:()=>scene.advancePose()});
function render(){
 const {profile,values,art}=settings();
 styleMonitor(monitor,values);
 renderer.update(values,{reducedMotion:motion.matches,coverFocusY:parseFloat(getComputedStyle(screen).getPropertyValue('--cover-focus-y')) || .5});
 flicker.update(values);
 scene.update(art,values);
}
motion.addEventListener('change',render);
widePhone.addEventListener('change',render);
orientation.addEventListener('change',()=>{
 render();
 window.scrollTo({top:0,left:0,behavior:'instant'});
});
window.addEventListener('storage',render);
render();
