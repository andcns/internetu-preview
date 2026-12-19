const sprite=(id,label,kind,angle,x,y,scale,depth,layer,mirror=false,nav)=>({id,label,kind,angle,x,y,scale,depth,layer,mirror,...(nav?{nav}:{})});
const props={drinks:['Drinks vending machine','drinks'],snacks:['Snack vending machine','snacks'],sofa:['Sofa','sofa'],table:['Coffee table','table'],amy:['Amy','amy'],mia:['Mia','mia']};
const item=(id,angle,x,y,scale,depth,layer,mirror)=>sprite(id,...props[id],angle,x,y,scale,depth,layer,mirror);
const station=(side,i,angle,x,y,scale,depth,layer,nav)=>sprite(side+'-computer-'+i,side+' computer '+i,'computer',angle,x,y,scale,depth,layer,side==='right'&&angle==='side',nav);
const seat=(side,i,angle,x,y,scale,depth,layer)=>sprite(side+'-chair-'+i,side+' chair '+i,'chair',angle,x,y,scale,depth,layer,side==='left'&&angle!=='rear');
// Art is placed by floor contact in normalized screen coordinates.
function centreRows(table){return ['left','right'].flatMap(side=>{const reflect=x=>side==='left'?x:1-x;return table.flatMap(([x,y,h,cx,cy,ch,d],i)=>[station(side,i+1,'side',reflect(x),y,h,d,20+i*10,side),seat(side,i+1,i%2?'alt':'side',reflect(cx),cy,ch,d+.075,23+i*10)]);});}
const centreL=[item('drinks','front',.239,.707,.407,.18,4),item('snacks','front',.763,.709,.407,.19,5),item('sofa','front',.536,.753,.125,.22,6),item('table','front',.536,.813,.103,.39,14),...centreRows([[.162,.715,.172,.215,.761,.108,.26],[.130,.781,.22,.193,.836,.142,.42],[.084,.870,.264,.168,.927,.173,.62],[.032,.975,.321,.137,1.033,.208,.84]]),item('amy','front',.369,.931,.347,.65,43),item('mia','front',.642,.954,.373,.70,45)];
const centreP=[item('drinks','front',.162,.650,.365,.17,4),item('snacks','front',.838,.650,.365,.18,5),item('sofa','front',.512,.702,.116,.22,6),item('table','front',.509,.759,.096,.39,14),...centreRows([[.066,.751,.158,.175,.799,.101,.33],[.031,.855,.217,.161,.898,.128,.53],[-.018,.976,.283,.150,1.026,.176,.82]]),item('amy','front',.348,.932,.320,.64,42),item('mia','front',.667,.963,.348,.71,44)];
// Side shots face one straight bank: desks share their contact line, chairs
// share a second line. Horizontal spacing tracks their drawn pixel width.
export function rowProjection(sprite,aspect){
 const {bank}=sprite;
 if(!bank)return {x:sprite.x,scale:sprite.scale};
 const growth=bank.portrait?1:Math.min(1.29,Math.max(1,Math.sqrt(aspect/1.65)));
 const step=.94*bank.deskScale*growth/aspect+.007;
 return {x:sprite.x+bank.slot*(step-bank.reference),scale:sprite.scale*growth};
}

function side(room,sideName){
 const isLeft=sideName==='left', portrait=room==='portrait', reflect=x=>isLeft?x:1-x;
 const count=portrait?3:4, deskScale=portrait?.184:.322, chairScale=portrait?.119:.184;
 const reference=.94*deskScale/(portrait?.56:1.65)+.007;
 const desks=[], chairs=[];
 for(let i=0;i<count;i++){
  const slot=(i-(count-1)/2)*(isLeft?1:-1), x=.5+slot*reference;
  const bank={slot,reference,deskScale,portrait};
  desks.push({...station(sideName,i+1,'front',x,portrait?.779:.783,deskScale,.48,22),bank});
  chairs.push({...seat(sideName,i+1,'rear',x+.009,portrait?.861:.886,chairScale,.69,35),bank});
 }
 const props=[item(isLeft?'drinks':'snacks','side',reflect(portrait?.972:.925),portrait?.69:.70,portrait?.35:.399,.18,5,!isLeft),...desks,...chairs];
 if(portrait){props.push(item('amy','front',isLeft?.145:.855,.961,.250,.73,44),item('mia','front',isLeft?.850:.150,.974,.30,.77,55));}
 else{props.push(item('amy','front',reflect(.119),.974,.293,.73,43),item('mia','front',reflect(.877),.985,.327,.77,54));}
 return {camera:{x:0,y:0,zoom:1,backgroundX:isLeft?-.675:.675,backgroundY:portrait?.12:.08,backgroundZoom:portrait?1.39:1.49},sprites:props.sort((a,b)=>a.layer-b.layer)};
}
const centre=(sprites,portrait=false)=>({camera:{x:0,y:0,zoom:1,backgroundX:0,backgroundY:portrait?.12:0,backgroundZoom:portrait?1.16:1},sprites:sprites.sort((a,b)=>a.layer-b.layer)});
export const DEFAULT_ROOM={settings:{parallaxX:.028,parallaxY:.013,smoothing:.12,duration:520,blur:20},profiles:{landscape:{views:{centre:centre(centreL),left:side('landscape','left'),right:side('landscape','right')}},portrait:{views:{centre:centre(centreP,true),left:side('portrait','left'),right:side('portrait','right')}}}};
