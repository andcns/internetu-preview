const range = (key, label, initial, min = 0, max = 1, step = .01, unit = '') =>
  ({ key, label, initial, min, max, step, unit, type: 'range' });
const colour = (key,label,initial) => ({key,label,initial,type:'color'});
const seed = (key,label,initial) => ({...range(key,label,initial,1,999999,1),type:'seed'});
const px = (key,label,initial,min,max,step=1) => range(key,label,initial,min,max,step,'px');
const group = (key,label,params,description='') => ({key,label,params,description});

export const GROUPS = [
  group('geometryEnabled','Screen geometry',[
    range('curvatureX','Horizontal curve',.15), range('curvatureY','Vertical curve',.19), range('barrel','Barrel distortion',.085,0,.65,.005),
    px('cornerRadius','Glass corner radius',23,0,72), range('aspectRatio','Screen aspect ratio',1.66,1.15,2.40,.01), range('overscan','Image overscan',.08,0,.35,.005),
  ],'Shape the glass and the image behind it.'),
  {...group('characters','Characters',[
    range('miaScale','Mia scale',100,50,160,1,'%'),
    range('amyScale','Amy scale',100,50,160,1,'%'),
  ],'100% is the current composition. Each character scales from their feet.'),toggle:false},
  group('scanEnabled','Scanlines',[
    range('scanWidth','Line width',.29,.03,.96), px('scanSpacing','Line spacing',3.5,2,12,.1),
    range('scanIntensity','Intensity',.16,0,.65), range('scanSoftness','Softness',.58),
  ],'Tune the horizontal traces without burying the art.'),
  group('phosphorEnabled','Phosphor & glow',[
    px('phosphorScale','RGB phosphor scale',3,2,12,.1), range('phosphorIntensity','RGB mask intensity',.085,0,.65,.005),
    range('glowIntensity','Glow intensity',.15,0,.65), px('glowRadius','Glow radius',6,1,24),
  ]),
  group('signalEnabled','Signal',[
    range('aberration','Chromatic aberration',.15), range('noiseIntensity','Noise intensity',.035,0,.35,.005),
    range('noiseScale','Noise scale',2.5,1,8,.1), range('noiseSpeed','Noise animation speed',.26), seed('signalSeed','Signal seed',83002),
    range('interference','Signal interference',0,0,.5,.005),
  ]),
  group('colourEnabled','Screen colour',[
    range('brightness','Brightness',1.07,.5,1.65), range('contrast','Contrast',1.07,.5,1.65),
    range('saturation','Saturation',1.07,0,1.8), range('gamma','Gamma',1.06,.5,1.8), colour('tint','Tint','#ffffff'),
  ]),
  group('vignetteEnabled','Vignette',[
    range('vignetteSize','Size',.43), range('vignetteIntensity','Intensity',.26,0,.85), range('vignetteSoftness','Softness',.66),
  ]),
  group('bezelEnabled','Physical bezel',[
    colour('frameColour','Plastic colour','#999891'), px('frameWidth','Frame width',25,6,65),
    px('outerRadius','Outer corner radius',31,0,78), px('bevelWidth','Inner bevel width',8,0,24),
    range('bevelDepth','Bevel depth',.59), range('innerShadow','Inner shadow',.48),
  ]),
  group('glassEnabled','Glass',[
    range('dirtIntensity','Dirt intensity',.11,0,.6), range('dirtScale','Dirt scale',9,1,50,.5),
    seed('dirtSeed','Dirt seed',20741), range('dustDensity','Dust density',.15),
    range('reflectionIntensity','Reflection intensity',.14,0,.65), range('reflectionSoftness','Reflection softness',.67),
  ],'Dirt and reflection sit on the glass, not in the café.'),
  group('flickerEnabled','Flicker',[
    range('flickerStrength','Flicker strength',14,0,20,1,'%'),
    range('flickerMinInterval','Minimum interval',6,2,60,1,'s'),
    range('flickerMaxInterval','Maximum interval',12,2,60,1,'s'),
  ],'A short brightness dip that changes one character’s pose at random intervals between the two values. Respects Reduce Motion unless you opt in below.'),
  group('glitchEnabled','Glitches',[
    range('glitchFrequency','Frequency',0,0,8,.25,'/min'), range('glitchDuration','Duration',.35,.12,1.25,.01,'s'),
    range('glitchDisplacement','Horizontal displacement',.23,0,.8), range('glitchIntensity','Intensity',.34,0,.65),
    range('glitchSplit','Chromatic splitting',.28,0,.8),
  ],'Automatic glitches are off by default. Trigger a single distortion below.'),
];

