/**
 * Scene source for the public CRT and the Lab. Positions are authored in each
 * original café frame. The original alpha on the sprites preserves their line
 * art and translucent smoke without modifying any source artwork.
 */
const caféLandscape = new URL('../assets/cafe.webp', import.meta.url).href;
const caféPortrait = new URL('../assets/cafe-portrait.webp', import.meta.url).href;
const bubblegumURL = new URL('../assets/bubblegum.webp', import.meta.url).href;
const sunglassesURL = new URL('../assets/sunglasses.webp', import.meta.url).href;
const ALT_URLS = {
  vending:new URL('../assets/amy-vending.webp',import.meta.url).href,
  lean:new URL('../assets/mia-desk.webp',import.meta.url).href,
};
const POSES=Object.freeze([0,1,3,2]); // Gray code: one character changes on each beat.
const PROFILES = Object.freeze({
  portrait: { background:caféPortrait, width:941, height:1672, figures:[
    { source:'bubblegum', x:313, feet:1365, height:755, alternate:{source:'vending',x:356,feet:865,height:355} },
    { source:'sunglasses', x:630, feet:1430, height:820, alternate:{source:'lean',x:713,feet:1286,height:680} },
  ] },
  desktop: { background:caféLandscape, width:1672, height:941, figures:[
    { source:'bubblegum', x:646, feet:793, height:389, alternate:{source:'vending',x:645,feet:634,height:253} },
    { source:'sunglasses', x:1039, feet:841, height:417, alternate:{source:'lean',x:1152,feet:764,height:360} },
  ] },
});

function loadImage(url) {
  return new Promise((resolve,reject)=>{
    const img=new Image();
    img.decoding='async';
    img.onload=()=>resolve(img);
    img.onerror=()=>reject(new Error('A café layer could not be decoded.'));
    img.src=url;
  });
}

function shadow(ctx,x,y,w,h,alpha){
  ctx.save();ctx.translate(x,y);ctx.scale(w,h);
  const shade=ctx.createRadialGradient(0,0,0,0,0,1);
  shade.addColorStop(0,'rgba(22,10,20,'+alpha+')');
  shade.addColorStop(.5,'rgba(25,11,24,'+alpha*.56+')');
  shade.addColorStop(1,'rgba(29,14,26,0)');
  ctx.fillStyle=shade;
  ctx.fillRect(-1,-1,2,2);
  ctx.restore();
}

function drawFigure(ctx,img,{source,x,feet,height}){
  if(source==='vending'||source==='lean'){
    const lean=source==='lean', scale=height/img.naturalHeight;
    const sx=lean?431:451, sy=lean?1655:1524;
    const width=img.naturalWidth*scale;
    shadow(ctx,x,feet,height*.18,height*.030,.33);
    ctx.save();
    ctx.filter=lean?'brightness(.90) saturate(.91)':'brightness(.88) saturate(.90)';
    ctx.translate(x,feet);
    ctx.scale(-1,1); // Alternate art faces the props in this composition.
    ctx.drawImage(img,-sx*scale,-sy*scale,width,height);
    ctx.restore();
    return;
  }
  // Positions below identify the exact shoe contact points in the source frame,
  // so left and right feet keep separate shadows at their own floor depth.
  const scale=height/1536, dark=source==='sunglasses';
  const baseX=x-(dark?552:525)*scale, baseY=feet-(dark?1527:1520)*scale;
  shadow(ctx,x+6,feet+2,height*.21,height*.038,.37);
  const shoes=dark?[[432,1498],[704,1526]]:[[415,1516],[641,1516]];
  for(const [sx,sy] of shoes) shadow(ctx,baseX+sx*scale,baseY+sy*scale,height*.046,height*.012,.58);
  ctx.save();
  ctx.filter='brightness(.90) saturate(.91)';
  ctx.drawImage(img,baseX,baseY,1024*scale,1536*scale);
  ctx.restore();
}

const scaleValue=value=>typeof value==='number'&&Number.isFinite(value)
  ? Math.min(160,Math.max(50,Math.round(value))) : 100;

export function scaledFigures(profile,values={},step=0){
  const pose=POSES[step%POSES.length]??0;
  return PROFILES[profile==='desktop'?'desktop':'portrait'].figures.map(({alternate,...actor},index)=>{
    const variant=pose&(1<<index)?alternate:actor;
    return {...variant,height:variant.height*scaleValue(index?values.miaScale:values.amyScale)/100};
  });
}

const images=new Map();
function cachedImage(url){
  if(!images.has(url)){
    const task=loadImage(url);
    images.set(url,task);
    task.catch(()=>images.delete(url));
  }
  return images.get(url);
}

const sourceURL={bubblegum:bubblegumURL,sunglasses:sunglassesURL,...ALT_URLS};

/** Keep the next scene decoded in advance and switch only on a CRT pulse. */
export function createSceneController(renderer){
  let art,key,scales,revision=0,step=0,timer;
  let current=null, next=null;
  const release=entry=>{if(entry)URL.revokeObjectURL(entry.url);};
  const following=()=> (step+1)%POSES.length;
  function publish(entry){
    const previous=current;
    current=entry;
    renderer.setPreparedSource(entry.image);
    release(previous);
  }
  function prepare(isNext,rev){
    const index=isNext?following():step;
    compose(art,scales,index).then(entry=>{
      if(rev!==revision || (isNext?following():step)!==index){release(entry);return;}
      if(isNext){release(next);next=entry;}
      else publish(entry);
    }).catch(()=>{/* Retain the current frame if an asset is unavailable. */});
  }

  return {
    update(profile,values={}){
      const selected=profile==='desktop'?'desktop':'portrait';
      const scaled={miaScale:scaleValue(values.miaScale),amyScale:scaleValue(values.amyScale)};
      const nextKey=selected+':'+scaled.miaScale+':'+scaled.amyScale;
      if(nextKey===key)return;
      key=nextKey;
      const rev=++revision, changedArt=selected!==art;
      art=selected;scales=scaled;
      release(next);next=null;
      if(changedArt) renderer.setSource(PROFILES[art].background);
      clearTimeout(timer);
      const draw=()=>{prepare(false,rev);prepare(true,rev);};
      if(changedArt)draw();else timer=setTimeout(draw,55);
    },
    advancePose(){
      if(!next)return false;
      step=following();
      const entry=next;next=null;
      publish(entry);
      prepare(true,revision);
      return true;
    }
  };
}

async function compose(profile,scales,step){
  const {background,width,height}=PROFILES[profile];
  const actors=scaledFigures(profile,scales,step).sort((a,b)=>a.feet-b.feet);
  const [cafe,...layers]=await Promise.all([cachedImage(background),...actors.map(actor=>cachedImage(sourceURL[actor.source]))]);
  const canvas=document.createElement('canvas');
  canvas.width=width;
  canvas.height=height;
  const ctx=canvas.getContext('2d',{alpha:false});
  if(!ctx)throw new Error('A 2D canvas is needed to compose the café.');
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(cafe,0,0,width,height);
  actors.forEach((actor,index)=>drawFigure(ctx,layers[index],actor));
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
  if(!blob)throw new Error('The composed café could not be encoded.');
  const url=URL.createObjectURL(blob);
  try{return {url,image:await loadImage(url)};}
  catch(error){URL.revokeObjectURL(url);throw error;}
}
