import {PROFILE_GROUPS,profileName,normalise,encodePreset,decodePreset,cleanName,MAX_PRESET_BYTES,storageKeyForProfile} from './parameters.js?v=orientation1';

export {STORAGE_KEY,storageKeyForProfile,readProfileValues} from './parameters.js?v=orientation1';
let editorCount=0;
const node=(tag,c,text)=>{
  const element=document.createElement(tag);
  if(c) element.className=c;
  if(text!==undefined) element.textContent=text;
  return element;
};
const button=(text,c='crt-small')=>{
  const element=node('button',c,text);
  element.type='button';
  return element;
};
const randomSeed=()=>{
  const array=new Uint32Array(1);
  if(globalThis.crypto?.getRandomValues) return globalThis.crypto.getRandomValues(array)[0]%999999+1;
  return Math.floor(Math.random()*999999)+1;
};
const named=(entry)=>entry && typeof entry==='object' && cleanName(entry.name) && entry.values && typeof entry.values==='object';
function readStorage(storageKey,normaliseValues,defaults){
  try{
    const state=JSON.parse(window.localStorage.getItem(storageKey)||'{}');
    const saved=[];
    for(const candidate of (Array.isArray(state?.presets)?state.presets:[]).slice(0,100)){
      if(!named(candidate)) continue;
      const name=cleanName(candidate.name);
      if(!saved.some(p=>p.name.toLocaleLowerCase()===name.toLocaleLowerCase())) saved.push({name,values:normaliseValues(candidate.values)});
    }
    return {values:normaliseValues(state?.values),presets:saved,storage:true};
  }catch{
    return {values:{...defaults},presets:[],storage:false};
  }
}

