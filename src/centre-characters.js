// Original alpha-masked art, with world-space floor contact and room-scale height.
// The cafe and the characters share the same render target/CRT pass.
export const CENTRE_ACTORS=Object.freeze([
 {name:'Amy',file:'bubblegum.webp',x:-0.40,z:3.62,height:1.68,anchorX:525,feetY:1520,shoes:[[415,1516],[641,1516]],tint:0xb8b9a8},
 {name:'Mia',file:'sunglasses.webp',x:0.42,z:3.88,height:1.73,anchorX:552,feetY:1527,shoes:[[432,1498],[704,1526]],tint:0xb7b7b2},
 // Pelvis anchors match existing monobloc chair positions.
 {name:'Vlad',file:'vlad-near.webp',alternate:'vlad-far.webp',sideView:'left',sideCamera:[-.67,4.65],x:-1.764,z:3.162,height:1.44,sourceWidth:1199,sourceHeight:1312,anchorX:735,feetY:1295,shoes:[],tint:0xb8b9a9,contacts:[{pixel:[310,640],world:[-2.07,.91,3.29]},{pixel:[386,555],world:[-2.11,.91,3.06]},{pixel:[475,653],world:[-1.99,.885,3.29]},{pixel:[650,638],world:[-1.88,.815,3.28]}]},
 {name:'Andrei',file:'andrei-near.webp',alternate:'andrei-far.webp',sideView:'right',sideCamera:[.67,4.18],x:1.763,z:2.694,height:1.45,sourceWidth:1199,sourceHeight:1312,anchorX:475,feetY:1298,shoes:[],tint:0xb8b9a9,contacts:[{pixel:[865,630],world:[2.261,.93,3.029]},{pixel:[727,575],world:[2.242,.91,2.683]},{pixel:[744,651],world:[2.16,.915,3.00]},{pixel:[535,630],world:[1.88,.805,2.90]}]}
]);
export function actorGeometry(spec,floorY){
 const w=spec.sourceWidth??1024,h=spec.sourceHeight??1536,scale=spec.height/h;
 return {width:w*scale,height:spec.height,offsetX:(w/2-spec.anchorX)*scale,centerY:floorY+(spec.feetY-h/2)*scale,shoeXs:spec.shoes.map(([x])=>spec.x+(x-spec.anchorX)*scale)};
}
// Side-only mesh: keep the seated silhouette and floor contact, then smoothly
// fit each illustrated palm to its physical keyboard/mouse in world space.
// Unlike a billboard, the hand positions remain fixed during phone parallax.
function makeDeskPose(T,spec,material,floorY){
 const w=spec.sourceWidth,h=spec.sourceHeight,s=spec.height/h;
 const yaw=Math.atan2(spec.sideCamera[0]-spec.x,spec.sideCamera[1]-spec.z);
 const base=(px,py)=>new T.Vector3((px-spec.anchorX)*s*Math.cos(yaw),floorY+(spec.feetY-py)*s,-(px-spec.anchorX)*s*Math.sin(yaw));
 const influence=(px,py,c)=>Math.exp(-.5*((px-c.pixel[0])**2/125**2+(py-c.pixel[1])**2/72**2));
 const contacts=spec.contacts,n=contacts.length;
 // Solve the small interpolation system once, not per frame.
 const rows=contacts.map(c=>contacts.map(k=>influence(...c.pixel,k)).concat(new T.Vector3(c.world[0]-spec.x,c.world[1],c.world[2]-spec.z).sub(base(...c.pixel)).toArray()));
 for(let k=0;k<n;k++){
  let best=k;for(let i=k+1;i<n;i++)if(Math.abs(rows[i][k])>Math.abs(rows[best][k]))best=i;
  [rows[k],rows[best]]=[rows[best],rows[k]];const d=rows[k][k];for(let j=k;j<n+3;j++)rows[k][j]/=d;
  for(let i=0;i<n;i++)if(i!==k){const f=rows[i][k];for(let j=k;j<n+3;j++)rows[i][j]-=f*rows[k][j];}
 }
 const weights=rows.map(r=>new T.Vector3(...r.slice(n)));
 const meshGeo=new T.PlaneGeometry(1,1,40,44),p=meshGeo.attributes.position,uv=meshGeo.attributes.uv;
 for(let i=0;i<p.count;i++){
  const px=uv.getX(i)*w,py=(1-uv.getY(i))*h;
  // The hands end just above the trousers. Keep their correction from pulling
  // the knees upward, and let the pelvis rest slightly above the chair seat.
  const legMask=1-T.MathUtils.smoothstep(py,687,725);
  const v=base(px,py);for(let j=0;j<n;j++)v.addScaledVector(weights[j],influence(px,py,contacts[j])*legMask);
  const seat=Math.exp(-.5*((px-spec.anchorX)**2/225**2+(py-825)**2/105**2));
  v.y+=.035*seat;v.z+=.035*seat;
  p.setXYZ(i,v.x,v.y,v.z);
 }
 p.needsUpdate=true;meshGeo.computeBoundingSphere();
 const mesh=new T.Mesh(meshGeo,material);mesh.position.set(spec.x,0,spec.z);mesh.name=spec.name+' desk-aligned side pose';mesh.visible=false;return mesh;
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
   const plane=new T.Mesh(new T.PlaneGeometry(geo.width,geo.height),mat);plane.position.set(geo.offsetX,geo.centerY,0);anchor.add(plane);group.add(anchor);
   const deskPose=spec.contacts?makeDeskPose(T,spec,mat,floorY):null;if(deskPose)group.add(deskPose);
   const shadows=[];
   for(const x of geo.shoeXs){const shadow=new T.Mesh(new T.PlaneGeometry(.20,.35),shadowMaterial);shadow.rotation.x=-Math.PI/2;shadow.position.set(x,floorAt(x,spec.z)+.003,spec.z+.015);shadow.renderOrder=-1;group.add(shadow);shadows.push(shadow);}
   sprites.push({anchor,spec,shadows,deskPose});
  }catch(error){console.warn('Character unavailable: '+spec.name,error);}
 }));
 return {update(view,camera,desired){
  const settled=camera.position.distanceTo(desired)<.35;
  for(const {anchor,spec,shadows,deskPose} of sprites){
   const visible=view==='room'&&settled;
   anchor.visible=visible;for(const shadow of shadows)shadow.visible=visible;
   if(deskPose)deskPose.visible=view===spec.sideView&&settled;
   anchor.rotation.y=Math.atan2(camera.position.x-anchor.position.x,camera.position.z-anchor.position.z);
  }
 }};
}
