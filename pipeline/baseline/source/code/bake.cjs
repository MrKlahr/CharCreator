const fs=require('fs'),sharp=require('sharp'),{light}=require('./depth.cjs'),{A:w,B:h,C,clamp}=require('./rig.cjs')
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
async function bake(r){
 const {key:k,source:s}=r,d='inputs/clothes/'+k+'/',out='layers/'+k+'/'
 fs.mkdirSync(out,{recursive:true})

 const base=await read(d+'base.png'),body=Buffer.alloc(n)
 if(base.length!==n*4)throw Error('grid mismatch')
 for(let j=0;j<n;j++)if(base[4*j+3])body[j]=base[4*j]-base[4*j+2]>22?21:12
 const study=light(r,base,body,true)
 balance(r,study,body)
 for(let j=0;j<n;j++)if(study[4*j+3]!==base[4*j+3])throw Error('silhouette '+k)
 await save(study,out+'study.png')
 await sharp('inputs/expressions/'+k+'.png').resize(550).webp({quality:92}).toFile(out+'reference.webp')
 const diff=(v,t=r.ref.refColor)=>!r.ref.reliable?null:Math.round(Math.hypot(...v.map((a,i)=>a-t[i]))*10)/10
 const palette={reference:r.ref.refColor,before:color(base,body),after:color(study,body)}
 const item={key:k,...palette,old:diff(palette.before),now:diff(palette.after)}
 console.log(k,r.name,item.old,item.now)
 return item
}
;(async()=>{
 let list=[]
 for(let r of require('../measurements.json'))list.push(await bake(r))
 fs.writeFileSync('palette.json',JSON.stringify(list,null,2))
})().catch(err=>{console.error(err);process.exit(1)})
