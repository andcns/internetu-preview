// Original alpha-masked art, with world-space floor contact and room-scale height.
// The cafe and the characters share the same render target/CRT pass.
export const CENTRE_ACTORS=Object.freeze([
 {name:'Amy',file:'bubblegum.webp',x:-0.82,z:2.90,height:1.68,anchorX:525,feetY:1520,shoes:[[415,1516],[641,1516]],tint:0xb8b9a8},
 {name:'Mia',file:'sunglasses.webp',x:0.79,z:3.24,height:1.73,anchorX:552,feetY:1527,shoes:[[432,1498],[704,1526]],tint:0xb7b7b2}
]);
export function actorGeometry(spec,floorY){
 const scale=spec.height/1536;
 return {width:1024*scale,height:spec.height,offsetX:(512-spec.anchorX)*scale,centerY:floorY+(spec.feetY-768)*scale,shoeXs:spec.shoes.map(([x])=>spec.x+(x-spec.anchorX)*scale)};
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
 await Promise.all(CENTRE_ACTORS.map(async spec=>{
  try{
   const tex=await loader.loadAsync(new URL(spec.file,root).href);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=2;
   const floorY=floorAt(spec.x,spec.z),geo=actorGeometry(spec,floorY);
   const anchor=new T.Group();anchor.name=spec.name;anchor.position.set(spec.x,0,spec.z);
   const mat=new T.MeshBasicMaterial({map:tex,color:spec.tint,transparent:true,alphaTest:.12,depthWrite:true,side:T.DoubleSide});
   const plane=new T.Mesh(new T.PlaneGeometry(geo.width,geo.height),mat);plane.position.set(geo.offsetX,geo.centerY,0);anchor.add(plane);group.add(anchor);sprites.push(anchor);
   for(const x of geo.shoeXs){const shadow=new T.Mesh(new T.PlaneGeometry(.20,.35),shadowMaterial);shadow.rotation.x=-Math.PI/2;shadow.position.set(x,floorAt(x,spec.z)+.003,spec.z+.015);shadow.renderOrder=-1;group.add(shadow);}
  }catch(error){console.warn('Character unavailable: '+spec.name,error);}
 }));
 return {update(view,camera,desired){group.visible=view==='room'&&camera.position.distanceTo(desired)<.35;for(const anchor of sprites)anchor.rotation.y=Math.atan2(camera.position.x-anchor.position.x,camera.position.z-anchor.position.z);}};
}
