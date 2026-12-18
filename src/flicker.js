// A single brief dim-and-recover pulse, independent of signal glitches.
export function createFlicker(screen,{
  random=Math.random,setTimer=setTimeout,clearTimer=clearTimeout,now=()=>performance.now()
}={}){
  const doc=screen.ownerDocument;
  const shade=doc.createElement('i');
  shade.className='crt-flicker';
  shade.setAttribute('aria-hidden','true');
  Object.assign(shade.style,{
    position:'absolute',inset:'0',zIndex:'2',background:'#000',
    opacity:'0',pointerEvents:'none'
  });
  screen.append(shade);

  let timer, pulse, strength=0, min=6, max=12, lastPulse=-Infinity;
  function stop(){
    if(timer!==undefined){clearTimer(timer);timer=undefined;}
    pulse?.cancel();
    pulse=undefined;
  }
  function canPlay(){
    return Boolean(strength&&!doc.hidden&&shade.animate);
  }
  function play(){
    pulse?.cancel();
    lastPulse=now();
    pulse=shade.animate([
      {opacity:0,offset:0},
      {opacity:strength/100,offset:.10},
      {opacity:strength/100,offset:.40},
      {opacity:0,offset:1}
    ],{duration:250});
  }
  function schedule(){
    if(!canPlay())return;
    timer=setTimer(()=>{
      timer=undefined;
      if(!canPlay())return;
      play();
      schedule();
    },1000*(min+(max-min)*random()));
  }
  doc.addEventListener('visibilitychange',()=>{stop();schedule();});

  return {
    preview(){
      if(!canPlay()||now()-lastPulse<2000)return false;
      stop();play();schedule();
      return true;
    },
    update(values,{compare=false,reducedMotion=false}={}){
      const s=compare||reducedMotion||!values.flickerEnabled?0:values.flickerStrength;
      const low=Math.min(values.flickerMinInterval,values.flickerMaxInterval);
      const high=Math.max(values.flickerMinInterval,values.flickerMaxInterval);
      if(s===strength&&low===min&&high===max)return;
      strength=s;min=low;max=high;
      stop();schedule();
    }
  };
}

const motionKey=profile=>'internetu.crt-flicker.allow-motion.'+(profile==='mobile'?'mobile':'desktop');

export function readFlickerOverride(profile,storage){
  try{return (storage??globalThis.localStorage).getItem(motionKey(profile))==='yes';}
  catch{return false;}
}

export function saveFlickerOverride(profile,enabled,storage){
  try{
    const s=storage??globalThis.localStorage;
    if(enabled)s.setItem(motionKey(profile),'yes');
    else s.removeItem(motionKey(profile));
    return true;
  }catch{return false;}
}
