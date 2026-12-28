// The finished head is independent of every wearable. All coordinates here
// use the level eye line as y=0 and the same units as the body renderer.
// [half width, crown height, width at the lobe, lobe height, brow blend]
const shapes={
  nami:[19.5,31,17,12,-3.6], zoro:[20.2,31,17.9,14,-10],
  carina:[20,31,17.7,12,-7], sanji:[19.6,31,17.2,13,-12],
  koby:[21,31,18,14,-11], luffy:[20.1,30.4,17.6,13,-9],
  conis:[21.1,30.4,17.6,11,-7], isuka:[20.4,30.8,16.9,11,-3],
  baby5:[21.3,31.2,17.4,13,-3.3], deuce:[20.3,31,17.3,13,-4],
  monet:[21,30.6,17.1,12,-3], momonga:[19.7,28,18.1,15,-14],
  prodi:[21,30.6,19.5,14,-17], randolph:[20.3,20,16.5,7,-.5]
}
const clamp=v=>Math.min(1,Math.max(0,v))
const ramp=(x,a,b)=>{const v=clamp((x-a)/(b-a));return v*v*(3-2*v)}
const mix=(a,b,t)=>a+(b-a)*t
export const temple=name=>shapes[name][0]
const brow={
  nami:['#71311e','M4 -2.35 Q10 -6.5 18 -6.1 Q10.8 -5.7 4.5 -1.96Z'],
  conis:['#a76d3e','M5 -10.2 Q11 -13.1 18.1 -9 Q11.6 -12.1 5 -9.7Z'],
  isuka:['#662b20','M4 -3.2 C7 -4.4 14 -8.7 18.4 -7.3 Q15.5 -7.4 5 -2.4Z'],
  baby5:['#392426','M4 -5.3 Q13 -10.1 18.6 -8.3 Q13 -9.3 4.2 -4.5Z'],
  deuce:['#3b3340','M4 -4.8 Q13 -9 17.9 -8.2 Q13 -7.7 4.6 -3.6Z'],
  monet:['#727257','M5 -4.9 Q14 -8.5 18 -6.5 Q14 -7.1 5.2 -4.1Z']
}
// Keep the natural cheek, chin, eyes and expression. Remove all cutout
// edges in the temples. Draw the missing dome into the face itself,
// so every pose, preview, feature transfer and export uses the same skin.
export function finishHead(t,turn){
 const {name,sep,tone,center:[cx,cy],canvas}=t
 const [width,height,lobe,depth,fade]=shapes[name]
 const c=Math.cos(turn),s=Math.sin(turn),unit=10/sep
 const w=canvas.width,h=canvas.height,g=canvas.getContext('2d')
 const face=g.getImageData(0,0,w,h),d=face.data
 const under=t.bare?.getContext('2d'),clear=under?.getImageData(0,0,w,h)
 const rabbit=name==='randolph',beard=name==='prodi'||name==='momonga'
 const baseTone=({zoro:[235,159,122],sanji:[230,159,125],koby:[214,163,127],prodi:[196,130,96]})[name]||tone
 // Ease out the original ear roots over the angled upper jaw.
 const lower=({nami:[10,17.65,.43,17],zoro:[13,18.3,.44,18.7],carina:[10,18.35,.51,16.3],
    sanji:[10,17.95,.49,16.6],koby:[11,18.55,.47,17],luffy:[9,17.9,.46,18.8]})[name]
 // The side wall curves into the cheek before it meets the source jaw.
 const end=beard?depth-1:rabbit?5:depth+3.1
 const top=0,bottom=Math.min(h,Math.ceil(cy+30/unit))
 const left=Math.max(0,Math.floor(cx-36/unit)),right=Math.min(w,Math.ceil(cx+36/unit))
 for(let iy=top;iy<bottom;iy++)for(let ix=left;ix<right;ix++){
   const i=(ix+iy*w)*4,dx=(ix+.5-cx)*unit,dy=(iy+.5-cy)*unit
   const x=c*dx-s*dy,y=s*dx+c*dy,r=Math.abs(x)
   if(lower&&y>lower[0]&&y<lower[3]){
     const edge=lower[1]-(y-lower[0])*lower[2],dist=edge-r
     const alpha=clamp(dist/unit+.5)
     d[i+3]*=alpha
     const outline=(1-ramp(dist,0,.39))*ramp(y,lower[0],lower[0]+2)
     for(let q=0;q<3;q++)d[i+q]*=1-.55*outline
   }
   if(y>end){
     if(beard&&y<(name==='momonga'?25:20)){
       const edge=lobe-.35+(name==='momonga'?1.5:2.6)*ramp(y,17.4,25)
       const alpha=clamp((edge-r)/unit+.5)
       d[i+3]*=alpha
       if(clear)clear.data[i+3]*=alpha
     }
     // Discard the bottom ends of ears from the extraction, leaving the
     // beard, jaw and any moustache below the earlobes intact.
     if(!beard&&r>lobe+.1){
       d[i+3]=0
       if(clear)clear.data[i+3]=0
     }
     continue
   }
   const rise=Math.max(0,(-y-5)/(height-5))
   const curve=Math.sqrt(Math.max(0,1-rise*rise))
   let edge=y< -5?width*curve:mix(width,lobe,Math.pow(clamp((y+5)/(depth+5)),2.24))
   if(lower&&y>lower[0])edge=Math.min(edge,lower[1]-(y-lower[0])*lower[2])
   const dist=(edge-r)*(.10+.9*curve),oldAlpha=d[i+3]/255
   const join=ramp(y,end-2.7,end)*(1-ramp(r,lobe-.3,lobe+.35))
   let opacity=clamp(dist/unit+.5)
   if(y< -height||r>width+1)opacity=0
   if(join)opacity=mix(opacity,oldAlpha,join)
   if(opacity<.001){
     d[i+3]=0
     if(clear)clear.data[i+3]=0
     continue
   }
   const side=r/width
   const sideFade=beard?1.4:name==='conis'?1.65:2.6
   const fall=1-ramp(r,edge-sideFade-.7,edge-.3)
   const central=1-ramp(r,15.8,18)
   let use=ramp(y,fade-9,fade+.35)
   if(name==='conis')use=ramp(y,-8.7,-6.8)
   if(name==='sanji'&&x<-11&&y>-13)use=1
   // The fine upper lid must survive clearing a fringe across the brow.
   if(brow[name]&&name!=='conis'){
     use=ramp(y,fade-1.6,fade+.6)*ramp(r,3.8,6.6)+ramp(y,-.7,2)*(1-ramp(r,3.8,6.6))
     if(name==='baby5')use=Math.max(use,ramp(y,-3.9,-1.7))
     if(name==='monet')use=Math.max(use,ramp(y,-1.5,.4))
     if(name==='deuce')use=Math.max(use,ramp(y,-4,-1))
   }
   if(name==='koby')use*=ramp(y,-12,-10.7)*(1-ramp(r,17.8,20))
   if(name==='nami')use=ramp(y,-3.2,-2.15)
   if(name==='momonga'&&Math.abs(x)<7)use*=ramp(y,-12,-9)
   use*=Math.max(fall,central)*oldAlpha
   if(rabbit)use=ramp(y,-.7,1.1)*oldAlpha
   use=mix(use,oldAlpha,join)
   const light=Math.exp(-((x+8)**2/98+(y+18)**2/118))
   const fur=rabbit?.76*ramp(y,-9+2*Math.cos(x*.35),.5)*(1-ramp(r,16,20)):0
   const shade=1-fur+.071*light-.054*x/width-.125*Math.pow(side,3)-.08*Math.pow(rise,4)-.08*(1-ramp(dist,0,2.1))
   const rim=(1-ramp(dist,.12,.43))*(1-join)
   for(let q=0;q<3;q++){
     const a=baseTone[q]*shade+light*(q===2?6:1)
     const color=mix(mix(a,d[i+q],use),tone[q]*[.43,.31,.34][q],rim)
     d[i+q]=color
     if(clear)clear.data[i+q]=mix(color,clear.data[i+q],use)
   }
   d[i+3]=opacity*255
   if(clear)clear.data[i+3]=d[i+3]
   if(t.mattes&&brow[name]&&y<fade-1.6)t.mattes[i]=0
 }
 g.putImageData(face,0,0)
 if(clear)under.putImageData(clear,0,0)
 if(brow[name]){
   // Hair crossed these brows in the source. Keep their inpainted
   // segments in the eye layer so changing eyes also removes the brows.
   const [ink,path]=brow[name]
   g.save();g.translate(cx,cy);g.rotate(-turn);g.scale(1/unit,1/unit)
   g.fillStyle=ink
   for(let side=0;side<2;side++){g.fill(new Path2D(path));g.scale(-1,1)}
   g.restore()
   if(!t.mattes)return t
   const p=g.getImageData(0,0,w,h).data
   for(let j=0;j<p.length;j+=4){
     if(p[j]!==d[j]||p[j+1]!==d[j+1]||p[j+2]!==d[j+2])t.mattes[j]=255
   }
 }
 return t
}

