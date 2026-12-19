/**
 * CRT scan-out: one image source today, one output pass. Replace only
 * createImageScene() when a diorama needs to render to a texture.
 */
const vertex = 'attribute vec2 aPoint; varying vec2 screenUV; void main(){ screenUV=vec2(aPoint.x*.5+.5,.5-aPoint.y*.5); gl_Position=vec4(aPoint,0.,1.); }';

const frag = /* glsl */`
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 screenUV;
uniform sampler2D uScene;
uniform vec2 uViewport, uCover;
uniform vec4 uGeometry, uScan, uPhosphor, uSignal, uColour, uVignette, uGlass, uGlitch;
uniform vec3 uTint, uAnimation;
uniform vec2 uSeeds, uGlassExtra;
uniform float uCompare, uCoverFocusY;

float hash21(vec2 v) {
  vec3 p = fract(vec3(v.xyx) * .1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}
float field(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f*f*(3.-2.*f);
  return mix(mix(hash21(i),hash21(i+vec2(1.,0.)),f.x),
             mix(hash21(i+vec2(0.,1.)),hash21(i+1.),f.x),f.y);
}
vec2 curved(vec2 uv) {
  vec2 p = uv*2.-1.;
  vec2 q = p*(1.+vec2(uGeometry.x*p.y*p.y,uGeometry.y*p.x*p.x)
    +uGeometry.z*dot(p,p));
  return .5+.5*q/(1.+uGeometry.w);
}
vec2 sceneUV(vec2 uv) { return vec2(.5,uCoverFocusY)*(1.-uCover)+uv*uCover; }
vec3 sourceAt(vec2 uv) { return texture2D(uScene, clamp(sceneUV(uv),0.,1.)).rgb; }
float edge(float value, float range, float fade) {
  return 1.-smoothstep(range-fade, range+fade, value);
}

void main() {
  if (uCompare > .5) { gl_FragColor = vec4(sourceAt(screenUV),1.); return; }
  vec2 uv = curved(screenUV);
  vec2 px = screenUV*uViewport;
  float valid = edge(abs(uv.x-.5),.5,1.2/uViewport.x)*edge(abs(uv.y-.5),.5,1.2/uViewport.y);
  float activity = uGlitch.x;
  float split = uGlitch.w*activity;
  if (activity > 0.) {
    float band = floor(screenUV.y*16.);
    float stepValue = hash21(vec2(band,uSeeds.x+uGlitch.y));
    uv.x += (stepValue-.5)*uGlitch.z*activity * smoothstep(.56,.92,stepValue);
  }

  float aberration = uSignal.x*.011;
  vec3 c = sourceAt(uv);
  if (aberration > 0. || split > 0.) {
    vec2 offset = (screenUV-.5)*aberration+vec2(split,0.);
    c.r = sourceAt(uv+offset).r;
    c.b = sourceAt(uv-offset).b;
  }
  if (uPhosphor.z > 0.) {
    vec2 b = vec2(uPhosphor.w)/uViewport;
    vec3 blur = (sourceAt(uv+vec2(b.x,0.))+sourceAt(uv-vec2(b.x,0.))+
                 sourceAt(uv+vec2(0.,b.y))+sourceAt(uv-vec2(0.,b.y)))*.25;
    c += max(blur-.44,0.)*uPhosphor.z*.33;
  }

  float luma = dot(c,vec3(.2126,.7152,.0722));
  c = mix(vec3(luma), c, uColour.z);
  c = max(vec3(0.), (c-.5)*uColour.y+.5);
  c = pow(c,vec3(1./max(uColour.w,.1)))*uColour.x*uTint;

  if (uScan.z > 0.) {
    // Phase is in CSS pixels rather than drawing buffer pixels.
    float row = abs(fract(px.y/uScan.y)-.5)*2.;
    float line = 1.-smoothstep(max(0.,uScan.x-uScan.w*.35), min(1.1,uScan.x+uScan.w*.35+.025), row);
    c *= 1.-uScan.z*.54*line;
  }
  if (uPhosphor.y > 0.) {
    float phase = fract(px.x/uPhosphor.x);
    vec3 mask = .75+.25*cos(6.2831853*(phase-vec3(.167,.5,.833)));
    c *= mix(vec3(1.),mask,uPhosphor.y);
  }
  if (uSignal.y > 0.) {
    float n = hash21(floor(px/uSignal.z)+ vec2(uAnimation.y+uSeeds.x, uAnimation.y*.31));
    c += (n-.5)*uSignal.y*.12;
  }
  if (uSignal.w > 0.) {
    float wave = sin(screenUV.y*105. - uAnimation.x*2.)*.5+.5;
    float bar = smoothstep(.79,.99, wave);
    c *= 1.-bar*uSignal.w*.10;
  }
  if (uVignette.y > 0.) {
    vec2 p = abs(screenUV*2.-1.);
    float d = length(pow(p,vec2(1.6)))*.78;
    float v = smoothstep(uVignette.x, uVignette.x+max(.02,uVignette.z),d);
    c *= 1.-v*uVignette.y*.78;
  }
  c *= valid;

  // Glass is after signal and lives in physical screen coordinates: it
  // neither moves with the scene nor shifts during glitch displacement.
  if (uGlass.x > 0.) {
    vec2 dirtUV = screenUV * vec2(uGlass.y*.94, uGlass.y*.76);
    vec2 seed = vec2(uSeeds.y,uSeeds.y*.63);
    float d = max(0.,field(dirtUV+seed)*.78 + field(dirtUV*2.37+seed)*.22 - .49);
    c = mix(c,vec3(.24,.20,.17),d*uGlass.x*.38);
  }
  if (uGlass.z > 0.) {
    vec2 cell = floor(px/5.);
    vec2 jitter = vec2(hash21(cell+uSeeds.y),hash21(cell+uSeeds.y+52.));
    float point = 1.-smoothstep(.07,.24,length(fract(px/5.)-(.25+jitter*.5)));
    float sampleMask = step(1.-uGlass.z*.095, hash21(cell+uSeeds.y+138.));
    c += vec3(.055,.049,.041)*point*sampleMask;
  }
  if (uGlass.w > 0.) {
    vec2 p = screenUV - vec2(.025,.045);
    float soft = uGlassExtra.x;
    float mainReflection = exp(-dot(p*vec2(1.7,4.4),p*vec2(1.7,4.4))/max(.055,soft*.62));
    float streak = abs(screenUV.y+.24*screenUV.x-.115);
    float reflection = mainReflection*.18 + (1.-smoothstep(.01,.02+soft*.20,streak))*.038*(1.-screenUV.x);
    c += reflection*uGlass.w*vec3(.77,.88,1.);
  }
  gl_FragColor = vec4(clamp(c,0.,1.),1.);
}`;

