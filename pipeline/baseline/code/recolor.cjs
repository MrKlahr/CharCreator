const fs=require('fs'),sharp=require('sharp'),{light}=require('../engine/depth.cjs'),{A:w,B:h,C,clamp}=require('../engine/rig.cjs')
const n=w*h,raw={width:w,height:h,channels:4},save=(a,file)=>sharp(a,{raw}).png({compressionLevel:5}).toFile(file)
sharp.concurrency(1);sharp.cache(false)
const read=f=>sharp(f).ensureAlpha().raw().toBuffer()
const mid=v=>v.sort((a,b)=>a-b)[Math.round((v.length-1)*.61)]
function color(d,mask){
 const g=[[],[],[]]
 for(let j=80*w;j<n;j+=3){
   const x=Math.abs(j%w-C),y=Math.floor(j/w)-80,i=4*j
   if(mask[j]!==21||d[i+3]<196||d[i]-d[i+2]<57||d[i]<115||d[i+1]<65||d[i+1]-d[i+2]<6)continue
   if(x<=14&&y<42||x>93&&y>130&&y<510||y>570)for(let k=0;k<3;k++)g[k].push(d[i+k])
 }
 return g.map(mid)
}
function balance(r,a,tags){
 if(!r.ref.reliable)return
 const measured=color(a,tags),target=r.ref.refColor
 if(!measured.every(v=>Number.isFinite(v)))return
 const offsets=target.map((c,i)=>clamp((c-measured[i])*.66,-9,9))
 for(let i=0;i<n;i++){
   if(tags[i]!==21)continue
   const j=i*4,weight=clamp((a[j]-a[j+2]-18)/50)*clamp((a[j]-48)/95)*clamp((255-a[j])/22)
   for(let c=0;c<3;c++)a[j+c]=clamp(Math.round(a[j+c]+weight*offsets[c]),0,255)
 }
}

module.exports=(r,a)=>{
 const labels=Buffer.alloc(n)
 for(let j=0;j<n;j++)if(a[4*j+3])labels[j]=a[4*j]-a[4*j+2]>22?21:12
 const study=light(r,a,labels,true);balance(r,study,labels)
 return study
}
