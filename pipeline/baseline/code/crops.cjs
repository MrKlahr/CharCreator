const fs=require('fs'),sharp=require('sharp')
sharp.cache(false);sharp.concurrency(1)
;(async()=>{
fs.mkdirSync('inputs',{recursive:true})
const list={}
for(const {key:k} of require('../source/sample.json')){
 while(!fs.existsSync('source/output/'+k+'/registration.json'))await new Promise(r=>setTimeout(r,700))
 const {w,h,guide:g}=require('../source/output/'+k+'/registration.json')
 const mx=g.fx,my=g.cy,f=g.width
 const span=Math.round(Math.min(w,Math.max(w*.52,3.8*f,(g.head?(g.head[2]-g.head[0])*1.15:0))))
 const left=Math.round(Math.max(0,Math.min(w-span,mx-span*.5)))
 const height=Math.round(Math.min(h,Math.max(my+f*1.65,span*.98)))
 const rect={top:0,left,width:span,height}
 list[k]=rect
 await sharp('source/inputs/'+k+'.png').extract(rect).flatten({background:'white'}).flop().png({compressionLevel:2}).toFile('inputs/'+k+'.partial')
 fs.renameSync('inputs/'+k+'.partial','inputs/'+k+'.png')
}
fs.writeFileSync('crop.json',JSON.stringify(list,null,2))
})()