function compile(gl, type, shader) {
  const handle = gl.createShader(type);
  gl.shaderSource(handle, shader);
  gl.compileShader(handle);
  if (!gl.getShaderParameter(handle,gl.COMPILE_STATUS)) {
    const message = gl.getShaderInfoLog(handle);
    gl.deleteShader(handle);
    throw Error(message || 'Shader failed to compile');
  }
  return handle;
}

function makePass(canvas) {
  const attrs = { alpha:false, antialias:false, depth:false, stencil:false, powerPreference:'default' };
  // WebGL2 demands modern GLSL syntax. Generate the 300-es version so the
  // implementation can still fall back to WebGL1 without duplicating equations.
  const gl2 = canvas.getContext('webgl2',attrs);
  const gl = gl2 || canvas.getContext('webgl',attrs);
  if (!gl) throw Error('WebGL unavailable');
  const vSrc = gl2 ? '#version 300 es\n'+vertex.replace('attribute','in').replace('varying','out') : vertex;
  const fSrc = gl2 ? '#version 300 es\n'+frag.replace('varying','in')
    .replace('in vec2 screenUV;','in vec2 screenUV;\nout vec4 outColour;')
    .replaceAll('texture2D','texture').replaceAll('gl_FragColor','outColour') : frag;
  const vs = compile(gl,gl.VERTEX_SHADER,vSrc);
  const fs = compile(gl,gl.FRAGMENT_SHADER,fSrc);
  const program = gl.createProgram();
  gl.attachShader(program,vs);
  gl.attachShader(program,fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const positions = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,positions);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const index = gl.getAttribLocation(program,'aPoint');
  gl.enableVertexAttribArray(index);
  gl.vertexAttribPointer(index,2,gl.FLOAT,false,0,0);
  const uniforms = Object.fromEntries(Object.keys({
    Scene:0,Viewport:0,Cover:0,CoverFocusY:0,Geometry:0,Scan:0,Phosphor:0,Signal:0,Colour:0,
    Vignette:0,Glass:0,Glitch:0,Tint:0,Animation:0,Seeds:0,GlassExtra:0,Compare:0
  }).map(key=>[key,gl.getUniformLocation(program,'u'+key)]));
  gl.uniform1i(uniforms.Scene,0);
  return {gl,positions,program,uniforms};
}

