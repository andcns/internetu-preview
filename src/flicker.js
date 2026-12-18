// Dim the actual screen, not an overlay. Drive opacity-independent brightness
// from frame timestamps so mobile browsers do not need Web Animations support.
export function createFlicker(screen,{
  onPulse=()=>{},random=Math.random,setTimer=setTimeout,clearTimer=clearTimeout,now=()=>performance.now(),
  requestFrame=requestAnimationFrame,cancelFrame=cancelAnimationFrame
}={}){
  const doc=screen.ownerDocument;
  // Do not let the universal reduced-motion transition rule interpolate this pulse.
  screen.style.transitionProperty='none';
  let timer, frame, strength=0, min=6, max=12, lastPulse=-Infinity, previewPending=false;
  function clearPulse(){
    if(frame!==undefined){cancelFrame(frame);frame=undefined;}
    screen.style.removeProperty('filter');
  }
  function stop(){
    if(timer!==undefined){clearTimer(timer);timer=undefined;}
    previewPending=false;
    clearPulse();
  }
  function canPlay(){
    return Boolean(strength&&!doc.hidden);
  }
  function play(sample=false){
    clearPulse();
    const start=lastPulse=now();
    const peak=(sample?Math.max(strength,18):strength)/100;
    const hold=sample?310:65, width=sample?495:190;
    function tick(){
      frame=undefined;
      const elapsed=now()-start;
      if(!canPlay()||elapsed>=width){screen.style.removeProperty('filter');return;}
      const envelope=elapsed<hold?1:1-(elapsed-hold)/(width-hold);
      screen.style.filter='brightness('+(1-peak*envelope)+')';
      frame=requestFrame(tick);
    }
    tick();
    onPulse();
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
      if(!canPlay()||previewPending||now()-lastPulse<2000)return false;
      stop();
      previewPending=true;
      // Wait until the phone has scrolled back to the monitor and painted it.
      timer=setTimer(()=>{
        timer=undefined;previewPending=false;
        if(!canPlay())return;
        play(true);schedule();
      },500);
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
