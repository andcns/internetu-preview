import {installMiaSmoke} from './mia-smoke.js?v=6';
import {installAmyGum} from './amy-gum.js?v=6';
// Original alpha-masked art, with world-space floor contact and room-scale height.
// The cafe and the characters share the same render target/CRT pass.
export const CENTRE_ACTORS=Object.freeze([
 {name:'Amy',file:'bubblegum.webp',x:-0.37,z:4.88,height:1.68,anchorX:525,feetY:1520,shoes:[[415,1516],[641,1516]],tint:0xb8b9a8},
 {name:'Mia',file:'sunglasses.webp',x:0.39,z:5.08,height:1.73,anchorX:552,feetY:1527,shoes:[[432,1498],[704,1526]],tint:0xb7b7b2},
 // Pelvis anchors match existing monobloc chair positions.
 {name:'Vlad',file:'vlad-near.webp',alternate:'vlad-far.webp',sideView:'left',sideCamera:[-.67,4.65],x:-1.764,z:3.162,height:1.44,sourceWidth:1199,sourceHeight:1312,anchorX:735,feetY:1295,shoes:[],tint:0xb8b9a9,side:{"file":"vlad-keyboard-v1.webp","sourceWidth":1199,"sourceHeight":1312,"anchorX":735,"headY":15,"feetY":1298,"height":1.55,"yaw":0.31}},
 {name:'Andrei',file:'andrei-near.webp',alternate:'andrei-far.webp',sideView:'right',sideCamera:[.67,4.18],x:1.763,z:2.694,height:1.45,sourceWidth:1199,sourceHeight:1312,anchorX:475,feetY:1298,shoes:[],tint:0xb8b9a9,side:{"file":"andrei-relaxed-v1.webp","sourceWidth":1199,"sourceHeight":1312,"anchorX":430,"headY":12,"feetY":1295,"height":1.6,"yaw":-0.634}}
]);
// Dedicated side-camera poses, with floor anchors fitted to each desk area.
const SIDE_ACTORS=Object.freeze([
 {name:'Amy right',file:'amy-right-turned-v3.webp',view:'right',x:1.50,z:1.25,height:1.48,sourceWidth:1024,sourceHeight:1536,anchorX:419,feetY:1527,shoes:[[301,1477],[537,1527]],tint:0xb8b9a8,gumMouth:[801,269],gumProfile:true,shadowYaw:-0.276},
 {name:'Mia left',file:'mia-left-smoking-v1.webp',view:'left',x:-1.45,z:2.55,height:1.73,sourceWidth:1024,sourceHeight:1536,anchorX:510,feetY:1519,shoes:[[450,1518],[566,1468]],tint:0xb7b7b2,smokeEmber:[255,235],smokeTop:10,smokeWidth:.30,shadowYaw:0.356}
]);
export function actorGeometry(spec,floorY){
 const w=spec.sourceWidth??1024,h=spec.sourceHeight??1536,scale=spec.height/h;
 return {width:w*scale,height:spec.height,offsetX:(w/2-spec.anchorX)*scale,centerY:floorY+(spec.feetY-h/2)*scale,shoeXs:spec.shoes.map(([x])=>spec.x+(x-spec.anchorX)*scale)};
}
// Relaxed dedicated side illustrations on rigid quads.
// The chair anchors, floor contact and side-camera orientation are fitted independently.
function makeDeskPose(T,spec,material,floorY){
 const side=spec.side;
 const yaw=side.yaw??Math.atan2(spec.sideCamera[0]-spec.x,spec.sideCamera[1]-spec.z);
 const w=side.sourceWidth,h=side.sourceHeight;
 const s=side.height/(side.feetY-side.headY);
 const anchor=new T.Group();
 anchor.name=spec.name+' relaxed seated side pose';
 anchor.position.set(spec.x+(side.dx??0),0,spec.z+(side.dz??0));
 anchor.rotation.y=yaw;
 const plane=new T.Mesh(new T.PlaneGeometry(w*s,h*s),material);
 plane.position.set((w/2-side.anchorX)*s,floorY+(side.feetY-h/2)*s,0);
 anchor.add(plane);anchor.visible=false;
 return anchor;
}
export async function addCentreCharacters(T,scene,world,root){
 const group=new T.Group();group.name='INTERNETU centre characters';scene.add(group);
 world.updateMatrixWorld(true);
 const floors=[];world.traverse(o=>{if(o.isMesh&&/BATCH_web_mat_arch_mocheta_olive_grey_needle_felt/i.test(o.name))floors.push(o);});
 const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0);
 const floorAt=(x,z)=>{ray.set(new T.Vector3(x,1,z),down);return ray.intersectObjects(floors,false)[0]?.point.y??.01;};
 const canvas=document.createElement('canvas');canvas.width=64;canvas.height=64;
 const ctx=canvas.getContext('2d'),gradient=ctx.createRadialGradient(32,32,2,32,32,31);
 gradient.addColorStop(0,'rgba(0,0,0,.68)');gradient.addColorStop(.45,'rgba(0,0,0,.42)');gradient.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
 const shadowTexture=new T.CanvasTexture(canvas);
 const shadowMaterial=new T.MeshBasicMaterial({map:shadowTexture,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,toneMapped:false});
 const loader=new T.TextureLoader();const sprites=[];
 await Promise.all([...CENTRE_ACTORS,...SIDE_ACTORS].map(async spec=>{
  try{
   const tex=await loader.loadAsync(new URL(spec.file,root).href);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=2;
   const floorY=floorAt(spec.x,spec.z),geo=actorGeometry(spec,floorY);
   const anchor=new T.Group();anchor.name=spec.name;anchor.position.set(spec.x,0,spec.z);
   const mat=new T.MeshBasicMaterial({map:tex,color:spec.tint,transparent:!(spec.gumProfile||spec.smokeEmber),alphaTest:(spec.gumProfile||spec.smokeEmber) ? .35 : .12,depthWrite:true,side:T.DoubleSide});
   const plane=new T.Mesh(new T.PlaneGeometry(geo.width,geo.height),mat);plane.position.set(geo.offsetX,geo.centerY,0);anchor.add(plane);anchor.visible=false;group.add(anchor);
   let gum=null,smoke=null;
   if(spec.name==='Amy'){
    try{
     const edited=await loader.loadAsync(new URL('amy-no-gum-source.webp',root).href);
     gum=installAmyGum(T,spec,anchor,mat,tex,edited,floorY);
     edited.dispose();tex.dispose();
    }catch(error){console.warn('Bubblegum animation unavailable',error);}
   }
   if(spec.gumMouth)gum=installAmyGum(T,spec,anchor,mat,null,null,floorY);
   if(spec.name==='Mia'||spec.smokeEmber){
    try{smoke=installMiaSmoke(T,spec,anchor,mat,tex,floorY);if(!spec.smokeEmber)tex.dispose();}catch(error){console.warn('Cigarette smoke unavailable',error);}
   }
   let deskPose=null;
   if(spec.side){
    try{
     const sideTex=await loader.loadAsync(new URL(spec.side.file,root).href);
     sideTex.colorSpace=T.SRGBColorSpace;sideTex.anisotropy=2;
     const sideMat=mat.clone();sideMat.map=sideTex;
     deskPose=makeDeskPose(T,spec,sideMat,floorY);group.add(deskPose);
    }catch(error){console.warn('Side illustration unavailable: '+spec.name,error);}
   }
   const shadows=[];
   for(const shoeX of geo.shoeXs){const dx=shoeX-spec.x,yaw=spec.shadowYaw??0,x=spec.x+dx*Math.cos(yaw),z=spec.z-dx*Math.sin(yaw);const shadow=new T.Mesh(new T.PlaneGeometry(.20,.35),shadowMaterial);shadow.rotation.x=-Math.PI/2;shadow.position.set(x,floorAt(x,z)+.003,z+.015);shadow.renderOrder=-1;shadow.visible=false;group.add(shadow);shadows.push(shadow);}
   sprites.push({anchor,spec,shadows,deskPose,gum,smoke});
  }catch(error){console.warn('Character unavailable: '+spec.name,error);}
 }));
 // Only the animated gum needs explicit silhouette occlusion by Andrei.
 // Amy's cutout uses ordinary depth testing to preserve chair occlusion.
 const andreiPlane=sprites.find(s=>s.spec.name==='Andrei')?.deskPose?.children[0];
 if(andreiPlane)for(const s of sprites)if(s.spec.gumProfile)s.gum?.setOccluder(andreiPlane);
 return {update(view,camera,desired,now=performance.now()){
  const settled=camera.position.distanceTo(desired)<.35;
  for(const {anchor,spec,shadows,deskPose,gum,smoke} of sprites){
   const visible=view===(spec.view??'room')&&settled;
   anchor.visible=visible;for(const shadow of shadows)shadow.visible=visible;
   if(deskPose)deskPose.visible=view===spec.sideView&&settled;
   gum?.update(visible,now);smoke?.update(visible,now);
   anchor.rotation.y=Math.atan2(camera.position.x-anchor.position.x,camera.position.z-anchor.position.z);
  }
 }};
}

