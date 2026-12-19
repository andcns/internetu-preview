const sprite=(id,label,kind,angle,x,y,scale,depth,layer,mirror=false,nav)=>({id,label,kind,angle,x,y,scale,depth,layer,mirror,...(nav?{nav}:{})});
const props={drinks:['Drinks vending machine','drinks'],snacks:['Snack vending machine','snacks'],sofa:['Sofa','sofa'],table:['Coffee table','table'],amy:['Amy','amy'],mia:['Mia','mia']};
const item=(id,angle,x,y,scale,depth,layer,mirror)=>sprite(id,...props[id],angle,x,y,scale,depth,layer,mirror);
const station=(side,i,angle,x,y,scale,depth,layer,nav)=>sprite(side+'-computer-'+i,side+' computer '+i,'computer',angle,x,y,scale,depth,layer,side==='right'&&angle==='side',nav);
const seat=(side,i,angle,x,y,scale,depth,layer)=>sprite(side+'-chair-'+i,side+' chair '+i,'chair',angle,x,y,scale,depth,layer,side==='left'&&angle!=='rear');
// Art is placed by floor contact in normalized screen coordinates.
function centreRows(table){return ['left','right'].flatMap(side=>{const reflect=x=>side==='left'?x:1-x;return table.flatMap(([x,y,h,cx,cy,ch,d],i)=>[station(side,i+1,'side',reflect(x),y,h,d,20+i*10,side),seat(side,i+1,i%2?'alt':'side',reflect(cx),cy,ch,d+.075,23+i*10)]);});}
const centreL=[item('drinks','front',.276,.729,.249,.18,4),item('snacks','front',.731,.734,.242,.19,5),item('sofa','front',.536,.753,.125,.22,6),item('table','front',.536,.813,.103,.39,14),...centreRows([[.188,.766,.173,.250,.798,.111,.26],[.146,.827,.211,.225,.861,.141,.42],[.100,.903,.257,.197,.936,.167,.62],[.035,.997,.317,.147,1.035,.211,.84]]),item('amy','front',.369,.931,.347,.65,43),item('mia','front',.642,.954,.373,.70,45)];
const centreP=[item('drinks','front',.157,.676,.206,.17,4),item('snacks','front',.847,.680,.202,.18,5),item('sofa','front',.512,.702,.116,.22,6),item('table','front',.509,.759,.096,.39,14),...centreRows([[.065,.772,.155,.194,.806,.101,.33],[.064,.868,.211,.216,.898,.125,.53],[-.039,.996,.292,.144,1.030,.165,.82]]),item('amy','front',.348,.932,.320,.64,42),item('mia','front',.667,.963,.348,.71,44)];
// Side compositions swap in frontal computers and rear-view chairs at independently authored stage positions.
function side(room,sideName){
 const isLeft=sideName==='left', portrait=room==='portrait', reflect=x=>isLeft?x:1-x;
 const tables=portrait?[[.835,.735,.194,.806,.770,.105,.28],[.550,.864,.278,.552,.891,.158,.51],[.130,.924,.334,.139,.968,.183,.76]]:[[.814,.758,.249,.797,.794,.137,.26],[.604,.828,.309,.598,.889,.172,.41],[.366,.892,.365,.355,.954,.197,.60],[.102,.950,.394,.100,1.010,.213,.79]];
 const props=[item(isLeft?'drinks':'snacks','side',reflect(portrait?.979:.946),portrait?.714:.743,portrait?.183:.235,.18,2,!isLeft),...tables.flatMap(([x,y,h,cx,cy,ch,d],i)=>[station(sideName,i+1,'front',reflect(x),y,h,d,20+i*10),seat(sideName,i+1,i===0?'alt':'rear',reflect(cx),cy,ch,d+.075,25+i*10)])];
 if(portrait){props.push(item('amy','front',isLeft?.652:.145,isLeft?.905:.866,isLeft?.280:.250,.63,44),item('mia','front',isLeft?.882:.396,.974,.326,.77,55));}
 else{props.push(item('amy','front',reflect(isLeft?.735:.889),.931,.329,.59,43),item('mia','front',reflect(isLeft?.921:.721),.985,.382,.75,54));}
 return {camera:{x:0,y:0,zoom:1,backgroundX:isLeft?-.235:.235,backgroundY:portrait?.12:.01,backgroundZoom:portrait?1.21:1.25},sprites:props.sort((a,b)=>a.layer-b.layer)};
}
const centre=(sprites,portrait=false)=>({camera:{x:0,y:0,zoom:1,backgroundX:0,backgroundY:portrait?.12:0,backgroundZoom:portrait?1.16:1},sprites:sprites.sort((a,b)=>a.layer-b.layer)});
export const DEFAULT_ROOM={settings:{parallaxX:.028,parallaxY:.013,smoothing:.12,duration:520,blur:20},profiles:{landscape:{views:{centre:centre(centreL),left:side('landscape','left'),right:side('landscape','right')}},portrait:{views:{centre:centre(centreP,true),left:side('portrait','left'),right:side('portrait','right')}}}};