function createImageScene(gl,image) {
  const texture = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,image);
  return {texture,aspect:(image.naturalWidth||image.width)/(image.naturalHeight||image.height),width:image.naturalWidth||image.width,height:image.naturalHeight||image.height};
}

const minmax = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const coverFactors = (viewportAspect, sceneAspect) => viewportAspect > sceneAspect ?
  [1,sceneAspect/viewportAspect] : [viewportAspect/sceneAspect,1];

function geometry(v) {
  if (v.geometryEnabled === false) return [0,0,0,0];
  return [(.12)*(+v.curvatureX||0),(.12)*(+v.curvatureY||0),.12*(+v.barrel||0),.24*(+v.overscan||0)];
}

/** Maps display UVs to a stable underlying artwork point, excluding transient glitches. */
export function mapSceneUV(x,y,viewportAspect,sceneAspect,values={},compare=false,coverFocusY=.5) {
  let u=x,w=y;
  if(x<0||x>1||y<0||y>1) return null;
  if(!compare) {
    const [cx,cy,barrel,overscan]=geometry(values);
    const s=x*2-1,t=y*2-1,r=barrel*(s*s+t*t);
    u=.5+.5*s*(1+cx*t*t+r)/(1+overscan);
    w=.5+.5*t*(1+cy*s*s+r)/(1+overscan);
    if(u<0||u>1||w<0||w>1) return null;
  }
  const [mx,my]=coverFactors(viewportAspect,sceneAspect);
  return {x:.5*(1-mx)+u*mx,y:minmax(coverFocusY,0,1)*(1-my)+w*my};
}

function tintCss(hex) {
  return typeof hex==='string' && /^#[0-9a-f]{6}$/i.test(hex)
    ? [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255) : [1,1,1];
}

