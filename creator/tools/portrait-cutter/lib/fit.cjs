'use strict'
const {id,lum}=require('./layers.cjs'),{round,clamp}=require('./detect.cjs')
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
function fit(img,p,l,s){
 const {width:w,height:h,data}=img,{ids,F}=l,opts=p.adjust||{}
 if(p.locked||!Object.keys(opts).length)return null
 const [ox,oy]=p.origin
 const pixels=Buffer.from(data),profile=structuredClone(p)
 const scale=F.d
 const shift=clamp(-s.noseOffset/100,-.09,.09)*scale*clamp(opts.centerNose||0,0,1)
 const dx=F.u*shift,dy=F.v*shift
 if(shift){
   // Move the existing nose within a smooth envelope anchored above the
   // mouth and below the eyes. Sample in the original coordinate frame.
   const [nx,ny]=p.nose
   const x0=nx+ox+dx,y0=ny+oy+dy
   for(let y=Math.max(1,Math.floor(y0-.49*scale));y<Math.min(h-1,y0+.38*scale);y++)
   for(let x=Math.max(1,Math.floor(x0-.52*scale));x<Math.min(w-1,x0+.52*scale);x++){
      const n=y*w+x
      if(ids[n]!==id.face&&ids[n]!==id.nose)continue
      const u=((x-x0)*F.u+(y-y0)*F.v)/scale,v=((y-y0)*F.u-(x-x0)*F.v)/scale
      const k=(1-smooth(.09,.42,Math.abs(u)))*smooth(-.41,-.09,v)*(1-smooth(.07,.24,v))
      if(!k)continue
      const X=clamp(x-dx*k,0,w-2),Y=clamp(y-dy*k,0,h-2),a=X%1,b=Y%1,i=4*(Math.floor(Y)*w+Math.floor(X))
      for(let j=0;j<3;j++){
        const r=i+j
        pixels[4*n+j]=(1-b)*((1-a)*data[r]+a*data[r+4])+b*((1-a)*data[r+4*w]+a*data[r+4*w+4])+.5
      }
   }
   profile.nose=[round(nx+dx),round(ny+dy)]
   // A translated nose selection travels with the proposed artwork.
   profile.noseShift=[round(dx),round(dy)]
 }
 if(opts.shadowTarget!=null&&s.underChin&&s.cheek){
   const boost=clamp(opts.cheekLift||0,0,18)
   const neckLift=clamp((s.cheek+boost)*(1-opts.shadowTarget/100)-s.underChin,0,46)
   for(let i=0;i<ids.length;i++){
     if(![id.neck,id.face,id.leftEar,id.rightEar,id.nose,id.mouth,id.leftEye,id.rightEye,id.leftBrow,id.rightBrow].includes(ids[i]))continue
     const n=i*4,r=data[n],g=data[n+1],b=data[n+2],Y=lum(data,n)
     // Avoid ink, teeth, sclera, hair and the brightest highlights.
     const skin=smooth(12,40,r-b)*smooth(-1,15,g-b)*smooth(30,76,Y)*(1-smooth(175,223,Y))
     if(!skin)continue
     const neck=ids[i]===id.neck
     const lower=(Math.floor(i/w)-p.chin[1]-oy)/scale
     const lift=neck?neckLift*(1-smooth(.23,.77,lower)):boost+(1-smooth(88,158,Y))*boost*1.55
     for(let q=0;q<3;q++)pixels[n+q]=Math.min(255,Math.round(data[n+q]+skin*lift*[.87,1,1.04][q]))
   }
 }
 return {image:{data:pixels,width:w,height:h},profile}
}
module.exports={fit}
