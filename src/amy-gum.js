// A 7.5-second loop with a 3.75-second stepped animation at 8 fps.
export const GUM_FPS=8;
export const GUM_SCALE=3.5;
export const GUM_PERIOD=7.5;
export function gumFrame(seconds){
 const frame=Math.floor(Math.max(0,seconds)*GUM_FPS)%(GUM_PERIOD*GUM_FPS);
 if(frame<8||frame>=30)return {stage:'idle',frame:0};
 if(frame<14)return {stage:'small',frame:0};
 if(frame<20)return {stage:'medium',frame:0};
 if(frame<26)return {stage:'big',frame:0};
 return {stage:'pop',frame:frame-26};
}
function canvas(w,h){
 const c=document.createElement('canvas');c.width=w;c.height=h;return c;
}
// Composite only the edited mouth region, retaining the approved original
// artwork and its existing cutout everywhere else.
function mouthTexture(T,original,edited){
 const c=canvas(1024,1536),ctx=c.getContext('2d');
 ctx.drawImage(original.image,0,0,1024,1536);
 const patch=canvas(100,100),p=patch.getContext('2d');
 p.drawImage(edited.image,440,178,100,100,0,0,100,100);
 const mask=p.createRadialGradient(50,50,31,50,50,43);
 mask.addColorStop(0,'rgba(255,255,255,1)');mask.addColorStop(1,'rgba(255,255,255,0)');
 p.globalCompositeOperation='destination-in';p.fillStyle=mask;p.fillRect(0,0,100,100);
 ctx.save();ctx.translate(440,178);ctx.globalCompositeOperation='destination-out';
 const removal=ctx.createRadialGradient(50,50,31,50,50,43);
 removal.addColorStop(0,'rgba(255,255,255,1)');removal.addColorStop(1,'rgba(255,255,255,0)');
 ctx.fillStyle=removal;ctx.fillRect(0,0,100,100);ctx.restore();
 ctx.globalCompositeOperation='lighter';ctx.drawImage(patch,440,178);ctx.globalCompositeOperation='source-over';
 const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=2;
 return texture;
}
function paintBubble(ctx,r,profile=false){
 const x=profile?80+r*.78:80-r*.28,y=profile?80+r*.12:80+r*.38;
 ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);
 ctx.fillStyle='#ed83ac';ctx.fill();ctx.strokeStyle='#9e4a73';ctx.lineWidth=1.9;ctx.stroke();
 ctx.beginPath();ctx.ellipse(x-r*.11,y-r*.19,r*.77,r*.65,-.35,0,Math.PI*2);
 ctx.fillStyle='#f6a9c7';ctx.fill();
 ctx.beginPath();ctx.ellipse(x-r*.36,y-r*.48,r*.22,r*.15,-.5,0,Math.PI*2);
 ctx.fillStyle='#ffe1ed';ctx.fill();
 ctx.beginPath();ctx.arc(x,y,r*.83,.25,1.65);ctx.strokeStyle='#fbb0cf';ctx.lineWidth=1.4;ctx.stroke();
}
function paintPop(ctx,frame,profile=false){
 const t=frame/4;
 // Irregular pink gum flecks and a short broken ring. All in the same
 // texture, so the pop costs just one quad, not individual particles.
 const x=profile?100:71,y=profile?84:92;
 for(let i=0;i<10;i++){
  const a=(i/10)*Math.PI*2+(i%2)*.18;
  const d=20+t*(31+(i%3)*6);
  ctx.save();ctx.translate(x+Math.cos(a)*d,y+Math.sin(a)*d+10*t*t);
  ctx.rotate(a+.8);ctx.globalAlpha=1-t;
  ctx.fillStyle=i%3===0?'#ffd2e5':i%3===1?'#f794ba':'#d45c91';
  const n=4+(i%3)*2;ctx.beginPath();
  ctx.moveTo(-n*.5,-n*.24);ctx.lineTo(n*.75,-n*.1);ctx.lineTo(n*.07,n*.53);ctx.closePath();ctx.fill();
  ctx.restore();
 }
 if(frame===0){ctx.save();ctx.strokeStyle='#ffb9d8';ctx.lineWidth=2;for(let i=0;i<5;i++){ctx.beginPath();ctx.arc(x,y,30,i*1.26,i*1.26+.62);ctx.stroke();}ctx.restore();}
}
// For the right view only, intersect the camera ray with Andrei's posed quad.
// Sample his source alpha at the intersected point: the gum and Amy must
// disappear behind his opaque silhouette, regardless of billboard depth.
function maskBehindActor(T,material,occluder){
 const map=occluder.material.map;
 if(!map)return;
 occluder.updateWorldMatrix(true,false);
 const uniforms={
  uAmyOccluderInverse:{value:new T.Matrix4().copy(occluder.matrixWorld).invert()},
  uAmyOccluderSize:{value:new T.Vector2(occluder.geometry.parameters.width,occluder.geometry.parameters.height)},
  uAmyOccluderMap:{value:map}
 };
 const prior=material.onBeforeCompile;
 material.onBeforeCompile=function(shader,renderer){
  prior.call(this,shader,renderer);
  Object.assign(shader.uniforms,uniforms);
  shader.vertexShader='varying vec3 vAmyMaskWorld;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
   vAmyMaskWorld=(modelMatrix*vec4(transformed,1.0)).xyz;`);
  shader.fragmentShader=`varying vec3 vAmyMaskWorld;
   uniform mat4 uAmyOccluderInverse;
   uniform vec2 uAmyOccluderSize;
   uniform sampler2D uAmyOccluderMap;
  `+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>',`#include <alphatest_fragment>
   vec3 amyRayOrigin=(uAmyOccluderInverse*vec4(cameraPosition,1.0)).xyz;
   vec3 amyRayPoint=(uAmyOccluderInverse*vec4(vAmyMaskWorld,1.0)).xyz;
   vec3 amyRay=amyRayPoint-amyRayOrigin;
   if(abs(amyRay.z)>0.00001){
    float amyHit=-amyRayOrigin.z/amyRay.z;
    vec2 amyMaskUV=(amyRayOrigin.xy+amyRay.xy*amyHit)/uAmyOccluderSize+0.5;
    if(amyHit>0.0&&all(greaterThanEqual(amyMaskUV,vec2(0.0)))&&all(lessThanEqual(amyMaskUV,vec2(1.0)))){
     if(texture2D(uAmyOccluderMap,amyMaskUV).a>=0.12)discard;
    }
   }`);
 };
 material.customProgramCacheKey=()=> 'amy-right-alpha-occlusion-v1';
 material.needsUpdate=true;
}
export function installAmyGum(T,spec,anchor,material,original,edited,floorY){
 if(original&&edited){material.map=mouthTexture(T,original,edited);material.needsUpdate=true;}
 const c=canvas(160,160),ctx=c.getContext('2d'),tex=new T.CanvasTexture(c);
 tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=2;
 // Alpha-tested gum pixels must write depth so the post-process ink pass
 // reads the bubble surface, not the face silhouette behind it.
 const gumMat=new T.MeshBasicMaterial({map:tex,color:spec.tint,transparent:true,alphaTest:.12,depthTest:true,depthWrite:true,side:T.DoubleSide});
 const s=spec.height/(spec.sourceHeight??1536);
 const [mouthX,mouthY]=spec.gumMouth??[503,216];
 const gum=new T.Mesh(new T.PlaneGeometry(160*s*GUM_SCALE,160*s*GUM_SCALE),gumMat);
 gum.name='Amy stepped bubblegum and pop';
 gum.position.set((mouthX-spec.anchorX)*s,floorY+(spec.feetY-mouthY)*s,.008);
 gum.visible=false;gum.renderOrder=2;anchor.add(gum);
 let started=null,last='';
 return {setOccluder(occluder){if(spec.gumProfile){maskBehindActor(T,gumMat,occluder);maskBehindActor(T,material,occluder);}},update(visible,now){
  if(!visible){started=null;last='';gum.visible=false;return;}
  if(started===null)started=now;
  const f=gumFrame((now-started)/1000),key=f.stage+':'+f.frame;
  if(key===last)return;last=key;
  gum.visible=f.stage!=='idle';
  if(!gum.visible)return;
  ctx.clearRect(0,0,160,160);
  if(f.stage==='pop')paintPop(ctx,f.frame,spec.gumProfile);
  else paintBubble(ctx,{small:13,medium:22,big:32}[f.stage],spec.gumProfile);
  tex.needsUpdate=true;
 }};
}
