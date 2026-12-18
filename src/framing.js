export const phoneMedia='(max-width: 860px), (pointer: coarse) and (max-height: 560px)';
export function frameFor(profile, values) {
  if(profile!=='mobile') return {...values};
  const ratio=Number(values.aspectRatio)||.5625;
  const long=Math.max(ratio,1/ratio);
  return {...values,aspectRatio:values.orientation==='landscape'?long:1/long};
}
export const artworkFor=(profile,values)=>
  profile==='mobile'&&values.orientation!=='landscape'?'portrait':'desktop';
export const initialImage=(artwork)=>
  new URL(artwork==='portrait'?'../assets/cafe-portrait.webp':'../assets/cafe.webp',import.meta.url).href;
