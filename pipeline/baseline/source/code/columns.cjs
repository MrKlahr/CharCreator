const sharp=require('sharp'),fs=require('fs'),{createHash}=require('node:crypto')
sharp.cache(false);sharp.concurrency(1)
const sum=b=>createHash('sha256').update(b).digest('hex')
;(async()=>{
let manifest={}
fs.mkdirSync('wardrobe',{recursive:true})
for(const {sheet,sources} of JSON.parse(fs.readFileSync('generation.json'))){
 const buf=fs.readFileSync('masters/'+sheet+'.png'),m=await sharp(buf).metadata(),w=m.width,h=m.height,n=sources.length
 const alpha=await sharp(buf).ensureAlpha().extractChannel(3).raw().toBuffer(),stride=w/n
 const occupied=new Float32Array(w)
 for(let i=0;i<alpha.length;i++)if(alpha[i]>96)occupied[i%w]++
 const seams=[0]
 for(let j=1;j<n;j++){
   let best=Infinity,at=-1
   for(let x=Math.round((j-.27)*stride);x<(j+.27)*stride;x++){
      const cost=occupied[x]+.5*(occupied[x-1]+occupied[x+1])+.18*h*Math.abs(x/stride-j)
      if(cost<best){best=cost;at=x}
   }
   seams.push(at)
 }
 seams.push(w)
 for(const [i,key]of sources.entries()){
   const l=seams[i],r=seams[i+1],crop={left:l,top:0,width:r-l,height:h}
   const file=await sharp(buf).extract(crop).png({compressionLevel:3}).toBuffer()
   fs.writeFileSync('wardrobe/'+key+'.png',file)
   manifest[key]={sheet,sheetSHA256:sum(buf),crop,cut:Math.max(l===0?0:occupied[l],r===w?0:occupied[r-1])/h,sha256:sum(file)}
 }
}
fs.writeFileSync('wardrobe/columns.json',JSON.stringify(manifest,null,2))
})().catch(err=>{console.error(err);process.exitCode=1})
