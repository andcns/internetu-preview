// One opaque, inked procedural smoke cutout; no particle textures or per-frame allocations.
// Source-art pixels: cigarette ember at (222,824) on the 1024 x 1536 cutout.
export function installMiaSmoke(T,spec,anchor,material,original,floorY){
 const w=spec.sourceWidth??1024,h=spec.sourceHeight??1536,s=spec.height/h;
 // Only the original centre pose has painted smoke to remove.
 if(!spec.smokeEmber){
 const c=document.createElement('canvas');c.width=w;c.height=h;
 const ctx=c.getContext('2d');ctx.drawImage(original.image,0,0,w,h);
 ctx.globalCompositeOperation='destination-out';ctx.beginPath();
 ctx.moveTo(156,595);ctx.lineTo(248,595);ctx.lineTo(248,745);ctx.lineTo(237,772);
 ctx.lineTo(232,806);ctx.lineTo(226,817);ctx.lineTo(213,821);ctx.lineTo(156,821);ctx.closePath();ctx.fill();
 const clean=new T.CanvasTexture(c);clean.colorSpace=T.SRGBColorSpace;clean.anisotropy=2;
 material.map=clean;material.needsUpdate=true;
 }
 const uniforms={uTime:{value:0}};
 const mat=new T.ShaderMaterial({
  uniforms,transparent:false,depthTest:true,depthWrite:true,side:T.DoubleSide,toneMapped:false,
  vertexShader:`varying vec2 vUv;
   void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
  fragmentShader:`varying vec2 vUv;uniform float uTime;
   void main(){
    float y=vUv.y;
    // Continuous rising curls, with an early taper to a sharp ink point.
    float t=y*12.0-uTime*1.75;
    float spread=smoothstep(0.0,0.36,y);
    float centre=0.60-0.20*y+spread*(0.12*sin(t)+0.045*sin(t*2.0+0.9));
    float swell=0.82+0.22*sin(t*1.65+0.5)+0.09*sin(t*3.3);
    float cap=clamp((y-0.32)/0.68,0.0,1.0);
    float taper=pow(max(0.0,1.0-pow(cap,1.15)),1.65);
    float width=0.90*mix(0.026,0.24,pow(y,0.72))*mix(1.0,swell,spread)*taper;
    float dx=(vUv.x-centre)/max(width,0.00005);
    float shape=abs(dx+0.10*sin(t*2.0)*spread);
    float aa=clamp(fwidth(shape),0.012,0.14);
    // Crisp opaque silhouette; a black ink border is drawn INSIDE the shape.
    if(shape>1.0||y>=0.9995)discard;
    float border=1.0-smoothstep(0.76-aa*0.5,0.76+aa*0.5,shape);
    float shade=1.0-smoothstep(0.53-aa,0.53+aa,dx+0.27*sin(t+0.4));
    vec3 ink=vec3(0.035,0.039,0.038);
    vec3 fill=mix(vec3(0.43,0.48,0.47),vec3(0.80,0.84,0.80),shade);
    // Broken S-shaped strokes follow the rising billows.
    float phase=fract(t/6.2831853);
    float arcA=smoothstep(0.06,0.16,phase)*(1.0-smoothstep(0.62,0.76,phase));
    float phaseB=fract(phase+0.48);
    float arcB=smoothstep(0.10,0.20,phaseB)*(1.0-smoothstep(0.52,0.64,phaseB));
    float lineA=abs(dx-(-0.28+0.33*sin(t*1.0+0.3)));
    float lineB=abs(dx-(0.39+0.20*sin(t+1.8)));
    float stroke=max(0.045,min(0.12,aa*0.95));
    float detailA=(1.0-smoothstep(stroke,stroke+aa*0.65,lineA))*arcA;
    float detailB=(1.0-smoothstep(stroke*0.70,stroke*0.70+aa*0.65,lineB))*arcB;
    float detail=max(detailA,detailB*0.85)*smoothstep(0.11,0.23,y)*(1.0-smoothstep(0.77,0.91,y));
    fill=mix(fill,vec3(0.075,0.085,0.08),detail);
    vec3 smoke=mix(ink,fill,border);
    gl_FragColor=vec4(smoke,1.0);
    #include <colorspace_fragment>
   }`
 });
 // Reuse the same plume shader; the cigarette and head landmarks vary by pose.
 const [emberX,emberY]=spec.smokeEmber??[222,824];
 const width=spec.smokeWidth??.68,height=(emberY-(spec.smokeTop??12))*s;
 const plume=new T.Mesh(new T.PlaneGeometry(width,height),mat);
 plume.name='Mia continuous cigarette smoke';
 plume.position.set((emberX-spec.anchorX)*s+(.5-.60)*width,floorY+(spec.feetY-emberY)*s+height/2,.014);
 plume.renderOrder=4;plume.visible=false;anchor.add(plume);
 return {update(visible,now){plume.visible=visible;if(visible)uniforms.uTime.value=now*.001;}};
}