export function createRenderer({canvas,fallback,imageUrl,onStatus=()=>{}}) {
  let pass, scene, destroyed=false, raf=0, wake=0, lastFrame=0, force=true;
  let v={}, compare=false, reducedMotion=false, cropFocusY=.5, glitchAt=-Infinity, glitchEvent=0;
  let nextGlitch=Infinity;
  let img, live=false, sourceVersion=0, available=true;
  const now=()=>performance.now()/1000;
  const request=()=>{ if(!raf&&!destroyed&&scene&&!document.hidden) raf=requestAnimationFrame(draw); };
  const stableSeconds=()=> Math.max(.7,60/Math.max(.001,Number(v.glitchFrequency)||0));
  const mayGlitch=()=> !reducedMotion&&!compare&&v.glitchEnabled!==false&&(Number(v.glitchIntensity)||0)>0;
  function schedule() {
    clearTimeout(wake);
    wake=0;
    if(!scene||destroyed||document.hidden||!Number.isFinite(nextGlitch)||!mayGlitch()||!(v.glitchFrequency>0))return;
    wake=setTimeout(()=>{wake=0; request();},Math.max(10,(nextGlitch-now())*1000));
  }
  const manual=()=>{
    if(!mayGlitch()||!scene) return false;
    const t=now();
    if(t-glitchAt<Math.max(.65,Number(v.glitchDuration)||.35))return false;
    glitchAt=t; glitchEvent++; force=true; request();
    return true;
  };
  function showFallback(reason='fallback') {
    canvas.style.display='none';
    if(fallback) fallback.style.display='block';
    onStatus(reason);
  }
  function init() {
    if(destroyed||!(img?.naturalWidth||(live&&img?.width)))return;
    try {
      if(!available&&!pass) return showFallback();
      pass??=makePass(canvas);
      const next=createImageScene(pass.gl,img);
      if(scene) pass.gl.deleteTexture(scene.texture);
      scene=next;
      canvas.style.display='';
      if(fallback)fallback.style.display='none';
      onStatus('webgl');
      nextGlitch=now()+stableSeconds();
      force=true; request(); schedule();
    }catch(error){
      console.warn('CRT pass unavailable:',error);
      available=false;
      pass=scene=null;
      showFallback();
    }
  }
  function setPreparedSource(candidate){
    if(destroyed||!candidate?.naturalWidth)return;
    ++sourceVersion;
    img=candidate;live=false;
    if(fallback)fallback.src=candidate.src;
    init();
  }
  function setSource(url) {
    if(destroyed||!url) return;
    const version=++sourceVersion;
    const candidate=new Image();
    if(!scene&&fallback) fallback.src=url;
    candidate.onload=()=>{
      if(destroyed||version!==sourceVersion) return;
      img=candidate;live=false;
      if(fallback) fallback.src=url;
      init();
    };
    candidate.onerror=()=>{
      if(destroyed||version!==sourceVersion) return;
      if(scene) onStatus('webgl'); else showFallback();
    };
    candidate.src=url;
  }
  // The 2.5D compositor paints one already-framed canvas. Reuse its texture
  // between updates; scanlines, shadowing and glass are still screen-space.
  function setLiveSource(source){
    if(destroyed||!source?.width)return;
    if(!live||img!==source){++sourceVersion;img=source;live=true;init();return;}
    if(!scene||!pass){if(available)init();return;}
    const {gl}=pass;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D,scene.texture);
    if(scene.width!==source.width||scene.height!==source.height){
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,source);
      scene.width=source.width;scene.height=source.height;scene.aspect=source.width/source.height;
    }else{
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGB,gl.UNSIGNED_BYTE,source);
    }
    force=true;request();
  }
  function draw(ms){
    raf=0;
    if(!scene||!pass||destroyed||document.hidden) return;
    const t=ms/1000;
    if(mayGlitch()&&v.glitchFrequency>0&&t>=nextGlitch){
      glitchAt=t; glitchEvent++;
      nextGlitch=t+stableSeconds()*(.84+((Number(v.signalSeed)||1)*.017+glitchEvent*.41)% .32);
    }
    const duration=minmax(Number(v.glitchDuration)||.33,.12,2.5);
    const progress=(t-glitchAt)/duration;
    let glitched=mayGlitch()&&progress>=0&&progress<1;
    const animated=!compare&&!reducedMotion&&v.signalEnabled!==false&&
      (v.noiseIntensity>0&&v.noiseSpeed>0||v.interference>0);
    if(glitched||animated) request();
    else schedule();
    // Render at most 30 Hz on time-based effects; new control values render on the next frame.
    if(!force&&ms-lastFrame<31){request();return;}
    force=false; lastFrame=ms;
    const {gl,uniforms:u}=pass;
    const bounds=canvas.getBoundingClientRect();
    const w=Math.max(1,bounds.width), h=Math.max(1,bounds.height);
    const factor=Math.min(window.devicePixelRatio||1,1.75,1600/w,1100/h,Math.sqrt(1500000/(w*h)));
    const rw=Math.max(1,Math.round(w*factor)),rh=Math.max(1,Math.round(h*factor));
    if(canvas.width!==rw||canvas.height!==rh){canvas.width=rw; canvas.height=rh;}
    gl.viewport(0,0,rw,rh);
    gl.uniform2f(u.Viewport,w,h);
    gl.uniform2fv(u.Cover,coverFactors(w/h,scene.aspect));
    gl.uniform1f(u.CoverFocusY,cropFocusY);
    gl.uniform4fv(u.Geometry,geometry(v));
    const get=(k,def=0)=>Number.isFinite(Number(v[k]))?Number(v[k]):def;
    const on=key=>v[key]!==false;
    gl.uniform4f(u.Scan,minmax(get('scanWidth',.35),0,1),Math.max(1,get('scanSpacing',3)),
      on('scanEnabled')?get('scanIntensity'):0,get('scanSoftness',.5));
    gl.uniform4f(u.Phosphor,Math.max(1,get('phosphorScale',3)),on('phosphorEnabled')?get('phosphorIntensity'):0,
      on('phosphorEnabled')?get('glowIntensity'):0,get('glowRadius',5));
    gl.uniform4f(u.Signal,on('signalEnabled')?get('aberration'):0,on('signalEnabled')?get('noiseIntensity'):0,
      Math.max(1,get('noiseScale',2)),on('signalEnabled')?get('interference'):0);
    gl.uniform4f(u.Colour,...(on('colourEnabled')?['brightness','contrast','saturation','gamma'].map(k=>get(k,1)):[1,1,1,1]));
    gl.uniform3fv(u.Tint,on('colourEnabled')?tintCss(v.tint):[1,1,1]);
    gl.uniform4f(u.Vignette,minmax(get('vignetteSize',.45),0,1),on('vignetteEnabled')?get('vignetteIntensity'):0,
      get('vignetteSoftness',.45),0);
    gl.uniform4f(u.Glass,on('glassEnabled')?get('dirtIntensity'):0,get('dirtScale',12),
      on('glassEnabled')?get('dustDensity'):0,on('glassEnabled')?get('reflectionIntensity'):0);
    gl.uniform2f(u.GlassExtra,get('reflectionSoftness',.45),0);
    // Reduce random seeds to manageable floating-point coordinates on mobile.
    const modSeed=(n,s)=>((n*s)%2819)*.0347;
    gl.uniform2f(u.Seeds,modSeed(get('signalSeed',1),47.23),modSeed(get('dirtSeed',2),79.13));
    gl.uniform3f(u.Animation,reducedMotion?0:t%4096,reducedMotion?0:Math.floor((t%4096)*get('noiseSpeed')*10),0);
    const envelope=glitched?Math.sin(Math.PI*progress):0;
    gl.uniform4f(u.Glitch,envelope*get('glitchIntensity'),glitchEvent%259,get('glitchDisplacement')*.17,get('glitchSplit')*.028);
    gl.uniform1f(u.Compare,compare?1:0);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }
  function lost(e) {
    e.preventDefault();
    cancelAnimationFrame(raf);raf=0; clearTimeout(wake);
    pass=scene=null;
    showFallback();
  }
  const observer = typeof ResizeObserver==='function' ? new ResizeObserver(()=>{force=true; request();}) : null;
  observer?.observe(canvas);
  const resized=()=>{force=true;request();};
  const visibility=()=>{
    if(document.hidden){cancelAnimationFrame(raf);raf=0;clearTimeout(wake);}
    else {nextGlitch=now()+stableSeconds();force=true;request();schedule();}
  };
  canvas.addEventListener('webglcontextlost',lost);
  const restored=()=>{available=true;init();};
  canvas.addEventListener('webglcontextrestored',restored);
  window.addEventListener('resize',resized);
  document.addEventListener('visibilitychange',visibility);
  if(fallback){if(imageUrl)fallback.src=imageUrl;fallback.style.display='block';}
  onStatus('loading');
  setSource(imageUrl);
  return {
    setSource,setPreparedSource,setLiveSource,
    update(values,{compare:raw=false,reducedMotion:reduce=false,coverFocusY=.5}={}){
      const scheduleChanged=values.glitchFrequency!==v.glitchFrequency || compare!==raw || reducedMotion!==reduce ||
        values.glitchEnabled!==v.glitchEnabled;
      v=values;compare=raw;reducedMotion=reduce;cropFocusY=minmax(coverFocusY,0,1);
      if(scheduleChanged){nextGlitch=now()+stableSeconds();schedule();}
      if(!mayGlitch()) glitchAt=-Infinity;
      force=true;request();
    },
    glitch:manual,
    mapPointer(clientX,clientY){
      const rect=(scene?canvas:(fallback||canvas)).getBoundingClientRect();
      if(!rect.width||!rect.height)return null;
      return mapSceneUV((clientX-rect.left)/rect.width,(clientY-rect.top)/rect.height,
        rect.width/rect.height,scene?.aspect||(live?img?.width/img?.height:img?.naturalWidth/img?.naturalHeight)||1,v,compare||!scene,cropFocusY);
    },
    destroy(){
      destroyed=true;
      cancelAnimationFrame(raf);clearTimeout(wake);
      observer?.disconnect();window.removeEventListener('resize',resized);
      document.removeEventListener('visibilitychange',visibility);
      canvas.removeEventListener('webglcontextlost',lost);
      canvas.removeEventListener('webglcontextrestored',restored);
      if(pass){
        scene&&pass.gl.deleteTexture(scene.texture);
        pass.gl.deleteBuffer(pass.positions);
        pass.gl.deleteProgram(pass.program);
      }
    },
  };
}
