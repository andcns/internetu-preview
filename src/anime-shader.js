// The PBR textures, baked irradiance and colored practical lights remain intact.
// Only the diffuse illumination scalar is quantized, not the base-color artwork.
export const PRESETS=Object.freeze({
 standard:{strength:1,bands:6,softness:.01,highlights:.50,ink:.90,width:1},
 original:{strength:0,bands:4,softness:.10,highlights:1,ink:0,width:1},
 soft:{strength:.52,bands:5,softness:.24,highlights:.72,ink:.30,width:0.9},
 anime:{strength:.90,bands:3,softness:.09,highlights:.30,ink:.72,width:1.25},
 manga:{strength:1,bands:2,softness:.015,highlights:.12,ink:.95,width:1.8},
});
export function makeCelUniforms(){return {uCelStrength:{value:.90},uCelBands:{value:3},uCelSoftness:{value:.09},uCelHighlight:{value:.30}};}
export function celEligible(m){
 const name=m.name||'';
 return !!(m.isMeshStandardMaterial||m.isMeshPhysicalMaterial)&&!m.transparent&&
  !(m.emissive&&m.emissiveIntensity>0&&(m.emissive.r+m.emissive.g+m.emissive.b)>0.00001)&&
  !/poster|flyer|sticker|label|decal|screen|emiss|led_|lightstrip|illuminat/i.test(name);
}
export const CEL_UNIFORMS = `
uniform float uCelStrength;
uniform float uCelBands;
uniform float uCelSoftness;
uniform float uCelHighlight;`;
export const CEL_BODY = `
if (uCelStrength > 0.001) {
  vec3 celDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
  const vec3 celLuma = vec3(0.2126, 0.7152, 0.0722);
  float baseL = max(dot(diffuseColor.rgb, celLuma), 0.025);
  float irradiance = max(dot(celDiffuse, celLuma) / baseL, 0.0);
  // Compress dynamic range before stepping; invert after the band lookup.
  float key = irradiance / (irradiance + 0.45);
  float steps = max(1.0, uCelBands - 1.0);
  float stage = key * steps;
  float halfWidth = max(0.001, uCelSoftness * 0.5);
  float band = (floor(stage) + smoothstep(0.5-halfWidth, 0.5+halfWidth, fract(stage))) / steps;
  float stepped = 0.45 * min(band,0.92) / max(1.0-band,0.08);
  float ratio = clamp(stepped / max(irradiance, 0.001), 0.32, 1.85);
  // Hold the hue of the actual light and all albedo/normal-map detail.
  vec3 celSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
  outgoingLight = max(vec3(0.0), outgoingLight + uCelStrength *
     (celDiffuse * (ratio-1.0) + celSpecular * (uCelHighlight-1.0)));
}
`;
export function installCelShader(m,uniforms){
 if(!celEligible(m))return false;
 const old=m.onBeforeCompile; const oldKey=m.customProgramCacheKey.bind(m);
 m.onBeforeCompile=function(shader,renderer){
  old.call(this,shader,renderer);
  Object.assign(shader.uniforms,uniforms);
  shader.fragmentShader=CEL_UNIFORMS+'\n'+shader.fragmentShader;
  if(!shader.fragmentShader.includes('#include <opaque_fragment>'))throw new Error('Cel shader injection point unavailable');
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',CEL_BODY+'\n#include <opaque_fragment>');
 };
 const key=oldKey();m.customProgramCacheKey=()=>key+'|internet-cel-v1';
 m.needsUpdate=true;return true;
}
const VERTEX=`
 varying vec2 vUv;
 void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}
`;
const FRAGMENT=`
 uniform sampler2D sceneColor;
 uniform sampler2D sceneDepth;
 uniform vec2 invSize;
 uniform float camNear;
 uniform float camFar;
 uniform float inkWidth;
 uniform float inkAmount;
 varying vec2 vUv;
 float distanceAt(vec2 p){
   float d=texture2D(sceneDepth,clamp(p,vec2(0.0),vec2(1.0))).x;
   return camNear*camFar/(camFar-d*(camFar-camNear));
 }
 void main(){
   vec4 src=texture2D(sceneColor,vUv);
   vec2 t=invSize*inkWidth;
   float c=distanceAt(vUv);
   float l=distanceAt(vUv-vec2(t.x,0.0));
   float r=distanceAt(vUv+vec2(t.x,0.0));
   float u=distanceAt(vUv+vec2(0.0,t.y));
   float d=distanceAt(vUv-vec2(0.0,t.y));
   // Second-order depth differences avoid drawing every sloped wall or texture.
   float curvature=max(abs(l+r-2.0*c),abs(u+d-2.0*c))/max(c,0.12);
   float edge=smoothstep(0.004,0.028,curvature)*inkAmount;
   gl_FragColor=vec4(src.rgb*(1.0-edge),1.0);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
 }
`;
export function createOutlinePass(T,renderer,camera){
 const settings={ink:.72,width:1.25};
 const supported=renderer.extensions.has('EXT_color_buffer_float');
 let target=null,post=null,postCamera=null,material=null;
 const size=new T.Vector2();
 function initialise(){
  target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:true,stencilBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
  target.texture.colorSpace=T.LinearSRGBColorSpace;
  target.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
  target.depthTexture.minFilter=T.NearestFilter;target.depthTexture.magFilter=T.NearestFilter;
  material=new T.ShaderMaterial({vertexShader:VERTEX,fragmentShader:FRAGMENT,uniforms:{sceneColor:{value:target.texture},sceneDepth:{value:target.depthTexture},invSize:{value:new T.Vector2(1,1)},camNear:{value:camera.near},camFar:{value:camera.far},inkWidth:{value:1},inkAmount:{value:0}},depthTest:false,depthWrite:false,toneMapped:true});
  post=new T.Scene();const quad=new T.Mesh(new T.PlaneGeometry(2,2),material);quad.frustumCulled=false;post.add(quad);postCamera=new T.Camera();
 }
 return {supported,settings,render(scene,camera,enabled){
  if(!enabled||!supported||settings.ink<=0){renderer.setRenderTarget(null);renderer.render(scene,camera);return;}
  if(!target)initialise();
  renderer.getDrawingBufferSize(size);
  const w=Math.max(1,Math.round(size.x)),h=Math.max(1,Math.round(size.y));
  if(target.width!==w||target.height!==h){target.setSize(w,h);material.uniforms.invSize.value.set(1/w,1/h);}
  material.uniforms.inkWidth.value=settings.width*renderer.getPixelRatio();
  material.uniforms.inkAmount.value=settings.ink;
  renderer.setRenderTarget(target);renderer.render(scene,camera);
  renderer.setRenderTarget(null);renderer.render(post,postCamera);
 }};
}
