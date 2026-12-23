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
    // Stepped cel layers and billowing side lobes, advected continuously upward.
    float t=y*12.0-uTime*1.75;
    float spread=smoothstep(0.0,0.36,y);
    float centre=0.60-0.20*y+spread*(0.12*sin(t)+0.045*sin(t*2.0+0.9));
    float swell=0.82+0.22*sin(t*1.65+0.5)+0.09*sin(t*3.3);
    float width=mix(0.026,0.24,pow(y,0.72))*mix(1.0,swell,spread);
    float dx=(vUv.x-centre)/width;
    float shape=abs(dx+0.10*sin(t*2.0));
    float aa=clamp(fwidth(shape),0.018,0.11);
    float coverage=1.0-smoothstep(1.0-aa,1.0+aa,shape);
    // A continuous darker contour and two flat, opaque-looking interior tones.
    float body=1.0-smoothstep(0.81-aa,0.81+aa,shape);
    float coreOffset=0.25*sin(t+0.9)-0.13;
    float coreShape=abs(dx-coreOffset);
    float highlight=1.0-smoothstep(0.43-aa,0.43+aa,coreShape);
    float accent=highlight*(0.82+0.18*sin(t*1.1));
    vec3 smoke=mix(vec3(0.21,0.24,0.24),vec3(0.48,0.53,0.53),body);
    smoke=mix(smoke,vec3(0.73,0.77,0.75),accent*body);
    float fade=smoothstep(0.0,0.012,y)*(1.0-smoothstep(0.72,1.0,y));
    float alpha=coverage*0.69*fade;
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
