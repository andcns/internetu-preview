import {createRenderer} from './renderer.js?v=room1';
import {styleMonitor} from './monitor.js';
import {readProfileValues} from './parameters.js?v=orientation1';
import {frameFor,portraitMedia,profileForOrientation} from './framing.js?v=orientation1';
import {mountDiorama} from './diorama.js?v=walls1';
import {DEFAULT_ROOM} from './diorama-layout.js?v=walls1';
import {readRoom} from './diorama-editor.js?v=room1';

const monitor=document.querySelector('#monitor'), surface=document.querySelector('#fallback');
const canvas=document.querySelector('#display'), screen=canvas.closest('.screen');
const orientation=matchMedia(portraitMedia);
const status=document.querySelector('#room-status');

const renderer=createRenderer({canvas,fallback:surface,onStatus(state){
 monitor.classList.toggle('no-webgl',state==='fallback');
}});
const room=mountDiorama({screen,surface,renderer,nav:document.querySelector('#room-nav'),
 onStatus(state){status.textContent=state==='error'?'Could not load this view.':'Choose a computer row.';}
});
function render(){
 const profile=profileForOrientation(orientation.matches);
 const values=frameFor(profile,readProfileValues(profile));
 styleMonitor(monitor,values);
 renderer.update({...values,glitchEnabled:false,noiseSpeed:0,interference:0},{reducedMotion:true});
 room.update({room:readRoom(DEFAULT_ROOM),profile});
}
orientation.addEventListener('change',()=>{
 render();
 window.scrollTo({top:0,left:0,behavior:'instant'});
});
window.addEventListener('storage',render);
render();
