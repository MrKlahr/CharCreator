// Recover a continuous lower face and throat from the neutral, before downsampling.
// Neck labels can include cheeks. Use evidence from both sides at multiple heights.
const {smooth,clamp}=require('./rig.cjs'),fs=require('fs'),sharp=require('sharp')
const median=arr=>[...arr].sort((a,b)=>a-b)[arr.length>>1]||0
async function restore({src,cut,L,w,guide:g,key,d,headScale,chin}){
 const f=g.width,x0=Math.round(g.fx),y0=Math.round(g.cy),eye=Math.round(g.fy)
 const prior=Buffer.from(cut),H=cut.length/4/w
 const at=(x,y)=>y*w+x
 let pixels=0,face=0
 for(let y=eye;y<y0-.2*f;y++)for(let x=Math.round(x0-f*.28);x<x0+f*.28;x++){
   if(L[at(x,y)]===3)face++
   pixels++
 }
 // Measure neck width below the chin without a maximum set by the jaw.
 function run(y,side){
   let end=0,miss=0
   for(let i=0;i<1.38*f;i++){
     let p=at(x0+side*i,y)
     if(L[p]===10&&src[4*p+3]>190){end=i;miss=0}
     else if(++miss>.053*f)break
   }
   return end
 }
 const samples=[]
 for(let i=.08;i<.272;i+=.013){
   const y=y0+Math.round(i*f),l=run(y,-1),r=run(y,1)
   if(l&&r&&Math.min(l,r)/Math.max(l,r)>.71)samples.push(2*Math.min(l,r)/f)
 }
 const ratio=median(samples)
 const active=!!(g.reliable&&pixels&&face/pixels>.53&&samples.length>=8&&ratio>=1)
 const stats={key,faceSupport:+(face/Math.max(1,pixels)).toFixed(3),necks:samples.length,throatRatio:+ratio.toFixed(3),active}
 const Y=Math.round(.53*f),Z=Math.round(.45*f),N=Y+Z+1
 const sides=[-1,1].map(side=>{
   const a=[]
   for(let y=y0-Y;y<=y0+Z;y++){
     const v=(y-y0)/f,limit=f*(.625+(ratio*.58-.625)*smooth(v,-.45,0))
     let last=0
     for(let i=0;i<limit;i++){
       const p=at(x0+side*i,y),j=p*4,l=L[p]
       if(![3,10,6].includes(l)||src[j+3]<170)continue
       const [R,G,B]=[src[j],src[j+1],src[j+2]]
       if(R<g.shade[0]*.37||G<g.shade[1]*.365||R<G*1.04||R>G*2.35||G<B*1.07||R-B<.16*R)continue
       last=i
     }
     a.push(last)
   }
   // Ignore isolated gaps and mask spikes, retaining the actual cheek contour.
   const window=Math.round(.035*f)
   const b=a.map((v,i)=>median(a.slice(Math.max(0,i-window),i+window+1)))
   for(let i=1;i<N;i++)b[i]=clamp(b[i],b[i-1]-1.25,b[i-1]+1.25)
   for(let i=N-2;i>=0;i--)b[i]=clamp(b[i],b[i+1]-1.25,b[i+1]+1.25)
   return b
 })
 if(active){
   for(let y=y0-Y;y<=y0+Z;y++){
     const k=y-y0+Y,v=(y-y0)/f,opacity=1-smooth(v,.075,.433)
     for(let s=0;s<2;s++){
       let width=Math.floor(sides[s][k])
       if(width<=1)continue
       // Close tiny transparent slots between the cheek and its side locks.
       // Do not fill through to a shirt or the background.
       const sign=s?1:-1
       for(let dist=width+1;dist<width+.085*f&&v<.05;dist++){
         const p=at(x0+sign*dist,y)
         if(L[p]>=11||src[4*p+3]<240)break
         if(prior[p*4+3]>100){width=dist;break}
       }
       // Terminate a dark saturated fabric edge below the hair, outside the skin.
       for(let dist=width+2;dist<1.38*f&&v>-.27;dist++){
         const j=4*at(x0+sign*dist,y),red=src[j],green=src[j+1]
         if(red>green*2.35&&red>34&&green<red*.45){
           const tail=clamp(1.13-(dist-width)/(.039*f))
           cut[j+3]=Math.round(cut[j+3]*tail)
         }
       }
       for(let dist=0;dist<width+2;dist++){
         const x=x0+(s?dist:-dist),p=at(x,y),j=p*4
         if(!src[j+3])continue
         const alpha=Math.round(src[j+3]*opacity*clamp((width+2-dist)/(2+.195*f*smooth(v,.05,.255))))
         if(alpha>cut[j+3]){cut.writeUInt32LE(src.readUInt32LE(j),j);cut[j+3]=alpha}
       }
     }
   }
 }
 // A separate audit tests unwarped source pixels on both cheeks, including the
 // region called neck by segmentation. It also checks the initial cut for loss.
 function audit(a){
   let expected=0,missing=0,different=0,left=0,right=0
   for(let y=y0-Math.round(.34*f);y<=y0+Math.round(.045*f);y++){
     const v=(y-y0)/f
     for(let s=0;s<2;s++){
       const edge=sides[s][y-y0+Y]
       for(let i=0;i<Math.floor(edge)-2;i++){
         const j=at(x0+(s?i:-i),y)
         if(![3,10,6,9,7,5,4].includes(L[j])||src[j*4+3]<245)continue
         if(!active&&L[j]===10)continue
         if(!active&&v>.01)continue
         expected++
         if(a[j*4+3]<240){missing++;if(s)right++;else left++}
         else if(a.readUInt32LE(j*4)!==src.readUInt32LE(j*4))different++
       }
     }
   }
   return {expected,missing,different,left,right}
 }
 stats.previous=audit(prior);stats.current=audit(cut)
 if(active&&(stats.current.missing||stats.current.different))stats.hold='Jaw sample loss'
 let bridge=null
 if(active){
   const raw=await sharp('inputs/clothes/'+key+'/exposed.png').ensureAlpha().raw().toBuffer()
   const fitted=[]
   for(let v=5;v<116;v++){
     const spans=[-1,1].map(sign=>{
       let last=0,missing=0
       for(let i=0;i<132;i++){
         if(raw[((v+80)*688+344+i*sign)*4+3]>100){last=i;missing=0}
         else if(++missing>=3)break
       }
       return last
     })
     fitted.push(.5*(spans[0]+spans[1]))
   }
   const radius=median(fitted.slice(10,38))
   const base=await sharp('inputs/clothes/'+key+'/base.png').ensureAlpha().raw().toBuffer()
   const widthAt=[]
   for(let v=0;v<=122;v++){
     const widths=[-1,1].map(s=>{
       let span=0
       for(let u=0;u<150;u++){
         const j=4*((v+80)*688+344+u*s)
         if(base[j+3]<128)break
         span=u
       }
       return span
     })
     widthAt.push(.5*(widths[0]+widths[1]))
   }
   const neck=median(widthAt.slice(10,26))||radius
   const radii=Array.from({length:31},(_,i)=>{
      const v=i*4,t=widthAt.slice(Math.max(0,v-9),v+10)
      return +(neck+.70*clamp(t.reduce((sum,z)=>sum+z,0)/t.length-neck,0,82)).toFixed(2)
   })
   const outline=[]
   for(let v=-.4;v<=.31;v+=.04){
     const idx=Math.round(v*f)+Y
     const widths=sides.map(row=>median(row.slice(idx-4,idx+5)))
     const frac=.5*(widths[0]+widths[1])/f
     outline.push(+clamp(frac,ratio*.32,ratio*.525).toFixed(4))
   }
   bridge={width:f*headScale,chin,ratio,radius,radii,outline,coverage:stats.current.expected}
 }
 return {bridge,stats}
}
module.exports=restore
