import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {KTX2Loader} from 'three/addons/loaders/KTX2Loader.js';
import {makeCelUniforms,installCelShader,createOutlinePass,PRESETS} from './anime-shader.js';
import {setupParallax} from './parallax.js?v=2';
import {addCentreCharacters} from './centre-characters.js?v=20';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
const $=s=>document.querySelector(s),stage=$('#stage'),mobile=matchMedia('(pointer: coarse)').matches; const renderer=new THREE.WebGLRenderer({antialias:!mobile,powerPreference:'high-performance'});
renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;stage.prepend(renderer.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color(0x090b09);renderer.setClearColor(0x090b09,1);const camera=new THREE.PerspectiveCamera(64,1,.03,80);
const views={room:[[0,1.65,6.95],[0,1.5,-1.6],64],left:[[-0.67,1.55,4.65],[-2.28,1.04,2.70],60],right:[[0.67,1.55,4.18],[2.30,1.04,2.24],60],back:[[-.25,1.55,1.8],[.36,1.06,-.87],50]};
let view='room',pointer=new THREE.Vector2(),target=new THREE.Vector3(...views.room[1]);camera.position.set(...views.room[0]);camera.lookAt(target);
function resize(){const r=stage.getBoundingClientRect();renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,mobile?1.5:2));renderer.setSize(r.width,r.height,false);camera.aspect=r.width/r.height;camera.updateProjectionMatrix();}new ResizeObserver(resize).observe(stage);resize();
const viewCycle=['room','right','back','left'];
const viewNames={room:'centre',right:'right PCs',back:'lounge',left:'left PCs'};
const arrows=[...document.querySelectorAll('[data-step]')];
function nextView(current,step){return viewCycle[(viewCycle.indexOf(current)+step+viewCycle.length)%viewCycle.length];}
function syncArrows(){for(const b of arrows){const dest=nextView(view,Number(b.dataset.step));b.setAttribute('aria-label','Look towards '+viewNames[dest]);b.title='Look towards '+viewNames[dest];}}
arrows.forEach(b=>b.onclick=()=>{view=nextView(view,Number(b.dataset.step));syncArrows();});
syncArrows();
const motionControl=setupParallax({stage,pointer,mobile,enabled:$('#motion'),button:$('#tilt'),status:$('#tilt-status'),label:$('#motion-label')});
renderer.domElement.style.filter='brightness(1.12)';$('#crt').classList.add('on');
const loading=new KTX2Loader().setTranscoderPath('https://cdn.jsdelivr.net/npm/three@0.180.0/examples/jsm/libs/basis/').detectSupport(renderer).setWorkerLimit(2);const loader=new GLTFLoader().setKTX2Loader(loading).setMeshoptDecoder(MeshoptDecoder);
await MeshoptDecoder.ready;
const checked=async (url)=>{const r=await fetch(url);if(!r.ok)throw new Error(`HTTP ${r.status} while loading ${url}`);return r;};
const assetRoot=new URL('../assets/',import.meta.url);const rig=await (await checked(new URL('lighting.json',assetRoot))).json();
const manifest=await (await checked(new URL('asset.json',assetRoot))).json();
const buffer=new Uint8Array(manifest.bytes);let loaded=0;
for(const part of manifest.parts){
 const r=await checked(new URL(part.file,assetRoot));const reader=r.body.getReader();const before=loaded;
 while(true){const {done,value}=await reader.read();if(done)break;buffer.set(value,loaded);loaded+=value.byteLength;$('#progress').value=100*loaded/manifest.bytes;$('#error').textContent=`Downloaded ${(loaded/1e6).toFixed(1)} / ${(manifest.bytes/1e6).toFixed(1)} MB`;}
 if(loaded-before!==part.bytes)throw new Error('Incomplete model chunk: '+part.file);
}
if(loaded!==manifest.bytes||new DataView(buffer.buffer).getUint32(0,true)!==0x46546c67)throw new Error('Invalid GLB data');
$('#status').textContent='DECODING CAFÉ…';$('#error').textContent='Transcoding textures and geometry. This can take several seconds on a phone.';
const gltf=await loader.parseAsync(buffer.buffer,assetRoot.href);
scene.add(gltf.scene);
const uniforms=makeCelUniforms();let celMaterials=0;
let mapped=0,multiply=0;const mats=new Set();gltf.scene.traverse(o=>{if(o.isMesh){const materials=[].concat(o.material);for(const m of materials)mats.add(m);}});
for(const m of mats){const data=m.userData;const lm=data.INTERNETU_lightmap;if(lm){const tex=await gltf.parser.getDependency('texture',lm.ambientTexture);m.lightMap=tex.clone();m.lightMap.channel=lm.texCoord;m.lightMap.colorSpace=THREE.NoColorSpace;m.lightMap.needsUpdate=true;m.lightMapIntensity=lm.decodeScale*3.14159265;m.aoMapIntensity=0.0;mapped++;}if(data.INTERNETU_web_blending==='multiply'){// Multiply only RGB. Preserve framebuffer coverage: multiplying destination alpha revealed the loading artwork underneath.
m.transparent=true;m.depthWrite=false;m.toneMapped=false;m.forceSinglePass=true;
m.blending=THREE.CustomBlending;m.blendSrc=THREE.DstColorFactor;m.blendDst=THREE.ZeroFactor;m.blendEquation=THREE.AddEquation;
m.blendSrcAlpha=THREE.ZeroFactor;m.blendDstAlpha=THREE.OneFactor;m.blendEquationAlpha=THREE.AddEquation;
m.polygonOffset=true;m.polygonOffsetFactor=-1;m.polygonOffsetUnits=-1;
m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>','outgoingLight = mix(vec3(1.0), diffuseColor.rgb, diffuseColor.a);\ndiffuseColor.a = 1.0;\n#include <opaque_fragment>');};
m.customProgramCacheKey=()=> 'internet-multiply-rgb-only-v2';multiply++;}if(installCelShader(m,uniforms))celMaterials++;if(m.transmission>0)m.transmission=0;m.needsUpdate=true;}
const sceneFill=new THREE.HemisphereLight(0xadb7aa,0x2b3023,1.76);scene.add(sceneFill);
const dynamic=new THREE.Group();scene.add(dynamic);
for(const l of rig.lights){if(l.hidden||l.role==='disabled'||l.role==='baked_ambient'||l.name.includes('bounce_fill'))continue;const color=new THREE.Color(...l.colorLinear);if(l.role==='dynamic_neon'){const n=l.name.includes('left')||l.name.includes('right')?3:2;for(let i=0;i<n;i++){const p=new THREE.PointLight(color,7,5,1.7);p.position.set(...l.position);if(n===3)p.position.z+=(i-1)*2.3;else p.position.x+=(i-.5)*2.8;dynamic.add(p);}}else{const p=new THREE.PointLight(color,l.role==='dynamic_crt'?1.35:2.3,2.4,1.7);p.position.set(...l.position);dynamic.add(p);}}
const centreCharacters=await addCentreCharacters(THREE,scene,gltf.scene,assetRoot);
const outline=createOutlinePass(THREE,renderer,camera);
const standard=PRESETS.standard;uniforms.uCelStrength.value=standard.strength;uniforms.uCelBands.value=standard.bands;uniforms.uCelSoftness.value=standard.softness;uniforms.uCelHighlight.value=standard.highlights;outline.settings.ink=standard.ink;outline.settings.width=standard.width;
renderer.info.autoReset=false;
function draw(){renderer.info.reset();outline.render(scene,camera,outline.supported);}
renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();stage.classList.add('failed');$('#loading').style.display='grid';$('#status').textContent='GPU CONTEXT LOST';$('#error').textContent='Conexiune pierdută. Reload or view the café image.';$('#fallback').hidden=false;});$('#status').textContent='INITIALISING GPU…';await renderer.compileAsync(scene,camera);draw();stage.style.backgroundImage='none';stage.style.backgroundColor='#090b09';renderer.domElement.style.backgroundColor='#090b09';$('#loading').style.display='none';const desired=new THREE.Vector3(),aim=new THREE.Vector3();
function frame(now){requestAnimationFrame(frame);const dt=Math.min((now-(frame.prev||now))*.001,.06);frame.prev=now;const v=views[view];desired.set(...v[0]);aim.set(...v[1]);if($('#motion').checked){motionControl.read();const dx=aim.x-desired.x,dz=aim.z-desired.z,len=Math.hypot(dx,dz)||1;const rx=-dz/len,rz=dx/len;const pan=pointer.x*.052*len;aim.x+=rx*pan;aim.z+=rz*pan;aim.y-=pointer.y*.031*len;desired.x+=rx*pointer.x*.046;desired.z+=rz*pointer.x*.046;}const smooth=1-Math.exp(-dt*7);camera.position.lerp(desired,smooth);target.lerp(aim,smooth);const aspect=Math.max(.1,camera.aspect);const tangent=Math.tan(THREE.MathUtils.degToRad(v[2]/2));const framing=aspect<1?1/aspect:Math.pow(Math.min(1,1.8/aspect),.35);const portraitCentre=view==='room'&&aspect<.75;const fov=Math.min(portraitCentre?124:105,THREE.MathUtils.radToDeg(2*Math.atan(portraitCentre?Math.max(tangent*framing,Math.tan(THREE.MathUtils.degToRad(36))/aspect):tangent*framing)));camera.fov=THREE.MathUtils.lerp(camera.fov,fov,smooth);camera.updateProjectionMatrix();camera.lookAt(target);centreCharacters.update(view,camera,desired,now);draw();}requestAnimationFrame(frame);

