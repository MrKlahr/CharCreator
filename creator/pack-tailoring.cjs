// Compile the illustration masters. Keep sheet registration and anti-aliased edges.
const sharp=require('sharp')
async function run(){
 for(const id of 'cdefghijklmn'){
  const img=sharp('masters/outfits/'+id+'.png').ensureAlpha()
  const {data,info}=await img.raw().toBuffer({resolveWithObject:true})
  const {width,height}=info
  for(let i=3;i<data.length;i+=4){
    data[i]=Math.round(255*Math.max(0,Math.min(1,(data[i]-65)/175)))
  }
  const sheet=sharp(data,{raw:{width,height,channels:4}})
  if(id==='h'){
    await sheet.extract({left:195,top:10,width:1140,height:910}).resize(570).webp({quality:94}).toFile('dist/art/tousled.webp')
  }else await sheet.webp({quality:94,alphaQuality:95}).toFile('dist/art/cut-'+id+'.webp')
 }
}
run().catch(e=>{console.error(e);process.exitCode=1})
