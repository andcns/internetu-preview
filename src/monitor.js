export function styleMonitor(monitor,p,before=false,sourceRatio=1.77683){
 for (const [name,value] of Object.entries({
  frame:p.frameColour,edge:p.frameWidth+'px',outer:p.outerRadius+'px',bevel:p.bevelWidth+'px',depth:p.bevelDepth,
  shadow:p.innerShadow,corner:(p.geometryEnabled===false ? 0 : p.cornerRadius)+'px',ratio:p.aspectRatio
 })) monitor.style.setProperty('--'+name,value);
 monitor.classList.toggle('bezel-off',p.bezelEnabled===false || before);
 monitor.classList.toggle('raw',before);
 const v=(enabled,key,neutral)=>p[enabled]===false?neutral:p[key];
 for (const [name,value] of Object.entries({
   'lite-bright':v('colourEnabled','brightness',1), 'lite-contrast':v('colourEnabled','contrast',1),
   'lite-saturation':v('colourEnabled','saturation',1), 'lite-scale':1+v('geometryEnabled','overscan',0)*.24,
   'lite-scan':v('scanEnabled','scanIntensity',0)*.56, 'lite-spacing':p.scanSpacing+'px',
   'lite-soft':p.scanSoftness*.7+'px', 'lite-line':Math.max(.5,p.scanSpacing*p.scanWidth)+'px',
   'lite-phosphor':v('phosphorEnabled','phosphorIntensity',0)*.25, 'lite-phosphor-scale':p.phosphorScale+'px',
   'lite-vignette':v('vignetteEnabled','vignetteIntensity',0)*.85,
   'lite-vignette-size':(34+p.vignetteSize*50)+'%',
   'lite-vignette-edge':(90+p.vignetteSoftness*24)+'%',
   'lite-reflect':v('glassEnabled','reflectionIntensity',0)*.44
 })) monitor.style.setProperty('--'+name,value);
 if(before) {monitor.style.setProperty('--corner','0px');monitor.style.setProperty('--ratio',String(sourceRatio));}
}
