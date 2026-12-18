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
// One actor moves per beat. The back of the aisle gives the actors a
// passing position so they can trade sides without ever sharing a slot.
const POSES=Object.freeze([
  ['standingLeft','standingRight'], ['vendingLeft','standingRight'], ['vendingLeft','deskRight'],
  ['aisle','deskRight'], ['aisle','deskLeft'], ['standingRight','deskLeft'],
  ['standingRight','standingLeft'], ['vendingRight','standingLeft'], ['vendingRight','deskLeft'],
  ['aisle','deskLeft'], ['aisle','deskRight'], ['standingLeft','deskRight'],
]);
export const POSE_COUNT=POSES.length;
const PROFILES = Object.freeze({
  portrait: { background:caféPortrait, width:941, height:1672, amy:{
    standingLeft:{source:'bubblegum', x:313, feet:1365, height:755, alternatives:[{x:294,feet:1260,height:682},{x:324,feet:1440,height:780}]},
    vendingLeft:{source:'vending', x:347, feet:880, height:384.75, flip:true},
    aisle:{source:'bubblegum', x:471, feet:1095, height:505, alternatives:[{x:465,feet:1070,height:490},{x:478,feet:1123,height:520}]},
  }, mia:{
    standingRight:{source:'sunglasses', x:630, feet:1430, height:820, alternatives:[{x:655,feet:1120,height:625},{x:648,feet:1270,height:738}]},
    deskRight:{source:'lean', x:736, feet:1278, height:680, flip:true},
  }},
  desktop: { background:caféLandscape, width:1672, height:941, amy:{
    standingLeft:{source:'bubblegum', x:646, feet:793, height:389, alternatives:[{x:665,feet:711,height:335},{x:605,feet:812,height:400}]},
    vendingLeft:{source:'vending', x:635, feet:618, height:258.4, flip:true},
    aisle:{source:'bubblegum', x:836, feet:721, height:305, alternatives:[{x:822,feet:707,height:295},{x:854,feet:748,height:317}]},
  }, mia:{
    standingRight:{source:'sunglasses', x:1039, feet:841, height:417, alternatives:[{x:1027,feet:693,height:318},{x:1054,feet:760,height:371}]},
    deskRight:{source:'lean', x:1177, feet:758, height:360, flip:true},
  }},
});

// Measured visible alpha bounds, in the unflipped source image.
const SPRITES={
  bubblegum:{w:1024,h:1536,anchor:[525,1520],box:[259,5,716,1521],shoes:[[415,1516],[641,1516]]},
  sunglasses:{w:1024,h:1536,anchor:[552,1527],box:[187,10,758,1528],shoes:[[432,1498],[704,1526]]},
  vending:{w:1024,h:1536,anchor:[451,1524],box:[189,18,830,1527]},
  lean:{w:944,h:1667,anchor:[431,1655],box:[105,9,652,1657]},
};

function reflected(actor,width){
  return {...actor,x:width-actor.x,flip:!actor.flip};
}

const standingOptions=name=>name==='aisle'||name.startsWith('standing')?3:1;

/** Roll only the character whose slot changes. Keep the other draw anchored. */
export function chooseStandingSpots(step,previous=-1,old=[0,0],random=Math.random){
  const pose=POSES[step]??POSES[0];
  const before=POSES[previous];
  return pose.map((name,i)=>before?.[i]===name?old[i]:Math.min(standingOptions(name)-1,Math.floor(random()*standingOptions(name))));
}

function placements({width,amy,mia},pose,spots){
  return pose.map((name,i)=>{
    const variants=i?mia:amy, mirrored=!variants[name];
    const key=mirrored?(i?name.replace('Left','Right'):name.replace('Right','Left')):name;
    const {alternatives,...base}=variants[key];
    const placement={...base,...alternatives?.[spots[i]-1]};
    return mirrored?reflected(placement,width):placement;
  });
}

export function actorBounds({source,x,feet,height,flip}){
  const {h,anchor:[ax,ay],box:[left,top,right,bottom]}=SPRITES[source], scale=height/h;
  return {
    left:x+(flip?ax-right:left-ax)*scale, right:x+(flip?ax-left:right-ax)*scale,
    top:feet+(top-ay)*scale, bottom:feet+(bottom-ay)*scale,
  };
}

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

function drawFigure(ctx,img,{source,x,feet,height,flip}){
  const {w,h,anchor:[sx,sy],shoes}=SPRITES[source],scale=height/h,sign=flip?-1:1;
  shadow(ctx,x,feet,height*.19,height*.035,.36);
  for(const [px,py] of shoes??[])shadow(ctx,x+sign*(px-sx)*scale,feet+(py-sy)*scale,height*.046,height*.012,.58);
  ctx.save();
  ctx.filter=source==='vending'?'brightness(.88) saturate(.90)':'brightness(.90) saturate(.91)';
  ctx.translate(x,feet);
  ctx.scale(sign,1);
  ctx.drawImage(img,-sx*scale,-sy*scale,w*scale,height);
  ctx.restore();
}

const scaleValue=value=>typeof value==='number'&&Number.isFinite(value)
  ? Math.min(160,Math.max(50,Math.round(value))) : 100;

export function scaledFigures(profile,values={},step=0,spots=[0,0]){
  const layout=PROFILES[profile==='desktop'?'desktop':'portrait'];
  const wanted=[scaleValue(values.amyScale),scaleValue(values.miaScale)];
  const figures=(pose,t,draw)=>placements(layout,pose,draw).map((actor,i)=>({
    ...actor,height:actor.height*(50+(wanted[i]-50)*t)/100
  }));
  const gap=layout.width*.012;
  function fits(t){
    return POSES.every(pose=>{
      for(let left=0;left<standingOptions(pose[0]);left++){
        for(let right=0;right<standingOptions(pose[1]);right++){
          const [a,b]=figures(pose,t,[left,right]).map(actorBounds);
          if([a,b].some(x=>x.left<gap||x.right>layout.width-gap||x.top<gap||x.bottom>layout.height-gap))return false;
          if(!(a.right+gap<=b.left||b.right+gap<=a.left||a.bottom+gap<=b.top||b.bottom+gap<=a.top))return false;
        }
      }
      return true;
    });
  }
  // Apply a single cap for the full loop, so the other actor never resizes
  // at a pose change. Ordinary scales stay exactly as authored.
  let limit=1;
  if(!fits(1)){
    let low=0,high=1;
    for(let i=0;i<14;i++){
      const mid=(low+high)/2;
      if(fits(mid))low=mid;else high=mid;
    }
    limit=low;
  }
  return figures(POSES[step%POSE_COUNT]??POSES[0],limit,spots);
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
  let spots=chooseStandingSpots(0), upcoming=chooseStandingSpots(1,0,spots);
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
    compose(art,scales,index,isNext?upcoming:spots).then(entry=>{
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
      spots=upcoming;
      upcoming=chooseStandingSpots(following(),step,spots);
      const entry=next;next=null;
      publish(entry);
      prepare(true,revision);
      return true;
    }
  };
}

async function compose(profile,scales,step,spots){
  const {background,width,height}=PROFILES[profile];
  const actors=scaledFigures(profile,scales,step,spots).sort((a,b)=>a.feet-b.feet);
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
