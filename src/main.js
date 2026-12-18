import {createFlicker} from './flicker.js?v=default1';
import {styleMonitor} from './monitor.js';
import {createRenderer} from './renderer.js?v=poses1';
import {createEditor} from './editor.js?v=orientation1';
import {frameFor,artworkFor,initialImage,portraitMedia,profileForOrientation} from './framing.js?v=orientation1';
import {createSceneController} from './scene.js?v=vending2';
const $=id=>document.getElementById(id);
const stage=$('stage'), monitor=$('monitor'), canvas=$('display'), fallback=$('fallback');
const compare=$('compare'), clean=$('clean'), fullscreen=$('fullscreen'), restore=$('restore');
const preference=matchMedia('(prefers-reduced-motion: reduce)');
const profiles={landscape:$('profile-landscape'),portrait:$('profile-portrait')};
const orientation=matchMedia(portraitMedia);
let before=false, cleanMode=false, refocus=null, values, editor, profile;
const initialProfile=profileForOrientation(orientation.matches);
const renderer=createRenderer({canvas,fallback,imageUrl:initialImage(artworkFor(initialProfile)),onStatus(state){
  monitor.classList.toggle('no-webgl',state==='fallback');
  $('status').textContent={webgl:'WebGL signal',loading:'Loading signal',fallback:'Basic CRT · WebGL unavailable'}[state]??state;
}});
const scene=createSceneController(renderer);
const flicker=createFlicker(canvas.closest('.screen'),{onPulse:()=>scene.advancePose()});
function render(){
 if(!values)return;
 const p=frameFor(profile,values),art=artworkFor(profile);
 scene.update(art,p);
 styleMonitor(monitor,p,before,art==='portrait'?941/1672:1672/941);
 monitor.classList.toggle('profile-portrait',profile==='portrait');
 $('aspect').textContent=(before?'SOURCE':p.aspectRatio.toFixed(2)+':1')+(preference.matches?' · NOISE/GLITCH MOTION REDUCED':'');
 compare.setAttribute('aria-pressed',String(before));
 renderer.update(p,{compare:before,reducedMotion:preference.matches});
 flicker.update(p,{compare:before});
}
function activate(next){
 if(next===profile)return;
 editor?.destroy();
 profile=next;
 $('editor').replaceChildren();
 editor=createEditor({root:$('editor'),profile,onChange(v){values=v;render()},onGlitch(){
  if(!before&&!preference.matches)renderer.glitch();
 },onFlicker(){
  if(before)return 'Switch off Before to preview the flicker.';
  if(!flicker.preview())return 'Turn Flicker on, set a strength above zero, and wait a moment between previews.';
  const rect=monitor.getBoundingClientRect();
  if(Math.min(rect.bottom,window.innerHeight)-Math.max(rect.top,0)<Math.min(rect.height,window.innerHeight)*.6){
   stage.scrollIntoView({block:'center',behavior:'instant'});
   stage.focus({preventScroll:true});
  }
  return 'Showing one stronger test flicker and advancing one pose.';
 }});
 values=editor.getValues();
 for(const [key,button] of Object.entries(profiles))button.setAttribute('aria-pressed',String(key===profile));
 $('profile-note').textContent=profile==='portrait'?'Portrait settings. Used when the screen is upright.':'Landscape settings. Used on desktop and phones held sideways.';
 render();
}
for(const [key,button] of Object.entries(profiles))button.addEventListener('click',()=>activate(key));
function setClean(next){
 if(next)refocus=document.activeElement;
 cleanMode=next;document.body.classList.toggle('clean',next);
 clean.setAttribute('aria-pressed',String(next));
 if(next)restore.focus();else if(refocus?.isConnected)refocus.focus();
}
async function exitPreview(){
 if(document.fullscreenElement===stage)await document.exitFullscreen().catch(()=>{});
 stage.classList.remove('fullscreen-fallback');
 if(cleanMode)setClean(false);else fullscreen.focus();
}
compare.addEventListener('click',()=>{before=!before;render()});
clean.addEventListener('click',()=>setClean(true));
fullscreen.addEventListener('click',async()=>{
 try{if(!stage.requestFullscreen)throw Error();await stage.requestFullscreen();}
 catch{stage.classList.add('fullscreen-fallback');}
 restore.focus();
});
restore.addEventListener('click',exitPreview);
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&!cleanMode)fullscreen.focus();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&(cleanMode||stage.classList.contains('fullscreen-fallback')))exitPreview();});
preference.addEventListener('change',render);
orientation.addEventListener('change',event=>activate(profileForOrientation(event.matches)));
activate(initialProfile);
