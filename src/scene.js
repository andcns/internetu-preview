/**
 * Scene source for the public CRT and the Lab. Positions are authored in each
 * original café frame. The original alpha on the sprites preserves their line
 * art and translucent smoke without modifying any source artwork.
 */
const caféLandscape = new URL('../assets/cafe.webp', import.meta.url).href;
const caféPortrait = new URL('../assets/cafe-portrait.webp', import.meta.url).href;
const bubblegumURL = new URL('../assets/bubblegum.webp', import.meta.url).href;
const sunglassesURL = new URL('../assets/sunglasses.webp', import.meta.url).href;
const PROFILES = Object.freeze({
  portrait: { background:caféPortrait, width:941, height:1672, figures:[
    { source:'bubblegum', x:313, feet:1365, height:755 },
    { source:'sunglasses', x:630, feet:1430, height:820 },
  ] },
  desktop: { background:caféLandscape, width:1672, height:941, figures:[
    { source:'bubblegum', x:646, feet:793, height:389 },
    { source:'sunglasses', x:1039, feet:841, height:417 },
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

let sprites;
function getSprites(){
  if(!sprites){
    sprites=Promise.all([bubblegumURL,sunglassesURL].map(loadImage));
    sprites.catch(()=>{sprites=null;});
  }
  return sprites;
}

const scaleValue=value=>typeof value==='number'&&Number.isFinite(value)
  ? Math.min(160,Math.max(50,Math.round(value))) : 100;

export function scaledFigures(profile,values={}){
  return PROFILES[profile==='desktop'?'desktop':'portrait'].figures.map(actor=>({
    ...actor,height:actor.height*scaleValue(actor.source==='sunglasses'?values.miaScale:values.amyScale)/100,
  }));
}

const backgrounds=new Map();
function getBackground(url){
  if(!backgrounds.has(url)){
    const task=loadImage(url);
    backgrounds.set(url,task);
    task.catch(()=>backgrounds.delete(url));
  }
  return backgrounds.get(url);
}

/** Keep edits responsive without encoding every intermediate slider value. */
export function createSceneController(renderer){
  let art,key,sequence=0,timer=0;
  const urls=[];
  return {
    update(profile,values={}){
      const next=profile==='desktop'?'desktop':'portrait';
      const scales={miaScale:scaleValue(values.miaScale),amyScale:scaleValue(values.amyScale)};
      const nextKey=next+':'+scales.miaScale+':'+scales.amyScale;
      if(nextKey===key)return;
      key=nextKey;
      const revision=++sequence;
      const changedArt=next!==art;
      if(changedArt){
        art=next;
        renderer.setSource(PROFILES[next].background);
      }
      clearTimeout(timer);
      const draw=()=>compose(next,scales).then(url=>{
        if(revision!==sequence){URL.revokeObjectURL(url);return;}
        renderer.setSource(url);
        urls.push(url);
        if(urls.length>4)URL.revokeObjectURL(urls.shift());
      }).catch(()=>{if(revision===sequence)key=undefined;});
      if(changedArt)draw();else timer=setTimeout(draw,55);
    }
  };
}

async function compose(profile,scales){
  const {background,width,height}=PROFILES[profile];
  const [cafe,[bubblegum,sunglasses]]=await Promise.all([getBackground(background),getSprites()]);
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d',{alpha:false});
  if(!ctx) throw new Error('A 2D canvas is needed to compose the café.');
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(cafe,0,0,width,height);
  for(const actor of scaledFigures(profile,scales)) drawFigure(ctx,actor.source==='sunglasses'?sunglasses:bubblegum,actor);
  // PNG is lossless and cheap here: this is a local blob, not transferred.
  const result=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
  if(!result) throw new Error('The composed café could not be encoded.');
  return URL.createObjectURL(result);
}

