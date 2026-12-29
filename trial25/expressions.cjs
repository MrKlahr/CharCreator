'use strict'
const fs=require('node:fs')
const {join}=require('node:path')
const sharp=require('sharp')
const {read,hash,validate,write,source}=require('./data.cjs')
const expressions='neutral happy sad angry wary afraid surprised thoughtful amused determined embarrassed smug'.split(' ')

// Only the gallery sees expression sheets. No pixels from them enter the
// cutter, fitting rules, scores or generated layers.
async function sheets(root,refs,dest){
  const rows=read(join(root,'guides.json'))
  validate(rows,50)
  fs.mkdirSync(dest,{mode:0o700})
  const results=[]
  for(const row of rows){
    const {id,sha256,head:[x,y,r,top,chin]}=row
    const receipt=read(join(refs,id+'.json'))
    if(receipt.neutral!==sha256)throw Error('Different subject')
    const tiles=[]
    for(const [i,name] of expressions.entries()){
      const bytes=i?fs.readFileSync(join(refs,id+'-'+name+'.png')):source(join(root,'src'),row)
      if(hash(bytes)!==receipt[name])throw Error('Wrong expression')
      const img=sharp(bytes,{limitInputPixels:16_000_000})
      const {width:w,height:h,format}=await img.metadata()
      if(format!=='png'||w<180||h<180)throw Error('Unexpected image')
      const size=Math.round(Math.min(w,h,Math.max(4*r,chin-top+26,64)*w/200))
      const at=(d,c)=>Math.min(d-size,Math.max(0,Math.round(c-size/2)))
      const input=await img.extract({left:at(w,x*w/200),top:at(h,y*h/300),width:size,height:size})
        .resize(152,152).png().toBuffer()
      tiles.push({input,left:(i%4)*152,top:Math.floor(i/4)*152})
    }
    const sheet=await sharp({create:{width:608,height:456,channels:4,background:'#0000'}})
      .composite(tiles).webp({quality:76}).toBuffer()
    fs.writeFileSync(join(dest,id+'.webp'),sheet,{flag:'wx',mode:0o600})
    results.push({id,sha256,sheet:hash(sheet)})
    if(results.length%10===0)console.log('Reference sheets',results.length)
  }
  write(join(dest,'sheets.json'),{expressions,results})
}
if(require.main===module)sheets(...process.argv.slice(2))
module.exports={expressions,sheets}
