import {rowProjection} from './diorama-layout.js?v=walls1';
const VIEWS=['left','centre','right'];
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
const asset=(name)=>new URL('../assets/diorama/'+name+'.webp',import.meta.url).href;
const characters={
 amy:new URL('../assets/bubblegum.webp',import.meta.url).href,
 mia:new URL('../assets/sunglasses.webp',import.meta.url).href,
};
const trims={amy:[259,5,716,1521],mia:[187,10,758,1528]};
const spriteUrl=({kind,angle})=>characters[kind]??asset(kind+'-'+angle);
const imageCache=new Map();
function load(url){
 let task=imageCache.get(url);
 if(!task){
  task=new Promise((resolve,reject)=>{
   const image=new Image();
   image.decoding='async';
   image.onload=()=>resolve(image);
   image.onerror=()=>reject(new Error('Could not read a café layer'));
   image.src=url;
  });
  imageCache.set(url,task);
  task.catch(()=>imageCache.delete(url));
 }
 return task;
}
const calm=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const point=(v)=>Number.isFinite(v)?v:0;

export function whipAt(t,dir,duration=480){
 const a=clamp(t,0,1), out=a<.5;
 const p=out?a*2:(1-a)*2;
 return {incoming:!out,shift:dir*(out?1:-1)*.125*p*p*p,blur:p*p*(duration>0?1:0)};
}

