// A single brief dim-and-recover pulse, independent of signal glitches.
export function createFlicker(screen,{
  random=Math.random,setTimer=setTimeout,clearTimer=clearTimeout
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

  let timer, pulse, strength=0, min=6, max=12;
  function stop(){
    if(timer!==undefined){clearTimer(timer);timer=undefined;}
    pulse?.cancel();
    pulse=undefined;
  }
  function schedule(){
    if(!strength||doc.hidden||!shade.animate)return;
    timer=setTimer(()=>{
      timer=undefined;
      if(doc.hidden||!strength)return;
      pulse?.cancel();
      pulse=shade.animate([
        {opacity:0,offset:0},
        {opacity:strength/100,offset:.16},
        {opacity:strength*.25/100,offset:.56},
        {opacity:0,offset:1}
      ],{duration:165});
      schedule();
    },1000*(min+(max-min)*random()));
  }
  doc.addEventListener('visibilitychange',()=>{stop();schedule();});

  return {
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