const mobileOverrides={
  aspectRatio:{initial:.5625,min:.42,max:2.4,step:.0025,label:'Screen aspect ratio'},
  cornerRadius:{initial:20}, frameWidth:{initial:19}, outerRadius:{initial:28}, bevelWidth:{initial:6},
  overscan:{initial:0}, curvatureX:{initial:.11}, curvatureY:{initial:.09}, barrel:{initial:.035},
  scanSpacing:{initial:3}, scanIntensity:{initial:.14}, phosphorIntensity:{initial:.10},
  vignetteSize:{initial:.38}, vignetteIntensity:{initial:.40}, reflectionIntensity:{initial:.13}
};
const orientation={key:'orientation',label:'Mobile screen orientation',initial:'portrait',type:'choice',options:[
  ['portrait','Portrait'],['landscape','Landscape'],
]};
export const profileName=profile=>profile==='mobile'?'mobile':'desktop';
export const STORAGE_KEY='internetu.crt-lab.v1';
export const storageKeyForProfile=profile=>profileName(profile)==='mobile'?STORAGE_KEY+'.mobile':STORAGE_KEY;
export const PROFILE_GROUPS={
  desktop:GROUPS,
  mobile:GROUPS.map(group=>{
    const params=group.params.map(p=>mobileOverrides[p.key]?{...p,...mobileOverrides[p.key]}:p);
    if(group.key==='geometryEnabled') params.unshift(orientation);
    return {...group,params};
  })
};
const profileEntries=Object.fromEntries(Object.entries(PROFILE_GROUPS).map(([name,groups])=>[name,new Map(
  groups.flatMap(({key,params})=>[[key,{type:'boolean',initial:true}],...params.map(p=>[p.key,p])])
)]));
export const PROFILE_DEFAULTS=Object.freeze(Object.fromEntries(Object.entries(profileEntries).map(
  ([name,entries])=>[name,Object.freeze(Object.fromEntries([...entries].map(([key,p])=>[key,p.initial])))]
)));
export const DEFAULTS=PROFILE_DEFAULTS.desktop;
const own=(object,key)=>Object.prototype.hasOwnProperty.call(object,key);
const objectLike=value=>!!value&&typeof value==='object'&&!Array.isArray(value);

export function normalise(raw,fallback,profile='desktop'){
  const mode=profileName(profile);
  const source=objectLike(raw)?raw:{};
  const defaults=fallback??PROFILE_DEFAULTS[mode];
  return Object.fromEntries([...profileEntries[mode]].map(([key,p])=>{
    const value=own(source,key)?source[key]:undefined;
    let result=defaults[key]??p.initial;
    if(p.type==='boolean'&&typeof value==='boolean') result=value;
    if(p.type==='choice'&&p.options.some(([id])=>id===value)) result=value;
    if(p.type==='color'&&typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value)) result=value.toLowerCase();
    if(typeof value==='number'&&Number.isFinite(value)&&(p.type==='range'||p.type==='seed')){
      result=Math.min(p.max,Math.max(p.min,value));
      const precision=(String(p.step).split('.')[1]||'').length;
      result=Number((p.min+Math.round((result-p.min)/p.step)*p.step).toFixed(precision));
    }
    return [key,result];
  }));
}

export const PRESET_FORMAT='internetu-crt-preset';
export const PRESET_VERSION=1;
export const MAX_PRESET_BYTES=65536;
export function cleanName(value){
  return typeof value==='string'?value.trim().replace(/\s+/g,' ').slice(0,48):'';
}
export function encodePreset(name,values,profile){
  const mode=profileName(profile);
  return JSON.stringify({format:PRESET_FORMAT,version:PRESET_VERSION,name:cleanName(name)||'Current settings',
    ...(profile?{profile:mode}:{}),values:normalise(values,undefined,mode)},null,2);
}
export function decodePreset(text,profile,defaults){
  if(typeof text!=='string'||text.length>MAX_PRESET_BYTES) throw new Error('Preset file is too large.');
  let data;
  try{data=JSON.parse(text);}catch{throw new Error('This file is not valid JSON.');}
  if(!objectLike(data)||data.format!==PRESET_FORMAT||data.version!==PRESET_VERSION||!objectLike(data.values)) throw new Error('Expected an INTERNETU CRT preset (version 1).');
  const mode=profileName(profile??data.profile);
  if(!Object.keys(data.values).some(key=>profileEntries[mode].has(key))) throw new Error('This preset contains no supported CRT settings.');
  return {name:cleanName(data.name)||'Imported preset',values:normalise(data.values,defaults,mode)};
}

/** Current settings for the requested profile, without mounting the editor. */
export function readProfileValues(profile,storage){
  const mode=profileName(profile);
  try{
    const state=JSON.parse((storage??globalThis.localStorage).getItem(storageKeyForProfile(mode))||'{}');
    return normalise(state?.values,undefined,mode);
  }catch{
    return normalise(undefined,undefined,mode);
  }
}