export function mountDiorama({screen,surface,renderer,nav,onView=()=>{},onStatus=()=>{}}){
 const ctx=surface.getContext('2d',{alpha:false});
 const sharp=document.createElement('canvas'), layer=sharp.getContext('2d',{alpha:false});
 const pref=matchMedia('(prefers-reduced-motion: reduce)');
 const fine=matchMedia('(any-pointer:fine)');
 let room,profile,shownProfile,view='centre',shownView='centre',pending=null,serial=0;
 let card,frame=0,last=0,previous=0,transition=null,hits=[];
 let mx=0,my=0, tx=0,ty=0, dirty=true;
 const controls=VIEWS.map((name)=>{
  const b=document.createElement('button');
  b.type='button';b.textContent=name==='centre'?'Centre':name==='left'?'‹ Left':'Right ›';
  b.dataset.roomView=name;
  b.addEventListener('click',()=>setView(name));
  return b;
 });
 nav.append(...controls);
 function mark(){
  controls.forEach((button,i)=>{
   button.setAttribute('aria-pressed',String(VIEWS[i]===view));
   button.disabled=!card;
  });
  screen.dataset.view=shownView;
 }
 mark();
 function request(){
  if(!frame&&!document.hidden) frame=requestAnimationFrame(draw);
 }
 function invalidate(){dirty=true;request();}
 function snapshot(input,p,v){
  const scene=input.profiles[p].views[v];
  return {profile:p,view:v,camera:{...scene.camera},settings:{...input.settings},
   sprites:scene.sprites.map(a=>({...a})).sort((a,b)=>a.layer-b.layer)};
 }
 async function resolve(s){
  const assets=await Promise.all([load(asset(s.profile)),...s.sprites.map(a=>load(spriteUrl(a)))]);
  s.background=assets[0];
  for(let i=0;i<s.sprites.length;i++)s.sprites[i].image=assets[i+1];
  return s;
 }
 function warm(input,p){
  const variants=new Set();
  for(const v of VIEWS)for(const a of input.profiles[p].views[v].sprites){
   const angles={computer:['front','side'],chair:['rear','side','alt'],drinks:['front','side'],snacks:['front','side']}[a.kind]??['front'];
   for(const angle of angles)variants.add(spriteUrl({...a,angle}));
  }
  const idle=globalThis.requestIdleCallback??((fn)=>setTimeout(fn,180));
  idle(()=>{if(profile===p)for(const url of variants)load(url).catch(()=>{});},{timeout:1100});
 }
 function apply(next,animate){
  const changedProfile=next.profile!==shownProfile;
  const duration=clamp(point(next.settings.duration)||480,180,1000);
  if(animate&&card&&!changedProfile&&!pref.matches){
   transition={from:card,to:next,start:performance.now(),duration,dir:Math.sign(VIEWS.indexOf(next.view)-VIEWS.indexOf(shownView))||1};
  }else{
   transition=null;
   card=next;shownView=next.view;shownProfile=next.profile;mark();
  }
  invalidate();
 }
 function prepare(input,p,v,animate){
  const ticket=++serial;
  pending={profile:p,view:v};
  resolve(snapshot(input,p,v)).then(next=>{
   if(ticket!==serial)return;
   pending=null;
   apply(next,animate);
   onStatus('ready');
  }).catch(()=>{
   if(ticket!==serial)return;
   pending=null;
   view=shownView;mark();onView(view);onStatus('error');
  });
 }
 function update({room:next,profile:p}){
  const changed=p!==profile;
  room=next;
  profile=p;
  if(changed){mx=my=tx=ty=0;warm(next,p);}
  prepare(next,p,view,false);
 }
 function setView(dest,{animate=true}={}){
  if(!VIEWS.includes(dest)||dest===view||!room)return;
  if(transition&&animate)return; // Avoid chaining whips while the shot is blurred.
  view=dest;mark();onView(view);
  prepare(room,profile,view,animate);
 }
 function dimensions(){
  const r=screen.getBoundingClientRect();
  const lw=Math.max(1,r.width),lh=Math.max(1,r.height);
  const portrait=shownProfile==='portrait';
  const density=Math.min(window.devicePixelRatio||1,portrait?1.28:1.42,1400/lw,950/lh,Math.sqrt(1050000/(lw*lh)));
  const w=Math.max(1,Math.round(lw*density)),h=Math.max(1,Math.round(lh*density));
  if(surface.width!==w||surface.height!==h){
   surface.width=sharp.width=w;surface.height=sharp.height=h;dirty=true;
  }
  return {w,h,lw,lh,density};
 }
 function backdrop(s,w,h){
  const c=s.camera, im=s.background;
  const zoom=clamp(c.zoom, .8, 3);
  const bgZoom=clamp(c.backgroundZoom??1,1,2.5);
  const scale=Math.max(w/im.naturalWidth,h/im.naturalHeight)*Math.max(1,zoom)*bgZoom*1.035;
  const ih=im.naturalHeight*scale;
  const iw=Math.max(w+2,im.naturalWidth*scale/(s.profile==='portrait'?1.55:1));
  // Offset applies to the actual panorama crop, never leaking blank edges.
  const x=clamp((w-iw)/2-(point(c.backgroundX)+point(c.x))*w+mx*point(s.settings.parallaxX)*w*.12,w-iw,0);
  const y=clamp((h-ih)/2-(point(c.backgroundY)+point(c.y))*h+my*point(s.settings.parallaxY)*h*.14,h-ih,0);
  layer.drawImage(im,x,y,iw,ih);
 }
 function contact(x,y,w,h){
  layer.save();layer.translate(x,y);layer.scale(w,h);
  const shadow=layer.createRadialGradient(0,0,0,0,0,1);
  shadow.addColorStop(0,'rgba(8,5,4,.53)');shadow.addColorStop(1,'rgba(8,5,4,0)');
  layer.fillStyle=shadow;layer.fillRect(-1,-1,2,2);layer.restore();
 }
 function drawComposition(s,w,h){
  backdrop(s,w,h);hits=[];
  const c=s.camera,z=c.zoom;
  for(const a of s.sprites){
   const im=a.image;
   const [sx,sy,ex,ey]=trims[a.kind]??[0,0,im.naturalWidth,im.naturalHeight];
   const projected=rowProjection(a,w/h);
   const ah=projected.scale*h*z, aw=(ex-sx)/(ey-sy)*ah;
   const x=(.5+(projected.x-.5-point(c.x))*z+mx*s.settings.parallaxX*a.depth)*w;
   const y=(.5+(a.y-.5-point(c.y))*z+my*s.settings.parallaxY*a.depth)*h;
   if(y<0||y-ah>h||x+aw/2<0||x-aw/2>w)continue;
   contact(x,y,Math.max(6,aw*.60),Math.max(3,ah*.052));
   layer.save();layer.translate(x,y);if(a.mirror)layer.scale(-1,1);
   layer.drawImage(im,sx,sy,ex-sx,ey-sy,-aw/2,-ah,aw,ah);
   layer.restore();
   if(a.nav)hits.push({nav:a.nav,x:x/w,y:(y-ah)/h,w:aw/w,h:ah/h});
  }
 }
 function shutter(w,h,strength,shift){
  const x=shift*w;
  const z=1+2*(Math.abs(x)+strength+2)/w;
  const iw=w*z,ih=h*z;
  let count=0;
  for(const offset of [-1,-.66,-.33,0,.33,.66,1]){
   ctx.globalAlpha=1/(++count);
   ctx.drawImage(sharp,(w-iw)/2+x+offset*strength,(h-ih)/2,iw,ih);
  }
  ctx.globalAlpha=1;
 }
 function draw(ms){
  frame=0;
  if(!card||document.hidden)return;
  if(last&&ms-last<25){request();return;}
  const dt=Math.max(12,Math.min(60,ms-(previous||ms-17)));previous=ms;last=ms;
  const {w,h,density}=dimensions();
  const ease=1-Math.pow(1-clamp(card.settings.smoothing,.02,1),dt/16.67);
  const rem=Math.abs(tx-mx)+Math.abs(ty-my);
  if(rem>.001){mx+=(tx-mx)*ease;my+=(ty-my)*ease;dirty=true;}
  else if(mx!==tx||my!==ty){mx=tx;my=ty;dirty=true;}
  if(transition){
   const t=clamp((ms-transition.start)/transition.duration,0,1);
   const whip=whipAt(t,transition.dir,transition.duration);
   const s=whip.incoming?transition.to:transition.from;
   if(whip.incoming&&shownView!==s.view){shownView=s.view;shownProfile=s.profile;mark();}
   drawComposition(s,w,h);
   if(t>=1){card=s;transition=null;ctx.drawImage(sharp,0,0);}
   else shutter(w,h,whip.blur*clamp(s.settings.blur,0,60)*density,whip.shift);
   renderer.setLiveSource(surface);
   dirty=false;
  }else if(dirty){
   drawComposition(card,w,h);
   ctx.drawImage(sharp,0,0);
   renderer.setLiveSource(surface);
   dirty=false;
  }
  if(transition||rem>.001)request();
 }
 function pointer(e){
  if(pref.matches||!fine.matches||e.pointerType!=='mouse')return;
  const r=screen.getBoundingClientRect();
  tx=clamp(2*(e.clientX-r.left)/r.width-1,-1,1);
  ty=clamp(2*(e.clientY-r.top)/r.height-1,-1,1);
  screen.style.cursor=navTarget(e)?'pointer':'';
  request();
 }
 function leave(){screen.style.cursor='';tx=ty=0;request();}
 function navTarget(e){
  if(transition||pending)return null;
  const p=renderer.mapPointer(e.clientX,e.clientY);
  if(!p)return null;
  for(let i=hits.length-1;i>=0;i--){const h=hits[i];if(Math.abs(p.x-h.x)<h.w*.52&&p.y>=h.y&&p.y<h.y+h.h*.68)return h.nav;}
  return null;
 }
 function hit(e){const target=navTarget(e);if(target)setView(target);}
 screen.addEventListener('pointermove',pointer,{passive:true});
 screen.addEventListener('pointerleave',leave);
 screen.addEventListener('click',hit);
 pref.addEventListener('change',()=>{
  if(pref.matches){
   tx=ty=mx=my=0;
   if(transition)apply(transition.to,false);
  }
  invalidate();
 });
 new ResizeObserver(invalidate).observe(screen);
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden){cancelAnimationFrame(frame);frame=0;}
  else invalidate();
 });
 return {update,setView,getView:()=>view};
}