export function createEditor({root,profile='desktop',defaults:overrides,onChange=()=>{},onGlitch=()=>{},onFlicker=()=>{},suspendedGroups=[]}){
  const mode=profileName(profile);
  const profileLabel=mode==='mobile'?'Portrait':'Landscape';
  const storageKey=storageKeyForProfile(mode);
  const defaults=normalise(overrides,undefined,mode);
  const normaliseValues=input=>normalise(input,defaults,mode);
  const prefix='crt-editor-'+(++editorCount)+'-';
  const abort=new AbortController();
  const listen=(el,evt,fn)=>el.addEventListener(evt,fn,{signal:abort.signal});
  let {values,presets,storage}=readStorage(storageKey,normaliseValues,defaults);
  const rows=new Map();
  const switches=new Map();
  const heading=node('div','crt-editor-heading');
  const title=node('h2','',profileLabel+' visual toolbox');
  const label=node('span','crt-label','LIVE PARAMETERS');
  heading.append(label,title);
  root.classList.add('crt-editor');
  root.replaceChildren(heading);
  root.setAttribute('aria-label',profileLabel+' CRT visual toolbox');
  root.dataset.crtProfile=mode;

  const globalActions=node('div','crt-actions crt-global-actions');
  const resetAll=button('Reset all');
  resetAll.title='Restore all default settings without deleting saved presets';
  const seeds=button('Randomise seeds');
  globalActions.append(resetAll,seeds);
  root.append(globalActions);

  const selection=node('div','crt-preset-panel');
  const presetTitle=node('h3','','Presets');
  const savedRow=node('div','crt-preset-line');
  const saved=node('select','crt-preset-select');
  saved.setAttribute('aria-label','Saved presets');
  const load=button('Load'), remove=button('Delete');
  remove.title='Delete the selected named preset';
  savedRow.append(saved,load,remove);
  const nameRow=node('form','crt-preset-line');
  const name=node('input','crt-preset-name');
  name.type='text';name.maxLength=48;name.placeholder='Preset name';name.autocomplete='off';
  name.setAttribute('aria-label','New preset name');
  const save=button('Save');save.type='submit';
  nameRow.append(name,save);
  const fileRow=node('div','crt-actions'); const upload=button('Import JSON'), download=button('Export JSON');
  const file=node('input','');
  file.type='file';file.accept='.json,application/json';file.hidden=true;
  file.tabIndex=-1;
  fileRow.append(upload,download,file);
  const status=node('p','crt-status',profileLabel+' settings and presets stay in this browser.');
  status.setAttribute('role','status');
  status.setAttribute('aria-live','polite');
  selection.append(presetTitle,savedRow,nameRow,fileRow,status);
  root.append(selection);

  const groupList=node('div','crt-groups');root.append(groupList);
  const stageMessage=(msg,isError=false)=>{
    status.textContent=msg;
    status.classList.toggle('is-error',isError);
  };
  function persist(){
    try{
      window.localStorage.setItem(storageKey,JSON.stringify({values,presets}));
      storage=true;
    }catch{
      if(storage) stageMessage('Browser storage is unavailable. Export JSON to keep your settings.',true);
      storage=false;
    }
  }
  function refresh(keys=Object.keys(values),preserveInput){
    for(const key of keys){
      const row=rows.get(key);
      if(row){
        if(row.input!==preserveInput) row.input.value=String(values[key]);
        if(row.slider && row.slider!==preserveInput) row.slider.value=String(values[key]);
        row.reset.disabled=values[key]===defaults[key];
      }
      const control=switches.get(key);
      if(control) control.checked=values[key];
    }
  }
  function apply(patch,options={}){
    values=normaliseValues({...values,...patch});
    refresh(Object.keys(patch),options.preserveInput);
    persist();
    onChange({...values});
  }
  function updatePresetOptions(selected=saved.value){
    saved.replaceChildren();
    const empty=node('option','',presets.length?'Choose preset':'No saved presets');
    empty.value='';saved.append(empty);
    for(const {name} of presets){
      const opt=node('option','',name);opt.value=name;saved.append(opt);
    }
    saved.value=presets.some(p=>p.name===selected)?selected:'';
    saved.disabled=!presets.length;
    load.disabled=!saved.value;
    remove.disabled=!saved.value;
    remove.textContent='Delete';
    pendingDelete='';
  }
  let pendingDelete='';
  updatePresetOptions();
  listen(saved,'change',()=>{
    load.disabled=!saved.value;remove.disabled=!saved.value;remove.textContent='Delete';pendingDelete='';
  });
  listen(load,'click',()=>{
    const selected=presets.find(p=>p.name===saved.value);
    if(!selected) return;
    apply(selected.values);
    stageMessage('Loaded “'+selected.name+'”.');
  });
  listen(remove,'click',()=>{
    const selected=saved.value;
    if(!selected) return;
    if(pendingDelete!==selected){
      pendingDelete=selected;
      remove.textContent='Confirm delete';
      stageMessage('Click Confirm delete to remove “'+selected+'”.');
      return;
    }
    presets=presets.filter(p=>p.name!==selected);
    updatePresetOptions('');persist();
    stageMessage('Deleted “'+selected+'”. Current settings are unchanged.');
  });
  listen(nameRow,'submit',event=>{
    event.preventDefault();
    const cleaned=cleanName(name.value);
    if(!cleaned){stageMessage('Enter a preset name first.',true);name.focus();return;}
    if(presets.some(p=>p.name.toLocaleLowerCase()===cleaned.toLocaleLowerCase())){
      stageMessage('That name already exists. Choose a different name, or delete the old preset first.',true);
      return;
    }
    if(presets.length>=100){stageMessage('You can save up to 100 presets in this browser.',true);return;}
    presets=[...presets,{name:cleaned,values:{...values}}];name.value='';
    updatePresetOptions(cleaned);persist();
    stageMessage(storage?'Saved “'+cleaned+'”.':'Saved until the tab closes. Export JSON to keep it.',!storage);
  });
  listen(upload,'click',()=>file.click());
  listen(file,'change',async()=>{
    const picked=file.files?.[0];file.value='';
    if(!picked) return;
    try{
      if(picked.size>MAX_PRESET_BYTES) throw new Error('Preset file is too large.');
      const received=decodePreset(await picked.text(),mode,defaults);
      if(abort.signal.aborted) return;
      apply(received.values);
      name.value=received.name;
      stageMessage('Imported “'+received.name+'”. Use Save to add it to your presets.');
    }catch(error){
      if(!abort.signal.aborted) stageMessage(error.message||'Could not read that preset.',true);
    }
  });
  listen(download,'click',()=>{
    const filename=cleanName(name.value)||saved.value||'Current settings';
    const href=URL.createObjectURL(new Blob([encodePreset(filename,values,mode)],{type:'application/json'}));
    const anchor=node('a','');
    anchor.href=href;
    anchor.download='internetu-'+profileLabel.toLowerCase()+'-'+(filename.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'preset')+'.json';
    anchor.hidden=true;
    root.append(anchor);anchor.click();anchor.remove();
    setTimeout(()=>URL.revokeObjectURL(href),30000);
    stageMessage('Exported current settings as JSON.');
  });
  listen(resetAll,'click',()=>{
    apply(defaults);
    stageMessage('Restored all defaults. Saved presets were kept.');
  });
  listen(seeds,'click',()=>{
    apply({signalSeed:randomSeed(),dirtSeed:randomSeed()});
    stageMessage('Randomised the signal and glass dirt seeds.');
  });
  for(const [index,group] of PROFILE_GROUPS[mode].entries()){
    const section=node('section','crt-group');
    const details=node('details','crt-category');
    if(index===0) details.open=true;
    const summary=node('summary','crt-summary',group.label);
    const enabled=node('label','crt-switch');
    const toggle=node('input','');
    toggle.type='checkbox';
    toggle.setAttribute('aria-label','Enable '+group.label);
    enabled.append(toggle,node('span','','On'));
    switches.set(group.key,toggle);
    listen(toggle,'change',()=>apply({[group.key]:toggle.checked}));
    details.append(summary);
    section.append(details);
    if(group.toggle!==false)section.append(enabled);
    groupList.append(section);
    const interior=node('div','crt-interior');details.append(interior);
    if(suspendedGroups.includes(group.key)){
      switches.delete(group.key);
      toggle.checked=false;
      toggle.disabled=true;
      interior.append(node('p','crt-category-description',group.key==='bezelEnabled'?'Not used with the thin black rim. Your old settings are kept.':'Paused for the diorama proof of concept. Your settings are kept.'));
      continue;
    }
    if(group.description) interior.append(node('p','crt-category-description',group.description));
    for(const p of group.params){
      const row=node('div','crt-param');
      const cap=node('label','crt-param-label',p.label);
      cap.htmlFor=prefix+p.key;
      const inline=node('div','crt-param-inputs');
      const input=p.type==='choice'?node('select','crt-choice'):node('input',p.type==='color'?'crt-colour':'crt-value');
      input.id=cap.htmlFor;
      let slider;
      if(p.type==='choice'){
        for(const [value,label] of p.options){
          const option=node('option','',label);option.value=value;input.append(option);
        }
        listen(input,'change',()=>apply({[p.key]:input.value}));
      }else if(p.type!=='color'){
        input.type='number';
        slider=node('input','crt-slider');
        slider.type='range';
        slider.min=input.min=String(p.min);slider.max=input.max=String(p.max);slider.step=input.step=String(p.step);
        input.inputMode=p.type==='seed'?'numeric':'decimal';
        slider.setAttribute('aria-label',p.label+' slider');
        listen(slider,'input',()=>apply({[p.key]:slider.valueAsNumber},{preserveInput:slider}));
        listen(input,'input',()=>{
          const v=input.valueAsNumber;
          if(Number.isFinite(v)&&v>=p.min&&v<=p.max) apply({[p.key]:v},{preserveInput:input});
        });
        listen(input,'change',()=>{
          if(Number.isFinite(input.valueAsNumber)) apply({[p.key]:input.valueAsNumber});
          else input.value=values[p.key];
        });
        inline.append(slider);
      }else{
        input.type='color';
        listen(input,'input',()=>apply({[p.key]:input.value}));
      }
      const reset=button('↶','crt-icon-button');
      reset.title='Reset '+p.label;
      reset.setAttribute('aria-label',reset.title);
      listen(reset,'click',()=>apply({[p.key]:defaults[p.key]}));
      const valueWrap=node('div','crt-value-wrap');
      valueWrap.append(input);
      if(p.unit) valueWrap.append(node('span','crt-unit',p.unit));
      inline.append(valueWrap,reset);
      row.append(cap,inline);
      interior.append(row);
      rows.set(p.key,{input,slider,reset});
    }
    const groupActions=node('div','crt-actions crt-category-actions');
    const reset=button('Reset category');
    listen(reset,'click',()=>apply(Object.fromEntries([[group.key,defaults[group.key]],...group.params.map(p=>[p.key,defaults[p.key]])])));
    groupActions.append(reset);
    if(group.key==='flickerEnabled'){
      const trigger=button('Preview flicker','crt-small crt-trigger');
      const status=node('p','crt-category-description');
      status.setAttribute('role','status');
      listen(trigger,'click',()=>{status.textContent=onFlicker()||'';});
      groupActions.append(trigger,status);
    }
    if(group.key==='glitchEnabled'){
      const trigger=button('Trigger glitch','crt-small crt-trigger');
      listen(trigger,'click',()=>{
        onGlitch();
        if(!values.glitchEnabled) stageMessage('Turn Glitches on to use the trigger.');
      });
      groupActions.append(trigger);
    }
    interior.append(groupActions);
  }
  refresh();
  if(!storage) stageMessage('Local settings could not be read. You can still export a JSON preset.',true);
  return {getValues:()=>({...values}),destroy(){abort.abort();root.classList.remove('crt-editor');delete root.dataset.crtProfile;root.replaceChildren();}};
}
