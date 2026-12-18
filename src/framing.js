export const portraitMedia='(orientation: portrait)';
export const profileForOrientation=portrait=>portrait?'portrait':'landscape';
export function frameFor(profile,values){
  if(profile!=='portrait'&&profile!=='mobile')return {...values};
  const ratio=Number(values.aspectRatio)||.5625;
  return {...values,aspectRatio:Math.min(ratio,1/ratio)};
}
export const artworkFor=profile=>profile==='portrait'||profile==='mobile'?'portrait':'desktop';
export const initialImage=artwork=>
  new URL(artwork==='portrait'?'../assets/cafe-portrait.webp':'../assets/cafe.webp',import.meta.url).href;
