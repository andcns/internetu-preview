import {styleMonitor} from './monitor.js';
import {createRenderer} from './renderer.js?v=room1';
import {createEditor} from './editor.js?v=room2';
import {frameFor,portraitMedia,profileForOrientation} from './framing.js?v=orientation1';
import {mountDiorama} from './diorama.js?v=walls1';
import {DEFAULT_ROOM} from './diorama-layout.js?v=walls1';
import {readRoom,mountRoomEditor} from './diorama-editor.js?v=room2';

const $=id=>document.getElementById(id);
const stage=$('stage'),monitor=$('monitor'),canvas=$('display'),surface=$('fallback');
const compare=$('compare'),clean=$('clean'),fullscreen=$('fullscreen'),restore=$('restore');
const orientation=matchMedia(portraitMedia);
const profiles={landscape:$('profile-landscape'),portrait:$('profile-portrait')};
let before=false,cleanMode=false,refocus=null,values,editor,composition,profile;
let roomValues=readRoom(DEFAULT_ROOM), signal='Loading café';
const renderer=createRenderer({canvas,fallback:surface,onStatus(state){
 monitor.classList.toggle('no-webgl',state==='fallback');
 signal=state==='webgl'?'WebGL signal':state==='fallback'?'Basic CRT · WebGL unavailable':'Loading café';
 $('status').textContent=signal;
}});
const room=mountDiorama({screen:canvas.closest('.screen'),surface,renderer,nav:$('room-nav'),
 onView(){composition?.refresh();},
 onStatus(state){$('status').textContent=state==='error'?'View unavailable · check asset loading':signal;}
});
function render(){
 if(!values)return;
 const p=frameFor(profile,values);
 styleMonitor(monitor,p,before,p.aspectRatio);
 monitor.classList.toggle('profile-portrait',profile==='portrait');
 $('aspect').textContent=before?'SOURCE':p.aspectRatio.toFixed(2)+':1';
 compare.setAttribute('aria-pressed',String(before));
 renderer.update({...p,glitchEnabled:false,noiseSpeed:0,interference:0},{compare:before,reducedMotion:true});
}
function activate(next){
 if(next===profile)return;
 editor?.destroy();
 profile=next;
 editor=createEditor({root:$('editor'),profile,onChange(v){values=v;render();},
  suspendedGroups:['glitchEnabled','flickerEnabled','bezelEnabled']});
 values=editor.getValues();
 for(const [key,button] of Object.entries(profiles))button.setAttribute('aria-pressed',String(key===profile));
 $('profile-note').textContent=profile==='portrait'?'Portrait composition.':'Landscape composition.';
 room.update({room:roomValues,profile});
 composition?.refresh();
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
compare.addEventListener('click',()=>{before=!before;render();});
clean.addEventListener('click',()=>setClean(true));
fullscreen.addEventListener('click',async()=>{
 try{if(!stage.requestFullscreen)throw Error();await stage.requestFullscreen();}
 catch{stage.classList.add('fullscreen-fallback');}
 restore.focus();
});
restore.addEventListener('click',exitPreview);
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&!cleanMode)fullscreen.focus();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&(cleanMode||stage.classList.contains('fullscreen-fallback')))exitPreview();});
orientation.addEventListener('change',event=>activate(profileForOrientation(event.matches)));
activate(profileForOrientation(orientation.matches));
composition=mountRoomEditor({root:$('room-editor'),defaults:DEFAULT_ROOM,getProfile:()=>profile,getView:room.getView,
 onView(view){room.setView(view,{animate:false});},
 onUpdate(next){roomValues=next;room.update({room:roomValues,profile});}
});
