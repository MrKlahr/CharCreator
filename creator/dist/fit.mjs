import edges from './edges.mjs'
import crowns from './crowns.mjs'
/* Identical code for the offline viewer and the build/export jobs. */
const Fit=(()=>{
 const W=864,H=1280,G=1248
 const widths=[
  [0.94,.845,.82,.755,.80,.85,.96],
  [1,1,1,1,1,1,1],
  [1.035,1.205,1.18,1.035,1.04,1.095,1.04],
  [1.05,1.085,1.11,1.22,1.195,1.135,1.05]]
 const shape={carrot:[.32,.81,.94,.9,.82,.86,.54],wanda:[.41,.89,.98,.92,.87,.91,.56],mole:[.6,1.05,1.12,1.13,1.05,.86,.48],rabbit:[.3,.96,1.02,1.04,.98,1.02,.4],
  bepo:[.55,1.1,1.12,1.03,1,.95,.6],miyagi:[.58,1.07,1.13,1.09,1,.9,.42],
  bear:[.52,1,1,.9,1,1,.75]}
 const defaults=r=>['head',...r.controls.filter(t=>t.enabled).map(t=>t.id)]
 function plan(r,opt={}){
  const n=r.natural,b=opt.build??n,p=r.pins,low=!!opt.short,species=shape[r.id]
  if(!widths[b])throw Error('Unknown build')
  const src=[p.neck,p.shoulder,p.chest,p.waist,p.hips,p.knee,p.ankle,G]
  const dst=src.slice(),m=species && opt.mode && opt.mode!==r.family?(opt.mode==='Mink'?1:-1):0
  // Change body plan at a fixed ground line. Reserve the ankle-to-ground interval for paws or boots.
  const leg=G-p.hips-(G-p.ankle),torso=p.hips-p.neck
  const delta=m>0?Math.min(.13*torso,.21*leg):m<0?-.2*leg:0
  for(let i=5;i>=0;i--){
    const ratio=i>=4?(1+delta/leg)*(low?.695:1):(1-Math.max(0,delta)/torso)*(low?[.96,.89,.86,.86][i]:1)
    dst[i]=Math.round(dst[i+1]-(src[i+1]-src[i])*ratio)
  }
  const limits={bepo:1.074,bear:1.079,rabbit:1.64}
  const factors=widths[b].map((x,i)=>{
    const exponent=(species||[.25,.84,.83,.8,.83,.9,.7])[i]
    const stance=m>0?[1,1.015,.97,.88,.92,.975,1]:m<0?[1,.98,1.025,1.11,1.07,1.04,1]:[1,1,1,1,1,1,1]
    return Math.min(limits[r.id]||1.55,Math.pow(x/widths[n][i],exponent)*stance[i])
  })
  factors.push(factors.at(-1))
  // Stretch the neck-to-shoulder interval. Chest and shoulder pins do not move.
  const extent=Math.max(5,Math.min(14,Math.round((dst[1]-dst[0])*.18)))
  const length=opt.neck==='longer'?-extent:opt.neck==='shorter'?extent:0
  const spread=opt.neckWidth==='wide'?.18:opt.neckWidth==='narrow'?-.16:0
  dst[0]+=length
  const shift=dst[0]-src[0]
  // At the flanks, interpolate from shoulders to hands. The waist should move more than the elbows.
  const arm=r.id==='carrot'?[40,95]:r.id==='wanda'?[56,123]:r.id==='rabbit'?[52,124]:r.species==='Broad'?[75,171]:r.id==='adelle'?[56,123]:null
  return {src,dst,shift,factors,arm,spread,length,identity:n===b&&!low&&!m&&!spread&&!length}
 }
 function warp(g,map){
  if(map.identity)return
  const {src,dst,shift,factors}=map,inData=g.getImageData(0,0,W,H).data,img=g.createImageData(W,H),a=img.data
  for(let y=0,j=0;y<H;y++){
    while(j<dst.length-2&&y>dst[j+1])j++
    const f=(y-dst[j])/(dst[j+1]-dst[j])
    const v=f<0?y-shift:src[j]+(src[j+1]-src[j])*f
    const u=Math.min(1,Math.max(0,f)),smooth=u*(.68+u*(.96-.64*u))
    const inv=1/(factors[j]+smooth*(factors[j+1]-factors[j]))
    if(v<0||v>=H-1)continue
    const row=(v|0)*W,t=v-(v|0)
    const span=Math.max(0,Math.min(1,(v-src[1])/(src[4]-src[1])))
    const elbow=(factors[1]*.55+factors[2]*.45)*(1-span)+factors[4]*span
    const weight=map.arm?Math.min(1,span*4,(1-span)*4):0
    const adjust=(1/elbow-inv)*weight,inner=map.arm?map.arm[0]*elbow:0,band=map.arm?elbow*(map.arm[1]-map.arm[0]):1
    for(let x=0;x<W;x++){
     const center=x+.5-W/2
     const blend=weight?Math.min(1,Math.max(0,(Math.abs(center)-inner)/band)):0
     const stretch=map.spread&&j===0?1+map.spread*(1-smooth)*Math.min(1,Math.max(0,(86-Math.abs(center))/40)):1
     const px=center*(inv+blend*adjust)/stretch+W/2-.5
     if(px<0||px>=W-1)continue
     const xi=px|0,dx=px-xi,i=4*(row+xi),h=i+4*W,k=4*(y*W+x)
     const tl=(1-dx)*(1-t)*inData[i+3],tr=dx*(1-t)*inData[i+7],bl=(1-dx)*t*inData[h+3],br=dx*t*inData[h+7]
     const sum=tl+tr+bl+br
     if(sum<.5)continue
     a[k+3]=sum
     for(let c=0;c<3;c++)a[k+c]=(tl*inData[i+c]+tr*inData[i+4+c]+bl*inData[h+c]+br*inData[h+4+c])/sum
    }
  }
  g.putImageData(img,0,0)
 }
 // Anchor rigid equipment once, after body deformation. SCALE is uniform.
 function grip(map) {
   const y=654,j=3,t=(y-map.src[j])/(map.src[j+1]-map.src[j]),v=map.dst[j]+t*(map.dst[j+1]-map.dst[j])
   const width=map.factors[j]+t*(map.factors[j+1]-map.factors[j])
   const s=Math.min(1.05,Math.max(.78,Math.sqrt(width)),(G-v-12)/526)
   return {x:432-150*width-13*s,y:v,s}
 }
 // Anchor at the neck. An outfit swap uses the wearer's head, even in a layer export.
 // Treat hair, ears and headwear as one rigid group and keep portrait framing unchanged.
 function headPose(r,opt={},map=plan(r,opt)){
   const wearer=opt.wearer||r,neck=wearer.pins.neck,y=map.dst[0],h=G-neck
   const headroom=Math.max(0,y-neck+wearer.top)
   const keep={neck,y,scale:map.length<0&&headroom<2?Math.min(1,(y-2)/Math.max(1,neck-wearer.top)):1}
   if(opt.portrait)return keep
   const height=(G-y+map.length)/(G-r.pins.neck)
   const chest=Math.pow(map.factors[2],.15)
   let base=1
   if(wearer.kind==='trial'){
     base=.835*(G-r.pins.neck)/h
   }else if(crowns[wearer.id]&&wearer.family!=='Animal'&&wearer.species!=='Broad'&&wearer.natural<2){
     const limit=wearer.species==='Short'?.20:.175
     base=Math.max(.71,Math.min(1,h*limit/crowns[wearer.id]))
   }else if(wearer.species==='Very short'){
     base=Math.max(.72,Math.min(1,h*.46/crowns[wearer.id]))
   }else return keep
   const scale=Math.min(1,(y-12)/Math.max(1,neck-wearer.top),base*chest*Math.pow(height,.49))
   return {neck,y:y+Math.round((wearer.kind==='trial'?.011:.005)*(G-y)),scale,cuts:edges[wearer.id]}
 }
 function contact(g,y,size,depth){
   g.save()
   g.globalCompositeOperation='source-atop'
   g.translate(W/2,y);g.scale(size,size*.60)
   const shade=g.createRadialGradient(0,0,.03,0,0,1)
   shade.addColorStop(0,'rgba(63,23,19,'+depth+')')
   shade.addColorStop(1,'rgba(63,23,19,0)')
   g.fillStyle=shade;g.fillRect(-1,-1,2,2);g.restore()
 }
 function paintHead(g,im,pose){
   g.save()
   g.translate(W/2*(1-pose.scale),pose.y-pose.scale*pose.neck)
   g.scale(pose.scale,pose.scale)
   for(const [a,b,y] of pose.cuts||[]){
     const w=b-a,h=Math.min(38,w*.42)
     g.beginPath();g.rect(0,0,W,H)
     g.moveTo(a-4,y+2);g.lineTo(a+2,y-h*.82)
     g.quadraticCurveTo(a+.28*w,y-h*.22,a+w*.41,y-h*.26)
     g.lineTo(a+w*.34,y-h*.42)
     g.quadraticCurveTo(a+w*.76,y-h*.08,b-1,y-h*.85)
     g.lineTo(b+4,y+2);g.lineTo(b+4,y+7);g.lineTo(a-4,y+7);g.closePath()
     g.clip('evenodd')
   }
   g.drawImage(im,0,0)
   g.restore()
 }
 function render(canvas,r,images,opt={}){
  const controls=new Set(opt.on||defaults(r)),map=plan(r,opt)
  if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
  const g=canvas.getContext('2d',{willReadFrequently:true})
  g.clearRect(0,0,W,H)
  const heads=[],rear=[],props=[]
  const order=[...r.parts.entries()]
  // Tuck the short top under the existing waistband. Keep the footwear pass last.
  if(r.kind==='layers'&&controls.has('sailor')&&controls.has('pants')&&!opt.portrait){
    const shirt=order.findIndex(([,p])=>p.id==='20-sailor')
    const pants=order.findIndex(([,p])=>p.id==='12-pants')
    if(shirt>pants&&pants>=0)order.splice(pants,0,order.splice(shirt,1)[0])
  }
  for(const [i,p] of order){
    if(opt.part&&opt.part!==p.id)continue
    if(p.only&&!opt.clothesOnly&&!opt.part)continue
    if(opt.clothesOnly&&!p.only&&!p.accessory&&(p.body||/^(03-|04-|10-|11-|38-|40-|41-)/.test(p.id)))continue
    if(!opt.part&&!p.when.every(k=>k[0]==='!'?!controls.has(k.slice(1)):controls.has(k)))continue
    if(p.kind==='prop'){props.push(i);continue}
    if(p.kind==='head'){heads.push(i);continue}
    if(p.kind==='rearhead'){rear.push(i);continue}
    g.globalCompositeOperation=opt.part?'source-over':p.kind==='back'?'destination-over':p.kind==='hide'?'destination-out':'source-over'
    // A garment casts onto the layer underneath it, never onto the background.
    if(r.kind==='layers'&&!opt.portrait&&!opt.part&&!opt.clothesOnly&&/^(12|14|20|21|25|26)-/.test(p.id)){
      g.save();g.globalCompositeOperation='source-atop'
      g.shadowColor='rgba(43,19,21,.36)';g.shadowBlur=10
      g.shadowOffsetX=-W*2;g.shadowOffsetY=6
      g.drawImage(images[i],W*2,0)
      g.restore()
    }
    g.drawImage(images[i],0,0)
  }
  g.globalCompositeOperation='source-over'
  warp(g,map)
  if(props.length){
   const {x,y,s}=grip(map)
   g.save();g.translate(x,y);g.scale(s,s);g.translate(-269,-654)
   for(const i of props)g.drawImage(images[i],0,0)
   g.restore()
  }
  // Head, ears, hats and facial proportions never inherit a torso deformation.
  const pose=headPose(r,opt,map)
  if((pose.scale<1||map.spread||map.length)&&controls.has('head')&&!opt.clothesOnly&&!opt.part)
    contact(g,pose.y+6,Math.round((G-pose.y)*.062),.36)
  g.imageSmoothingQuality='high'
  for(const i of heads)paintHead(g,images[i],pose)
  g.globalCompositeOperation='destination-over'
  for(const i of rear)paintHead(g,images[i],pose)
  g.globalCompositeOperation='source-over'
  return canvas
 }
 return {W,H,G,plan,render,defaults,grip,headPose,paintHead,contact,warp}
})()
if(typeof module!=='undefined')module.exports=Fit
export default Fit
