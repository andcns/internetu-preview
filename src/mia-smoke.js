// One transparent, procedural smoke ribbon; no particle textures or per-frame allocations.
// Source-art pixels: cigarette ember at (222,824) on the 1024 x 1536 cutout.
export function installMiaSmoke(T,spec,anchor,material,original,floorY){
 const w=spec.sourceWidth??1024,h=spec.sourceHeight??1536,s=spec.height/h;
 // Remove only the painted smoke, preserving the hand, cigarette and ember.
 const c=document.createElement('canvas');c.width=w;c.height=h;
 const ctx=c.getContext('2d');ctx.drawImage(original.image,0,0,w,h);
 ctx.globalCompositeOperation='destination-out';ctx.beginPath();
 ctx.moveTo(156,595);ctx.lineTo(248,595);ctx.lineTo(248,745);ctx.lineTo(237,772);
 ctx.lineTo(232,806);ctx.lineTo(226,817);ctx.lineTo(213,821);ctx.lineTo(156,821);ctx.closePath();ctx.fill();
 const clean=new T.CanvasTexture(c);clean.colorSpace=T.SRGBColorSpace;clean.anisotropy=2;
 material.map=clean;material.needsUpdate=true;
 const uniforms={uTime:{value:0}};
 const mat=new T.ShaderMaterial({
  uniforms,transparent:true,depthTest:true,depthWrite:false,side:T.DoubleSide,toneMapped:false,
  vertexShader:`varying vec2 vUv;
   void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
  fragmentShader:`varying vec2 vUv;uniform float uTime;
   void main(){
    float y=vUv.y;
    // Advection: successive curls continuously travel upward, not sideways in place.
    float t=y*10.0-uTime*1.65;
    float spread=smoothstep(0.0,0.38,y);
    float centre=0.60-0.20*y+spread*(0.12*sin(t)+0.055*sin(t*2.0+0.9));
    float width=mix(0.026,0.24,pow(y,0.72));
    float curl=sin(t*1.45+vUv.x*13.0);
    float dx=(vUv.x-centre)/width;
    float body=1.0-smoothstep(0.28,1.06,abs(dx+0.12*curl));
    float inner=1.0-smoothstep(0.05,0.82,abs(dx-0.19*sin(t+1.4)));
    float cloud=0.80+0.20*sin(t*1.7+0.4);
    float fade=smoothstep(0.0,0.018,y)*(1.0-smoothstep(0.65,1.0,y));
    float alpha=(body*0.43+inner*0.27)*cloud*fade;
    vec3 smoke=mix(vec3(0.49,0.52,0.51),vec3(0.79,0.82,0.78),inner*0.8);
    if(alpha<0.005)discard;
    gl_FragColor=vec4(smoke,alpha);
    #include <colorspace_fragment>
   }`
 });
 const width=.68,height=1.42;
 const plume=new T.Mesh(new T.PlaneGeometry(width,height),mat);
 plume.name='Mia continuous cigarette smoke';
 plume.position.set((222-spec.anchorX)*s+(.5-.60)*width,floorY+(spec.feetY-824)*s+height/2,.014);
 plume.renderOrder=4;plume.visible=false;anchor.add(plume);
 return {update(visible,now){plume.visible=visible;if(visible)uniforms.uTime.value=now*.001;}};
}