// Ear tips and inner folds sampled from the original portraits. One clean
// side is mirrored. Roots overlap the uncut cheek, even on smaller ears.
const samples={
  nami:['neutral-nami',288,318,50,82,'M289 344 Q290 307 304 322 Q319 338 339 396 L325 394 314 396 Q287 376 289 344Z',6.8,13.4],
  zoro:['neutral-zoro',241,298,58,98,'M243 330 Q242 289 260 305 Q279 314 290 354 L299 390 Q289 401 269 381 Q242 362 243 330Z',7.9,14.4],
  carina:['carina-ear',505,214,31,60,'M506 246 Q522 198 534 223 Q541 244 523 261 L510 274 505 266Z',6.4,12.4,true],
  sanji:['neutral-sanji',513,209,36,64,'M514 266 Q528 217 539 211 Q555 229 535 257 Q525 270 514 272Z',6.6,13.6,true],
  koby:['neutral-koby',535,326,57,90,'M535 408 L553 355 Q568 313 586 339 Q603 369 567 403 Q548 422 535 408Z',8.9,13.5,true],
  luffy:['neutral-luffy',305,305,56,66,'M305 326 Q305 290 329 318 L358 362 Q340 378 318 354 Q306 343 305 326Z',7,11.4]
}
export function earArt(key,art,make){
 const [sheet,x,y,w,h,shape,ew,eh,flip]=samples[key]
 const c=make(w*2,h*2),g=c.getContext('2d')
 g.scale(2,2);g.translate(-x,-y)
 const path=new Path2D(shape)
 g.fillStyle='#b87354';g.fill(path)
 g.save();g.clip(path);g.drawImage(art[sheet],0,0);g.restore()
 g.strokeStyle='#6b3b2b';g.lineWidth=.85;g.stroke(path)
 return {image:g.getImageData(0,0,c.width,c.height),ew,eh,flip}
}
export function earStyle(a){
 if(a.ears==='none')return null
 if(samples[a.ears])return a.ears
 if(a.ears==='round'&&a.face==='randolph')return null
 if(a.ears==='pointed'||a.ears==='fins')return null
 return a.frame==='female'?'nami':'zoro'
}
