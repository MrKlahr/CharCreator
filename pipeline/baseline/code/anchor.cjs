const sharp=require('sharp'),fs=require('fs')
const median=a=>a.sort((x,y)=>x-y)[Math.floor(a.length/2)]
async function anchor(r,path){
 const a=await sharp(path).ensureAlpha().raw().toBuffer(),w=688
 let span=[]
 for(let i=0;i<136;i++){
  const side=s=>{let j=0;while(j<223&&a[((80+i)*w+344+s*j)*4+3]>130)j++;return j}
  span.push(side(1)+side(-1)-1)
 }
 r.throat=median(span.slice(10,26).filter(x=>x>15))||r.profile[0][2]*2
 const i=span.findIndex((v,i)=>i>18&&v>=Math.max(r.throat*1.77,r.profile[2][2]*.73))
 r.gorge=i<0?62:Math.max(34,Math.min(96,i+7))
 return r
}
module.exports=anchor
if(require.main===module)(async()=>{
 const rows=JSON.parse(fs.readFileSync('fits.json'))
 for(const r of rows)await anchor(r,'inputs/clothes/'+r.key+'/base.png')
 fs.writeFileSync('fits.json',JSON.stringify(rows,null,2))
})()
