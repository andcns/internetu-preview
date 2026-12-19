const KEY='internetu.diorama.v1';
const VIEWS=['centre','left','right'];
const PROFILES=['landscape','portrait'];
const ANGLES={computer:['front','side'],chair:['rear','side','alt'],drinks:['front','side'],snacks:['front','side'],sofa:['front'],table:['front'],amy:['front'],mia:['front']};
const SETTINGS={parallaxX:['Horizontal parallax',0,.12,.001],parallaxY:['Vertical parallax',0,.12,.001],smoothing:['Mouse smoothing',.02,1,.01],duration:['Whip duration (ms)',180,1000,10],blur:['Motion blur (px)',0,60,1]};
const CAMERA={x:['Camera X',-.8,.8,.005],y:['Camera Y',-.8,.8,.005],zoom:['Camera zoom',.8,3,.01],backgroundX:['Backdrop X',-.65,.65,.005],backgroundY:['Backdrop Y',-.65,.65,.005],backgroundZoom:['Backdrop zoom',1,2.5,.01]};
const SPRITE={x:['Floor anchor X',-.7,1.7,.005],y:['Floor anchor Y',-.7,1.7,.005],scale:['Height / screen',.025,1.6,.005],depth:['Parallax multiplier',0,3,.01],layer:['Layer (back to front)',-99,200,1]};
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
const copy=x=>JSON.parse(JSON.stringify(x));
function merge(base,source,fields){for(const [key,[_,min,max]] of Object.entries(fields)){const v=source?.[key];if(typeof v==='number'&&Number.isFinite(v))base[key]=Math.min(max,Math.max(min,key==='layer'?Math.round(v):v));}}
export function normaliseRoom(defaults,input){
 const room=copy(defaults);
 merge(room.settings,input?.settings,SETTINGS);
 for(const p of PROFILES) for(const v of VIEWS){
  const target=room.profiles[p].views[v], source=input?.profiles?.[p]?.views?.[v];
  merge(target.camera,source?.camera,CAMERA);
  const sprites=new Map((Array.isArray(source?.sprites)?source.sprites.slice(0,300):[]).map(s=>[s?.id,s]));
  for(const sprite of target.sprites){
   const patch=sprites.get(sprite.id);
   merge(sprite,patch,SPRITE);
   if(ANGLES[sprite.kind]?.includes(patch?.angle))sprite.angle=patch.angle;
   if(typeof patch?.mirror==='boolean')sprite.mirror=patch.mirror;
  }
 }
 return room;
}
export function readRoom(defaults){
 try{const saved=JSON.parse(globalThis.localStorage.getItem(KEY)||'null');return normaliseRoom(defaults,saved?.format==='internetu-diorama-v1'?saved.room:null);}
 catch{return copy(defaults);}
}
const node=(tag,className,text)=>{const el=document.createElement(tag);if(className)el.className=className;if(text!==undefined)el.textContent=text;return el;};
export function mountRoomEditor({root,defaults,getProfile,getView,onUpdate,onView}){
 let room=readRoom(defaults), selection='', renderedKey='';
 root.classList.add('crt-editor');
 root.setAttribute('aria-label','Diorama composition');
 const panel=node('details','crt-category');
 const summary=node('summary','crt-summary','Diorama composition');
 const content=node('div','crt-interior');
 const status=node('p','crt-status');status.setAttribute('role','status');
 panel.append(summary,content,status);root.append(panel);
 const profile=()=>PROFILES.includes(getProfile())?getProfile():'landscape';
 const view=()=>VIEWS.includes(getView())?getView():'centre';
 function publish(msg){
  let saved=true;
  try{localStorage.setItem(KEY,JSON.stringify({format:'internetu-diorama-v1',room}));}catch{saved=false;}
  if(msg||!saved)status.textContent=saved?msg:'Not saved in this browser. You can still export JSON.';
  onUpdate(room);
 }
 function numeric(target,spec,into){
  for(const [key,[label,min,max,step]] of Object.entries(spec)){
   const row=node('label','crt-param'), title=node('span','crt-param-label',label), fields=node('span','crt-param-inputs');
   const range=node('input','crt-slider'), number=node('input','crt-value');
   for(const [el,type] of [[range,'range'],[number,'number']]){
    el.type=type;el.min=min;el.max=max;el.step=step;el.value=target[key];el.setAttribute('aria-label',label+(type==='range'?' slider':''));
   }
   const change=(from,to)=>{const v=from.valueAsNumber;if(!Number.isFinite(v)){from.value=target[key];return;}target[key]=Math.min(max,Math.max(min,key==='layer'?Math.round(v):v));from.value=to.value=target[key];publish();};
   range.addEventListener('input',()=>change(range,number));
   number.addEventListener('change',()=>change(number,range));
   fields.append(range,number);row.append(title,fields);into.append(row);
  }
 }
 function choose(label,options,value,fn,parent){
  const row=node('label','crt-param'),select=node('select','crt-choice');
  select.setAttribute('aria-label',label);
  for(const [v,text] of options){const opt=node('option','',text);opt.value=v;select.append(opt);}
  select.value=value;select.addEventListener('change',()=>fn(select.value));
  const fields=node('span','crt-param-inputs');fields.append(select);row.append(node('span','crt-param-label',label),fields);parent.append(row);
 }
 function button(label,fn){const el=node('button','crt-small',label);el.type='button';el.addEventListener('click',fn);return el;}
 function render(force=false){
  const p=profile(),v=view(),key=p+'/'+v;
  if(!force&&key===renderedKey)return;
  renderedKey=key;
  const scene=room.profiles[p].views[v];
  const sprite=scene.sprites.find(s=>s.id===selection)??scene.sprites[0];
  selection=sprite?.id??'';
  content.replaceChildren(node('p','crt-category-description',cap(p)+' layout. Camera and sprites are saved for each view. Motion settings are shared.'));
  choose('Composition',VIEWS.map(x=>[x,cap(x)]),v,x=>{onView(x);render();content.querySelector('[aria-label="Composition"]')?.focus();},content);
  numeric(scene.camera,CAMERA,content);
  const extras=node('details','crt-category');extras.append(node('summary','crt-summary','Camera motion'));
  numeric(room.settings,SETTINGS,extras);content.append(extras);
  if(sprite){
   const editor=node('div','crt-group');
   choose('Sprite',scene.sprites.map(s=>[s.id,s.label||s.id]),selection,x=>{selection=x;render(true);content.querySelector('[aria-label="Sprite"]')?.focus();},editor);
   numeric(sprite,SPRITE,editor);
   choose('Sprite angle',(ANGLES[sprite.kind]??[sprite.angle]).map(x=>[x,cap(x)]),sprite.angle,x=>{sprite.angle=x;publish();},editor);
   const mirror=node('label','room-mirror'),box=node('input');box.type='checkbox';box.checked=!!sprite.mirror;
   box.addEventListener('change',()=>{sprite.mirror=box.checked;publish();});mirror.append(box,document.createTextNode(' Mirror horizontally'));editor.append(mirror);content.append(editor);
  }
  const actions=node('div','crt-actions'), file=node('input');file.type='file';file.accept='.json,application/json';file.hidden=true;
  file.addEventListener('change',async()=>{
   const item=file.files?.[0];if(!item)return;
   try{
    if(item.size>1000000)throw Error();
    const payload=JSON.parse(await item.text());
    if(payload?.format!=='internetu-diorama-v1'||!payload.room?.profiles||!payload.room?.settings)throw Error();
    room=normaliseRoom(defaults,payload.room);render(true);publish('Composition imported.');
   }catch{status.textContent='That file is not a valid INTERNETU composition.';}
  });
  actions.append(button('Load composition JSON',()=>file.click()),button('Export composition JSON',()=>{
   const url=URL.createObjectURL(new Blob([JSON.stringify({format:'internetu-diorama-v1',room},null,2)],{type:'application/json'}));
   const a=node('a');a.href=url;a.download='internetu-composition.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
  }),button('Reset this view',()=>{room.profiles[p].views[v]=copy(defaults.profiles[p].views[v]);render(true);publish('View restored.');}),file);
  content.append(actions);
 }
 render();
 return {refresh:render};
}
