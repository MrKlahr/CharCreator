const fs=require('fs'),sharp=require('sharp'),assert=require('node:assert/strict')
sharp.cache(false);sharp.concurrency(1)
const raw=async f=>sharp(f).ensureAlpha().raw().toBuffer()
;(async()=>{
let visible=0,count=0,files=0
for(const {key:k} of require('../balanced.json')){
 const a=await raw('source/inputs/'+k+'.png')
 for(const slot of ['front','back']){
   const b=await raw('cuts/'+k+'/'+slot+'.png')
   assert.equal(b.length,a.length)
   for(let p=0;p<a.length;p+=4)if(b[p+3]){
     if(b[p+3]>a[p+3]||b[p]!==a[p]||b[p+1]!==a[p+1]||b[p+2]!==a[p+2])throw Error('changed '+k+' '+slot+' at '+p)
     visible++
   }
   count++
 }
 files++
}
console.log(files,'subjects,',count,'source-size cutouts,',visible,'visible pixels checked. All retain original colours and none gained opacity.')
})().catch(err=>{console.error(err);process.exit(1)})
